import Foundation

struct PhysicalBehavior: Decodable {
    struct Family: Decodable {
        let id: String
        let cooldown, weight: Double
        let seconds: [Double]
        let variants: [[String]]
    }
    struct Memory {
        var ready: [String: Double] = [:]
        var recent: [[String]] = []
        var next = 0.0
        var remaining: [String] = []
    }
    struct Choice {
        let family: Family
        let variants: [[String]]
        let weight: Double
    }
    let version: Int
    let profiles: [String: [Double]]
    let temperature: Double
    let families: [Family]

    static let shared: PhysicalBehavior? = {
        guard UserDefaults.standard.object(forKey: "physical_engine") as? Bool != false,
              let url = Bundle.main.url(forResource: "policy", withExtension: "json", subdirectory: "behavior"),
              let data = try? Data(contentsOf: url),
              let policy = try? JSONDecoder().decode(PhysicalBehavior.self, from: data),
              policy.version == 1 else { return nil }
        return policy
    }()

    func choices(clips: Set<String>, profile: String, memory: Memory, time: Double,
                 blocked: Set<String>, bias: [String: Double] = [:]) -> [Choice] {
        guard let row = profiles[profile] ?? profiles["balanced"] else { return [] }
        return zip(families, row).compactMap { family, multiplier in
            guard multiplier > 0, !blocked.contains(family.id), (memory.ready[family.id] ?? 0) <= time else { return nil }
            let possible = family.variants.filter { clips.isSuperset(of: $0) }
            guard !possible.isEmpty else { return nil }
            let fresh = possible.filter { !memory.recent.contains($0) }
            let utility = family.weight * multiplier * (bias[family.id] ?? 1)
            return Choice(family: family, variants: fresh.isEmpty ? possible : fresh, weight: pow(utility, 1 / temperature))
        }
    }

    func choose(_ rows: [Choice], roll: Double) -> Choice? {
        var draw = rows.reduce(0.0) { $0 + $1.weight } * roll
        for row in rows {
            draw -= row.weight
            if draw < 0 { return row }
        }
        return rows.last
    }
}
