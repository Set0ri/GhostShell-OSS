#!/usr/bin/env python3
"""
Adversarial Empirical Challenge Suite for Milestone M5:
Hygiene Gate, Pack Gitignoring, Provenance, and Local Shell Migration CLI.

Author: Challenger M5 (challenger_m5_1)
Date: 2026-11-14
"""

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from typing import Dict, List, Set, Tuple

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
MIGRATE_SCRIPT = REPO_ROOT / "tools" / "migrate_local_shells.py"
HYGIENE_SCRIPT = REPO_ROOT / "scripts" / "oss" / "verify_hygiene.py"
RELEASE_TEST_SCRIPT = REPO_ROOT / "scripts" / "oss" / "test_oss_release.py"
PROVENANCE_FILE = REPO_ROOT / "assets" / "PROVENANCE.json"
PACKS_DIR = REPO_ROOT / "packs" / "local_imported"
CHARACTERS_DIR = REPO_ROOT / "assets" / "characters"

BLOCKED_FRANCHISE_SLUGS = {
    "luffy", "zoro", "nami", "sanji", "chopper", "robin", "franky", "brook", "jinbe", "law",
    "draco", "harry", "jinx", "vi", "caitlyn", "ekko", "mel",
    "cc_24fps", "zero_lelouch", "rei_ayanami", "zerotwo", "hatsune_miku",
    "gojo", "nezuko", "yor_forger", "yoruichi", "hinata", "korra", "roz", "menhera", "jennie", "lisa", "roxie"
}

BLOCKED_EXTS = {".exe", ".dll", ".so", ".dylib", ".node", ".apk", ".aab", ".wal", ".wal-shm", ".lnk", ".keystore", ".jks", ".pyc"}
BLOCKED_EXACT_FILENAMES = {
    "PROGRESS_CHECKPOINT.json",
    ".token_tracker.json",
    "token_counter.py",
    "stage_release.py",
    "debug.keystore",
    "checkpoint.wal",
    "desktop_settings.json",
    "local.properties",
    ".env",
    "Thumbs.db",
    ".DS_Store",
}


