//! Motion in stage coordinates. This file also compiles directly to a small,
//! import-free WebAssembly module for the sandboxed Electron renderer.
#[derive(Debug, Clone, Copy)]
#[repr(C)]
pub struct Path {
    pub x: f64,
    pub y: f64,
    pub to_x: f64,
    pub to_y: f64,
    pub began: f64,
    pub seconds: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Copy)]
#[repr(C)]
pub struct Point {
    pub x: f64,
    pub y: f64,
}

pub fn advance<T>(pos: T, speed: T, dt: T) -> T
where
    T: std::ops::Add<Output = T> + std::ops::Mul<Output = T>,
{
    pos + speed * dt
}

impl Path {
    pub fn sample(self, now: f64) -> Point {
        let u = if self.seconds > 0.0 {
            ((now - self.began) / self.seconds).clamp(0.0, 1.0)
        } else {
            1.0
        };
        Point {
            x: self.x + (self.to_x - self.x) * u,
            y: self.y + (self.to_y - self.y) * u - 4.0 * self.height * u * (1.0 - u),
        }
    }

    // stage[width, height, side], ledge[midX, top] or a negative top for free travel.
    pub fn stage(
        start: Point,
        stage: [f64; 3],
        ledge: Point,
        kind: u32,
        began: f64,
        turn: bool,
    ) -> Self {
        let [w, h, side] = stage;
        let left = start.x > w * 0.65 || (start.x > w * 0.35 && turn);
        let dx = side * if left { -1.2 } else { 1.2 };
        let mut path = Self {
            x: start.x,
            y: start.y,
            to_x: (start.x + dx).max(side / 2.0).min(w - side / 2.0),
            to_y: start.y,
            began,
            seconds: match kind {
                1 => 1.2,
                2 | 3 => 0.9,
                _ => 2.7,
            },
            height: if kind == 2 { side * 0.65 } else { 0.0 },
        };
        if kind == 3 {
            path.to_x = start.x;
            path.to_y = h - 85.0 - side / 2.0;
            path.height = side * 0.4;
        } else if ledge.y >= 0.0 {
            path.to_x = ledge.x;
            path.to_y = ledge.y - side * 0.34;
        }
        path
    }
}

// One buffer per renderer instance. No allocation, serialization or IPC inside a tick.
#[cfg(target_arch = "wasm32")]
mod renderer {
    use super::advance;
    use std::cell::Cell;
    thread_local! { static FRAME: Cell<[f64;6]> = const {Cell::new([0.0;6])}; }
    fn emit(x: f64, y: f64, vx: f64, vy: f64, a: f64, b: f64) {
        FRAME.with(|out| out.set([x, y, vx, vy, a, b]));
    }
    #[no_mangle]
    pub extern "C" fn frame_ptr() -> *mut [f64; 6] {
        FRAME.with(|v| v.as_ptr())
    }

