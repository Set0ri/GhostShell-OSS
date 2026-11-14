#!/usr/bin/env python3
"""
Tier A Shell Manifest Generator (write_tier_a_manifests.py)
Generates shell.toml manifests for the 16 physical Tier A character folders.
"""

import subprocess
import sys
from pathlib import Path

TIER_A_METADATA = {
    "antigravity": ("Antigravity", "Zero-G Specialist", "Tier A Core CC-BY-4.0", ("#0f172a", "#0284c7", "#f8fafc"), "Float", "Gravity is just a suggestion when your spring physics are tuned right.", "Low-gravity mascot engineered to float gently across viewport boundaries.", "GIF"),
    "aria": ("Aria", "Muse", "Tier A Core CC-BY-4.0", ("#0f172a", "#6366f1", "#f8fafc"), "Harmonics", "Every transition curve updates live — feel the music!", "Melodic digital muse attuned to harmonic rhythm and graceful motion.", "GIF"),
    "cyber_ta": ("Cyber TA", "Mentor", "Tier A Core CC-BY-4.0", ("#0f172a", "#38bdf8", "#f8fafc"), "Code Review", "Synchronization nominal at 24 frames per second. Viewport clamped.", "Fluid 24fps high-cadence teaching companion with 48 animated states and precision anchor.", "STRIP_1XN"),
    "cyra": ("Cyra", "Techno Sage", "Tier A Core CC-BY-4.0", ("#0f172a", "#06b6d4", "#f8fafc"), "Hologram", "Zero-border paper surfaces calibrated to perfection.", "Master of holographic projection and state-machine transitions.", "GIF"),
    "ghostshell": ("GhostShell", "Mech Pilot", "Tier A Core CC-BY-4.0", ("#0f172a", "#14b8a6", "#f8fafc"), "Deploy Mech", "Mech systems purring at zero jitter! Holding position steadily.", "Tactical cyber-pilot operating an advanced armored exoskeleton with zero jitter.", "CEL_24FPS"),
    "ghostshell_ghost": ("Ghost (Spirit)", "Spirit", "Tier A Core CC-BY-4.0", ("#0f172a", "#94a3b8", "#f8fafc"), "Phase Shift", "Boo! Floating weightlessly outside the mech suit.", "Ethereal consciousness floating weightlessly outside the mech shell.", "CEL_24FPS"),
    "ignis": ("Ignis", "Solar Spirit", "Tier A Core CC-BY-4.0", ("#0f172a", "#ef4444", "#f8fafc"), "Solar Flare", "Solar core burning bright! Try tossing me toward the ceiling!", "Radiant spark of solar energy with explosive jump dynamics and high cadence.", "GIF"),
    "kaori": ("Kaori", "Ember Mystic", "Tier A Core CC-BY-4.0", ("#0f172a", "#f59e0b", "#f8fafc"), "Ember Burst", "Still waters hide living embers — let us test corner clamping!", "Keeper of dormant flame spirits, calm and focused with instant spring recoil.", "GIF"),
    "knight": ("Knight", "Guardian Paladin", "Tier A Core CC-BY-4.0", ("#0f172a", "#64748b", "#f8fafc"), "Shield Guard", "My shield protects your unread notification queue with zero jitter.", "Steadfast armored guardian standing firm watch over desktop tasks and notifications.", "GIF"),
    "mentor_ta": ("Mentor TA", "Mentor", "Tier A Core CC-BY-4.0", ("#0f172a", "#d97706", "#f8fafc"), "Teaching Walk", "Step by step! Let us walk through the architecture cleanly.", "Dedicated teaching assistant providing helpful code reviews and encouragement.", "GIF"),
    "orbi_navy": ("Orbi Navy", "Tactical Drone", "Tier A Core CC-BY-4.0", ("#0f172a", "#3b82f6", "#f8fafc"), "Telemetry Ping", "Telemetry channel open. Monitoring 120Hz triple-buffer datapath.", "Precision telemetry satellite providing desktop performance diagnostics.", "GIF"),
    "orbi_pink": ("Orbi Pink", "Curious Sprite", "Tier A Core CC-BY-4.0", ("#0f172a", "#ec4899", "#f8fafc"), "Satellite Spin", "Pip-pop! Ready for orbit around your active workspace.", "Compact planetary companion that orbits user windows and responds to glance hover.", "GIF"),
    "pip": ("Pip", "Scout Automaton", "Tier A Core CC-BY-4.0", ("#0f172a", "#10b981", "#f8fafc"), "Perimeter Scan", "Scanning perimeter for treats and interactions.", "Micro-sized explorer automaton built for lightweight desktop monitoring.", "GIF"),
    "starlight_witch": ("Starlight Witch", "Technomancer", "Tier A Core CC-BY-4.0", ("#0f172a", "#fb923c", "#f8fafc"), "Star Hex", "Zero-gravity hexes locked at 24fps! Watch me flip in the corner.", "High-cadence 24fps sorceress casting translucent UI spells and floating bubbles.", "STRIP_1XN"),
    "vesper": ("Vesper", "Astral Sorceress", "Tier A Core CC-BY-4.0", ("#0f172a", "#a855f7", "#f8fafc"), "Astral Weave", "Constellations calibrated! Zero borders, liquid glass, butter-smooth.", "Twilight navigator weaving celestial orbits into butter-smooth transitions.", "GIF"),
    "viper": ("Viper", "Shadow Operative", "Tier A Core CC-BY-4.0", ("#0f172a", "#84cc16", "#f8fafc"), "Shadow Strike", "Moving between shadows with 0px horizontal drift.", "Silent and swift companion moving with sub-pixel precision across display bounds.", "GIF"),
}

def main():
    repo_root = Path(__file__).resolve().parent.parent
    chars_dir = repo_root / "assets" / "characters"
    for slug, (name, arch, cat, (bg, accent, text), special, quote, bio, fmt) in TIER_A_METADATA.items():
        cdir = chars_dir / slug
        if not cdir.is_dir():
            print(f"Skipping {slug}: directory not found")
            continue
        content = f"""# GhostShell 2.0 Shell Manifest
schema_version = 1
pack = "builtin"
id = "{slug}"
name = "{name}"
author = "Set0ri"
license = "CC-BY-4.0"
date = "2026-01-01"
download_count = 1000
default_archetype = "{arch}"
category = "{cat}"
special_action_name = "{special}"
quote = "{quote}"
bio = "{bio}"
personality_prompt = "You are {name}, a companion in GhostShell."

[theme]
name = "{name} Theme"
bg_color = "{bg}"
accent_color = "{accent}"
text_color = "{text}"

[actions.idle]
action_id = "idle"
name = "Idle"
format_type = "{fmt}"
frame_count = 16
duration_ms = 1000
ground_anchor_y = 236

[actions.walk]
action_id = "walk"
name = "Walk"
format_type = "{fmt}"
frame_count = 8
duration_ms = 800
ground_anchor_y = 236
"""
        (cdir / "shell.toml").write_text(content, encoding="utf-8")
        print(f"Wrote shell.toml for {slug}")

    # Regenerate assets/PROVENANCE.json to keep SHA-256 and byte sizes synchronized
    prov_script = repo_root / "tools" / "generate_provenance.py"
    if prov_script.is_file():
        subprocess.run([sys.executable, str(prov_script)], check=True)
        print("Updated assets/PROVENANCE.json")

if __name__ == "__main__":
    main()
