import Foundation

@main
struct TestShellDexCatalog {
    static func main() throws {
        let file = URL(fileURLWithPath: CommandLine.arguments[1])
        let catalog = try JSONDecoder().decode(ShellDexCatalog.self, from: Data(contentsOf: file))
        precondition(catalog.search("  ").isEmpty)
        let pack = catalog.search("AUTOMATA").first { $0.slug == "automata_blade" }
        precondition(pack?.page.absoluteString == "https://github.com/Set0ri/GhostShell-shell-packs#shell-automata_blade")
        print("ShellDex verified with \(catalog.shells.count) public packs")
    }
}