    #[no_mangle]
    pub extern "C" fn step_scale(dt: f64, external: bool) -> f64 {
        if external && dt > 0.0 {
            (dt * 60.0).clamp(0.4, 3.0)
        } else {
            1.0
        }
    }
    #[no_mangle]
    pub extern "C" fn travel(pos: f64, speed: f64, positive: bool, step: f64) -> f64 {
        advance(pos, if positive { speed } else { -speed }, step)
    }
    #[no_mangle]
    pub extern "C" fn speed(walk: f64, mode: u32, race: f64) -> f64 {
        if race > 0.0 && mode > 0 {
            race
        } else {
            walk * match mode {
                1 => 1.6,
                2 => 2.15,
                _ => 1.0,
            }
        }
    }
    #[no_mangle]
    pub extern "C" fn stride_speed(width: f64, mode: u32, pace: f64) -> f64 {
        let ratio = match mode {
            0 => 0.6,
            1 => 1.4 / 0.67,
            _ => 1.4 / 0.5,
        };
        width * ratio * pace.clamp(0.0, 3.0)
    }
    #[no_mangle]
    pub extern "C" fn stride(
        x: f64,
        positive: bool,
        velocity: f64,
        dt: f64,
        left: f64,
        right: f64,
        width: f64,
        remaining: f64,
        held: bool,
    ) {
        let dx = (velocity * dt).min(if held {
            f64::INFINITY
        } else {
            remaining * width
        });
        let x = travel(x, dx, positive, 1.0).max(left).min(right);
        let remaining = if held {
            remaining
        } else {
            remaining - dx / width
        };
        let wall = if positive { x >= right } else { x <= left };
        emit(x, remaining, 0.0, 0.0, wall as u8 as f64, 0.0);
    }
    #[no_mangle]
    pub extern "C" fn ledge(x: f64, y: f64, tx: f64, ty: f64, g: f64) {
        let g = g.max(0.2);
        let vy = -(2.0 * g * ((y - ty).max(40.0) + 32.0))
            .sqrt()
            .clamp(7.2, 18.5);
        let vx = ((tx - x) / (-vy / g).max(10.0)).clamp(-14.0, 14.0);
        emit(tx, ty, vx, vy, 0.0, 0.0);
    }
    #[no_mangle]
    pub extern "C" fn high_jump(floor: f64, ceiling: f64, gravity: f64) -> f64 {
        -(2.0 * gravity.max(0.3) * ((floor - ceiling).max(140.0) * 0.8)).sqrt()
    }
    #[no_mangle]
    pub extern "C" fn intercept(
        x: f64,
        y: f64,
        vy: f64,
        width: f64,
        left: f64,
        right: f64,
        ceiling: f64,
        tx: f64,
        ty: f64,
        top: bool,
    ) -> bool {
        let reached = top && y <= ceiling + 4.0;
        let close = (x - tx).abs() <= (0.85 * width).max(44.0)
            && y >= ty - 10.0
            && y <= ty + 18.0
            && vy >= -2.5;
        if reached || close {
            emit(
                tx.min(right).max(left),
                if reached { ceiling } else { ty },
                0.0,
                0.0,
                0.0,
                0.0,
            );
        }
        reached || close
    }
    #[no_mangle]
    pub extern "C" fn toss(dx: f64, dy: f64, ms: f64, held: bool) {
        let scale = if ms > 10.0 { 50.0 / ms } else { 0.0 };
        let vx = (dx * scale).clamp(-16.0, 16.0);
        let vy = (dy * scale).clamp(-18.0, 16.0);
        emit(
            0.0,
            0.0,
            vx,
            vy,
            (held || vx.hypot(vy) < 4.0) as u8 as f64,
            0.0,
        );
    }
    #[no_mangle]
    pub extern "C" fn air(
        x: f64,
        y: f64,
        vx: f64,
        vy: f64,
        gravity: f64,
        dt: f64,
        scale: f64,
        ceiling: f64,
        mode: u32,
        elapsed: f64,
    ) {
        let (factor, limit) = match mode {
            1 => (0.14, 1.85),
            2 => (0.28, 3.0),
            3 => (0.28, 3.8),
            _ => (1.0, f64::INFINITY),
        };
        let mut vy = advance(vy, gravity * factor, dt).min(limit);
        let vx = if mode == 1 {
            (elapsed * 0.004).sin() * 1.15
        } else {
            vx
        };
        // The desktop's original size is 0.5. Scale downward travel after
        // limiting velocity so gravity and rebound speed stay size-independent.
        let descent = if scale <= 0.5 || vy <= 0.0 {
            1.0
        } else if mode != 0 {
            scale * 2.0
        } else {
            (scale * 2.0).sqrt()
        };
        let y = y + vy * dt * descent;
        if y < ceiling && vy < 0.0 {
            vy = 0.0
        }
        emit(advance(x, vx, dt), y.max(ceiling), vx, vy, 0.0, 0.0);
    }
    #[no_mangle]
    pub extern "C" fn impact(
        x: f64,
        y: f64,
        vx: f64,
        vy: f64,
        left: f64,
        right: f64,
        floor: f64,
        bounce: f64,
        grab: bool,
        stop: bool,
    ) {
        let wall = x <= left || x >= right;
        let land = y >= floor;
        let mut vx = if wall && !grab { -vx * bounce } else { vx };
        let mut vy = vy;
        if land && !(wall && grab) {
            if stop || vy.abs() <= 3.0 {
                vx = 0.0;
                vy = 0.0;
            } else {
                vy *= -bounce;
            }
        }
        emit(
            x.max(left).min(right),
            y.min(floor),
            vx,
            vy,
            wall as u8 as f64,
            land as u8 as f64,
        );
    }
    #[no_mangle]
    pub extern "C" fn neighbor(dx: f64, va: f64, vb: f64, width: f64, chance: f64) -> i32 {
        let closing = va - vb;
        let edge = width * 0.24;
        if closing <= 1.0 || dx > edge + closing * 0.23 {
            return 0;
        }
        let outcome = if va > 0.0 && vb < 0.0 && chance < 0.74 {
            if dx <= edge + closing * 0.08 {
                2
            } else {
                3
            }
        } else {
            1
        };
        emit(
            0.0,
            0.0,
            0.0,
            0.0,
            (va.abs() >= vb.abs()) as u8 as f64,
            (chance < 0.42) as u8 as f64,
        );
        outcome
    }
    #[no_mangle]
    pub extern "C" fn pass_jump(
        px: f64,
        py: f64,
        w: f64,
        h: f64,
        dir: f64,
        va: f64,
        vb: f64,
        qx: f64,
        qw: f64,
        qh: f64,
        left: f64,
        right: f64,
        ceiling: f64,
        floor: f64,
    ) -> bool {
        let lift = qh * 1.15 + h * 0.26;
        let target = qx + qw * 0.5 + dir * (w + qw) * 0.43 - w * 0.5;
        let distance = dir * (target - px);
        if distance < w * 0.42
            || target < left
            || target > right
            || py - lift < ceiling
            || (floor - py).abs() > 3.0
        {
            return false;
        }
        let seconds = (distance / (va.abs() * 1.4)).clamp(0.45, 0.92);
        if dir * vb > 0.0 && distance / seconds <= vb.abs() * 1.25 {
            return false;
        }
        emit(
            target,
            lift,
            dir * distance / seconds / 60.0,
            0.0,
            seconds,
            0.0,
        );
        true
    }
    #[no_mangle]
    pub extern "C" fn pass_frame(
        start: f64,
        end: f64,
        floor: f64,
        height: f64,
        time: f64,
        seconds: f64,
    ) {
        let u = (time / seconds).min(1.0);
        let point = super::Path {
            x: start,
            y: floor,
            to_x: end,
            to_y: floor,
            began: 0.0,
            height,
            seconds,
        }
        .sample(time);
        emit(
            point.x,
            point.y,
            0.0,
            (8.0 * u - 4.0) * height / (seconds * 60.0),
            u,
            0.0,
        )
    }
    #[no_mangle]
    pub extern "C" fn follow_pace(
        lead: f64,
        tail: f64,
        right: bool,
        width: f64,
        left_wall: f64,
        right_wall: f64,
    ) -> i32 {
        let distance = (lead - tail) * if right { 1.0 } else { -1.0 };
        let space = if right {
            right_wall - lead
        } else {
            lead - left_wall
        };
        if distance > width * 3.8 || space < width * 0.5 {
            -1
        } else if distance > width * 1.6 {
            2
        } else if distance < width * 0.85 {
            0
        } else {
            1
        }
    }
    #[no_mangle]
    pub extern "C" fn pair_delta(
        mode: u32,
        dir: f64,
        u: f64,
        width: f64,
        left: f64,
        right: f64,
    ) -> f64 {
        let progress = u.clamp(0.0, 1.0);
        let offset = match mode {
            1 => dir * 1.9 * progress,
            2 => 0.26 * (4.0 * std::f64::consts::PI * progress).sin(),
            _ => 0.0,
        };
        (width * offset).min(right).max(left)
    }
    #[no_mangle]
    pub extern "C" fn stack_offset(height: f64) -> f64 {
        (height * 0.72).round().max(24.0)
    }
    #[no_mangle]
    pub extern "C" fn ride(
        x: f64,
        y: f64,
        offset: f64,
        t: f64,
        tier: f64,
        left: f64,
        right: f64,
        ceiling: f64,
    ) {
        let sway = (t * 0.005 + tier * 1.1).sin() * (1.8 * tier);
        emit(
            (x + sway).min(right).max(left),
            (y - offset).max(ceiling),
            0.0,
            0.0,
            0.0,
            0.0,
        );
    }
    #[no_mangle]
    pub extern "C" fn ground(x: f64, vx: f64, friction: f64) {
        let vx = vx * friction;
        emit(x + vx, 0.0, vx, 0.0, 0.0, 0.0);
    }
    #[no_mangle]
    pub extern "C" fn floor_step(y: f64, floor: f64, can_fall: bool, settle: bool) {
        let drop = can_fall && floor - y > 18.0;
        let y = if y > floor {
            (y - ((y - floor) * 0.28).ceil().max(3.0)).max(floor)
        } else if !drop && settle {
            (y + 4.0).min(floor)
        } else {
            y
        };
        emit(0.0, y, 0.0, 0.0, drop as u8 as f64, 0.0);
    }
    #[no_mangle]
    pub extern "C" fn launch_time(dx: f64, dy: f64, width: f64) -> f64 {
        (0.32 + dx.hypot(dy) / (width * 5.0).max(410.0)).clamp(0.36, 1.65)
    }
    #[no_mangle]
    pub extern "C" fn approach(x: f64, gap: f64, width: f64, speed: f64, dt: f64) {
        let step = (width * 0.6).max(speed) * dt;
        let x = x + gap.signum() * step.min((gap.abs() - width * 0.57).max(0.0));
        emit(
            x,
            0.0,
            0.0,
            0.0,
            (gap.abs() <= width * 0.6 + step) as u8 as f64,
            0.0,
        );
    }
    #[no_mangle]
    pub extern "C" fn transfer(
        x: f64,
        y: f64,
        tx: f64,
        ty: f64,
        u: f64,
        h: f64,
        ceiling: f64,
        mantle: bool,
    ) {
        let eased = u * u * (3.0 - 2.0 * u);
        let arc = if mantle {
            h * 0.16
        } else {
            (h * 0.38 + (ty - y).abs() * 0.36).max(22.0).min(h * 1.55)
        };
        let low = if mantle {
            ty.min(ceiling)
        } else {
            ty.min(ceiling).min(y)
        };
        let falling = !mantle && ty - y > 4.0 * arc * (1.0 - 2.0 * u) && u < 0.9;
        let point = super::Path {
            x,
            y,
            to_x: tx,
            to_y: ty,
            began: 0.0,
            seconds: 1.0,
            height: arc,
        }
        .sample(u);
        let py = if mantle {
            y + (ty - y) * eased - 4.0 * arc * u * (1.0 - u)
        } else {
            point.y
        };
        emit(
            x + (tx - x) * eased,
            py.max(low),
            0.0,
            0.0,
            falling as u8 as f64,
            0.0,
        );
    }
    #[no_mangle]
    pub extern "C" fn climb(y: f64, goal: f64, hang: bool, h: f64, pace: f64, dt: f64) {
        let lip = goal + if hang { 0.15 } else { 0.54 } * h;
        let step = h * 0.86 * pace.clamp(0.6, 1.6) * dt;
        let y = y + (lip - y).max(-step).min(step);
        emit(0.0, y, 0.0, 0.0, ((y - lip).abs() < 0.5) as u8 as f64, 0.0);
    }
    #[no_mangle]
    pub extern "C" fn front_start(
        room: f64,
        height: f64,
        gravity: f64,
        above: f64,
        mode: u32,
        floating: bool,
    ) {
        let drop = match mode {
            1 => room * 0.8,
            2 if above > 5.0 => above,
            2 => room * 0.77,
            _ => (room * 0.85).min(height * 0.91),
        };
        let down = if mode == 3 {
            0.0
        } else if floating {
            (drop / 180.0 + 0.08).max(0.5)
        } else {
            (2.0 * drop / (gravity.max(0.3) * 2600.0))
                .sqrt()
                .clamp(0.31, 0.87)
        };
        emit(drop, down, 0.0, 0.0, 0.0, 0.0);
    }
    #[no_mangle]
    pub extern "C" fn front(
        t: f64,
        up: f64,
        down: f64,
        drop: f64,
        floating: bool,
        floor: f64,
        ceiling: f64,
        from: f64,
        dt: f64,
    ) {
        let (y, phase) = if t < up {
            let u = ((t - 0.16) / (up - 0.16)).clamp(0.0, 1.0);
            (floor - drop * u * (2.0 - u), 0.0)
        } else if t < up + down {
            let elapsed = t - up;
            let progress = if floating {
                (if elapsed < 0.16 {
                    elapsed * elapsed / 0.32
                } else {
                    elapsed - 0.08
                }) / (down - 0.08)
            } else {
                (elapsed / down).powi(2)
            };
            (floor - drop * (1.0 - progress), 1.0)
        } else {
            (floor, if t >= up + down + 0.42 { 3.0 } else { 2.0 })
        };
        let y = y.max(ceiling).min(floor);
        let vy = if phase >= 2.0 || dt <= 0.0 {
            0.0
        } else {
            (y - from) / (dt * 60.0)
        };
        emit(0.0, y, 0.0, vy, phase, 0.0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn stage_arc_and_ledge_contact() {
        let path = Path::stage(
            Point { x: 110., y: 520. },
            [390., 844., 80.],
            Point { x: 220., y: 300. },
            2,
            8.0,
            false,
        );
        assert_eq!(path.sample(0.).x, 110.);
        assert!(path.sample(8.45).y < 400.);
        assert_eq!(path.sample(20.).y, 300. - 80. * 0.34);
        assert_eq!(path.sample(20.).x, 220.);
    }
}
