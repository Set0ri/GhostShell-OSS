#![allow(clippy::chunks_exact_to_as_chunks)]

use serde::{Deserialize, Serialize};

/// Bounding box of content inside an image or sprite cel.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub struct ContentBoundingBox {
    pub min_x: u32,
    pub min_y: u32,
    pub max_x: u32,
    pub max_y: u32,
}

impl ContentBoundingBox {
    pub fn width(&self) -> u32 {
        if self.max_x >= self.min_x {
            self.max_x - self.min_x + 1
        } else {
            0
        }
    }

    pub fn height(&self) -> u32 {
        if self.max_y >= self.min_y {
            self.max_y - self.min_y + 1
        } else {
            0
        }
    }
}

/// Pipeline SDK utilities for sprite processing, background removal, and ground anchoring.
pub struct PipelineSdk;

impl PipelineSdk {
    /// Detects bounding box of non-transparent / non-key-color pixels in an RGBA buffer.
    pub fn find_content_bounding_box(
        rgba_pixels: &[u8],
        width: u32,
        height: u32,
        alpha_threshold: u8,
    ) -> Option<ContentBoundingBox> {
        let mut min_x = width;
        let mut min_y = height;
        let mut max_x = 0;
        let mut max_y = 0;
        let mut found = false;

        for y in 0..height {
            for x in 0..width {
                let idx = ((y * width + x) * 4) as usize;
                if idx + 3 < rgba_pixels.len() {
                    let a = rgba_pixels[idx + 3];
                    if a > alpha_threshold {
                        found = true;
                        if x < min_x {
                            min_x = x;
                        }
                        if x > max_x {
                            max_x = x;
                        }
                        if y < min_y {
                            min_y = y;
                        }
                        if y > max_y {
                            max_y = y;
                        }
                    }
                }
            }
        }

        if found {
            Some(ContentBoundingBox {
                min_x,
                min_y,
                max_x,
                max_y,
            })
        } else {
            None
        }
    }

    /// Chroma keying background extraction: replaces key color with transparency within tolerance.
    pub fn extract_chroma_key(rgba_pixels: &mut [u8], key_color_rgb: (u8, u8, u8), tolerance: u32) {
        let (kr, kg, kb) = key_color_rgb;
        let tol_sq = (tolerance * tolerance) as i32;

        for chunk in rgba_pixels.chunks_exact_mut(4) {
            let r = chunk[0] as i32;
            let g = chunk[1] as i32;
            let b = chunk[2] as i32;

            let dr = r - (kr as i32);
            let dg = g - (kg as i32);
            let db = b - (kb as i32);

            let dist_sq = dr * dr + dg * dg + db * db;
            if dist_sq <= tol_sq {
                // Fully transparent
                chunk[3] = 0;
            } else if dist_sq <= tol_sq * 2 {
                // Feathered boundary alpha transition
                let factor = ((dist_sq - tol_sq) as f32) / (tol_sq as f32);
                chunk[3] = (chunk[3] as f32 * factor) as u8;
            }
        }
    }

    /// Computes vertical translation required to anchor character feet at target_y (default 236).
    pub fn compute_anchor_offset_y(bbox: &ContentBoundingBox, target_ground_anchor_y: i32) -> i32 {
        let feet_y = bbox.max_y as i32;
        target_ground_anchor_y - feet_y
    }

    /// Computes horizontal centering offset so character is centered around canvas midpoint.
    pub fn compute_horizontal_center_offset(bbox: &ContentBoundingBox, canvas_width: u32) -> i32 {
        let center_x = ((bbox.min_x + bbox.max_x) / 2) as i32;
        let target_center_x = (canvas_width / 2) as i32;
        target_center_x - center_x
    }

