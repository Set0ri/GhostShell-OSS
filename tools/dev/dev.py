#!/usr/bin/env python3
"""
GhostShell Unified Developer & Release CLI (`scripts/dev.py`).

Supported Today: Windows 10/11 & Android 8.0+ | Coming Soon: macOS & iOS.

Subcommands:
  - doctor      Inspect local Node, Electron, Rust/Cargo, Python, and Android/ADB toolchains.
  - install     Install desktop/rig npm dependencies (and optionally build Rust `host_bridge`).
  - run         Launch Desktop 2.0 (`v2`), Desktop 1.0 (`v1`), or Interactive Shell UI Rig (`rig`).
  - shell       Plan, create and deploy a local Desktop 1.0 shell.
  - serve       Start the Live Progressive Workbench & Component Test Server (`http://127.0.0.1:4173`).
  - android     Run unit tests, assemble APK, or install onto a connected device (the old v1 flag also selects the shipping runtime).
  - check       Run OSS hygiene gates, static zero-border UI lint, and optional Cargo check.
  - test        Execute test suites (`all|rust|desktop1|desktop2|rig|python|visual`).
  - screenshots Capture deterministic visual baselines (`--update`) across stacks.
"""

from __future__ import annotations

import argparse
import os
import platform
import secrets
import shutil
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Literal, Sequence

DesktopTarget = Literal["v2", "v1", "rig"]
AndroidStack = Literal["v2", "v1"]
AndroidAction = Literal["test", "assemble", "install"]
TestScope = Literal["all", "rust", "desktop1", "desktop2", "rig", "python", "visual"]

REPO_ROOT: Path = Path(__file__).resolve().parents[2]
DESKTOP_V2_DIR: Path = REPO_ROOT / "apps" / "desktop" / "alternate"
DESKTOP_V1_DIR: Path = REPO_ROOT / "desktop_electron"
SHELL_RIG_DIR: Path = REPO_ROOT / "apps" / "desktop" / "shell_ui_rig"
ANDROID_V2_DIR: Path = REPO_ROOT / "apps" / "android" / "runtime"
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


def run_step(cmd: Sequence[str], cwd: Path = REPO_ROOT, label: str | None = None) -> int:
    if label:
        print(f"\n==> {label}")
    printable = " ".join(str(part) for part in cmd)
    print(f"    $ {printable}  (cwd={cwd.relative_to(REPO_ROOT) if cwd != REPO_ROOT else '.'})")
    completed = subprocess.run([str(c) for c in cmd], cwd=str(cwd), check=False)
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


