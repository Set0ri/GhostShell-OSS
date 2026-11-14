"""
FFmpeg Utilities for GhostShell 2.0 Demonstration Video Compositor.

Dynamically discovers FFmpeg without any hardcoded host paths,
provides pipe-based streaming frame encoding, audio muxing, and GIF generation.
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Optional


def find_ffmpeg() -> str:
    """
    Dynamically discovers the ffmpeg executable on the current system.
    Searches:
    1. FFMPEG_PATH environment variable override.
    2. System PATH via shutil.which.
    3. Windows WinGet package directory under LOCALAPPDATA.
    4. Standard Program Files installation directories.
    Raises FileNotFoundError if ffmpeg cannot be located.
    """
    # 1. Environment variable override
    env_path = os.environ.get("FFMPEG_PATH")
    if env_path and os.path.exists(env_path):
        return env_path

    # 2. System PATH
    which_path = shutil.which("ffmpeg")
    if which_path:
        return which_path

    # 3. Dynamic Windows WinGet / LocalAppData resolution (zero hardcoded user names)
    local_app_data = os.environ.get("LOCALAPPDATA", "")
    if local_app_data:
        winget_root = Path(local_app_data) / "Microsoft" / "WinGet" / "Packages"
        if winget_root.exists():
            for p in winget_root.glob("**/ffmpeg.exe"):
                if p.is_file():
                    return str(p)

    # 4. Program Files fallback
    program_files = os.environ.get("ProgramFiles", "")
    if program_files:
        for p in Path(program_files).glob("**/ffmpeg.exe"):
            if p.is_file():
                return str(p)

    program_files_x86 = os.environ.get("ProgramFiles(x86)", "")
    if program_files_x86:
        for p in Path(program_files_x86).glob("**/ffmpeg.exe"):
            if p.is_file():
                return str(p)

    raise FileNotFoundError(
        "FFmpeg executable not found. Ensure FFmpeg is installed or set the FFMPEG_PATH environment variable."
    )


class FFmpegPipeEncoder:
    """
    Encodes raw RGB24 frames streamed into stdin to an H.264 MP4 file.
    """

    def __init__(
        self,
        output_path: str,
        width: int = 1920,
        height: int = 1080,
        fps: int = 60,
        ffmpeg_bin: Optional[str] = None,
    ):
        self.output_path = output_path
        self.width = width
        self.height = height
        self.fps = fps
        self.ffmpeg_bin = ffmpeg_bin or find_ffmpeg()
        self.process: Optional[subprocess.Popen] = None

    def __enter__(self):
        Path(self.output_path).parent.mkdir(parents=True, exist_ok=True)
        cmd = [
            self.ffmpeg_bin,
            "-y",  # overwrite
            "-f", "rawvideo",
            "-vcodec", "rawvideo",
            "-s", f"{self.width}x{self.height}",
            "-pix_fmt", "rgb24",
            "-r", str(self.fps),
            "-i", "-",  # read from stdin pipe
            "-c:v", "libx264",
            "-preset", "fast",
            "-crf", "18",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            self.output_path,
        ]
        self.process = subprocess.Popen(
            cmd,
            stdin=subprocess.PIPE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
        )
        return self

    def write_frame_bytes(self, raw_bytes: bytes):
        if not self.process or not self.process.stdin:
            raise RuntimeError("FFmpegPipeEncoder is not open for writing.")
        self.process.stdin.write(raw_bytes)

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self.process:
            if self.process.stdin:
                try:
                    self.process.stdin.close()
                except Exception:
                    pass
            stderr_out = b""
            if self.process.stderr:
                try:
                    stderr_out = self.process.stderr.read()
                    self.process.stderr.close()
                except Exception:
                    pass
            self.process.wait()
            if self.process.returncode != 0:
                raise RuntimeError(
                    f"FFmpeg encoding failed with exit code {self.process.returncode}:\n{stderr_out.decode('utf-8', errors='replace')}"
                )


def mux_audio_video(
    video_path: str,
    audio_path: str,
    output_path: str,
    ffmpeg_bin: Optional[str] = None,
):
    """
    Combines an H.264 video with an audio track into an AAC MP4 container.
    """
    bin_path = ffmpeg_bin or find_ffmpeg()
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    temp_output = output_path
    if Path(video_path).resolve() == Path(output_path).resolve():
        temp_output = str(Path(output_path).with_suffix(".mux_tmp.mp4"))

    cmd = [
        bin_path,
        "-y",
        "-i", video_path,
        "-i", audio_path,
        "-c:v", "copy",
        "-c:a", "aac",
        "-b:a", "192k",
        "-shortest",
        temp_output,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg muxing failed:\n{res.stderr}")

    if temp_output != output_path:
        shutil.move(temp_output, output_path)


def generate_gif_preview(
    video_path: str,
    gif_path: str,
    max_fps: int = 15,
    width: int = 480,
    ffmpeg_bin: Optional[str] = None,
):
    """
    Generates an optimized preview GIF from an MP4 video using palettegen/paletteuse.
    """
    bin_path = ffmpeg_bin or find_ffmpeg()
    Path(gif_path).parent.mkdir(parents=True, exist_ok=True)

    filter_complex = (
        f"fps={max_fps},scale={width}:-1:flags=lanczos,split[s0][s1];"
        f"[s0]palettegen=max_colors=128:stats_mode=diff[p];"
        f"[s1][p]paletteuse=dither=bayer:bayer_scale=3"
    )

    cmd = [
        bin_path,
        "-y",
        "-i", video_path,
        "-vf", filter_complex,
        gif_path,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg GIF generation failed:\n{res.stderr}")
