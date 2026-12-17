import SwiftUI
import ImageIO
import ActivityKit

@main
struct GhostShellApp: App {
    var body: some Scene { WindowGroup { CompanionView() } }
}

struct PrintInfo: Decodable {
    let art, title, rarity: String
    let story: String?
    var number: Int? = nil
    var affinity: String? = nil
    var nature: String? = nil
    var peak: String? = nil
}

struct Shell: Identifiable, Hashable {
    let id, name, role: String
    init(_ id: String, _ name: String, _ role: String) {
        self.id = id
        self.name = name
        self.role = role
    }
    static let catalog = [
        Shell("ghostshell", "GhostShell", "Mech Pilot"), Shell("ghostshell_ghost", "Ghost", "Seam Keeper"),
        Shell("orbi_navy", "Orbi Navy", "Night Scout"), Shell("orbi_pink", "Orbi Pink", "Cloud Hopper"),
        Shell("aria", "Toko", "Forest Guide"), Shell("viper", "Hina", "Mech Guardian"),
        Shell("kaori", "Kaori", "Wind Keeper"), Shell("antigravity", "Antigravity", "Sky Voyager"),
        Shell("cyra", "Cyra", "Polar Explorer"), Shell("vesper", "Vesper", "Moon Gardener"),
        Shell("cyber_ta", "Cyber TA", "Sky Engineer"), Shell("ignis", "Ignis", "Flame Keeper"),
        Shell("starlight_witch", "Starlight Witch", "Star Weaver")
    ]
    static func find(_ id: String) -> Shell { catalog.first { $0.id == id } ?? catalog[0] }
    private static let prints: [String: PrintInfo] = {
        guard let file = Bundle.main.url(forResource: "index", withExtension: "json", subdirectory: "prints"),
              let data = try? Data(contentsOf: file) else { return [:] }
        return (try? JSONDecoder().decode([String: PrintInfo].self, from: data)) ?? [:]
    }()
    var printInfo: PrintInfo { Self.prints[id] ?? PrintInfo(art: id, title: name, rarity: "", story: nil) }
    func url(_ action: String) -> URL? {
        let folder = "characters/" + id
        let clip = Bundle.main.url(forResource: action, withExtension: "gif", subdirectory: folder)
        if clip == nil && action == "sleep" {
            // Hina and Cyra rest in their existing seated pose.
            return Bundle.main.url(forResource: "sit", withExtension: "gif", subdirectory: folder)
        }
        return clip
    }
    var actions: [String] {
        ["idle", "walk", "run", "jump", "cheer", "wave", "sit", "sleep", "special", "climb", "ceiling"].filter { url($0) != nil }
    }
    func image(_ type: String) -> URL? {
        switch type {
        case "art": return Bundle.main.url(forResource: printInfo.art, withExtension: "webp", subdirectory: "still-worlds")
        case "coast", "roofs": return Bundle.main.url(forResource: type, withExtension: "webp", subdirectory: "labs")
        default: return Bundle.main.url(forResource: "idle", withExtension: "png", subdirectory: "characters/" + id)
        }
    }
}

// Decode complete drawings at display resolution. Keep the timeline local to each actor.
private final class Clip {
    static let cache: NSCache<NSURL, Clip> = {
        let store = NSCache<NSURL, Clip>()
        store.totalCostLimit = 80 * 1024 * 1024
        return store
    }()
    let frames: [UIImage]
    let ends: [TimeInterval]
    init?(_ url: URL) {
        guard let src = CGImageSourceCreateWithURL(url as CFURL, nil) else { return nil }
        var images = [UIImage]()
        var times = [TimeInterval]()
        let options = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                       kCGImageSourceThumbnailMaxPixelSize: 420,
                       kCGImageSourceShouldCacheImmediately: true] as [CFString: Any] as CFDictionary
        for index in 0..<CGImageSourceGetCount(src) {
            guard let frame = CGImageSourceCreateThumbnailAtIndex(src, index, options) else { continue }
            let info = CGImageSourceCopyPropertiesAtIndex(src, index, nil) as? [CFString: Any]
            let gif = info?[kCGImagePropertyGIFDictionary] as? [CFString: Any]
            let delay = (gif?[kCGImagePropertyGIFUnclampedDelayTime] ?? gif?[kCGImagePropertyGIFDelayTime]) as? Double
            images.append(UIImage(cgImage: frame))
            times.append((times.last ?? 0) + max(0.01, delay ?? 0.1))
        }
        guard !images.isEmpty else { return nil }
        frames = images
        ends = times
    }
    static func load(_ url: URL) -> Clip? {
        if let cached = cache.object(forKey: url as NSURL) { return cached }
        guard let clip = Clip(url) else { return nil }
        let cost = clip.frames.reduce(0) { $0 + Int($1.size.width * $1.size.height) * 4 }
        cache.setObject(clip, forKey: url as NSURL, cost: cost)
        return clip
    }
    func frame(_ time: TimeInterval) -> UIImage {
        let offset = max(0, time).truncatingRemainder(dividingBy: ends.last ?? 1)
        return frames[ends.firstIndex(where: { $0 > offset }) ?? 0]
    }
}

