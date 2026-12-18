"""ShellLoom adapter for Yor checksheet. Read a batch request from stdin."""
import contextlib
import hashlib
import json
import os
import re
import sys
from pathlib import Path

import cv2 as cv
import numpy as np
from PIL import Image

sys.dont_write_bytecode = True
loom = Path(os.environ['LHD']).resolve()
sys.path.insert(0, str(loom))
import checksheet
import hd_cels

cv.setNumThreads(1)


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


tools = {name: digest(loom / name) for name in ['checksheet.py', 'hd_cels.py']}
tools.update(adapter=digest(__file__), opencv=cv.__version__, pillow=Image.__version__)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def reader(source, job):
    # The standard Yor reader is for a green backdrop. Most HD24 sources
    # already have alpha, including green foliage that must stay intact.
    if job.get('matte') == 'green':
        return hd_cels.matte(source), 0
    with Image.open(source) as im:
        require('A' in im.getbands(), 'missing alpha, supply a transparent sheet')
        art = np.array(im.convert('RGBA'))
    floor = job.get('alphaFloor', 0)
    require(0 <= floor <= 238, 'invalid alpha floor')
    if not floor:
        # Some transparent sheets have a low-opacity paper haze. Only
        # increase the matte floor enough to reveal isolated silhouettes.
        alpha = art[:, :, 3]
        count = job['rows'] * job['cols']
        for level in [0, 32, 64, 88, 112, 128, 156, 180, 204, 216, 224, 232, 236, 238]:
            if (alpha <= level + 12).mean() < .12:
                continue
            # The upper part of this range is only for glowing paper
            # backdrops with a high global alpha, never for a clipped tip.
            if level > 128 and np.percentile(alpha[::8, ::8], 30) < 55:
                break
            cut = level + 42 * (max(248,255-level*.07) - level) / 255
            mask = np.uint8(alpha > cut)
            n, _, stats, _ = cv.connectedComponentsWithStats(mask)
            major = stats[1:, 4] > .047 * alpha.size / count
            if major.sum() >= count and not any((
                mask[0].any(), mask[-1].any(), mask[:, 0].any(), mask[:, -1].any()
            )):
                floor = level
                break
    if floor:
        alpha = art[:, :, 3].astype('float32')
        matte = np.clip((alpha - floor) * 255 / (max(248, 255 - floor*.07) - floor), 0, 255)
        if floor >= 180:
            # Preserve the colored edges of the figure even when its paper
            # background is nearly opaque. Neutral haze can still fall away.
            spread = np.ptp(art[:, :, :3], axis=2).astype('float32')
            confidence = np.clip((spread - 80) / 50, 0, 1)
            matte = np.maximum(matte, alpha * confidence)
        art[:, :, 3] = matte
    if job['matte'] == 'ivory':
        # The background of some white-paper exports is bright *and* almost
        # opaque. Protect highlights enclosed within a colored silhouette.
        rgb = art[:, :, :3].astype('float32')
        ink = np.maximum((np.ptp(rgb, axis=2) - 16) / 25, (224 - rgb.min(axis=2)) / 42)
        haze = np.uint8(ink < 1)
        cv.floodFill(haze, None, (0, 0), 2)
        keep = np.where(haze == 2, np.clip(ink, 0, 1), 1)
        art[:, :, 3] = art[:, :, 3] * keep
    require((art[:, :, 3] < 16).mean() > .12, 'insufficient transparent background')
    return art, floor