class TestHygieneAndPathLeakage(unittest.TestCase):
    """Area 1: Hygiene and Path Leakage Empirical Checks"""

    def test_no_private_host_paths_in_tracked_files(self):
        """Scans tracked git files for private host paths or leaked UUIDs."""
        res = subprocess.run(["git", "ls-files"], cwd=str(REPO_ROOT), capture_output=True, text=True, check=True)
        tracked_files = [f.strip() for f in res.stdout.splitlines() if f.strip()]

        leak_patterns = [
            (re.compile(r"[A-Za-z]:[\\/][Uu]sers[\\/]"), "Windows host user path (C:\\Users\\)"),
            (re.compile(r"\/Users\/[a-zA-Z0-9_-]+"), "macOS host user path (/Users/...)"),
            (re.compile(r"\/home\/(?!runner\b)[a-zA-Z0-9_-]+"), "Linux host user path (/home/...)"),
            (re.compile(r"[A-Za-z]:[\\/].*?[\\/]TinyAI\b", re.IGNORECASE), "TinyAI workspace path"),
            (re.compile(r"\.gemini[\\/]antigravity[\\/]brain[\\/]"), "Antigravity brain UUID path"),
        ]

        scannable_exts = {".py", ".rs", ".kt", ".kts", ".js", ".mjs", ".cjs", ".json", ".toml", ".md", ".txt", ".yml", ".yaml", ".bat", ".sh", ".css", ".html"}
        
        leaks = []
        for rel_path in tracked_files:
            file_path = REPO_ROOT / rel_path
            if not file_path.exists() or file_path.suffix.lower() not in scannable_exts:
                continue
            if "test_adversarial_m5_empirical_challenger.py" in rel_path or "scan_franchise_leak.py" in rel_path:
                continue
            try:
                content = file_path.read_text(encoding="utf-8", errors="ignore")
                for line_no, line in enumerate(content.splitlines(), start=1):
                    for pat, desc in leak_patterns:
                        if pat.search(line):
                            leaks.append(f"{rel_path}:{line_no} [{desc}] -> {line.strip()[:100]}")
            except Exception as e:
                self.fail(f"Could not read {rel_path}: {e}")

        self.assertEqual(leaks, [], f"Found private host path leaks in tracked files:\n" + "\n".join(leaks))

    def test_no_blocked_extensions_tracked(self):
        """Verifies no binary or blocked extension files are tracked in git."""
        res = subprocess.run(["git", "ls-files"], cwd=str(REPO_ROOT), capture_output=True, text=True, check=True)
        tracked_files = [f.strip() for f in res.stdout.splitlines() if f.strip()]

        blocked = []
        for f in tracked_files:
            p = Path(f)
            if p.suffix.lower() in BLOCKED_EXTS:
                blocked.append(f"{f} (Blocked extension {p.suffix})")
            if p.name in BLOCKED_EXACT_FILENAMES:
                blocked.append(f"{f} (Blocked exact filename)")

        self.assertEqual(blocked, [], f"Tracked blocked files:\n" + "\n".join(blocked))

    def test_no_oversized_files_tracked(self):
        """Verifies all tracked files are strictly < 10 MB."""
        res = subprocess.run(["git", "ls-files"], cwd=str(REPO_ROOT), capture_output=True, text=True, check=True)
        tracked_files = [f.strip() for f in res.stdout.splitlines() if f.strip()]

        oversized = []
        max_bytes = 10 * 1024 * 1024
        for f in tracked_files:
            p = REPO_ROOT / f
            if p.is_file():
                sz = p.stat().st_size
                if sz > max_bytes:
                    oversized.append(f"{f} ({sz / (1024*1024):.2f} MB > 10 MB)")

        self.assertEqual(oversized, [], f"Tracked files exceeding 10 MB limit:\n" + "\n".join(oversized))

    def test_tier_a_character_directories_and_manifests(self):
        """Checks physical Tier-A rename and manifest presence."""
        self.assertTrue(CHARACTERS_DIR.is_dir(), "assets/characters must exist")

        # Must NOT exist
        self.assertFalse((CHARACTERS_DIR / "antigravity_ta_24fps").exists(), "antigravity_ta_24fps must be renamed")
        self.assertFalse((CHARACTERS_DIR / "antigravity_witch_24fps").exists(), "antigravity_witch_24fps must be renamed")
        self.assertFalse((CHARACTERS_DIR / "hot_ta").exists(), "hot_ta must be removed")
        self.assertFalse((CHARACTERS_DIR / "mentor_ta").exists(), "mentor_ta must be removed")
        self.assertFalse((CHARACTERS_DIR / "knight").exists(), "knight must be removed")
        self.assertFalse((CHARACTERS_DIR / "pip").exists(), "pip must be removed")

        # Must exist
        expected_renamed = ["cyber_ta", "starlight_witch"]
        for slug in expected_renamed:
            slug_dir = CHARACTERS_DIR / slug
            self.assertTrue(slug_dir.is_dir(), f"Core directory {slug} must exist")
            has_preview = (slug_dir / f"{slug}.png").is_file() or (slug_dir / "preview.png").is_file()
            self.assertTrue(has_preview, f"{slug} preview must exist")
            manifest = slug_dir / "shell.toml"
            self.assertTrue(manifest.is_file(), f"{slug}/shell.toml must exist")
            toml_content = manifest.read_text(encoding="utf-8")
            self.assertIn("ground_anchor_y = 236", toml_content)

        # Check all 13 physical character folders have shell.toml
        subdirs = [d for d in CHARACTERS_DIR.iterdir() if d.is_dir()]
        self.assertEqual(len(subdirs), 13, f"Expected exactly 13 character subdirectories, found {len(subdirs)}")
        for d in subdirs:
            self.assertTrue((d / "shell.toml").is_file(), f"Missing shell.toml in {d.name}")

    def test_franchise_slugs_purged_from_ffi_and_workbench(self):
        """Adversarially tests whether third-party franchise slugs leak into FFI and workbench."""
        # 1. ghostnshell-ffi engine.rs
        engine_rs = REPO_ROOT / "engine" / "crates" / "ghostnshell-ffi" / "src" / "engine.rs"
        self.assertTrue(engine_rs.is_file())
        engine_src = engine_rs.read_text(encoding="utf-8")

        # 2. workbench_m5.js
        m5_js = REPO_ROOT / "apps" / "desktop" / "shell_ui_rig" / "public" / "workbench_m5.js"
        self.assertTrue(m5_js.is_file())
        m5_src = m5_js.read_text(encoding="utf-8")

        violations = []
        for slug in BLOCKED_FRANCHISE_SLUGS:
            pattern = rf'["\']({slug}|{slug}_24fps)["\']|\b{slug}\b'
            # Look in ambient speech and duels in engine.rs
            for lno, line in enumerate(engine_src.splitlines(), start=1):
                if 2100 <= lno <= 2200 or "HarryDraco" in line or "trigger_harry_draco" in line:
                    m = re.search(pattern, line, re.IGNORECASE)
                    if m:
                        violations.append(f"engine.rs:{lno} [{slug}] -> {line.strip()[:80]}")

            # Look in workbench_m5.js
            for lno, line in enumerate(m5_src.splitlines(), start=1):
                m = re.search(pattern, line, re.IGNORECASE)
                if m:
                    violations.append(f"workbench_m5.js:{lno} [{slug}] -> {line.strip()[:80]}")

        self.assertEqual(violations, [], "Franchise slug leak detected in engine.rs or workbench_m5.js:\n" + "\n".join(violations[:15]))


