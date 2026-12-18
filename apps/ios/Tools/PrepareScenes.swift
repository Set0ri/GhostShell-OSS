import Foundation
import AVFoundation
import CoreGraphics
import ImageIO

// A silent video of existing whole-frame clips on their own card scene.
// Encode on the build Mac so the phone only needs its native video decoder.
enum ShellFilm {
    enum Failure: Error { case missingArt, badFrame, encoder }
    static let width = 512, height = 416

    static func render(folder: URL, artwork: URL, floor: Double, output: URL) async throws {
        guard let source = CGImageSourceCreateWithURL(artwork as CFURL, nil),
              let world = CGImageSourceCreateImageAtIndex(source, 0, nil) else { throw Failure.missingArt }
        let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
            AVVideoCompressionPropertiesKey: [
                AVVideoAverageBitRateKey: 760_000, AVVideoAllowFrameReorderingKey: false
            ]
        ])
        let frames = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
            kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
            kCVPixelBufferCGBitmapContextCompatibilityKey as String: true
        ])
        writer.add(input)
        guard writer.startWriting() else { throw writer.error ?? Failure.encoder }
        writer.startSession(atSourceTime: .zero)
        defer { if writer.status == .writing { writer.cancelWriting() } }
        guard let pool = frames.pixelBufferPool else { throw Failure.encoder }
        var time = CMTime.zero
        func clip(_ action: String) -> URL { folder.appendingPathComponent(action + ".gif") }
        let leap = FileManager.default.fileExists(atPath: clip("jump").path) ? "jump" : "cheer"
        // Normalized path across the platform. Mirror the whole return walk.
        let route: [(String, CGFloat, CGFloat)] = [
            ("idle", 0.5, 0.5), ("walk", 0.5, 0.68), (leap, 0.68, 0.68),
            ("walk", 0.68, 0.5), ("walk", 0.5, 0.32), ("idle", 0.32, 0.32),
            ("walk", 0.32, 0.5), ("cheer", 0.5, 0.5)
        ]
        for (action, start, end) in route {
            guard let gif = CGImageSourceCreateWithURL(clip(action) as CFURL, nil) else { throw Failure.missingArt }
            let count = CGImageSourceGetCount(gif)
            for index in 0..<count {
                try Task.checkCancellation()
                let deadline = ProcessInfo.processInfo.systemUptime + 5
                while !input.isReadyForMoreMediaData {
                    guard writer.status == .writing, ProcessInfo.processInfo.systemUptime < deadline else {
                        throw writer.error ?? Failure.encoder
                    }
                    try await Task.sleep(nanoseconds: 2_000_000)
                }
                let u = CGFloat(index) / CGFloat(max(1, count - 1))
                try autoreleasepool {
                    guard let cel = CGImageSourceCreateImageAtIndex(gif, index, nil) else { throw Failure.badFrame }
                    var buffer: CVPixelBuffer?
                    guard CVPixelBufferPoolCreatePixelBuffer(nil, pool, &buffer) == kCVReturnSuccess,
                          let buffer else { throw Failure.encoder }
                    let x = start + (end - start) * u
                    let lift: CGFloat = action == "jump" ? 4 * u * (1 - u) : 0
                    try draw(buffer, world: world, floor: floor, cel: cel, x: x, left: end < start, lift: lift)
                    guard frames.append(buffer, withPresentationTime: time) else { throw writer.error ?? Failure.encoder }
                    let properties = CGImageSourceCopyPropertiesAtIndex(gif, index, nil) as? [CFString: Any]
                    let info = properties?[kCGImagePropertyGIFDictionary] as? [CFString: Any]
                    let seconds = (info?[kCGImagePropertyGIFUnclampedDelayTime] ?? info?[kCGImagePropertyGIFDelayTime]) as? Double
                    time = time + CMTime(seconds: max(0.01, seconds ?? 0.1), preferredTimescale: 600)
                }
            }
        }
        writer.endSession(atSourceTime: time)
        input.markAsFinished()
        await writer.finishWriting()
        guard writer.status == .completed else { throw writer.error ?? Failure.encoder }
    }

    private static func draw(_ buffer: CVPixelBuffer, world: CGImage, floor: Double, cel: CGImage,
                             x: CGFloat, left: Bool, lift: CGFloat) throws {
        guard CVPixelBufferLockBaseAddress(buffer, []) == kCVReturnSuccess else { throw Failure.encoder }
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        let flags = CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue
        guard let g = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height,
                                bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
                                space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: flags) else { throw Failure.encoder }
        let w = CGFloat(width), h = CGFloat(height), ground = h * 0.21
        let artHeight = w * CGFloat(world.height) / CGFloat(world.width)
        g.draw(world, in: CGRect(x: 0, y: ground - artHeight * (1 - floor / 100), width: w, height: artHeight))
        g.translateBy(x: w * x, y: ground)
        g.setFillColor(gray: 0, alpha: 0.24 - 0.14 * lift)
        g.fillEllipse(in: CGRect(x: -57, y: -9, width: 114, height: 18))
        if left { g.scaleBy(x: -1, y: 1) }
        let size = h * 0.68
        g.draw(cel, in: CGRect(x: -size / 2, y: -size * 0.08 + h * 0.13 * lift, width: size, height: size))
    }
}

@main
struct PrepareScenes {
    struct Print: Decodable { let art: String; let floor: Double }

    static func main() async throws {
        let root = URL(fileURLWithPath: CommandLine.arguments[1])
        let out = URL(fileURLWithPath: CommandLine.arguments[2])
        let index = root.appendingPathComponent("shared/android/prints/index.json")
        let prints = try JSONDecoder().decode([String: Print].self, from: Data(contentsOf: index))
        try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
        for (id, card) in prints.sorted(by: { $0.key < $1.key }) {
            let folder = root.appendingPathComponent("assets/characters/" + id)
            let artwork = root.appendingPathComponent("desktop_electron/renderer/assets/shelldex/still-worlds/" + card.art + ".webp")
            let file = out.appendingPathComponent(id + ".mp4")
            let temp = out.appendingPathComponent(UUID().uuidString + ".mp4")
            try await ShellFilm.render(folder: folder, artwork: artwork, floor: card.floor, output: temp)
            if FileManager.default.fileExists(atPath: file.path) {
                _ = try FileManager.default.replaceItemAt(file, withItemAt: temp)
            } else {
                try FileManager.default.moveItem(at: temp, to: file)
            }
        }
    }
}
