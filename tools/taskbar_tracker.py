#!/usr/bin/env python3
"""
Win32 DPI-Aware Taskbar & Open Window Tracker for GhostShell
Polls live Win32 auto-hide taskbar position/visibility and visible desktop window bounds
in Electron-compatible DIPs (Logical Pixels), emitting newline-delimited JSON on stdout.
"""

from __future__ import annotations

import argparse
import ctypes
import ctypes.wintypes as wintypes
import json
import sys
import time


class RECT(ctypes.Structure):
    _fields_ = [
        ("left", ctypes.c_long),
        ("top", ctypes.c_long),
        ("right", ctypes.c_long),
        ("bottom", ctypes.c_long),
    ]


class APPBARDATA(ctypes.Structure):
    _fields_ = [
        ("cbSize", wintypes.DWORD),
        ("hWnd", wintypes.HWND),
        ("uCallbackMessage", wintypes.UINT),
        ("uEdge", wintypes.UINT),
        ("rc", RECT),
        ("lParam", ctypes.c_ssize_t),
    ]


class MONITORINFO(ctypes.Structure):
    _fields_ = [
        ("cbSize", wintypes.DWORD),
        ("rcMonitor", RECT),
        ("rcWork", RECT),
        ("dwFlags", wintypes.DWORD),
    ]


ABM_GETSTATE = 4
ABM_GETTASKBARPOS = 5
ABS_AUTOHIDE = 1
MONITOR_DEFAULTTOPRIMARY = 1
DWMWA_EXTENDED_FRAME_BOUNDS = 9
DWMWA_CLOAKED = 14
GWL_EXSTYLE = -20
WS_EX_TOOLWINDOW = 0x00000080

IGNORED_CLASSES = {
    "Shell_TrayWnd",
    "Shell_SecondaryTrayWnd",
    "Progman",
    "WorkerW",
    "Button",
    "NotifyIconOverflowWindow",
    "Windows.UI.Core.CoreWindow",
}

IGNORED_TITLE_SUBSTRS = (
    "GhostShell Overlay",
    "GhostNShell Overlay",
    "Program Manager",
    "Windows Input Experience",
)


def _enable_dpi_awareness() -> None:
    user32 = ctypes.windll.user32
    try:
        # DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 (-4)
        user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
        return
    except Exception:
        pass
    try:
        shcore = ctypes.windll.shcore
        shcore.SetProcessDpiAwareness(2)
        return
    except Exception:
        pass
    try:
        user32.SetProcessDPIAware()
    except Exception:
        pass


def _get_monitor_metrics():
    user32 = ctypes.windll.user32
    pt = wintypes.POINT(0, 0)
    hmon = user32.MonitorFromPoint(pt, MONITOR_DEFAULTTOPRIMARY)
    mi = MONITORINFO()
    mi.cbSize = ctypes.sizeof(MONITORINFO)
    if user32.GetMonitorInfoW(hmon, ctypes.byref(mi)):
        mon_rect = mi.rcMonitor
    else:
        mon_rect = RECT(0, 0, int(user32.GetSystemMetrics(0)), int(user32.GetSystemMetrics(1)))

    scale = 1.0
    try:
        dpi_x = wintypes.UINT(96)
        dpi_y = wintypes.UINT(96)
        if ctypes.windll.shcore.GetDpiForMonitor(hmon, 0, ctypes.byref(dpi_x), ctypes.byref(dpi_y)) == 0:
            if dpi_x.value >= 96:
                scale = float(dpi_x.value) / 96.0
    except Exception:
        scale = 1.0
    return mon_rect, max(1.0, scale)


