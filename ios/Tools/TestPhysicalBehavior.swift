import Foundation

#if os(iOS)
import XCTest
@testable import GhostShell

final class RuntimeTests: XCTestCase {
    @MainActor func testBundledBehavior() throws {
        let root = try XCTUnwrap(Bundle.main.resourceURL)
        try TestPhysicalBehavior.run(root.appendingPathComponent("behavior"))
    }
}
#else
@main struct VerifyBehavior {
    @MainActor static func main() throws {
        precondition(ghostshell_session_create(2, 1, 1) == nil)
        try TestPhysicalBehavior.run(URL(fileURLWithPath: "shared/behavior", isDirectory: true))
    }
}
#endif

struct TestPhysicalBehavior {
    @MainActor static func run(_ base: URL) throws {
        struct Fixture: Decodable {
            let profile, expect: String
            let clips: Set<String>
            let draw: Double
            let cooldown: String?
            let peers, surfaces: Bool?
        }
        let decoder = JSONDecoder()
        guard let policy = GhostRuntime(width: 390, height: 844) else { fatalError("Missing Rust runtime") }
        let greeting = policy.greeting(x: 100, width: 80, peers: [
            ["x": 120, "roles": ["walk"]], ["x": 153, "roles": ["sit", "wave"]]
        ], frequent: true)
        precondition(greeting?.index == 2 && greeting?.gesture == "wave")
        precondition(greeting?.right == false && greeting?.cooldown == 25)
        let path = ghostshell_travel(GSPoint(x: 50, y: 500), 390, 844, 80, GSPoint(x: 90, y: 300), 2, 4, false)
        precondition(ghostshell_position(path, 4).y == 500 && ghostshell_position(path, 6).x == 90)
        let plan = policy.chat("Jump!", name: "Shell", role: "pilot", actions: ["jump"], enabled: true, available: true)
        precondition(plan?.action == "jump" && plan?.instructions == nil)
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString + ".json")
        defer { try? FileManager.default.removeItem(at: file) }
        let initial = policy.profile("runtime.profile.open", ["path": file.path, "initial": ["shell": "orbi_pink"]])
        precondition(initial?["shell"] as? String == "orbi_pink")
        precondition(policy.profile("runtime.profile.patch", ["physical_engine": true]) != nil)
        let next = GhostRuntime(width: 390, height: 844)?.profile("runtime.profile.open", ["path": file.path])
        precondition(next?["shell"] as? String == "orbi_pink" && next?["physical_engine"] as? Bool == true)
        let rows = try decoder.decode([Fixture].self, from: Data(contentsOf: base.appendingPathComponent("fixtures.json")))
        for row in rows {
            var memory = GhostRuntime.Memory()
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
