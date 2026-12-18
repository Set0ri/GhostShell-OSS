import Foundation

struct ShellStyle {
    let name, label, icon: String
    let order: Int

    init(_ name: String, _ label: String, _ icon: String, _ order: Int) {
        self.name = name
        self.label = label
        self.icon = icon
        self.order = order
    }

    var symbol: String {
        switch icon {
        case "moon": return "moon.fill"
        case "flower": return "camera.macro"
        case "sun": return "sun.max.fill"
        case "wave": return "water.waves"
        case "pen": return "pencil.tip"
        case "paper": return "paperplane.fill"
        case "bolt": return "bolt.fill"
        case "flame": return "flame.fill"
        case "pixel": return "square.grid.2x2.fill"
        default: return "sparkle"
        }
    }
}

struct StyleSlot: Identifiable {
    let id: String
    let members: [String]
    let current: String
    var index: Int { members.firstIndex(of: current) ?? 0 }
    func step(_ delta: Int) -> String { members[(index + delta + members.count) % members.count] }

    static func key(_ slug: String) -> String { shellStyles[slug]?.name ?? "id:" + slug }

    static func group(_ ids: [String], selected: String, choices: [String: String]) -> [StyleSlot] {
        let groups = Dictionary(grouping: ids, by: key)
        var seen = Set<String>()
        return ids.compactMap { slug in
            let name = key(slug)
            guard seen.insert(name).inserted, let family = groups[name] else { return nil }
            let members = family.sorted { (shellStyles[$0]?.order ?? 0) < (shellStyles[$1]?.order ?? 0) }
            let preferred = choices[name].flatMap { members.contains($0) ? $0 : nil }
            return StyleSlot(id: name, members: members, current: preferred ?? (members.contains(selected) ? selected : members[0]))
        }
    }
}