def query_taskbar_state(last_thickness: int = 48) -> dict:
    shell32 = ctypes.windll.shell32
    user32 = ctypes.windll.user32
    mon_rect, scale = _get_monitor_metrics()

    abd = APPBARDATA()
    abd.cbSize = ctypes.sizeof(APPBARDATA)
    state_flags = int(shell32.SHAppBarMessage(ABM_GETSTATE, ctypes.byref(abd)))
    auto_hide = bool(state_flags & ABS_AUTOHIDE)

    pos_ok = bool(shell32.SHAppBarMessage(ABM_GETTASKBARPOS, ctypes.byref(abd)))
    tray_hwnd = user32.FindWindowW("Shell_TrayWnd", None)
    edge = int(abd.uEdge) if pos_ok else 3

    tray_rc = RECT()
    if tray_hwnd:
        user32.GetWindowRect(tray_hwnd, ctypes.byref(tray_rc))
    elif pos_ok:
        tray_rc = abd.rc

    has_tray = bool(tray_hwnd or pos_ok)
    mon_w_px = max(1, mon_rect.right - mon_rect.left)
    mon_h_px = max(1, mon_rect.bottom - mon_rect.top)

    if not has_tray:
        floor_offset = 0
        visible = False
    elif edge == 3:  # Bottom
        visible_px = max(0, min(mon_rect.bottom, tray_rc.bottom) - max(mon_rect.top, tray_rc.top))
        if auto_hide and (visible_px <= 4 or tray_rc.top >= mon_rect.bottom - 4):
            floor_offset = 0
            visible = False
        else:
            raw_off = max(0, mon_rect.bottom - max(mon_rect.top, tray_rc.top))
            floor_offset = int(round(raw_off / scale))
            visible = floor_offset > 4
    elif edge == 1:  # Top
        visible_px = max(0, min(mon_rect.bottom, tray_rc.bottom) - max(mon_rect.top, tray_rc.top))
        visible = not (auto_hide and visible_px <= 4)
        floor_offset = 0
    else:  # Left or Right docked
        visible_px = max(0, min(mon_rect.right, tray_rc.right) - max(mon_rect.left, tray_rc.left))
        visible = not (auto_hide and visible_px <= 4)
        floor_offset = 0

    thickness = floor_offset if floor_offset > 4 else last_thickness
    return {
        "hasTray": has_tray,
        "autoHide": auto_hide,
        "visible": visible,
        "edge": edge,
        "floorOffset": max(0, floor_offset),
        "taskbarThickness": max(24, int(thickness)),
        "scaleFactor": round(scale, 3),
        "screenW": int(round(mon_w_px / scale)),
        "screenH": int(round(mon_h_px / scale)),
        "monLeft": int(mon_rect.left),
        "monTop": int(mon_rect.top),
        "monRight": int(mon_rect.right),
        "monBottom": int(mon_rect.bottom),
    }


def query_desktop_windows(tb: dict, limit: int = 12, *, physical: bool = False) -> list[dict]:
    user32 = ctypes.windll.user32
    try:
        dwmapi = ctypes.windll.dwmapi
    except Exception:
        dwmapi = None

    scale = float(tb.get("scaleFactor") or 1.0)
    mon_left = int(tb.get("monLeft") or 0)
    mon_top = int(tb.get("monTop") or 0)
    screen_w = int(tb.get("screenW") or 1920)
    screen_h = int(tb.get("screenH") or 1080)
    fg_hwnd = user32.GetForegroundWindow()

    results: list[dict] = []
    EnumWindowsProc = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)

    def _callback(hwnd, _lparam):
        if len(results) >= limit:
            return False
        try:
            if not user32.IsWindowVisible(hwnd) or user32.IsIconic(hwnd):
                return True
            ex_style = int(user32.GetWindowLongW(hwnd, GWL_EXSTYLE))
            if ex_style & WS_EX_TOOLWINDOW:
                return True

            if dwmapi is not None:
                cloaked = wintypes.DWORD(0)
                if dwmapi.DwmGetWindowAttribute(
                    hwnd, DWMWA_CLOAKED, ctypes.byref(cloaked), ctypes.sizeof(cloaked)
                ) == 0 and cloaked.value != 0:
                    return True

            title_len = user32.GetWindowTextLengthW(hwnd)
            if title_len <= 0:
                return True
            title_buf = ctypes.create_unicode_buffer(title_len + 1)
            user32.GetWindowTextW(hwnd, title_buf, title_len + 1)
            title = title_buf.value.strip()
            if not title or any(sub in title for sub in IGNORED_TITLE_SUBSTRS):
                return True

            cls_buf = ctypes.create_unicode_buffer(128)
            user32.GetClassNameW(hwnd, cls_buf, 128)
            cls_name = cls_buf.value.strip()
            if cls_name in IGNORED_CLASSES:
                return True

            rc = RECT()
            got_rect = False
            if dwmapi is not None:
                if dwmapi.DwmGetWindowAttribute(
                    hwnd, DWMWA_EXTENDED_FRAME_BOUNDS, ctypes.byref(rc), ctypes.sizeof(rc)
                ) == 0:
                    got_rect = True
            if not got_rect:
                user32.GetWindowRect(hwnd, ctypes.byref(rc))

            x = int(round((rc.left - mon_left) / scale))
            y = int(round((rc.top - mon_top) / scale))
            w = int(round((rc.right - rc.left) / scale))
            h = int(round((rc.bottom - rc.top) / scale))
            if physical:
                # Include secondary monitors and negative desktop coordinates.
                # Electron converts the native frame using the relevant display.
                if rc.right - rc.left < 160 or rc.bottom - rc.top < 100:
                    return True
            elif (w < 160 or h < 100 or rc.right <= mon_left or rc.bottom <= mon_top
                  or x >= screen_w or y >= screen_h):
                return True

            results.append({
                "hwnd": int(hwnd),
                "title": title[:80],
                "x": x,
                "y": y,
                "width": w,
                "height": h,
                "topLedgeY": max(0, y),
                "leftEdgeX": max(0, x),
                "rightEdgeX": min(screen_w, x + w),
                "isForeground": bool(hwnd == fg_hwnd),
                "zIndex": len(results),
            })
            if physical:
                results[-1]["physicalBounds"] = {
                    "x": rc.left, "y": rc.top, "width": rc.right - rc.left, "height": rc.bottom - rc.top
                }
        except Exception:
            pass
        return True

    user32.EnumWindows(EnumWindowsProc(_callback), 0)
    return results


