import Foundation

/// Community results link to the public gallery. Only local artwork is playable.
struct ShellDexCatalog: Decodable {
    static let repository = URL(string: "https://github.com/Set0ri/GhostShell-shell-packs")!
    struct Pack: Decodable {
        let slug, name: String
        let category: String?
        var page: URL { URL(string: "#shell-" + slug, relativeTo: ShellDexCatalog.repository)?.absoluteURL ?? ShellDexCatalog.repository }
    }
    let shells: [Pack]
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