struct Artwork: View {
    let shell: Shell
    var type = "idle"
    @State private var image: UIImage?
    var body: some View {
        Group {
            if let image {
                Image(uiImage: image).resizable().id(ObjectIdentifier(image)).transition(.opacity)
            } else { Color.clear }
        }
        .task(id: shell.id + type) {
            guard let file = shell.image(type) else { return }
            let loaded = await Task.detached(priority: .userInitiated) {
                UIImage(contentsOfFile: file.path)?.preparingForDisplay()
            }.value
            if !Task.isCancelled { withAnimation(image == nil || UIAccessibility.isReduceMotionEnabled ? nil : .easeInOut(duration: 0.38)) { image = loaded } }
        }
        .accessibilityHidden(true)
    }
}

struct ShellActor: View {
    let shell: Shell
    var action = "idle"
    var paused = false
    @Environment(\.accessibilityReduceMotion) private var reduced
    @Environment(\.scenePhase) private var phase
    @State private var clip: Clip?
    @State private var start = Date()
    var body: some View {
        Group {
            if let clip {
                TimelineView(.animation(minimumInterval: 1.0 / 30, paused: paused || reduced || phase != .active)) { tick in
                    Image(uiImage: clip.frame(tick.date.timeIntervalSince(start))).resizable().scaledToFit()
                }
            } else { Artwork(shell: shell).scaledToFit() }
        }
        .task(id: shell.id + action) {
            guard let url = shell.url(action) ?? shell.url("idle") else { return }
            let decoded = await Task.detached(priority: .userInitiated) { Clip.load(url) }.value
            guard !Task.isCancelled else { return }
            clip = decoded
            start = Date()
        }
        .accessibilityElement(children: .ignore).accessibilityLabel(shell.name + ", " + action)
    }
}

enum Page: String, CaseIterable {
    case shells = "Shells", chat = "Chat", lab = "Lab", settings = "Settings"
    var icon: String {
        switch self { case .shells: return "ShellPilot"; case .chat: return "Talk"
        case .lab: return "Lab"; case .settings: return "Tools" }
    }
}
struct Message: Identifiable {
    let id = UUID()
    let text: String
    let mine: Bool
}
enum DeploymentTarget { case inApp, liveActivity, scene }

@MainActor
final class Stage: ObservableObject {
    private var deploymentTarget: DeploymentTarget = .inApp
    @Published var page: Page = .shells
    @Published private var styleChoices: [String: String] = [:]
    @Published var selected = Shell.find(UserDefaults.standard.string(forKey: "shell") ?? "ghostshell") {
        didSet {
            if let family = shellStyles[selected.id]?.name {
                styleChoices[family] = selected.id
            }
            UserDefaults.standard.set(selected.id, forKey: "shell")
            UserDefaults.standard.set(selected.name, forKey: "shellName")
        }
    }
    @Published var swarm = false
    @Published var crew = [Shell.catalog[0], Shell.catalog[3], Shell.catalog[11]]
    @Published private(set) var deployed = [Shell]()
    @Published var openTray: Shell?
    @Published var sceneShell: Shell?
    @Published var pinned: Set<String> = []
    @Published var sizes: [String: CGFloat] = [:]
    @Published var actions: [String: String] = [:]
    @Published var messages: [String: [Message]] = [:]
    @Published var expanded = false
    @Published var liveStatus = ""
    private var resets: [String: Task<Void, Never>] = [:]
    private var liveTask: Task<Void, Never>?
    var active: Bool { swarm ? deployed == crew : deployed == [selected] }
    func slots(search: String = "") -> [StyleSlot] {
        let terms = search.split { $0.isWhitespace || $0 == "·" }
        let matching = Shell.catalog.filter { shell in
            let style = shellStyles[shell.id]
            let text = [shell.name, style?.name, style?.label, shell.role].compactMap { $0 }.joined(separator: " ")
            return terms.allSatisfy { text.localizedCaseInsensitiveContains(String($0)) }
        }
        return StyleSlot.group(matching.map(\.id), selected: selected.id, choices: styleChoices)
    }
    var collection: [Shell] { slots().map { Shell.find($0.current) } }
    func preview(_ slot: StyleSlot, delta: Int, select: Bool) {
        let id = slot.step(delta)
        if select || StyleSlot.key(selected.id) == slot.id { selected = Shell.find(id) }
        else { styleChoices[slot.id] = id }
    }

