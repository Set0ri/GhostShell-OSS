import SwiftUI

/// A catalog result can be inspected without making it a playable companion.
struct PrintPortrait: View {
    let shell: Shell
    var body: some View {
        if shell.isLocal {
            Artwork(shell: shell).scaledToFit()
        } else if shell.printInfo.evolutionLevels != nil,
                  let baby = UIImage(named: "shelldex/portraits/" + shell.id + ".png") {
            Image(uiImage: baby).resizable().scaledToFit()
        } else {
            AsyncImage(url: shell.entry?.preview) { phase in
                if let image = phase.image {
                    image.resizable().scaledToFit()
                } else {
                    Image(systemName: "sparkles").resizable().scaledToFit()
                        .padding(12).foregroundStyle(.white.opacity(0.78))
                }
            }
        }
    }
}

struct Panorama: View {
    let shell: Shell
    let turn: () -> Void
    @State private var tab = 0
    @State private var expanded = false
    @State private var hoveredStat: Int?
    @State private var index = 0
    @Environment(\.accessibilityReduceMotion) private var reduced
    private let actions: [String]
    private let facts: PrintFacts
    private let paper = Color(red: 0.047, green: 0.063, blue: 0.102)
    private let quiet = Color(red: 0.88, green: 0.96, blue: 1)
    @ObservedObject private var growth = MobileGrowth.shared
    private var evolving: Bool { growth.visible(shell.id) != nil }
    private var glow: Color {
        guard let hex = shell.printInfo.glow, let rgb = UInt32(hex.dropFirst(), radix: 16) else { return quiet }
        return Color(red: Double(rgb >> 16) / 255, green: Double((rgb >> 8) & 255) / 255, blue: Double(rgb & 255) / 255)
    }

    init(shell: Shell, turn: @escaping () -> Void) {
        self.shell = shell
        self.turn = turn
        let available = shell.cardActions
        actions = available
        let data = PrintFacts(shell, actions: available)
        facts = data
        _tab = State(initialValue: shell.printInfo.evolutionLevels != nil || data.pages[0].isEmpty ? 2 : 0)
    }

    private func actionButton(_ delta: Int, _ u: CGFloat) -> some View {
        Button {
            index = (index + delta + actions.count) % actions.count
            growth.earn(shell.id, "play")
        } label: {
            Image(systemName: delta < 0 ? "chevron.left" : "chevron.right")
                .font(.system(size: u * 3.6, weight: .medium))
                .frame(width: u * 11, height: u * 11).contentShape(Rectangle())
        }
        .accessibilityLabel(delta < 0 ? "Previous action" : "Next action")
    }

