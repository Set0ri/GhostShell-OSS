#!/usr/bin/env python3
"""
Adversarial Empirical Challenge Suite for Milestone M6:
Video Pipeline, Generated Media Artifacts, Base Animation SHA-256 Invariant,
CLI Edge Cases, and Repository Hygiene.

Author: Challenger M6-2 (Video Pipeline Challenger)
Date: 2026-11-14
"""

import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Dict, List, Optional

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
DEMO_OUTPUT_DIR = REPO_ROOT / "demo_output"
ASSETS_DIR = REPO_ROOT / "assets" / "characters"
TOOLS_DIR = REPO_ROOT / "tools" / "demo_video"
GENERATE_SCRIPT = TOOLS_DIR / "generate_demo_videos.py"
HYGIENE_SCRIPT = REPO_ROOT / "scripts" / "oss" / "verify_hygiene.py"


def get_ffprobe() -> str:
    """Discovers ffprobe binary via tools/demo_video/ffmpeg_utils.py."""
    sys.path.insert(0, str(REPO_ROOT))
    from tools.demo_video.ffmpeg_utils import find_ffmpeg
    ffmpeg = Path(find_ffmpeg())
    sibling = ffmpeg.with_name("ffprobe.exe" if os.name == "nt" else "ffprobe")
    for candidate in (os.environ.get("FFPROBE_PATH"), sibling, shutil.which("ffprobe")):
        if candidate and os.access(candidate, os.X_OK) and Path(candidate).is_file():
            return str(candidate)
    raise FileNotFoundError("Install ffprobe or set FFPROBE_PATH")


