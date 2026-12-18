"""Validate one background window again immediately before a Windows nudge."""
import ctypes as ct
from ctypes import wintypes as wt
import json
from pathlib import PureWindowsPath
import sys

user = ct.WinDLL('user32')
kernel = ct.WinDLL('kernel32')
user.GetForegroundWindow.restype = wt.HWND
kernel.OpenProcess.restype = wt.HANDLE
user.MonitorFromWindow.restype = wt.HANDLE
user.SetProcessDPIAware()


class Monitor(ct.Structure):
    _fields_ = [('size', wt.DWORD), ('full', wt.RECT), ('work', wt.RECT), ('flags', wt.DWORD)]


def pid(hwnd):
    value = wt.DWORD()
    user.GetWindowThreadProcessId(hwnd, ct.byref(value))
    return value.value


def describe(hwnd):
    if not user.IsWindowVisible(hwnd) or user.IsIconic(hwnd) or user.IsZoomed(hwnd) or user.GetWindow(hwnd, 4):
        return
    name = ct.create_unicode_buffer(256)
    user.GetClassNameW(hwnd, name, len(name))
    if name.value in ('#32770', 'Progman', 'WorkerW', 'Shell_TrayWnd') or user.GetWindowLongW(hwnd, -20) & 0x88:
        return
    rect = wt.RECT()
    if not user.GetWindowRect(hwnd, ct.byref(rect)) or rect.right-rect.left < 160 or rect.bottom-rect.top < 100:
        return
    ident = pid(hwnd)
    handle = wt.HANDLE(kernel.OpenProcess(0x1000, False, ident))
    if not handle:
        return
    try:
        path = ct.create_unicode_buffer(32768)
        times = [wt.FILETIME() for _ in range(4)]
        if not kernel.QueryFullProcessImageNameW(handle, 0, path, ct.byref(wt.DWORD(len(path)))):
            return
        if not kernel.GetProcessTimes(handle, *(ct.byref(t) for t in times)):
            return
        return dict(id=hwnd.value, pid=ident, app=path.value.lower(), name=PureWindowsPath(path.value).stem,
                    start=str((times[0].dwHighDateTime << 32) | times[0].dwLowDateTime),
                    frame=[rect.left, rect.top, rect.right, rect.bottom])
    finally:
        kernel.CloseHandle(handle)


def run(op, data):
    if op == 'list':
        found = []

        @ct.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)
        def visit(value, _):
            item = describe(wt.HWND(value))
            if item:
                found.append(item)
            return True

        user.EnumWindows(visit, 0)
        return found
    hwnd = wt.HWND(data['id'])
    item = describe(hwnd)
    if not item or any(data.get(k) != v for k, v in item.items()) or abs(data['dx']) != 12:
        return {}
    info = Monitor(ct.sizeof(Monitor))
    if not user.GetMonitorInfoW(wt.HANDLE(user.MonitorFromWindow(hwnd, 0)), ct.byref(info)):
        return {}
    l, t, r, b = item['frame']
    dx = data['dx'] * (-1 if op == 'restore' else 1)
    area = info.work
    if min(l, l+dx) < area.left or max(r, r+dx) > area.right or t < area.top or b > area.bottom:
        return {}
    point = wt.POINT()
    if not user.GetCursorPos(ct.byref(point)) or (l-40 < point.x < r+40 and t-40 < point.y < b+40):
        return {}
    front = user.GetForegroundWindow()
    if not front or pid(wt.HWND(front)) == item['pid'] or user.GetAsyncKeyState(1) < 0:
        return {}
    if user.SetWindowPos(hwnd, None, l+dx, t, 0, 0, 0x215):
        return dict(data, ok=True, frame=[l+dx, t, r+dx, b])
    return {}


print(json.dumps(run(sys.argv[1], json.loads(sys.argv[2]))))
