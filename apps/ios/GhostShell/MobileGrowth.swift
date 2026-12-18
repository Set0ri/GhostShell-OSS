import Foundation
import Combine

// The same rules used by the desktop host, exported with the mobile art.
struct GrowthRules: Decodable {
    struct Age: Decodable {
        let form, name, rarity: String
        let level: Int
    }
    struct Reward: Decodable { let xp, seconds: Int }
    struct Edition: Decodable {
        let name, egg: String
        let beat: Double
    }
    let levels: [Int]
    let stages: [Age]
    let actions: [String]
    let rewards: [String: Reward]
    let shells: [String: Edition]
    static let bundled: GrowthRules? = {
        guard let url = Bundle.main.url(forResource: "rules", withExtension: "json", subdirectory: "shelldex/growth"),
              let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(GrowthRules.self, from: data)
    }()
}

struct GrowthProgress {
    let xp, level, index, earned, needed: Int
    let age: GrowthRules.Age
    let next: GrowthRules.Age?
    let hatched: Bool
    var ready: Bool { next.map { level >= $0.level } ?? false }
    var fraction: Double { ready || needed == 0 ? 1 : Double(earned) / Double(needed) }
    var amount: String { needed == 0 ? "Max level" : "\(earned) / \(needed) XP" }
}

final class MobileGrowth: ObservableObject {
    struct Award: Identifiable {
        let id = UUID()
        let name: String
        let slug: String
        let gain: Int
        let before: Double
        let lucky, levelUp: Bool
        let progress: GrowthProgress
    }
    struct Reveal: Identifiable {
        let id = UUID()
        let slug: String
        let index: Int
        let hatch: Bool
    }
    private struct Entry: Codable {
        var xp = 0
        var index = 0
        var hatched = false
        var last: TimeInterval?
        var times = [String:TimeInterval]()
    }
    static let shared = MobileGrowth()
    let rules = GrowthRules.bundled
    private let defaults: UserDefaults
    @Published private var entries: [String: Entry]
    @Published var enabled: Bool {
        didSet {
            defaults.set(enabled, forKey: "evolutionEnabled")
            if !enabled { award = nil; reveal = nil }
        }
    }
    @Published var award: Award?
    @Published var reveal: Reveal?

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
        enabled = defaults.object(forKey: "evolutionEnabled") as? Bool ?? true
        entries = defaults.data(forKey: "shellGrowth").flatMap {
            try? JSONDecoder().decode([String:Entry].self, from: $0)
        } ?? [:]
    }
    private func save(_ entry: Entry, for id: String) {
        entries[id] = entry
        if let data = try? JSONEncoder().encode(entries) { defaults.set(data, forKey: "shellGrowth") }
    }
    func current(_ id: String) -> GrowthProgress? {
        guard let rules, rules.shells[id] != nil, let cap = rules.levels.last else { return nil }
        let entry = entries[id] ?? Entry()
        let total = min(cap, max(0, entry.xp))
        let level = rules.levels.prefix { $0 <= total }.count
        let index = min(max(entry.index,0), rules.stages.lastIndex { $0.level <= level } ?? 0)
        let base = rules.levels[level-1]
        return GrowthProgress(xp: total, level: level, index: index, earned: total-base,
            needed: level == rules.levels.count ? 0 : rules.levels[level]-base,
            age: rules.stages[index], next: rules.stages.dropFirst(index+1).first, hatched: entry.hatched)
    }
    func visible(_ id: String) -> GrowthProgress? { enabled ? current(id) : nil }

    @discardableResult
    func earn(_ id: String, _ kind: String, now: TimeInterval = Date().timeIntervalSince1970,
              roll: Double = Double.random(in: 0..<1)) -> Award? {
        guard let before = visible(id), !before.ready, before.needed > 0,
              let reward = rules?.rewards[kind], let name = rules?.shells[id]?.name,
              let cap = rules?.levels.last else { return nil }
        var entry = entries[id] ?? Entry()
        func recent(_ t: TimeInterval?, _ seconds: Int) -> Bool {
            guard let t, t <= now else { return false }
            return now-t < Double(seconds)
        }
        guard !recent(entry.last,3), !recent(entry.times[kind],reward.seconds) else { return nil }
        entry.last = now
        entry.times[kind] = now
        entry.xp = min(cap, before.xp + reward.xp + (roll < 0.125 ? 2 : 0))
        entry.index = before.index
        save(entry,for:id)
        guard let after = current(id) else { return nil }
        let result = Award(name:name, slug:id, gain:after.xp-before.xp, before:before.fraction,
                           lucky:after.xp-before.xp > reward.xp, levelUp:after.level > before.level, progress:after)
        award = result
        return result
    }
    func evolve(_ id: String) {
        guard let p = visible(id), p.ready, var entry = entries[id] else { return }
        entry.index = p.index + 1
        save(entry,for:id)
        replay(id)
    }
    func replay(_ id: String, index: Int? = nil) {
        guard let p = visible(id) else { return }
        let target = index ?? p.index
        guard target > 0, target <= p.index else { return }
        award = nil
        reveal = Reveal(slug:id,index:target,hatch:false)
    }
    func hatch(_ id: String) {
        guard let p = visible(id) else { return }
        if !p.hatched {
            var entry = entries[id] ?? Entry()
            entry.hatched = true
            save(entry,for:id)
        }
        award = nil
        reveal = Reveal(slug:id,index:0,hatch:true)
    }
}
