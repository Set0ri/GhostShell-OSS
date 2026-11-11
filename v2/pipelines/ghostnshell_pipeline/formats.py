"""
GhostNShell 2.0 Pipeline SDK — Pure-Stdlib RGBA FrameBuffer, PNG & GIF89a Codecs.

Provides zero-dependency binary readers and writers for 8-bit RGBA PNG images
and multi-frame animated GIF89a streams with transparency and per-frame timing.
"""

from __future__ import annotations

import json
import math
import struct
import zlib
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple, Union

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"
GIF87A_SIGNATURE = b"GIF87a"
GIF89A_SIGNATURE = b"GIF89a"

VALID_AURA_STATES: Tuple[str, ...] = ("None", "Glow", "Charged", "Supercharged")


@dataclass
class ActionVisualHook:
    """
    JSON-extensible Living Light visual, spring, shadow, and audio hook metadata.
    Matches `ghostnshell_anim::living_light::ActionVisualHook` 1:1 across all 5 pipeline formats.
    """

    action_id: str
    aura_state: str = "Glow"
    aura_color_override: Optional[List[float]] = None
    spring_impulse: float = 0.15
    contact_shadow_scale: float = 1.0
    emit_particles: bool = False
    sound_tag: Optional[str] = None
    shader_preset: Optional[str] = None

    def __post_init__(self) -> None:
        self.action_id = str(self.action_id or "idle").strip() or "idle"
        if self.aura_state not in VALID_AURA_STATES:
            raise ValueError(
                f"Invalid aura_state {self.aura_state!r}; expected one of {VALID_AURA_STATES}"
            )
        if self.aura_color_override is not None:
            if len(self.aura_color_override) != 4:
                raise ValueError("aura_color_override must have exactly 4 RGBA components")
            vals = [float(v) for v in self.aura_color_override]
            if any(v > 1.0 for v in vals):
                vals = [max(0.0, min(1.0, v / 255.0)) for v in vals]
            else:
                vals = [max(0.0, min(1.0, v)) for v in vals]
            self.aura_color_override = [round(v, 4) for v in vals]
        self.spring_impulse = float(self.spring_impulse)
        self.contact_shadow_scale = max(0.0, float(self.contact_shadow_scale))
        self.emit_particles = bool(self.emit_particles)

    def to_dict(self) -> Dict[str, Any]:
        return {
            "action_id": self.action_id,
            "aura_state": self.aura_state,
            "aura_color_override": list(self.aura_color_override)
            if self.aura_color_override is not None
            else None,
            "spring_impulse": round(self.spring_impulse, 4),
            "contact_shadow_scale": round(self.contact_shadow_scale, 4),
            "emit_particles": self.emit_particles,
            "sound_tag": self.sound_tag,
            "shader_preset": self.shader_preset,
        }

    def to_json(self, indent: Optional[int] = None) -> str:
        return json.dumps(self.to_dict(), indent=indent)

    @classmethod
    def from_dict(cls, data: Dict[str, Any], default_action_id: str = "idle") -> "ActionVisualHook":
        return cls(
            action_id=str(data.get("action_id") or default_action_id),
            aura_state=str(data.get("aura_state") or "Glow"),
            aura_color_override=data.get("aura_color_override"),
            spring_impulse=float(data.get("spring_impulse", 0.15)),
            contact_shadow_scale=float(data.get("contact_shadow_scale", 1.0)),
            emit_particles=bool(data.get("emit_particles", False)),
            sound_tag=data.get("sound_tag"),
            shader_preset=data.get("shader_preset"),
        )

    @classmethod
    def from_json(cls, raw: str, default_action_id: str = "idle") -> "ActionVisualHook":
        parsed = json.loads(raw)
        if not isinstance(parsed, dict):
            raise ValueError("ActionVisualHook JSON must decode to an object")
        return cls.from_dict(parsed, default_action_id=default_action_id)

    @classmethod
    def coerce(
        cls,
        value: Optional[Union["ActionVisualHook", Dict[str, Any], str]],
        default_action_id: str = "idle",
    ) -> Optional["ActionVisualHook"]:
        if value is None:
            return None
        if isinstance(value, cls):
            return value
        if isinstance(value, str):
            return cls.from_json(value, default_action_id=default_action_id)
        if isinstance(value, dict):
            return cls.from_dict(value, default_action_id=default_action_id)
        raise TypeError(f"Unsupported ActionVisualHook value type: {type(value)!r}")


