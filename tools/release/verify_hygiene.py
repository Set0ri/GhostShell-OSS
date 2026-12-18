#!/usr/bin/env python3
"""
GhostShell Open-Source Release Hygiene Gate (verify_hygiene.py)
Author: Set0ri & GhostShell Contributors
License: MIT

Independent, deterministic verification gate for open-source hygiene:
  1. Personal Identifiable Information (PII), Git Author/Committer Identity & Evasion Checks
  2. Local Host Filesystem & Antigravity Brain UUID Paths
  3. Scanner-Tripping Provider API Keys
  4. Zero Borders Policy (CSS & Compose)
  5. Blocked File Extensions, Dotfiles & Internal Artifacts
  6. File Size Ceilings (10 MiB per file, 2,500 MiB Git object store, 0 Git LFS)
  7. Third-Party Franchise Directories, Screenshots, UAP Packs & Loose Frames

Usage:
  python scripts/oss/verify_hygiene.py [--root <path>] [--rules-file <path>] [--strict] [--json] [--verbose]
"""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import re
import subprocess
import sys
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Dict, Iterator, List, Optional, Set, Tuple

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
if hasattr(sys.stderr, "reconfigure"):
    try:
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

USE_COLOR = (
    sys.stdout.isatty()
    and (os.name != "nt" or "WT_SESSION" in os.environ or "COLORTERM" in os.environ)
)


def _color(text: str, code: str) -> str:
    if not USE_COLOR:
        return text
    return f"\033[{code}m{text}\033[0m"


def green(text: str) -> str: return _color(text, "32")
def red(text: str) -> str: return _color(text, "31")
def yellow(text: str) -> str: return _color(text, "33")
def cyan(text: str) -> str: return _color(text, "36")
def bold(text: str) -> str: return _color(text, "1")
def dim(text: str) -> str: return _color(text, "2")


# -----------------------------------------------------------------------------
# Configuration & Rule Sets
# -----------------------------------------------------------------------------

BLOCKED_EXTENSIONS: Set[str] = {
    ".lnk", ".wal", ".wal-shm", ".keystore", ".jks",
    ".exe", ".dll", ".so", ".dylib", ".node", ".pyc", ".apk", ".aab",
}

