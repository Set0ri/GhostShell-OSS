import Foundation
import CoreGraphics

enum HomeSize: String, CaseIterable, Identifiable, Codable {
    case small, medium, large
    var id: String { rawValue }

    // Before the first placement there is no WidgetKit displaySize. Use an
    // estimate and allow fine adjustment on devices with nonstandard grids.
    func estimate(on screen: CGSize) -> CGSize {
        let span = min(screen.width, screen.height) * 0.878
        let single = span * 0.466
        return CGSize(width: self == .small ? single : span,
                      height: self == .large ? span * 1.046 : single)
    }
}

struct WallpaperPlacement: Codable, Equatable {
    var x: CGFloat = 0.5
    var y: CGFloat = 0.31
    var zoom: CGFloat = 1

    // Normalized coordinates survive scaling the screenshot to the editor.
    // The returned rectangle always fits the source, including at the edges.
    func rect(in canvas: CGSize, screen: CGSize, widget: CGSize) -> CGRect {
        guard min(canvas.width, canvas.height, widget.width, widget.height, screen.width, screen.height) > 0 else { return .zero }
        let scale = min(canvas.width / screen.width, canvas.height / screen.height) * min(1.2, max(0.8, zoom))
        let factor = min(scale, canvas.width / widget.width, canvas.height / widget.height)
        let w = widget.width * factor, h = widget.height * factor
        return CGRect(x: max(0, min(canvas.width - w, canvas.width * x - w / 2)),
                      y: max(0, min(canvas.height - h, canvas.height * y - h / 2)), width: w, height: h)
    }
}

struct HomeCompanion: Codable, Equatable {
    var id = "ghostshell"
    var name = "GhostShell"
    var directChat = true
    var roaming = true
    var sleeping = false
    var tools = false
    var step = 0

    mutating func select(_ id: String, _ name: String) {
        if self.id != id { sleeping = false; step = 0 }
        self.id = id
        self.name = name
        tools = false
    }

    struct Spot {
        let x, y: CGFloat
        let pose: String
    }

    // Whole poses from the installed action set. WidgetKit interpolates
    // placement between entries, never the character drawing itself.
    private static let route: [Spot] = [
        Spot(x: 0.5, y: 0.65, pose: "idle"), Spot(x: 0.82, y: 0.74, pose: "walk"),
        Spot(x: 0.64, y: 0.1, pose: "jump"), Spot(x: 0.28, y: 0.57, pose: "cheer"),
        Spot(x: 0.06, y: 0.78, pose: "sit"), Spot(x: 0.46, y: 0.42, pose: "walk"),
        Spot(x: 0.94, y: 0.18, pose: "wave"), Spot(x: 0.72, y: 0.82, pose: "sit")
    ]
    var spot: Spot {
        if sleeping { return Spot(x: 0.5, y: 0.85, pose: "sleep") }
        return Self.route[step % Self.route.count]
    }
    func entry(after ticks: Int) -> Self {
        var next = self
        if roaming && !sleeping { next.step = (step + ticks) % Self.route.count }
        return next
    }
    mutating func play() {
        sleeping = false
        step = (step + 1) % Self.route.count
    }
}

enum HomePosition: String, CaseIterable, Identifiable {
    case one, two, three, four
    var id: String { rawValue }
    var number: Int { (Self.allCases.firstIndex(of: self) ?? 0) + 1 }
}

extension WallpaperPlacement {
    // Keep an identical pixel extent moving across fractional screen coordinates.
    func pixelRect(in pixels: CGSize, screen: CGSize, widget: CGSize) -> CGRect {
        let raw = rect(in: pixels, screen: screen, widget: widget)
        let w = raw.width.rounded(), h = raw.height.rounded()
        return CGRect(x: min(pixels.width - w, raw.minX.rounded()),
                      y: min(pixels.height - h, raw.minY.rounded()), width: w, height: h)
    }
}
