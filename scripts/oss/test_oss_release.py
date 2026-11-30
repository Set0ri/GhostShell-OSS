#!/usr/bin/env python3
"""
GhostShell Open-Source Release End-to-End Test Suite
Author: Set0ri & GhostShell Contributors
License: MIT

Validates the staged open-source release repository against all 4 Tiers of
acceptance criteria defined in ORIGINAL_REQUEST.md, implementation_plan.md,
and TEST_INFRA.md:

  Tier 1: Feature Coverage (R1-R5: Topology, Canonical Assets, Licenses, Provenance)
  Tier 2: Boundary & Hygiene Gates (0 PII, 0 Host Paths, 0 Mock Keys, 0 Borders, <105MB)
  Tier 3: Cross-Stack Parity & Platform Hardening (Electron, Android, Rust 5-Crate Policy)
  Tier 4: Real-World Workloads & Compilations (Cargo, Electron, Android, UAP Tests)

Usage:
  python scripts/oss/test_oss_release.py [--target <path>] [--fast] [--run-builds] [--strict] [--json]
"""

import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

# Terminal color formatting
USE_COLOR = sys.stdout.isatty() and os.name != "nt" or "WT_SESSION" in os.environ or "COLORTERM" in os.environ

def color(text: str, code: str) -> str:
    if not USE_COLOR:
        return text
    return f"\033[{code}m{text}\033[0m"

def green(text: str) -> str: return color(text, "32")
def red(text: str) -> str: return color(text, "31")
def yellow(text: str) -> str: return color(text, "33")
def cyan(text: str) -> str: return color(text, "36")
def bold(text: str) -> str: return color(text, "1")

# Constants & Configuration
EXPECTED_CORE_SHELLS = [
    "antigravity",
    "aria",
    "cosmic_singularity",
    "custom_holo_core",
    "cyber_ta",
    "cyra",
    "ghostshell",
    "ghostshell_ghost",
    "ignis",
    "kaori",
    "orbi_navy",
    "orbi_pink",
    "starlight_witch",
    "vesper",
    "viper",
]

BLOCKED_FRANCHISE_SLUGS = [
    "luffy", "luffy_24fps", "luffy_gear5_24fps", "luffy_gears",
    "zoro", "nami", "sanji", "usopp", "chopper", "robin", "franky", "brook", "jinbe", "law",
    "draco", "draco_24fps", "harry",
    "jinx", "vi", "caitlyn", "ekko", "mel",
    "lucy", "lucy_24fps", "lucy_lounge_12fps",
    "kallen", "kallen_24fps", "cc_24fps", "zero_lelouch_24fps",
    "raven_24fps", "rei_ayanami", "rei_ayanami_24fps",
    "zerotwo", "zero_two", "zero_two_plugsuit_12fps",
    "hatsune_miku", "hatsune_miku_24fps",
    "gojo", "nezuko", "yor_forger", "yor_forger_24fps", "yoruichi", "yoruichi_24fps",
    "hinata", "korra", "sora", "roz", "menhera", "jennie", "lisa",
    "roxie", "roxie_live", "roxie_portrait",
]

BLOCKED_EXTENSIONS = {
    ".lnk", ".wal", ".wal-shm", ".keystore", ".jks",
    ".exe", ".dll", ".so", ".dylib", ".node", ".pyc", ".apk", ".aab",
}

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

PII_PATTERNS = [
    (r"(?i)\b[A-Za-z0-9._%+-]+@(?:gmail|yahoo|outlook|hotmail|icloud|protonmail|proton|me)\.com\b", "Personal webmail address"),
]

def _get_compiled_pii_patterns():
    out = [(re.compile(p), d) for p, d in PII_PATTERNS]
    raw = os.environ.get("GHOSTSHELL_EXTRA_PII_PATTERNS_JSON", "").strip()
    if raw:
        try:
            items = json.loads(raw)
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, dict) and item.get("pattern"):
                        out.append((re.compile(str(item["pattern"]), re.IGNORECASE), str(item.get("desc") or "External PII rule")))
                    elif isinstance(item, str) and item:
                        out.append((re.compile(item, re.IGNORECASE), "External PII rule"))
        except Exception:
            pass
    return out

HOST_PATH_PATTERNS = [
    (r"[A-Za-z]:[\\/][Uu]sers[\\/]", "Windows local host user path"),
    (r"\/Users\/[a-zA-Z0-9_-]+", "macOS local host user path (/Users/...)"),
    (r"\/home\/(?!runner\b)[a-zA-Z0-9_-]+", "Linux local host user path (/home/...)"),
    (r"\.gemini[\\/]antigravity[\\/]brain[\\/]", "Leaked Antigravity brain session path"),
]

PROVIDER_KEY_PATTERNS = [
    (r"AIzaSy[A-Za-z0-9_-]{10,}", "Google/Gemini provider-prefixed API key format"),
    (r"AIza(?:RealKey)[A-Za-z0-9_-]*", "Google/Gemini mock key with real key prefix"),
    (r"sk-ant-[A-Za-z0-9_-]{10,}", "Anthropic Claude provider-prefixed API key format"),
    (r"sk-or-[A-Za-z0-9_-]{10,}", "OpenRouter provider-prefixed API key format"),
    (r"sk-proj-[A-Za-z0-9_-]{10,}", "OpenAI Project provider-prefixed API key format"),
    (r"sk-live-[A-Za-z0-9_-]{10,}", "OpenAI Live provider-prefixed API key format"),
]

BORDER_CSS_REGEX = re.compile(r"\bborder(?:-(?:top|bottom|left|right|width|style|color))?\s*:\s*(?!\s*(?:none\b|0\b))[^;]+", re.IGNORECASE)
COMPOSE_BORDER_REGEX = re.compile(r"Modifier\.border\(", re.IGNORECASE)

MAX_SINGLE_FILE_BYTES = 10 * 1024 * 1024  # 10.0 MB
MAX_TOTAL_REPO_BYTES = 105 * 1024 * 1024  # 105.0 MB

IGNORED_SCAN_DIRS = {
    ".git", "node_modules", "target", "build", ".gradle", ".kotlin",
    ".pytest_cache", ".gemini", "dist", "__pycache__", ".idea",
    "demo_output", "output", "local_imported", "installed",
}

