import Foundation

/// A single, serial HostRuntime handle for the foreground stage. Extensions never open it.
@MainActor final class GhostRuntime {
    static let shared = GhostRuntime(width: 1, height: 1)
    struct ChatPlan: Decodable {
        let action: String?
        let instructions: String?
        let answer, failure: String
    }
    func chat(_ input: String, name: String, role: String, actions: [String],
              enabled: Bool, available: Bool) -> ChatPlan? {
        Self.request(session, "runtime.provider.prepare", ["kind": "device", "input": input,
            "name": name, "role": role, "actions": actions, "enabled": enabled, "available": available])
    }
    func profile(_ method: String, _ params: [String: Any]) -> [String: Any]? {
        guard let data = Self.call(session, method, params),
              let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return nil }
        return json["result"] as? [String: Any]
    }
    struct Memory {
        var history = History()
        var next = 0.0
        var remaining: [String] = []
    }
    struct History: Codable {
        var ready: [String: Double] = [:]
        var recent: [String] = []
    }
    struct Choice: Decodable {
        let family: String
        let sequence: [String]
        let duration: Double
        let memory: History
    }
    private struct Policy: Decodable {
        struct Family: Decodable { let variants: [[String]] }
        let version: Int
        let families: [Family]
    }
    private struct Response<T: Decodable>: Decodable { let result: T? }

    private let session: OpaquePointer
    let roles: Set<String>

    init?(width: UInt32, height: UInt32) {
        guard let handle = ghostshell_session_create(1, width, height) else { return nil }
        guard let policy: Policy = Self.request(handle, "runtime.info", [:]), policy.version == 1 else {
            ghostshell_session_destroy(handle)
            return nil
        }
        session = handle
        roles = Set(policy.families.flatMap { $0.variants.flatMap { $0 } })
    }

    deinit { ghostshell_session_destroy(session) }

    private static func request<T: Decodable>(_ handle: OpaquePointer, _ method: String,
                                               _ params: [String: Any]) -> T? {
        guard let bytes = call(handle, method, params) else { return nil }
        return try? JSONDecoder().decode(Response<T>.self, from: bytes).result
    }

    private static func call(_ handle: OpaquePointer, _ method: String, _ params: [String: Any]) -> Data? {
        let envelope: [String: Any] = ["jsonrpc": "2.0", "id": 1, "method": method, "params": params]
        guard let data = try? JSONSerialization.data(withJSONObject: envelope),
              let reply = String(decoding: data, as: UTF8.self).withCString({ ghostshell_session_call(handle, $0) })
        else { return nil }
        defer { ghostshell_reply_free(reply) }
        return Data(bytes: reply, count: strlen(reply))
    }

    struct Greeting: Decodable {
        let index: Int
        let gesture: String
        let right: Bool
        let cooldown: Double
    }

    func greeting(x: Double, width: Double, peers: [[String: Any]], frequent: Bool) -> Greeting? {
        let actors: [[String: Any]] = [["x": x]] + peers
        guard let result: Greeting = Self.request(session, "runtime.group", [
            "kind": "greet", "actors": actors, "reach": width * 2.5, "frequent": frequent
        ]), result.index > 0, result.index < actors.count else { return nil }
        return result
    }

    func choose(clips: Set<String>, profile: String, memory: Memory, time: Double,
                surfaces: Bool, peers: Bool, perchBias: Double = 1,
                draw: Double = Double.random(in: 0..<1)) -> Choice? {
        let history: [String: Any] = ["ready": memory.history.ready, "recent": memory.history.recent]
        return Self.request(session, "runtime.plan", [
            "version": 1, "profile": profile, "clips": Array(clips), "memory": history,
            "now": time, "surfaces": surfaces, "peers": peers, "perchBias": perchBias,
            "draws": [draw, Double.random(in: 0..<1), Double.random(in: 0..<1), Double.random(in: 0..<1)]
        ])
    }
}