    /// Slices an RGBA image horizontally into `1xN` equal-width cel buffers `(cel_w, cel_h, rgba)`.
    pub fn slice_strip_1xn(
        rgba: &[u8],
        width: u32,
        height: u32,
        frame_count: u32,
    ) -> Vec<(u32, u32, Vec<u8>)> {
        let count = frame_count.max(1);
        let cel_w = (width / count).max(1);
        let cel_h = height.max(1);
        let mut out = Vec::with_capacity(count as usize);

        for f in 0..count {
            let start_x = (f * cel_w).min(width.saturating_sub(1));
            let mut cel = vec![0u8; (cel_w * cel_h * 4) as usize];
            for y in 0..cel_h {
                for x in 0..cel_w {
                    let src_x = start_x + x;
                    if src_x < width && y < height {
                        let src_idx = ((y * width + src_x) * 4) as usize;
                        let dst_idx = ((y * cel_w + x) * 4) as usize;
                        if src_idx + 4 <= rgba.len() && dst_idx + 4 <= cel.len() {
                            cel[dst_idx..dst_idx + 4].copy_from_slice(&rgba[src_idx..src_idx + 4]);
                        }
                    }
                }
            }
            out.push((cel_w, cel_h, cel));
        }
        out
    }

    /// Slices an RGBA atlas grid (`cols x rows`) into individual cel buffers `(cel_w, cel_h, rgba)`.
    pub fn slice_grid(
        rgba: &[u8],
        width: u32,
        height: u32,
        cols: u32,
        rows: u32,
    ) -> Vec<(u32, u32, Vec<u8>)> {
        let c = cols.max(1);
        let r = rows.max(1);
        let cel_w = (width / c).max(1);
        let cel_h = (height / r).max(1);
        let mut out = Vec::with_capacity((c * r) as usize);

        for row in 0..r {
            for col in 0..c {
                let ox = col * cel_w;
                let oy = row * cel_h;
                let mut cel = vec![0u8; (cel_w * cel_h * 4) as usize];
                for y in 0..cel_h {
                    for x in 0..cel_w {
                        let sx = ox + x;
                        let sy = oy + y;
                        if sx < width && sy < height {
                            let src_idx = ((sy * width + sx) * 4) as usize;
                            let dst_idx = ((y * cel_w + x) * 4) as usize;
                            if src_idx + 4 <= rgba.len() && dst_idx + 4 <= cel.len() {
                                cel[dst_idx..dst_idx + 4]
                                    .copy_from_slice(&rgba[src_idx..src_idx + 4]);
                            }
                        }
                    }
                }
                out.push((cel_w, cel_h, cel));
            }
        }
        out
    }

    /// Encodes an RGBA pixel buffer as a valid lossless 8-bit RGBA PNG (RFC 2083 + RFC 1950/1951).
    pub fn encode_rgba_png(rgba: &[u8], width: u32, height: u32) -> Vec<u8> {
        let w = width.max(1);
        let h = height.max(1);
        let row_bytes = (w as usize) * 4;
        let mut raw_scanlines = Vec::with_capacity((row_bytes + 1) * (h as usize));
        for y in 0..(h as usize) {
            raw_scanlines.push(0u8); // Filter type 0 (None)
            let start = y * row_bytes;
            for x in 0..row_bytes {
                raw_scanlines.push(*rgba.get(start + x).unwrap_or(&0));
            }
        }

        // Wrap raw scanlines in RFC 1950 zlib stream with uncompressed DEFLATE blocks
        let mut zlib = Vec::with_capacity(raw_scanlines.len() + 64);
        zlib.push(0x78); // CMF: deflate, 32K window
        zlib.push(0x01); // FLG: check bits for 0x7801 (30721 % 31 == 0)

        let chunks: Vec<&[u8]> = if raw_scanlines.is_empty() {
            vec![&[]]
        } else {
            raw_scanlines.chunks(65_535).collect()
        };
        for (idx, block) in chunks.iter().enumerate() {
            let is_last = idx + 1 == chunks.len();
            zlib.push(if is_last { 0x01 } else { 0x00 });
            let len = block.len() as u16;
            let nlen = !len;
            zlib.extend_from_slice(&len.to_le_bytes());
            zlib.extend_from_slice(&nlen.to_le_bytes());
            zlib.extend_from_slice(block);
        }
        zlib.extend_from_slice(&adler32(&raw_scanlines).to_be_bytes());

        let mut png = Vec::with_capacity(zlib.len() + 64);
        png.extend_from_slice(b"\x89PNG\r\n\x1a\n");

        let mut ihdr = Vec::with_capacity(13);
        ihdr.extend_from_slice(&w.to_be_bytes());
        ihdr.extend_from_slice(&h.to_be_bytes());
        ihdr.push(8); // bit depth 8
        ihdr.push(6); // color type 6 = RGBA
        ihdr.push(0); // compression
        ihdr.push(0); // filter
        ihdr.push(0); // interlace = none
        write_png_chunk(&mut png, b"IHDR", &ihdr);
        write_png_chunk(&mut png, b"IDAT", &zlib);
        write_png_chunk(&mut png, b"IEND", &[]);
        png
    }