def ensure_npm_installed(app_dir: Path, force_ci: bool = False) -> int:
    electron_pkg = app_dir / "node_modules" / "electron"
    needs_loom = app_dir == DESKTOP_V1_DIR and not (electron_pkg.parent / "sharp").exists()
    if electron_pkg.exists() and not needs_loom and not force_ci:
        return 0
    npm_bin = resolve_executable("npm")
    if not npm_bin:
        print("[ERROR] 'npm' was not found on PATH. Install Node.js 20+ from https://nodejs.org/", file=sys.stderr)
        return 1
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
            "        Tip: Install Rust from https://rustup.rs, or run `--target v1` / `--target rig` with zero Rust.",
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
    print(" Supported Today: Windows 10/11 & Android 8.0+ | Coming Soon: macOS & iOS")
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

    probes: list[ProbeItem] = [
        ProbeItem("node", True, node_bin is not None, query_version_line(node_bin)),
        ProbeItem("npm", True, npm_bin is not None, query_version_line(npm_bin)),
        ProbeItem("cargo", False, cargo_bin is not None, query_version_line(cargo_bin)),
        ProbeItem("rustc", False, rustc_bin is not None, query_version_line(rustc_bin)),
        ProbeItem(
            "host_bridge",
            False,
            bridge_bin.exists(),
            f"built ({bridge_bin.relative_to(REPO_ROOT)})" if bridge_bin.exists() else "not built yet (auto-built on v2 launch)",
        ),
        ProbeItem(
            "electron:v2",
            False,
            (DESKTOP_V2_DIR / "node_modules" / "electron").exists(),
            "installed" if (DESKTOP_V2_DIR / "node_modules" / "electron").exists() else "missing (auto-installed via npm ci)",
        ),
        ProbeItem(
            "electron:v1",
            False,
            (DESKTOP_V1_DIR / "node_modules" / "electron").exists(),
            "installed" if (DESKTOP_V1_DIR / "node_modules" / "electron").exists() else "missing (auto-installed via npm ci)",
        ),
        ProbeItem(
            "electron:rig",
            False,
            (SHELL_RIG_DIR / "node_modules" / "electron").exists(),
            "installed" if (SHELL_RIG_DIR / "node_modules" / "electron").exists() else "missing (auto-installed via npm ci)",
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
        print(f"Doctor result: {missing_required} required tool(s) missing. Please install Node.js 20+ and npm.", file=sys.stderr)
        return 1

    print("Doctor result: READY (Core runtime & scripting toolchains verified).")
    return 0


def cmd_install(args: argparse.Namespace) -> int:
    target_map: dict[str, list[Path]] = {
        "all": [DESKTOP_V1_DIR, DESKTOP_V2_DIR, SHELL_RIG_DIR],
        "v2": [DESKTOP_V2_DIR],
        "v1": [DESKTOP_V1_DIR],
        "rig": [SHELL_RIG_DIR],
    }
    for app_dir in target_map[args.target]:
        rc = ensure_npm_installed(app_dir, force_ci=True)
        if rc != 0:
            return rc

    if args.with_rust:
        rc = ensure_host_bridge_built()
        if rc != 0:
            return rc
    return 0


def cmd_run(args: argparse.Namespace) -> int:
    target: DesktopTarget = args.target
    npm_bin = resolve_executable("npm")
    if not npm_bin:
        print("[ERROR] 'npm' was not found on PATH.", file=sys.stderr)
        return 1

    if target == "v2":
        if not args.skip_install:
            rc = ensure_npm_installed(DESKTOP_V2_DIR, force_ci=False)
            if rc != 0:
                return rc
            rc = ensure_host_bridge_built()
            if rc != 0:
                return rc
        return run_step([npm_bin, "start"], cwd=DESKTOP_V2_DIR, label="Launching GhostShell 2.0 Desktop")

    if target == "v1":
        if not args.skip_install:
            rc = ensure_npm_installed(DESKTOP_V1_DIR, force_ci=False)
            if rc != 0:
                return rc
        return run_step([npm_bin, "start"], cwd=REPO_ROOT / "apps" / "desktop", label="Launching GhostShell Desktop")

    if not args.skip_install:
        rc = ensure_npm_installed(SHELL_RIG_DIR, force_ci=False)
        if rc != 0:
            return rc
    return run_step([npm_bin, "run", "electron"], cwd=SHELL_RIG_DIR, label="Launching GhostShell 2.0 Shell UI Rig")


def cmd_shell(args: argparse.Namespace) -> int:
    node = resolve_executable("node")
    if not node:
        print("Install Node.js to use ShellLoom.", file=sys.stderr)
        return 1
    if args.action != "plan":
        result = ensure_npm_installed(DESKTOP_V1_DIR)
        if result:
            return result
    cmd = [node, str(DESKTOP_V1_DIR / "shell.js"), args.action]
    if args.action == "create":
        cmd.extend([args.name, "--from", str(args.folder.resolve())])
        if args.deploy:
            cmd.append("--deploy")
    elif args.action == "deploy":
        cmd.append(args.slug)
    return run_step(cmd)


def cmd_serve(args: argparse.Namespace) -> int:
    node_bin = resolve_executable("node")
    if not node_bin:
        print("[ERROR] 'node' was not found on PATH.", file=sys.stderr)
        return 1

    if not args.skip_install:
        if resolve_executable("npm"):
            rc = ensure_npm_installed(SHELL_RIG_DIR, force_ci=False)
            if rc != 0:
                return rc
        if resolve_executable("cargo"):
            rc = ensure_host_bridge_built()
            if rc != 0:
                return rc

    env = os.environ.copy()
    env["HOST"] = "127.0.0.1"
    env["PORT"] = str(args.port)
    env["GHOSTSHELL_BRIDGE_PORT"] = str(args.bridge_port)
    if args.ephemeral:
        env["GHOSTSHELL_EPHEMERAL"] = "1"
    if not env.get("GHOSTSHELL_BRIDGE_TOKEN", "").strip():
        env["GHOSTSHELL_BRIDGE_TOKEN"] = secrets.token_hex(32)

    print("========================================================================================")
    print(" GhostShell 2.0 — Progressive Workbench & Component Test Server")
    print(f" URL            : http://127.0.0.1:{args.port}/?workbench=1")
    print(f" Bridge Port    : {'ephemeral (loopback 127.0.0.1)' if args.bridge_port == 0 else args.bridge_port}")
    print(" Press Ctrl+C to stop.")
    print("========================================================================================")
    try:
        proc = subprocess.run([node_bin, "server.js"], cwd=SHELL_RIG_DIR, env=env, check=False)
        return int(proc.returncode)
    except KeyboardInterrupt:
        print("\n[INFO] Workbench server stopped cleanly.")
        return 0


def cmd_android(args: argparse.Namespace) -> int:
    stack: AndroidStack = args.stack
    action: AndroidAction = args.action
    project_dir = ANDROID_V2_DIR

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
    return run_step([gradle_cmd, task], cwd=project_dir, label=f"Android ({stack}) Gradle {task}")


def cmd_check(_args: argparse.Namespace) -> int:
    rc = run_step(
        [sys.executable, str(REPO_ROOT / "scripts" / "oss" / "verify_hygiene.py")],
        cwd=REPO_ROOT,
        label="Running OSS Repository Hygiene Audit",
    )
    if rc != 0:
        return rc

    rc = run_step(
        [sys.executable, str(REPO_ROOT / "v2" / "tests" / "test_ui_lint.py")],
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

    def run_desktop1() -> int:
        if not npm_bin:
            print("[ERROR] 'npm' not found on PATH.", file=sys.stderr)
            return 1
        return run_step([npm_bin, "test"], cwd=DESKTOP_V1_DIR, label="Running Desktop 1.0 Full 15-Suite Runner")

    def run_desktop2() -> int:
        if not npm_bin:
            print("[ERROR] 'npm' not found on PATH.", file=sys.stderr)
            return 1
        rc_b = ensure_host_bridge_built()
        if rc_b != 0:
            return rc_b
        return run_step([npm_bin, "test"], cwd=DESKTOP_V2_DIR, label="Running Desktop 2.0 Smoke, RPC Stress & Modular CRUD Suites")

    def run_rig() -> int:
        if not npm_bin:
            print("[ERROR] 'npm' not found on PATH.", file=sys.stderr)
            return 1
        return run_step([npm_bin, "test"], cwd=SHELL_RIG_DIR, label="Running Shell UI Rig Invariant Suite")

    def run_python() -> int:
        py_suites = [
            REPO_ROOT / "v2" / "tests" / "test_ui_lint.py",
            REPO_ROOT / "v2" / "tests" / "test_ui_interaction.py",
            REPO_ROOT / "v2" / "tests" / "test_adversarial_m4_ui_parity.py",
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
                "--test",
                "--workspace",
            ],
            cwd=REPO_ROOT,
            label="Running Rust Workspace Unit & Integration Tests",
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
        gallery_test = REPO_ROOT / "v2" / "tests" / "test_visual_gallery.py"
        if gallery_test.exists():
            return run_step(
                [sys.executable, "-m", "pytest", str(gallery_test), "-q"],
                cwd=REPO_ROOT,
                label="Running README & Gallery Integrity Suite",
            )
        return 0

    if scope == "desktop1":
        return run_desktop1()
    if scope == "desktop2":
        return run_desktop2()
    if scope == "rig":
        return run_rig()
    if scope == "python":
        return run_python()
    if scope == "rust":
        return run_rust()
    if scope == "visual":
        return run_visual()

    # scope == "all"
    for runner in (run_desktop1, run_desktop2, run_rig, run_python, run_visual):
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

    stack_dirs: dict[str, list[Path]] = {
        "all": [DESKTOP_V2_DIR, DESKTOP_V1_DIR, SHELL_RIG_DIR],
        "v2": [DESKTOP_V2_DIR],
        "v1": [DESKTOP_V1_DIR],
        "rig": [SHELL_RIG_DIR],
    }
    raw_dir = Path(tempfile.mkdtemp(prefix="ghostshell-vis-raw-"))
    try:
        for app_dir in stack_dirs[args.stack]:
            rc = ensure_npm_installed(app_dir, force_ci=False)
            if rc != 0:
                return rc
            if app_dir == DESKTOP_V2_DIR:
                rc = ensure_host_bridge_built()
                if rc != 0:
                    return rc
            cmd: list[str] = [npm_bin, "run", "screenshots", "--", f"--out-dir={raw_dir}"]
            rc = run_step(cmd, cwd=app_dir, label=f"Capturing Electron screenshots in {app_dir.relative_to(REPO_ROOT)}")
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
        description="GhostShell Unified Developer CLI (Windows 10/11 & Android 8.0+ Today; macOS & iOS Coming Soon).",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_doc = sub.add_parser("doctor", help="Inspect local Node, Electron, Rust, Python, and Android toolchains.")
    p_doc.set_defaults(func=cmd_doctor)

    p_inst = sub.add_parser("install", help="Install npm dependencies across desktop apps.")
    p_inst.add_argument("--target", choices=["all", "v2", "v1", "rig"], default="all")
    p_inst.add_argument("--with-rust", action="store_true", help="Also compile release host_bridge binary.")
    p_inst.set_defaults(func=cmd_install)

    p_run = sub.add_parser("run", help="Launch Desktop 2.0 (v2), Desktop 1.0 (v1), or Shell UI Rig (rig).")
    p_run.add_argument("--target", choices=["v2", "v1", "rig"], default="v2")
    p_run.add_argument("--skip-install", action="store_true", help="Skip automatic npm ci / host_bridge build checks.")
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

    p_srv = sub.add_parser(
        "serve",
        help="Start the Progressive Workbench & Component Test Server on 127.0.0.1.",
    )
    p_srv.add_argument("--port", type=int, default=4173, help="Loopback HTTP port (default: 4173).")
    p_srv.add_argument(
        "--bridge-port",
        type=int,
        default=0,
        help="Native host_bridge loopback HTTP port (default: 0 ephemeral).",
    )
    p_srv.add_argument("--ephemeral", action="store_true", help="Run native host_bridge in ephemeral memory mode.")
    p_srv.add_argument("--skip-install", action="store_true", help="Skip automatic npm / Rust build checks.")
    p_srv.set_defaults(func=cmd_serve)

    p_and = sub.add_parser("android", help="Test, assemble, or install Android 2.0 / 1.0 apps.")
    p_and.add_argument("--stack", choices=["v2", "v1"], default="v2")
    p_and.add_argument("--action", choices=["test", "assemble", "install"], default="install")
    p_and.set_defaults(func=cmd_android)

    p_chk = sub.add_parser("check", help="Run OSS hygiene audit, static UI lint, and optional Cargo check.")
    p_chk.set_defaults(func=cmd_check)

    p_tst = sub.add_parser("test", help="Run automated test suites.")
    p_tst.add_argument(
        "--scope",
        choices=["all", "rust", "desktop1", "desktop2", "rig", "python", "visual"],
        default="all",
    )
    p_tst.set_defaults(func=cmd_test)

    p_scr = sub.add_parser("screenshots", help="Capture deterministic Electron visual screenshots.")
    p_scr.add_argument("--stack", choices=["all", "v2", "v1", "rig"], default="all")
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
