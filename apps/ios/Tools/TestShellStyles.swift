import Foundation

@main struct TestShellStyles {
    static func main() {
        let ids = ["ghostshell", "orbi_navy", "orbi_pink", "ghostshell_ghost", "custom", "nami_scarlet_3x", "nami_east_blue_3x", "orbi_navy_3x", "orbi_pink_3x"]
        let slots = StyleSlot.group(ids, selected: "orbi_pink", choices: ["Nami": "nami_scarlet_3x"])
        precondition(slots.map(\.current) == ["ghostshell", "orbi_navy_3x", "orbi_pink", "ghostshell_ghost", "custom", "nami_scarlet_3x"])
        precondition(slots[1].step(1) == "orbi_navy" && slots[1].step(-1) == "orbi_navy")
        precondition(slots[2].step(1) == "orbi_pink_3x")
        precondition(slots[5].step(1) == "nami_east_blue_3x")
        precondition(StyleSlot.group(["orbi_pink"], selected: "", choices: ["Orbi": "orbi_navy"])[0].current == "orbi_pink")
        precondition(StyleSlot.group([], selected: "", choices: [:]).isEmpty)
        print("Shell style groups, selection, filtering and wraparound passed.")
    }
}