    /// Decodes a PNG or GIF87a/89a binary payload into RGBA pixels and frame metadata.
    pub fn decode_png_or_gif_bytes(bytes: &[u8]) -> Result<DecodedSpriteBuffer, &'static str> {
        if bytes.len() >= 24 && &bytes[0..8] == b"\x89PNG\r\n\x1a\n" {
            decode_png_bytes(bytes)
        } else if bytes.len() >= 13 && (&bytes[0..6] == b"GIF89a" || &bytes[0..6] == b"GIF87a") {
            decode_gif_bytes(bytes)
        } else {
            Err("Input is neither a valid PNG nor GIF87a/89a binary stream")
        }
    }
}

/// Decoded RGBA sprite or animation buffer produced by `PipelineSdk::decode_png_or_gif_bytes`.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct DecodedSpriteBuffer {
    pub width: u32,
    pub height: u32,
    pub rgba: Vec<u8>,
    pub frames_rgba: Vec<Vec<u8>>,
    pub frame_delays_ms: Vec<u32>,
}

fn adler32(data: &[u8]) -> u32 {
    let mut a: u32 = 1;
    let mut b: u32 = 0;
    for &byte in data {
        a = (a + byte as u32) % 65_521;
        b = (b + a) % 65_521;
    }
    (b << 16) | a
}

fn crc32_png(chunk_type: &[u8; 4], data: &[u8]) -> u32 {
    let mut crc: u32 = 0xFFFF_FFFF;
    for &b in chunk_type.iter().chain(data.iter()) {
        crc ^= b as u32;
        for _ in 0..8 {
            if (crc & 1) != 0 {
                crc = (crc >> 1) ^ 0xEDB8_8320;
            } else {
                crc >>= 1;
            }
        }
    }
    !crc
}

fn write_png_chunk(out: &mut Vec<u8>, chunk_type: &[u8; 4], data: &[u8]) {
    out.extend_from_slice(&(data.len() as u32).to_be_bytes());
    out.extend_from_slice(chunk_type);
    out.extend_from_slice(data);
    out.extend_from_slice(&crc32_png(chunk_type, data).to_be_bytes());
}

struct BitReader<'a> {
    data: &'a [u8],
    byte_pos: usize,
    bit_pos: u8,
}

impl<'a> BitReader<'a> {
    fn new(data: &'a [u8], start: usize) -> Self {
        Self {
            data,
            byte_pos: start,
            bit_pos: 0,
        }
    }

    fn read_bit(&mut self) -> Result<u32, &'static str> {
        if self.byte_pos >= self.data.len() {
            return Err("Unexpected EOF in DEFLATE bitstream");
        }
        let bit = ((self.data[self.byte_pos] >> self.bit_pos) & 1) as u32;
        self.bit_pos += 1;
        if self.bit_pos == 8 {
            self.bit_pos = 0;
            self.byte_pos += 1;
        }
        Ok(bit)
    }

    fn read_bits(&mut self, count: u8) -> Result<u32, &'static str> {
        let mut val = 0u32;
        for i in 0..count {
            val |= self.read_bit()? << i;
        }
        Ok(val)
    }

    fn align_byte(&mut self) {
        if self.bit_pos != 0 {
            self.bit_pos = 0;
            self.byte_pos += 1;
        }
    }

    fn read_u16_le(&mut self) -> Result<u16, &'static str> {
        self.align_byte();
        if self.byte_pos + 2 > self.data.len() {
            return Err("Unexpected EOF reading DEFLATE block length");
        }
        let v = u16::from_le_bytes([self.data[self.byte_pos], self.data[self.byte_pos + 1]]);
        self.byte_pos += 2;
        Ok(v)
    }
}

#[derive(Clone)]
struct HuffmanTable {
    counts: [u16; 16],
    symbols: Vec<u16>,
}

