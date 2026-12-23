#!/usr/bin/env python3
"""Developer commands for the GhostShell desktop and Android apps."""

from __future__ import annotations

import argparse
import os
import platform
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Literal, Sequence

AndroidAction = Literal["test", "assemble", "install"]
TestScope = Literal["all", "atelier", "rust", "desktop", "desktop1", "python", "visual"]

REPO_ROOT: Path = Path(__file__).resolve().parents[2]
DESKTOP_DIR: Path = REPO_ROOT / "apps/desktop"
ANDROID_DIR: Path = REPO_ROOT / "apps" / "android"
CARGO_MANIFEST: Path = REPO_ROOT / "engine" / "Cargo.toml"
CARGO_REPRO_SCRIPT: Path = REPO_ROOT / "scripts" / "oss" / "cargo_reproducible.py"


@dataclass(frozen=True)
class ProbeItem:
    name: str
    required: bool
    found: bool
    detail: str


def resolve_executable(name: str) -> str | None:
    """Resolves an executable across OS conventions (including `.cmd`/`.bat` on Windows)."""
    resolved = shutil.which(name)
    if resolved:
        return resolved
    if os.name == "nt":
        for ext in (".cmd", ".bat", ".exe"):
            alt = shutil.which(f"{name}{ext}")
            if alt:
                return alt
    return None


def resolve_host_bridge_binary() -> Path:
    exe_name = "host_bridge.exe" if os.name == "nt" else "host_bridge"
    return REPO_ROOT / "engine" / "target" / "release" / exe_name


def resolve_gradle_wrapper(project_dir: Path) -> str:
    wrapper_name = "gradlew.bat" if os.name == "nt" else "gradlew"
    wrapper_path = project_dir / wrapper_name
    if wrapper_path.exists():
        return str(wrapper_path)
    system_gradle = resolve_executable("gradle")
    if system_gradle:
        return system_gradle
    raise FileNotFoundError(f"Missing Gradle wrapper at {wrapper_path}")


def run_step(cmd: Sequence[str], cwd: Path = REPO_ROOT, label: str | None = None,
             *, env: dict[str, str] | None = None) -> int:
    if label:
        print(f"\n==> {label}")
    printable = " ".join(str(part) for part in cmd)
    print(f"    $ {printable}  (cwd={cwd.relative_to(REPO_ROOT) if cwd != REPO_ROOT else '.'})")
    completed = subprocess.run([str(c) for c in cmd], cwd=str(cwd), check=False, env=env)
    return int(completed.returncode)


def query_version_line(exe_path: str | None, args: Sequence[str] = ("--version",)) -> str:
    if not exe_path:
        return "not found on PATH"
    try:
        proc = subprocess.run(
            [exe_path, *args],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=8,
            check=False,
        )
        combined = (proc.stdout or proc.stderr or "").strip().splitlines()
        first = combined[0].strip() if combined else "detected"
        return f"{first} ({Path(exe_path).name})"
    except OSError as exc:
        return f"error probing ({exc})"


def electron_ready(package: Path) -> bool:
    try:
        executable = (package / "path.txt").read_text(encoding="utf-8").strip()
    except OSError:
        return False
    return (package / "dist" / executable).is_file()


def ensure_npm_installed(app_dir: Path, force_ci: bool = False) -> int:
    electron_pkg = app_dir / "node_modules" / "electron"
    needs_loom = app_dir == DESKTOP_DIR and not (electron_pkg.parent / "sharp").exists()
    npm_bin = resolve_executable("npm")
    if not npm_bin:
        print("[ERROR] 'npm' was not found on PATH. Install Node.js 22 or 24 LTS from https://nodejs.org/", file=sys.stderr)
        return 1
    if electron_pkg.exists() and not needs_loom and not force_ci:
        if electron_ready(electron_pkg):
            return 0
        rc = run_step([npm_bin, "rebuild", "electron"], cwd=app_dir, label="Repairing Electron")
        if rc or not electron_ready(electron_pkg):
            print("Electron is incomplete. Check the download with Node.js 22 or 24 LTS.", file=sys.stderr)
            return rc or 1
        return 0
    rel = app_dir.relative_to(REPO_ROOT)
    return run_step([npm_bin, "ci"], cwd=app_dir, label=f"Installing npm dependencies in {rel}")


def ensure_host_bridge_built() -> int:
    bin_path = resolve_host_bridge_binary()
    if bin_path.exists():
        return 0
    cargo_bin = resolve_executable("cargo")
    if not cargo_bin:
        print(
            "[ERROR] Rust 'cargo' is not installed; cannot build native host_bridge.\n"
            "        Tip: Install Rust from https://rustup.rs.",
            file=sys.stderr,
        )
        return 1
    return run_step(
        [
            sys.executable,
            str(CARGO_REPRO_SCRIPT),
            "--manifest-path",
            str(CARGO_MANIFEST),
            "--build-release-bin",
            "host_bridge",
        ],
        cwd=REPO_ROOT,
        label="Building native Rust host_bridge release binary",
    )


