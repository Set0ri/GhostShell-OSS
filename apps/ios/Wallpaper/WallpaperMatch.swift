import CoreGraphics
import Foundation

/// A guide is optional and is never the source of the saved pixels. Only
/// suggest a location if one widget-sized area explains most of the change.
enum WallpaperMatch {
    private static func samples(_ image: CGImage, width: Int, height: Int) -> [UInt8]? {
        var bytes = [UInt8](repeating: 0, count: width * height * 4)
        let success = bytes.withUnsafeMutableBytes { raw -> Bool in
            guard let context = CGContext(data: raw.baseAddress, width: width, height: height,
                                          bitsPerComponent: 8, bytesPerRow: width * 4,
                                          space: CGColorSpaceCreateDeviceRGB(),
                                          bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return false }
            context.interpolationQuality = .low
            context.draw(image, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        return success ? bytes : nil
    }

    static func locate(source: CGImage, guide: CGImage, footprint: CGSize) -> CGPoint? {
        guard source.width == guide.width, source.height == guide.height else { return nil }
        let scale = min(1, 960 / CGFloat(max(source.width, source.height)))
        let w = Int((CGFloat(source.width) * scale).rounded())
        let h = Int((CGFloat(source.height) * scale).rounded())
        let width = Int((footprint.width * scale).rounded())
        let height = Int((footprint.height * scale).rounded())
        guard width >= 20, height >= 20, w >= width, h >= height,
              let a = samples(source, width: w, height: h),
              let b = samples(guide, width: w, height: h) else { return nil }

        // Integral image of changed pixels. Each pixel gets a single vote so
        // a bright icon or time change can't pull the frame away from a widget.
        let stride = w + 1
        var sums = [Int32](repeating: 0, count: stride * (h + 1))
        for y in 0..<h {
            var row: Int32 = 0
            for x in 0..<w {
                let i = (y * w + x) * 4
                let difference = abs(Int(a[i]) - Int(b[i])) + abs(Int(a[i+1]) - Int(b[i+1])) + abs(Int(a[i+2]) - Int(b[i+2]))
                if difference > 44 { row += 1 }
                let p = (y + 1) * stride + x + 1
                sums[p] = row + sums[p - stride]
            }
        }

        let area = Int32(width * height)
        let total = sums.last ?? 0
        guard total > area / 2, total < area * 2 else { return nil }
        var best: Int32 = 0
        var match = CGPoint.zero
        for y in 0...(h - height) {
            for x in 0...(w - width) {
                let top = y * stride + x, bottom = top + height * stride
                let votes = sums[bottom + width] - sums[bottom] - sums[top + width] + sums[top]
                if votes > best {
                    best = votes
                    match.x = (CGFloat(x) + CGFloat(width) / 2) / CGFloat(w)
                    match.y = (CGFloat(y) + CGFloat(height) / 2) / CGFloat(h)
                }
            }
        }
        let outside = Int32(w * h) - area
        // Changing Home Screen icon size also moves the surrounding icons
        // and removes their labels. Require a densely changed tile and
        // confirm both pairs of edges when that extra change is present.
        let changedGrid = best * 100 < total * 75
        guard best * 100 >= area * (changedGrid ? 90 : 65),
              best * 100 >= total * 55, (total - best) * 5 < outside else { return nil }
        // Find the four edges at native resolution. Comparing narrow strips
        // avoids decoding two full screenshots into extra RGBA buffers.
        let sw = CGFloat(source.width), sh = CGFloat(source.height)
        let estimate = CGRect(x: (match.x * sw - footprint.width / 2).rounded(),
                              y: (match.y * sh - footprint.height / 2).rounded(),
                              width: footprint.width, height: footprint.height)
        let radius = Int(ceil(4 / scale))
        func edge(_ vertical: Bool, _ far: Bool) -> CGFloat? {
            let at = vertical ? (far ? estimate.maxX : estimate.minX) : (far ? estimate.maxY : estimate.minY)
            let range = CGFloat(radius)
            let strip = vertical
                ? CGRect(x: at - range, y: estimate.minY + footprint.height * 0.2, width: 2 * range, height: footprint.height * 0.6)
                : CGRect(x: estimate.minX + footprint.width * 0.2, y: at - range, width: footprint.width * 0.6, height: 2 * range)
            guard CGRect(x: 0, y: 0, width: sw, height: sh).contains(strip.integral),
                  let before = source.cropping(to: strip.integral), let after = guide.cropping(to: strip.integral),
                  let left = samples(before, width: before.width, height: before.height),
                  let right = samples(after, width: after.width, height: after.height) else { return nil }
            let length = vertical ? before.height : before.width
            var profile = [Int](repeating: 0, count: radius * 2)
            for i in profile.indices {
                for j in 0..<length {
                    let k = 4 * (vertical ? j * before.width + i : i * before.width + j)
                    let diff = abs(Int(left[k]) - Int(right[k])) + abs(Int(left[k+1]) - Int(right[k+1])) + abs(Int(left[k+2]) - Int(right[k+2]))
                    profile[i] += min(diff, 180)
                }
            }
            var strongest = 22 * length, result: CGFloat?
            for i in 1..<profile.count {
                let delta = (profile[i] - profile[i-1]) * (far ? -1 : 1)
                if delta > strongest { strongest = delta; result = at + CGFloat(i - radius) }
            }
            return result
        }
        // Keep the measured widget extent. Don't snap to an unrelated edge.
        if let left = edge(true, false), let right = edge(true, true), abs(right - left - footprint.width) <= 2 {
            match.x = (left + right) / (2 * sw)
        } else if changedGrid { return nil }
        if let top = edge(false, false), let bottom = edge(false, true), abs(bottom - top - footprint.height) <= 2 {
            match.y = (top + bottom) / (2 * sh)
        } else if changedGrid { return nil }
        return match
    }
}