impl HuffmanTable {
    fn from_lengths(lengths: &[u8]) -> Result<Self, &'static str> {
        let mut counts = [0u16; 16];
        for &len in lengths {
            if len as usize >= 16 {
                return Err("Invalid Huffman code length");
            }
            if len > 0 {
                counts[len as usize] += 1;
            }
        }
        let mut offsets = [0u16; 16];
        let mut total = 0u16;
        for bits in 1..16 {
            offsets[bits] = total;
            total += counts[bits];
        }
        let mut symbols = vec![0u16; total as usize];
        for (sym, &len) in lengths.iter().enumerate() {
            if len > 0 {
                let idx = offsets[len as usize] as usize;
                if idx < symbols.len() {
                    symbols[idx] = sym as u16;
                    offsets[len as usize] += 1;
                }
            }
        }
        Ok(Self { counts, symbols })
    }

    fn decode(&self, br: &mut BitReader<'_>) -> Result<u16, &'static str> {
        let mut code: i32 = 0;
        let mut first: i32 = 0;
        let mut index: usize = 0;
        for len in 1..16 {
            code |= br.read_bit()? as i32;
            let count = self.counts[len] as i32;
            if code - count < first {
                let sym_idx = index + (code - first) as usize;
                return self
                    .symbols
                    .get(sym_idx)
                    .copied()
                    .ok_or("Huffman symbol out of range");
            }
            index += count as usize;
            first = (first + count) << 1;
            code <<= 1;
        }
        Err("Invalid Huffman code in DEFLATE stream")
    }
}

fn inflate_zlib(zlib: &[u8], max_out: usize) -> Result<Vec<u8>, &'static str> {
    if zlib.len() < 6 {
        return Err("Zlib stream too short");
    }
    let cmf = zlib[0];
    let flg = zlib[1];
    if (cmf & 0x0F) != 8 {
        return Err("Unsupported zlib compression method");
    }
    let start = if (flg & 0x20) != 0 { 6 } else { 2 };
    let mut br = BitReader::new(zlib, start);
    let mut out = Vec::new();

    const LEN_BASE: [u16; 29] = [
        3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115,
        131, 163, 195, 227, 258,
    ];
    const LEN_EXTRA: [u8; 29] = [
        0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
    ];
    const DIST_BASE: [u16; 30] = [
        1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
        2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
    ];
    const DIST_EXTRA: [u8; 30] = [
        0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12,
        13, 13,
    ];
    const CL_ORDER: [usize; 19] = [
        16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
    ];

    loop {
        let bfinal = br.read_bit()?;
        let btype = br.read_bits(2)?;
        match btype {
            0 => {
                let len = br.read_u16_le()? as usize;
                let _nlen = br.read_u16_le()?;
                if br.byte_pos + len > br.data.len() {
                    return Err("Stored DEFLATE block exceeds buffer");
                }
                if out.len().saturating_add(len) > max_out {
                    return Err("DEFLATE output exceeds maximum sprite memory cap");
                }
                out.extend_from_slice(&br.data[br.byte_pos..br.byte_pos + len]);
                br.byte_pos += len;
            }
            1 | 2 => {
                let (lit_table, dist_table) = if btype == 1 {
                    let mut lit_lens = vec![0u8; 288];
                    lit_lens[0..144].fill(8);
                    lit_lens[144..256].fill(9);
                    lit_lens[256..280].fill(7);
                    lit_lens[280..288].fill(8);
                    let dist_lens = vec![5u8; 32];
                    (
                        HuffmanTable::from_lengths(&lit_lens)?,
                        HuffmanTable::from_lengths(&dist_lens)?,
                    )
                } else {
                    let hlit = br.read_bits(5)? as usize + 257;
                    let hdist = br.read_bits(5)? as usize + 1;
                    let hclen = br.read_bits(4)? as usize + 4;
                    let mut cl_lens = [0u8; 19];
                    for i in 0..hclen {
                        cl_lens[CL_ORDER[i]] = br.read_bits(3)? as u8;
                    }
                    let cl_table = HuffmanTable::from_lengths(&cl_lens)?;
                    let mut all_lens = Vec::with_capacity(hlit + hdist);
                    while all_lens.len() < hlit + hdist {
                        let sym = cl_table.decode(&mut br)?;
                        match sym {
                            0..=15 => all_lens.push(sym as u8),
                            16 => {
                                let prev = *all_lens.last().ok_or("Invalid repeat in Huffman")?;
                                let rep = br.read_bits(2)? as usize + 3;
                                for _ in 0..rep {
                                    all_lens.push(prev);
                                }
                            }
                            17 => {
                                let rep = br.read_bits(3)? as usize + 3;
                                all_lens.resize(all_lens.len() + rep, 0);
                            }
                            18 => {
                                let rep = br.read_bits(7)? as usize + 11;
                                all_lens.resize(all_lens.len() + rep, 0);
                            }
                            _ => return Err("Invalid code length symbol"),
                        }
                    }
                    if all_lens.len() < hlit + hdist {
                        return Err("Truncated dynamic Huffman lengths");
                    }
                    (
                        HuffmanTable::from_lengths(&all_lens[..hlit])?,
                        HuffmanTable::from_lengths(&all_lens[hlit..hlit + hdist])?,
                    )
                };

                loop {
                    let sym = lit_table.decode(&mut br)? as usize;
                    if sym < 256 {
                        if out.len() >= max_out {
                            return Err("DEFLATE output exceeds maximum sprite memory cap");
                        }
                        out.push(sym as u8);
                    } else if sym == 256 {
                        break;
                    } else {
                        let len_idx = sym - 257;
                        if len_idx >= LEN_BASE.len() {
                            return Err("Invalid length symbol");
                        }
                        let length =
                            LEN_BASE[len_idx] as usize + br.read_bits(LEN_EXTRA[len_idx])? as usize;
                        let dist_sym = dist_table.decode(&mut br)? as usize;
                        if dist_sym >= DIST_BASE.len() {
                            return Err("Invalid distance symbol");
                        }
                        let dist = DIST_BASE[dist_sym] as usize
                            + br.read_bits(DIST_EXTRA[dist_sym])? as usize;
                        if dist == 0 || dist > out.len() {
                            return Err("Invalid LZ77 back-reference distance");
                        }
                        if out.len().saturating_add(length) > max_out {
                            return Err("DEFLATE output exceeds maximum sprite memory cap");
                        }
                        for _ in 0..length {
                            let b = out[out.len() - dist];
                            out.push(b);
                        }
                    }
                }
            }
            _ => return Err("Invalid DEFLATE block type"),
        }
        if bfinal != 0 {
            break;
        }
    }
    Ok(out)
}

