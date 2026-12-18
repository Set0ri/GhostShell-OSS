import Foundation

/// The same on-card metadata is available offline for installed and catalog-only art.
struct ShellDexCatalog: Decodable {
    static let repository = URL(string: "https://github.com/Set0ri/Shelldex")!
    struct Pack: Decodable {
        struct Generation: Decodable {
            let generated_by, generated_on, image_model, image_tool, animation_pipeline: String?
        }
        let generation: Generation?
        let slug, name: String
        let sha256, downloadUrl: String?
        let category, author, license, status, specialActionName, previewRef: String?
        let sizeBytes, clipFiles, fps: Int?
        let actions: [String]?
        var preview: URL? {
            guard slug.range(of: "^[a-z0-9_]+$", options: .regularExpression) != nil else { return nil }
            let base = "https://raw.githubusercontent.com/Set0ri/"
            if let ref = previewRef, ref.range(of: "^[0-9a-f]{40}$", options: .regularExpression) != nil {
                return URL(string: base + "Shelldex/\(ref)/previews/\(slug).png")
            }
            return URL(string: base + "GhostShell-OSS/6e49f770d22c21f901739352cdc21de124e72af1/assets/store_previews/\(slug)/preview.png")
        }
        var creator: String? {
            guard let author, !["", "Local Migration", "Local Studio", "Community Creator"].contains(author) else {
                return generation?.generated_by
            }
            return author
        }
        var fileSize: String? {
            guard let sizeBytes else { return nil }
            return String(format: "%.1f MB", Double(sizeBytes) / 1e6).replacingOccurrences(of: ".0 MB", with: " MB")
        }
        var page: URL { URL(string: "#shell-" + slug, relativeTo: ShellDexCatalog.repository)?.absoluteURL ?? ShellDexCatalog.repository }
    }
    let shells: [Pack]
    var included: [Pack]? = nil
    func entry(_ id: String) -> Pack? {
        included?.first { $0.slug == id } ?? shells.first { $0.slug == id }
    }
    static let shared: ShellDexCatalog = {
        guard let file = Bundle.main.url(forResource: "registry", withExtension: "json", subdirectory: "shelldex"),
              let data = try? Data(contentsOf: file),
              let index = try? JSONDecoder().decode(Self.self, from: data) else { return Self(shells: []) }
        return index
    }()

    func search(_ query: String) -> [Pack] {
        let term = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !term.isEmpty else { return [] }
        return shells.filter { [$0.name, $0.category ?? "", $0.slug].joined(separator: " ").localizedCaseInsensitiveContains(term) }
    }
}

struct PrintInfo: Decodable {
    let art, title, rarity: String
    let story: String?
    var number: Int? = nil
    var floor: Double? = nil
    var affinity: String? = nil
    var nature: String? = nil
    var peak: String? = nil
    var evolutionLevels: [Int]? = nil
    var glow: String? = nil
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
        Shell("mother", "Mother", "Coral"), Shell("kaajal", "Kaajal", "Jade Wrap"),
        Shell("starlight_witch", "Starlight Witch", "Star Weaver"),
        Shell("nightlight_pastoral_hd", "Oden", "The Forest Keeper"),
        Shell("milk_pastoral_hd", "Milk", "The First Feather")
    ]
    static func find(_ id: String) -> Shell { catalog.first { $0.id == id } ?? catalog[0] }
    private static let prints: [String: PrintInfo] = {
        var result = [String: PrintInfo]()
        for name in ["index", "community"] {
            guard let file = Bundle.main.url(forResource: name, withExtension: "json", subdirectory: "prints"),
                  let data = try? Data(contentsOf: file),
                  let rows = try? JSONDecoder().decode([String: PrintInfo].self, from: data) else { continue }
            result.merge(rows) { first, _ in first }
        }
        return result
    }()
    var printInfo: PrintInfo { Self.prints[id] ?? PrintInfo(art: "ghostshell", title: name, rarity: "Classic", story: nil) }
    var isLocal: Bool { Self.catalog.contains { $0.id == id } }
    var entry: ShellDexCatalog.Pack? { ShellDexCatalog.shared.entry(id) }
    var cardNumber: Int {
        if let n = printInfo.number { return n }
        return Self.catalog.count + 1 + (ShellDexCatalog.shared.shells.firstIndex { $0.slug == id } ?? 0)
    }
    var cardActions: [String] {
        guard isLocal else { return [] }
        if isGrowingShell { return GrowthRules.bundled?.actions ?? [] }
        let clips = Bundle.main.urls(forResourcesWithExtension: "gif", subdirectory: "characters/" + id)?
            .map { $0.deletingPathExtension().lastPathComponent } ?? []
        let first = PanoramaLayout.shared.preview.filter(clips.contains)
        return first + clips.filter { !first.contains($0) }.sorted()
    }
    var isGrowingShell: Bool { GrowthRules.bundled?.shells[id] != nil }
    func growthClip(_ action: String, index: Int) -> URL? {
        guard let rules = GrowthRules.bundled, rules.stages.indices.contains(index),
              rules.actions.contains(action), isGrowingShell else { return nil }
        let folder = "shelldex/growth/" + id + "/" + rules.stages[index].form
        return Bundle.main.url(forResource: action, withExtension: action == "idle" ? "gif" : "webp", subdirectory: folder)
    }
    func url(_ action: String) -> URL? {
        if let p = MobileGrowth.shared.current(id) { return growthClip(action, index: p.index) }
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
        default:
            if isGrowingShell { return url("idle") }
            return Bundle.main.url(forResource: "idle", withExtension: "png", subdirectory: "characters/" + id)
        }
    }
}