    private func scene(_ u: CGFloat) -> some View {
        let floor = CGFloat(shell.printInfo.floor ?? 54) * 1.5
        let ready = growth.visible(shell.id)?.ready == true
        let feet = min(expanded ? 60 : (evolving ? (ready ? 61 : 66) : 77), floor)
        let actor = u * (expanded ? 37 : (evolving ? 52 : 43))
        let height = u * (expanded ? 94 : (evolving ? (ready ? 81 : 87) : 110))
        let action = actions.indices.contains(index) ? actions[index] : "idle"
        return ZStack(alignment: .top) {
            Artwork(shell: shell, type: "art").scaledToFill()
                .frame(width: u * 100, height: u * 150).offset(y: (feet - floor) * u)
            LinearGradient(stops: [.init(color: .black.opacity(0.16), location: 0),
                                   .init(color: .clear, location: 0.56),
                                   .init(color: paper, location: 1)], startPoint: .top, endPoint: .bottom)
                .frame(height: height)
            Group {
                if actions.isEmpty || (action == "idle" && reduced) { PrintPortrait(shell: shell) }
                else { ShellActor(shell: shell, action: action).id(action) }
            }.frame(width: actor, height: actor).offset(y: feet * u - actor * 0.92)
            HStack {
                Text(String(format: "#%03d", shell.cardNumber))
                    .font(.system(size: u * 3.2, weight: .medium, design: .monospaced)).tracking(u * 0.28)
                Spacer()
                Image(systemName: facts.review == "Approved" ? "checkmark.circle.fill" : "info.circle.fill")
                    .font(.system(size: u * 4.4)).foregroundStyle(facts.review == "Approved" ? Color.mint : .white)
                    .padding(u * 1.4).background(.black.opacity(0.46), in: Circle()).accessibilityLabel(facts.review).opacity(evolving && !expanded ? 0 : 1).accessibilityHidden(evolving && !expanded)
            }.padding(u * 5)
        }
        .frame(width: u * 100, height: height, alignment: .top).clipped().contentShape(Rectangle())
        .onTapGesture(perform: turn)
        .overlay(alignment: .top) {
            if evolving {
                Button { growth.earn(shell.id, "tap") } label: {
                    Color.clear.frame(width: actor, height: actor).contentShape(Rectangle())
                }.offset(y: feet * u - actor * 0.92).accessibilityLabel("Pet " + shell.name)
            }
        }
        .overlay(alignment: .topTrailing) {
            if let p = growth.visible(shell.id), !expanded {
                HStack(spacing: 0) {
                    if p.index > 0 {
                        Button { growth.replay(shell.id) } label: {
                            Image(systemName: "play.fill").frame(width: u*9,height: u*9)
                                .background(.black.opacity(0.46), in: Circle()).frame(width: u*12, height: u*12)
                        }.accessibilityLabel("Replay evolution")
                    }
                    Button { growth.hatch(shell.id) } label: {
                        HatchIcon(id: shell.id).padding(u * 0.75).frame(width: u*9,height: u*9)
                            .background(.black.opacity(0.46), in: Circle()).frame(width: u*12, height: u*12)
                    }.accessibilityLabel(p.hatched ? "Replay hatch" : "Hatch " + shell.name)
                }.font(.system(size: u*4.4)).padding(u*2)
            }
        }
        .overlay(alignment: .top) {
            if !expanded && actions.count > 1 {
                HStack(spacing: u) {
                    actionButton(-1, u)
                    Text(action.replacingOccurrences(of: "_", with: " ").capitalized)
                        .font(.system(size: u * 3.3, weight: .medium)).lineLimit(1)
                        .frame(width: u * min(46, max(11, CGFloat(action.count) * 2.1)))
                    actionButton(1, u)
                }
                .background(.ultraThinMaterial, in: Capsule())
                .overlay(Capsule().strokeBorder(.white.opacity(0.15))).offset(y: u * (evolving ? 3 : 84))
            }
        }
    }

