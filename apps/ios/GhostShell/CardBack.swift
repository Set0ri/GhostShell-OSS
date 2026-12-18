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

struct CardBackSettings: View {
    @AppStorage("cardBack") private var design: CardBackDesign = .eclipse
    @AppStorage("catchLight") private var catchLight = true

    private var lightSwitch: some View {
        Toggle("Catch the light", isOn: $catchLight).font(.subheadline)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            ViewThatFits(in: .horizontal) {
                HStack {
                    Text("Card back").font(.headline).fixedSize()
                    Spacer(minLength: 10)
                    lightSwitch.fixedSize()
                }
                VStack(alignment: .leading) {
                    Text("Card back").font(.headline)
                    lightSwitch
                }
            }
            HStack(alignment: .top, spacing: 12) {
                ForEach(CardBackDesign.allCases, id: \.self) { item in
                    let selected = item == design
                    Button { design = item } label: {
                        VStack(spacing: 16) {
                            Image(uiImage: UIImage(named: "card-backs/" + item.prefix + "rare.webp") ?? UIImage())
                                .resizable().aspectRatio(2.0 / 3.0, contentMode: .fit)
                                .frame(maxWidth: 110)
                                .clipShape(RoundedRectangle(cornerRadius: 10))
                                .shadow(color: .black.opacity(selected ? 0.2 : 0.12), radius: 6, y: 4)
                                .overlay(alignment: .topLeading) {
                                    Image(uiImage: UIImage(named: "card-backs/logo.png") ?? UIImage())
                                        .renderingMode(.template).resizable().frame(width: 10, height: 10)
                                        .foregroundStyle(item.ink).padding(7)
                                }
                                .overlay(alignment: .bottom) {
                                    if selected {
                                        Image(systemName: "checkmark")
                                            .font(.system(size: 12, weight: .bold))
                                            .foregroundStyle(.white).frame(width: 22, height: 22)
                                            .background(Color.accentColor, in: Circle())
                                            .shadow(color: .black.opacity(0.16), radius: 3, y: 2)
                                            .offset(y: 11)
                                    }
                                }
                            Text(item.rawValue).font(.footnote.weight(selected ? .semibold : .regular))
                                .lineLimit(1).minimumScaleFactor(0.7)
                        }
                        .frame(maxWidth: .infinity)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(item.rawValue)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
            .frame(maxWidth: 440)
            .frame(maxWidth: .infinity)
        }
    }
}

struct CardBack: View {
    @ObservedObject private var growth = MobileGrowth.shared
    @AppStorage("cardBack") private var design: CardBackDesign = .eclipse
    @AppStorage("catchLight") private var catchLight = true
    @Environment(\.scenePhase) private var scenePhase
    @State private var sweep = 0.0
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
            let rank = (growth.visible(shell.id)?.age.rarity ?? info.rarity).lowercased()
            let finish = Self.finishes.contains(rank) ? rank : "classic"
            let number = shell.cardNumber
            let metal = design.metal(finish)
            ZStack(alignment: .topLeading) {
                stock(design.prefix + finish + ".webp")
                if !reduced && scenePhase == .active {
                    CardFoil(progress: catchLight ? sweep : 0, tilt: tilt, metal: metal)
                        .mask(stock((design == .riemann ? "riemann-" : "") + finish + "-foil.png"))
                        .allowsHitTesting(false)
                        .task(id: catchLight ? design : nil) {
                            sweep = 0
                            guard catchLight else { return }
                            do {
                                try await Task.sleep(nanoseconds: 220_000_000)
                                while !Task.isCancelled {
                                    withAnimation(.linear(duration: 1.25)) { sweep = 1 }
                                    try await Task.sleep(nanoseconds: 1_250_000_000)
                                    sweep = 0
                                    try await Task.sleep(nanoseconds: 5_950_000_000)
                                }
                            } catch { return }
                        }
                }
                Image(uiImage: UIImage(named: "card-backs/logo.png") ?? UIImage())
                    .renderingMode(.template).resizable().frame(width: unit * 31, height: unit * 31)
                    .foregroundStyle(metal)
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

private struct CardFoil: View, Animatable {
    var progress: Double
    let tilt: CGSize
    let metal: Color
    var animatableData: Double {
        get { progress }
        set { progress = newValue }
    }
    var body: some View {
        let light = sin(.pi * progress)
        let manual = min(0.8, Double(hypot(tilt.width, tilt.height)) * 5)
        let offset = (progress - 0.5) * 1.65 * light * (1 - manual)
        let x = 0.3 + tilt.width * 1.55 + tilt.height * 0.72 + CGFloat(offset)
        LinearGradient(colors: [.clear, metal, .white, metal, .clear],
                       startPoint: UnitPoint(x: x - 0.32, y: 0.24),
                       endPoint: UnitPoint(x: x + 0.32, y: 0.46))
            .opacity(max(manual, light * 0.72))
    }
}

private extension CardBackDesign {
    func metal(_ finish: String) -> Color {
        let rgb: (Double, Double, Double)
        switch finish {
        case "rare": rgb = (248, 220, 166)
        case "epic": rgb = (164, 222, 255)
        case "legendary": rgb = (148, 244, 208)
        case "mythic": rgb = (236, 186, 255)
        case "masterpiece": rgb = (218, 226, 255)
        default: rgb = (213, 224, 235)
        }
        func channel(_ value: Double, _ base: Double) -> Double {
            (self == .pearl ? value * 0.41 + base * 0.59 : value) / 255
        }
        return Color(red: channel(rgb.0, 32), green: channel(rgb.1, 20), blue: channel(rgb.2, 14))
    }
}
