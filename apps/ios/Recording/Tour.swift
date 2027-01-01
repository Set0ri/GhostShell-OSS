import XCTest
import UIKit

final class Tour: XCTestCase {
    let app = XCUIApplication()
    override func setUpWithError() throws {
        continueAfterFailure = false
        app.launchArguments += ["-live", "YES", "-shell", "ghostshell", "-nightMode", "NO", "-singleCard", "NO"]
        if !name.contains("testPictureInPicture") {
            app.launchArguments += ["-floatOnDeploy", "NO"]
        }
        if name.contains("testSwarmAndLab") || name.contains("testDragRecall") {
            // Keep the touch targets stationary during scripted touches.
            app.launchArguments += ["-physical_behavior", "still"]
        }
        app.launch()
        pause(1.4)
    }
    func pause(_ time: Double = 0.78) { Thread.sleep(forTimeInterval: time) }
    func item(_ key: String) -> XCUIElement {
        app.descendants(matching: .any).matching(identifier: key).firstMatch
    }
    func tap(_ key: String, _ delay: Double = 0.78) {
        let target = item(key)
        XCTAssertTrue(target.exists || target.waitForExistence(timeout: 5), "Missing " + key)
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
        item("floating.orbi_pink").press(forDuration: 0.65)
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
        item("floating.orbi_pink").press(forDuration: 0.65)
        tap("tray.recall")
        XCTAssertFalse(item("floating.orbi_pink").exists)
        XCTAssertTrue(item("deploy").exists)
    }
    func testDeploymentMenu() {
        tap("deploy.options", 1.2)
        let option = app.buttons["In app only"].firstMatch
        if option.exists { option.tap() } else { tap("deploy.inApp") }
        XCTAssertTrue(item("floating.ghostshell").waitForExistence(timeout: 5))
        XCTAssertFalse(item("scene.close").exists)
        tap("tab.Settings")
        XCTAssertTrue(app.staticTexts["Deployed in GhostShell only"].waitForExistence(timeout: 5))
        item("floating.ghostshell").press(forDuration: 0.65)
        XCTAssertTrue(item("tray.dashboard").waitForExistence(timeout: 3))
        XCTAssertEqual(item("tray.dashboard").frame.midY, item("tray.talk").frame.midY, accuracy: 1)
        tap("tray.dashboard")
        XCTAssertFalse(item("tray.dashboard").exists)
        XCTAssertTrue(item("floating.ghostshell").exists)
        tap("recall")
        tap("card.ghostshell")
        tap("deploy.options")
        let cardOption = app.buttons["In app only"].firstMatch
        if cardOption.exists { cardOption.tap() } else { tap("deploy.inApp") }
        XCTAssertTrue(item("floating.ghostshell").waitForExistence(timeout: 5))
        XCTAssertFalse(item("closeCard").exists)
        tap("recall")
    }

    func testHomeWidget() {
        tap("deploy.options", 1.1)
        let option = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Home Screen widget'")).firstMatch
        if option.exists { option.tap() } else { tap("deploy.widget") }
        XCTAssertTrue(item("home.save").waitForExistence(timeout: 6))
        app.segmentedControls.buttons["Large"].firstMatch.tap()
        pause()
        app.segmentedControls.buttons["Tools"].firstMatch.tap()
        tap("home.preview.tools")
        tap("home.preview.play", 1.3)
        tap("home.preview.rest")
        tap("home.preview.rest")
        tap("home.preview.close")
        tap("home.save")
        let done = app.alerts.buttons["Done"].firstMatch
        XCTAssertTrue(done.waitForExistence(timeout: 4), "App Group or widget save failed")
        done.tap()
        pause()
        tap("deploy.options")
        if option.exists { option.tap() } else { tap("deploy.widget") }
        XCTAssertTrue(item("home.save").waitForExistence(timeout: 5))
        XCTAssertTrue(app.segmentedControls.buttons["Tools"].firstMatch.isSelected)
        app.segmentedControls.buttons["Chat"].firstMatch.tap()
        XCTAssertTrue(app.segmentedControls.buttons["Chat"].firstMatch.isSelected)
        app.segmentedControls.buttons["Tools"].firstMatch.tap()
        tap("home.save")
        XCTAssertTrue(done.waitForExistence(timeout: 4))
        done.tap()
    }

