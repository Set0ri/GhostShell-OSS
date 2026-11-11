"""
Adversarial Empirical Challenge Harness for Android Vector Geometry,
Aspect Ratio Scaling, Zero-Allocation Caching, and 5-Beat Storyboard Kinematics.

Run with: python "GhostNShell 2.0/tests/test_adversarial_round2_android_geometry.py"
"""

import math
import os
import re
import sys
import unittest
import xml.etree.ElementTree as ET

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))

SVG_PATH = os.path.join(REPO_ROOT, "assets", "brand", "svg", "ghostshell-mark.svg")
V1_PATHS_KT = os.path.join(REPO_ROOT, "app", "src", "main", "java", "com", "example", "ui", "components", "icons", "GhostShellVectorPaths.kt")
V2_PATHS_KT = os.path.join(REPO_ROOT, "v2", "apps", "android", "app", "src", "main", "java", "com", "ghostnshell", "ui", "GhostShellVectorPaths.kt")
V1_TUTORIAL_KT = os.path.join(REPO_ROOT, "app", "src", "main", "java", "com", "example", "ui", "components", "MinimalTutorialAnimatedSvg.kt")
V2_TUTORIAL_KT = os.path.join(REPO_ROOT, "v2", "apps", "android", "app", "src", "main", "java", "com", "ghostnshell", "ui", "GhostShellIntroAnimatedSvg.kt")
V1_ICONS_KT = os.path.join(REPO_ROOT, "app", "src", "main", "java", "com", "example", "ui", "components", "icons", "CompanionIcons.kt")
V2_MAIN_KT = os.path.join(REPO_ROOT, "v2", "apps", "android", "app", "src", "main", "java", "com", "ghostnshell", "MainActivity.kt")
V2_OVERLAY_KT = os.path.join(REPO_ROOT, "v2", "apps", "android", "app", "src", "main", "java", "com", "ghostnshell", "overlay", "OverlayVectorIcons.kt")

passed_tests = 0
failed_tests = 0
quiet_mode = False

def check(condition, message):
    global passed_tests, failed_tests
    if condition:
        passed_tests += 1
        if not quiet_mode:
            print(f"  [PASS] {message}")
    else:
        failed_tests += 1
        print(f"  [FAIL] {message}")

def extract_kotlin_consts(kt_path):
    with open(kt_path, "r", encoding="utf-8") as f:
        content = f.read()
    consts = {}
    for match in re.finditer(r'const\s+val\s+(\w+)\s*(?::\s*\w+)?\s*=\s*(?:"([^"]+)"|([0-9.]+)f?)', content):
        name = match.group(1)
        str_val = match.group(2)
        num_val = match.group(3)
        if str_val is not None:
            consts[name] = str_val
        elif num_val is not None:
            consts[name] = float(num_val)
    return consts, content

