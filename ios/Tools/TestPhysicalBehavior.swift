import Foundation

@main struct TestPhysicalBehavior {
    static func main() throws {
        struct Fixture: Decodable {
            let profile, expect: String
            let clips: Set<String>
            let draw: Double
            let cooldown: String?
            let peers, surfaces: Bool?
        }
        let base = URL(fileURLWithPath: "shared/behavior", isDirectory: true)
        let decoder = JSONDecoder()
        let policy = try decoder.decode(PhysicalBehavior.self, from: Data(contentsOf: base.appendingPathComponent("policy.json")))
        let rows = try decoder.decode([Fixture].self, from: Data(contentsOf: base.appendingPathComponent("fixtures.json")))
        for row in rows {
            var blocked: Set<String> = ["curious"]
            if row.peers != true { blocked.insert("social") }
            if row.surfaces != true { blocked.insert("perch") }
            var memory = PhysicalBehavior.Memory()
            if let id = row.cooldown { memory.ready[id] = 1 }
            let choices = policy.choices(clips: row.clips, profile: row.profile, memory: memory, time: 0, blocked: blocked)
            precondition(policy.choose(choices, roll: row.draw)?.family.id == row.expect)
            precondition(choices.allSatisfy { $0.variants.allSatisfy { row.clips.isSuperset(of: $0) } })
        }
        print("Passed \(rows.count) shared behavior cases")
    }
}
