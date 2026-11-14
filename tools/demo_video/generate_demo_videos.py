"""
Master CLI Orchestrator for GhostShell 2.0 Broadcast Demonstration Videos.

Renders all three 1080p60 demonstration captures:
- Video 1: Single-Shell Core Lifecycle
- Video 2: Multi-Shell Swarm & Social Dynamics
- Video 3: Side-by-Side Base vs Transformed Animation (enforcing AGENTS.md Rule 3)

Outputs to gitignored `demo_output/` with AAC stereo audio and GIF previews.
"""

import argparse
import os
import sys
import time
from pathlib import Path

# Support both direct script execution and -m module execution
if __package__ is None or __package__ == "":
    tools_dir = Path(__file__).resolve().parent
    sys.path.insert(0, str(tools_dir.parent.parent))
    from tools.demo_video.asset_loader import DemoAssetManager, get_repo_root
    from tools.demo_video.audio_synth import (
        synth_video1_soundtrack,
        synth_video2_soundtrack,
        synth_video3_soundtrack,
    )
    from tools.demo_video.ffmpeg_utils import (
        FFmpegPipeEncoder,
        find_ffmpeg,
        generate_gif_preview,
        mux_audio_video,
    )
    from tools.demo_video.video1_lifecycle import render_video1_frames
    from tools.demo_video.video2_swarm import render_video2_frames
    from tools.demo_video.video3_dual_track import render_video3_frames
else:
    from .asset_loader import DemoAssetManager, get_repo_root
    from .audio_synth import (
        synth_video1_soundtrack,
        synth_video2_soundtrack,
        synth_video3_soundtrack,
    )
    from .ffmpeg_utils import (
        FFmpegPipeEncoder,
        find_ffmpeg,
        generate_gif_preview,
        mux_audio_video,
    )
    from .video1_lifecycle import render_video1_frames
    from .video2_swarm import render_video2_frames
    from .video3_dual_track import render_video3_frames



def print_progress(video_name: str, current_frame: int, total_frames: int, start_time: float):
    elapsed = time.time() - start_time
    pct = (current_frame / max(total_frames, 1)) * 100.0
    fps_val = current_frame / max(elapsed, 0.001)
    sys.stdout.write(
        f"\r[{video_name}] Frame {current_frame}/{total_frames} ({pct:.1f}%) -- {fps_val:.1f} FPS (Elapsed: {elapsed:.1f}s)"
    )
    sys.stdout.flush()


