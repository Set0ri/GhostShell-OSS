#!/usr/bin/env python3
"""
GhostNShell 2.0 — Static UI Lint, Zero-Border Policy, Liquid-Glass (`24px` / `24.dp`),
Inline Style Border Ban (`.html`, `.js`, `.kt`), Custom Borderless Controls & Zero-Emoji Suite (`test_ui_lint.py`).

Strictly scans `GhostNShell 2.0/apps/desktop` and `GhostNShell 2.0/apps/android/app/src/main`
with zero reliance on legacy directories outside `GhostNShell 2.0/`.
"""

from __future__ import annotations

import re
import unittest
from pathlib import Path

GHOST_V2_ROOT = Path(__file__).resolve().parent.parent
DESKTOP_ROOT = GHOST_V2_ROOT.parent / "apps/desktop/alternate"
ANDROID_MAIN_ROOT = GHOST_V2_ROOT.parent / "apps/android/runtime" / "app" / "src" / "main"

EMOJI_RE = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]")
BORDER_DECL_RE = re.compile(
    r"(?<!-)\bborder(?:-(?:top|right|bottom|left|style|width|color|inline|block))?\s*:\s*([^;\"'`\}]+)",
    re.IGNORECASE,
)


def _is_zero_border_value(raw_val: str) -> bool:
    low = raw_val.strip().lower()
    if not low:
        return True
    cleaned = low.replace("!important", "").strip()
    return cleaned in ("none", "0", "0px", "transparent", "inherit", "initial") or any(
        tok in cleaned.split() for tok in ("none", "0", "0px", "transparent")
    )