def cmd_doctor(_args: argparse.Namespace) -> int:
    print("========================================================================================")
    print(" GhostShell Toolchain Doctor")
    print(" Desktop builds for Windows and macOS | Android | iOS preview")
    print("========================================================================================")
    print(f" Host OS      : {platform.system()} {platform.release()} ({platform.machine()})")
    print(f" Python       : {sys.version.split()[0]} ({sys.executable})")

    node_bin = resolve_executable("node")
    npm_bin = resolve_executable("npm")
    cargo_bin = resolve_executable("cargo")
    rustc_bin = resolve_executable("rustc")
    adb_bin = resolve_executable("adb")
    java_bin = resolve_executable("java")
    bridge_bin = resolve_host_bridge_binary()

    electron = electron_ready(DESKTOP_DIR / "node_modules" / "electron")
    probes: list[ProbeItem] = [
        ProbeItem("node", True, node_bin is not None, query_version_line(node_bin)),
        ProbeItem("npm", True, npm_bin is not None, query_version_line(npm_bin)),
        ProbeItem("cargo", True, cargo_bin is not None, query_version_line(cargo_bin)),
        ProbeItem("rustc", True, rustc_bin is not None, query_version_line(rustc_bin)),
        ProbeItem(
            "host_bridge",
            False,
            bridge_bin.exists(),
            f"built ({bridge_bin.relative_to(REPO_ROOT)})" if bridge_bin.exists() else "not built (optional for bridge tests)",
        ),
        ProbeItem(
            "electron",
            False,
            electron,
            "installed" if electron else "missing or incomplete (run scripts/dev.py run to install)",
        ),
        ProbeItem("java", False, java_bin is not None, query_version_line(java_bin, ("-version",))),
        ProbeItem("adb", False, adb_bin is not None, query_version_line(adb_bin, ("version",))),
    ]

    print("----------------------------------------------------------------------------------------")
    missing_required = 0
    for item in probes:
        if item.found:
            badge = "[OK]  "
        elif item.required:
            badge = "[FAIL]"
            missing_required += 1
        else:
            badge = "[INFO]"
        print(f" {badge} {item.name:<14} {item.detail}")
    print("----------------------------------------------------------------------------------------")

    if missing_required > 0:
        print(f"Doctor result: {missing_required} required tool(s) missing. Check the failed desktop prerequisites above.", file=sys.stderr)
        return 1

    print("Doctor result: Desktop commands found. Install the Rust target with rustup target add wasm32-unknown-unknown before building.")
    return 0


def cmd_install(args: argparse.Namespace) -> int:
    rc = ensure_npm_installed(DESKTOP_DIR, force_ci=True)
    if rc != 0:
        return rc
    if args.with_rust:
        rc = ensure_host_bridge_built()
        if rc != 0:
            return rc
    return 0


def cmd_run(args: argparse.Namespace) -> int:
    npm_bin = resolve_executable("npm")
    if not npm_bin:
        print("[ERROR] 'npm' was not found on PATH.", file=sys.stderr)
        return 1

    if not args.skip_install:
        rc = ensure_npm_installed(DESKTOP_DIR, force_ci=False)
        if rc != 0:
            return rc
    return run_step([npm_bin, "start"], cwd=DESKTOP_DIR, label="Launching GhostShell Desktop")


def cmd_shell(args: argparse.Namespace) -> int:
    node = resolve_executable("node")
    if not node:
        print("Install Node.js to use ShellLoom.", file=sys.stderr)
        return 1
    if args.action != "plan":
        result = ensure_npm_installed(DESKTOP_DIR)
        if result:
            return result
    cmd = [node, str(DESKTOP_DIR / "shell.js"), args.action]
    if args.action == "create":
        cmd.extend([args.name, "--from", str(args.folder.resolve())])
        if args.deploy:
            cmd.append("--deploy")
    elif args.action == "deploy":
        cmd.append(args.slug)
    return run_step(cmd)


