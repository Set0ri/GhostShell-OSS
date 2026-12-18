#!/usr/bin/env python3
"""
GhostNShell 2.0 — Shared Live Production Integration Harness (`live_harness.py`).

Spawns the real compiled Rust `host_bridge` binary, real `.agents/plugins/ghostnshell-agy-bridge`
Node MCP/hook scripts, and real `ghostnshell_pipeline` SDK inside isolated temporary directories.
"""

from __future__ import annotations

import json
import os
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

TESTS_DIR = Path(__file__).resolve().parent
WORKSPACE_ROOT = TESTS_DIR.parent.parent
PIPELINES_DIR = WORKSPACE_ROOT / "tools" / "pipelines"
if str(PIPELINES_DIR) not in sys.path:
    sys.path.insert(0, str(PIPELINES_DIR))

PLUGIN_DIR = WORKSPACE_ROOT / "integrations" / "mcp" / "plugins" / "ghostnshell-agy-bridge"
BRIDGE_JS = PLUGIN_DIR / "bridge.js"
MCP_SERVER_JS = PLUGIN_DIR / "mcp_server.js"
DESKTOP_DIR = WORKSPACE_ROOT / "apps/desktop"
DESKTOP_HOST = WORKSPACE_ROOT / "apps" / "desktop"
ANDROID_MAIN_DIR = WORKSPACE_ROOT / "apps" / "android" / "runtime" / "app" / "src" / "main"
ANDROID_DEBUG_APK = WORKSPACE_ROOT / "apps" / "android" / "runtime" / "app" / "build" / "outputs" / "apk" / "debug" / "app-debug.apk"
NODE_BIN = shutil.which("node") or "node"

from ghostnshell_pipeline import FrameBuffer, encode_gif89a, encode_png_rgba  # noqa: E402


def find_host_bridge() -> Path:
    exe = "host_bridge.exe" if sys.platform.startswith("win") else "host_bridge"
    for sub in ("release", "debug"):
        cand = WORKSPACE_ROOT / "engine" / "target" / sub / exe
        if cand.is_file():
            return cand
    raise FileNotFoundError(f"Compiled host_bridge binary not found under {WORKSPACE_ROOT / 'engine' / 'target'}")


find_host_bridge_binary = find_host_bridge


def pick_free_tcp_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind(("127.0.0.1", 0))
        return int(sock.getsockname()[1])