@dataclass
class FrameBuffer:
    """In-memory 8-bit RGBA sprite frame with timing and ground-anchor metadata."""

    width: int
    height: int
    pixels: bytearray
    delay_ms: int = 80
    anchor_x: Optional[int] = None
    anchor_y: Optional[int] = None

    def __post_init__(self) -> None:
        if self.width <= 0 or self.height <= 0:
            raise ValueError(f"FrameBuffer dimensions must be positive, got {self.width}x{self.height}")
        expected = self.width * self.height * 4
        if len(self.pixels) != expected:
            raise ValueError(f"FrameBuffer pixel byte length {len(self.pixels)} != expected {expected}")
        if self.anchor_x is None:
            self.anchor_x = self.width // 2
        if self.anchor_y is None:
            self.anchor_y = int(round(self.height * (236.0 / 256.0)))

    @classmethod
    def blank(
        cls,
        width: int,
        height: int,
        delay_ms: int = 80,
        anchor_x: Optional[int] = None,
        anchor_y: Optional[int] = None,
    ) -> "FrameBuffer":
        return cls(
            width=width,
            height=height,
            pixels=bytearray(width * height * 4),
            delay_ms=delay_ms,
            anchor_x=anchor_x,
            anchor_y=anchor_y,
        )

    def clone(self) -> "FrameBuffer":
        return FrameBuffer(
            width=self.width,
            height=self.height,
            pixels=bytearray(self.pixels),
            delay_ms=self.delay_ms,
            anchor_x=self.anchor_x,
            anchor_y=self.anchor_y,
        )

    def get_pixel(self, x: int, y: int) -> Tuple[int, int, int, int]:
        if x < 0 or x >= self.width or y < 0 or y >= self.height:
            return (0, 0, 0, 0)
        idx = (y * self.width + x) * 4
        return (self.pixels[idx], self.pixels[idx + 1], self.pixels[idx + 2], self.pixels[idx + 3])

    def set_pixel(self, x: int, y: int, rgba: Tuple[int, int, int, int]) -> None:
        if x < 0 or x >= self.width or y < 0 or y >= self.height:
            return
        idx = (y * self.width + x) * 4
        self.pixels[idx] = max(0, min(255, int(rgba[0])))
        self.pixels[idx + 1] = max(0, min(255, int(rgba[1])))
        self.pixels[idx + 2] = max(0, min(255, int(rgba[2])))
        self.pixels[idx + 3] = max(0, min(255, int(rgba[3])))

    def blend_pixel(self, x: int, y: int, src: Tuple[int, int, int, int]) -> None:
        """Porter-Duff source-over alpha blend at (x, y)."""
        if x < 0 or x >= self.width or y < 0 or y >= self.height:
            return
        sa = src[3]
        if sa <= 0:
            return
        idx = (y * self.width + x) * 4
        if sa >= 255:
            self.pixels[idx] = src[0]
            self.pixels[idx + 1] = src[1]
            self.pixels[idx + 2] = src[2]
            self.pixels[idx + 3] = 255
            return
        da = self.pixels[idx + 3]
        if da == 0:
            self.pixels[idx] = src[0]
            self.pixels[idx + 1] = src[1]
            self.pixels[idx + 2] = src[2]
            self.pixels[idx + 3] = sa
            return
        sa_f = sa / 255.0
        da_f = da / 255.0
        out_a = sa_f + da_f * (1.0 - sa_f)
        if out_a <= 1e-6:
            return
        r = int(round((src[0] * sa_f + self.pixels[idx] * da_f * (1.0 - sa_f)) / out_a))
        g = int(round((src[1] * sa_f + self.pixels[idx + 1] * da_f * (1.0 - sa_f)) / out_a))
        b = int(round((src[2] * sa_f + self.pixels[idx + 2] * da_f * (1.0 - sa_f)) / out_a))
        self.pixels[idx] = max(0, min(255, r))
        self.pixels[idx + 1] = max(0, min(255, g))
        self.pixels[idx + 2] = max(0, min(255, b))
        self.pixels[idx + 3] = max(0, min(255, int(round(out_a * 255.0))))

    def fill_rect(self, x0: int, y0: int, w: int, h: int, rgba: Tuple[int, int, int, int]) -> None:
        for y in range(max(0, y0), min(self.height, y0 + h)):
            for x in range(max(0, x0), min(self.width, x0 + w)):
                self.blend_pixel(x, y, rgba)

    def fill_ellipse(self, cx: float, cy: float, rx: float, ry: float, rgba: Tuple[int, int, int, int]) -> None:
        if rx <= 0 or ry <= 0:
            return
        x_min = max(0, int(math.floor(cx - rx - 1)))
        x_max = min(self.width - 1, int(math.ceil(cx + rx + 1)))
        y_min = max(0, int(math.floor(cy - ry - 1)))
        y_max = min(self.height - 1, int(math.ceil(cy + ry + 1)))
        for y in range(y_min, y_max + 1):
            dy = (y + 0.5 - cy) / ry
            for x in range(x_min, x_max + 1):
                dx = (x + 0.5 - cx) / rx
                d2 = dx * dx + dy * dy
                if d2 <= 1.0:
                    self.blend_pixel(x, y, rgba)

    def fill_circle(self, cx: float, cy: float, r: float, rgba: Tuple[int, int, int, int]) -> None:
        self.fill_ellipse(cx, cy, r, r, rgba)

    def draw_capsule(
        self,
        x0: float,
        y0: float,
        x1: float,
        y1: float,
        radius: float,
        rgba: Tuple[int, int, int, int],
    ) -> None:
        steps = max(1, int(math.hypot(x1 - x0, y1 - y0) * 2.0))
        for s in range(steps + 1):
            t = s / steps
            px = x0 + (x1 - x0) * t
            py = y0 + (y1 - y0) * t
            self.fill_circle(px, py, radius, rgba)

    def blit(self, src: "FrameBuffer", dst_x: int, dst_y: int) -> None:
        for sy in range(src.height):
            dy = dst_y + sy
            if dy < 0 or dy >= self.height:
                continue
            for sx in range(src.width):
                dx = dst_x + sx
                if dx < 0 or dx >= self.width:
                    continue
                sidx = (sy * src.width + sx) * 4
                sa = src.pixels[sidx + 3]
                if sa > 0:
                    self.blend_pixel(
                        dx,
                        dy,
                        (src.pixels[sidx], src.pixels[sidx + 1], src.pixels[sidx + 2], sa),
                    )

    def bounding_box(self, alpha_threshold: int = 8) -> Optional[Tuple[int, int, int, int]]:
        """Returns (min_x, min_y, max_x, max_y) inclusive of pixels with alpha >= threshold."""
        min_x = self.width
        min_y = self.height
        max_x = -1
        max_y = -1
        w = self.width
        px = self.pixels
        for y in range(self.height):
            row_off = y * w * 4
            for x in range(w):
                if px[row_off + x * 4 + 3] >= alpha_threshold:
                    if x < min_x:
                        min_x = x
                    if x > max_x:
                        max_x = x
                    if y < min_y:
                        min_y = y
                    if y > max_y:
                        max_y = y
        if max_x < min_x:
            return None
        return (min_x, min_y, max_x, max_y)

    def bottom_baseline_y(self, alpha_threshold: int = 16) -> Optional[int]:
        bbox = self.bounding_box(alpha_threshold=alpha_threshold)
        return bbox[3] if bbox is not None else None

    def centroid(self, alpha_threshold: int = 16) -> Optional[Tuple[float, float]]:
        total_w = 0.0
        sum_x = 0.0
        sum_y = 0.0
        w = self.width
        px = self.pixels
        for y in range(self.height):
            row_off = y * w * 4
            for x in range(w):
                a = px[row_off + x * 4 + 3]
                if a >= alpha_threshold:
                    wf = float(a)
                    total_w += wf
                    sum_x += x * wf
                    sum_y += y * wf
        if total_w <= 0.0:
            return None
        return (sum_x / total_w, sum_y / total_w)