def cmd_android(args: argparse.Namespace) -> int:
    action: AndroidAction = args.action
    project_dir = ANDROID_DIR

    if action == "install":
        adb_bin = resolve_executable("adb")
        if adb_bin:
            run_step([adb_bin, "devices"], cwd=REPO_ROOT, label="Checking connected Android devices")

    try:
        gradle_cmd = resolve_gradle_wrapper(project_dir)
    except FileNotFoundError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    gradle_task_map: dict[AndroidAction, str] = {
        "test": "testDebugUnitTest",
        "assemble": ":app:assembleDebug",
        "install": ":app:installDebug",
    }
    task = gradle_task_map[action]
    return run_step([gradle_cmd, task], cwd=project_dir, label=f"Android Gradle {task}")


def cmd_check(_args: argparse.Namespace) -> int:
    rc = run_step(
        [sys.executable, str(REPO_ROOT / "scripts" / "oss" / "verify_hygiene.py")],
        cwd=REPO_ROOT,
        label="Running OSS Repository Hygiene Audit",
    )
    if rc != 0:
        return rc

    rc = run_step(
        [sys.executable, str(REPO_ROOT / "tests" / "integration" / "test_ui_lint.py")],
        cwd=REPO_ROOT,
        label="Running Zero-Border & Zero-Emoji Static UI Lint",
    )
    if rc != 0:
        return rc

    cargo_bin = resolve_executable("cargo")
    if cargo_bin:
        rc = run_step(
            [
                sys.executable,
                str(CARGO_REPRO_SCRIPT),
                "--manifest-path",
                str(CARGO_MANIFEST),
                "check",
                "--workspace",
            ],
            cwd=REPO_ROOT,
            label="Running Rust Workspace Type & Borrow Check",
        )
        if rc != 0:
            return rc
    return 0


def cmd_test(args: argparse.Namespace) -> int:
    scope: TestScope = args.scope
    npm_bin = resolve_executable("npm")

    def run_desktop() -> int:
        if not npm_bin:
            print("[ERROR] 'npm' not found on PATH.", file=sys.stderr)
            return 1
        return run_step([npm_bin, "test"], cwd=DESKTOP_DIR, label="Running GhostShell desktop tests")

    def run_python() -> int:
        py_suites = [
            REPO_ROOT / "tests" / "integration" / "test_ui_lint.py",
            REPO_ROOT / "tests" / "integration" / "test_ui_interaction.py",
            REPO_ROOT / "scripts" / "oss" / "verify_hygiene.py",
        ]
        for suite in py_suites:
            if suite.exists():
                rc_p = run_step([sys.executable, str(suite)], cwd=REPO_ROOT, label=f"Running Python suite {suite.name}")
                if rc_p != 0:
                    return rc_p
        return 0

    def run_rust() -> int:
        return run_step(
            [
                sys.executable,
                str(CARGO_REPRO_SCRIPT),
                "--manifest-path",
                str(CARGO_MANIFEST),
                "test",
                "--locked",
                "--workspace",
            ],
            cwd=REPO_ROOT,
            label="Running Rust Workspace Unit & Integration Tests",
        )

    def run_atelier() -> int:
        node = resolve_executable("node")
        modules = DESKTOP_DIR / "node_modules"
        if not node or not (modules / "sharp").exists():
            print("Install Node.js 22 or 24 LTS and run npm ci --prefix apps/desktop.", file=sys.stderr)
            return 1
        rc = run_step([node, "tools/atelier/verify-source.cjs"], label="Verify ShellLoom source hashes")
        if rc:
            return rc
        # Expand the file list here so Windows and Unix run the same tests.
        tests = sorted((REPO_ROOT / "atelier/shellloom/hd24").glob("test-*.cjs"))
        if not tests:
            print("Missing ShellLoom HD24 tests.", file=sys.stderr)
            return 1
        return run_step(
            [node, "--test", *(str(file) for file in tests),
             "tools/atelier/tests/walk.cjs", "tools/atelier/tests/resolution.cjs",
             "tools/atelier/tests/typing.cjs", "tools/atelier/tests/keyframe-video.cjs",
             "apps/desktop/tests/test_atelier_tasks.js",
             "tools/atelier/workflow/graph.test.cjs"],
            label="ShellLoom, review and project workflow",
            env={**os.environ, "NODE_PATH": str(modules)},
        )

    def run_visual() -> int:
        vis_script = REPO_ROOT / "scripts" / "visual" / "optimize_and_verify.py"
        if not vis_script.exists():
            print(f"[WARN] Visual verification script not found at {vis_script}")
            return 0
        rc_v = run_step(
            [sys.executable, str(vis_script), "--verify-only"],
            cwd=REPO_ROOT,
            label="Running Visual Asset & Screenshot Verification",
        )
        if rc_v != 0:
            return rc_v
        gallery_test = REPO_ROOT / "tests" / "integration" / "test_visual_gallery.py"
        if gallery_test.exists():
            return run_step(
                [sys.executable, "-m", "pytest", str(gallery_test), "-q"],
                cwd=REPO_ROOT,
                label="Running README & Gallery Integrity Suite",
            )
        return 0

    if scope in ("desktop", "desktop1"):
        return run_desktop()
    if scope == "atelier":
        return run_atelier()
    if scope == "python":
        return run_python()
    if scope == "rust":
        return run_rust()
    if scope == "visual":
        return run_visual()

    # scope == "all"
    for runner in (run_desktop, run_atelier, run_python, run_visual):
        rc = runner()
        if rc != 0:
            return rc
    if resolve_executable("cargo"):
        rc = run_rust()
        if rc != 0:
            return rc
    return 0


