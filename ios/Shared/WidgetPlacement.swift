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
    var directChat = false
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

    // Persist the side where a crossing ends. The actor always comes to
    // rest on the floor, including on systems that omit the transition.
    var onRight: Bool { !step.isMultiple(of: 2) }
    var restingPose: String { sleeping ? "sleep" : "idle" }
    var canRoam: Bool { roaming && !sleeping && !tools }

    func entry(after ticks: Int) -> Self {
        var next = self
        if canRoam { next.step = (step + ticks) % 2 }
        return next
    }
    mutating func play() {
        sleeping = false
        step = onRight ? 0 : 1
    }
}

// One welcome crossing after setup, then a stable five-minute cadence.
// A reload partway through the timeline must not restart the route.
struct HomeRoute {
    static let interval: TimeInterval = 300
    static let welcome: TimeInterval = 45
    let first: Date

    func ticks(at now: Date) -> Int {
        guard now >= first else { return 0 }
        return 1 + Int(now.timeIntervalSince(first) / Self.interval)
    }
    func dates(from now: Date, count: Int = 6) -> [Date] {
        let elapsed = ticks(at: now)
        return [now] + (0..<count).map { first.addingTimeInterval(Double($0 + elapsed) * Self.interval) }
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
