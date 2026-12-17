import Foundation
import CoreGraphics

@main
struct TestWidgetPlacement {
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
        var state = HomeCompanion()
        precondition(state.entry(after: 1).spot.pose == "walk")
        state.tools = true
        state.sleeping = true
        precondition(state.entry(after: 2).spot.pose == "sleep")
        state.play()
        precondition(!state.sleeping && state.step == 1)
        state.select("ignis", "Ignis")
        precondition(!state.tools && state.step == 0)
        state.roaming = false
        precondition(state.entry(after: 13) == state)
        let data = try JSONEncoder().encode(state)
        let loaded = try JSONDecoder().decode(HomeCompanion.self, from: data)
        precondition(state == loaded)
        print("Wallpaper geometry, placement scaling, route and rest checks passed.")
    }
}
