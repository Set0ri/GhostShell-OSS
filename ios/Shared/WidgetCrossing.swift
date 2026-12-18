import Foundation
import CoreGraphics
import ImageIO

// The public widget animation window is two seconds. Read the installed
// whole drawings in exposure order and fit one walk and one leap inside it.
struct WidgetCrossing {
    static let duration = 1.86
    static let walkTime = 0.96
    struct Drawing {
        let image: CGImage
        let start, end: TimeInterval
        let lift: CGFloat
    }
    let drawings: [Drawing]

    init?(walk: URL, jump: URL) {
        var result: [Drawing] = []
        let options = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                       kCGImageSourceThumbnailMaxPixelSize: 192] as [CFString: Any] as CFDictionary
        for (url, start, end, jumping) in [(walk, 0.0, Self.walkTime, false),
                                           (jump, Self.walkTime, Self.duration, true)] {
            guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
            let count = CGImageSourceGetCount(source)
            guard count > 1 else { return nil }
            var ends: [Double] = []
            for i in 0..<count {
                let info = CGImageSourceCopyPropertiesAtIndex(source, i, nil) as? [CFString: Any]
                let gif = info?[kCGImagePropertyGIFDictionary] as? [CFString: Any]
                let delay = (gif?[kCGImagePropertyGIFUnclampedDelayTime] ?? gif?[kCGImagePropertyGIFDelayTime]) as? Double
                ends.append((ends.last ?? 0) + max(0.01, delay ?? 0.1))
            }
            // Bound the decoded payload for WidgetKit's snapshots.
            let samples = min(12, count)
            for sample in 0..<samples {
                let phase = (Double(sample) + 0.5) / Double(samples)
                let time = phase * (ends.last ?? 0)
                guard let index = ends.firstIndex(where: { $0 > time }),
                      let image = CGImageSourceCreateThumbnailAtIndex(source, index, options) else { return nil }
                let span = (end - start) / Double(samples)
                let height = jumping ? 4 * phase * (1 - phase) : 0
                result.append(Drawing(image: image, start: start + Double(sample) * span,
                                      end: start + Double(sample + 1) * span, lift: CGFloat(height)))
            }
        }
        drawings = result
    }

    private final class Cached: NSObject {
        let crossing: WidgetCrossing
        init(_ crossing: WidgetCrossing) { self.crossing = crossing }
    }
    private static let cache: NSCache<NSString, Cached> = {
        let cache = NSCache<NSString, Cached>()
        cache.countLimit = 2
        return cache
    }()
    static func load(_ id: String) -> WidgetCrossing? {
        if let cached = cache.object(forKey: id as NSString) { return cached.crossing }
        func clip(_ action: String) -> URL? {
            Bundle.main.url(forResource: action, withExtension: "gif", subdirectory: "characters/" + id)
        }
        guard let walk = clip("walk"), let jump = clip("jump") ?? clip("cheer"),
              let action = WidgetCrossing(walk: walk, jump: jump) else { return nil }
        cache.setObject(Cached(action), forKey: id as NSString)
        return action
    }
}