private struct PanoramaLayout: Decodable {
    let version: Int
    let preview: [String]
    let tray: [[String]]
    static let shared: PanoramaLayout = {
        if let url = Bundle.main.url(forResource: "panorama", withExtension: "json", subdirectory: "shelldex"),
           let data = try? Data(contentsOf: url),
           let layout = try? JSONDecoder().decode(Self.self, from: data), layout.version == 1 {
            return layout
        }
        // A widget or a preview without the app's catalog can still display the idle clip.
        return Self(version: 1, preview: ["idle"], tray: [["actions"]])
    }()
}

private struct CardStats: Decodable {
    struct Edition: Decodable {
        let sha256: String
        let downloadUrl: String?
        let actions, downloads, forms: Int?
        let generation: ShellDexCatalog.Pack.Generation?
    }
    let editions: [String: Edition]
    static let shared: CardStats? = {
        guard let url = Bundle.main.url(forResource: "stats", withExtension: "json", subdirectory: "shelldex"),
              let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(CardStats.self, from: data)
    }()
}

struct PrintFacts {
    let review: String
    let highlights: [(symbol: String, label: String, value: String)]
    let pages: [[(String, String)]]

    init(_ shell: Shell, actions: [String]) {
        let entry = shell.entry
        let local = shell.isLocal
        let info = shell.printInfo
        let saved = CardStats.shared?.editions[shell.id]
        let stats = saved?.sha256 == entry?.sha256 ? saved : nil
        let generation = entry?.generation ?? stats?.generation
        let author = entry?.creator ?? (local ? "GhostShell" : "")
        let generator = generation?.generated_by ?? (author == "OpenAI Codex" ? author : nil)
        let model = generation?.image_model
        let tool = generation?.image_tool
        let status = entry?.status ?? "Unspecified"
        review = status
        let size = local ? "Included" : (entry?.fileSize ?? "—")
        let license = entry?.license ?? (local ? "CC-BY-4.0" : "Unspecified")
        let named = [entry?.actions?.count, stats?.actions, actions.count].compactMap { $0 }.first { $0 > 0 }
        let downloads = stats?.downloadUrl == entry?.downloadUrl ? stats?.downloads : nil
        func highlight(_ key: String) -> (String, String, String)? {
            switch key {
            case "downloads":
                if let n = downloads, n >= 0 { return ("arrow.down.to.line", n == 1 ? "Download" : "Downloads", n.formatted()) }
            case "actions":
                if let n = named { return ("rectangle.stack", n == 1 ? "Action" : "Actions", String(n)) }
            case "clips":
                if let n = entry?.clipFiles, n > 0 { return ("rectangle.stack", n == 1 ? "Clip" : "Clips", String(n)) }
            case "forms":
                if let n = stats?.forms, n > 1 { return ("square.3.layers.3d", "Forms", String(n)) }
            case "nature":
                if let value = info.nature, !value.isEmpty { return ("sparkles", "Nature", value) }
            case "signature":
                if let value = entry?.specialActionName, !value.isEmpty { return ("sparkles", "Signature", value) }
            case "review":
                if status != "Unspecified" { return ("checkmark.seal", "Review", status) }
            default: break
            }
            return nil
        }
        highlights = PanoramaLayout.shared.tray.compactMap { $0.compactMap(highlight).first }
        func rows(_ pairs: [(String, String?)]) -> [(String, String)] {
            pairs.compactMap { key, value in
                guard let value, !value.isEmpty else { return nil }
                return (key, value)
            }
        }
        pages = [
            rows([("Creator", author == generator ? nil : author),
                  ("Generated by", generator == model ? nil : generator),
                  ("Image model", model), ("Image tool", tool == model || tool == generator ? nil : tool),
                  ("Pipeline", generation?.animation_pipeline), ("Generated", generation?.generated_on)]),
            rows([(local ? "Source" : "ZIP size", size == "—" ? nil : size), ("Terms", license),
                  ("Frame rate", entry?.fps.map { "\($0) fps" }), ("Review", review),
                  ("Pack ID", shell.id), ("ZIP SHA-256", entry?.sha256)]),
            rows([("Title", info.title), ("Signature", entry?.specialActionName), ("Category", entry?.category),
                  ("Affinity", info.affinity), ("Peak", info.peak), ("Story", info.story)])
        ]
    }
}