fn paeth_predictor(a: i32, b: i32, c: i32) -> u8 {
    let p = a + b - c;
    let pa = (p - a).abs();
    let pb = (p - b).abs();
    let pc = (p - c).abs();
    if pa <= pb && pa <= pc {
        a as u8
    } else if pb <= pc {
        b as u8
    } else {
        c as u8
    }
}

fn decode_png_bytes(bytes: &[u8]) -> Result<DecodedSpriteBuffer, &'static str> {
    let width = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
    let height = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
    if width == 0 || height == 0 || width > 8192 || height > 8192 {
        return Err("PNG dimensions out of supported [1..8192] bounds");
    }
    let bit_depth = bytes[24];
    let color_type = bytes[25];
    if bit_depth != 8 {
        return Err("Only 8-bit PNG sprite channels are supported");
    }
    let bpp: usize = match color_type {
        0 => 1, // Grayscale
        2 => 3, // RGB
        3 => 1, // Indexed
        4 => 2, // Grayscale + Alpha
        6 => 4, // RGBA
        _ => return Err("Unsupported PNG color type"),
    };

    let mut idat = Vec::new();
    let mut plte: Vec<[u8; 3]> = Vec::new();
    let mut trns: Vec<u8> = Vec::new();
    let mut pos = 8usize;
    while pos + 12 <= bytes.len() {
        let len = u32::from_be_bytes([bytes[pos], bytes[pos + 1], bytes[pos + 2], bytes[pos + 3]])
            as usize;
        let ctype = &bytes[pos + 4..pos + 8];
        let start = pos + 8;
        let end = start.saturating_add(len);
        if end + 4 > bytes.len() {
            break;
        }
        match ctype {
            b"PLTE" => {
                for rgb in bytes[start..end].chunks_exact(3) {
                    plte.push([rgb[0], rgb[1], rgb[2]]);
                }
            }
            b"tRNS" => {
                trns.extend_from_slice(&bytes[start..end]);
            }
            b"IDAT" => {
                idat.extend_from_slice(&bytes[start..end]);
            }
            b"IEND" => break,
            _ => {}
        }
        pos = end + 4;
    }

    let stride = (width as usize) * bpp;
    let expected = (stride + 1) * (height as usize);
    let inflated = inflate_zlib(&idat, expected.saturating_add(4096))?;
    if inflated.len() < expected {
        return Err("PNG decompressed scanlines shorter than IHDR dimensions");
    }

    let mut recon = vec![0u8; stride * (height as usize)];
    for y in 0..(height as usize) {
        let ftype = inflated[y * (stride + 1)];
        let src = &inflated[y * (stride + 1) + 1..y * (stride + 1) + 1 + stride];
        let row_off = y * stride;
        for x in 0..stride {
            let raw = src[x];
            let left = if x >= bpp {
                recon[row_off + x - bpp]
            } else {
                0
            };
            let up = if y > 0 {
                recon[row_off - stride + x]
            } else {
                0
            };
            let up_left = if y > 0 && x >= bpp {
                recon[row_off - stride + x - bpp]
            } else {
                0
            };
            recon[row_off + x] = match ftype {
                0 => raw,
                1 => raw.wrapping_add(left),
                2 => raw.wrapping_add(up),
                3 => raw.wrapping_add(((left as u16 + up as u16) / 2) as u8),
                4 => raw.wrapping_add(paeth_predictor(left as i32, up as i32, up_left as i32)),
                _ => raw,
            };
        }
    }

    let px_count = (width as usize) * (height as usize);
    let mut rgba = vec![0u8; px_count * 4];
    for i in 0..px_count {
        let dst = i * 4;
        match color_type {
            6 => {
                let s = i * 4;
                rgba[dst..dst + 4].copy_from_slice(&recon[s..s + 4]);
            }
            2 => {
                let s = i * 3;
                rgba[dst] = recon[s];
                rgba[dst + 1] = recon[s + 1];
                rgba[dst + 2] = recon[s + 2];
                rgba[dst + 3] = 255;
            }
            4 => {
                let s = i * 2;
                let g = recon[s];
                rgba[dst] = g;
                rgba[dst + 1] = g;
                rgba[dst + 2] = g;
                rgba[dst + 3] = recon[s + 1];
            }
            0 => {
                let g = recon[i];
                rgba[dst] = g;
                rgba[dst + 1] = g;
                rgba[dst + 2] = g;
                rgba[dst + 3] = 255;
            }
            3 => {
                let idx = recon[i] as usize;
                let [r, g, b] = plte.get(idx).copied().unwrap_or([0, 0, 0]);
                let a = trns.get(idx).copied().unwrap_or(255);
                rgba[dst] = r;
                rgba[dst + 1] = g;
                rgba[dst + 2] = b;
                rgba[dst + 3] = a;
            }
            _ => {}
        }
    }

    Ok(DecodedSpriteBuffer {
        width,
        height,
        frames_rgba: vec![rgba.clone()],
        rgba,
        frame_delays_ms: vec![100],
    })
}

