import ActivityKit

@available(iOS 16.2, *)
struct ShellSession: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var names: String
        var count: Int
    }
    var id: String
}