class TestProvenanceManifest(unittest.TestCase):
    """Area 1 continued: Provenance Integrity Verification"""

    def test_provenance_json_integrity(self):
        """Verifies assets/PROVENANCE.json schema, hashes, and real file matches."""
        self.assertTrue(PROVENANCE_FILE.is_file(), "PROVENANCE.json must exist")
        data = json.loads(PROVENANCE_FILE.read_text(encoding="utf-8"))

        self.assertIn("assets", data, "PROVENANCE.json must contain 'assets' dictionary")
        self.assertEqual(data.get("license"), "CC-BY-4.0")
        self.assertEqual(data.get("default_author"), "Set0ri")

        assets_dict = data["assets"]
        self.assertGreaterEqual(len(assets_dict), 100, "Must have >= 100 entries")

        # Empirically verify cryptographic SHA-256 for at least 50 sampled cels
        sampled_keys = list(assets_dict.keys())
        step = max(1, len(sampled_keys) // 50)
        sampled_count = 0
        for i in range(0, len(sampled_keys), step):
            rel_asset_path = sampled_keys[i]
            entry = assets_dict[rel_asset_path]
            expected_hash = entry["sha256"]
            expected_size = entry["size_bytes"]

            target_file = REPO_ROOT / "assets" / rel_asset_path
            self.assertTrue(target_file.is_file(), f"Provenance target file does not exist: {target_file}")

            actual_size = target_file.stat().st_size
            self.assertEqual(actual_size, expected_size, f"Size mismatch for {rel_asset_path}")

            h = hashlib.sha256()
            h.update(target_file.read_bytes())
            actual_hash = h.hexdigest()
            self.assertEqual(actual_hash, expected_hash, f"SHA-256 mismatch for {rel_asset_path}")
            sampled_count += 1

        self.assertGreaterEqual(sampled_count, 40)


class TestGitignorePacks(unittest.TestCase):
    """The release bundles tracked packs alongside ignored personal imports."""

    def setUp(self):
        # Use the actual ignore rules without writing fixtures into a user's pack tree.
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.git("init", "-q", check=True)
        shutil.copy(REPO_ROOT / ".gitignore", self.root)
        self.fixture = "packs/local_imported/private_shell"
        pack = self.root / self.fixture
        pack.mkdir(parents=True)
        (pack / "manifest.json").write_text("{}", encoding="utf-8")

    def git(self, *args, **kwargs):
        return subprocess.run(["git", *args], cwd=self.root, capture_output=True, text=True, **kwargs)

    def test_packs_git_check_ignore(self):
        for suffix in ("", "/idle.gif", "/shell.toml", "/manifest.json", "/actions/idle.png"):
            res = self.git("check-ignore", "-v", self.fixture + suffix)
            self.assertEqual(res.returncode, 0, res.stdout)
            self.assertIn(".gitignore:", res.stdout)
        self.assertEqual(self.git("check-ignore", "packs/registry.json").returncode, 1)

    def test_packs_untracked_in_git_status(self):
        self.assertEqual(self.git("status", "--porcelain", "packs/", check=True).stdout, "")

    def test_packs_in_git_status_ignored(self):
        status = self.git("status", "--ignored", "-uall", "-s", "packs/", check=True)
        self.assertIn(f"!! {self.fixture}/manifest.json", status.stdout)

    def test_adversarial_git_add_rejection(self):
        res = self.git("add", "--dry-run", self.fixture)
        self.assertNotEqual(res.returncode, 0)
        self.assertIn("ignored by one of your .gitignore files", res.stderr + res.stdout)


class TestCLIMigrationAdversarial(unittest.TestCase):
    """Area 3: CLI Adversarial Boundary Testing (tools/migrate_local_shells.py)"""

    def test_missing_source_fails_cleanly(self):
        """Missing source argument and empty env var must exit with code 1."""
        env = os.environ.copy()
        env.pop("GHOSTSHELL_LOCAL_SHELLS_SOURCE", None)
        res = subprocess.run(
            [sys.executable, str(MIGRATE_SCRIPT)],
            cwd=str(REPO_ROOT),
            env=env,
            capture_output=True,
            text=True,
        )
        self.assertEqual(res.returncode, 1)
        self.assertIn("Usage error: Please provide --source", res.stderr)

    def test_nonexistent_source_directory_fails_cleanly(self):
        """Invalid non-existent source directory must exit with code 1."""
        res = subprocess.run(
            [sys.executable, str(MIGRATE_SCRIPT), "--source", "non_existent_folder_abc123"],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
        )
        self.assertEqual(res.returncode, 1)
        self.assertIn("is not a directory", res.stderr)

    def test_file_as_source_fails_cleanly(self):
        """File provided instead of directory must exit with code 1."""
        res = subprocess.run(
            [sys.executable, str(MIGRATE_SCRIPT), "--source", str(MIGRATE_SCRIPT)],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
        )
        self.assertEqual(res.returncode, 1)
        self.assertIn("is not a directory", res.stderr)

    def test_empty_source_directory_graceful_handling(self):
        """Empty source directory runs without crash and migrates 0 shells."""
        with tempfile.TemporaryDirectory() as empty_dir:
            res = subprocess.run(
                [sys.executable, str(MIGRATE_SCRIPT), "--source", empty_dir, "--dry-run"],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
            )
            self.assertEqual(res.returncode, 0)
            self.assertIn("0/46 shells migrated", res.stdout)

    def test_dry_run_leaves_dest_untouched(self):
        """Dry-run must not create files in destination."""
        with tempfile.TemporaryDirectory() as tmp_source, tempfile.TemporaryDirectory() as tmp_dest:
            mock_shell = Path(tmp_source) / "brook"
            mock_shell.mkdir(parents=True)
            (mock_shell / "idle.gif").write_bytes(b"GIF89a...")

            dest_path = Path(tmp_dest) / "test_dest"
            res = subprocess.run(
                [sys.executable, str(MIGRATE_SCRIPT), "--source", tmp_source, "--dest", str(dest_path), "--dry-run"],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
            )
            self.assertEqual(res.returncode, 0)
            self.assertFalse(dest_path.exists(), "Dry-run must not create destination directory")

    def test_adversarial_asset_filtering_and_security(self):
        """Tests that blocked extensions, oversized files (>10MB), and dotfiles are filtered out."""
        with tempfile.TemporaryDirectory() as tmp_source, tempfile.TemporaryDirectory() as tmp_dest:
            mock_shell = Path(tmp_source) / "brook"
            mock_shell.mkdir(parents=True)

            # Valid asset
            (mock_shell / "idle.gif").write_bytes(b"GIF89a_valid_content")
            (mock_shell / "preview.png").write_bytes(b"\x89PNG\r\n\x1a\n_valid_png")

            # Malicious / blocked extension files
            (mock_shell / "payload.exe").write_bytes(b"MZ_malicious_pe")
            (mock_shell / "libevil.so").write_bytes(b"\x7fELF_malicious_so")
            (mock_shell / "journal.wal").write_bytes(b"WAL_bytes")
            (mock_shell / "app.apk").write_bytes(b"PK_apk_bytes")

            # Oversized file (> 10 MB)
            huge_file = mock_shell / "huge_bloat.png"
            with open(huge_file, "wb") as f:
                f.write(b"0" * (11 * 1024 * 1024))  # 11 MB

            # Blocked dotfiles and artifact names
            (mock_shell / ".token_tracker.json").write_text("{}", encoding="utf-8")
            (mock_shell / "validation_summary.json").write_text("{}", encoding="utf-8")
            (mock_shell / "checkpoint_2026.json").write_text("{}", encoding="utf-8")

            # Execute migration
            res = subprocess.run(
                [sys.executable, str(MIGRATE_SCRIPT), "--source", tmp_source, "--dest", tmp_dest],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
            )
            self.assertEqual(res.returncode, 0)
            self.assertIn("1/46 shells migrated", res.stdout)

            # Check migrated output in clean_slug folder 'soul_bard'
            migrated_shell = Path(tmp_dest) / "soul_bard"
            self.assertTrue(migrated_shell.is_dir(), "soul_bard directory should exist")

            # Valid files must exist
            self.assertTrue((migrated_shell / "idle.gif").is_file())
            self.assertTrue((migrated_shell / "preview.png").is_file())
            self.assertTrue((migrated_shell / "shell.toml").is_file())
            self.assertTrue((migrated_shell / "manifest.json").is_file())

            # Blocked / malicious files must NOT exist
            self.assertFalse((migrated_shell / "payload.exe").exists(), "Blocked .exe was copied!")
            self.assertFalse((migrated_shell / "libevil.so").exists(), "Blocked .so was copied!")
            self.assertFalse((migrated_shell / "journal.wal").exists(), "Blocked .wal was copied!")
            self.assertFalse((migrated_shell / "app.apk").exists(), "Blocked .apk was copied!")
            self.assertFalse((migrated_shell / "huge_bloat.png").exists(), "Oversized file was copied!")
            self.assertFalse((migrated_shell / ".token_tracker.json").exists(), "Dotfile was copied!")
            self.assertFalse((migrated_shell / "validation_summary.json").exists(), "Validation artifact was copied!")
            self.assertFalse((migrated_shell / "checkpoint_2026.json").exists(), "Checkpoint was copied!")

    def test_migration_idempotency(self):
        """Running migration multiple times produces identical, non-corrupted output."""
        with tempfile.TemporaryDirectory() as tmp_source, tempfile.TemporaryDirectory() as tmp_dest:
            mock_shell = Path(tmp_source) / "chopper"
            mock_shell.mkdir(parents=True)
            (mock_shell / "walk.gif").write_bytes(b"GIF89a_walk_12345")

            # Run 1
            res1 = subprocess.run(
                [sys.executable, str(MIGRATE_SCRIPT), "--source", tmp_source, "--dest", tmp_dest],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
            )
            self.assertEqual(res1.returncode, 0)

            clean_target = Path(tmp_dest) / "candy_reindeer"
            self.assertTrue((clean_target / "shell.toml").is_file())
            toml1 = (clean_target / "shell.toml").read_text(encoding="utf-8")
            json1 = (clean_target / "manifest.json").read_text(encoding="utf-8")

            # Run 2
            res2 = subprocess.run(
                [sys.executable, str(MIGRATE_SCRIPT), "--source", tmp_source, "--dest", tmp_dest],
                cwd=str(REPO_ROOT),
                capture_output=True,
                text=True,
            )
            self.assertEqual(res2.returncode, 0)

            toml2 = (clean_target / "shell.toml").read_text(encoding="utf-8")
            json2 = (clean_target / "manifest.json").read_text(encoding="utf-8")

            self.assertEqual(toml1, toml2, "shell.toml changed on second migration run")
            self.assertEqual(json1, json2, "manifest.json changed on second migration run")


class TestMigratedRuntimePacks(unittest.TestCase):
    """Area 3 continued: Verification of the optional catalog and personal imports"""

    def test_existing_migrated_packs_invariants(self):
        """Every download must have a unique ID, pinned archive, and both kinds of preview."""
        registry = json.loads((PACKS_DIR.parent / "registry.json").read_text(encoding="utf-8"))
        slugs = {s["slug"] for s in registry["shells"]}
        self.assertEqual(len(slugs), 68)
        self.assertEqual(len(slugs), len(registry["shells"]))
        self.assertEqual(len(slugs), registry["count"])
        tracked = subprocess.check_output(
            ["git", "ls-files", "--", "packs/local_imported/"], cwd=REPO_ROOT, text=True
        ).splitlines()
        self.assertEqual(tracked, [], "A public clone must not embed personal packs")
        previews = REPO_ROOT / "assets" / "store_previews"
        self.assertEqual(json.loads((previews / "registry.json").read_text(encoding="utf-8")), registry)
        for entry in registry["shells"]:
            slug = entry["slug"]
            self.assertRegex(slug, r"^[a-z0-9_]+$")
            self.assertRegex(entry["sha256"], r"^[0-9a-f]{64}$")
            self.assertGreater(entry["sizeBytes"], 0)
            self.assertEqual(entry["zipFile"], f"zips/{slug}.zip")
            expected = (f"/{slug}.zip" if "/releases/download/" in entry["downloadUrl"]
                        else "/" + entry["zipFile"])
            self.assertTrue(entry["downloadUrl"].endswith(expected))
            self.assertTrue((previews / slug / "idle.gif").read_bytes().startswith(b"GIF8"))
            self.assertTrue((previews / slug / "preview.png").read_bytes().startswith(b"\x89PNG"))
        shell_dirs = [PACKS_DIR / slug for slug in sorted(slugs) if (PACKS_DIR / slug).exists()]
        for sdir in shell_dirs:
            shell_toml = sdir / "shell.toml"
            manifest_json = sdir / "manifest.json"
            self.assertTrue(shell_toml.is_file(), f"Missing shell.toml in {sdir.name}")
            self.assertTrue(manifest_json.is_file(), f"Missing manifest.json in {sdir.name}")

            toml_text = shell_toml.read_text(encoding="utf-8")
            self.assertIn("ground_anchor_y = 236", toml_text, f"{sdir.name}/shell.toml missing ground_anchor_y = 236")

            # Validate JSON
            manifest_data = json.loads(manifest_json.read_text(encoding="utf-8"))
            self.assertEqual(manifest_data.get("schema_version"), 1)
            self.assertEqual(manifest_data.get("pack"), "local_imported")
            self.assertEqual(manifest_data.get("slug"), sdir.name)

            # Check no blocked files
            for root, _, files in os.walk(sdir):
                for f in files:
                    fp = Path(root) / f
                    self.assertNotIn(fp.suffix.lower(), BLOCKED_EXTS, f"Blocked extension {fp.suffix} in {fp}")
                    self.assertLessEqual(fp.stat().st_size, 10 * 1024 * 1024, f"File {fp} exceeds 10 MB limit")


class TestWorkbenchM5Parity(unittest.TestCase):
    """Area 4: Workbench M5 UI Rig Parity & Slug Alignment"""

    def test_workbench_m5_zero_borders(self):
        """Verifies workbench_m5.js strictly enforces Zero Borders."""
        m5_js = REPO_ROOT / "apps" / "desktop" / "shell_ui_rig" / "public" / "workbench_m5.js"
        self.assertTrue(m5_js.is_file(), "workbench_m5.js must exist")

        content = m5_js.read_text(encoding="utf-8")

        # Zero borders rule: check for non-zero / non-none borders
        border_pattern = re.compile(
            r"\bborder(?:-(?:top|bottom|left|right|width|style|color))?\s*:\s*(?!\s*(?:none\b|0\b))[^;]+",
            re.IGNORECASE,
        )
        border_violations = border_pattern.findall(content)
        self.assertEqual(border_violations, [], f"Border violations in workbench_m5.js: {border_violations}")
        self.assertIn("FLOOR_Y = 236", content, "workbench_m5.js must define FLOOR_Y = 236")

    def test_workbench_m5_slug_alignment_with_migrated_packs(self):
        """Verifies that all active Tier B slugs in workbench_m5.js match the distributed catalog and miniature previews."""
        m5_js = REPO_ROOT / "apps" / "desktop" / "shell_ui_rig" / "public" / "workbench_m5.js"
        self.assertTrue(m5_js.is_file(), "workbench_m5.js must exist")
        content = m5_js.read_text(encoding="utf-8")

        # Extract TIER_B_CANONICAL_SHELLS slug entries
        tier_b = content.split("export const TIER_B_CANONICAL_SHELLS =", 1)[1].split("].map", 1)[0]
        tier_b_slugs = re.findall(r"slug:\s*'([^']+)'", tier_b)
        self.assertEqual(len(tier_b_slugs), 68)
        self.assertEqual(set(tier_b_slugs), {row["slug"] for row in json.loads(
            (REPO_ROOT / "packs" / "registry.json").read_text())["shells"]})

        previews = REPO_ROOT / "assets" / "store_previews"
        self.assertEqual(set(tier_b_slugs), {p.name for p in previews.iterdir() if p.is_dir()})


if __name__ == "__main__":
    unittest.main(verbosity=2)
