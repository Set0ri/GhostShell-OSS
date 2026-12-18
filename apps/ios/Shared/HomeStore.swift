import Foundation
import WidgetKit
import UIKit

struct HomeStore {
    static let kind = "GhostShellStage"
    private static let group = Bundle.main.object(forInfoDictionaryKey: "ShellHomeGroup") as? String
    static let folder = group.flatMap { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) }
    static let defaults: UserDefaults? = folder == nil ? nil : group.flatMap { UserDefaults(suiteName: $0) }

    static func sharePortrait(_ id: String, form: String) {
        guard let defaults else { return }
        let key = "portrait." + id
        guard defaults.string(forKey: key) != form else { return }
        defaults.set(form, forKey: key)
        WidgetCenter.shared.reloadTimelines(ofKind: Self.kind)
    }

    let position: HomePosition
    private var prefix: String { position.id + "." }

    var companion: HomeCompanion {
        guard let data = Self.defaults?.data(forKey: prefix + "companion"),
              let current = try? JSONDecoder().decode(HomeCompanion.self, from: data) else { return HomeCompanion() }
        return current
    }

    func route(at now: Date) -> HomeRoute {
        if let first = Self.defaults?.object(forKey: prefix + "firstCrossing") as? Date {
            return HomeRoute(first: first)
        }
        let first = now.addingTimeInterval(HomeRoute.welcome)
        Self.defaults?.set(first, forKey: prefix + "firstCrossing")
        return HomeRoute(first: first)
    }

    func companion(at date: Date) -> HomeCompanion {
        companion.entry(after: route(at: date).ticks(at: date))
    }

    var playStart: Date? { Self.defaults?.object(forKey: prefix + "playStart") as? Date }

    func save(_ value: HomeCompanion, welcoming: Bool = false, playing: Bool = false) {
        Self.defaults?.set(playing ? Date() : nil, forKey: prefix + "playStart")
        Self.defaults?.set(try? JSONEncoder().encode(value), forKey: prefix + "companion")
        let interval = welcoming ? HomeRoute.welcome : HomeRoute.interval
        Self.defaults?.set(Date().addingTimeInterval(interval), forKey: prefix + "firstCrossing")
        WidgetCenter.shared.reloadTimelines(ofKind: Self.kind)
    }

    static func remember(_ size: CGSize, for family: HomeSize) {
        guard size.width > 0, size.height > 0, measured(family) != size else { return }
        Self.defaults?.set([Double(size.width), Double(size.height)], forKey: "size." + family.id)
    }
    static func measured(_ family: HomeSize) -> CGSize? {
        guard let dims = Self.defaults?.array(forKey: "size." + family.id) as? [Double], dims.count == 2 else { return nil }
        return CGSize(width: dims[0], height: dims[1])
    }
    func cropURL(_ size: HomeSize) -> URL? {
        Self.folder?.appendingPathComponent("wall-" + prefix + size.id + ".png")
    }
    func image(_ size: HomeSize) -> UIImage? {
        guard let url = cropURL(size) else { return nil }
        return UIImage(contentsOfFile: url.path)
    }
    func placement(_ size: HomeSize) -> WallpaperPlacement {
        guard let data = Self.defaults?.data(forKey: prefix + "placement." + size.id),
              let area = try? JSONDecoder().decode(WallpaperPlacement.self, from: data) else { return WallpaperPlacement() }
        return area
    }
    func setCrop(_ image: CGImage?, area: WallpaperPlacement, size: HomeSize) throws {
        guard let file = cropURL(size) else { throw CocoaError(.fileNoSuchFile) }
        if let image {
            guard let png = UIImage(cgImage: image).pngData() else { throw CocoaError(.fileWriteUnknown) }
            try png.write(to: file, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
            var url = file
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try url.setResourceValues(values)
            Self.defaults?.set(try JSONEncoder().encode(area), forKey: prefix + "placement." + size.id)
        } else if FileManager.default.fileExists(atPath: file.path) {
            try FileManager.default.removeItem(at: file)
            Self.defaults?.removeObject(forKey: prefix + "placement." + size.id)
        }
    }
}