def describe(path, box, cell):
    with Image.open(path) as image:
        rgba = np.asarray(image.convert('RGBA'))
    height, width = rgba.shape[:2]
    require(list(box[2:]) == [width, height], 'stale extraction')
    alpha = rgba[:, :, 3]
    mask = alpha >= 128
    area = int(mask.sum())
    require(.026 * cell.prod() < area < .98 * cell.prod(), 'empty or saturated silhouette')
    require((alpha < 8).mean() > .015, 'opaque rectangular cell')
    # Use the character's mass for horizontal registration. The extremities
    # and flying particles can change the silhouette's box by a full arm.
    weights = mask.astype('float32')
    wx = weights.sum(axis=0)
    wy = weights.sum(axis=1)
    mass_x = float(np.average(np.arange(width) + .5, weights=wx))
    mass_y = float(np.average(np.arange(height) + .5, weights=wy))
    body_rows = np.flatnonzero(wy >= max(3, .05 * wy.max()))
    top = int(body_rows[0])
    bottom = int(body_rows[-1]) + 1
    foot_band = mask[max(0, bottom - round(.08 * (bottom - top))):bottom]
    foot_xs = np.flatnonzero(foot_band.sum(axis=0) >= 2)
    contact_x = mass_x
    if len(foot_xs) >= 2 and foot_xs[-1] - foot_xs[0] > .2 * width:
        contact_x = float(foot_xs[0] + foot_xs[-1] + 1) * .5
    # Hash only visible ink. Unused RGB in transparent pixels may vary.
    visible = rgba.copy()
    visible[alpha == 0] = 0
    fingerprint = hashlib.sha256(f'{width}x{height}:'.encode() + visible.tobytes()).hexdigest()
    return dict(sha256=digest(path), ink=fingerprint, box=box, area=area,
                mass=[round(mass_x, 3), round(mass_y, 3)], floor=bottom,
                top=top, contact=round(contact_x, 3))


def align_gutters(art, rows, cols, measured, out):
    """Keep sparks and leaves inside their authored slot on isolated grids.

    Yor pairs detached strokes to the closest character. A leaf above a
    character's head can be closer to the feet in the previous row. Only
    use a straight gutter if it is *entirely clear* through the whole page.
    """
    height, width = art.shape[:2]
    bx = np.linspace(0, width, cols + 1).round().astype(int)
    by = np.linspace(0, height, rows + 1).round().astype(int)
    ink = art[:, :, 3] > 42
    if any(ink[y-1:y+1, :].any() for y in by[1:-1]):
        return False
    if any(ink[:, x-1:x+1].any() for x in bx[1:-1]):
        return False
    rows_to_measure = []
    misplaced = False
    for i, box in enumerate(measured['boxes']):
        if not box:
            return False
        r, c = divmod(i, cols)
        x, y, w, h = box
        left, right = int(bx[c]), int(bx[c+1])
        top, bottom = int(by[r]), int(by[r+1])
        misplaced |= x < left or x+w > right or y < top or y+h > bottom
        rows_to_measure.append((left, top, right, bottom))
    if not misplaced:
        return False
    count, labels, stat, _ = cv.connectedComponentsWithStats(np.uint8(ink))
    mask = (np.arange(count) != 0) & (stat[:, 4] >= 5)
    visible = mask[labels]
    for i, (x, y, right, bottom) in enumerate(rows_to_measure):
        v = visible[y:bottom, x:right]
        dx, dy, w, h = cv.boundingRect(np.uint8(v))
        require(min(w, h) >= 5, f'empty gutter slot {i+1}')
        left, top = x + dx, y + dy
        box = np.s_[top:top+h, left:left+w]
        cel = art[box].copy()
        cel[~visible[box]] = 0
        Image.fromarray(cel).save(out / f'{i+1:02d}.png', compress_level=2)
        measured['boxes'][i] = [left, top, w, h]
    return True


