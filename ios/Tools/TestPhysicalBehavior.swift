import Foundation

@main struct TestPhysicalBehavior {
    @MainActor static func main() throws {
        struct Fixture: Decodable {
            let profile, expect: String
            let clips: Set<String>
            let draw: Double
            let cooldown: String?
            let peers, surfaces: Bool?
        }
        let base = URL(fileURLWithPath: "shared/behavior", isDirectory: true)
        let decoder = JSONDecoder()
        precondition(ghostshell_session_create(2, 1, 1) == nil)
        guard let policy = PhysicalBehavior(width: 390, height: 844) else { fatalError("Missing Rust runtime") }
        let rows = try decoder.decode([Fixture].self, from: Data(contentsOf: base.appendingPathComponent("fixtures.json")))
        for row in rows {
            var memory = PhysicalBehavior.Memory()
            if let id = row.cooldown { memory.history.ready[id] = 1 }
            let choice = policy.choose(clips: row.clips, profile: row.profile, memory: memory, time: 0,
                                       surfaces: row.surfaces == true, peers: row.peers == true, draw: row.draw)
            precondition(choice?.family == row.expect)
            precondition(row.clips.isSuperset(of: choice!.sequence))
            precondition(choice!.memory.recent.first == choice!.sequence.joined(separator: "/"))

        }
        print("Passed \(rows.count) shared behavior cases")
    }
}
