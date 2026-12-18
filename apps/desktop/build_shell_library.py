"""Compile a read-only shell inventory. Inputs are the HD planner and the reviewed QA scores."""
import argparse
import json
from pathlib import Path
import re
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUTPUT = HERE / "renderer/js/shell_inventory.js"


def build(hd, review):
    planner = hd.Schedule()
    roles = {key: [j.slot, j.priority, j.playback] for key, j in planner.roles.items()}
    for key, job in hd.Schedule('male').roles.items():
        roles.setdefault(key, [job.slot, job.priority, job.playback])
    variants = {k: j.role for k, j in planner.clips.items() if k != j.role}
    # Keep each elemental drawing selectable under the power action.
    variants.update({element + "bending": "theme_power" for element in ("earth", "air", "water", "fire")})
    # General-audience names on the Pastoral exposure chart retain the
    # original numbered slots. Some were previously unnumbered extras.
    general = {
        71: 'whistle', 72: 'salute', 73: 'secret_signal', 74: 'wave_both',
        75: 'trace_circle', 76: 'adjust_pin', 77: 'peek_down', 78: 'spot_star',
        79: 'dust_sleeve', 80: 'check_pockets', 81: 'peace_sign', 82: 'star_trail',
        83: 'spin', 84: 'hop_turn', 88: 'arm_wave', 89: 'overhead_clap',
        90: 'heel_tap', 93: 'check_badge', 95: 'tie_scarf', 96: 'toe_tap',
        97: 'look_up', 98: 'stretch_arms', 99: 'sketch', 100: 'check_map',
    }
    by_slot = {j.slot: key for key, j in planner.roles.items() if j.slot}
    variants.update({key: by_slot[slot] for slot, key in general.items() if key not in roles})
    # Pack-specific drawings that predate the common action names.
    for clip, role in {
        'typing': 'performance_extra', 'candy_twirl': 'theme_habit',
        'typing_3': 'performance_extra', 'typing_4': 'performance_extra',
        'descend': 'performance_extra', 'egg_peek': 'peek',
        'flight_launch': 'theme_move', 'horn_sync': 'theme_power',
        'pancake_brunch': 'theme_feast', 'pilot_console': 'theme_interact',
        'pilot_kata': 'performance_extra', 'pulse_ring': 'theme_power',
        'scarlet_ascent': 'theme_ultimate', 'strelizia_armor': 'theme_transform',
    }.items():
        if clip not in roles:
            variants.setdefault(clip, role)
    entries = {}
    for root in ["assets/characters", "packs/installed", "packs/local_imported"]:
        for folder in sorted((ROOT / root).glob("*")):
            if not folder.is_dir():
                continue
            jobs = planner.existing(hd.inventory(folder))
            if not jobs:
                continue
            key = folder.name
            if key in entries or not re.fullmatch("[a-z0-9_-]+", key):
                raise ValueError(f"Duplicate or invalid ID {key}")
            files, strips = {}, []
            for job in jobs:
                clip = job.clip
                if not re.fullmatch("[a-z0-9_-]+", clip):
                    raise ValueError(f"Invalid clip {clip}")
                sheet = f"sheets/{clip}_strip.png"
                if (folder / sheet).is_file():
                    strips.append(clip)
                for item in [f"{clip}.gif", f"{clip}_transparent_256.gif", sheet]:
                    if (folder / item).is_file():
                        files[clip] = item
                        break
                else:
                    raise ValueError(f"Missing playable source {folder}/{clip}")
            entries[key] = dict(files=files, strips=strips)
            if key in {'nightlight_pastoral_hd', 'milk_pastoral_hd'}:
                # The same action can be drawn for several ages. Count its
                # slot once and keep each drawing playable by its own name.
                for clip in files:
                    if clip in roles:
                        continue
                    if clip == 'egg_stir':
                        family = 'theme_habit'
                    elif clip.endswith(('_hatch', '_evolve')) or clip in {'hatch', 'evolve'}:
                        family = 'theme_transform'
                    elif clip.endswith('_idle'):
                        family = 'idle'
                    else:
                        family = clip.removeprefix('baby_')
                    if family in roles:
                        variants.setdefault(clip, family)
            if key in {'cosmic_singularity', 'custom_holo_core'}:
                rig = json.loads((folder / f'{key}_rig.json').read_text(encoding="utf-8"))
                assert rig['rig_id'] == key
                entries[key]['rig'] = rig

    scores = {}
    for row in review:
        key = row['id']
        if key not in entries:
            continue
        if key in scores or not 0 <= row["animation"] <= 55 or not 0 <= row["actions"] <= 45:
            raise ValueError(f"Invalid review {key}")
        if round(row['animation'] + row['actions'], 1) != row['total']:
            raise ValueError(f"Score mismatch {key}")
        scores[key] = dict(rank=row["rank"], total=row["total"], actions=row["actions"],
                           animation=row["animation"], order=len(scores))
    return dict(roles=roles, variants=variants, scores=scores, shells=entries)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("pipeline", type=Path, help="Directory containing hd_schedule.py and the HD CSVs")
    cli.add_argument("scores", type=Path, help="Reviewed scores.json, in published order")
    args = cli.parse_args()
    sys.path.insert(0, str(args.pipeline.resolve()))
    import hd_schedule as hd
    data = build(hd, json.loads(args.scores.read_text(encoding="utf-8")))
    with OUTPUT.open("w", encoding="utf-8") as f:
        f.write("// Generated by build_shell_library.py. Asset IDs, never absolute paths.\n")
        f.write("const ShellInventory = {\n")
        for section, values in data.items():
            f.write(f"  {section}: {{\n")
            for key, value in values.items():
                f.write("    " + json.dumps(key) + ": " + json.dumps(value, separators=(',', ':')) + ",\n")
            f.write("  },\n")
        f.write("};\nif (typeof module !== 'undefined') module.exports = ShellInventory;\n")
    print(len(data['shells']), "shells,", sum(len(v["files"]) for v in data['shells'].values()), "clips")