    func testWallpaper() throws {
        #if !targetEnvironment(simulator)
        throw XCTSkip("Uses a disposable simulator screenshot.")
        #endif
        tap("deploy.options")
        let option = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Home Screen widget'")).firstMatch
        if option.exists { option.tap() } else { tap("deploy.widget") }
        tap("home.photo", 1.8)
        // A fresh simulator can spend tens of seconds loading the Photos
        // service. Wait for the grid itself, not just its sheet or spinner.
        let photo = app.collectionViews.cells.firstMatch
        let image = app.images.matching(NSPredicate(format: "label CONTAINS[c] 'screenshot'")).firstMatch
        let deadline = Date().addingTimeInterval(95)
        var picked = false
        while Date() < deadline {
            let item = image.exists ? image : photo
            if item.exists && item.isHittable && item.frame.height > 55 {
                item.tap()
                picked = true
                break
            }
            pause(1.0)
        }
        XCTAssertTrue(picked, "Photos did not expose a screenshot or image cell")
        pause()
        let confirm = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Add' OR label == 'Done' OR label == 'Open' OR label == 'Choose'")).firstMatch
        if confirm.waitForExistence(timeout: 5), confirm.isHittable { confirm.tap() }
        let frame = item("wallpaper.frame")
        XCTAssertTrue(frame.waitForExistence(timeout: 25), "The selected screenshot did not open the editor")
        let from = frame.coordinate(withNormalizedOffset: CGVector(dx: 0.50, dy: 0.32))
        let to = frame.coordinate(withNormalizedOffset: CGVector(dx: 0.50, dy: 0.64))
        from.press(forDuration: 0.2, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 0.3)
        pause()
        tap("wallpaper.use", 1.4)
        XCTAssertTrue(app.buttons["Clear wallpaper"].firstMatch.waitForExistence(timeout: 8))
        tap("home.save")
        let done = app.alerts.buttons["Done"].firstMatch
        XCTAssertTrue(done.waitForExistence(timeout: 4))
        done.tap()
        pause()
        tap("deploy.options")
        if option.exists { option.tap() } else { tap("deploy.widget") }
        XCTAssertTrue(app.buttons["Clear wallpaper"].firstMatch.waitForExistence(timeout: 5))
    }

    func testWidgetOnHomeScreen() throws {
        #if targetEnvironment(simulator)
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        XCUIDevice.shared.press(.home)
        pause(2)
        let icon = home.icons["GhostShell"].firstMatch
        if !icon.exists || !icon.isHittable { home.swipeLeft(); pause(1.3) }
        guard icon.exists, icon.isHittable else { throw XCTSkip("No visible GhostShell icon on the simulator Home Screen.") }
        icon.press(forDuration: 1.1)
        pause(1.2)
        let medium = home.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'medium' AND label CONTAINS[c] 'widget'")).firstMatch
        guard medium.waitForExistence(timeout: 3), medium.isHittable else {
            throw XCTSkip("SpringBoard did not offer a medium widget shortcut.")
        }
        medium.tap()
        pause(2)
        let done = home.buttons["Done"].firstMatch
        if done.exists && done.isHittable { done.tap(); pause() }
        let tools = home.buttons["Show tools"].firstMatch
        XCTAssertTrue(tools.waitForExistence(timeout: 10), "Widget failed to display its tray button")
        tools.tap()
        let play = home.buttons["Play"].firstMatch
        XCTAssertTrue(play.waitForExistence(timeout: 6))
        play.tap()
        pause(2)
        let chat = home.descendants(matching: .any).matching(identifier: "Chat").firstMatch
        XCTAssertTrue(chat.waitForExistence(timeout: 5))
        chat.tap()
        XCTAssertTrue(item("chatShell").waitForExistence(timeout: 8))
        XCTAssertEqual(item("chatShell").label, "GhostShell")
        #else
        throw XCTSkip("The widget placement tour uses a disposable simulator.")
        #endif
    }

