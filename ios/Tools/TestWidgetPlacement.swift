import Foundation
import CoreGraphics

@main
struct TestWidgetPlacement {
    static func fixture(_ boxes: [CGRect]) -> CGImage {
        let ctx = CGContext(data: nil, width: 1200, height: 2400, bitsPerComponent: 8, bytesPerRow: 0,
                            space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
        ctx.setFillColor(red: 0.1, green: 0.2, blue: 0.4, alpha: 1)
        ctx.fill(CGRect(x: 0, y: 0, width: 1200, height: 2400))
        ctx.setFillColor(red: 0.8, green: 0.9, blue: 1, alpha: 1)
        for rect in boxes {
            let frame = CGRect(x: rect.minX, y: 2400 - rect.maxY, width: rect.width, height: rect.height)
            ctx.addPath(CGPath(roundedRect: frame, cornerWidth: 42, cornerHeight: 42, transform: nil))
            ctx.fillPath()
        }
        return ctx.makeImage()!
    }

    static func main() throws {
        for screen in [CGSize(width: 402, height: 874), CGSize(width: 390, height: 844), CGSize(width: 1024, height: 768)] {
            for size in HomeSize.allCases {
                let widget = size.estimate(on: screen)
                for x in [-1.0, 0.0, 0.3, 0.6, 1.0, 1.5] {
                    for zoom in [0.8, 1.0, 1.2] {
                        let position = WallpaperPlacement(x: x, y: 1 - x, zoom: zoom)
                        let rect = position.rect(in: screen, screen: screen, widget: widget)
                        let pixels = position.rect(in: CGSize(width: screen.width * 3, height: screen.height * 3), screen: screen, widget: widget)
                        precondition(rect.minX >= 0 && rect.minY >= 0 && rect.maxX <= screen.width + 0.001 && rect.maxY <= screen.height + 0.001)
                        precondition(abs(pixels.midX - rect.midX * 3) < 0.001 && abs(pixels.midY - rect.midY * 3) < 0.001)
                        precondition(abs(pixels.width / pixels.height - widget.width / widget.height) < 0.001)
                    }
                }
            }
        }
        let known = WallpaperPlacement(x: 0.25, y: 0.25).rect(in: CGSize(width: 1200, height: 2400),
            screen: CGSize(width: 400, height: 800), widget: CGSize(width: 160, height: 160))
        precondition(known == CGRect(x: 60, y: 360, width: 480, height: 480))
        let clean = fixture([])
        let box = CGRect(x: 631, y: 1413, width: 480, height: 480)
        let noise = CGRect(x: 100, y: 60, width: 95, height: 33)
        let guide = fixture([box, noise])
        let matched = WallpaperMatch.locate(source: clean, guide: guide, footprint: box.size)!
        precondition(abs(matched.x * 1200 - box.midX) < 3 && abs(matched.y * 2400 - box.midY) < 3)
        precondition(WallpaperMatch.locate(source: clean, guide: clean, footprint: box.size) == nil)
        precondition(WallpaperMatch.locate(source: clean, guide: fixture([box, known]), footprint: box.size) == nil)
        let iconChanges = (0..<6).map { CGRect(x: 30 + $0 * 190, y: 240, width: 135, height: 160) }
        let changed = WallpaperMatch.locate(source: clean, guide: fixture([box] + iconChanges), footprint: box.size)
        precondition(changed == matched)
        let moved = WallpaperPlacement(x: matched.x, y: matched.y)
        let pixels = CGSize(width: 1200, height: 2400)
        let one = moved.pixelRect(in: pixels, screen: pixels, widget: box.size)
        let two = WallpaperPlacement(x: moved.x + 1 / pixels.width, y: moved.y).pixelRect(in: pixels, screen: pixels, widget: box.size)
        precondition(one == box)
        precondition(one.offsetBy(dx: 1, dy: 0) == two)
        for rect in [CGRect(x: 56, y: 283, width: 1061, height: 491),
                     CGRect(x: 61, y: 911, width: 1061, height: 1095),
                     CGRect(x: 603, y: 355, width: 501, height: 501)] {
            let point = WallpaperMatch.locate(source: clean, guide: fixture([rect, noise]), footprint: rect.size)!
            let found = WallpaperPlacement(x: point.x, y: point.y).pixelRect(in: pixels, screen: pixels, widget: rect.size)
            precondition(found == rect)
        }
        var state = HomeCompanion()
        precondition(!state.directChat && !state.tools && state.canRoam)
        let now = Date(timeIntervalSinceReferenceDate: 8_000)
        let route = HomeRoute(first: now.addingTimeInterval(HomeRoute.welcome))
        let dates = route.dates(from: now)
        precondition(dates.count == 7 && route.ticks(at: now) == 0)
        precondition(dates[1].timeIntervalSince(now) == 45)
        for index in 1..<dates.count {
            let tick = dates[index]
            precondition(route.ticks(at: tick) == index)
            precondition(route.ticks(at: tick.addingTimeInterval(-0.01)) == index - 1)
            precondition(route.dates(from: tick)[1].timeIntervalSince(tick) == 300)
            precondition(state.entry(after: index).onRight == (index % 2 == 1))
        }
        state.tools = true
        precondition(state.entry(after: 1) == state)
        state.sleeping = true
        precondition(state.entry(after: 1).restingPose == "sleep")
        state.play()
        precondition(!state.sleeping && state.step == 1)
        state.select("ignis", "Ignis")
        precondition(!state.tools && state.step == 0)
        state.roaming = false
        precondition(state.entry(after: 13) == state)
        let bundle = URL(fileURLWithPath: "assets/characters/ghostshell")
        let crossing = WidgetCrossing(walk: bundle.appendingPathComponent("walk.gif"), jump: bundle.appendingPathComponent("jump.gif"))!
        let preview = WidgetCrossing(walk: bundle.appendingPathComponent("walk.gif"), jump: bundle.appendingPathComponent("jump.gif"), preview: true)!
        precondition(preview.drawings.count == 48 && preview.drawings.last!.end == crossing.drawings.last!.end)
        precondition(crossing.drawings.count == 24 && WidgetCrossing.timelineDuration < 5)
        precondition(crossing.drawings.prefix(12).allSatisfy { $0.lift == 0 })
        precondition(crossing.drawings[17].lift > 0.98)
        for detail in [true, false] {
            let stops = crossing.stops(starting: now, detailed: detail)
            precondition(stops.count == (detail ? 25 : 13))
            precondition(stops[0].0 == now && stops[0].1!.lift == 0)
            precondition(stops.last!.1 == nil && stops.last!.0 == now.addingTimeInterval(WidgetCrossing.timelineDuration))
            precondition(stops.contains { ($0.1?.lift ?? 0) > 0.95 })
            // A host that samples this timeline once per second must still
            // show distinct steps, the jump and a resting endpoint.
            let sampled = (0...8).map { offset in
                stops.last { $0.0 <= now.addingTimeInterval(Double(offset)) }!.1
            }
            precondition(sampled.compactMap { $0 }.filter { $0.lift == 0 }.count >= 3)
            precondition(sampled.contains { ($0?.lift ?? 0) > 0.80 } && sampled.last! == nil)
            for (a, b) in zip(stops, stops.dropFirst()) {
                precondition(a.0 < b.0 && a.1!.progress < (b.1?.progress ?? 1))
            }
        }
        for (a, b) in zip(crossing.drawings, crossing.drawings.dropFirst()) {
            precondition(abs(a.end - b.start) < 0.0001)
        }
        let data = try JSONEncoder().encode(state)
        let loaded = try JSONDecoder().decode(HomeCompanion.self, from: data)
        precondition(state == loaded)
        print("Wallpaper geometry, guide detection, ambiguous matches, pixel nudging, route and rest checks passed.")
    }
}