# =============================================================================
# Pure-Stdlib PNG Codec (8-bit RGBA)
# =============================================================================

def _png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
    return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)


def encode_png_rgba(frame: FrameBuffer) -> bytes:
    """Encodes an RGBA FrameBuffer into a valid PNG binary byte string."""
    ihdr = struct.pack(">IIBBBBB", frame.width, frame.height, 8, 6, 0, 0, 0)
    stride = frame.width * 4
    raw_scanlines = bytearray((stride + 1) * frame.height)
    out_pos = 0
    for y in range(frame.height):
        raw_scanlines[out_pos] = 0  # Filter type 0 (None)
        out_pos += 1
        src_start = y * stride
        raw_scanlines[out_pos : out_pos + stride] = frame.pixels[src_start : src_start + stride]
        out_pos += stride

    compressed = zlib.compress(bytes(raw_scanlines), level=6)
    return (
        PNG_SIGNATURE
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", compressed)
        + _png_chunk(b"IEND", b"")
    )


def _paeth_predictor(a: int, b: int, c: int) -> int:
    p = a + b - c
    pa = abs(p - a)
    pb = abs(p - b)
    pc = abs(p - c)
    if pa <= pb and pa <= pc:
        return a
    if pb <= pc:
        return b
    return c


def decode_png_rgba(data: bytes) -> FrameBuffer:
    """Decodes an 8-bit PNG byte buffer into an RGBA FrameBuffer."""
    if len(data) < 8 or data[:8] != PNG_SIGNATURE:
        raise ValueError("Invalid PNG signature")

    pos = 8
    width = 0
    height = 0
    bit_depth = 0
    color_type = 0
    interlace = 0
    palette: List[Tuple[int, int, int]] = []
    trns: bytes = b""
    idat_parts: List[bytes] = []

    while pos + 8 <= len(data):
        length = struct.unpack(">I", data[pos : pos + 4])[0]
        ctype = data[pos + 4 : pos + 8]
        pos += 8
        if pos + length + 4 > len(data):
            raise ValueError(f"Truncated PNG chunk {ctype!r}")
        chunk_data = data[pos : pos + length]
        expected_crc = struct.unpack(">I", data[pos + length : pos + length + 4])[0]
        actual_crc = zlib.crc32(ctype + chunk_data) & 0xFFFFFFFF
        if actual_crc != expected_crc:
            raise ValueError(f"PNG CRC mismatch in chunk {ctype!r}")
        pos += length + 4

        if ctype == b"IHDR":
            width, height, bit_depth, color_type, _comp, _filt, interlace = struct.unpack(
                ">IIBBBBB", chunk_data[:13]
            )
        elif ctype == b"PLTE":
            for i in range(0, len(chunk_data), 3):
                if i + 3 <= len(chunk_data):
                    palette.append((chunk_data[i], chunk_data[i + 1], chunk_data[i + 2]))
        elif ctype == b"tRNS":
            trns = chunk_data
        elif ctype == b"IDAT":
            idat_parts.append(chunk_data)
        elif ctype == b"IEND":
            break

    if width <= 0 or height <= 0:
        raise ValueError("Missing or invalid PNG IHDR")

    if bit_depth != 8 or interlace != 0 or color_type not in (2, 3, 6):
        # Optional Pillow fallback for exotic 16-bit or Adam7 interlaced PNGs
        try:
            import io
            from PIL import Image  # type: ignore

            with Image.open(io.BytesIO(data)) as im:
                rgba_im = im.convert("RGBA")
                return FrameBuffer(width=rgba_im.width, height=rgba_im.height, pixels=bytearray(rgba_im.tobytes()))
        except Exception as exc:
            raise ValueError(
                f"Unsupported PNG mode bit_depth={bit_depth}, color_type={color_type}, interlace={interlace}"
            ) from exc

    bpp = {2: 3, 3: 1, 6: 4}[color_type]
    stride = width * bpp
    decompressed = zlib.decompress(b"".join(idat_parts))
    expected_len = (stride + 1) * height
    if len(decompressed) < expected_len:
        raise ValueError("Truncated decompressed PNG scanlines")

    recon = bytearray(stride * height)
    for y in range(height):
        f_type = decompressed[y * (stride + 1)]
        row_in_off = y * (stride + 1) + 1
        row_out_off = y * stride
        prev_out_off = (y - 1) * stride

        for i in range(stride):
            raw_b = decompressed[row_in_off + i]
            left = recon[row_out_off + i - bpp] if i >= bpp else 0
            up = recon[prev_out_off + i] if y > 0 else 0
            up_left = recon[prev_out_off + i - bpp] if (y > 0 and i >= bpp) else 0

            if f_type == 0:
                val = raw_b
            elif f_type == 1:
                val = (raw_b + left) & 0xFF
            elif f_type == 2:
                val = (raw_b + up) & 0xFF
            elif f_type == 3:
                val = (raw_b + ((left + up) >> 1)) & 0xFF
            elif f_type == 4:
                val = (raw_b + _paeth_predictor(left, up, up_left)) & 0xFF
            else:
                raise ValueError(f"Invalid PNG scanline filter {f_type}")
            recon[row_out_off + i] = val

    if color_type == 6:
        return FrameBuffer(width=width, height=height, pixels=recon)

    rgba = bytearray(width * height * 4)
    if color_type == 2:
        for p in range(width * height):
            rgba[p * 4] = recon[p * 3]
            rgba[p * 4 + 1] = recon[p * 3 + 1]
            rgba[p * 4 + 2] = recon[p * 3 + 2]
            rgba[p * 4 + 3] = 255
    elif color_type == 3:
        for p in range(width * height):
            idx = recon[p]
            r, g, b = palette[idx] if idx < len(palette) else (0, 0, 0)
            a = trns[idx] if idx < len(trns) else 255
            rgba[p * 4] = r
            rgba[p * 4 + 1] = g
            rgba[p * 4 + 2] = b
            rgba[p * 4 + 3] = a

    return FrameBuffer(width=width, height=height, pixels=rgba)