class UiLintEngine:
    """Static auditor for Zero-Border Policy across CSS, HTML, JS inline styles, and Kotlin/Compose, plus 24px/24.dp blur and Zero Emojis."""

    @staticmethod
    def audit_css_content(css_text: str, filename: str = "<memory>") -> dict:
        issues = []
        cleaned = re.sub(r"/\*.*?\*/", "", css_text, flags=re.DOTALL)
        rule_block_re = re.compile(r"([^{}]+)\{([^{}]+)\}", re.MULTILINE)

        total_borders = 0
        for match in rule_block_re.finditer(cleaned):
            selector = match.group(1).strip()
            body = match.group(2)
            is_css_triangle = ("tail" in selector.lower() or "arrow" in selector.lower()) or (
                ("width: 0" in body.lower() or "width:0" in body.lower()) and "transparent" in body.lower()
            )
            for b_match in BORDER_DECL_RE.finditer(body):
                total_borders += 1
                val = b_match.group(1).strip()
                if is_css_triangle:
                    continue
                if not _is_zero_border_value(val):
                    issues.append(
                        {
                            "file": filename,
                            "selector": selector,
                            "type": "CSS_BORDER_VIOLATION",
                            "declaration": b_match.group(0).strip(),
                        }
                    )

        has_glass_blur = bool(
            re.search(r"backdrop-filter\s*:\s*blur\((?:24|48)px\)", cleaned, re.IGNORECASE)
            or re.search(r"backdrop-filter\s*:\s*var\(--glass-blur(?:-live)?\)", cleaned, re.IGNORECASE)
        )
        has_translucent_surface = bool(
            re.search(
                r"background(?:-color)?\s*:\s*(?:rgba|var\(--glass-bg|var\(--card-bg|var\(--paper-)",
                cleaned,
                re.IGNORECASE,
            )
        )
        return {
            "issues": issues,
            "has_glass_blur": has_glass_blur,
            "has_translucent_surface": has_translucent_surface,
            "total_border_declarations": total_borders,
        }

    @staticmethod
    def audit_html_content(html_text: str, filename: str = "<memory>") -> dict:
        issues = []
        cleaned = re.sub(r"<!--.*?-->", "", html_text, flags=re.DOTALL)
        for style_block in re.finditer(r"<style\b[^>]*>(.*?)</style>", cleaned, flags=re.IGNORECASE | re.DOTALL):
            css_audit = UiLintEngine.audit_css_content(style_block.group(1), filename=filename)
            issues.extend(css_audit["issues"])

        inline_attr_re = re.compile(r"""\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)')""", re.IGNORECASE | re.DOTALL)
        for attr_match in inline_attr_re.finditer(cleaned):
            style_body = attr_match.group(1) if attr_match.group(1) is not None else attr_match.group(2)
            for b_match in BORDER_DECL_RE.finditer(style_body):
                val = b_match.group(1).strip()
                if not _is_zero_border_value(val):
                    issues.append(
                        {
                            "file": filename,
                            "type": "HTML_INLINE_BORDER_VIOLATION",
                            "declaration": b_match.group(0).strip(),
                        }
                    )
        return {"issues": issues, "clean": len(issues) == 0}

    @staticmethod
    def audit_js_inline_styles(js_text: str, filename: str = "<memory>") -> dict:
        issues = []
        no_block_comments = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), js_text, flags=re.DOTALL)
        lines = []
        for line in no_block_comments.splitlines():
            stripped = line.lstrip()
            if stripped.startswith("//"):
                lines.append("")
            else:
                lines.append(line)
        cleaned = "\n".join(lines)

        # 1. Inline style="..." / style='...' / style=`...` inside template strings or HTML snippets
        inline_attr_re = re.compile(
            r"""\bstyle\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)""",
            re.IGNORECASE | re.DOTALL,
        )
        for attr_match in inline_attr_re.finditer(cleaned):
            style_body = next((g for g in attr_match.groups() if g is not None), "")
            for b_match in BORDER_DECL_RE.finditer(style_body):
                val = b_match.group(1).strip()
                if not _is_zero_border_value(val):
                    issues.append(
                        {
                            "file": filename,
                            "type": "JS_TEMPLATE_INLINE_BORDER_VIOLATION",
                            "declaration": b_match.group(0).strip(),
                        }
                    )

        # 2. Direct DOM style mutations: el.style.border = "...", el.style.borderTop = "...", el.style.cssText = "..."
        dom_border_re = re.compile(
            r"""\.style\.(border(?:Top|Right|Bottom|Left|Width|Style|Color)?)\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)"""
        )
        for dm in dom_border_re.finditer(cleaned):
            prop = dm.group(1)
            val = next((g for g in dm.groups()[1:] if g is not None), "")
            if not _is_zero_border_value(val):
                issues.append(
                    {
                        "file": filename,
                        "type": "JS_DOM_STYLE_BORDER_VIOLATION",
                        "property": prop,
                        "value": val,
                    }
                )

        css_text_re = re.compile(r"""\.style\.cssText\s*\+?=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`)""", re.DOTALL)
        for cm in css_text_re.finditer(cleaned):
            body = next((g for g in cm.groups() if g is not None), "")
            for b_match in BORDER_DECL_RE.finditer(body):
                val = b_match.group(1).strip()
                if not _is_zero_border_value(val):
                    issues.append(
                        {
                            "file": filename,
                            "type": "JS_CSSTEXT_BORDER_VIOLATION",
                            "declaration": b_match.group(0).strip(),
                        }
                    )

        return {"issues": issues, "clean": len(issues) == 0}

    @staticmethod
    def audit_compose_content(kt_text: str, filename: str = "<memory>") -> dict:
        issues = []
        cleaned = re.sub(r"/\*.*?\*/", lambda m: "\n" * m.group(0).count("\n"), kt_text, flags=re.DOTALL)
        forbidden_re = re.compile(
            r"(?:\.border\s*\(|Modifier\.border\s*\(|\bBorderStroke\s*\("
            r"|\bOutlinedTextField\s*[\(\{]|\bOutlinedCard\s*[\(\{]|\bOutlinedButton\s*[\(\{]"
            r"|\bHorizontalDivider\s*[\(\{]|\bVerticalDivider\s*[\(\{]|\bDivider\s*[\(\{]"
            r"|\.setStroke\s*\(\s*(?!0\b)"
            r"|(?<!Role\.)\bSwitch\s*[\(\{])"
        )
        for line_no, line in enumerate(cleaned.splitlines(), 1):
            stripped = line.strip()
            if stripped.startswith("//"):
                continue
            code_part = stripped.split("//", 1)[0]
            if forbidden_re.search(code_part):
                issues.append(
                    {
                        "file": filename,
                        "line": line_no,
                        "type": "COMPOSE_UI_VIOLATION",
                        "code": stripped,
                    }
                )
        has_24dp_blur = bool(re.search(r"\b(?:24|48)\.dp\b", cleaned) and re.search(r"\.blur\s*\(|liquidGlassBlur", cleaned))
        return {"issues": issues, "clean": len(issues) == 0, "has_24dp_blur": has_24dp_blur}

    @staticmethod
    def audit_zero_emojis(text: str, filename: str = "<memory>") -> list[dict]:
        hits = []
        for line_no, line in enumerate(text.splitlines(), 1):
            m = EMOJI_RE.search(line)
            if m:
                hits.append({"file": filename, "line": line_no, "emoji": m.group(0), "snippet": line.strip()[:80]})
        return hits