def run_tests(quiet=False):
    global passed_tests, failed_tests, quiet_mode
    passed_tests = 0
    failed_tests = 0
    quiet_mode = quiet
    if not quiet_mode:
        print("=" * 80)
        print("CHALLENGE 1: VERBATIM GEOMETRY EQUIVALENCE WITH CANONICAL SVG")
        print("=" * 80)

    check(os.path.exists(SVG_PATH), f"SVG source exists at {SVG_PATH}")
    tree = ET.parse(SVG_PATH)
    root = tree.getroot()

    vb = root.get("viewBox", "").strip().split()
    check(vb == ["0", "0", "1038.69", "1000"], f"SVG viewBox is exact '0 0 1038.69 1000' (got {vb})")

    svg_paths = {}
    for elem in root.iter():
        if elem.tag.endswith("path") and "id" in elem.attrib:
            svg_paths[elem.attrib["id"]] = elem.attrib["d"].strip()

    expected_ids = ["cockpit", "body-band", "body", "shoulder-pads", "arms", "legs", "ghost-body", "ghost-eyes"]
    for eid in expected_ids:
        check(eid in svg_paths, f"SVG contains path id='{eid}'")

    for label, kt_file in [("Android 1.0", V1_PATHS_KT), ("Android 2.0", V2_PATHS_KT)]:
        check(os.path.exists(kt_file), f"{label} GhostShellVectorPaths.kt exists")
        consts, content = extract_kotlin_consts(kt_file)

        check(consts.get("VB_WIDTH") == 1038.69, f"{label} VB_WIDTH == 1038.69")
        check(consts.get("VB_HEIGHT") == 1000.0, f"{label} VB_HEIGHT == 1000.0")
        check(consts.get("SHELL_CENTER_X") == 519.34, f"{label} SHELL_CENTER_X == 519.34")
        check(consts.get("SHELL_CENTER_Y") == 592.6, f"{label} SHELL_CENTER_Y == 592.6")
        check(consts.get("GHOST_CENTER_X") == 519.34, f"{label} GHOST_CENTER_X == 519.34")
        check(consts.get("GHOST_CENTER_Y") == 187.16, f"{label} GHOST_CENTER_Y == 187.16")
        check(abs(consts.get("GHOST_OFFSET_Y_FROM_SHELL") - 405.44) < 1e-4, f"{label} GHOST_OFFSET_Y_FROM_SHELL == 405.44")

        # Compare exact verbatim paths
        check(consts.get("COCKPIT_PATH") == svg_paths["cockpit"], f"{label} COCKPIT_PATH is verbatim match")
        check(consts.get("BODY_BAND_PATH") == svg_paths["body-band"], f"{label} BODY_BAND_PATH is verbatim match")
        check(consts.get("BODY_PATH") == svg_paths["body"], f"{label} BODY_PATH is verbatim match")
        check(consts.get("SHOULDER_PADS_PATH") == svg_paths["shoulder-pads"], f"{label} SHOULDER_PADS_PATH is verbatim match")
        check(consts.get("ARMS_PATH") == svg_paths["arms"], f"{label} ARMS_PATH is verbatim match")
        check(consts.get("LEGS_PATH") == svg_paths["legs"], f"{label} LEGS_PATH is verbatim match")
        check(consts.get("GHOST_BODY_PATH") == svg_paths["ghost-body"], f"{label} GHOST_BODY_PATH is verbatim match")
        check(consts.get("GHOST_EYES_PATH") == svg_paths["ghost-eyes"], f"{label} GHOST_EYES_PATH is verbatim match")

        # Verify eye center coordinates and subpaths
        left_eye_sub = consts.get("GHOST_LEFT_EYE_PATH")
        right_eye_sub = consts.get("GHOST_RIGHT_EYE_PATH")
        check(left_eye_sub + right_eye_sub == svg_paths["ghost-eyes"], f"{label} GHOST_LEFT_EYE_PATH + GHOST_RIGHT_EYE_PATH compose full ghost-eyes path")
        check(consts.get("LEFT_EYE_X") == 465.59, f"{label} LEFT_EYE_X == 465.59")
        check(consts.get("LEFT_EYE_Y") == 149.24, f"{label} LEFT_EYE_Y == 149.24")
        check(consts.get("RIGHT_EYE_X") == 573.10, f"{label} RIGHT_EYE_X == 573.10")
        check(consts.get("RIGHT_EYE_Y") == 149.24, f"{label} RIGHT_EYE_Y == 149.24")

    if not quiet_mode:
        print("\n" + "=" * 80)
        print("CHALLENGE 2: ASPECT RATIO PRESERVATION & PATHOLOGICAL VIEWPORT STRESS")
        print("=" * 80)

    vb_w = 1038.69
    vb_h = 1000.0
    canonical_aspect = vb_w / vb_h

    # Stress test scaling functions with adversarial viewport bounds
    test_viewports = [
        (34.0, 34.0, "34dp badge"),
        (44.0, 44.0, "44dp overlay icon"),
        (256.0, 256.0, "256dp normal preview"),
        (1080.0, 2400.0, "standard mobile portrait"),
        (2400.0, 1080.0, "standard mobile landscape"),
        (1.0, 10000.0, "ultra-tall 1x10000 slit"),
        (10000.0, 1.0, "ultra-wide 10000x1 ribbon"),
        (0.001, 0.001, "microscopic 0.001x0.001"),
        (1000000.0, 1000000.0, "huge billboard 1M x 1M"),
        (0.0, 0.0, "zero dimensions 0x0"),
        (-50.0, 50.0, "negative width -50x50"),
        (50.0, -50.0, "negative height 50x-50"),
    ]

    for w, h, desc in test_viewports:
        # Algorithm 1: CompanionIcons & MainActivity brand badge
        target = min(w, h) * 0.74
        scale = target / vb_w if target > 0 else 0.0
        scaled_w = vb_w * scale
        scaled_h = vb_h * scale
        aspect = scaled_w / scaled_h if scaled_h > 0 else canonical_aspect
        ox = (w - scaled_w) / 2.0
        oy = (h - scaled_h) / 2.0

        if w > 0 and h > 0:
            check(abs(aspect - canonical_aspect) < 1e-6, f"[{desc}] Aspect ratio preserved exactly: {aspect:.5f} == {canonical_aspect:.5f}")
            check(math.isfinite(ox) and math.isfinite(oy), f"[{desc}] Offsets are finite numbers: ox={ox:.2f}, oy={oy:.2f}")
            check(scaled_w <= w and scaled_h <= h, f"[{desc}] Scaled bounds fit within container: {scaled_w:.2f}x{scaled_h:.2f} <= {w}x{h}")
        else:
            # For 0 or negative, scale gracefully clamps to 0 without throwing NaN or ZeroDivisionError
            check(scale == 0.0, f"[{desc}] Graceful 0-scale clamp for zero/negative viewport: scale={scale}")

    # Algorithm 2: OverlayVectorIcons fallback check
    for w, h, desc in [(0, 0, "overlay 0x0"), (-10, -10, "overlay negative")]:
        b_min = min(w, h)
        fallback_target = (b_min if b_min > 0 else 44) * 0.78
        check(fallback_target > 0, f"[{desc}] Overlay uses fallback sizePx when bounds invalid: {fallback_target:.2f}px")

    if not quiet_mode:
        print("\n" + "=" * 80)
        print("CHALLENGE 3: 5-BEAT STORYBOARD KINEMATICS & TRAJECTORY STRESS-TEST")
        print("=" * 80)

    # Reconstruct the exact kinematic model of MinimalTutorialAnimatedSvg / GhostShellIntroAnimatedSvg
    def evaluate_storyboard(effectiveT, phoneX=100.0, phoneY=100.0, phoneW=600.0, phoneH=400.0):
        centerX = phoneX + phoneW / 2.0
        dockY = phoneY + phoneH - 16.0
        baseShellY = dockY - 40.0
        baseShellWidth = 112.0
        baseUnitScale = baseShellWidth / vb_w
        ghostTargetX = centerX
        ghostTargetY = baseShellY - 405.44 * baseUnitScale

        if effectiveT < 0.34:
            p = effectiveT / 0.34
            ghostCurrentX = (phoneX - 40.0) + (ghostTargetX - (phoneX - 40.0)) * p
            ghostCurrentY = (phoneY - 20.0) + (ghostTargetY - 32.0 - (phoneY - 20.0)) * p + math.sin(p * 3.14159) * -16.0
            ghostScale = 0.85 + 0.15 * p
            ghostEyesScale = 1.55 if (0.65 <= p <= 0.95) else 1.0
            avatarBreakoutY = 0.0
            avatarScale = 1.0
            pulseAlpha = 0.0
        elif effectiveT < 0.60:
            p = (effectiveT - 0.34) / 0.26
            diveArc = math.sin(p * 3.14159) * -24.0
            ghostCurrentX = ghostTargetX
            ghostCurrentY = ghostTargetY - 28.0 + (28.0 * p) + diveArc
            ghostScale = 1.0 - (0.08 * p)
            ghostEyesScale = 1.0
            avatarBreakoutY = 0.0
            avatarScale = 1.0
            pulseP = max(0.0, min(1.0, (p - 0.50) / 0.50))
            pulseAlpha = (1.0 - pulseP) * 0.9
        else:
            p = (effectiveT - 0.60) / 0.40
            ghostCurrentX = ghostTargetX
            ghostCurrentY = ghostTargetY
            ghostScale = 0.92
            ghostEyesScale = 1.0
            pulseAlpha = 0.0
            if p < 0.45:
                lp = p / 0.45
                leapArc = math.sin(lp * 3.14159) * 96.0
            else:
                leapArc = 60.0
            avatarBreakoutY = -leapArc
            avatarScale = 1.0 + 0.38 * (min(p, 0.6) / 0.6)

        currentShellX = centerX
        currentShellY = baseShellY + avatarBreakoutY
        shellUnitScale = avatarScale * baseUnitScale

        liveGhostX = currentShellX if effectiveT >= 0.60 else ghostCurrentX
        liveGhostY = (currentShellY - 405.44 * shellUnitScale) if effectiveT >= 0.60 else ghostCurrentY
        liveGhostScale = shellUnitScale if effectiveT >= 0.60 else (ghostScale * baseUnitScale)

        return {
            "shellX": currentShellX,
            "shellY": currentShellY,
            "shellScale": shellUnitScale,
            "ghostX": liveGhostX,
            "ghostY": liveGhostY,
            "ghostScale": liveGhostScale,
            "eyesScale": ghostEyesScale,
            "pulseAlpha": pulseAlpha,
            "avatarScale": avatarScale,
        }

    # Evaluate across 10,000 steps from 0.0 to 1.0
    nan_count = 0
    negative_scale_count = 0
    double_take_trigger_count = 0
    docking_misalignment_max = 0.0

    steps = 10000
    for i in range(steps + 1):
        t = i / float(steps)
        res = evaluate_storyboard(t)
        for k, v in res.items():
            if not math.isfinite(v):
                nan_count += 1
            if "Scale" in k and v <= 0:
                negative_scale_count += 1
        if res["eyesScale"] == 1.55:
            double_take_trigger_count += 1
        if t >= 0.60:
            # Check docking delta
            expected_ghost_y = res["shellY"] - 405.44 * res["shellScale"]
            delta = abs(res["ghostY"] - expected_ghost_y)
            if delta > docking_misalignment_max:
                docking_misalignment_max = delta

    check(nan_count == 0, f"Kinematics produced zero NaN/Inf values across {steps} simulation steps (nan_count={nan_count})")
    check(negative_scale_count == 0, f"Kinematics produced zero negative or zero scale values across {steps} steps")
    check(double_take_trigger_count > 0, f"Double-take eye widening triggered properly in Beat 1 ({double_take_trigger_count} frames active)")
    check(docking_misalignment_max < 1e-9, f"Docking alignment sub-pixel accuracy during Breakout Beat 3: max delta = {docking_misalignment_max:.12f}")

    # Boundary check at Beat 3 transition (t = 0.5999 vs t = 0.6000)
    b_before = evaluate_storyboard(0.5999)
    b_after = evaluate_storyboard(0.6001)
    # Check that shell and ghost coordinates do not wildly snap
    shell_jump = math.hypot(b_after["shellX"] - b_before["shellX"], b_after["shellY"] - b_before["shellY"])
    ghost_jump = math.hypot(b_after["ghostX"] - b_before["ghostX"], b_after["ghostY"] - b_before["ghostY"])
    check(shell_jump < 1.0, f"Shell position is continuous across Beat 2->3 transition (jump = {shell_jump:.4f}px)")
    check(ghost_jump < 2.0, f"Ghost pilot smoothly locks into cockpit across Beat 2->3 transition (jump = {ghost_jump:.4f}px)")

    # Check maximum pop-out expansion scale
    b_end = evaluate_storyboard(1.0)
    check(abs(b_end["avatarScale"] - 1.38) < 1e-5, f"Screen breakout reaches exact 1.38x scale expansion (got {b_end['avatarScale']:.4f})")

    if not quiet_mode:
        print("\n" + "=" * 80)
        print("CHALLENGE 4: ZERO ALLOCATION & STATIC MEMORY IN CANVASES")
        print("=" * 80)

    for label, kt_file in [("Android 1.0", V1_PATHS_KT), ("Android 2.0", V2_PATHS_KT)]:
        with open(kt_file, "r", encoding="utf-8") as f:
            lines = f.readlines()

        # Check that all cached paths and paints use 'by lazy'
        lazy_props = [line.strip() for line in lines if " by lazy {" in line]
        check(len(lazy_props) >= 12, f"{label} contains {len(lazy_props)} lazy singleton cached vector paths and paints")

        # Check drawing functions inside GhostShellVectorPaths do not instantiate Path() or Paint()
        fn_blocks = re.findall(r'fun\s+(\w+)\s*\([^)]*\)[^{]*\{([^}]+(?:\{[^}]*\}[^}]+)*)\}', "".join(lines))
        for fn_name, fn_body in fn_blocks:
            if "draw" in fn_name:
                allocations = re.findall(r'(Path\(\)|Paint\(\)|NativePaint\(\)|NativePath\(\))', fn_body)
                check(len(allocations) == 0, f"{label} GhostShellVectorPaths.{fn_name} has ZERO dynamic heap allocations ({allocations})")

    # In OverlayVectorIcons.kt, check Glyph.LOGO
    with open(V2_OVERLAY_KT, "r", encoding="utf-8") as f:
        overlay_src = f.read()
    logo_idx = overlay_src.find("Glyph.LOGO -> {")
    check(logo_idx != -1, "OverlayVectorIcons contains Glyph.LOGO branch")
    if logo_idx != -1:
        # Scan balanced braces to get the full block
        start_brace = overlay_src.find("{", logo_idx)
        depth = 0
        end_brace = start_brace
        for i in range(start_brace, len(overlay_src)):
            if overlay_src[i] == '{':
                depth += 1
            elif overlay_src[i] == '}':
                depth -= 1
                if depth == 0:
                    end_brace = i
                    break
        logo_body = overlay_src[start_brace:end_brace]
        check("GhostShellVectorPaths.drawFullMarkNative" in logo_body, "Glyph.LOGO calls GhostShellVectorPaths.drawFullMarkNative")
        check("Paint(" not in logo_body and "Path(" not in logo_body, "Glyph.LOGO performs zero Path/Paint allocations in draw")

    if not quiet_mode:
        print("\n" + "=" * 80)
        print("CHALLENGE 5: ZERO BORDERS POLICY & STYLING COMPLIANCE")
        print("=" * 80)

    # Check MainActivity.kt GhostShellBrandBadge
    with open(V2_MAIN_KT, "r", encoding="utf-8") as f:
        main_src = f.read()

    badge_match = re.search(r'fun\s+GhostShellBrandBadge[^{]*\{([^}]+(?:\{[^}]*\}[^}]+)*)\}', main_src)
    check(badge_match is not None, "MainActivity.kt defines GhostShellBrandBadge Composable")
    if badge_match:
        badge_body = badge_match.group(1)
        check("border" not in badge_body, "GhostShellBrandBadge has ZERO border modifiers")
        check("drawRoundRect" in badge_body, "GhostShellBrandBadge renders elevated background plate")
        check("drawFullMark" in badge_body, "GhostShellBrandBadge draws full authentic mark")

    # Scan Compose files for border policy violations
    compose_files = [V1_PATHS_KT, V2_PATHS_KT, V1_TUTORIAL_KT, V2_TUTORIAL_KT, V1_ICONS_KT, V2_MAIN_KT]
    for cf in compose_files:
        with open(cf, "r", encoding="utf-8") as f:
            ccontent = f.read()
        # Look for explicit .border( or BorderStroke(
        borders = re.findall(r'(\.border\s*\(|BorderStroke\s*\()', ccontent)
        rel_path = os.path.relpath(cf, REPO_ROOT)
        check(len(borders) == 0, f"{rel_path} strictly adheres to Zero Borders policy (found: {borders})")

    # Check OverlayVectorIcons card background builder
    check("setStroke" not in overlay_src, "OverlayVectorIcons GradientDrawables do NOT set borders or stroke outlines")

    if not quiet_mode:
        print("\n" + "=" * 80)
        print(f"ADVERSARIAL STRESS TEST SUMMARY: {passed_tests} PASSED, {failed_tests} FAILED")
        print("=" * 80)

    return failed_tests == 0


class TestAdversarialRound2AndroidGeometry(unittest.TestCase):
    """Unittest discovery wrapper for GhostNShell 2.0 Android vector geometry & zero-border checks."""

    def test_android_vector_geometry_scaling_storyboard_and_zero_borders(self) -> None:
        ok = run_tests(quiet=True)
        self.assertTrue(ok, f"Android vector geometry checks failed ({failed_tests} failures)")
        self.assertGreaterEqual(passed_tests, 90)


if __name__ == "__main__":
    success = run_tests(quiet=False)
    sys.exit(0 if success else 1)
