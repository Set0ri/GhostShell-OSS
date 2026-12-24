import Foundation

@main
struct TestShellDexCatalog {
    static func verifyGrowth() throws {
        let suite = "GrowthTests-" + UUID().uuidString
        let defaults = UserDefaults(suiteName:suite)!
        defer { defaults.removePersistentDomain(forName:suite) }
        let rules = GrowthRules.bundled!
        precondition(rules.shells.count == 2)
        for id in rules.shells.keys.sorted() {
            let shell = Shell.catalog.first { $0.id == id }!
            var ledger = MobileGrowth(defaults:defaults)
            precondition(ledger.current(id)?.xp == 0)
            ledger.hatch(id)
            precondition(ledger.reveal?.hatch == true)
            precondition(ledger.earn(id,"tap",now:0,roll:1)?.gain == 5)
            ledger = MobileGrowth(defaults:defaults)
            precondition(ledger.current(id)?.hatched == true)
            precondition(ledger.earn(id,"tap",now:20) == nil)
            precondition(ledger.earn(id,"typing",now:21,roll:1)?.levelUp == true)
            precondition(ledger.earn(id,"play",now:22) == nil)
            precondition(ledger.earn(id,"chat",now:25,roll:0)?.gain == 9)
            var now: TimeInterval = 60
            for index in rules.stages.indices {
                precondition(ledger.current(id)?.index == index)
                for action in rules.actions {
                    let url = shell.growthClip(action,index:index)!
                    precondition(FileManager.default.fileExists(atPath:url.path))
                }
                if index == rules.stages.count - 1 { break }
                while ledger.current(id)?.ready == false {
                    precondition(ledger.earn(id,"tap",now:now,roll:1) != nil)
                    now += 36
                }
                ledger = MobileGrowth(defaults:defaults)
                precondition(ledger.current(id)?.index == index)
                precondition(ledger.earn(id,"tap",now:now) == nil)
                ledger.evolve(id)
                precondition(ledger.reveal?.index == index+1 && ledger.reveal?.hatch == false)
            }
            let final = ledger.current(id)!
            precondition(final.level == 20 && final.xp == 3850 && final.fraction == 1)
            ledger.hatch(id)
            precondition(ledger.reveal?.index == 0)
            ledger.replay(id, index: final.index + 1)
            precondition(ledger.reveal?.index == 0)
            ledger.replay(id, index: 1)
            precondition(ledger.reveal?.index == 1 && ledger.current(id)?.index == final.index)
            ledger.replay(id)
            precondition(ledger.current(id)?.xp == final.xp && ledger.reveal?.index == final.index)
            ledger.enabled = false
            ledger = MobileGrowth(defaults:defaults)
            precondition(ledger.visible(id) == nil && ledger.current(id)?.index == final.index)
            ledger.enabled = true
            precondition(ledger.earn(id,"tap",now:now) == nil)
        }
        print("Verified Oden and Milk through all five forms, hatches, cooldowns and restarts")
    }

    static func main() throws {
        let file = URL(fileURLWithPath: CommandLine.arguments[1])
        let catalog = try JSONDecoder().decode(ShellDexCatalog.self, from: Data(contentsOf: file))
        precondition(catalog.search("  ").isEmpty)
        let pack = catalog.search("AUTOMATA").first { $0.slug == "automata_blade" }
        precondition(pack?.page.absoluteString == "https://github.com/Set0ri/Shelldex#shell-automata_blade")
        precondition(pack?.preview?.host == "raw.githubusercontent.com")
        precondition(pack?.fileSize != nil)
        precondition(catalog.entry("ghostshell")?.status != nil)
        if CommandLine.arguments.contains("--check-bundle") {
            try verifyGrowth()
            // A bundled shell may also have a public HD edition with a verified counter.
            struct Counter: Decodable {
                let sha256: String
                let downloadUrl: String?
                let downloads: Int?
            }
            let statsFile = file.deletingLastPathComponent().appendingPathComponent("stats.json")
            struct Snapshot: Decodable { let editions: [String: Counter] }
            let snapshot = try JSONDecoder().decode(Snapshot.self, from: Data(contentsOf: statsFile))
            let community = catalog.shells.map { Shell($0.slug, $0.name, $0.category ?? "ShellDex") }
            let all = Shell.catalog + community.filter { !$0.isLocal }
            precondition(Set(all.map(\.cardNumber)).count == all.count)
            for shell in all {
                let actions = shell.cardActions
                let facts = PrintFacts(shell, actions: actions)
                precondition(!facts.highlights.contains { $0.label == "Rarity" }, shell.id)
                let counters = facts.highlights.filter { $0.label.hasPrefix("Download") }
                if let entry = catalog.entry(shell.id), let url = entry.downloadUrl,
                   let saved = snapshot.editions[shell.id], saved.sha256 == entry.sha256,
                   saved.downloadUrl == url, let count = saved.downloads, count >= 0 {
                    precondition(counters.map(\.value) == [count.formatted()], shell.id)
                    precondition(facts.highlights.first?.label == (count == 1 ? "Download" : "Downloads"), shell.id)
                } else {
                    precondition(counters.isEmpty, shell.id)
                }
                precondition(shell.entry != nil && shell.printInfo.number != nil && shell.image("art") != nil, shell.id)
                precondition(facts.pages.count == 3 && !facts.pages[1].isEmpty && !facts.pages[2].isEmpty, shell.id)
                precondition(!facts.pages[1].contains { ["Actions", "Downloads", "Clips", "Forms"].contains($0.0) }, shell.id)
                if shell.id == "nightlight_pastoral_hd" {
                    precondition(facts.highlights.map(\.label) == ["Downloads", "Actions", "Forms"], shell.id)
                    precondition(facts.highlights.last?.value == "5", shell.id)
                    let codex = facts.pages[0].filter { $0.1 == "OpenAI Codex" }
                    precondition(codex.count == 1 && codex.first?.0 == "Generated by", shell.id)
                }
                if shell.isLocal {
                    precondition(actions.first == "idle" && actions.count > 1, shell.id)
                    precondition(actions.allSatisfy { shell.url($0) != nil }, shell.id)
                } else {
                    precondition(actions.isEmpty && shell.entry?.preview != nil, shell.id)
                }
            }
            print("Verified artwork, serials, actions and Panorama pages on \(all.count) cards")
        }
        print("ShellDex verified with \(catalog.shells.count) public packs")
    }
}
