import XCTest

final class Tour: XCTestCase {
    func testCompanions() {
        let app = XCUIApplication()
        app.launchArguments = ["-shell", "ghostshell", "-rooftop", "NO"]
        app.launch()
        func hold(_ duration: TimeInterval) { Thread.sleep(forTimeInterval: duration) }
        func press(_ name: String, _ pause: TimeInterval = 1.65) {
            let button = app.buttons[name].firstMatch
            if button.exists && button.isHittable {
                button.tap()
            } else {
                let text = app.staticTexts[name].firstMatch
                guard text.exists && text.isHittable else { print("Unavailable: " + name); return }
                text.tap()
            }
            print("TOUR \(Date().timeIntervalSince1970) \(name)")
            hold(pause)
        }
        guard app.wait(for: .runningForeground, timeout: 15) else { XCTFail("Launch failed"); return }
        hold(2)
        press("Walk")
        press("Jump")
        press("Cheer")
        press("Change scene", 2)
        press("Orbi Pink", 2)
        press("Run")
        press("Change scene")
        press("Sit")
        press("GhostShell")
        press("Sleep", 2)
        press("Idle")
        app.swipeUp()
        hold(1.6)
        press("Ignis", 1)
        app.swipeDown()
        hold(2.2)
        press("Cheer", 2)
        press("Change scene", 2)
        press("Walk", 2)
    }
}