    // The same tilted frame and play cutout as the desktop SVG.
    private var motionMark: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 28, y: size.height / 24)
            context.translateBy(x: 4, y: 0)
            context.concatenate(CGAffineTransform(a: 1, b: 0, c: -0.17, d: 1, tx: 0, ty: 0))
            for i in 0..<2 {
                let rect = CGRect(x: CGFloat(i * 4), y: i == 0 ? 7 : 4, width: 2, height: i == 0 ? 10 : 16)
                context.fill(Path(roundedRect: rect, cornerRadius: 1), with: .color(quiet.opacity(i == 0 ? 0.45 : 0.75)))
            }
            var mark = Path(roundedRect: CGRect(x: 9, y: 2.5, width: 15, height: 19), cornerRadius: 3)
            mark.move(to: CGPoint(x: 14, y: 7.5))
            mark.addLine(to: CGPoint(x: 20.5, y: 12))
            mark.addLine(to: CGPoint(x: 14, y: 16.5))
            mark.closeSubpath()
            context.fill(mark, with: .color(quiet), style: FillStyle(eoFill: true))
        }
    }

    private func highlight(_ i: Int, _ u: CGFloat) -> some View {
        let stat = facts.highlights[i]
        return HStack(spacing: u * 1.8) {
            if stat.symbol == "rectangle.stack" {
                motionMark.frame(width: u * 5.6, height: u * 4.8)
            } else {
                Image(systemName: stat.symbol).foregroundStyle(quiet)
            }
            Text(stat.value).lineLimit(2).minimumScaleFactor(0.7)
                .font(.system(size: u * (stat.value.count > 12 ? 2.85 : 3.7), weight: .semibold))
        }
        .font(.system(size: u * 3.8))
        .padding(.horizontal, u).frame(maxWidth: .infinity).frame(height: u * 13)
        .contentShape(Rectangle())
        .onHover { inside in
            if inside { hoveredStat = i }
            else if hoveredStat == i { hoveredStat = nil }
        }
        .overlay(alignment: .top) {
            if hoveredStat == i {
                Text(stat.label).font(.system(size: u * 2.95, weight: .medium)).fixedSize()
                    .padding(.vertical, u * 1.55).padding(.horizontal, u * 2.4)
                    .background(Color(red: 0.14, green: 0.2, blue: 0.25), in: RoundedRectangle(cornerRadius: u * 2.3))
                    .offset(y: -u * 8.5).allowsHitTesting(false)
            }
        }
    }

    private func summary(_ u: CGFloat) -> some View {
        Button {
            withAnimation(reduced ? nil : .easeInOut(duration: 0.2)) { expanded.toggle() }
        } label: {
            HStack(spacing: 0) {
                ForEach(facts.highlights.indices, id: \.self) { i in
                    if i > 0 { Rectangle().fill(.white.opacity(0.12)).frame(width: 1, height: u * 5) }
                    highlight(i, u)
                }
                Image(systemName: expanded ? "chevron.down" : "chevron.up")
                    .font(.system(size: u * 3)).frame(width: u * 7, height: u * 7)
                    .background(.white.opacity(0.07), in: Circle()).padding(.trailing, u * 2)
            }
            .frame(height: u * 13).background(.white.opacity(0.045), in: RoundedRectangle(cornerRadius: u * 4.5))
            .contentShape(Rectangle())
        }
        .accessibilityLabel(facts.highlights.map { $0.label + ", " + $0.value }.joined(separator: ". "))
        .accessibilityHint(expanded ? "Hide specifications" : "Show credits and specifications")
    }

    private func sectionButton(_ i: Int, _ u: CGFloat) -> some View {
        let name = ["Credits", "Pack", "Edition"][i]
        let glyph = ["pencil", "shippingbox", "rectangle.stack"][i]
        let active = tab == i
        return Button { tab = i } label: {
            HStack(spacing: u * 1.4) {
                Image(systemName: glyph).font(.system(size: u * 3.7))
                if active { Text(name).font(.system(size: u * 3.05, weight: .semibold)) }
            }
            .foregroundStyle(active ? paper : quiet)
            .frame(width: u * (active ? 23 : 9.5), height: u * 9.2)
            .background(active ? quiet : Color.clear, in: Capsule())
            .contentShape(Rectangle())
        }
        .accessibilityLabel(name).accessibilityAddTraits(active ? .isSelected : [])
    }

    private func factRow(_ name: String, _ value: String, _ u: CGFloat) -> some View {
        let symbols = [
            "Creator": "person.fill", "Generated by": "cpu", "Image model": "cpu",
            "Image tool": "photo", "Pipeline": "square.3.layers.3d", "Generated": "calendar",
            "Terms": "checkmark.shield.fill", "Frame rate": "speedometer", "Review": "chart.bar.fill",
            "Pack ID": "terminal.fill", "ZIP SHA-256": "number", "Signature": "sparkles", "Title": "rectangle.stack",
            "Category": "tag", "Affinity": "heart", "Peak": "sun.max", "Story": "book"
        ]
        let code = name == "Pack ID" || name == "ZIP SHA-256"
        return HStack(spacing: u * 2.8) {
            Image(systemName: symbols[name] ?? "shippingbox")
                .font(.system(size: u * 3.8)).foregroundStyle(quiet).frame(width: u * 4.2)
                .accessibilityLabel(name)
            Text(value).font(.system(size: u * (code ? 2.95 : 3.35), weight: .medium, design: code ? .monospaced : .default))
                .foregroundStyle(.white.opacity(code ? 0.86 : 1))
                .fixedSize(horizontal: false, vertical: true).textSelection(.enabled)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func evolutionStory(_ u: CGFloat) -> some View {
        let info = shell.printInfo
        let traits = [("globe", "Affinity", info.affinity), ("sparkles", "Nature", info.nature),
                      ("clock", "Peak hour", info.peak)]
        return VStack(spacing: u * 2.4) {
            Text(info.title).font(.system(size: u * 5.2, design: .serif))
            Text(info.story ?? "").font(.system(size: u * 3.35)).foregroundStyle(quiet)
                .multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 0) {
                ForEach(traits.indices, id: \.self) { i in
                    let (symbol, name, value) = traits[i]
                    VStack(spacing: u * 1.2) {
                        Image(systemName: symbol).font(.system(size: u * 4.4)).foregroundStyle(glow)
                            .accessibilityLabel(name)
                        Text(value ?? "").font(.system(size: u * 3.35, weight: .medium))
                    }.frame(maxWidth: .infinity).accessibilityElement(children: .combine)
                }
            }
        }.frame(maxWidth: .infinity, minHeight: u * 34.6).textSelection(.enabled)
    }

    private func pages(_ u: CGFloat) -> some View {
        let data = facts.pages[tab]
        let units = CGFloat(max(1, data.count)) + (data.last?.0 == "ZIP SHA-256" ? 0.5 : 0)
        let height = u * 34.6 / units
        return VStack(spacing: u * 4) {
            HStack(spacing: u) {
                Text(shell.name).font(.system(size: u * (shell.name.count > 7 ? 6 : 8.7), design: .serif))
                    .lineLimit(2).minimumScaleFactor(0.6)
                    .frame(maxWidth: .infinity, alignment: .leading).padding(.leading, u * 2)
                HStack(spacing: u * 0.5) {
                    ForEach(0..<3, id: \.self) { i in sectionButton(i, u) }
                }
                .padding(u * 0.9).background(.black.opacity(0.4), in: Capsule())
                .overlay(Capsule().strokeBorder(.white.opacity(0.07)))
            }.frame(height: 11 * u)
            ScrollView {
                VStack(spacing: 0) {
                    if tab == 2 && evolving {
                        evolutionStory(u)
                    } else if data.isEmpty {
                        Text("No credits recorded").font(.system(size: u * 3.35)).foregroundStyle(quiet)
                    } else {
                        ForEach(data.indices, id: \.self) { i in
                            let (name, value) = data[i]
                            factRow(name, value, u).frame(minHeight: height)
                        }
                    }
                }.padding(.horizontal, 4 * u).padding(.vertical, 2.2 * u)
            }
            .id(tab).frame(height: u * 39)
            .background(.white.opacity(0.045), in: RoundedRectangle(cornerRadius: u * 4.5))
            .clipShape(RoundedRectangle(cornerRadius: u * 4.5))
        }
    }

    var body: some View {
        GeometryReader { proxy in
            let u = proxy.size.width / 100
            ZStack(alignment: .top) {
                paper
                scene(u)
                VStack(spacing: 0) {
                    Spacer(minLength: 0)
                    if expanded {
                        pages(u).padding(.bottom, u * 2.5)
                    } else if let progress = growth.visible(shell.id) {
                        GrowthPanel(shell: shell, p: progress, u: u, glow: glow)
                    } else {
                        Text(shell.name).font(.system(size: u * 9.5, design: .serif))
                            .multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.62)
                            .frame(maxWidth: .infinity).contentShape(Rectangle()).onTapGesture(perform: turn)
                            .padding(.bottom, u * 8)
                    }
                    summary(u)
                }.padding(.horizontal, u * (evolving ? 3.5 : 6)).padding(.bottom, u * (evolving ? 2.3 : 4))
            }.buttonStyle(.plain).foregroundStyle(.white)
        }
    }
}