fn gif_lzw_decode(min_code_size: u8, compressed: &[u8], max_pixels: usize) -> Vec<u8> {
    if min_code_size == 0 || min_code_size > 11 {
        return Vec::new();
    }
    let clear_code: u16 = 1u16 << min_code_size;
    let end_code: u16 = clear_code + 1;
    let mut code_size = min_code_size + 1;
    let mut next_code = end_code + 1;

    let mut prefix = vec![0u16; 4096];
    let mut suffix = vec![0u8; 4096];
    for c in 0..clear_code {
        suffix[c as usize] = c as u8;
    }

    let mut out = Vec::with_capacity(max_pixels.min(65_536));
    let mut stack = Vec::with_capacity(4096);
    let mut bit_pos = 0usize;
    let total_bits = compressed.len() * 8;
    let mut prev_code: Option<u16> = None;
    let mut first_char = 0u8;

    let read_code = |bit_pos: &mut usize, width: u8| -> Option<u16> {
        if *bit_pos + (width as usize) > total_bits {
            return None;
        }
        let mut val = 0u16;
        for i in 0..(width as usize) {
            let b_idx = (*bit_pos + i) >> 3;
            let bit_idx = (*bit_pos + i) & 7;
            if ((compressed[b_idx] >> bit_idx) & 1) != 0 {
                val |= 1u16 << i;
            }
        }
        *bit_pos += width as usize;
        Some(val)
    };

    while let Some(code) = read_code(&mut bit_pos, code_size) {
        if code == clear_code {
            code_size = min_code_size + 1;
            next_code = end_code + 1;
            prev_code = None;
            continue;
        }
        if code == end_code {
            break;
        }

        let in_code = code;
        let mut cur = if code < next_code {
            code
        } else if code == next_code {
            let Some(p) = prev_code else { break };
            stack.push(first_char);
            p
        } else {
            break;
        };

        while cur >= clear_code {
            stack.push(suffix[cur as usize]);
            cur = prefix[cur as usize];
            if stack.len() > 4096 {
                break;
            }
        }
        first_char = suffix[cur as usize];
        stack.push(first_char);

        while let Some(px) = stack.pop() {
            if out.len() < max_pixels {
                out.push(px);
            }
        }

        if let Some(p) = prev_code {
            if (next_code as usize) < 4096 {
                prefix[next_code as usize] = p;
                suffix[next_code as usize] = first_char;
                next_code += 1;
                if next_code == (1u16 << code_size) && code_size < 12 {
                    code_size += 1;
                }
            }
        }
        prev_code = Some(in_code);
        if out.len() >= max_pixels {
            break;
        }
    }

    out
}