def run_video_generation(
    video_num: int,
    output_dir: Path,
    fps: int = 60,
    max_frames: int = None,
    ffmpeg_bin: str = None,
):
    asset_mgr = DemoAssetManager()
    output_dir.mkdir(parents=True, exist_ok=True)
    temp_dir = output_dir / "temp"
    temp_dir.mkdir(parents=True, exist_ok=True)

    if video_num == 1:
        video_name = "Video 1: Single-Shell Core Lifecycle"
        base_name = "video1_single_shell_lifecycle"
        render_fn = render_video1_frames
        synth_fn = synth_video1_soundtrack
        default_duration = 16.0
    elif video_num == 2:
        video_name = "Video 2: Multi-Shell Swarm & Social Dynamics"
        base_name = "video2_multi_shell_swarm"
        render_fn = render_video2_frames
        synth_fn = synth_video2_soundtrack
        default_duration = 20.0
    elif video_num == 3:
        video_name = "Video 3: Side-by-Side Base vs Transformed Animation"
        base_name = "video3_base_vs_transformed_animation"
        render_fn = render_video3_frames
        synth_fn = synth_video3_soundtrack
        default_duration = 16.0
    else:
        raise ValueError(f"Unknown video number: {video_num}")

    target_duration = (max_frames / fps) if max_frames else default_duration
    print(f"\n{'='*70}")
    print(f"🎬 Starting {video_name}")
    print(f"   Target Duration: {target_duration:.1f}s ({max_frames or int(default_duration * fps)} frames @ {fps} FPS)")
    print(f"   Output Directory: {output_dir}")
    print(f"{'='*70}")

    # 1. Synthesize audio track
    raw_audio_path = str(temp_dir / f"{base_name}_audio.wav")
    print(f"[*] Synthesizing 48kHz stereo DSP soundtrack...")
    synth_fn(raw_audio_path, duration_sec=target_duration, sample_rate=48000)

    # 2. Render raw video stream
    raw_video_path = str(temp_dir / f"{base_name}_raw.mp4")
    t0 = time.time()
    total_f = max_frames if max_frames is not None else int(default_duration * fps)

    def progress_callback(cur, tot):
        print_progress(base_name, cur, tot, t0)

    print(f"[*] Rendering 1080p frames through FFmpeg pipe...")
    with FFmpegPipeEncoder(raw_video_path, width=1920, height=1080, fps=fps, ffmpeg_bin=ffmpeg_bin) as enc:
        render_fn(enc, asset_mgr, max_frames=max_frames, progress_cb=progress_callback)

    print(f"\n[+] Raw video frames rendered in {time.time() - t0:.1f}s.")

    # 3. Mux video and audio into final broadcast container
    final_mp4_path = str(output_dir / f"{base_name}.mp4")
    print(f"[*] Muxing H.264 video + AAC audio -> {final_mp4_path}...")
    mux_audio_video(raw_video_path, raw_audio_path, final_mp4_path, ffmpeg_bin=ffmpeg_bin)

    # 4. Generate preview GIF
    final_gif_path = str(output_dir / f"{base_name}.gif")
    print(f"[*] Generating preview GIF -> {final_gif_path}...")
    generate_gif_preview(final_mp4_path, final_gif_path, max_fps=15, width=480, ffmpeg_bin=ffmpeg_bin)

    # Clean up temp files
    try:
        if os.path.exists(raw_video_path):
            os.remove(raw_video_path)
        if os.path.exists(raw_audio_path):
            os.remove(raw_audio_path)
        if temp_dir.exists() and not any(temp_dir.iterdir()):
            temp_dir.rmdir()
    except Exception:
        pass

    mp4_size_mb = os.path.getsize(final_mp4_path) / (1024 * 1024)
    gif_size_mb = os.path.getsize(final_gif_path) / (1024 * 1024)
    print(f"[✓] {video_name} Complete!")
    print(f"    - MP4: {final_mp4_path} ({mp4_size_mb:.2f} MB)")
    print(f"    - GIF: {final_gif_path} ({gif_size_mb:.2f} MB)")


def main():
    parser = argparse.ArgumentParser(description="GhostShell 2.0 Demonstration Video Generator")
    parser.add_argument("--video", choices=["1", "2", "3", "all"], default="all", help="Which video to generate")
    parser.add_argument("--output-dir", default=None, help="Output directory (default: repo_root/demo_output)")
    parser.add_argument("--fps", type=int, default=60, help="Output framerate (default: 60)")
    parser.add_argument("--frames", type=int, default=None, help="Cap frames for test rendering")
    parser.add_argument("--dry-run", action="store_true", help="Validate assets and ffmpeg without rendering")

    args = parser.parse_args()

    # Discover ffmpeg
    try:
        ffmpeg_bin = find_ffmpeg()
        print(f"[+] Found FFmpeg executable: {ffmpeg_bin}")
    except FileNotFoundError as err:
        print(f"[-] ERROR: {err}")
        sys.exit(1)

    repo_root = get_repo_root()
    output_dir = Path(args.output_dir) if args.output_dir else (repo_root / "demo_output")

    # Validate assets
    asset_mgr = DemoAssetManager()
    avail = asset_mgr.available_slugs()
    print(f"[+] Verified {len(avail)} Tier A character asset bundles in {asset_mgr.char_dir}")

    if args.dry_run:
        print("[✓] Dry run verification passed! All assets and FFmpeg available.")
        sys.exit(0)

    videos_to_run = [1, 2, 3] if args.video == "all" else [int(args.video)]

    start_all = time.time()
    for v_num in videos_to_run:
        run_video_generation(
            video_num=v_num,
            output_dir=output_dir,
            fps=args.fps,
            max_frames=args.frames,
            ffmpeg_bin=ffmpeg_bin,
        )

    print(f"\n{'='*70}")
    print(f"🎉 All requested demonstration videos generated in {time.time() - start_all:.1f}s!")
    print(f"   Outputs available in: {output_dir}")
    print(f"{'='*70}\n")


if __name__ == "__main__":
    main()
