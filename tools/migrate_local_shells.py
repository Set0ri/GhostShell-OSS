#!/usr/bin/env python3
"""
GhostShell Local Shell Migration CLI (migrate_local_shells.py)
Author: GhostShell Contributors
License: MIT

Ports companion shells from an external local directory into the gitignored
`packs/local_imported/<clean_slug>/` runtime directory.

Strictly zero hardcoded host paths or private workspace names (configured via
the --source CLI flag or GHOSTSHELL_LOCAL_SHELLS_SOURCE environment variable).
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path
from typing import Dict, List, Optional, Tuple

TIER_A_SLUGS = {
    "ghostshell", "ghostshell_ghost", "aria", "kaori", "vesper", "ignis",
    "orbi_pink", "orbi_navy", "pip", "cyra", "viper", "knight",
    "hot_ta", "mentor_ta", "antigravity", "antigravity_ta_24fps", "cyber_ta",
    "antigravity_witch_24fps", "starlight_witch", "cosmic_singularity", "custom_holo_core",
}

MAX_FILE_BYTES = 10 * 1024 * 1024  # 10 MB ceiling per file
BLOCKED_EXTS = {".exe", ".dll", ".so", ".dylib", ".node", ".apk", ".wal", ".lnk"}

# Migration mapping table: source_slug -> (clean_slug, display_name, archetype, category, theme_colors, special_action, quote, bio)
MIGRATION_MAP: Dict[str, Tuple[str, str, str, str, Tuple[str, str, str], str, str, str]] = {
    "brook": ("soul_bard", "Soul Bard", "CHIBI_CELEBRATOR", "Chibi & Legends", ("#F1F5F9", "#E2E8F0", "#1E293B"), "Soul Symphony", "Playing spectral symphonies for your desktop!", "A spectral gentleman musician who enlivens your workspace with heart-warming melodies."),
    "caitlyn": ("hex_sheriff", "Hex Sheriff", "METHODICAL_NAVIGATOR", "Tech & City", ("#E0F2FE", "#BAE6FD", "#0369A1"), "Arcane Rifle", "Every case has a thread. I will find it.", "Sheriff and master investigator equipped with precision chronotech optics."),
    "cc_24fps": ("emerald_empress", "Emerald Empress", "ALOOF_CONFIDENT", "Anime Legends", ("#ECFDF5", "#A7F3D0", "#065F46"), "Sovereign Decree", "An immortal presence guiding your screen.", "Immortal green-haired sovereign observing your desktop with calm, knowing poise."),
    "chopper": ("candy_reindeer", "Candy Reindeer", "TIMID_CURIOUS", "Chibi & Mascots", ("#FCE7F3", "#FBCFE8", "#831843"), "Fluffy Guard", "Flustered medic cheering for your workflow!", "Cotton-candy loving chibi medic who provides heartwarming medical cheer."),
    "draco": ("serpent_heiress", "Serpent Heiress", "ALOOF_CONFIDENT", "Magic & Academy", ("#ECFDF5", "#D1FAE5", "#065F46"), "Emerald Conjuration", "Keep your workspace worthy of perfection.", "Aristocratic sorceress with emerald hair ribbons and razor-witted pride."),
    "draco_24fps": ("serpent_duelist", "Serpent Duelist", "ALOOF_CONFIDENT", "Magic & Academy", ("#ECFDF5", "#A7F3D0", "#065F46"), "Aegis Ward", "Fluid elegance in every emerald flourish.", "Fluid 24fps sorceress casting shimmering wards and enjoying cozy tea time."),
    "ekko": ("chronobreak_scout", "Chronobreak Scout", "DYNAMIC_RUSHER", "Tech & City", ("#ECFDF5", "#D1FAE5", "#065F46"), "Time Rewind", "It's not about how much time you have—it's how you use it!", "Inventive street scout manipulating time and zipping on a hoverboard."),
    "franky": ("cola_cyborg", "Cola Cyborg", "HYPERACTIVE", "Tech & Brawlers", ("#E0F2FE", "#BAE6FD", "#075985"), "Pressurized Blast", "Turbocharged! Everything is running at maximum power!", "Cola-fueled cyborg shipwright with unstoppable bombastic enthusiasm."),
    "gojo": ("limitless_sorcerer", "Limitless Sorcerer", "ALOOF_CONFIDENT", "Anime Legends", ("#EDE9FE", "#DDD6FE", "#4C1D95"), "Void Singularity", "Don't worry, precision comes effortlessly!", "Limitless sorcerer operating with effortless confidence and supreme clarity."),
    "harry": ("scarlet_duelist", "Scarlet Duelist", "DYNAMIC_RUSHER", "Magic & Academy", ("#FEF2F2", "#FEE2E2", "#991B1B"), "Solar Disarm", "Adventure telemetry online and ready!", "Brave young wizard with untidy hair, round spectacles, and courageous loyalty."),
    "hatsune_miku_24fps": ("vocal_cyber_idol", "Vocal Cyber Idol", "CHIBI_CELEBRATOR", "Chibi & Idol", ("#E0F2FE", "#BAE6FD", "#0891B2"), "Holo Rhythm", "Singing your code into harmony!", "Iconic teal twintail synthesizer idol dancing to subpixel 24fps rhythms."),
    "hinata": ("lavender_fist", "Lavender Fist", "TIMID_CURIOUS", "Anime Legends", ("#EDE9FE", "#DDD6FE", "#4C1D95"), "Astral Palm", "I-I will do my very best to support you!", "Gentle martial artist with astral palm strikes and quiet, unwavering dedication."),
    "jennie": ("ruby_idol", "Ruby Idol", "CHIBI_CELEBRATOR", "Chibi & Idol", ("#FCE7F3", "#FBCFE8", "#831843"), "Heart Pose", "Shining bright under the studio lights!", "Chic runway idol with charismatic stage presence and effortless poise."),
    "jinbe": ("ocean_paladin", "Ocean Paladin", "STOIC_WANDERER", "Legends & Knights", ("#E0F2FE", "#BAE6FD", "#075985"), "Ocean Current", "Keep your heart steady like the ocean tides.", "Honorable knight of the deep sea with unshakable wisdom and martial mastery."),
    "jinx": ("loose_cannon", "Loose Cannon", "HYPERACTIVE", "Tech & City", ("#FCE7F3", "#FBCFE8", "#9D174D"), "Mega Rocket", "Let's light up this whole screen with fireworks!", "Manic tinkerer and loose cannon with floor-length braids and wild gadgetry."),
    "kallen_24fps": ("crimson_ace", "Crimson Ace", "DYNAMIC_RUSHER", "Anime Legends", ("#FEF2F2", "#FECACA", "#991B1B"), "Radiant Surge", "High-mobility tactical maneuvering online!", "Fierce crimson pilot who charges across the desktop with blazing speed."),
    "korra": ("elemental_champion", "Elemental Champion", "HYPERACTIVE", "Anime Legends", ("#E0F2FE", "#BAE6FD", "#0369A1"), "Elemental Surge", "All four elements balanced and ready!", "Master of all four elements with energetic athletic stunts and spirited courage."),
    "kuro_okami_12fps": ("shadow_wolf", "Shadow Wolf", "STOIC_WANDERER", "Mascots & Cyber", ("#0F172A", "#334155", "#F8FAFC"), "Shadow Prowl", "Silent guardian of the midnight screen.", "Mystic nocturnal wolf spirit padding stealthily across dark-mode surfaces."),
    "law": ("spatial_surgeon", "Spatial Surgeon", "ALOOF_CONFIDENT", "Tech & Tactical", ("#E0F2FE", "#BAE6FD", "#0369A1"), "Spatial Swap", "Zone active. Relocating your distractions cleanly.", "Cool, calculating tactical surgeon with dry wit and spatial boundary control."),
    "lisa": ("spotlight_dancer", "Spotlight Dancer", "CHIBI_CELEBRATOR", "Chibi & Idol", ("#FFE4E6", "#FECDD3", "#881337"), "Spotlight Kick", "Hit the spotlight! Energy at maximum!", "Magnetic main dancer bursting with sunshine energy and runway swagger."),
    "lucy_24fps": ("prism_netrunner", "Prism Netrunner", "ALOOF_CONFIDENT", "Cyber & SciFi", ("#F5F3FF", "#DDD6FE", "#5B21B6"), "Neural Fiber Hack", "Looking past the neon skyline to the moon.", "Netrunner specialist with pastel prism hair diving through desktop data streams."),
    "lucy_lounge_12fps": ("lunar_lounger", "Lunar Lounger", "STOIC_WANDERER", "Cyber & SciFi", ("#1E1B4B", "#312E81", "#E0E7FF"), "Moon Gazing", "Peaceful rooftop breeze under moonlight.", "Contemplative cyber companion lounging comfortably on your active window edges."),
    "luffy": ("rubber_pirate", "Rubber Pirate", "HYPERACTIVE", "Adventures", ("#FEF3C7", "#FDE68A", "#78350F"), "Feast Boost", "Adventure time! Full stamina ahead!", "Joyful rubber pirate captain who stretches, climbs, and laughs across your screen."),
    "luffy_24fps": ("elastic_captain", "Elastic Captain", "HYPERACTIVE", "Adventures", ("#FEF2F2", "#EF4444", "#991B1B"), "Elastic Sling", "Watch these buttery 24fps elastic slingshots!", "Fluid 24fps captain with expressive bounce physics and heroic spirit."),
    "luffy_gear5_24fps": ("sun_liberator", "Sun Liberator", "COSMIC_FLOAT", "Cosmic & Mythic", ("#F5F3FF", "#C084FC", "#5B21B6"), "Sunfire Rhythm", "Ahahahaha! Dancing freely with cartoon physics!", "Radiant sun spirit wreathed in white clouds, laughing freely with cartoon physics."),
    "luffy_gears": ("steam_brawler", "Steam Brawler", "DYNAMIC_RUSHER", "Adventures", ("#FEF2F2", "#F87171", "#991B1B"), "Jet Strike", "Pumping steam and accelerating past limits!", "Steam-pumping pugilist delivering high-speed martial strikes."),
    "luffy_gears_24fps": ("steam_bruiser", "Steam Bruiser", "DYNAMIC_RUSHER", "Adventures", ("#FEF2F2", "#EF4444", "#991B1B"), "Spring-Armored Bounce", "Expanding power with armored bounce dynamics!", "Heavyweight 24fps brawler shifting into colossal forms with spring recoil."),
    "mel": ("gilded_stateswoman", "Gilded Stateswoman", "METHODICAL_NAVIGATOR", "Tech & City", ("#FEF3C7", "#FDE68A", "#78350F"), "Golden Aegis", "We are the architects of our own destiny.", "Diplomatic councilor adorned with golden filigree and visionary wisdom."),
    "menhera": ("cozy_hoodie_chibi", "Cozy Hoodie Chibi", "CHIBI_CELEBRATOR", "Chibi & Idol", ("#FCE7F3", "#FBCFE8", "#831843"), "Heart Hug", "Ehehe~ let's have lots of cozy fun today!", "Hyper-expressive companion in an oversized pastel hoodie giving warm hugs."),
    "nami": ("weather_navigator", "Weather Navigator", "METHODICAL_NAVIGATOR", "Adventures", ("#FFEDD5", "#FED7AA", "#7C2D12"), "Storm Staff Tempo", "Clear skies ahead! Keep those charts balanced!", "Genius navigator manipulating desktop weather fronts with razor-sharp charts."),
    "nezuko": ("bamboo_guardian", "Bamboo Guardian", "CHIBI_CELEBRATOR", "Anime Legends", ("#FCE7F3", "#FBCFE8", "#9D174D"), "Rose Flames", "Guarding your focus with gentle lantern warmth!", "Sweet and protective hearth guardian sprint-fluttering across your workspace."),
    "raven_24fps": ("shadow_mystic", "Shadow Mystic", "ALOOF_CONFIDENT", "Anime Legends", ("#1E1B4B", "#3730A3", "#C7D2FE"), "Shadow Levitation", "Twilight Invocation.", "Dark telekinetic empath levitating silently above your windows."),
    "rei_ayanami_24fps": ("plugsuit_pilot_zero", "Plugsuit Pilot Zero", "STOIC_WANDERER", "Mecha & Pilots", ("#F0F9FF", "#7DD3FC", "#075985"), "Unit Zero Sync", "If I am ordered to protect your focus... I will.", "Quiet, contemplative pilot casting hexagonal prism wards."),
    "robin": ("flora_archaeologist", "Flora Archaeologist", "METHODICAL_NAVIGATOR", "Adventures", ("#EDE9FE", "#DDD6FE", "#4C1D95"), "Petal Storm", "History whispers its secrets to those who listen.", "Scholarly archaeologist sprouting blossoming floral hands to catch loose windows."),
    "roxie": ("skate_cadet", "Skate Cadet", "CHIBI_CELEBRATOR", "Mascots & Cyber", ("#ECFDF5", "#6EE7B7", "#065F46"), "Roller Dash", "Rolling through! Keep your balance!", "Energetic roller patrol cadet skating seamlessly around desktop obstacles."),
    "roxie_live": ("live_skater", "Live Skater", "CHIBI_CELEBRATOR", "Mascots & Cyber", ("#ECFDF5", "#6EE7B7", "#065F46"), "Live Routine", "Live and responsive on your screen!", "Interactive responsive skater reacting to clicks with agile spins."),
    "roxie_portrait": ("portrait_skater", "Portrait Skater", "CHIBI_CELEBRATOR", "Mascots & Cyber", ("#ECFDF5", "#6EE7B7", "#065F46"), "Portrait Glance", "Display-ready with crisp companion poise.", "Vertical portrait edition optimized for side-docked cards and mobile screens."),
    "roz": ("forest_automaton", "Forest Automaton", "TIMID_CURIOUS", "Mascots & Cyber", ("#DCFCE7", "#BBF7D0", "#14532D"), "Nature Turntable", "Ambient frequencies tuned to this desktop habitat.", "Gentle brass-and-moss robot communicating with soft nature chimes."),
    "sanji": ("flame_chef", "Flame Chef", "DYNAMIC_RUSHER", "Adventures", ("#FEF3C7", "#FDE68A", "#78350F"), "Ember Kick", "First-rate culinary art for a productive day!", "Chivalrous gourmet chef performing blazing acrobatic kicks across the taskbar."),
    "sora": ("key_wanderer", "Key Wanderer", "COSMIC_FLOAT", "Cosmic & Mythic", ("#E0F2FE", "#BAE6FD", "#075985"), "Starlight Key Spark", "My friends are my strength!", "Buoyant starlight key wielder leaping across window horizons with starlight sparks."),
    "usopp": ("slingshot_inventor", "Slingshot Inventor", "TIMID_CURIOUS", "Adventures", ("#FEF3C7", "#FDE68A", "#78350F"), "Trick Slingshot", "Captain of 8,000 helpful background routines!", "Dramatic gadget inventor launching clever botanical capsule solutions."),
    "vi": ("impact_brawler", "Impact Brawler", "DYNAMIC_RUSHER", "Tech & City", ("#FEE2E2", "#FECACA", "#991B1B"), "Pneumatic Shockwave", "Punch first. Ask questions while punching!", "Fearless enforcer with pneumatic heavy gauntlets breaking through blockers."),
    "yor_forger_24fps": ("thorn_assassin", "Thorn Assassin", "ALOOF_CONFIDENT", "Anime Legends", ("#1C1917", "#E11D48", "#F8FAFC"), "Thorn Stiletto", "Pardon me—ensuring pristine security for your screen.", "Graceful rose assassin balancing razor-sharp poise with endearing gentleness."),
    "yorha_2b_24fps": ("automata_blade", "Automata Blade", "STOIC_WANDERER", "Mecha & Pilots", ("#18181B", "#71717A", "#FAFAFA"), "Pod Salvo", "Everything that lives is designed to end. We persist.", "Sleek combat android executing high-speed blade flurries with drone support."),
    "yoruichi_24fps": ("flash_goddess", "Flash Goddess", "DYNAMIC_RUSHER", "Anime Legends", ("#3B0764", "#C084FC", "#FAF5FF"), "Thunder Flash", "Too slow! Try to keep up with this speed!", "Legendary thunder martial artist darting faster than subpixel eye tracking."),
    "zero_lelouch_24fps": ("masked_tactician", "Masked Tactician", "ALOOF_CONFIDENT", "Anime Legends", ("#18181B", "#9333EA", "#F5F3FF"), "Absolute Command", "Checkmate. The workspace moves according to plan.", "Masked strategic mastermind orchestrating multi-window chess moves."),
    "zero_two": ("carmine_sweetheart", "Carmine Sweetheart", "ALOOF_CONFIDENT", "Anime Legends", ("#FFE4E6", "#FECDD3", "#881337"), "Honey Kiss", "Partner! Let's make today sweet!", "Teasing crimson-horned sweetheart enjoying sweet honey toast."),
    "zero_two_plugsuit_12fps": ("carmine_pilot", "Carmine Pilot", "ALOOF_CONFIDENT", "Mecha & Pilots", ("#FFE4E6", "#FB7185", "#881337"), "Crimson Sync", "Synchronized in the cockpit—ready to launch!", "Pilot companion in combat suit synchronizing flight controls with high passion."),
    "sailor_moon_12fps": ("moon_guardian", "Moon Guardian", "COSMIC_FLOAT", "Anime Legends", ("#FEF3C7", "#FDE68A", "#92400E"), "Lunar Crescent", "By moonlight, every desktop bug stays cleanly resolved.", "Silver crystal guardian floating at 12fps with celestial ribbon twirls and crescent leaps."),
    "zerotwo": ("horned_darling", "Horned Darling", "ALOOF_CONFIDENT", "Anime Legends", ("#FFE4E6", "#FECDD3", "#881337"), "Honey Toast", "Found you, partner!", "Classic horn-tapping companion full of playful devotion and acrobatic leaps."),
    "zoro": ("triple_blade_wanderer", "Triple Blade Wanderer", "STOIC_WANDERER", "Adventures", ("#DCFCE7", "#BBF7D0", "#14532D"), "Three-Blade Slash", "Where is the taskbar? Don't tell me I'm lost again...", "Disciplined master swordsman wielding three blades and an awful sense of direction."),
}

# Fallback aliases if a variant doesn't have its own directory
SOURCE_FALLBACKS: Dict[str, str] = {
    "luffy_gears": "luffy_gears_24fps",
    "zero_two": "zerotwo",
}

def generate_shell_toml(clean_slug: str, info: Tuple) -> str:
    _, name, archetype, category, (bg, accent, text), special, quote, bio = info
    return f"""# GhostShell 2.0 Shell Manifest