fn decode_gif_bytes(bytes: &[u8]) -> Result<DecodedSpriteBuffer, &'static str> {
    let width = u16::from_le_bytes([bytes[6], bytes[7]]) as u32;
    let height = u16::from_le_bytes([bytes[8], bytes[9]]) as u32;
    if width == 0 || height == 0 || width > 4096 || height > 4096 {
        return Err("GIF dimensions out of supported [1..4096] bounds");
    }
    let packed = bytes[10];
    let mut pos = 13usize;
    let mut gct: Vec<[u8; 3]> = Vec::new();
    if (packed & 0x80) != 0 {
        let entries = 1usize << ((packed & 0x07) + 1);
        if pos + entries * 3 > bytes.len() {
            return Err("Truncated GIF global color table");
        }
        for rgb in bytes[pos..pos + entries * 3].chunks_exact(3) {
            gct.push([rgb[0], rgb[1], rgb[2]]);
        }
        pos += entries * 3;
    }

    let canvas_px = (width as usize) * (height as usize);
    let mut canvas = vec![0u8; canvas_px * 4];
    let mut frames_rgba = Vec::new();
    let mut delays = Vec::new();

    let mut transparent_idx: Option<u8> = None;
    let mut delay_ms: u32 = 80;
    let mut disposal: u8 = 0;

    while pos < bytes.len() {
        let intro = bytes[pos];
        pos += 1;
        match intro {
            0x3B => break, // GIF trailer
            0x21 => {
                if pos >= bytes.len() {
                    break;
                }
                let label = bytes[pos];
                pos += 1;
                if label == 0xF9 && pos + 6 <= bytes.len() && bytes[pos] == 4 {
                    let gce_packed = bytes[pos + 1];
                    disposal = (gce_packed >> 2) & 0x07;
                    let delay_cs = u16::from_le_bytes([bytes[pos + 2], bytes[pos + 3]]) as u32;
                    delay_ms = (delay_cs * 10).max(20);
                    let trans = bytes[pos + 4];
                    transparent_idx = if (gce_packed & 0x01) != 0 {
                        Some(trans)
                    } else {
                        None
                    };
                    pos += 6;
                } else {
                    while pos < bytes.len() {
                        let sub_len = bytes[pos] as usize;
                        pos += 1;
                        if sub_len == 0 || pos + sub_len > bytes.len() {
                            break;
                        }
                        pos += sub_len;
                    }
                }
            }
            0x2C => {
                if pos + 9 > bytes.len() {
                    break;
                }
                let fx = u16::from_le_bytes([bytes[pos], bytes[pos + 1]]) as u32;
                let fy = u16::from_le_bytes([bytes[pos + 2], bytes[pos + 3]]) as u32;
                let fw = u16::from_le_bytes([bytes[pos + 4], bytes[pos + 5]]) as u32;
                let fh = u16::from_le_bytes([bytes[pos + 6], bytes[pos + 7]]) as u32;
                let img_packed = bytes[pos + 8];
                pos += 9;

                let mut lct: Vec<[u8; 3]> = Vec::new();
                if (img_packed & 0x80) != 0 {
                    let entries = 1usize << ((img_packed & 0x07) + 1);
                    if pos + entries * 3 > bytes.len() {
                        break;
                    }
                    for rgb in bytes[pos..pos + entries * 3].chunks_exact(3) {
                        lct.push([rgb[0], rgb[1], rgb[2]]);
                    }
                    pos += entries * 3;
                }

                if pos >= bytes.len() {
                    break;
                }
                let min_code_size = bytes[pos];
                pos += 1;
                let mut lzw_data = Vec::new();
                while pos < bytes.len() {
                    let sub_len = bytes[pos] as usize;
                    pos += 1;
                    if sub_len == 0 {
                        break;
                    }
                    if pos + sub_len > bytes.len() {
                        break;
                    }
                    lzw_data.extend_from_slice(&bytes[pos..pos + sub_len]);
                    pos += sub_len;
                }

                let prev_canvas = if disposal == 3 {
                    Some(canvas.clone())
                } else {
                    None
                };

                let indices = gif_lzw_decode(min_code_size, &lzw_data, (fw * fh) as usize);
                let pal = if !lct.is_empty() { &lct } else { &gct };
                for py in 0..fh {
                    for px in 0..fw {
                        let i = (py * fw + px) as usize;
                        let Some(&cidx) = indices.get(i) else {
                            continue;
                        };
                        if transparent_idx == Some(cidx) {
                            continue;
                        }
                        let gx = fx + px;
                        let gy = fy + py;
                        if gx < width && gy < height {
                            let [r, g, b] = pal.get(cidx as usize).copied().unwrap_or([0, 0, 0]);
                            let dst = ((gy * width + gx) * 4) as usize;
                            canvas[dst] = r;
                            canvas[dst + 1] = g;
                            canvas[dst + 2] = b;
                            canvas[dst + 3] = 255;
                        }
                    }
                }

                frames_rgba.push(canvas.clone());
                delays.push(delay_ms);

                if disposal == 2 {
                    for py in 0..fh {
                        for px in 0..fw {
                            let gx = fx + px;
                            let gy = fy + py;
                            if gx < width && gy < height {
                                let dst = ((gy * width + gx) * 4) as usize;
                                canvas[dst..dst + 4].fill(0);
                            }
                        }
                    }
                } else if let Some(prev) = prev_canvas {
                    canvas = prev;
                }
                transparent_idx = None;
                delay_ms = 80;
                disposal = 0;
            }
            _ => break,
        }
    }

    if frames_rgba.is_empty() {
        frames_rgba.push(canvas.clone());
        delays.push(80);
    }
    let first = frames_rgba[0].clone();
    Ok(DecodedSpriteBuffer {
        width,
        height,
        rgba: first,
        frames_rgba,
        frame_delays_ms: delays,
    })
}