def process(root, job):
    name = job['sheet']
    require(re.fullmatch(r'[a-zA-Z0-9_-]+', name), 'unsafe sheet name')
    rows, cols = job['rows'], job['cols']
    require(1 <= rows <= 32 and 1 <= cols <= 32 and rows * cols <= 256, 'invalid grid')
    original = job.get('sourceFile', name)
    require(all(re.fullmatch(r'[a-zA-Z0-9_-]+', p) for p in original.split('/')), 'unsafe source path')
    source = root / 'HD' / 'Sources' / (original + '.png')
    prompt = source.with_suffix('.txt')
    spec = dict(sheet=name, rows=rows, cols=cols, matte=job.get('matte', 'alpha'),
                alphaFloor=job.get('alphaFloor', 0), tools=tools, source=digest(source),
                prompt=digest(prompt), approved=job['approved'])
    if 'region' in job:
        require(job.get('sourceHash') == spec['source'], 'changed supplementary sheet')
        spec.update(sourceFile=original, region=job['region'], firstIndex=job['firstIndex'])
    version = hashlib.sha256(json.dumps(spec, sort_keys=True).encode()).hexdigest()[:24]
    cache = root / 'HD' / 'Cache' / version
    out = cache / 'cels' / name
    marker = out / 'checked.json'
    if marker.is_file():
        data = json.loads(marker.read_text())
        if all(digest(out / f'{i:02}.png') == obj['sha256']
               for i, obj in enumerate(data['cells'], 1)):
            return data

    (cache / 'sheets').mkdir(parents=True, exist_ok=True)
    (cache / 'sheets' / (name + '.json')).write_text(json.dumps(dict(rows=rows, cols=cols)))
    art, actual_floor = reader(source, spec)
    if 'region' in spec:
        top, bottom = spec['region']
        require(0 <= top < bottom <= art.shape[0], 'invalid supplementary row')
        require(not ((art[top, :, 3] > 42).any() or (art[bottom-1, :, 3] > 42).any()),
                'supplementary row overlaps artwork')
        art = art[top:bottom].copy()
    checksheet.matte = lambda _: art
    with contextlib.redirect_stdout(sys.stderr):
        checksheet.extract(cache, name)
    measured = json.loads((out / 'measure.json').read_text())
    isolated = align_gutters(art, rows, cols, measured, out)
    if isolated:
        (out / 'measure.json').write_text(json.dumps(measured))
    boxes, issues = measured['boxes'], measured['issues']
    cell = np.array(measured['size']) / [cols, rows]
    require(len(boxes) == rows * cols and all(boxes), f'{name}: {issues}')
    # Avoid the fallback row splitter for a merged pair. A detached effect
    # can count as an extra component, but every slot needs its own body.
    count, _, components, _ = cv.connectedComponentsWithStats(np.uint8(art[:, :, 3] > 42))
    major = [k for k in range(1, count) if components[k, 4] > .047 * cell.prod()]
    require(len(major) >= rows * cols, f'{len(major)} bodies for {rows * cols} slots, {issues}')
    require(all(components[k, 3] <= cell[1] * 1.45 for k in major), 'connected figures span rows')
    require(not any(s.startswith(('edge ', 'blank ')) for s in issues), f'clipped artwork: {issues}')
    cells = []
    for i, box in enumerate(boxes):
        x, y, w, h = box
        center = np.array([x + w/2, y + h/2]) / cell
        home = np.array([i % cols + .5, i // cols + .5])
        require(np.max(np.abs(center - home)) < .5, f'wrong slot at {i + 1}: {center}')
        require(w / cell[0] <= 1.38 and h / cell[1] <= 1.35, f'merged cells around {i + 1}')
        cells.append(describe(out / f'{i+1:02}.png', box, cell))
    require(digest(source) == spec['source'] and digest(prompt) == spec['prompt'], 'source changed')
    data = dict(**spec, appliedFloor=actual_floor, size=measured['size'], issues=issues, cells=cells,
                isolatedGutters=isolated,
                dir=out.relative_to(root).as_posix())
    temp = out / f'.checked-{os.getpid()}.tmp'
    temp.write_text(json.dumps(data, indent=2) + '\n')
    temp.replace(marker)
    return data


def main():
    request = json.load(sys.stdin)
    root = Path(request['root']).resolve()
    good, bad = {}, {}
    approved = digest(root / 'Sources' / 'approved.png')
    for job in request['jobs']:
        name = job['sheet']
        try:
            require(job['approved'] == approved, 'unapproved turnaround')
            good[name] = process(root, job)
        except (OSError, ValueError, KeyError, IndexError, AssertionError, cv.error) as err:
            bad[name] = str(err)
    print(json.dumps(dict(sources=good, errors=bad, tools=tools)))


if __name__ == '__main__':
    main()