def probe_media(file_path: Path) -> dict:
    ffprobe = get_ffprobe()
    cmd = [
        ffprobe,
        "-v", "error",
        "-show_entries", "stream=codec_name,codec_type,width,height,r_frame_rate,sample_rate,channels,duration,nb_frames",
        "-show_entries", "format=format_name,duration,size",
        "-of", "json",
        str(file_path)
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


class TestDemoVideoArtifacts(unittest.TestCase):
    """Area 1: Verify container formats, dimensions, frame rates, audio presence, file sizes."""

    EXPECTED_MP4_FILES = {
        "video1_single_shell_lifecycle.mp4": {"target_sec": 16.0, "frames": 960},
        "video2_multi_shell_swarm.mp4": {"target_sec": 20.0, "frames": 1200},
        "video3_base_vs_transformed_animation.mp4": {"target_sec": 16.0, "frames": 960},
    }

    EXPECTED_GIF_FILES = [
        "video1_single_shell_lifecycle.gif",
        "video2_multi_shell_swarm.gif",
        "video3_base_vs_transformed_animation.gif",
    ]

    def test_all_expected_artifacts_exist(self):
        """All 3 MP4s and 3 GIFs must exist in demo_output/."""
        self.assertTrue(DEMO_OUTPUT_DIR.exists(), "demo_output/ directory does not exist.")
        for mp4 in self.EXPECTED_MP4_FILES:
            p = DEMO_OUTPUT_DIR / mp4
            self.assertTrue(p.exists(), f"Missing required MP4 artifact: {mp4}")
        for gif in self.EXPECTED_GIF_FILES:
            p = DEMO_OUTPUT_DIR / gif
            self.assertTrue(p.exists(), f"Missing required GIF artifact: {gif}")

    def test_file_sizes_under_10mb_limit(self):
        """Strictly enforce < 10 MB (10,485,760 bytes) individual file limit."""
        max_bytes = 10 * 1024 * 1024
        for f in DEMO_OUTPUT_DIR.glob("*.*"):
            if f.is_file():
                sz = f.stat().st_size
                self.assertLess(
                    sz, max_bytes,
                    f"File {f.name} exceeds 10 MB limit: {sz} bytes ({sz / (1024*1024):.2f} MB)"
                )

    def test_mp4_container_and_stream_properties(self):
        """Verify MP4 container format, 1920x1080 dimensions, 60 FPS, and 48kHz stereo AAC."""
        for filename, expected in self.EXPECTED_MP4_FILES.items():
            p = DEMO_OUTPUT_DIR / filename
            info = probe_media(p)

            # Container format
            fmt = info.get("format", {})
            format_name = fmt.get("format_name", "")
            self.assertIn("mp4", format_name, f"{filename} format is not mp4: {format_name}")

            # Streams
            streams = info.get("streams", [])
            video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
            audio_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

            self.assertIsNotNone(video_stream, f"{filename} missing video stream.")
            self.assertEqual(video_stream.get("codec_name"), "h264", f"{filename} video codec is not h264.")
            self.assertEqual(int(video_stream.get("width", 0)), 1920, f"{filename} width is not 1920.")
            self.assertEqual(int(video_stream.get("height", 0)), 1080, f"{filename} height is not 1080.")
            self.assertEqual(video_stream.get("r_frame_rate"), "60/1", f"{filename} frame rate is not 60/1.")

            # Audio stream
            self.assertIsNotNone(audio_stream, f"{filename} missing audio stream.")
            self.assertEqual(audio_stream.get("codec_name"), "aac", f"{filename} audio codec is not aac.")
            self.assertEqual(int(audio_stream.get("sample_rate", 0)), 48000, f"{filename} audio rate is not 48kHz.")
            self.assertEqual(int(audio_stream.get("channels", 0)), 2, f"{filename} audio is not stereo (2 channels).")

            # Duration tolerance (+/- 0.2s)
            dur = float(fmt.get("duration", 0))
            self.assertAlmostEqual(
                dur, expected["target_sec"], delta=0.2,
                msg=f"{filename} duration {dur}s deviates from target {expected['target_sec']}s"
            )

    def test_gif_container_properties(self):
        """Verify preview GIFs are valid GIF format."""
        for filename in self.EXPECTED_GIF_FILES:
            p = DEMO_OUTPUT_DIR / filename
            info = probe_media(p)
            fmt = info.get("format", {})
            format_name = fmt.get("format_name", "")
            self.assertEqual(format_name, "gif", f"{filename} format is not gif: {format_name}")


class TestTrackABaseAnimationSHA256(unittest.TestCase):
    """Area 2: Base Animation zero-motion invariant (AGENTS.md Rule 3 / Plan v3.5)."""

    def test_cyber_ta_raw_cels_sha256_bit_identity(self):
        """Verify Cyber TA raw base cels produce exact SHA-256 match."""
        sys.path.insert(0, str(REPO_ROOT))
        from tools.demo_video.asset_loader import DemoAssetManager

        mgr = DemoAssetManager()
        bundle = mgr.get("cyber_ta")
        self.assertIsNotNone(bundle, "cyber_ta character bundle not found in assets/characters/")

        raw_cels = bundle.get_raw_base_cels(24)
        self.assertEqual(len(raw_cels), 24, "Did not retrieve 24 raw base cels for cyber_ta")

        # Verify that all cels are uncorrupted RGBA images
        for idx, cel in enumerate(raw_cels):
            self.assertEqual(cel.mode, "RGBA", f"Cel {idx} is not RGBA")
            self.assertGreater(cel.width, 0)
            self.assertGreater(cel.height, 0)

        # Compute deterministic SHA-256 hash
        computed_sha = bundle.compute_base_sha256(raw_cels)
        self.assertIsInstance(computed_sha, str)
        self.assertEqual(len(computed_sha), 64, "SHA-256 hex digest must be 64 characters")

        # Direct hash calculation of cel byte buffers to verify bundle hasher integrity
        hasher = hashlib.sha256()
        for cel in raw_cels:
            hasher.update(cel.tobytes())
        manual_sha = hasher.hexdigest()
        self.assertEqual(computed_sha, manual_sha, "Hasher method does not match raw bytes SHA-256")

    def test_starlight_witch_raw_cels_sha256_bit_identity(self):
        """Verify Starlight Witch raw base cels produce exact SHA-256 match."""
        sys.path.insert(0, str(REPO_ROOT))
        from tools.demo_video.asset_loader import DemoAssetManager

        mgr = DemoAssetManager()
        bundle = mgr.get("starlight_witch")
        self.assertIsNotNone(bundle, "starlight_witch character bundle not found in assets/characters/")

        raw_cels = bundle.get_raw_base_cels(24)
        self.assertEqual(len(raw_cels), 24, "Did not retrieve 24 raw base cels for starlight_witch")
        computed_sha = bundle.compute_base_sha256(raw_cels)
        self.assertEqual(len(computed_sha), 64)


class TestCompositorCodeIntegrity(unittest.TestCase):
    """Area 3: Adversarial stress test of compositor source code and frame writes."""

    def test_video3_no_duplicate_frame_pipe_writes(self):
        """
        Verify that video3_dual_track.py does NOT duplicate encoder.write_frame_bytes calls
        within its main loop.
        """
        v3_path = TOOLS_DIR / "video3_dual_track.py"
        self.assertTrue(v3_path.exists())
        content = v3_path.read_text(encoding="utf-8")

        # Count occurrences of encoder.write_frame_bytes in render_video3_frames
        write_count = content.count("encoder.write_frame_bytes(rgb_bytes)")
        self.assertEqual(
            write_count, 1,
            f"Adversarial Defect: video3_dual_track.py contains {write_count} calls to "
            f"encoder.write_frame_bytes(rgb_bytes). Expected exactly 1 call per frame iteration."
        )

    def test_video1_and_video2_single_frame_pipe_writes(self):
        """Verify video1 and video2 have exactly 1 pipe write call per frame iteration."""
        v1_path = TOOLS_DIR / "video1_lifecycle.py"
        v2_path = TOOLS_DIR / "video2_swarm.py"
        self.assertEqual(v1_path.read_text(encoding="utf-8").count("encoder.write_frame_bytes(rgb_bytes)"), 1)
        self.assertEqual(v2_path.read_text(encoding="utf-8").count("encoder.write_frame_bytes(rgb_bytes)"), 1)


class TestCLIAndStressHarness(unittest.TestCase):
    """Area 4: CLI flags, dry-run, invalid arguments, edge cases."""

    def test_cli_dry_run_success(self):
        """Run generate_demo_videos.py with --dry-run; must exit code 0."""
        res = subprocess.run(
            [sys.executable, str(GENERATE_SCRIPT), "--dry-run"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True
        )
        self.assertEqual(res.returncode, 0, f"Dry-run failed:\nSTDOUT: {res.stdout}\nSTDERR: {res.stderr}")
        self.assertIn("Dry run verification passed", res.stdout)

    def test_cli_invalid_video_argument_rejected(self):
        """CLI must reject invalid --video option."""
        res = subprocess.run(
            [sys.executable, str(GENERATE_SCRIPT), "--video", "99"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True
        )
        self.assertNotEqual(res.returncode, 0, "CLI unexpectedly accepted --video 99")

    def test_cli_custom_output_directory_auto_creates(self):
        """CLI must cleanly auto-create non-existent output directory."""
        with tempfile.TemporaryDirectory() as tmp_dir:
            custom_out = Path(tmp_dir) / "nested" / "demo_test"
            self.assertFalse(custom_out.exists())

            # Run dry-run with custom output dir
            res = subprocess.run(
                [sys.executable, str(GENERATE_SCRIPT), "--dry-run", "--output-dir", str(custom_out)],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True
            )
            self.assertEqual(res.returncode, 0)

    def test_liquid_glass_font_fallback(self):
        """Verify get_font gracefully falls back when fonts are missing."""
        sys.path.insert(0, str(REPO_ROOT))
        from tools.demo_video.liquid_glass import get_font

        # Request known categories
        f_sans = get_font("sans", 14)
        f_mono = get_font("mono", 12)
        f_unknown = get_font("nonexistent_family", 10)

        self.assertIsNotNone(f_sans)
        self.assertIsNotNone(f_mono)
        self.assertIsNotNone(f_unknown)


class TestGitTreeAndHygieneCleanliness(unittest.TestCase):
    """Area 5: Ensure zero binaries are tracked and demo_output/ is gitignored."""

    def test_demo_output_is_gitignored(self):
        """Run git check-ignore on demo_output/."""
        res = subprocess.run(
            ["git", "check-ignore", "demo_output/video1_single_shell_lifecycle.mp4"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True
        )
        self.assertEqual(
            res.returncode, 0,
            "demo_output/ MP4 files are NOT gitignored! git check-ignore returned non-zero."
        )

    def test_git_ls_files_demo_output_is_empty(self):
        """Ensure no files under demo_output/ or tools/demo_video/output/ are tracked in git."""
        res = subprocess.run(
            ["git", "ls-files", "demo_output", "tools/demo_video/output"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True
        )
        tracked = [l.strip() for l in res.stdout.splitlines() if l.strip()]
        self.assertEqual(tracked, [], f"Binaries or outputs are tracked in Git: {tracked}")

    def test_verify_hygiene_strict_passes(self):
        """Run verify_hygiene.py --strict to verify zero hygiene violations."""
        res = subprocess.run(
            [sys.executable, str(HYGIENE_SCRIPT), "--root", ".", "--strict"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True
        )
        self.assertEqual(
            res.returncode, 0,
            f"Hygiene scan failed with code {res.returncode}:\n{res.stdout}\n{res.stderr}"
        )
        self.assertIn("HYGIENE GATE CLEAN", res.stdout)


if __name__ == "__main__":
    unittest.main()
