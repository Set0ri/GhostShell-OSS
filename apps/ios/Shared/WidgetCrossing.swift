import Foundation
import CoreGraphics
import ImageIO

// Whole drawings are sampled in exposure order. A single timeline carries
// the entire crossing so even snapshot-only hosts get articulated poses.
struct WidgetCrossing {
    static let duration = 3.12
    static let walkTime = 1.68
    // Home Screen updates can be coalesced to around one pose per second.
    // Give both the ground contacts and the apex time to appear. The app
    // preview can play the same drawings at their shorter exposure times.
    static let timelineDuration = 4.85
    struct Drawing {
        let image: CGImage
        let start, end: TimeInterval
        let lift: CGFloat
        var progress: CGFloat { CGFloat((start + end) / (2 * WidgetCrossing.duration)) }
    }
    let drawings: [Drawing]

    init?(walk: URL, jump: URL, preview: Bool = false) {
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
            let samples = min(preview ? 24 : 12, count)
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

    // Keep long-range timelines small. No timer or per-pose reload.
    func stops(starting start: Date, detailed: Bool) -> [(Date, Drawing?)] {
        let stride = detailed ? 1 : 2
        var stops: [(Date, Drawing?)] = []
        for (index, frame) in drawings.enumerated() where index.isMultiple(of: stride) {
            stops.append((start.addingTimeInterval(frame.start / Self.duration * Self.timelineDuration), frame))
        }
        stops.append((start.addingTimeInterval(Self.timelineDuration), nil))
        return stops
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
    static func load(_ id: String, preview: Bool = false) -> WidgetCrossing? {
        let key = (preview ? "preview." + id : id) as NSString
        if let cached = cache.object(forKey: key) { return cached.crossing }
        func clip(_ action: String) -> URL? {
            Bundle.main.url(forResource: action, withExtension: "gif", subdirectory: "characters/" + id)
        }
        guard let walk = clip("walk"), let jump = clip("jump") ?? clip("cheer"),
              let action = WidgetCrossing(walk: walk, jump: jump, preview: preview) else { return nil }
        cache.setObject(Cached(action), forKey: key)
        return action
    }
}
