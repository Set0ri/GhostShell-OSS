import SwiftUI

enum CardBackDesign: String, CaseIterable {
    case eclipse = "Eclipse", riemann = "Riemann", pearl = "Pearl"

    var prefix: String { self == .eclipse ? "" : rawValue.lowercased() + "-" }
    var ink: Color { self == .pearl ? Color(red: 0.29, green: 0.20, blue: 0.15) : .white }
    var symbol: String {
        switch self {
        case .eclipse: return "moon.circle"
        case .riemann: return "waveform.path"
        case .pearl: return "sun.max"
        }
    }
}

struct CardBack: View {
    @AppStorage("cardBack") private var design: CardBackDesign = .eclipse
    let shell: Shell
    let tilt: CGSize
    @Environment(\.accessibilityReduceMotion) private var reduced

    private static let finishes: Set<String> = ["classic", "rare", "epic", "legendary", "mythic", "masterpiece"]

    private func stock(_ file: String) -> Image {
        Image(uiImage: UIImage(named: "card-backs/" + file) ?? UIImage()).resizable()
    }

    var body: some View {
        GeometryReader { proxy in
            let unit = proxy.size.width / 360
            let info = shell.printInfo
            let rank = info.rarity.lowercased()
            let finish = Self.finishes.contains(rank) ? rank : "classic"
            let number = info.number ?? (Shell.catalog.firstIndex(of: shell) ?? 0) + 1
            ZStack(alignment: .topLeading) {
                stock(design.prefix + finish + ".webp")
                if !reduced && tilt != .zero {
                    let x = 0.3 + tilt.width * 1.55 + tilt.height * 0.72
                    LinearGradient(colors: [.clear, .cyan.opacity(0.65), .white, .pink.opacity(0.55), .clear],
                                   startPoint: UnitPoint(x: x - 0.32, y: 0.24),
                                   endPoint: UnitPoint(x: x + 0.32, y: 0.46))
                        .opacity(min(0.8, Double(hypot(tilt.width, tilt.height)) * 5))
                        .mask(stock((design == .riemann ? "riemann-" : "") + finish + "-foil.png"))
                }
                Image(uiImage: UIImage(named: "card-backs/logo.png") ?? UIImage())
                    .renderingMode(.template).resizable().frame(width: unit * 31, height: unit * 31)
                    .foregroundStyle(design == .pearl ? Color(red: 0.55, green: 0.35, blue: 0.21) : .white)
                    .padding(unit * 24).accessibilityHidden(true)
                Text(String(format: "#%03d", number))
                    .font(.system(size: 14 * unit, weight: .medium, design: .monospaced))
                    .tracking(unit).foregroundStyle(design.ink)
                    .padding(.leading, unit * 26).padding(.bottom, unit * 24)
                    .frame(maxHeight: .infinity, alignment: .bottom)
            }
        }
    }
}