    func changeCrew(_ shell: Shell) {
        if let i = crew.firstIndex(of: shell) {
            if crew.count > 1 { crew.remove(at: i) }
        } else if crew.count < 3 { crew.append(shell) }
    }
    func deploy(to target: DeploymentTarget) {
        openTray = nil
        expanded = false
        deploymentTarget = target
        replace(with: swarm ? crew : [selected])
        if target == .scene && !swarm { sceneShell = selected }
    }
    func recall(_ shell: Shell) {
        openTray = nil
        replace(with: deployed.filter { $0 != shell })
    }
    func replace(with shells: [Shell]) {
        sceneShell = nil
        UserDefaults.standard.removeObject(forKey: "pendingRecall")
        UserDefaults.standard.removeObject(forKey: "refreshLive")
        for item in deployed where !shells.contains(item) {
            resets[item.id]?.cancel()
            pinned.remove(item.id)
            actions[item.id] = nil
        }
        deployed = shells
        for item in shells {
            play(item, ["deploy", "hello", "cheer"].first { item.url($0) != nil } ?? "idle")
        }
        syncActivity()
    }
    func play(_ shell: Shell, _ action: String) {
        resets[shell.id]?.cancel()
        actions[shell.id] = shell.url(action) == nil ? "idle" : action
        guard action != "sleep" && action != "sit" && action != "idle" else { return }
        resets[shell.id] = Task { [weak self] in
            try? await Task.sleep(nanoseconds: action == "deploy" ? 1_100_000_000 : 2_600_000_000)
            if !Task.isCancelled { self?.actions[shell.id] = nil }
        }
    }
    func talk(to shell: Shell) {
        sceneShell = nil
        openTray = nil
        expanded = false
        selected = shell
        page = .chat
    }
    func recallFromSystem() {
        liveTask?.cancel()
        sceneShell = nil
        openTray = nil
        for shell in deployed {
            resets[shell.id]?.cancel()
            actions[shell.id] = nil
            pinned.remove(shell.id)
        }
        deployed = []
        liveStatus = ""
    }

    func reconnect() {
        guard #available(iOS 16.2, *) else { return }
        let prefs = UserDefaults.standard
        // Don't restore an old session while its asynchronous dismissal is in flight.
        if prefs.bool(forKey: "pendingRecall") {
            recallFromSystem()
            return
        }
        let changed = prefs.bool(forKey: "refreshLive")
        guard changed || deployed.isEmpty else { return }
        prefs.removeObject(forKey: "refreshLive")
        guard let item = ShellSession.current else {
            if changed { recallFromSystem() }
            return
        }
        let members = item.attributes.ids.compactMap { id in Shell.catalog.first { $0.id == id } }
        guard let first = members.first else { return }
        deploymentTarget = .liveActivity
        deployed = members
        selected = first
        swarm = members.count > 1
        if swarm { crew = members }
        for shell in members { play(shell, item.content.state.resting ? "sleep" : "idle") }
        liveStatus = "Live on the Lock Screen"
    }

    func syncActivity() {
        liveTask?.cancel()
        let shells = deployed
        liveTask = Task {
            guard #available(iOS 16.2, *) else { return }
            await ShellSession.endAll()
            guard !Task.isCancelled else { return }
            liveStatus = ""
            guard !shells.isEmpty else { return }
            // An in-app choice lasts for this deployment, including a partial Swarm recall.
            guard deploymentTarget != .inApp else {
                liveStatus = "Deployed in GhostShell only"
                return
            }
            guard UserDefaults.standard.object(forKey: "live") == nil || UserDefaults.standard.bool(forKey: "live") else { return }
            guard ActivityAuthorizationInfo().areActivitiesEnabled else {
                liveStatus = "Live Activities are off. Your shell is here in the app."
                return
            }
            do {
                let names = shells.map(\.name).joined(separator: " · ")
                try ShellSession.start(ids: shells.map(\.id), names: names)
                liveStatus = "Live on the Lock Screen"
            } catch {
                liveStatus = "Live Activity unavailable. Your shell is here in the app."
            }
        }
    }
}
