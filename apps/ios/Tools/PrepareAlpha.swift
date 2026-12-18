import Foundation
import AVFoundation
import ImageIO

// Transport the existing GhostShell walk and jump to a silent HEVC alpha
// track. The 60 Hz presentation clock is independent of drawing exposures.
@main enum PrepareAlpha {
    enum Failure: Error { case missing, decode, encode }
    static let width = 512, height = 288
    static let fps: Int32 = 60

    struct Clip {
        var cells: [(CGImage, Double)] = []
        var duration: Double = 0
        init(_ path: URL) throws {
            guard let gif = CGImageSourceCreateWithURL(path as CFURL, nil),
                  CGImageSourceGetCount(gif) > 1 else { throw Failure.missing }
            for index in 0..<CGImageSourceGetCount(gif) {
                guard let cel = CGImageSourceCreateImageAtIndex(gif, index, nil),
                      let properties = CGImageSourceCopyPropertiesAtIndex(gif, index, nil) as? [CFString: Any],
                      let gif = properties[kCGImagePropertyGIFDictionary] as? [CFString: Any],
                      let delay = (gif[kCGImagePropertyGIFUnclampedDelayTime] ?? gif[kCGImagePropertyGIFDelayTime]) as? Double,
                      delay > 0 else { throw Failure.decode }
                duration += delay
                cells.append((cel, duration))
            }
        }
    }

    static func main() async throws {
        let folder = URL(fileURLWithPath: CommandLine.arguments[1])
        let file = URL(fileURLWithPath: CommandLine.arguments[2])
        let walk = try Clip(folder.appendingPathComponent("walk.gif"))
        let jump = try Clip(folder.appendingPathComponent("jump.gif"))
        let route: [(Clip, Double, Double, Bool)] = [
            (walk, 0.19, 0.37, false), (walk, 0.37, 0.55, false), (jump, 0.55, 0.81, true),
            (walk, 0.81, 0.63, false), (walk, 0.63, 0.45, false), (jump, 0.45, 0.19, true)
        ]
        let writer = try AVAssetWriter(outputURL: file, fileType: .mov)
        writer.shouldOptimizeForNetworkUse = true
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.hevcWithAlpha,
            AVVideoWidthKey: width, AVVideoHeightKey: height,
            AVVideoCompressionPropertiesKey: [
                AVVideoAverageBitRateKey: 1_500_000, AVVideoAllowFrameReorderingKey: false,
                AVVideoExpectedSourceFrameRateKey: fps, AVVideoMaxKeyFrameIntervalKey: fps
            ]
        ])
        let frames = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
            kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
            kCVPixelBufferCGBitmapContextCompatibilityKey as String: true
        ])
        guard writer.canAdd(input) else { throw Failure.encode }
        writer.add(input)
        guard writer.startWriting() else { throw writer.error ?? Failure.encode }
        defer { if writer.status == .writing { writer.cancelWriting() } }
        writer.startSession(atSourceTime: .zero)
        guard let pool = frames.pixelBufferPool else { throw Failure.encode }
        var frame: Int64 = 0
        var elapsed = 0.0
        for (clip, start, end, airborne) in route {
            let limit = Int64(((elapsed + clip.duration) * Double(fps)).rounded())
            while frame < limit {
                let deadline = ProcessInfo.processInfo.systemUptime + 8
                while !input.isReadyForMoreMediaData {
                    guard writer.status == .writing, ProcessInfo.processInfo.systemUptime < deadline else {
                        throw writer.error ?? Failure.encode
                    }
                    try await Task.sleep(nanoseconds: 2_000_000)
                }
                let t = min(clip.duration, max(0, Double(frame) / Double(fps) - elapsed))
                let u = t / clip.duration
                let drawing = clip.cells.first(where: { $0.1 > t + 0.000001 }) ?? clip.cells[clip.cells.count - 1]
                try autoreleasepool {
                    var optional: CVPixelBuffer?
                    guard CVPixelBufferPoolCreatePixelBuffer(nil, pool, &optional) == kCVReturnSuccess,
                          let buffer = optional else { throw Failure.encode }
                    try draw(buffer, cel: drawing.0, x: start + (end - start) * u,
                             lift: airborne ? 4 * u * (1 - u) : 0, left: end < start)
                    guard frames.append(buffer, withPresentationTime: CMTime(value: frame, timescale: fps)) else {
                        throw writer.error ?? Failure.encode
                    }
                }
                frame += 1
            }
            elapsed += clip.duration
        }
        writer.endSession(atSourceTime: CMTime(value: frame, timescale: fps))
        input.markAsFinished()
        await writer.finishWriting()
        guard writer.status == .completed else { throw writer.error ?? Failure.encode }
        print("HEVC with alpha", frame, "frames", elapsed, "seconds")
    }

    static func draw(_ buffer: CVPixelBuffer, cel: CGImage, x: CGFloat, lift: CGFloat, left: Bool) throws {
        guard CVPixelBufferLockBaseAddress(buffer, []) == kCVReturnSuccess else { throw Failure.encode }
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        let flags = CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue
        guard let g = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height,
                                bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
                                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: flags) else { throw Failure.encode }
        g.clear(CGRect(x: 0, y: 0, width: width, height: height))
        g.translateBy(x: x * CGFloat(width), y: 21)
        if left { g.scaleBy(x: -1, y: 1) }
        g.interpolationQuality = .high
        g.draw(cel, in: CGRect(x: -103, y: -15 + 83 * lift, width: 206, height: 206))
    }
}