def cmd_screenshots(args: argparse.Namespace) -> int:
    import tempfile

    npm_bin = resolve_executable("npm")
    if not npm_bin:
        print("[ERROR] 'npm' not found on PATH.", file=sys.stderr)
        return 1

    rc = ensure_npm_installed(DESKTOP_DIR, force_ci=False)
    if rc != 0:
        return rc
    raw_dir = Path(tempfile.mkdtemp(prefix="ghostshell-vis-raw-"))
    try:
        cmd = [npm_bin, "run", "screenshots", "--", f"--out-dir={raw_dir}"]
        rc = run_step(cmd, cwd=DESKTOP_DIR, label="Capturing desktop screenshots")
        if rc != 0:
            return rc
        if args.update:
            vis_script = REPO_ROOT / "scripts" / "visual" / "optimize_and_verify.py"
            return run_step(
                [sys.executable, str(vis_script), "--electron-dir", str(raw_dir)],
                cwd=REPO_ROOT,
                label="Encoding & Verifying Updated Gallery Assets",
            )
        return 0
    finally:
        shutil.rmtree(raw_dir, ignore_errors=True)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="dev.py",
        description="Build and test GhostShell for desktop and Android, or check Atelier and the engine.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_doc = sub.add_parser("doctor", help="Inspect local Node, Electron, Rust, Python, and Android toolchains.")
    p_doc.set_defaults(func=cmd_doctor)

    p_inst = sub.add_parser("install", help="Install desktop dependencies.")
    p_inst.add_argument("--target", choices=["all", "desktop", "v1"], default="all", help=argparse.SUPPRESS)
    p_inst.add_argument("--with-rust", action="store_true", help="Also compile release host_bridge binary.")
    p_inst.set_defaults(func=cmd_install)

    p_run = sub.add_parser("run", help="Launch GhostShell Desktop.")
    p_run.add_argument("--target", choices=["desktop", "v1"], default="desktop",
                        help=argparse.SUPPRESS)
    p_run.add_argument("--skip-install", action="store_true", help="Skip the desktop dependency check.")
    p_run.set_defaults(func=cmd_run)

    p_shell = sub.add_parser("shell", help="Create and deploy local desktop shells with ShellLoom.")
    p_shell.set_defaults(func=cmd_shell)
    actions = p_shell.add_subparsers(dest="action", required=True)
    actions.add_parser("plan", help="Print the turnaround and drawing guides.")
    create = actions.add_parser("create", help="Build a local shell from idle, walk and run artwork.")
    create.add_argument("name")
    create.add_argument("--from", dest="folder", type=Path, required=True)
    create.add_argument("--deploy", action="store_true", help="Show the new companion on the desktop.")
    actions.add_parser("deploy", help="Show a previously created shell.").add_argument("slug")

    p_and = sub.add_parser("android", help="Test, assemble, or install the Android app.")
    p_and.add_argument("--stack", choices=["v2"], default="v2", help=argparse.SUPPRESS)
    p_and.add_argument("--action", choices=["test", "assemble", "install"], default="install")
    p_and.set_defaults(func=cmd_android)

    p_chk = sub.add_parser("check", help="Run OSS hygiene audit, static UI lint, and optional Cargo check.")
    p_chk.set_defaults(func=cmd_check)

    p_tst = sub.add_parser("test", help="Run automated test suites.")
    p_tst.add_argument(
        "--scope",
        choices=["all", "atelier", "rust", "desktop", "desktop1", "python", "visual"],
        default="all",
    )
    p_tst.set_defaults(func=cmd_test)

    p_scr = sub.add_parser("screenshots", help="Capture deterministic Electron visual screenshots.")
    p_scr.add_argument("--stack", choices=["all", "desktop", "v1"], default="all", help=argparse.SUPPRESS)
    p_scr.add_argument("--update", action="store_true", help="Update golden visual baselines.")
    p_scr.set_defaults(func=cmd_screenshots)

    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    handler = getattr(args, "func")
    return int(handler(args))


if __name__ == "__main__":
    raise SystemExit(main())
