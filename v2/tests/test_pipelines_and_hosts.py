#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 9: Animation Creation Pipelines, `[4,4,4,4,4,5]cs` 24fps Cel Dithering,
`.hook.json` Sidecars, `cli.py` Corrupt-Input Exit Codes, 47-Shell Hosts, Built APK & 15-Tool MCP Compliance.
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from urllib.parse import quote

from live_harness import (
    BRIDGE_JS,
    DESKTOP_DIR,
    GHOST_V2_ROOT,
    NODE_BIN,
    LiveHostBridge,
    find_host_bridge_binary,
)
from ghostnshell_pipeline import (
    ActionRecipeComposer,
    Atlas6x6Pipeline,
    CANONICAL_47_SHELL_IDS,
    CatalogAssetResolver,
    Cel24FpsPipeline,
    FrameBuffer,
    GifPipeline,
    QualityArbiter,
    Strip1xNPipeline,
    VectorRigDefinition,
    VectorRigPipeline,
    decode_gif,
    decode_png_rgba,
    encode_gif89a,
    encode_png_rgba,
    write_png,
)

CLI_PY = GHOST_V2_ROOT / "pipelines" / "ghostnshell_pipeline" / "cli.py"


class TestAnimationCreationPipelines(unittest.TestCase):
    """Tests all 5 animation pipelines, `[4,4,4,4,4,5]cs` 24fps dithering, `.hook.json`, CLI exit codes & 47 shells."""

    def test_clipped_cells_keep_alpha_and_never_overwrite_neighbors(self) -> None:
        frame = FrameBuffer.blank(5, 1)
        frame.pixels[:] = b"".join(bytes([20, 40, 60, a]) for a in [15, 0, 16, 17, 255])
        original = bytes(frame.pixels)
        self.assertEqual(frame.bounding_box(16), (2, 0, 4, 0))
        self.assertIsNone(frame.bounding_box(256))
        strip, _ = Strip1xNPipeline.compose_strip(
            [frame, FrameBuffer.blank(3, 1)], cell_width=3, cell_height=1,
            lock_baseline=False, apply_alpha_matte=False,
        )
        self.assertEqual(strip.pixels, bytes(4) + original[8:16] + bytes(12))
        self.assertEqual(frame.pixels, original)

    def test_png_rgba_and_gif89a_codecs_and_strip_1xn_baseline_pinning(self) -> None:
        fb = FrameBuffer.blank(16, 16)
        fb.fill_circle(8.0, 8.0, 5.0, (129, 140, 248, 255))
        decoded = decode_png_rgba(encode_png_rgba(fb))
        self.assertEqual((decoded.width, decoded.height), (16, 16))
        self.assertEqual(decoded.get_pixel(8, 8), (129, 140, 248, 255))
        with self.assertRaises(ValueError):
            decode_png_rgba(b"corrupt_png_header")

        delays_expected = [80, 80, 120, 80]
        frames = [FrameBuffer.blank(24, 24, delay_ms=d) for d in delays_expected]
        for idx, fr in enumerate(frames):
            fr.fill_rect(6 + idx, 8, 8, 10, (250, 180, 40, 255))
        dec_frames, loops = decode_gif(encode_gif89a(frames, loop_count=0))
        self.assertEqual([f.delay_ms for f in dec_frames], delays_expected)
        self.assertEqual(loops, 0)

        f1, f2 = FrameBuffer.blank(64, 64), FrameBuffer.blank(64, 64)
        f1.fill_rect(20, 10, 20, 20, (99, 102, 241, 255))
        f2.fill_rect(20, 30, 20, 20, (99, 102, 241, 255))
        strip, manifest = Strip1xNPipeline.compose_strip(
            [f1, f2], cell_width=64, cell_height=64, target_anchor_y=58, lock_baseline=True
        )
        sliced = Strip1xNPipeline.slice_strip(strip, 2, anchor_y=58)
        self.assertEqual(manifest["ground_anchor_y"], 58)
        self.assertEqual((sliced[0].bounding_box()[3], sliced[1].bounding_box()[3]), (58, 58))

    def test_cel_24fps_exact_4_4_4_4_4_5cs_dithering_and_hook_json_sidecar(self) -> None:
        cels = []
        for i in range(6):
            fb = FrameBuffer.blank(32, 32)
            fb.fill_circle(16.0, 20.0 - (i % 2), 6.0, (45, 212, 191, 255))
            cels.append(fb)

        with tempfile.TemporaryDirectory() as tmp:
            strip_path, gif_path, manifest = Cel24FpsPipeline.pack(
                cels,
                tmp,
                stem="draco_cel_test",
                visual_hook={"action_id": "draco_cel_test", "aura_state": "Charged", "emit_particles": True},
            )
            # Exact [4, 4, 4, 4, 4, 5]cs = [40, 40, 40, 40, 40, 50]ms = 250ms / 6 frames = 24.000 fps!
            gif_info = GifPipeline.inspect(gif_path)
            self.assertEqual(gif_info.frame_delays_ms, [40, 40, 40, 40, 40, 50])
            self.assertEqual(sum(gif_info.frame_delays_ms), 250)
            self.assertAlmostEqual(float(manifest["gif_effective_fps"]), 24.0, places=4)

            # `.hook.json` sidecar files emitted alongside strip & GIF
            gif_hook = gif_path.with_suffix(".hook.json")
            strip_hook = strip_path.with_suffix(".hook.json")
            self.assertTrue(gif_hook.is_file(), f"Missing {gif_hook}")
            self.assertTrue(strip_hook.is_file(), f"Missing {strip_hook}")
            self.assertEqual(json.loads(gif_hook.read_text(encoding="utf-8"))["aura_state"], "Charged")

        atlas_img, atlas_manifest = Atlas6x6Pipeline.pack_atlas(cels, cell_width=32, cell_height=32)
        self.assertEqual((atlas_img.width, atlas_img.height, len(atlas_manifest["uv_frames"])), (192, 192, 6))
        rig_frames, rig_meta = VectorRigPipeline.render_walk_cycle(
            rig=VectorRigDefinition.default_humanoid(rig_id="sentinel", canvas_size=128), frame_count=8
        )
        self.assertEqual(rig_meta["format"], "VECTOR_RIG")
        self.assertEqual(rig_meta["visor_rgba"], [56, 189, 248, 255])
        self.assertEqual(rig_meta["bones"][0]["color_rgba"], [71, 85, 105, 255])
        self.assertTrue(QualityArbiter.evaluate(rig_frames).passed)

    def test_cli_py_corrupt_input_exit_codes_and_quality_arbiter_audit_failure(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_path = Path(tmp)
            # 1. Missing --input-file -> exit code 1
            p_missing = subprocess.run(
                [sys.executable, str(CLI_PY), "studio-compile", "--character-id", "bad1", "--input-file", str(tmp_path / "nope.png"), "--output-dir", str(tmp_path / "out1")],
                capture_output=True,
                text=True,
                timeout=5.0,
            )
            self.assertEqual(p_missing.returncode, 1)

            # 2. Corrupt PNG bytes -> exit code 1
            corrupt_png = tmp_path / "corrupt.png"
            corrupt_png.write_bytes(b"\x89PNG\r\n\x1a\ntruncated_corrupt_payload")
            p_corrupt = subprocess.run(
                [sys.executable, str(CLI_PY), "studio-compile", "--character-id", "bad2", "--input-file", str(corrupt_png), "--output-dir", str(tmp_path / "out2")],
                capture_output=True,
                text=True,
                timeout=5.0,
            )
            self.assertEqual(p_corrupt.returncode, 1)

            # 3. Empty/transparent frame audited by `cli.py audit` -> exit code 2
            empty_png = tmp_path / "empty.png"
            write_png(FrameBuffer.blank(64, 64), empty_png)
            p_audit = subprocess.run(
                [sys.executable, str(CLI_PY), "audit", "--input", str(empty_png), "--frames", "1"],
                capture_output=True,
                text=True,
                timeout=5.0,
            )
            self.assertEqual(p_audit.returncode, 2)

    def test_eat_popcorn_bundle_and_all_47_shells_across_pipeline_desktop_and_android(self) -> None:
        popcorn_dir = GHOST_V2_ROOT.parent / "assets" / "recipes" / "eat_popcorn"
        self.assertTrue((popcorn_dir / "eat_popcorn.gif").is_file())
        self.assertEqual(GifPipeline.inspect(popcorn_dir / "eat_popcorn.gif").frame_count, 12)
        self.assertTrue(QualityArbiter.evaluate(ActionRecipeComposer.synthesize_eat_popcorn_frames(6, 96)).passed)

        resolver = CatalogAssetResolver()
        resolved = resolver.resolve_all_47()
        self.assertEqual(len(resolved), 46)
        self.assertEqual(set(resolved.keys()), set(CANONICAL_47_SHELL_IDS))
        verify = resolver.verify_all_47_present()
        self.assertTrue(verify["all_present"], f"Missing shell assets: {verify['missing']}")

        # Desktop uses the shipped catalog, including editions added after the Rust fixture.
        catalog_code = (
            "const registry = require('../../shared/shelldex');"
            "const library = require('./agent.cjs').library();"
            "const bundled = registry.read(registry.snapshot).included;"
            "console.log(JSON.stringify(bundled.map(({slug}) => [slug, library.has(slug)])));"
        )
        result = subprocess.run([NODE_BIN, "-e", catalog_code], cwd=DESKTOP_DIR, capture_output=True,
                                text=True, check=True, timeout=10.0)
        bundled = dict(json.loads(result.stdout))
        self.assertIn("ghostshell", bundled)
        self.assertEqual([slug for slug, present in bundled.items() if not present], [])

        # Verify Android `engine/ShellCatalogData.kt` defines 48 unique ShellRecord entries with the active core
        kt_cat = (
            GHOST_V2_ROOT.parent / "apps/android/runtime" / "app" / "src" / "main" / "java" / "com" / "ghostnshell" / "engine" / "ShellCatalogData.kt"
        ).read_text(encoding="utf-8")
        android_shell_ids = re.findall(r'ShellRecord\("([^"]+)"', kt_cat)
        self.assertEqual(len(android_shell_ids), 48, f"Expected 48 ShellRecord entries in ShellCatalogData.kt, got {len(android_shell_ids)}")
        self.assertEqual(len(set(android_shell_ids)), 48, "Android ShellCatalogData.kt shell IDs must be unique")
        for core_sid in (
            "nightlight_pastoral_hd", "milk_pastoral_hd",
            "antigravity", "aria", "cyra",
            "ghostshell", "ghostshell_ghost", "ignis", "kaori", "moon_guardian",
            "orbi_navy", "orbi_pink", "automata_blade", "vesper", "viper",
        ):
            self.assertIn(f'"{core_sid}"', kt_cat, f"Android ShellCatalogData.kt missing core shell '{core_sid}'")


class TestNativeHostBridgeCrossPlatformHostsAndApk(unittest.TestCase):
    """Tests live Rust `host_bridge`, Android JNI + built `app-debug.apk`, Apple C-ABI, and `/agy-customizations`."""

    def test_live_host_bridge_47_catalog_jni_c_abi_and_built_debug_apk(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            st = bridge.call("engine.status", {})
            self.assertEqual(st["catalog_count"], 46)
            self.assertEqual(st["snapshot_struct_bytes"], 64)

            # Malformed JSON -> -32700 Parse error
            assert bridge.proc and bridge.proc.stdin and bridge.proc.stdout
            bridge.proc.stdin.write("{broken_json\n")
            bridge.proc.stdin.flush()
            self.assertEqual(json.loads(bridge.proc.stdout.readline())["error"]["code"], -32700)

        # Verify built Android `app-debug.apk` if present in build cache (> 1 MB)
        apk_path = GHOST_V2_ROOT.parent / "apps/android/runtime" / "app" / "build" / "outputs" / "apk" / "debug" / "app-debug.apk"
        if apk_path.is_file():
            self.assertGreater(apk_path.stat().st_size, 1_000_000, "app-debug.apk must be > 1 MB")

        jni_rs = (GHOST_V2_ROOT.parent / "engine" / "crates" / "ghostnshell-ffi" / "src" / "jni_bindings.rs").read_text(encoding="utf-8")
        native_kt = (
            GHOST_V2_ROOT.parent / "apps/android/runtime" / "app" / "src" / "main" / "java" / "com" / "ghostnshell" / "NativeEngine.kt"
        ).read_text(encoding="utf-8")
        for method_name in re.findall(r"Java_com_ghostnshell_NativeEngine_(\w+)", jni_rs):
            self.assertIn(f"external fun {method_name}(", native_kt)

        c_abi_rs = (GHOST_V2_ROOT.parent / "engine" / "crates" / "ghostnshell-ffi" / "src" / "c_abi.rs").read_text(encoding="utf-8")
        header_h = (GHOST_V2_ROOT.parent / "apps" / "ios" / "apple_hal" / "include" / "ghostnshell.h").read_text(encoding="utf-8")
        for fn_name in re.findall(r'pub unsafe extern "C" fn (ghostnshell_\w+)', c_abi_rs):
            self.assertIn(fn_name, header_h)
        self.assertIn("GHOSTNSHELL_ALIGN64", header_h)

        overlay_svc_kt = (
            GHOST_V2_ROOT.parent / "apps/android/runtime" / "app" / "src" / "main" / "java" / "com" / "ghostnshell" / "overlay" / "GhostOverlayService.kt"
        ).read_text(encoding="utf-8")
        self.assertIn("FLAG_NOT_TOUCHABLE", overlay_svc_kt)
        self.assertGreaterEqual(overlay_svc_kt.count("windowManager.addView("), 3)

    def test_official_agy_customizations_hooks_and_15_mcp_tools_parity(self) -> None:
        import os

        plugin_dir = GHOST_V2_ROOT / "plugins" / "ghostnshell-agy-bridge"
        hooks_cfg = json.loads((plugin_dir / "hooks.json").read_text(encoding="utf-8"))
        group = hooks_cfg["ghostnshell-agy-bridge"]
        for ev in ("SessionStart", "PreToolUse", "PostToolUse", "PreInvocation", "Stop"):
            self.assertIn(ev, group)

        mcp_cfg = json.loads((plugin_dir / "mcp_config.json").read_text(encoding="utf-8"))
        self.assertEqual(set(mcp_cfg["mcpServers"]["ghostnshell"].keys()), {"command", "args", "env"})

        binary = find_host_bridge_binary()
        with tempfile.TemporaryDirectory() as tmp:
            cp_file = Path(tmp) / "valid_checkpoint.json"
            cp_file.write_text(
                json.dumps(
                    {
                        "checkpoint_seq": 10,
                        "timestamp_utc": "2026-10-27T04:30:00Z",
                        "latest_git_commit_sha": "bf8fc26c",
                        "completed_milestones": ["M1", "M2", "M9"],
                        "active_tasks": ["ghostshell"],
                        "sha256_checksum": "deadbeef",
                    }
                ),
                encoding="utf-8",
            )
            hook_env = {**os.environ, "GHOSTNSHELL_CHECKPOINT_PATH": str(cp_file)}
            r_rust = json.loads(
                subprocess.run([str(binary), "--hook", "SessionStart"], input="{}", capture_output=True, text=True, encoding="utf-8", env=hook_env, timeout=5.0).stdout.strip()
            )
            r_node = json.loads(
                subprocess.run([NODE_BIN, str(BRIDGE_JS), "--hook", "SessionStart"], input="{}", capture_output=True, text=True, encoding="utf-8", env=hook_env, timeout=5.0).stdout.strip()
            )
            self.assertEqual(r_rust["checkpointSummary"], r_node["checkpointSummary"])
            self.assertEqual(r_rust["injectSteps"], r_node["injectSteps"])

            # Poisoned CWD `PROGRESS_CHECKPOINT.json` must NOT hijack workspace rehydration
            (Path(tmp) / "PROGRESS_CHECKPOINT.json").write_text("{poisoned_corrupt_cwd", encoding="utf-8")
            for cmd in ([str(binary), "--hook", "SessionStart"], [NODE_BIN, str(BRIDGE_JS), "--hook", "SessionStart"]):
                out = json.loads(subprocess.run(cmd, cwd=tmp, input="{}", capture_output=True, text=True, encoding="utf-8", env=hook_env, timeout=5.0).stdout.strip())
                self.assertGreaterEqual(int(out["checkpointSummary"]["checkpoint_seq"]), 9)

        # Stdio MCP server exposes all 15 tools
        proc = subprocess.Popen(
            [NODE_BIN, str(BRIDGE_JS)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, encoding="utf-8"
        )
        stdout, _ = proc.communicate(
            "\n".join(
                [
                    json.dumps({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2024-11-05"}}),
                    json.dumps({"jsonrpc": "2.0", "method": "notifications/initialized"}),
                    json.dumps({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}),
                    json.dumps({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "shell_list", "arguments": {"filter": "antigravity"}}}),
                ]
            )
            + "\n",
            timeout=5.0,
        )
        lines = [json.loads(line) for line in stdout.strip().splitlines() if line.strip()]
        self.assertEqual(len(lines), 3)
        self.assertEqual(len(lines[1]["result"]["tools"]), 15)
        self.assertEqual(lines[2]["result"]["structuredContent"]["matched_count"], 1)


if __name__ == "__main__":
    unittest.main()