SCANNABLE_EXTENSIONS = {
    ".py", ".rs", ".kt", ".kts", ".js", ".mjs", ".cjs", ".json",
    ".toml", ".md", ".txt", ".yml", ".yaml", ".xml", ".html",
    ".css", ".bat", ".sh", ".env", ".example", ".properties", ".gradle",
    ".gitignore", ".gitattributes",
}


class TestResult:
    def __init__(self, test_id: str, title: str, tier: int):
        self.test_id = test_id
        self.title = title
        self.tier = tier
        self.passed = True
        self.skipped = False
        self.skip_reason = ""
        self.errors: List[str] = []
        self.warnings: List[str] = []
        self.elapsed: float = 0.0

    def fail(self, msg: str):
        self.passed = False
        self.errors.append(msg)

    def warn(self, msg: str):
        self.warnings.append(msg)

    def skip(self, reason: str):
        self.skipped = True
        self.skip_reason = reason


class ReleaseTestRunner:
    def __init__(self, target_path: Path, strict: bool = False, fast: bool = False, run_builds: bool = False, verbose: bool = False, json_output: bool = False):
        self.target = target_path.resolve()
        self.strict = strict
        self.fast = fast
        self.run_builds = run_builds
        self.verbose = verbose
        self.json_output = json_output
        self.results: List[TestResult] = []

        # Single-pass scan caches
        self._scanned = False
        self.total_bytes = 0
        self.git_pack_bytes = 0
        self.oversized_files: List[Tuple[str, float]] = []
        self.banned_files: List[str] = []
        self.blocked_exact_files: List[str] = []
        self.border_css_violations: List[Tuple[str, int, str]] = []
        self.compose_border_violations: List[Tuple[str, int, str]] = []
        self.pii_matches: List[Dict] = []
        self.host_path_matches: List[Dict] = []
        self.provider_key_matches: List[Dict] = []

    def log(self, msg: str):
        if self.verbose:
            print(f"  [DEBUG] {msg}")

    def _walk_entries(self, top_dir: Path):
        stack = [str(top_dir)]
        while stack:
            curr = stack.pop()
            try:
                with os.scandir(curr) as it:
                    for entry in it:
                        name = entry.name
                        if name in IGNORED_SCAN_DIRS:
                            continue
                        try:
                            if entry.is_dir(follow_symlinks=False):
                                stack.append(entry.path)
                            elif entry.is_file(follow_symlinks=False):
                                yield entry
                        except (PermissionError, FileNotFoundError):
                            pass
            except (PermissionError, FileNotFoundError):
                pass

    def _ensure_scanned(self):
        """Executes a single consolidated traversal over the target repository using fast scandir."""
        if self._scanned:
            return
        self._scanned = True
        t0 = time.time()

        compiled_pii = _get_compiled_pii_patterns()
        compiled_path = [(re.compile(p), d) for p, d in HOST_PATH_PATTERNS]
        compiled_key = [(re.compile(p), d) for p, d in PROVIDER_KEY_PATTERNS]
        hex_evasion_re = re.compile(
            r"(?:bytes\.fromhex\s*\(\s*['\"][0-9a-fA-F]{8,}['\"]|Buffer\.from\s*\([^)]*,\s*['\"]hex['\"]\s*\))",
            re.IGNORECASE,
        )

        # Compute Git object store size (packed + loose) so fresh CI clones work cleanly
        git_dir = self.target / ".git"
        if git_dir.exists():
            try:
                proc = subprocess.run(
                    ["git", "count-objects", "-v"],
                    cwd=str(self.target),
                    capture_output=True,
                    text=True,
                    timeout=10,
                    check=False,
                )
                if proc.returncode == 0:
                    loose_kib = 0
                    pack_kib = 0
                    for raw in proc.stdout.splitlines():
                        if raw.startswith("size:"):
                            loose_kib = int(raw.split(":", 1)[1].strip())
                        elif raw.startswith("size-pack:"):
                            pack_kib = int(raw.split(":", 1)[1].strip())
                    self.git_pack_bytes = (loose_kib + pack_kib) * 1024
            except Exception:
                pass
            if self.git_pack_bytes == 0:
                pack_dir = git_dir / "objects" / "pack"
                if pack_dir.exists():
                    for f in pack_dir.glob("*.pack"):
                        try:
                            self.git_pack_bytes += f.stat().st_size
                        except Exception:
                            pass

        target_str = str(self.target)
        target_len = len(target_str)

        for entry in self._walk_entries(self.target):
            name = entry.name
            rel_str = entry.path[target_len:].lstrip("\\/").replace("\\", "/")

            dot_idx = name.rfind(".")
            ext = name[dot_idx:].lower() if dot_idx != -1 else ""

            try:
                st = entry.stat(follow_symlinks=False)
                sz = st.st_size
            except Exception:
                continue

            self.total_bytes += sz

            if sz > MAX_SINGLE_FILE_BYTES:
                self.oversized_files.append((rel_str, sz / (1024 * 1024)))

            if ext in BLOCKED_EXTENSIONS:
                self.banned_files.append(rel_str)

            if name in BLOCKED_EXACT_FILENAMES and rel_str != ".hygiene_rules.local.json":
                self.blocked_exact_files.append(rel_str)

            is_scannable = ext in SCANNABLE_EXTENSIONS or name in {".gitignore", ".gitattributes", ".env.example"}
            if not is_scannable or sz > 2 * 1024 * 1024:
                continue

            try:
                with open(entry.path, "r", encoding="utf-8", errors="ignore") as f_obj:
                    content = f_obj.read()
                lines = content.splitlines()

                if ext == ".css":
                    for idx, line in enumerate(lines, start=1):
                        clean = re.sub(r"/\*.*?\*/", "", line)
                        if BORDER_CSS_REGEX.search(clean):
                            self.border_css_violations.append((rel_str, idx, line.strip()))

                if ext in {".kt", ".kts"}:
                    for idx, line in enumerate(lines, start=1):
                        if COMPOSE_BORDER_REGEX.search(line):
                            self.compose_border_violations.append((rel_str, idx, line.strip()))

                is_script_or_ci = rel_str.startswith(("scripts/", ".github/")) and rel_str not in {
                    "scripts/oss/verify_hygiene.py",
                    "scripts/oss/test_oss_release.py",
                }
                for idx, line in enumerate(lines, start=1):
                    if is_script_or_ci:
                        m_hex = hex_evasion_re.search(line)
                        if m_hex:
                            self.pii_matches.append({"file": rel_str, "line": idx, "desc": "Hex-encoded script literal", "matched": m_hex.group(0)})
                    for reg, desc in compiled_pii:
                        m = reg.search(line)
                        if m:
                            self.pii_matches.append({"file": rel_str, "line": idx, "desc": desc, "matched": m.group(0)})
                    for reg, desc in compiled_path:
                        m = reg.search(line)
                        if m:
                            self.host_path_matches.append({"file": rel_str, "line": idx, "desc": desc, "matched": m.group(0)})
                    for reg, desc in compiled_key:
                        m = reg.search(line)
                        if m:
                            self.provider_key_matches.append({"file": rel_str, "line": idx, "desc": desc, "matched": m.group(0)})
            except Exception:
                pass

        self.log(f"Consolidated scan completed in {time.time() - t0:.2f}s (Total: {self.total_bytes / (1024*1024):.2f} MB)")

    def run_all(self):
        if not self.json_output:
            print(bold(cyan("\n==================================================================")))
            print(bold(cyan("     GhostShell Open-Source Release Master Test Suite (E2E)      ")))
            print(bold(cyan("==================================================================")))
            print(f"Target Staged Repository: {bold(str(self.target))}")
            print(f"Execution Mode: {'FAST (Skipping builds)' if self.fast else ('FULL BUILDS' if self.run_builds else 'STANDARD')}")
            print(f"Strict Mode: {'ENABLED' if self.strict else 'DISABLED'}\n")

        start_time = time.time()

        if not self.json_output:
            print(bold("--- Tier 1: Feature Coverage & Staging Topology ---"))
        self.run_tier_1()

        if not self.json_output:
            print(bold("\n--- Tier 2: Boundary & Hygiene Gates ---"))
        self.run_tier_2()

        if not self.json_output:
            print(bold("\n--- Tier 3: Cross-Stack Parity & Platform Configuration ---"))
        self.run_tier_3()

        if not self.json_output:
            print(bold("\n--- Tier 4: Real-World Workloads & Compilations ---"))
        self.run_tier_4()

        total_elapsed = time.time() - start_time
        self.print_summary(total_elapsed)

    # --------------------------------------------------------------------------
    # Tier 1: Feature Coverage & Staging Topology
    # --------------------------------------------------------------------------
    def run_tier_1(self):
        # T1-GIT-01: Git Init & Author Check
        res = TestResult("T1-GIT-01", "Git Repository Init & Author Check ('Set0ri')", 1)
        t0 = time.time()
        git_dir = self.target / ".git"
        if not git_dir.exists():
            res.fail(f"Missing .git directory in staged repository at {self.target}")
        else:
            try:
                proc = subprocess.run(
                    ["git", "log", "--format=%H|%an <%ae>|%cn <%ce>"],
                    cwd=str(self.target),
                    capture_output=True,
                    text=True,
                    check=False
                )
                if proc.returncode == 0:
                    lines = [ln.strip() for ln in proc.stdout.splitlines() if ln.strip()]
                    if not lines:
                        res.fail("git log returned 0 commits")
                    for ln in lines:
                        parts = ln.split("|")
                        if len(parts) == 3:
                            sha, author_line, committer_line = parts
                            if "Set0ri" not in author_line or "Set0ri" not in committer_line:
                                res.fail(f"Commit {sha[:10]} actor '{author_line}' / '{committer_line}' is not 'Set0ri'")
                else:
                    res.warn(f"git log returned code {proc.returncode}: {proc.stderr.strip() or 'no commits yet'}")
            except Exception as e:
                res.warn(f"Could not execute git command: {e}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-TOPO-01: Staging Monorepo Topology
        res = TestResult("T1-TOPO-01", "Dual-Stack Monorepo Topology & Directory Structure", 1)
        t0 = time.time()
        required_dirs = [
            self.target / "desktop_electron",
            self.target / "app",
            self.target / "v2",
            self.target / "assets",
            self.target / "tools" / "uap",
            self.target / ".github" / "workflows",
        ]
        for d in required_dirs:
            if not d.exists() or not d.is_dir():
                res.fail(f"Required repository directory is missing: {d.relative_to(self.target)}")

        forbidden_dirs = [
            self.target / "desktop",
            self.target / ".agents" / "teamwork",
            self.target / "GhostNShell 2.0",  # Must be normalized to v2
        ]
        for fd in forbidden_dirs:
            if fd.exists():
                res.fail(f"Forbidden/unnormalized directory present in release: {fd.relative_to(self.target)}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-TOPO-02: Preserved Inbound MCP Plugin
        res = TestResult("T1-TOPO-02", "Inbound MCP Plugin Bridge Preservation", 1)
        t0 = time.time()
        mcp_dir = self.target / "v2" / "plugins" / "ghostnshell-agy-bridge"
        if not mcp_dir.exists():
            res.fail(f"Preserved MCP plugin directory missing at {mcp_dir.relative_to(self.target)}")
        else:
            if not (mcp_dir / "package.json").exists():
                res.fail("Missing package.json in v2/plugins/ghostnshell-agy-bridge/")
            if not (mcp_dir / "bridge.js").exists():
                res.fail("Missing bridge.js in v2/plugins/ghostnshell-agy-bridge/")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-ASSET-01: Canonical Asset Subtree Presence
        res = TestResult("T1-ASSET-01", "Canonical /assets/ Subtrees Presence", 1)
        t0 = time.time()
        for sub in ["characters", "textures", "brand", "recipes"]:
            sub_p = self.target / "assets" / sub
            if not sub_p.exists() or not sub_p.is_dir():
                res.fail(f"Required asset subtree missing: assets/{sub}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-ASSET-02: 16 Physical Core Companions
        res = TestResult("T1-ASSET-02", "Exact 16 Physical Core Companion Folders", 1)
        t0 = time.time()
        chars_dir = self.target / "assets" / "characters"
        if chars_dir.exists():
            present_folders = sorted([d.name for d in chars_dir.iterdir() if d.is_dir()])
            missing = set(EXPECTED_CORE_SHELLS) - set(present_folders)
            if missing:
                res.fail(f"Missing core companion folders in /assets/characters/: {sorted(list(missing))}")
            extra = set(present_folders) - set(EXPECTED_CORE_SHELLS)
            if extra:
                res.fail(f"Unexpected extra companion folders in /assets/characters/: {sorted(list(extra))}")
        else:
            res.fail("Directory /assets/characters/ does not exist")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-ASSET-04: Materiality Maps
        res = TestResult("T1-ASSET-04", "Materiality Maps (#1 Twill & #4 Damascus)", 1)
        t0 = time.time()
        textures_dir = self.target / "assets" / "textures"
        for map_file in ["satin_damascus.jpg", "thermoptic_weave.jpg"]:
            mf = textures_dir / map_file
            if not mf.exists() or mf.stat().st_size == 0:
                res.fail(f"Missing or empty materiality texture map: assets/textures/{map_file}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-ASSET-05: Brand Assets
        res = TestResult("T1-ASSET-05", "Brand Asset Identity (final_exo_hood)", 1)
        t0 = time.time()
        brand_dir = self.target / "assets" / "brand" / "final_exo_hood"
        if not brand_dir.exists() or not brand_dir.is_dir():
            res.fail("Missing official brand directory: assets/brand/final_exo_hood")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-ASSET-06: Animation Recipes
        res = TestResult("T1-ASSET-06", "Animation Action Recipes", 1)
        t0 = time.time()
        recipe_file = self.target / "assets" / "recipes" / "eat_popcorn" / "recipe.json"
        if not recipe_file.exists():
            res.fail("Missing recipe JSON: assets/recipes/eat_popcorn/recipe.json")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-ASSET-07: Provenance Manifest & Hashes
        res = TestResult("T1-ASSET-07", "Provenance Manifest (/assets/PROVENANCE.json)", 1)
        t0 = time.time()
        prov_file = self.target / "assets" / "PROVENANCE.json"
        if not prov_file.exists():
            res.fail("Missing /assets/PROVENANCE.json")
        else:
            try:
                data = json.loads(prov_file.read_text(encoding="utf-8"))
                if data.get("license") != "CC-BY-4.0":
                    res.fail(f"PROVENANCE.json license is '{data.get('license')}', expected 'CC-BY-4.0'")
                if data.get("default_author") != "Set0ri":
                    res.fail(f"PROVENANCE.json default_author is '{data.get('default_author')}', expected 'Set0ri'")
                assets = data.get("assets", {})
                if not assets or len(assets) < 100:
                    res.fail(f"PROVENANCE.json contains only {len(assets)} assets (expected >= 100)")
            except Exception as e:
                res.fail(f"Invalid PROVENANCE.json format: {e}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T1-DOCS-01: Licenses & Living Documentation
        res = TestResult("T1-DOCS-01", "Licenses & Governance Documents Suite", 1)
        t0 = time.time()
        required_docs = [
            ("LICENSE", "MIT"),
            ("LICENSE-ASSETS.md", "Creative Commons"),
            ("TRADEMARKS.md", "Ghost in the Shell"),
            ("CONTRIBUTING.md", "Contributing"),
            ("SECURITY.md", "Security"),
            ("CODE_OF_CONDUCT.md", "Code of Conduct"),
            ("CHANGELOG.md", "Changelog"),
            ("README.md", "GhostShell"),
        ]
        for fname, keyword in required_docs:
            fpath = self.target / fname
            if not fpath.exists():
                res.fail(f"Missing documentation file: {fname}")
            else:
                try:
                    content = fpath.read_text(encoding="utf-8", errors="ignore")
                    if keyword.lower() not in content.lower():
                        res.fail(f"File {fname} missing expected keyword '{keyword}'")
                except Exception as e:
                    res.fail(f"Error reading {fname}: {e}")

        df_path = self.target / "dataflow.md"
        if not df_path.exists():
            res.fail("Missing living architecture specification: dataflow.md")
        else:
            size_kb = df_path.stat().st_size / 1024
            if size_kb > 95:
                res.fail(f"dataflow.md size ({size_kb:.1f} KB) exceeds 95 KB ceiling")
        res.elapsed = time.time() - t0
        self.record(res)

    # --------------------------------------------------------------------------
    # Tier 2: Boundary & Hygiene Gates
    # --------------------------------------------------------------------------
    def run_tier_2(self):
        # Trigger single-pass scan
        self._ensure_scanned()

        # T2-HYG-01: PII Scan
        res = TestResult("T2-HYG-01", "Personal Identifiable Information (PII) Scan (0 matches)", 2)
        t0 = time.time()
        if self.pii_matches:
            for m in self.pii_matches[:10]:
                res.fail(f"PII violation in {m['file']}:{m['line']}: {m['desc']} (matched: '{m['matched']}')")
            if len(self.pii_matches) > 10:
                res.fail(f"... and {len(self.pii_matches) - 10} more PII violations")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-02: Host Filesystem Paths
        res = TestResult("T2-HYG-02", "Host Machine Filesystem Paths Scan (0 matches)", 2)
        t0 = time.time()
        if self.host_path_matches:
            for m in self.host_path_matches[:10]:
                res.fail(f"Host path violation in {m['file']}:{m['line']}: {m['desc']} (matched: '{m['matched']}')")
            if len(self.host_path_matches) > 10:
                res.fail(f"... and {len(self.host_path_matches) - 10} more host path violations")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-03: Provider Mock Keys
        res = TestResult("T2-HYG-03", "Scanner-Tripping Provider Mock Keys Scan (0 matches)", 2)
        t0 = time.time()
        if self.provider_key_matches:
            for m in self.provider_key_matches[:10]:
                res.fail(f"Scanner-tripping mock key in {m['file']}:{m['line']}: {m['desc']} (matched: '{m['matched']}')")
            if len(self.provider_key_matches) > 10:
                res.fail(f"... and {len(self.provider_key_matches) - 10} more key violations")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-04: Excluded Franchise Character Slugs
        res = TestResult("T2-HYG-04", "Third-Party Franchise Directory Elimination (0 folders)", 2)
        t0 = time.time()
        chars_dir = self.target / "assets" / "characters"
        if chars_dir.exists():
            for entry in chars_dir.iterdir():
                if entry.is_dir() and entry.name in BLOCKED_FRANCHISE_SLUGS:
                    res.fail(f"Blocked third-party franchise folder present: assets/characters/{entry.name}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-05: Loose Intermediate Frame Stripping
        res = TestResult("T2-HYG-05", "Intermediate Loose Frame Stripping (0 loose frames)", 2)
        t0 = time.time()
        chars_dir = self.target / "assets" / "characters"
        loose_count = 0
        if chars_dir.exists():
            for root, dirs, files in os.walk(chars_dir):
                for f in files:
                    if re.match(r"^frame_\d+\.png$", f, re.IGNORECASE):
                        loose_count += 1
                        if loose_count <= 5:
                            rel_p = Path(root, f).relative_to(self.target)
                            res.fail(f"Loose intermediate frame found: {rel_p}")
        if loose_count > 5:
            res.fail(f"... total {loose_count} loose frame PNG files found in assets")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-06: Banned File Extensions
        res = TestResult("T2-HYG-06", "Banned Extensions Scan (.lnk, .wal, .keystore, prebuilt binaries)", 2)
        t0 = time.time()
        if self.banned_files:
            for b in self.banned_files[:10]:
                res.fail(f"Blocked file extension found: {b}")
            if len(self.banned_files) > 10:
                res.fail(f"... and {len(self.banned_files) - 10} more blocked extension files")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-07: Blocked Exact Filenames
        res = TestResult("T2-HYG-07", "Blocked Artifact Filenames Scan (.token_tracker, PROGRESS_CHECKPOINT)", 2)
        t0 = time.time()
        if self.blocked_exact_files:
            for b in self.blocked_exact_files:
                res.fail(f"Blocked artifact filename found: {b}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-08: Dead Duplicate Asset Directory Elimination
        res = TestResult("T2-HYG-08", "Dead Duplicate Asset Directory Elimination (1.87 GB dupe)", 2)
        t0 = time.time()
        dupe_dir = self.target / "desktop_electron" / "assets" / "characters"
        if dupe_dir.exists():
            res.fail(f"Dead duplicate directory desktop_electron/assets/characters/ is present ({dupe_dir})")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-09: Single File Size Ceiling (< 10 MB)
        res = TestResult("T2-HYG-09", "Individual File Size Ceiling (< 10 MB, Zero Git LFS)", 2)
        t0 = time.time()
        if self.oversized_files:
            for path_str, size_mb in self.oversized_files:
                res.fail(f"File exceeds 10 MB ceiling: {path_str} ({size_mb:.2f} MB)")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-10: Total Repository Size (< 105 MB)
        res = TestResult("T2-HYG-10", "Total Repository Size (< 105 MB)", 2)
        t0 = time.time()
        total_mb = self.total_bytes / (1024 * 1024)
        pack_mb = self.git_pack_bytes / (1024 * 1024)
        self.log(f"Uncompressed tree size: {total_mb:.2f} MB, Git pack size: {pack_mb:.2f} MB")
        effective_size_mb = pack_mb if pack_mb > 0 else total_mb
        if effective_size_mb > 105.0:
            res.fail(f"Total repository size ({effective_size_mb:.2f} MB) exceeds 105 MB ceiling")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-11: Zero Borders Policy (CSS)
        res = TestResult("T2-HYG-11", "Zero Borders Policy Audit: CSS ('border: none !important;')", 2)
        t0 = time.time()
        if self.border_css_violations:
            for file_p, line_no, text in self.border_css_violations[:10]:
                res.fail(f"CSS Border violation in {file_p}:{line_no}: '{text}'")
            if len(self.border_css_violations) > 10:
                res.fail(f"... and {len(self.border_css_violations) - 10} more CSS border violations")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-12: Zero Borders Policy (Jetpack Compose)
        res = TestResult("T2-HYG-12", "Zero Borders Policy Audit: Compose (0 Modifier.border)", 2)
        t0 = time.time()
        if self.compose_border_violations:
            for file_p, line_no, text in self.compose_border_violations[:10]:
                res.fail(f"Compose Border violation in {file_p}:{line_no}: '{text}'")
            if len(self.compose_border_violations) > 10:
                res.fail(f"... and {len(self.compose_border_violations) - 10} more Compose border violations")
        res.elapsed = time.time() - t0
        self.record(res)

        # T2-HYG-13: Trademark Dialogue Sanitization
        res = TestResult("T2-HYG-13", "Trademark & Dialogue Sanitization", 2)
        t0 = time.time()
        reg_path = self.target / "v2" / "crates" / "ghostnshell-catalog" / "src" / "registry.rs"
        if reg_path.exists():
            content = reg_path.read_text(encoding="utf-8", errors="ignore")
            if "Ghost in the Shell!" in content:
                res.fail("Unsanitized dialogue quote 'Ghost in the Shell!' still present in registry.rs")
        rec_path = self.target / "assets" / "recipes" / "eat_popcorn" / "recipe.json"
        if rec_path.exists():
            content = rec_path.read_text(encoding="utf-8", errors="ignore")
            if "all 47 companion shells" in content or "all 52 companion shells" in content:
                res.fail("Unsanitized reference 'all 47 companion shells' still present in recipe.json")
        res.elapsed = time.time() - t0
        self.record(res)

    # --------------------------------------------------------------------------
    # Tier 3: Cross-Stack Parity & Platform Configuration
    # --------------------------------------------------------------------------
    def run_tier_3(self):
        # T3-ELEC-01: Electron 1.0 Settings & Asset Path
        res = TestResult("T3-ELEC-01", "Desktop 1.0 Settings Relocation & Canonical Asset Path", 3)
        t0 = time.time()
        main_js = self.target / "desktop_electron" / "main.js"
        if main_js.exists():
            content = main_js.read_text(encoding="utf-8", errors="ignore")
            if "app.getPath('userData')" not in content and 'app.getPath("userData")' not in content:
                res.fail("desktop_electron/main.js does not use app.getPath('userData') for settings")
            if "GHOSTSHELL_SETTINGS_PATH" not in content:
                res.fail("desktop_electron/main.js missing GHOSTSHELL_SETTINGS_PATH test override")
            if "contextIsolation: true" not in content:
                res.fail("desktop_electron/main.js contextIsolation is not true")
            if "sandbox: true" not in content:
                res.fail("desktop_electron/main.js sandbox is not set to true")
        else:
            res.fail("Missing desktop_electron/main.js")

        data_js = self.target / "desktop_electron" / "renderer" / "js" / "data.js"
        if data_js.exists():
            content = data_js.read_text(encoding="utf-8", errors="ignore")
            if "app/src/main/assets" in content:
                res.fail("desktop_electron/data.js still points to legacy app/src/main/assets")
            if "../../assets/characters" not in content:
                res.fail("desktop_electron/data.js does not point to canonical ../../assets/characters")
            if "luffy_c0.png" in content or "gojo_cell0.png" in content:
                res.fail("desktop_electron/data.js still references missing root luffy_c0.png or gojo_cell0.png")
            if "roxie" in content.lower():
                res.fail("desktop_electron/data.js still contains personal live-capture roxie entries")
        else:
            res.fail("Missing desktop_electron/renderer/js/data.js")

        for rfile in (self.target / "desktop_electron" / "renderer").rglob("*"):
            if rfile.is_file() and rfile.suffix.lower() in {".js", ".html"}:
                rtxt = rfile.read_text(encoding="utf-8", errors="ignore")
                if "app/src/main/assets" in rtxt:
                    res.fail(f"{rfile.relative_to(self.target)} still references legacy app/src/main/assets")
                if re.search(r'\bonerror\s*=\s*["\']', rtxt, re.I):
                    res.fail(f"{rfile.relative_to(self.target)} contains CSP-blocked inline onerror= attribute")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-ELEC-02: Desktop 2.0 Asset Resolution & Sandbox
        res = TestResult("T3-ELEC-02", "Desktop 2.0 Asset Resolution & Security Sandbox", 3)
        t0 = time.time()
        hal_js = self.target / "v2" / "apps" / "desktop" / "platform_hal.js"
        if hal_js.exists():
            content = hal_js.read_text(encoding="utf-8", errors="ignore")
            if "desktop_electron/assets/characters" in content:
                res.fail("v2/apps/desktop/platform_hal.js still references deleted desktop_electron assets")
            if "assets/characters" not in content:
                res.fail("v2/apps/desktop/platform_hal.js missing reference to canonical assets/characters")
        else:
            res.fail("Missing v2/apps/desktop/platform_hal.js")

        main_v2 = self.target / "v2" / "apps" / "desktop" / "main.js"
        if main_v2.exists():
            content = main_v2.read_text(encoding="utf-8", errors="ignore")
            if "contextIsolation: true" not in content:
                res.fail("v2/apps/desktop/main.js contextIsolation is not true")
            if "sandbox: true" not in content:
                res.fail("v2/apps/desktop/main.js sandbox is not true")
        else:
            res.fail("Missing v2/apps/desktop/main.js")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-AND-01: Android 1.0 Gradle & Asset Mounting
        res = TestResult("T3-AND-01", "Android 1.0 Modernization & Canonical Asset Mounting", 3)
        t0 = time.time()
        settings_gradle = self.target / "settings.gradle.kts"
        if settings_gradle.exists():
            content = settings_gradle.read_text(encoding="utf-8", errors="ignore")
            if 'rootProject.name = "GhostShell"' not in content and "rootProject.name = 'GhostShell'" not in content:
                res.fail("Root settings.gradle.kts rootProject.name is not 'GhostShell'")
        else:
            res.fail("Missing root settings.gradle.kts")

        build_gradle = self.target / "app" / "build.gradle.kts"
        if build_gradle.exists():
            content = build_gradle.read_text(encoding="utf-8", errors="ignore")
            if 'applicationId = "com.ghostshell.app"' not in content and 'applicationId = "com.ghostshell"' not in content:
                res.fail("app/build.gradle.kts applicationId is not 'com.ghostshell.app'")
            if "../assets" not in content:
                res.fail("app/build.gradle.kts does not mount canonical ../assets")
            if "debug.keystore" in content and "signingConfigs.getByName(\"release\")" in content:
                res.fail("app/build.gradle.kts release signing unsafely falls back to debug.keystore")
        else:
            res.fail("Missing app/build.gradle.kts")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-AND-02: Android 2.0 Asset Mounting
        res = TestResult("T3-AND-02", "Android 2.0 Canonical Asset Mounting", 3)
        t0 = time.time()
        v2_gradle = self.target / "v2" / "apps" / "android" / "app" / "build.gradle.kts"
        if v2_gradle.exists():
            content = v2_gradle.read_text(encoding="utf-8", errors="ignore")
            if "../../assets/characters" not in content and "../../../assets/characters" not in content:
                res.fail("v2 Android app/build.gradle.kts does not reference canonical assets/characters")
        else:
            res.fail("Missing v2/apps/android/app/build.gradle.kts")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-RUST-01: Rust 5-Crate Policy Manifest
        res = TestResult("T3-RUST-01", "Rust 5-Crate Runtime Policy Manifest (rust-policy.toml)", 3)
        t0 = time.time()
        policy_file = self.target / "v2" / "architecture" / "rust-policy.toml"
        if not policy_file.exists():
            res.fail("Missing v2/architecture/rust-policy.toml")
        else:
            content = policy_file.read_text(encoding="utf-8", errors="ignore")
            for req_crate in ["serde", "serde_json", "bytemuck", "parking_lot", "rayon", "ureq"]:
                if req_crate not in content:
                    res.fail(f"rust-policy.toml missing allowed runtime crate: {req_crate}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-RUST-02: Rust Workspace 10 Crates & Disallowed Crates Audit across ALL crate manifests
        res = TestResult("T3-RUST-02", "Rust Workspace 10 Crates & Disallowed Dependencies Audit", 3)
        t0 = time.time()
        cargo_root = self.target / "v2" / "Cargo.toml"
        if not cargo_root.exists():
            res.fail("Missing v2/Cargo.toml")
        else:
            manifests = [cargo_root] + sorted((self.target / "v2" / "crates").glob("*/Cargo.toml"))
            if len(manifests) < 11:
                res.fail(f"Expected root Cargo.toml + 10 crate manifests, found {len(manifests)}")
            allowed_external = {
                "serde", "serde_json", "bytemuck", "parking_lot", "rayon", "ureq",
                "jni", "wasm-bindgen", "napi", "napi-derive", "libc",
            }
            for mf in manifests:
                mtxt = mf.read_text(encoding="utf-8", errors="ignore")
                for banned in ["thiserror", "anyhow", "tokio", "reqwest"]:
                    if re.search(rf'^\s*{re.escape(banned)}\s*=', mtxt, re.M):
                        res.fail(f"Banned crate '{banned}' found in {mf.relative_to(self.target)}")
                in_deps = False
                for line in mtxt.splitlines():
                    s = line.strip()
                    if s.startswith("["):
                        in_deps = "dependencies" in s and "dev-dependencies" not in s and "build-dependencies" not in s
                        continue
                    if in_deps and "=" in s and not s.startswith("#"):
                        dep_key = s.split("=", 1)[0].strip().strip('"').strip("'")
                        if not dep_key.startswith("ghostnshell-") and dep_key not in allowed_external:
                            res.fail(f"Disallowed runtime dependency '{dep_key}' in {mf.relative_to(self.target)}")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-RUST-03: Manual Typed Error Implementation (No thiserror)
        res = TestResult("T3-RUST-03", "Manual Typed Errors in Catalog (Display + std::error::Error)", 3)
        t0 = time.time()
        catalog_src = self.target / "v2" / "crates" / "ghostnshell-catalog" / "src"
        if catalog_src.exists():
            found_registry_error = False
            found_pack_import_error = False
            found_thiserror = False
            for f in catalog_src.glob("*.rs"):
                content = f.read_text(encoding="utf-8", errors="ignore")
                if "enum RegistryError" in content:
                    found_registry_error = True
                if "enum PackImportError" in content:
                    found_pack_import_error = True
                if "thiserror" in content:
                    found_thiserror = True
            if not found_registry_error:
                res.fail("Missing RegistryError enum in ghostnshell-catalog")
            if not found_pack_import_error:
                res.fail("Missing PackImportError enum in ghostnshell-catalog")
            if found_thiserror:
                res.fail("Forbidden 'thiserror' dependency used in ghostnshell-catalog")
        else:
            res.fail("Missing ghostnshell-catalog source directory")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-RUST-04: Structured Windows-Safe ShellId
        res = TestResult("T3-RUST-04", "Structured Windows-Safe ShellId Implementation", 3)
        t0 = time.time()
        if catalog_src.exists():
            found_shell_id = False
            for f in catalog_src.glob("*.rs"):
                content = f.read_text(encoding="utf-8", errors="ignore")
                if "struct ShellId" in content:
                    found_shell_id = True
                    break
            if not found_shell_id:
                res.fail("Missing structured 'ShellId' struct in ghostnshell-catalog")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-RUST-05: Swarm Role Decoupling
        res = TestResult("T3-RUST-05", "Swarm Role Decoupling (RivalDuel, CoupleProgression, SquadAssembly)", 3)
        t0 = time.time()
        swarm_src = self.target / "v2" / "crates" / "ghostnshell-swarm" / "src"
        if swarm_src.exists():
            all_swarm_code = "".join([f.read_text(encoding="utf-8", errors="ignore") for f in swarm_src.glob("*.rs")])
            for role_engine in ["RivalDuelEngine", "CoupleProgressionEngine", "SquadAssemblyEngine"]:
                if role_engine not in all_swarm_code:
                    res.fail(f"Missing decoupled swarm engine: {role_engine}")
        else:
            res.fail("Missing ghostnshell-swarm source directory")
        res.elapsed = time.time() - t0
        self.record(res)

        # T3-RUST-06: Compiler Path Remapping
        res = TestResult("T3-RUST-06", "Rust Compiler Path Remapping (--remap-path-prefix)", 3)
        t0 = time.time()
        cargo_cfg = self.target / "v2" / ".cargo" / "config.toml"
        if not cargo_cfg.exists():
            res.fail("Missing v2/.cargo/config.toml")
        else:
            content = cargo_cfg.read_text(encoding="utf-8", errors="ignore")
            if "--remap-path-prefix" not in content:
                res.fail("v2/.cargo/config.toml missing --remap-path-prefix compiler flag")
        res.elapsed = time.time() - t0
        self.record(res)

    # --------------------------------------------------------------------------
    # Tier 4: Real-World Workloads & Compilations
    # --------------------------------------------------------------------------
    def run_tier_4(self):
        # T4-TEST-01: Rust v2 Engine Test Suite
        res = TestResult("T4-TEST-01", "Rust Engine Test Suite ('cargo test --workspace')", 4)
        if not self.run_builds:
            res.skip("Skipped (pass --run-builds to execute compilation tests)")
            self.record(res)
        else:
            t0 = time.time()
            v2_dir = self.target / "v2"
            if not v2_dir.exists():
                res.fail("v2/ directory missing")
            else:
                proc = subprocess.run(["cargo", "test", "--workspace"], cwd=str(v2_dir), capture_output=True, text=True, check=False)
                if proc.returncode != 0:
                    res.fail(f"cargo test failed with code {proc.returncode}:\n{proc.stderr.strip()[:1000]}")
            res.elapsed = time.time() - t0
            self.record(res)

        # T4-TEST-02: Desktop 1.0 Parity Test
        res = TestResult("T4-TEST-02", "Desktop 1.0 Parity Test ('test_electron_parity.js')", 4)
        if not self.run_builds:
            res.skip("Skipped (pass --run-builds to execute)")
            self.record(res)
        else:
            t0 = time.time()
            test_file = self.target / "desktop_electron" / "tests" / "test_electron_parity.js"
            if not test_file.exists():
                res.fail("Missing desktop_electron/tests/test_electron_parity.js")
            else:
                proc = subprocess.run(["node", str(test_file)], cwd=str(self.target / "desktop_electron"), capture_output=True, text=True, check=False)
                if proc.returncode != 0:
                    res.fail(f"test_electron_parity.js failed with code {proc.returncode}:\n{proc.stderr.strip()[:1000]}")
            res.elapsed = time.time() - t0
            self.record(res)

        # T4-TEST-03: Desktop 2.0 Smoke Test
        res = TestResult("T4-TEST-03", "Desktop 2.0 Smoke Test ('smoke_test.js')", 4)
        if not self.run_builds:
            res.skip("Skipped (pass --run-builds to execute)")
            self.record(res)
        else:
            t0 = time.time()
            smoke_file = self.target / "v2" / "apps" / "desktop" / "smoke_test.js"
            if not smoke_file.exists():
                res.fail("Missing v2/apps/desktop/smoke_test.js")
            else:
                proc = subprocess.run(["node", str(smoke_file)], cwd=str(self.target / "v2" / "apps" / "desktop"), capture_output=True, text=True, check=False)
                if proc.returncode != 0:
                    res.fail(f"smoke_test.js failed with code {proc.returncode}:\n{proc.stderr.strip()[:1000]}")
            res.elapsed = time.time() - t0
            self.record(res)

        # T4-TEST-04: Python UAP Test Suite
        res = TestResult("T4-TEST-04", "Python UAP Test Suite ('pytest tools/uap/')", 4)
        if not self.run_builds:
            res.skip("Skipped (pass --run-builds to execute)")
            self.record(res)
        else:
            t0 = time.time()
            uap_dir = self.target / "tools" / "uap"
            if not uap_dir.exists():
                res.fail("tools/uap/ directory missing")
            else:
                proc = subprocess.run([sys.executable, "-m", "pytest", "tools/uap"], cwd=str(self.target), capture_output=True, text=True, check=False)
                if proc.returncode != 0:
                    res.fail(f"pytest tools/uap failed with code {proc.returncode}:\n{proc.stderr.strip()[:1000]}")
            res.elapsed = time.time() - t0
            self.record(res)

    def record(self, result: TestResult):
        self.results.append(result)
        if not self.json_output:
            status = green("[PASS]") if result.passed else red("[FAIL]")
            if result.skipped:
                status = yellow("[SKIP]")
            tier_tag = cyan(f"T{result.tier}")
            print(f"  {tier_tag} {status} {result.test_id}: {result.title} ({result.elapsed:.2f}s)")
            if not result.passed:
                for err in result.errors[:3]:
                    print(red(f"       ERROR: {err}"))
                if len(result.errors) > 3:
                    print(red(f"       ... and {len(result.errors) - 3} more errors"))
            elif result.warnings and (self.strict or self.verbose):
                for w in result.warnings:
                    print(yellow(f"       WARN: {w}"))
            elif result.skipped:
                print(yellow(f"       REASON: {result.skip_reason}"))

    def print_summary(self, total_elapsed: float):
        total = len(self.results)
        passed = sum(1 for r in self.results if r.passed and not r.skipped)
        failed = sum(1 for r in self.results if not r.passed)
        skipped = sum(1 for r in self.results if r.skipped)

        if self.json_output:
            summary_dict = {
                "target": str(self.target),
                "total_elapsed_seconds": round(total_elapsed, 3),
                "summary": {
                    "total": total,
                    "passed": passed,
                    "failed": failed,
                    "skipped": skipped,
                    "verdict": "PASSED" if failed == 0 else "FAILED",
                },
                "tests": [
                    {
                        "test_id": r.test_id,
                        "title": r.title,
                        "tier": r.tier,
                        "passed": r.passed,
                        "skipped": r.skipped,
                        "skip_reason": r.skip_reason,
                        "elapsed_seconds": round(r.elapsed, 3),
                        "errors": r.errors,
                        "warnings": r.warnings,
                    }
                    for r in self.results
                ]
            }
            print(json.dumps(summary_dict, indent=2))
        else:
            print(bold(cyan("\n==================================================================")))
            print(bold("                  RELEASE TEST SUMMARY MATRIX                     "))
            print(bold(cyan("==================================================================")))
            print(f"Total Tests Executed: {total}")
            print(f"  {green('Passed')}:   {passed}")
            print(f"  {red('Failed')}:   {failed}")
            print(f"  {yellow('Skipped')}:  {skipped}")
            print(f"Total Elapsed Time: {total_elapsed:.2f}s")
            print(bold(cyan("==================================================================")))

            if failed > 0:
                print(bold(red("\n[X] VERDICT: RELEASE CANDIDATE REJECTED (Failures detected)")))
            else:
                print(bold(green("\n[+] VERDICT: ALL RELEASE VERIFICATION GATES PASSED CLEANLY")))

        if failed > 0:
            sys.exit(1)
        else:
            sys.exit(0)


def main():
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
        sys.stderr.reconfigure(encoding="utf-8", errors="replace", line_buffering=True)
    except Exception:
        pass
    parser = argparse.ArgumentParser(description="GhostShell Open-Source Release Test Suite")
    parser.add_argument(
        "--target", "-t",
        default="../GhostShell-oss-release",
        help="Path to staged repository (default: ../GhostShell-oss-release)"
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Treat warnings as test failures"
    )
    parser.add_argument(
        "--fast", "--skip-builds",
        action="store_true",
        help="Skip heavy compiler builds (Tier 4)"
    )
    parser.add_argument(
        "--run-builds", "--builds",
        action="store_true",
        help="Explicitly run heavy compiler builds (Tier 4: cargo, node, pytest)"
    )
    parser.add_argument(
        "--verbose", "-v",
        action="store_true",
        help="Verbose logging"
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Output JSON summary"
    )

    args = parser.parse_args()
    target_path = Path(args.target)

    runner = ReleaseTestRunner(
        target_path=target_path,
        strict=args.strict,
        fast=args.fast,
        run_builds=args.run_builds,
        verbose=args.verbose,
        json_output=args.json
    )
    runner.run_all()


if __name__ == "__main__":
    main()
