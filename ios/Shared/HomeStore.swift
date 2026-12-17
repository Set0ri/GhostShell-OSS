import Foundation
import WidgetKit
import UIKit

struct HomeStore {
    static let kind = "GhostShellStage"
    private static let group = Bundle.main.object(forInfoDictionaryKey: "ShellHomeGroup") as? String
    static let folder = group.flatMap { FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: $0) }
    static let defaults: UserDefaults? = folder == nil ? nil : group.flatMap { UserDefaults(suiteName: $0) }

    let position: HomePosition
    private var prefix: String { position.id + "." }

    var companion: HomeCompanion {
        guard let data = Self.defaults?.data(forKey: prefix + "companion"),
              let current = try? JSONDecoder().decode(HomeCompanion.self, from: data) else { return HomeCompanion() }
        return current
    }

    func companion(at date: Date) -> HomeCompanion {
        guard let start = Self.defaults?.object(forKey: prefix + "homeEpoch") as? Date else { return companion }
        return companion.entry(after: max(0, Int(date.timeIntervalSince(start) / 900)))
    }

    func save(_ value: HomeCompanion) {
        Self.defaults?.set(try? JSONEncoder().encode(value), forKey: prefix + "companion")
        Self.defaults?.set(Date(), forKey: prefix + "homeEpoch")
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