#[cfg(test)]
mod sdk_tests {
    use super::*;

    #[test]
    fn test_png_roundtrip_and_strip_slicing() {
        // 8x2 horizontal strip (4 frames of 2x2)
        let mut strip_rgba = vec![0u8; 8 * 2 * 4];
        for frame in 0..4u8 {
            for y in 0..2 {
                for x in 0..2 {
                    let gx = frame as usize * 2 + x;
                    let idx = (y * 8 + gx) * 4;
                    strip_rgba[idx] = 40 + frame * 50;
                    strip_rgba[idx + 1] = 120;
                    strip_rgba[idx + 2] = 200;
                    strip_rgba[idx + 3] = 255;
                }
            }
        }
        let png_bytes = PipelineSdk::encode_rgba_png(&strip_rgba, 8, 2);
        let decoded = PipelineSdk::decode_png_or_gif_bytes(&png_bytes).expect("decode PNG");
        assert_eq!(decoded.width, 8);
        assert_eq!(decoded.height, 2);
        assert_eq!(decoded.rgba, strip_rgba);

        let cels = PipelineSdk::slice_strip_1xn(&decoded.rgba, decoded.width, decoded.height, 4);
        assert_eq!(cels.len(), 4);
        assert_eq!(cels[0].0, 2);
        assert_eq!(cels[0].1, 2);
        assert_eq!(cels[0].2[0], 40);
        assert_eq!(cels[3].2[0], 190);
    }
}