class LiveHostBridge:
    """Manages a live `host_bridge` OS subprocess over JSON-RPC 2.0 stdio (+ optional HTTP)."""

    def __init__(
        self,
        width: int = 1920,
        height: int = 1080,
        no_default_spawn: bool = False,
        http_port: Optional[int] = None,
        data_dir: Optional[Path] = None,
    ) -> None:
        self.binary = find_host_bridge()
        self.width = width
        self.height = height
        self.no_default_spawn = no_default_spawn
        self.http_port = http_port
        self.bridge_token: Optional[str] = secrets.token_hex(16) if http_port is not None else None
        self._tmp_owner: Optional[tempfile.TemporaryDirectory[str]] = None
        if data_dir is None:
            self._tmp_owner = tempfile.TemporaryDirectory(prefix="gns2_live_")
            self.data_dir = Path(self._tmp_owner.name)
        else:
            self.data_dir = Path(data_dir)
            self.data_dir.mkdir(parents=True, exist_ok=True)
        self.settings_path = self.data_dir / "cascade.json"
        self.checkpoint_path = self.data_dir / "PROGRESS_CHECKPOINT.json"
        self._req_id = 0
        self._lock = threading.Lock()
        self.proc: Optional[subprocess.Popen[str]] = None
        self.start()

    def start(self, no_default_spawn: Optional[bool] = None) -> None:
        if no_default_spawn is not None:
            self.no_default_spawn = no_default_spawn
        cmd = [
            str(self.binary),
            "--width", str(self.width),
            "--height", str(self.height),
            "--data-dir", str(self.data_dir),
            "--settings-path", str(self.settings_path),
            "--checkpoint-path", str(self.checkpoint_path),
        ]
        if self.no_default_spawn:
            cmd.append("--no-default-spawn")
        if self.http_port is not None:
            cmd.extend(["--http", str(self.http_port)])

        env = os.environ.copy()
        env["GHOSTNSHELL_DATA_DIR"] = str(self.data_dir)
        env["GHOSTNSHELL_CHECKPOINT_PATH"] = str(self.checkpoint_path)
        env["GHOSTNSHELL_NO_LOCAL_PACKS"] = "1"
        if self.bridge_token:
            env["GHOSTSHELL_BRIDGE_TOKEN"] = self.bridge_token
        self.proc = subprocess.Popen(
            cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
            text=True, encoding="utf-8", bufsize=1, env=env,
        )
        if self.http_port is not None:
            deadline = time.perf_counter() + 5.0
            url = f"http://127.0.0.1:{self.http_port}/health"
            while time.perf_counter() < deadline:
                try:
                    with urllib.request.urlopen(url, timeout=0.4) as resp:
                        if json.loads(resp.read().decode("utf-8")).get("status") == "ok":
                            break
                except Exception:
                    time.sleep(0.05)

    def send_raw_line(self, raw_line: str) -> Dict[str, Any]:
        assert self.proc is not None and self.proc.stdin is not None and self.proc.stdout is not None
        with self._lock:
            self.proc.stdin.write(raw_line.rstrip("\n") + "\n")
            self.proc.stdin.flush()
            out = self.proc.stdout.readline()
            if not out:
                stderr_txt = self.proc.stderr.read() if self.proc.stderr else ""
                raise RuntimeError(f"host_bridge closed stdout unexpectedly: {stderr_txt}")
            return json.loads(out)

    def call_raw(self, method: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        self._req_id += 1
        return self.send_raw_line(json.dumps({"jsonrpc": "2.0", "id": self._req_id, "method": method, "params": params or {}}))

    def call(self, method: str, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        resp = self.call_raw(method, params)
        if "error" in resp and resp["error"] is not None:
            raise RuntimeError(f"RPC {method} error: {resp['error']}")
        return resp["result"]

    def stop(self) -> None:
        if self.proc is None:
            return
        for stream in (self.proc.stdin, self.proc.stdout, self.proc.stderr):
            if stream is not None and not stream.closed:
                try:
                    stream.close()
                except Exception:
                    pass
        if self.proc.poll() is None:
            self.proc.terminate()
            try:
                self.proc.wait(timeout=3.0)
            except subprocess.TimeoutExpired:
                self.proc.kill()
                self.proc.wait(timeout=2.0)
        self.proc = None

    def restart(self, no_default_spawn: Optional[bool] = None) -> None:
        self.stop()
        self.start(no_default_spawn=no_default_spawn)

    def close(self) -> None:
        self.stop()
        if self._tmp_owner is not None:
            self._tmp_owner.cleanup()
            self._tmp_owner = None

    def __enter__(self) -> "LiveHostBridge":
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()


def run_mcp_stdio_batch(
    requests: Sequence[Union[Dict[str, Any], str]],
    port: Optional[int] = None,
    script: Path = BRIDGE_JS,
    extra_env: Optional[Dict[str, str]] = None,
) -> List[Dict[str, Any]]:
    env = os.environ.copy()
    env["GHOSTNSHELL_PORT"] = str(port if port is not None else 1)
    if extra_env:
        env.update(extra_env)
    proc = subprocess.Popen(
        [NODE_BIN, str(script)],
        stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
        text=True, encoding="utf-8", env=env,
    )
    payload = "\n".join(r if isinstance(r, str) else json.dumps(r) for r in requests) + "\n"
    stdout, _ = proc.communicate(payload, timeout=8.0)
    return [json.loads(line) for line in stdout.splitlines() if line.strip()]


def make_test_png_bytes(
    width: int = 128, height: int = 64, frames: int = 1, rgba: Tuple[int, int, int, int] = (129, 140, 248, 255)
) -> bytes:
    fb = FrameBuffer.blank(width, height)
    cell_w = max(4, width // max(1, frames))
    for i in range(max(1, frames)):
        fb.fill_rect(i * cell_w + max(2, cell_w // 6), max(2, height // 6), max(4, cell_w // 2), max(4, (height * 2) // 3), rgba)
    return encode_png_rgba(fb)


def make_test_gif_bytes(frame_count: int = 4, width: int = 64, height: int = 64, delay_ms: int = 80) -> bytes:
    frames: List[FrameBuffer] = []
    for i in range(frame_count):
        fb = FrameBuffer.blank(width, height, delay_ms=delay_ms)
        fb.fill_circle(width / 2.0 + (i % 2) * 2.0, height * 0.55, min(width, height) * 0.25, (45, 212, 191, 255))
        frames.append(fb)
    return encode_gif89a(frames, loop_count=0)