    func testWallpaperOnHomeScreen() throws {
        #if targetEnvironment(simulator) && GHOSTSHELL_WIDGET_TOUR
        let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        XCUIDevice.shared.press(.home)
        pause(2.5)
        let icon = home.icons["GhostShell"].firstMatch
        if !icon.exists || !icon.isHittable { home.swipeLeft(); pause(1.3) }
        XCTAssertTrue(icon.isHittable)
        let original = icon.frame
        let first = XCUIScreen.main.screenshot()
        let done = home.buttons["Done"].firstMatch
        let before = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("SpringBoard-before.png")
        let reference = try? Data(contentsOf: before)
        print("Wallpaper reference", reference?.count ?? 0)
        // If this simulator cleared the runner documents during installation,
        // move the icon in edit mode to expose the original wallpaper.
        var moved = original
        var other: XCUIScreenshot?
        if reference == nil {
            home.coordinate(withNormalizedOffset: CGVector(dx: 0.6, dy: 0.67)).press(forDuration: 1.6)
            pause(1.4)
            let from = icon.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5))
            from.press(forDuration: 0.4, thenDragTo: home.coordinate(withNormalizedOffset: CGVector(dx: 0.39, dy: 0.61)),
                       withVelocity: .slow, thenHoldForDuration: 1.1)
            pause()
            if done.exists && done.isHittable { done.tap() }
            pause(2)
            moved = icon.frame
            other = XCUIScreen.main.screenshot()
        }
        print("Home icon positions", original, moved)
        // The Home Screen owns the labels. This run only changes the layout
        // on the disposable simulator, before measuring or matching a crop.
        func chooseLargeIcons() {
            let empty = home.coordinate(withNormalizedOffset: CGVector(dx: 0.63, dy: 0.68))
            empty.press(forDuration: 1.45)
            pause(1.3)
            let edit = home.buttons["Edit"].firstMatch
            if edit.waitForExistence(timeout: 4) {
                edit.tap()
                pause()
                let custom = home.buttons.matching(NSPredicate(format: "label BEGINSWITH[c] 'Customize'")).firstMatch
                if custom.waitForExistence(timeout: 4) {
                    custom.tap()
                    pause(1.5)
                    let large = home.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'large'")).firstMatch
                    if large.waitForExistence(timeout: 4), large.isHittable {
                        print("Home Screen size selector", large.label)
                        large.tap()
                        pause(1.6)
                    } else {
                        print("Home Screen size controls", home.buttons.allElementsBoundByIndex.map { $0.label }.prefix(18))
                    }
                    home.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.34)).tap()
                    pause()
                } else { empty.tap(); pause() }
            }
            if done.exists && done.isHittable { done.tap(); pause() }
        }
        chooseLargeIcons()
        pause(3)
        let screen = home.frame
        let location = CGPoint(x: moved.midX / screen.width, y: moved.midY / screen.height)
        home.coordinate(withNormalizedOffset: CGVector(dx: location.x, dy: location.y)).press(forDuration: 1.1)
        pause(1.2)
        let medium = home.buttons["Medium-sized widget"].firstMatch
        XCTAssertTrue(medium.waitForExistence(timeout: 10))
        medium.tap()
        pause(3.2)
        if done.exists && done.isHittable { done.tap(); pause() }
        pause(4)
        // A loose search area on this simulator only. The app gets both
        // unmodified screenshots and must locate the widget independently.
        let frame = CGRect(x: screen.width * 0.05, y: screen.height * 0.315,
                           width: screen.width * 0.90, height: screen.height * 0.203)
        let top = frame.minY
        let clean: Data
        if let reference { clean = reference }
        else if top > original.maxY { clean = first.pngRepresentation }
        else if let other, frame.maxY < moved.minY { clean = other.pngRepresentation }
        else { XCTFail("No clear wallpaper under the widget."); return }
        let guide = XCUIScreen.main.screenshot()
        print("Home widget tool bounds", frame)
        app.activate()
        pause()
        UIPasteboard.general.setItems([["public.png": clean], ["public.png": guide.pngRepresentation]],
                                      options: [.localOnly: true, .expirationDate: Date().addingTimeInterval(250)])
        tap("deploy.options")
        let option = app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Home Screen widget'")).firstMatch
        if option.exists { option.tap() } else { tap("deploy.widget") }
        let paste = item("home.paste")
        if paste.waitForExistence(timeout: 4) { paste.tap() } else { app.buttons["Paste"].firstMatch.tap() }
        pause(1.2)
        let consent = home.alerts.buttons["Allow Paste"].firstMatch
        if consent.waitForExistence(timeout: 2) { consent.tap() }
        XCTAssertTrue(item("home.matched").waitForExistence(timeout: 18), "Automatic position detection was inconclusive")
        pause(2.5)
        tap("home.save")
        let accepted = app.alerts.buttons["Done"].firstMatch
        XCTAssertTrue(accepted.waitForExistence(timeout: 6))
        accepted.tap()
        pause(1.4)
        XCUIDevice.shared.press(.home)
        pause(6)
        XCTAssertFalse(home.buttons["Close tools"].firstMatch.exists)
        XCTAssertFalse(home.buttons["Play"].firstMatch.exists)
        // Sample only. There are no taps, intent calls, or forced timeline
        // reloads between these screenshots.
        let placed = frame
        func shellPoint() -> CGPoint? {
            let shot = XCUIScreen.main.screenshot().image
            guard let cg = shot.cgImage else { return nil }
            let scale = CGFloat(cg.width) / screen.width
            let pixels = placed.applying(CGAffineTransform(scaleX: scale, y: scale))
            guard let crop = cg.cropping(to: pixels.integral) else { return nil }
            let w = 140, h = 66
            var rgb = [UInt8](repeating: 0, count: w * h * 4)
            return rgb.withUnsafeMutableBytes { bytes -> CGPoint? in
                guard let g = CGContext(data: bytes.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                        space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { return nil }
                g.draw(crop, in: CGRect(x: 0, y: 0, width: w, height: h))
                var count = 0, center = 0, vertical = 0
                for i in 0..<(w * h) {
                    let k = i * 4
                    if Int(bytes[k+1]) > Int(bytes[k]) + 48 && Int(bytes[k+2]) > Int(bytes[k]) + 25 {
                        count += 1
                        center += i % w
                        vertical += i / w
                    }
                }
                guard count >= 32 else { return nil }
                return CGPoint(x: placed.minX + placed.width * (CGFloat(center) / CGFloat(count) + 0.5) / CGFloat(w),
                               y: placed.minY + placed.height * (CGFloat(vertical) / CGFloat(count) + 0.5) / CGFloat(h))
            }
        }
        let initial = shellPoint()
        print("Untouched Home Screen begins", initial as Any, placed)
        let start = Date()
        var crossed = false
        if let initial {
            repeat {
                pause(9)
                if let now = shellPoint(), abs(now.x - initial.x) > 60 { crossed = true; break }
            } while Date().timeIntervalSince(start) < 365
        } else { pause(65) }
        print("Untouched Home Screen ends", crossed, Date().timeIntervalSince(start))
        pause(8.4)
        let point = try XCTUnwrap(shellPoint())
        home.coordinate(withNormalizedOffset: CGVector(dx: point.x / screen.width, dy: point.y / screen.height)).tap()
        let play = home.buttons["Play"].firstMatch
        XCTAssertTrue(play.waitForExistence(timeout: 10))
        play.tap()
        pause(9.2)
        play.tap()
        pause(9.2)
        home.buttons["Close tools"].firstMatch.tap()
        pause(4)
        XCTAssertFalse(home.buttons["Play"].firstMatch.exists)
        XCTAssertNotNil(shellPoint())
        XCTAssertTrue(crossed, "No autonomous crossing observed on the Home Screen")
        #else
        throw XCTSkip("The wallpaper tour uses only simulator screenshots.")
        #endif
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
    }
    func testSwarmAndLab() {
        tap("swarm", 1.2)
        tap("deploy", 2.2)
        for name in ["ghostshell", "orbi_pink", "ignis"] {
            let actor = item("floating." + name)
            XCTAssertTrue(actor.exists, name)
            let bounds = actor.frame
            XCTAssertGreaterThanOrEqual(bounds.height, 44, name)
            XCTAssertEqual(bounds.width, bounds.height, accuracy: 1, name)
            XCTAssertTrue(actor.isHittable, name)
        }
        tap("floating.ignis")
        XCTAssertEqual(item("chatShell").label, "Ignis")
        tap("tab.Shells")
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
    func testPictureInPicture() throws {
        tap("deploy", 1.3)
        if !item("scene.close").exists { tap("openScene", 1.2) }
        XCTAssertTrue(item("scene.ready").waitForExistence(timeout: 20))
        tap("scene.pause")
        tap("scene.play", 1.4)
        let start = item("scene.start")
        if !start.exists {
            XCTAssertTrue(app.staticTexts.matching(NSPredicate(format: "label CONTAINS %@", "isn’t supported")).firstMatch.exists)
            tap("scene.ready")
            XCTAssertEqual(item("chatShell").label, "GhostShell")
            tap("tab.Shells")
            tap("recall")
            throw XCTSkip("AVKit reports no Picture in Picture support on this destination. Inline playback passed.")
        }
        let available = XCTNSPredicateExpectation(predicate: NSPredicate(format: "enabled == true"), object: start)
        wait(for: [available], timeout: 20)
        start.tap()
        XCTAssertTrue(item("scene.return").waitForExistence(timeout: 12))
        XCUIDevice.shared.press(.home)
        pause(8)
        let settings = XCUIApplication(bundleIdentifier: "com.apple.Preferences")
        settings.activate()
        pause(5)
        app.activate()
        pause(1.5)
        if item("scene.return").exists { tap("scene.return") }
        if item("scene.ready").exists { tap("scene.ready") }
        XCTAssertTrue(item("chatShell").waitForExistence(timeout: 10))
        XCTAssertEqual(item("chatShell").label, "GhostShell")
        tap("tab.Shells")
        tap("recall")
        XCTAssertFalse(item("floating.ghostshell").exists)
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
        // SpringBoard collapses the Island independently of the activity.
        // Reopen it between actions if the host has returned to compact mode.
        let island = home.coordinate(withNormalizedOffset: CGVector(dx: 0.50, dy: 0.035))
        let recall = home.buttons["Recall"].firstMatch
        func control(_ name: String) -> XCUIElement {
            let button = home.buttons[name].firstMatch
            for _ in 0..<14 {
                if button.exists { return button }
                if !recall.exists { island.press(forDuration: 1.0) }
                if button.waitForExistence(timeout: 6) { return button }
            }
            XCTFail("Missing Island control: " + name)
            return button
        }
        control("Snooze").tap()
        pause(1.2)
        control("Wake").tap()
        pause(1.2)
        XCTAssertTrue(control("Snooze").exists)
        let chat = home.descendants(matching: .any).matching(NSPredicate(format: "label == %@", "Chat")).firstMatch
        XCTAssertTrue(chat.waitForExistence(timeout: 4))
        chat.tap()
        XCTAssertTrue(item("chat.jump").waitForExistence(timeout: 20))
        pause(1.2)
        XCUIDevice.shared.press(.home)
        pause(2.5)
        XCTAssertTrue(control("Recall").exists)
        recall.tap()
        let dismissed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"), object: recall)
        wait(for: [dismissed], timeout: 60)
        pause(1.1)
        app.activate()
        tap("tab.Shells")
        let removed = XCTNSPredicateExpectation(predicate: NSPredicate(format: "exists == false"),
                                                object: item("floating.ghostshell"))
        wait(for: [removed], timeout: 30)
        XCTAssertTrue(item("deploy").exists)
        XCTAssertTrue(app.state == .runningForeground)
    }
}
