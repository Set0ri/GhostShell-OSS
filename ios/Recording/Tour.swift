import XCTest

final class Tour: XCTestCase {
    let app = XCUIApplication()
    override func setUpWithError() throws {
        continueAfterFailure = false
        app.launchArguments += ["-live", name.contains("testLive") ? "YES" : "NO", "-shell", "ghostshell", "-nightMode", "NO", "-singleCard", "NO"]
        app.launch()
        pause(1.4)
    }
    func pause(_ time: Double = 0.78) { Thread.sleep(forTimeInterval: time) }
    func item(_ key: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: key).firstMatch
    }
    func tap(_ key: String, _ delay: Double = 0.78) {
        let target = item(key)
        XCTAssertTrue(target.waitForExistence(timeout: 5), "Missing " + key)
        target.tap()
        pause(delay)
    }
    func deploy() {
        tap("next")
        tap("next")
        tap("next", 1.1)
        XCTAssertEqual(item("selectedShell").label, "Orbi Pink")
        tap("deploy", 1.4)
        XCTAssertTrue(item("recall").exists)
        XCTAssertTrue(item("floating.orbi_pink").waitForExistence(timeout: 3))
    }
    func testCompanions() {
        deploy()
        tap("floating.orbi_pink")
        tap("tray.cheer", 1.5)
        tap("tray.size")
        tap("tray.pin")
        tap("tray.pin")
        tap("tray.sleep", 1.35)
        tap("tray.sleep")
        tap("tray.talk")
        tap("chat.jump", 1.5)
        tap("chat.cheer", 1.4)
        tap("tab.Shells")
        tap("floating.orbi_pink")
        tap("tray.recall")
        XCTAssertFalse(item("floating.orbi_pink").exists)
        XCTAssertTrue(item("deploy").exists)
    }
    func testGallery() {
        tap("card.ghostshell", 1.25)
        for _ in 0..<3 {
            let start = app.coordinate(withNormalizedOffset: CGVector(dx: 0.81, dy: 0.47))
            start.press(forDuration: 0.04, thenDragTo: app.coordinate(withNormalizedOffset: CGVector(dx: 0.18, dy: 0.47)), withVelocity: .fast, thenHoldForDuration: 0)
            pause(1.1)
        }
        tap("closeCard", 1.15)
        XCTAssertNotEqual(item("selectedShell").label, "GhostShell")
        tap("swarm", 1.2)
        tap("deploy", 2.2)
        for name in ["ghostshell", "orbi_pink", "ignis"] { XCTAssertTrue(item("floating." + name).exists) }
        tap("recall", 1.2)
        XCTAssertFalse(item("floating.ignis").exists)
        tap("tab.Lab")
        tap("lab.jump", 1.3)
        tap("scene", 1.3)
        tap("lab.cheer", 1.4)
        tap("tab.Settings", 1.5)
    }
    func testDragRecall() {
        tap("deploy", 1.3)
        let actor = item("floating.ghostshell")
        let middle = app.coordinate(withNormalizedOffset: CGVector(dx: 0.31, dy: 0.54))
        actor.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).press(forDuration: 0.22, thenDragTo: middle, withVelocity: .slow, thenHoldForDuration: 0.1)
        pause()
        XCTAssertLessThan(actor.frame.midX, app.frame.width * 0.45)
        let target = app.coordinate(withNormalizedOffset: CGVector(dx: 0.50, dy: 0.905))
        actor.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).press(forDuration: 0.21, thenDragTo: target, withVelocity: .slow, thenHoldForDuration: 0.4)
        pause(1.3)
        XCTAssertFalse(actor.exists)
        XCTAssertTrue(item("deploy").exists)
    }
    func testLiveActivity() {
        tap("deploy", 2.2)
        tap("tab.Settings", 1.2)
        XCTAssertTrue(app.staticTexts["Live on the Lock Screen"].waitForExistence(timeout: 4))
        XCUIDevice.shared.press(.home)
        pause(2.5)
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        let allow = home.alerts.buttons["Allow"].firstMatch
        if allow.exists { allow.tap(); pause() }
        home.coordinate(withNormalizedOffset: CGVector(dx: 0.50, dy: 0.035)).press(forDuration: 1.0)
        pause(2)
        let snooze = home.buttons["Snooze"].firstMatch
        if snooze.waitForExistence(timeout: 2) {
            snooze.tap()
            pause(1.1)
            let wake = home.buttons["Wake"].firstMatch
            XCTAssertTrue(wake.waitForExistence(timeout: 3))
            wake.tap()
            pause()
        }
        let recall = home.buttons["Recall"].firstMatch
        if recall.waitForExistence(timeout: 3) {
            recall.tap()
            pause(1)
            app.activate()
            tap("tab.Shells")
            XCTAssertFalse(item("floating.ghostshell").exists)
        } else {
            app.activate()
            tap("tab.Shells")
            XCTAssertTrue(item("floating.ghostshell").exists)
            tap("recall")
        }
    }
}
