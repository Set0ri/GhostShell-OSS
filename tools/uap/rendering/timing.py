"""
`24.00 FPS` "On Twos" (`24fps_on2s`) Zero-Drift Cumulative Centisecond Scheduler (`rendering/timing.py`).

GIF frame durations use `10 ms` centiseconds. Converting cumulative `24 FPS` ticks via
`boundary_cs = (25 * ticks + 3) // 6` guarantees:
- For `[2]*12`: `[80, 90, 80, 80, 90, 80] * 2 ms` -> exact `1,000 ms` loop duration!
- `<= 5 ms` maximum boundary error at every single frame and `0 ms` cumulative loop drift!
"""

from __future__ import annotations

from typing import List, Sequence, Tuple

from ..domain.errors import SpecValidationError


def compute_24fps_on2s_delays_ms(holds_24fps: Sequence[int]) -> Tuple[int, ...]:
    """Converts integer 24-FPS tick holds (`>= 2` ticks each) into drift-free millisecond GIF delays."""
    if not holds_24fps:
        raise SpecValidationError("holds_24fps cannot be empty.")
    ticks = 0
    prev_cs = 0
    delays_ms: List[int] = []
    for h in holds_24fps:
        val = int(h)
        if val < 2:
            raise SpecValidationError(f"Invalid hold {val} < 2 ticks in holds_24fps={list(holds_24fps)} (violates 24fps on-twos).")
        ticks += val
        boundary_cs = (25 * ticks + 3) // 6
        delays_ms.append(max(20, (boundary_cs - prev_cs) * 10))
        prev_cs = boundary_cs
    return tuple(delays_ms)