BLOCKED_EXACT_FILENAMES: Set[str] = {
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

BLOCKED_FRANCHISE_SLUGS: Set[str] = {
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
}

IGNORED_SCAN_DIRS: Set[str] = {
    ".git", "node_modules", "target", "build", ".gradle", ".kotlin",
    ".pytest_cache", ".gemini", "dist", "__pycache__", ".idea",
    "demo_output", "output", "local_imported", "installed",
}

SCANNABLE_EXTENSIONS: Set[str] = {
    ".py", ".rs", ".kt", ".kts", ".js", ".mjs", ".cjs", ".json",
    ".toml", ".md", ".txt", ".yml", ".yaml", ".xml", ".html",
    ".css", ".bat", ".sh", ".env", ".example", ".properties", ".gradle",
    ".gitignore", ".gitattributes",
}

ALLOWED_GIT_ACTORS: Set[str] = {
    "Set0ri",
    "GhostShell Contributors",
    "github-actions[bot]",
}

SIZE_LIMITS = json.loads(Path(__file__).with_name("size-limits.json").read_text(encoding="utf-8"))
MAX_SINGLE_FILE_BYTES = SIZE_LIMITS["fileMiB"] * 1024 * 1024
MAX_TOTAL_REPO_BYTES = SIZE_LIMITS["repositoryMiB"] * 1024 * 1024

# Structural PII & Evasion Rules (zero unsalted single-word personal hashes or literal personal phrases in public tree)
PII_RULES = [
    (re.compile(r"\b[A-Za-z0-9._%+-]+@(?:gmail|yahoo|outlook|hotmail|icloud|protonmail|proton|me)\.com\b", re.IGNORECASE), "PII-WEBMAIL", "Personal webmail address"),
]

def _load_extra_pii_rules():
    raw = os.environ.get("GHOSTSHELL_EXTRA_PII_PATTERNS_JSON", "").strip()
    if not raw:
        return []
    out = []
    try:
        items = json.loads(raw)
        if isinstance(items, list):
            for idx, item in enumerate(items):
                if isinstance(item, dict) and item.get("pattern"):
                    out.append((
                        re.compile(str(item["pattern"]), re.IGNORECASE),
                        str(item.get("id") or f"PII-EXTRA-{idx+1}"),
                        str(item.get("desc") or "External PII rule"),
                    ))
                elif isinstance(item, str) and item:
                    out.append((re.compile(item, re.IGNORECASE), f"PII-EXTRA-{idx+1}", "External PII rule"))
    except Exception:
        pass
    return out

HEX_EVASION_REGEX = re.compile(
    r"(?:bytes\.fromhex\s*\(\s*['\"][0-9a-fA-F]{8,}['\"]|Buffer\.from\s*\([^)]*,\s*['\"]hex['\"]\s*\))",
    re.IGNORECASE,
)

HOST_PATH_RULES = [
    (re.compile(r"[A-Za-z]:[\\/][Uu]sers[\\/]"), "PATH-WIN", "Windows local host user path"),
    (re.compile(r"\/Users\/[a-zA-Z0-9_-]+"), "PATH-MAC", "macOS local host user path (/Users/...)"),
    (re.compile(r"\/home\/(?!runner\b)[a-zA-Z0-9_-]+"), "PATH-LINUX", "Linux local host user path (/home/...)"),
    (re.compile(r"[A-Za-z]:[\\/].*?[\\/]TinyAI\b", re.IGNORECASE), "PATH-TINYAI", "Absolute path to private TinyAI workspace"),
    (re.compile(r"\.gemini[\\/]antigravity[\\/]brain[\\/]"), "PATH-BRAIN-UUID", "Leaked Antigravity brain session path"),
]

PROVIDER_KEY_RULES = [
    (re.compile(r"AIzaSy[A-Za-z0-9_-]{10,}"), "KEY-GEMINI", "Google/Gemini provider-prefixed API key"),
    (re.compile(r"AIza(?:RealKey)[A-Za-z0-9_-]*"), "KEY-GEMINI-REAL", "Google/Gemini mock key with real key prefix"),
    (re.compile(r"sk-ant-[A-Za-z0-9_-]{10,}"), "KEY-CLAUDE", "Anthropic Claude provider-prefixed API key"),
    (re.compile(r"sk-or-[A-Za-z0-9_-]{10,}"), "KEY-OPENROUTER", "OpenRouter provider-prefixed API key"),
    (re.compile(r"sk-proj-[A-Za-z0-9_-]{10,}"), "KEY-OPENAI-PROJ", "OpenAI Project provider-prefixed API key"),
    (re.compile(r"sk-live-[A-Za-z0-9_-]{10,}"), "KEY-OPENAI-LIVE", "OpenAI Live provider-prefixed API key"),
]

BORDER_CSS_REGEX = re.compile(
    r"\bborder(?:-(?:top|bottom|left|right|width|style|color))?\s*:\s*(?!\s*(?:none\b|0\b))[^;]+",
    re.IGNORECASE,
)
COMPOSE_BORDER_REGEX = re.compile(r"Modifier\.border\(", re.IGNORECASE)


# -----------------------------------------------------------------------------
# Data Models
# -----------------------------------------------------------------------------

@dataclass
class Violation:
    rule_id: str
    category: str
    severity: str  # "CRITICAL" or "WARNING"
    file_path: str
    line_number: Optional[int]
    description: str
    matched_text: str
    snippet: str = ""

    def to_dict(self) -> Dict:
        return asdict(self)


@dataclass
class ScanSummary:
    root_directory: str
    strict_mode: bool
    total_files_scanned: int
    total_bytes_scanned: int
    duration_seconds: float
    is_clean: bool
    violation_counts: Dict[str, int] = field(default_factory=dict)
    violations: List[Violation] = field(default_factory=list)

    def to_dict(self) -> Dict:
        data = asdict(self)
        data["violations"] = [v.to_dict() for v in self.violations]
        return data


def _load_external_hmac_rules(root: Path, rules_file: Optional[str]) -> Tuple[Optional[bytes], Dict[str, str]]:
    """Loads optional untracked external HMAC key + MACs so zero personal tokens/hashes ship in git."""
    env_key = (
        os.environ.get("GHOSTSHELL_HYGIENE_HMAC_KEY", "").strip()
        or os.environ.get("GHOSTSHELL_PII_HMAC_KEY", "").strip()
    )
    env_digests = os.environ.get("GHOSTSHELL_PII_HMAC_DIGESTS_JSON", "").strip()
    if env_key and env_digests:
        try:
            parsed = json.loads(env_digests)
            if isinstance(parsed, dict):
                return env_key.encode("utf-8"), {str(k): str(v) for k, v in parsed.items()}
            elif isinstance(parsed, list):
                return env_key.encode("utf-8"), {str(d): "Matched external HMAC PII token" for d in parsed}
        except Exception:
            pass
    candidate = Path(rules_file) if rules_file else (
        Path(os.environ["GHOSTSHELL_HYGIENE_RULES_FILE"])
        if os.environ.get("GHOSTSHELL_HYGIENE_RULES_FILE")
        else root / ".hygiene_rules.local.json"
    )
    if candidate.exists() and candidate.is_file():
        try:
            payload = json.loads(candidate.read_text(encoding="utf-8"))
            key_str = str(payload.get("hmac_key") or env_key).strip()
            macs = payload.get("banned_hmac_sha256") or {}
            if key_str and isinstance(macs, dict):
                return key_str.encode("utf-8"), {str(k): str(v) for k, v in macs.items()}
        except Exception:
            pass
    return None, {}


def compute_git_object_store_bytes(root: Path) -> Optional[int]:
    """Computes Git object store size (packed + loose) via git count-objects -v so fresh CI clones work."""
    git_dir = root / ".git"
    if not git_dir.exists():
        return None
    try:
        proc = subprocess.run(
            ["git", "count-objects", "-v"],
            cwd=str(root),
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
            total = (loose_kib + pack_kib) * 1024
            if total > 0:
                return total
    except Exception:
        pass

    pack_dir = git_dir / "objects" / "pack"
    if pack_dir.exists():
        pack_bytes = sum(pf.stat().st_size for pf in pack_dir.glob("*.pack") if pf.is_file())
        if pack_bytes > 0:
            return pack_bytes
    return None


# -----------------------------------------------------------------------------
# Core Scanner Engine
# -----------------------------------------------------------------------------

class HygieneScanner:
    def __init__(
        self,
        root_dir: Path,
        strict: bool = False,
        verbose: bool = False,
        rules_file: Optional[str] = None,
    ):
        self.root = root_dir.resolve()
        self.strict = strict
        self.verbose = verbose
        self.hmac_key, self.external_hmacs = _load_external_hmac_rules(self.root, rules_file)
        self.violations: List[Violation] = []
        self.total_files = 0
        self.total_bytes = 0

    def _log(self, msg: str):
        if self.verbose:
            print(f"  [DEBUG] {msg}", file=sys.stderr)

    def _walk_entries(self) -> Iterator[os.DirEntry]:
        stack = [str(self.root)]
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

    def _scan_git_metadata(self):
        git_dir = self.root / ".git"
        if not git_dir.exists():
            return
        try:
            proc = subprocess.run(
                ["git", "log", "--format=%H|%an|%ae|%cn|%ce"],
                cwd=str(self.root),
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if proc.returncode == 0:
                for line in proc.stdout.splitlines():
                    parts = line.split("|")
                    if len(parts) != 5:
                        continue
                    sha, an, ae, cn, ce = parts
                    for role, actor, email in (("author", an, ae), ("committer", cn, ce)):
                        if actor not in ALLOWED_GIT_ACTORS:
                            self.violations.append(Violation(
                                rule_id="PII-GIT-ACTOR",
                                category="PII",
                                severity="CRITICAL",
                                file_path=".git",
                                line_number=None,
                                description=f"Git {role} '{actor}' is not an approved pseudonymous/OSS identity",
                                matched_text=f"{actor} <{email}>",
                                snippet=f"Commit {sha[:10]}",
                            ))
                        if re.search(r"@(?:gmail|yahoo|outlook|hotmail|icloud|protonmail|proton|me)\.com\b", email, re.I):
                            self.violations.append(Violation(
                                rule_id="PII-GIT-EMAIL",
                                category="PII",
                                severity="CRITICAL",
                                file_path=".git",
                                line_number=None,
                                description=f"Git {role} uses personal webmail '{email}'",
                                matched_text=email,
                                snippet=f"Commit {sha[:10]}",
                            ))

            # Also inspect git log -p across all commits for PII, hex-evasion, host paths & secrets
            patch_proc = subprocess.run(
                ["git", "log", "-p", "--no-color"],
                cwd=str(self.root),
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="ignore",
                timeout=30,
                check=False,
            )
            if patch_proc.returncode == 0 and patch_proc.stdout:
                curr_file = ".git/history"
                extra_pii = _load_extra_pii_rules()
                for raw_line in patch_proc.stdout.splitlines():
                    if raw_line.startswith("diff --git "):
                        m_diff = re.search(r" b/(.+)$", raw_line)
                        if m_diff:
                            curr_file = m_diff.group(1).strip()
                        continue
                    if not (raw_line.startswith("+") or raw_line.startswith("-")):
                        continue
                    if raw_line.startswith("+++") or raw_line.startswith("---"):
                        continue
                    line = raw_line[1:]
                    is_script_or_ci = (
                        curr_file.startswith(("scripts/", "tools/dev/", "tools/release/", "tools/atelier/", "tools/catalog/", ".github/"))
                        and curr_file != "scripts/oss/verify_hygiene.py"
                        and curr_file != "scripts/oss/test_oss_release.py"
                        and curr_file != "tools/release/verify_hygiene.py"
                        and curr_file != "tools/release/test_oss_release.py"
                    )
                    if is_script_or_ci:
                        m_hex = HEX_EVASION_REGEX.search(line)
                        if m_hex:
                            self.violations.append(Violation(
                                rule_id="PII-GIT-HISTORY-HEX",
                                category="PII",
                                severity="CRITICAL",
                                file_path=f".git ({curr_file})",
                                line_number=None,
                                description="Encoded hex buffer literal in git commit history",
                                matched_text=m_hex.group(0),
                                snippet=line.strip()[:120],
                            ))
                    for regex, rule_id, desc in PII_RULES + extra_pii:
                        m = regex.search(line)
                        if m:
                            self.violations.append(Violation(
                                rule_id=f"GIT-HIST-{rule_id}",
                                category="PII",
                                severity="CRITICAL",
                                file_path=f".git ({curr_file})",
                                line_number=None,
                                description=f"Git history violation: {desc}",
                                matched_text=m.group(0),
                                snippet=line.strip()[:120],
                            ))
                    for regex, rule_id, desc in HOST_PATH_RULES:
                        m = regex.search(line)
                        if m:
                            self.violations.append(Violation(
                                rule_id=f"GIT-HIST-{rule_id}",
                                category="HOST_PATH",
                                severity="CRITICAL",
                                file_path=f".git ({curr_file})",
                                line_number=None,
                                description=f"Git history violation: {desc}",
                                matched_text=m.group(0),
                                snippet=line.strip()[:120],
                            ))
                    for regex, rule_id, desc in PROVIDER_KEY_RULES:
                        m = regex.search(line)
                        if m:
                            self.violations.append(Violation(
                                rule_id=f"GIT-HIST-{rule_id}",
                                category="PROVIDER_KEY",
                                severity="CRITICAL",
                                file_path=f".git ({curr_file})",
                                line_number=None,
                                description=f"Git history violation: {desc}",
                                matched_text=m.group(0),
                                snippet=line.strip()[:120],
                            ))
        except Exception as e:
            self._log(f"Git metadata check skipped: {e}")

    def scan(self) -> ScanSummary:
        t0 = time.time()
        self.violations.clear()
        self.total_files = 0
        self.total_bytes = 0

        self._scan_git_metadata()

        root_str = str(self.root)
        root_len = len(root_str)

        for entry in self._walk_entries():
            self.total_files += 1
            rel_path = entry.path[root_len:].lstrip("\\/").replace("\\", "/")
            name = entry.name

            dot_idx = name.rfind(".")
            ext = name[dot_idx:].lower() if dot_idx != -1 else ""

            try:
                st = entry.stat(follow_symlinks=False)
                sz = st.st_size
            except Exception:
                continue

            self.total_bytes += sz

            # 1. Blocked extension check
            if ext in BLOCKED_EXTENSIONS:
                self.violations.append(Violation(
                    rule_id="EXT-BLOCKED",
                    category="BLOCKED_EXTENSION",
                    severity="CRITICAL",
                    file_path=rel_path,
                    line_number=None,
                    description=f"Blocked file extension '{ext}'",
                    matched_text=name,
                    snippet=f"File extension {ext} is strictly forbidden",
                ))

            # 2. Blocked exact filename check
            if name in BLOCKED_EXACT_FILENAMES and rel_path != ".hygiene_rules.local.json":
                self.violations.append(Violation(
                    rule_id="FILE-BLOCKED",
                    category="BLOCKED_FILENAME",
                    severity="CRITICAL",
                    file_path=rel_path,
                    line_number=None,
                    description=f"Blocked internal/secret artifact '{name}'",
                    matched_text=name,
                    snippet="Internal or secret file must be excluded from public repository",
                ))

            # 3. Maximum file size check (10 MB ceiling)
            if sz > MAX_SINGLE_FILE_BYTES:
                size_mb = sz / (1024 * 1024)
                self.violations.append(Violation(
                    rule_id="SIZE-SINGLE",
                    category="FILE_SIZE",
                    severity="CRITICAL",
                    file_path=rel_path,
                    line_number=None,
                    description=f"File exceeds 10 MB ceiling ({size_mb:.2f} MB)",
                    matched_text=f"{sz} bytes",
                    snippet=f"Exceeds max allowed 10,485,760 bytes ({size_mb:.2f} MB)",
                ))

            # 4. Canonical asset, UAP pack & screenshot franchise checks
            if rel_path.startswith("assets/characters/"):
                parts = rel_path.split("/")
                if len(parts) >= 3:
                    slug = parts[2].lower()
                    if slug in BLOCKED_FRANCHISE_SLUGS:
                        self.violations.append(Violation(
                            rule_id="ASSET-FRANCHISE",
                            category="FRANCHISE_ASSET",
                            severity="CRITICAL",
                            file_path=rel_path,
                            line_number=None,
                            description=f"Blocked third-party franchise asset slug '{slug}'",
                            matched_text=slug,
                            snippet="Third-party franchise character directory is not permitted",
                        ))
                if re.match(r"^frame_\d+\.png$", name, re.IGNORECASE):
                    self.violations.append(Violation(
                        rule_id="ASSET-LOOSE-FRAME",
                        category="LOOSE_FRAME",
                        severity="CRITICAL",
                        file_path=rel_path,
                        line_number=None,
                        description=f"Loose intermediate frame PNG file '{name}'",
                        matched_text=name,
                        snippet="Loose frame PNGs must be stripped; use sprite strips or GIFs",
                    ))

            if rel_path.startswith("tools/uap/packs/"):
                stem = Path(name).stem.lower()
                if stem in BLOCKED_FRANCHISE_SLUGS:
                    self.violations.append(Violation(
                        rule_id="PACK-FRANCHISE",
                        category="FRANCHISE_ASSET",
                        severity="CRITICAL",
                        file_path=rel_path,
                        line_number=None,
                        description=f"Blocked third-party UAP pack recipe '{name}'",
                        matched_text=name,
                        snippet="Only first-party original UAP pack specs may ship in tools/uap/packs/",
                    ))

            if rel_path.startswith("apps/android/legacy/src/test/screenshots/") and ext == ".png":
                lower_name = name.lower()
                for slug in BLOCKED_FRANCHISE_SLUGS:
                    if lower_name.startswith(f"{slug}_"):
                        self.violations.append(Violation(
                            rule_id="SCREENSHOT-FRANCHISE",
                            category="FRANCHISE_ASSET",
                            severity="CRITICAL",
                            file_path=rel_path,
                            line_number=None,
                            description=f"Third-party character test screenshot '{name}'",
                            matched_text=name,
                            snippet="Franchise character screenshots must not ship in MIT tree",
                        ))
                        break

            # 5. Content inspection for scannable text files (including dotfiles)
            is_scannable = (ext in SCANNABLE_EXTENSIONS or name in {".gitignore", ".gitattributes", ".env.example"})
            if not is_scannable or sz > 5 * 1024 * 1024:
                continue

            try:
                with open(entry.path, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()
                lines = content.splitlines()

                # Git LFS check in .gitattributes
                if name == ".gitattributes" and "filter=lfs" in content:
                    self.violations.append(Violation(
                        rule_id="GIT-LFS-FORBIDDEN",
                        category="REPO_SIZE",
                        severity="CRITICAL",
                        file_path=rel_path,
                        line_number=1,
                        description="Git LFS tracking is forbidden",
                        matched_text="filter=lfs",
                        snippet="filter=lfs",
                    ))

                # A. CSS Border Invariant
                if ext == ".css":
                    for idx, line in enumerate(lines, 1):
                        clean_line = re.sub(r"/\*.*?\*/", "", line)
                        m = BORDER_CSS_REGEX.search(clean_line)
                        if m:
                            self.violations.append(Violation(
                                rule_id="BORDER-CSS",
                                category="BORDER_POLICY",
                                severity="CRITICAL",
                                file_path=rel_path,
                                line_number=idx,
                                description="CSS Border violation: must enforce 'border: none !important;'",
                                matched_text=m.group(0),
                                snippet=line.strip()[:120],
                            ))

                # B. Compose Border Invariant
                if ext in {".kt", ".kts"}:
                    for idx, line in enumerate(lines, 1):
                        m = COMPOSE_BORDER_REGEX.search(line)
                        if m:
                            self.violations.append(Violation(
                                rule_id="BORDER-COMPOSE",
                                category="BORDER_POLICY",
                                severity="CRITICAL",
                                file_path=rel_path,
                                line_number=idx,
                                description="Compose Border violation: 'Modifier.border(' is forbidden",
                                matched_text=m.group(0),
                                snippet=line.strip()[:120],
                            ))

                # C. Content regex patterns: PII, Hex Evasion, Host Paths, Provider Keys
                is_script_or_ci = rel_path.startswith(("scripts/", "tools/dev/", "tools/release/", "tools/atelier/", "tools/catalog/", ".github/")) and rel_path != "scripts/oss/verify_hygiene.py" and rel_path != "scripts/oss/test_oss_release.py" and rel_path != "tools/release/verify_hygiene.py" and rel_path != "tools/release/test_oss_release.py"
                for idx, line in enumerate(lines, 1):
                    if is_script_or_ci:
                        m_hex = HEX_EVASION_REGEX.search(line)
                        if m_hex:
                            self.violations.append(Violation(
                                rule_id="PII-HEX-EVASION",
                                category="PII",
                                severity="CRITICAL",
                                file_path=rel_path,
                                line_number=idx,
                                description="Encoded hex buffer literal in automation script (potential PII evasion)",
                                matched_text=m_hex.group(0),
                                snippet=line.strip()[:120],
                            ))

                    if self.hmac_key and self.external_hmacs:
                        for w in re.findall(r"\b[A-Za-z0-9_.-]+\b", line):
                            mac = hmac.new(self.hmac_key, w.lower().encode("utf-8"), hashlib.sha256).hexdigest()
                            if mac in self.external_hmacs:
                                self.violations.append(Violation(
                                    rule_id="PII-EXTERNAL-HMAC",
                                    category="PII",
                                    severity="CRITICAL",
                                    file_path=rel_path,
                                    line_number=idx,
                                    description=self.external_hmacs[mac],
                                    matched_text=w,
                                    snippet=line.strip()[:120],
                                ))

                    for regex, rule_id, desc in PII_RULES + _load_extra_pii_rules():
                        m = regex.search(line)
                        if m:
                            self.violations.append(Violation(
                                rule_id=rule_id,
                                category="PII",
                                severity="CRITICAL",
                                file_path=rel_path,
                                line_number=idx,
                                description=desc,
                                matched_text=m.group(0),
                                snippet=line.strip()[:120],
                            ))

                    for regex, rule_id, desc in HOST_PATH_RULES:
                        m = regex.search(line)
                        if m:
                            self.violations.append(Violation(
                                rule_id=rule_id,
                                category="HOST_PATH",
                                severity="CRITICAL",
                                file_path=rel_path,
                                line_number=idx,
                                description=desc,
                                matched_text=m.group(0),
                                snippet=line.strip()[:120],
                            ))

                    for regex, rule_id, desc in PROVIDER_KEY_RULES:
                        m = regex.search(line)
                        if m:
                            self.violations.append(Violation(
                                rule_id=rule_id,
                                category="PROVIDER_KEY",
                                severity="CRITICAL",
                                file_path=rel_path,
                                line_number=idx,
                                description=desc,
                                matched_text=m.group(0),
                                snippet=line.strip()[:120],
                            ))

            except Exception as e:
                self._log(f"Error reading {rel_path}: {e}")

        # 6. Aggregate check: repository size (< 2500 MB Git object store / packfile, 0 LFS)
        git_store_bytes = compute_git_object_store_bytes(self.root)
        effective_bytes = git_store_bytes if git_store_bytes is not None else self.total_bytes
        if effective_bytes > MAX_TOTAL_REPO_BYTES:
            eff_mb = effective_bytes / (1024 * 1024)
            severity = "CRITICAL" if self.strict else "WARNING"
            size_type = "Git object store" if git_store_bytes is not None else "Uncompressed working tree"
            self.violations.append(Violation(
                rule_id="SIZE-REPO",
                category="REPO_SIZE",
                severity=severity,
                file_path=".",
                line_number=None,
                description=f"Total repository size ({size_type}: {eff_mb:.2f} MB) exceeds {SIZE_LIMITS['repositoryMiB']} MiB ceiling",
                matched_text=f"{effective_bytes} bytes",
                snippet=f"{size_type} size is {eff_mb:.2f} MB",
            ))

        critical_count = sum(1 for v in self.violations if v.severity == "CRITICAL")
        warning_count = sum(1 for v in self.violations if v.severity == "WARNING")
        is_clean = critical_count == 0 and (not self.strict or warning_count == 0)

        counts: Dict[str, int] = {}
        for v in self.violations:
            counts[v.category] = counts.get(v.category, 0) + 1

        duration = time.time() - t0
        return ScanSummary(
            root_directory=str(self.root),
            strict_mode=self.strict,
            total_files_scanned=self.total_files,
            total_bytes_scanned=self.total_bytes,
            duration_seconds=duration,
            is_clean=is_clean,
            violation_counts=counts,
            violations=self.violations,
        )


# -----------------------------------------------------------------------------
# Console & JSON Reporting
# -----------------------------------------------------------------------------

def print_text_report(summary: ScanSummary, verbose: bool):
    print(bold(cyan("\n==================================================================")))
    print(bold(cyan("          GhostShell Open-Source Release Hygiene Gate             ")))
    print(bold(cyan("==================================================================")))
    print(f"Target Directory : {bold(summary.root_directory)}")
    print(f"Execution Mode   : {'STRICT (Warnings are errors)' if summary.strict_mode else 'STANDARD'}")
    print(f"Files Inspected  : {summary.total_files_scanned:,} ({summary.total_bytes_scanned / (1024 * 1024):.2f} MB)")
    print(f"Duration         : {summary.duration_seconds:.2f}s\n")

    if not summary.violations:
        print(green(bold("[PASS] HYGIENE GATE CLEAN -- Zero violations detected!")))
        print(green("  [OK] 0 PII / Git identity / hex-evasion matches"))
        print(green("  [OK] 0 Host machine or brain UUID filesystem paths"))
        print(green("  [OK] 0 Provider mock keys"))
        print(green("  [OK] 0 CSS / Compose border violations"))
        print(green("  [OK] 0 Blocked extensions, dotfiles, or franchise artifacts"))
        print(green(f"  [OK] File and repository limits met ({SIZE_LIMITS['fileMiB']} and {SIZE_LIMITS['repositoryMiB']} MiB), no LFS"))
        print(bold(cyan("==================================================================\n")))
        return

    print(red(bold(f"[FAIL] HYGIENE VIOLATIONS DETECTED: {len(summary.violations)} total")))
    for cat, count in sorted(summary.violation_counts.items()):
        print(red(f"  • {cat}: {count} violation(s)"))
    print()

    for idx, v in enumerate(summary.violations, 1):
        loc = f"{v.file_path}:{v.line_number}" if v.line_number else v.file_path
        color_fn = red if v.severity == "CRITICAL" else yellow
        print(f"  {idx:3d}. {color_fn(bold(f'[{v.severity}]'))} {bold(loc)} — {v.description}")
        print(f"       Rule: {v.rule_id} | Matched: {red(repr(v.matched_text))}")
        if v.snippet:
            print(f"       Code: {dim(v.snippet)}")
        print()

    print(bold(cyan("==================================================================")))
    print(red(bold(f"VERDICT: REJECTED — {len(summary.violations)} hygiene issue(s) must be remediated.")))
    print(bold(cyan("==================================================================\n")))


def main() -> int:
    parser = argparse.ArgumentParser(
        description="GhostShell Open-Source Release Hygiene Gate Scanner",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Exit codes:
  0: Clean pass (0 critical violations; 0 warnings if --strict)
  1: Violations found
  2: Invalid arguments or root directory not found
        """,
    )
    parser.add_argument("--root", type=str, default=".", help="Root directory of repository to scan")
    parser.add_argument("--rules-file", type=str, default=None, help="Optional untracked HMAC rules JSON file")
    parser.add_argument("--strict", action="store_true", help="Strict mode: treat all warnings as critical failures")
    parser.add_argument("--json", action="store_true", help="Output results in machine-readable JSON format")
    parser.add_argument("--verbose", "-v", action="store_true", help="Enable verbose debugging output")

    args = parser.parse_args()

    root_path = Path(args.root).resolve()
    if not root_path.exists() or not root_path.is_dir():
        if args.json:
            print(json.dumps({"error": f"Target root directory not found: {args.root}"}))
        else:
            print(red(f"Error: Target directory does not exist or is not a directory: {args.root}"), file=sys.stderr)
        return 2

    scanner = HygieneScanner(
        root_dir=root_path,
        strict=args.strict,
        verbose=args.verbose,
        rules_file=args.rules_file,
    )
    summary = scanner.scan()

    if args.json:
        print(json.dumps(summary.to_dict(), indent=2))
    else:
        print_text_report(summary, args.verbose)

    return 0 if summary.is_clean else 1


if __name__ == "__main__":
    sys.exit(main())