id = "{clean_slug}"
name = "{name}"
date = "2026-01-01"
download_count = 1000
default_archetype = "{archetype}"
category = "{category}"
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
format_type = "GIF"
frame_count = 16
duration_ms = 1200
ground_anchor_y = 236

[actions.walk]
action_id = "walk"
name = "Walk"
format_type = "GIF"
frame_count = 8
duration_ms = 800
ground_anchor_y = 236
"""

def generate_manifest_json(clean_slug: str, info: Tuple) -> str:
    _, name, archetype, category, (bg, accent, text), special, quote, bio = info
    payload = {
        "schema_version": 1,
        "pack": "local_imported",
        "slug": clean_slug,
        "name": name,
        "author": "Local Migration",
        "license": "Custom / Local BYO",
        "date": "2026-01-01",
        "category": category,
        "default_archetype": archetype,
        "special_action_name": special,
        "quote": quote,
        "bio": bio,
        "theme": {
            "name": f"{name} Theme",
            "bg_color": bg,
            "accent_color": accent,
            "text_color": text,
        },
        "role_tags": ["imported", "local", archetype.lower()],
    }
    return json.dumps(payload, indent=2) + "\n"

def resolve_character_dirs(source_root: Path) -> List[Path]:
    """Finds directories containing character assets under the provided source root."""
    candidates = []
    # Check direct children
    if any((source_root / d).is_dir() for d in MIGRATION_MAP.keys()):
        candidates.append(source_root)

    # Check common subdirectories
    for sub in [
        Path("app") / "src" / "main" / "assets" / "characters",
        Path("desktop_electron") / "assets" / "characters",
        Path("assets") / "characters",
    ]:
        p = source_root / sub
        if p.is_dir():
            candidates.append(p)

    return candidates

def _resolve_source_dir(src_slug: str, search_dirs: list[Path]) -> Optional[Path]:
    for sdir in search_dirs:
        cand = sdir / src_slug
        if cand.is_dir():
            return cand
    if src_slug in SOURCE_FALLBACKS:
        fb_slug = SOURCE_FALLBACKS[src_slug]
        for sdir in search_dirs:
            cand = sdir / fb_slug
            if cand.is_dir():
                return cand
    return None


def _build_compact_animated_preview(src_dir: Path, preview_out_dir: Path) -> None:
    from PIL import Image, ImageSequence
    preview_out_dir.mkdir(parents=True, exist_ok=True)
    frames = []
    durations = []
    idle_gif = src_dir / "idle.gif"
    if not idle_gif.is_file():
        idle_gif = src_dir / "idle_transparent_256.gif"
    idle_strip = src_dir / "sheets" / "idle_strip.png"
    if not idle_strip.is_file():
        idle_strip = src_dir / "idle_strip.png"
    static_src = src_dir / "preview.png"
    if not static_src.is_file():
        static_src = src_dir / "idle.png"

    if idle_gif.is_file():
        with Image.open(idle_gif) as im:
            all_frames = [fr.convert("RGBA") for fr in ImageSequence.Iterator(im)]
            if all_frames:
                step = max(1, len(all_frames) // 5)
                picked = all_frames[::step][:5]
                for fr in picked:
                    frames.append(fr.resize((64, 64), Image.Resampling.LANCZOS))
                    durations.append(150)
    elif idle_strip.is_file():
        with Image.open(idle_strip) as st:
            st_rgba = st.convert("RGBA")
            fw = max(1, st_rgba.height)
            n_frames = max(1, st_rgba.width // fw)
            step = max(1, n_frames // 5)
            for idx in range(0, n_frames, step):
                if len(frames) >= 5:
                    break
                crop = st_rgba.crop((idx * fw, 0, min(st_rgba.width, (idx + 1) * fw), st_rgba.height))
                frames.append(crop.resize((64, 64), Image.Resampling.LANCZOS))
                durations.append(150)
    elif static_src.is_file():
        with Image.open(static_src) as im:
            frames.append(im.convert("RGBA").resize((64, 64), Image.Resampling.LANCZOS))
            durations.append(200)

    if not frames:
        fallback = Image.new("RGBA", (64, 64), (100, 116, 139, 0))
        frames = [fallback]
        durations = [200]

    # Preserve binary alpha channel cleanly on quantized 48-color GIF frames
    pal_frames = []
    for fr in frames:
        alpha = fr.getchannel("A")
        p_im = fr.convert("RGB").quantize(colors=46, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        pal = p_im.getpalette()[:46 * 3]
        pal += [0] * (48 * 3 - len(pal))
        p_im.putpalette(pal)
        mask = Image.eval(alpha, lambda a: 255 if a < 96 else 0)
        p_im.paste(47, mask)
        pal_frames.append(p_im)

    pal_frames[0].save(
        preview_out_dir / "idle.gif",
        save_all=True,
        append_images=pal_frames[1:],
        duration=durations,
        loop=0,
        disposal=2,
        transparency=47,
        optimize=True,
    )
    first_png = frames[0].quantize(colors=48, method=Image.Quantize.FASTOCTREE)
    first_png.save(preview_out_dir / "preview.png", optimize=True)


def build_pack_repo_and_previews(
    search_dirs: list[Path],
    pack_repo_dir: Optional[Path],
    previews_dir: Optional[Path],
    dry_run: bool = False,
) -> None:
    import hashlib
    import zipfile

    registry_entries = []
    for src_slug, mapping_info in sorted(MIGRATION_MAP.items(), key=lambda kv: kv[1][0]):
        clean_slug, name, archetype, category, (bg, accent, text), special, quote, bio = mapping_info
        src_dir = _resolve_source_dir(src_slug, search_dirs)
        if not src_dir:
            print(f"[-] Missing source for '{src_slug}' -> '{clean_slug}', skipping.")
            continue

        sha256_hex = ""
        size_bytes = 0
        if pack_repo_dir and not dry_run:
            pack_dir = pack_repo_dir / "packs" / clean_slug
            zips_dir = pack_repo_dir / "zips"
            zips_dir.mkdir(parents=True, exist_ok=True)
            pack_dir.mkdir(parents=True, exist_ok=True)
            (pack_dir / "shell.toml").write_text(generate_shell_toml(clean_slug, mapping_info), encoding="utf-8")
            (pack_dir / "manifest.json").write_text(generate_manifest_json(clean_slug, mapping_info), encoding="utf-8")

            zip_path = zips_dir / f"{clean_slug}.zip"
            with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
                zf.writestr("shell.toml", (pack_dir / "shell.toml").read_text(encoding="utf-8"))
                zf.writestr("manifest.json", (pack_dir / "manifest.json").read_text(encoding="utf-8"))
                for root, dirs, files in os.walk(src_dir):
                    # Strip heavy loose frame folders inside modular pack zips
                    dirs[:] = [d for d in dirs if d.lower() != "actions"]
                    rel_dir = Path(root).relative_to(src_dir)
                    dest_subdir = pack_dir / rel_dir
                    dest_subdir.mkdir(parents=True, exist_ok=True)
                    for fname in sorted(files):
                        fpath = Path(root) / fname
                        ext = fpath.suffix.lower()
                        if ext in BLOCKED_EXTS or ext not in {".png", ".gif", ".webp", ".json", ".toml"}:
                            continue
                        if "_strip_part" in fname.lower() or "validation" in fname.lower() or "checkpoint" in fname.lower() or fname.startswith("."):
                            continue
                        if fpath.stat().st_size > MAX_FILE_BYTES:
                            continue
                        dst_file = dest_subdir / fname
                        shutil.copy2(fpath, dst_file)
                        arc_name = (rel_dir / fname).as_posix() if str(rel_dir) != "." else fname
                        zf.write(dst_file, arcname=arc_name)

            h = hashlib.sha256()
            with open(zip_path, "rb") as f:
                for chunk in iter(lambda: f.read(65536), b""):
                    h.update(chunk)
            sha256_hex = h.hexdigest()
            size_bytes = zip_path.stat().st_size

        if previews_dir and not dry_run:
            _build_compact_animated_preview(src_dir, previews_dir / clean_slug)

        fps = 12 if "12fps" in src_slug else 24
        registry_entries.append({
            "slug": clean_slug,
            "id": f"{clean_slug}_shimeji",
            "name": name,
            "shortName": name.split("(")[0].strip().split()[0],
            "archetype": archetype,
            "category": category,
            "palette": {"bg": bg, "accent": accent, "text": text},
            "specialActionName": special,
            "quote": quote,
            "bio": bio,
            "fps": fps,
            "zipFile": f"zips/{clean_slug}.zip",
            "sha256": sha256_hex,
            "sizeBytes": size_bytes,
            "downloadUrl": f"https://raw.githubusercontent.com/Set0ri/GhostShell-shell-packs/main/zips/{clean_slug}.zip",
        })

    registry_doc = {
        "version": 1,
        "count": len(registry_entries),
        "repository": "https://github.com/Set0ri/GhostShell-shell-packs",
        "shells": registry_entries,
    }
    if pack_repo_dir and not dry_run:
        (pack_repo_dir / "registry.json").write_text(json.dumps(registry_doc, indent=2) + "\n", encoding="utf-8")
        (pack_repo_dir / "README.md").write_text(
            "# GhostShell Modular Shell Packs\n\n"
            "Official downloadable companion expansion packs for GhostShell OSS.\n"
            f"Contains {len(registry_entries)} modular character packs (`packs/<slug>/` and `zips/<slug>.zip`).\n",
            encoding="utf-8",
        )
        (pack_repo_dir / "LICENSE").write_text("Creative Commons Attribution 4.0 International (CC-BY-4.0)\n", encoding="utf-8")
        print(f"[+] Built modular packs repo at {pack_repo_dir} ({len(registry_entries)} packs)")
    if previews_dir and not dry_run:
        previews_dir.mkdir(parents=True, exist_ok=True)
        (previews_dir / "registry.json").write_text(json.dumps(registry_doc, indent=2) + "\n", encoding="utf-8")
        total_bytes = sum(p.stat().st_size for p in previews_dir.rglob("*") if p.is_file())
        print(f"[+] Built compact store previews at {previews_dir}: {total_bytes / 1024:.1f} KB ({len(registry_entries)} shells)")


def main():
    parser = argparse.ArgumentParser(description="Migrate local shells into packs/local_imported/")
    parser.add_argument("--source", type=str, default=None, help="Path to character source root")
    parser.add_argument("--dest", type=str, default=None, help="Destination directory (defaults to packs/local_imported)")
    parser.add_argument("--build-pack-repo", type=str, default=None, help="Build standalone GhostShell-shell-packs repository at this path")
    parser.add_argument("--build-store-previews", type=str, default=None, help="Generate compact animated store_previews/ into this path")
    parser.add_argument("--dry-run", action="store_true", help="Simulate migration without copying")
    args = parser.parse_args()

    source_path_str = args.source or os.environ.get("GHOSTSHELL_LOCAL_SHELLS_SOURCE")
    if not source_path_str:
        print("Usage error: Please provide --source <path> or set GHOSTSHELL_LOCAL_SHELLS_SOURCE", file=sys.stderr)
        print("Example: python tools/migrate_local_shells.py --source /path/to/reference/assets/characters", file=sys.stderr)
        sys.exit(1)

    source_root = Path(source_path_str).resolve()
    if not source_root.is_dir():
        print(f"Error: Source path '{source_root}' is not a directory.", file=sys.stderr)
        sys.exit(1)

    repo_root = Path(__file__).resolve().parent.parent
    dest_root = Path(args.dest).resolve() if args.dest else repo_root / "packs" / "local_imported"

    search_dirs = resolve_character_dirs(source_root)
    if not search_dirs:
        print(f"Warning: No character subdirectories recognized in '{source_root}'. Scanning directly.", file=sys.stderr)
        search_dirs = [source_root]

    if args.build_pack_repo or args.build_store_previews:
        pack_repo = Path(args.build_pack_repo).resolve() if args.build_pack_repo else None
        prev_dir = Path(args.build_store_previews).resolve() if args.build_store_previews else None
        build_pack_repo_and_previews(search_dirs, pack_repo, prev_dir, dry_run=args.dry_run)
        if not args.dest:
            return

    print(f"[*] Starting migration into: {dest_root}")
    print(f"[*] Scanning source locations: {[str(p) for p in search_dirs]}")

    migrated_count = 0
    total_files_copied = 0

    if not args.dry_run:
        dest_root.mkdir(parents=True, exist_ok=True)

    for src_slug, mapping_info in MIGRATION_MAP.items():
        clean_slug = mapping_info[0]

        # Locate source directory
        found_src_dir: Optional[Path] = None
        for sdir in search_dirs:
            cand = sdir / src_slug
            if cand.is_dir():
                found_src_dir = cand
                break

        # Fallback if alias
        if not found_src_dir and src_slug in SOURCE_FALLBACKS:
            fb_slug = SOURCE_FALLBACKS[src_slug]
            for sdir in search_dirs:
                cand = sdir / fb_slug
                if cand.is_dir():
                    found_src_dir = cand
                    break

        if not found_src_dir:
            print(f"[-] Shell '{src_slug}' ({clean_slug}) not found in source roots. Skipping.")
            continue

        target_dir = dest_root / clean_slug
        if not args.dry_run:
            target_dir.mkdir(parents=True, exist_ok=True)
            # Write manifests
            (target_dir / "shell.toml").write_text(generate_shell_toml(clean_slug, mapping_info), encoding="utf-8")
            (target_dir / "manifest.json").write_text(generate_manifest_json(clean_slug, mapping_info), encoding="utf-8")

        # Copy valid image assets
        copied_for_shell = 0
        for root, dirs, files in os.walk(found_src_dir):
            rel_dir = Path(root).relative_to(found_src_dir)
            dest_subdir = target_dir / rel_dir
            if not args.dry_run:
                dest_subdir.mkdir(parents=True, exist_ok=True)

            for f in files:
                f_path = Path(root) / f
                ext = f_path.suffix.lower()
                if ext in BLOCKED_EXTS:
                    continue
                if ext not in {".png", ".gif", ".webp", ".json", ".toml"}:
                    continue
                if f_path.stat().st_size > MAX_FILE_BYTES:
                    continue
                if "validation" in f.lower() or "checkpoint" in f.lower() or f.startswith("."):
                    continue

                dest_file = dest_subdir / f
                if not args.dry_run:
                    shutil.copy2(f_path, dest_file)
                copied_for_shell += 1

        migrated_count += 1
        total_files_copied += copied_for_shell
        status = "[DRY-RUN]" if args.dry_run else "[MIGRATED]"
        print(f"  {status} {src_slug:25} -> {clean_slug:25} ({copied_for_shell} assets)")

    print(f"\n[+] Migration complete: {migrated_count}/50 shells migrated ({total_files_copied} files copied).")

if __name__ == "__main__":
    main()