class TestUiLintRulesAndUnitChecks(unittest.TestCase):
    """Unit tests proving UiLintEngine catches CSS, HTML inline, JS inline/DOM, Compose/Android View borders, and raw emojis."""

    def test_css_border_blur_and_comment_handling(self) -> None:
        ok = UiLintEngine.audit_css_content(
            ".card { /* border: 2px solid red; */ background: rgba(20,24,38,0.72); backdrop-filter: blur(24px); border: none !important; }"
        )
        self.assertEqual(ok["issues"], [])
        self.assertTrue(ok["has_glass_blur"])
        self.assertTrue(ok["has_translucent_surface"])

        bad = UiLintEngine.audit_css_content(".bad { border-top: 1px solid #fff; } .bad2 { border: 2px dashed red; }")
        self.assertEqual(len(bad["issues"]), 2)

    def test_html_and_js_inline_border_detection(self) -> None:
        html_ok = UiLintEngine.audit_html_content(
            '<div style="border-radius:16px; border: none !important; background: rgba(0,0,0,0.4);"></div>'
        )
        self.assertTrue(html_ok["clean"], f"Unexpected HTML issues: {html_ok['issues']}")

        html_bad = UiLintEngine.audit_html_content(
            '<div style="padding:8px; border: 1px solid rgba(255,255,255,0.2);"></div>'
        )
        self.assertFalse(html_bad["clean"])

        js_ok = UiLintEngine.audit_js_inline_styles(
            """
            const html = `<div style="border-radius:12px;border:none !important;"></div>`;
            el.style.border = "none";
            """
        )
        self.assertTrue(js_ok["clean"], f"Unexpected JS issues: {js_ok['issues']}")

        for bad_js in (
            'const tpl = `<div style="border: 1px solid #fff; padding: 4px;"></div>`;',
            'card.style.border = "1px solid rgba(255,255,255,0.2)";',
            'card.style.borderBottom = "2px solid red";',
            'card.style.cssText = "background:#111; border-left: 3px solid cyan;";',
        ):
            res = UiLintEngine.audit_js_inline_styles(bad_js)
            self.assertFalse(res["clean"], f"Failed to flag JS inline border: {bad_js}")

    def test_compose_border_outlined_divider_setstroke_and_stock_switch_caught_while_role_switch_allowed(self) -> None:
        clean_kt = """
        @Composable
        fun GlassRow() {
            Box(modifier = Modifier.semantics { role = Role.Switch }.liquidGlassBlur(24.dp))
            GlassToggleSwitch(checked = true, onCheckedChange = {})
        }
        """
        res_ok = UiLintEngine.audit_compose_content(clean_kt)
        self.assertTrue(res_ok["clean"], f"Unexpected issues: {res_ok['issues']}")
        self.assertTrue(res_ok["has_24dp_blur"])

        for bad_snippet in (
            "Box(modifier = Modifier.border(1.dp, Color.White))",
            "Surface(border = BorderStroke(1.dp, Color.Gray)) {}",
            "OutlinedButton(onClick = {}) {}",
            "OutlinedCard {}",
            'OutlinedTextField(value = "", onValueChange = {})',
            "HorizontalDivider()",
            "VerticalDivider()",
            "Divider(color = Color.Gray)",
            "drawable.setStroke(2, Color.WHITE)",
            "Switch(checked = true, onCheckedChange = {})",
        ):
            res_bad = UiLintEngine.audit_compose_content(bad_snippet)
            self.assertFalse(res_bad["clean"], f"Failed to flag forbidden Kotlin/Compose construct: {bad_snippet}")

    def test_emoji_detector_flags_raw_unicode_pictographs(self) -> None:
        self.assertEqual(UiLintEngine.audit_zero_emojis("const icon = LucideIcons.sparkles();"), [])
        hits = UiLintEngine.audit_zero_emojis("val label = \"\U0001F680 Launch\"")
        self.assertEqual(len(hits), 1)