def write_png(frame: FrameBuffer, path: Path | str) -> Path:
    out_path = Path(path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(encode_png_rgba(frame))
    return out_path


def read_png(path: Path | str) -> FrameBuffer:
    return decode_png_rgba(Path(path).read_bytes())


# =============================================================================
# Pure-Stdlib GIF89a Multi-Frame Codec (LZW + Transparency + Timing)
# =============================================================================

def _lzw_encode_8bit(indices: bytes) -> bytes:
    """Encodes 8-bit palette indices with GIF variable-width LZW (min_code_size=8)."""
    min_code_size = 8
    clear_code = 256
    eoi_code = 257

    bit_buffer = 0
    bit_count = 0
    raw_bytes = bytearray()

    def emit(code: int, width: int) -> None:
        nonlocal bit_buffer, bit_count
        bit_buffer |= (code & ((1 << width) - 1)) << bit_count
        bit_count += width
        while bit_count >= 8:
            raw_bytes.append(bit_buffer & 0xFF)
            bit_buffer >>= 8
            bit_count -= 8

    code_size = min_code_size + 1
    next_code = 258
    dictionary: dict[bytes, int] = {bytes([i]): i for i in range(256)}
    emit(clear_code, code_size)

    if len(indices) > 0:
        w = bytes([indices[0]])
        for b in indices[1:]:
            k = bytes([b])
            wk = w + k
            if wk in dictionary:
                w = wk
            else:
                emit(dictionary[w], code_size)
                if next_code < 4096:
                    dictionary[wk] = next_code
                    next_code += 1
                    if next_code > (1 << code_size) and code_size < 12:
                        code_size += 1
                else:
                    emit(clear_code, code_size)
                    dictionary = {bytes([i]): i for i in range(256)}
                    code_size = min_code_size + 1
                    next_code = 258
                w = k
        emit(dictionary[w], code_size)

    emit(eoi_code, code_size)
    if bit_count > 0:
        raw_bytes.append(bit_buffer & 0xFF)

    # Packetize into <=255-byte GIF sub-blocks
    blocks = bytearray([min_code_size])
    for pos in range(0, len(raw_bytes), 255):
        chunk = raw_bytes[pos : pos + 255]
        blocks.append(len(chunk))
        blocks.extend(chunk)
    blocks.append(0)  # Block terminator
    return bytes(blocks)


def _lzw_decode(min_code_size: int, compressed_stream: bytes, expected_pixels: int) -> bytearray:
    clear_code = 1 << min_code_size
    eoi_code = clear_code + 1

    def reset_table() -> Tuple[List[bytes], int]:
        tbl = [bytes([i]) for i in range(clear_code)] + [b"", b""]
        return tbl, min_code_size + 1

    table, code_size = reset_table()
    bit_pos = 0
    total_bits = len(compressed_stream) * 8
    out = bytearray()
    prev_seq: Optional[bytes] = None

    while bit_pos + code_size <= total_bits and len(out) < expected_pixels:
        code = 0
        for b in range(code_size):
            byte_idx = (bit_pos + b) >> 3
            bit_idx = (bit_pos + b) & 7
            if compressed_stream[byte_idx] & (1 << bit_idx):
                code |= 1 << b
        bit_pos += code_size

        if code == clear_code:
            table, code_size = reset_table()
            prev_seq = None
            continue
        if code == eoi_code:
            break

        if code < len(table):
            entry = table[code]
        elif code == len(table) and prev_seq is not None:
            entry = prev_seq + prev_seq[:1]
        else:
            break

        out.extend(entry)
        if prev_seq is not None and len(table) < 4096:
            table.append(prev_seq + entry[:1])
            if len(table) == (1 << code_size) and code_size < 12:
                code_size += 1
        prev_seq = entry

    if len(out) < expected_pixels:
        out.extend(b"\x00" * (expected_pixels - len(out)))
    return out[:expected_pixels]


def _build_global_palette(frames: Sequence[FrameBuffer]) -> Tuple[bytes, List[bytes]]:
    """Quantizes RGBA frames to a 256-entry RGB palette with index 255 reserved for transparency."""
    unique_colors: dict[Tuple[int, int, int], int] = {}
    for fr in frames:
        px = fr.pixels
        for i in range(0, len(px), 4):
            if px[i + 3] >= 128:
                rgb = (px[i], px[i + 1], px[i + 2])
                if rgb not in unique_colors and len(unique_colors) < 255:
                    unique_colors[rgb] = len(unique_colors)

    use_exact = True
    for fr in frames:
        px = fr.pixels
        for i in range(0, len(px), 4):
            if px[i + 3] >= 128 and (px[i], px[i + 1], px[i + 2]) not in unique_colors:
                use_exact = False
                break
        if not use_exact:
            break

    palette_rgb = bytearray(256 * 3)
    indexed_frames: List[bytes] = []

    if use_exact:
        for (r, g, b), idx in unique_colors.items():
            palette_rgb[idx * 3] = r
            palette_rgb[idx * 3 + 1] = g
            palette_rgb[idx * 3 + 2] = b
        for fr in frames:
            px = fr.pixels
            indices = bytearray(fr.width * fr.height)
            for p in range(fr.width * fr.height):
                if px[p * 4 + 3] < 128:
                    indices[p] = 255
                else:
                    indices[p] = unique_colors[(px[p * 4], px[p * 4 + 1], px[p * 4 + 2])]
            indexed_frames.append(bytes(indices))
    else:
        # 6 x 7 x 6 = 252 uniform perceptual RGB cube (indices 0..251), 255 = transparent
        idx = 0
        for r_i in range(6):
            for g_i in range(7):
                for b_i in range(6):
                    palette_rgb[idx * 3] = int(round(r_i * 255.0 / 5.0))
                    palette_rgb[idx * 3 + 1] = int(round(g_i * 255.0 / 6.0))
                    palette_rgb[idx * 3 + 2] = int(round(b_i * 255.0 / 5.0))
                    idx += 1
        for fr in frames:
            px = fr.pixels
            indices = bytearray(fr.width * fr.height)
            for p in range(fr.width * fr.height):
                if px[p * 4 + 3] < 128:
                    indices[p] = 255
                else:
                    r_q = int(round(px[p * 4] * 5.0 / 255.0))
                    g_q = int(round(px[p * 4 + 1] * 6.0 / 255.0))
                    b_q = int(round(px[p * 4 + 2] * 5.0 / 255.0))
                    indices[p] = r_q * 42 + g_q * 6 + b_q
            indexed_frames.append(bytes(indices))

    return bytes(palette_rgb), indexed_frames


def dither_gif_delays_cs(delays_ms: Sequence[Union[int, float]]) -> List[int]:
    """
    Converts millisecond frame delays into GIF89a 10ms centiseconds using cumulative
    error-diffusion dithering so fractional/sub-10ms cadences (e.g. 24fps = 41.6667ms
    or [41,42,42]ms or [40,40,40,40,40,50]ms) sum to exact 25cs per 6 frames = 24.000 fps,
    while exact multiples of 10ms (e.g. [80, 80, 120, 80]ms) map 1:1 without drift.
    """
    accum_ms = 0.0
    emitted_cs = 0
    out_cs: List[int] = []
    for raw_ms in delays_ms:
        accum_ms += max(10.0, float(raw_ms))
        target_total_cs = int(math.floor((accum_ms + 1e-6) / 10.0))
        delay_cs = max(1, target_total_cs - emitted_cs)
        emitted_cs += delay_cs
        out_cs.append(delay_cs)
    return out_cs


def encode_gif89a(frames: Sequence[FrameBuffer], loop_count: int = 0) -> bytes:
    """Encodes one or more FrameBuffers into an animated GIF89a binary byte string."""
    if not frames:
        raise ValueError("Cannot encode empty frame sequence to GIF89a")

    w = frames[0].width
    h = frames[0].height
    for fr in frames:
        if fr.width != w or fr.height != h:
            raise ValueError("All GIF frames must share identical canvas dimensions")

    palette_bytes, indexed_frames = _build_global_palette(frames)

    out = bytearray()
    out.extend(GIF89A_SIGNATURE)
    # Logical Screen Descriptor: GCT=1, color res=7, sort=0, GCT size=7 (256 colors) -> 0xF7
    out.extend(struct.pack("<HHBBB", w, h, 0xF7, 255, 0))
    out.extend(palette_bytes)

    # NETSCAPE2.0 loop extension
    loops_u16 = max(0, min(65535, int(loop_count)))
    out.extend(b"\x21\xFF\x0BNETSCAPE2.0\x03\x01")
    out.extend(struct.pack("<H", loops_u16))
    out.append(0)

    delays_cs = dither_gif_delays_cs([fr.delay_ms for fr in frames])
    for delay_cs, idx_bytes in zip(delays_cs, indexed_frames):
        # Graphic Control Extension: disposal=2 (restore background), transparent=1 -> packed=0x09
        out.extend(b"\x21\xF9\x04")
        out.extend(struct.pack("<BHB", 0x09, delay_cs, 255))
        out.append(0)

        # Image Descriptor
        out.append(0x2C)
        out.extend(struct.pack("<HHHHB", 0, 0, w, h, 0x00))

        # LZW Image Data
        out.extend(_lzw_encode_8bit(idx_bytes))

    out.append(0x3B)  # Trailer
    return bytes(out)


def _read_subblocks(data: bytes, pos: int) -> Tuple[bytes, int]:
    chunks: List[bytes] = []
    while pos < len(data):
        sz = data[pos]
        pos += 1
        if sz == 0:
            break
        chunks.append(data[pos : pos + sz])
        pos += sz
    return b"".join(chunks), pos


def decode_gif(data: bytes) -> Tuple[List[FrameBuffer], int]:
    """Decodes a single or multi-frame GIF87a/GIF89a byte buffer into (frames, loop_count)."""
    if len(data) < 13 or data[:6] not in (GIF87A_SIGNATURE, GIF89A_SIGNATURE):
        raise ValueError("Invalid GIF header signature")

    canvas_w, canvas_h, packed, _bg, _aspect = struct.unpack("<HHBBB", data[6:13])
    pos = 13
    gct: List[Tuple[int, int, int]] = []
    if packed & 0x80:
        gct_size = 1 << ((packed & 0x07) + 1)
        gct_bytes = data[pos : pos + gct_size * 3]
        pos += gct_size * 3
        for i in range(0, len(gct_bytes), 3):
            if i + 3 <= len(gct_bytes):
                gct.append((gct_bytes[i], gct_bytes[i + 1], gct_bytes[i + 2]))

    frames: List[FrameBuffer] = []
    loop_count = 0
    pending_delay_ms = 80
    pending_trans_idx: Optional[int] = None
    pending_disposal = 2
    composite = FrameBuffer.blank(canvas_w, canvas_h)

    while pos < len(data):
        marker = data[pos]
        pos += 1
        if marker == 0x3B:
            break
        if marker == 0x21:
            if pos >= len(data):
                break
            ext_label = data[pos]
            pos += 1
            if ext_label == 0xF9 and pos + 5 <= len(data):
                block_sz = data[pos]
                gce_packed, delay_cs, trans_idx = struct.unpack("<BHB", data[pos + 1 : pos + 5])
                pos += 1 + block_sz + 1  # skip terminator
                pending_disposal = (gce_packed >> 2) & 0x07
                pending_delay_ms = max(10, delay_cs * 10) if delay_cs > 0 else 80
                pending_trans_idx = trans_idx if (gce_packed & 0x01) else None
            elif ext_label == 0xFF:
                app_header, pos = _read_subblocks(data, pos)
                # Note: NETSCAPE2.0 has block_size=11 then subblock 03 01 <u16>
                if app_header.startswith(b"NETSCAPE2.0") and len(app_header) >= 14:
                    loop_count = struct.unpack("<H", app_header[12:14])[0]
            else:
                _, pos = _read_subblocks(data, pos)
        elif marker == 0x2C:
            if pos + 9 > len(data):
                break
            left, top, fw, fh, img_packed = struct.unpack("<HHHHB", data[pos : pos + 9])
            pos += 9
            palette = gct
            if img_packed & 0x80:
                lct_size = 1 << ((img_packed & 0x07) + 1)
                lct_bytes = data[pos : pos + lct_size * 3]
                pos += lct_size * 3
                palette = [
                    (lct_bytes[i], lct_bytes[i + 1], lct_bytes[i + 2])
                    for i in range(0, len(lct_bytes) - 2, 3)
                ]
            if pos >= len(data):
                break
            min_code_size = data[pos]
            pos += 1
            compressed, pos = _read_subblocks(data, pos)
            indices = _lzw_decode(min_code_size, compressed, fw * fh)

            prev_canvas = composite.clone()
            for y in range(fh):
                cy = top + y
                if cy < 0 or cy >= canvas_h:
                    continue
                for x in range(fw):
                    cx = left + x
                    if cx < 0 or cx >= canvas_w:
                        continue
                    cidx = indices[y * fw + x]
                    if pending_trans_idx is not None and cidx == pending_trans_idx:
                        continue
                    r, g, b = palette[cidx] if cidx < len(palette) else (0, 0, 0)
                    composite.set_pixel(cx, cy, (r, g, b, 255))

            frame_out = composite.clone()
            frame_out.delay_ms = pending_delay_ms
            frames.append(frame_out)

            if pending_disposal == 2:
                for y in range(fh):
                    for x in range(fw):
                        composite.set_pixel(left + x, top + y, (0, 0, 0, 0))
            elif pending_disposal == 3:
                composite = prev_canvas

            pending_delay_ms = 80
            pending_trans_idx = None
            pending_disposal = 2
        else:
            break

    return frames, loop_count


def write_gif(frames: Sequence[FrameBuffer], path: Path | str, loop_count: int = 0) -> Path:
    out_path = Path(path)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_bytes(encode_gif89a(frames, loop_count=loop_count))
    return out_path


def read_gif(path: Path | str) -> Tuple[List[FrameBuffer], int]:
    return decode_gif(Path(path).read_bytes())