def build_payload(last_thickness: int = 48, include_windows: bool = True, *, physical: bool = False) -> tuple[dict, int]:
    tb = query_taskbar_state(last_thickness=last_thickness)
    new_thickness = int(tb["taskbarThickness"])
    windows = query_desktop_windows(tb, physical=physical) if include_windows else []
    payload = {
        "type": "taskbar-update",
        "hasTray": bool(tb.get("hasTray", True)),
        "autoHide": tb["autoHide"],
        "visible": tb["visible"],
        "edge": tb["edge"],
        "floorOffset": tb["floorOffset"],
        "taskbarThickness": new_thickness,
        "scaleFactor": tb["scaleFactor"],
        "screenW": tb["screenW"],
        "screenH": tb["screenH"],
        "windows": windows,
    }
    return payload, new_thickness


def main() -> int:
    parser = argparse.ArgumentParser(description="GhostShell Win32 DPI-aware taskbar & window tracker")
    parser.add_argument("--once", action="store_true", help="Print one JSON snapshot and exit")
    parser.add_argument("--physical-windows", action="store_true", help="Include native frames across all displays")
    parser.add_argument("--taskbar-only", action="store_true", help="Skip application window enumeration")
    args = parser.parse_args()

    if sys.platform != "win32":
        sys.stdout.write(json.dumps({
            "type": "taskbar-update",
            "autoHide": False,
            "visible": True,
            "edge": 3,
            "floorOffset": 48,
            "taskbarThickness": 48,
            "scaleFactor": 1.0,
            "windows": [],
        }) + "\n")
        sys.stdout.flush()
        return 0

    _enable_dpi_awareness()

    if args.once:
        payload, _ = build_payload(48, include_windows=not args.taskbar_only, physical=args.physical_windows)
        sys.stdout.write(json.dumps(payload) + "\n")
        sys.stdout.flush()
        return 0

    last_thickness = 48
    last_tb_sig = None
    last_windows: list[dict] = []
    last_win_scan = 0.0

    while True:
        now = time.monotonic()
        scan_windows = (now - last_win_scan) >= 0.40
        tb = query_taskbar_state(last_thickness=last_thickness)
        last_thickness = int(tb["taskbarThickness"])

        if scan_windows and not args.taskbar_only:
            last_windows = query_desktop_windows(tb, physical=args.physical_windows)
            last_win_scan = now

        tb_sig = (tb["autoHide"], tb["visible"], tb["edge"], tb["floorOffset"], last_windows)
        if tb_sig != last_tb_sig:
            payload = {
                "type": "taskbar-update",
                "hasTray": bool(tb.get("hasTray", True)),
                "autoHide": tb["autoHide"],
                "visible": tb["visible"],
                "edge": tb["edge"],
                "floorOffset": tb["floorOffset"],
                "taskbarThickness": last_thickness,
                "scaleFactor": tb["scaleFactor"],
                "screenW": tb["screenW"],
                "screenH": tb["screenH"],
                "windows": last_windows,
            }
            sys.stdout.write(json.dumps(payload) + "\n")
            sys.stdout.flush()
            last_tb_sig = tb_sig

        time.sleep(0.08)


if __name__ == "__main__":
    raise SystemExit(main())