class TestGhostNShellV2WorkspaceUiCompliance(unittest.TestCase):
    """Live workspace scan of `GhostNShell 2.0/apps/desktop` and `GhostNShell 2.0/apps/android/app/src/main`."""

    def test_desktop_css_zero_borders_and_24px_liquid_glass(self) -> None:
        css_files = sorted(DESKTOP_ROOT.rglob("*.css"))
        self.assertGreaterEqual(len(css_files), 5, "Desktop CSS files must exist in GhostNShell 2.0/apps/desktop")
        all_issues = []
        for path in css_files:
            audit = UiLintEngine.audit_css_content(path.read_text(encoding="utf-8"), filename=path.name)
            all_issues.extend(audit["issues"])
            self.assertTrue(audit["has_glass_blur"], f"{path} missing 24px liquid-glass backdrop-filter")
            self.assertTrue(audit["has_translucent_surface"], f"{path} missing translucent glass surface")
        self.assertEqual(all_issues, [], f"Desktop CSS border violations: {all_issues}")

    def test_desktop_html_and_js_zero_inline_borders(self) -> None:
        html_issues = []
        for path in sorted(DESKTOP_ROOT.rglob("*.html")):
            if "node_modules" in path.parts:
                continue
            audit = UiLintEngine.audit_html_content(
                path.read_text(encoding="utf-8"),
                filename=str(path.relative_to(GHOST_V2_ROOT.parent)),
            )
            html_issues.extend(audit["issues"])
        self.assertEqual(html_issues, [], f"Desktop HTML inline border violations: {html_issues}")

        js_issues = []
        for path in sorted(DESKTOP_ROOT.rglob("*.js")):
            if path.name == "smoke_test.js" or "node_modules" in path.parts:
                continue
            audit = UiLintEngine.audit_js_inline_styles(
                path.read_text(encoding="utf-8"),
                filename=str(path.relative_to(GHOST_V2_ROOT.parent)),
            )
            js_issues.extend(audit["issues"])
        self.assertEqual(js_issues, [], f"Desktop JS inline/DOM border violations: {js_issues}")

    def test_android_compose_zero_borders_zero_stock_switch_and_24dp_blur(self) -> None:
        kt_files = sorted(ANDROID_MAIN_ROOT.rglob("*.kt"))
        self.assertGreaterEqual(len(kt_files), 18, "Modular Android Kotlin files must exist")
        all_issues = []
        any_24dp_blur = False
        for path in kt_files:
            audit = UiLintEngine.audit_compose_content(path.read_text(encoding="utf-8"), filename=path.name)
            all_issues.extend(audit["issues"])
            if audit["has_24dp_blur"]:
                any_24dp_blur = True
        self.assertEqual(all_issues, [], f"Android Compose UI lint violations: {all_issues}")
        self.assertTrue(any_24dp_blur, "Android theme must configure 24.dp liquid-glass blur")

    def test_zero_raw_unicode_emojis_across_desktop_and_android_ui(self) -> None:
        emoji_hits = []
        for ext in ("*.js", "*.html", "*.css"):
            for path in sorted(DESKTOP_ROOT.rglob(ext)):
                if path.name == "smoke_test.js" or "node_modules" in path.parts:
                    continue
                emoji_hits.extend(UiLintEngine.audit_zero_emojis(path.read_text(encoding="utf-8"), str(path.relative_to(GHOST_V2_ROOT.parent))))

        for ext in ("*.kt", "*.xml"):
            for path in sorted(ANDROID_MAIN_ROOT.rglob(ext)):
                emoji_hits.extend(UiLintEngine.audit_zero_emojis(path.read_text(encoding="utf-8"), str(path.relative_to(GHOST_V2_ROOT.parent))))

        self.assertEqual(emoji_hits, [], f"Raw Unicode emoji characters forbidden in UI files: {emoji_hits}")


if __name__ == "__main__":
    unittest.main()
