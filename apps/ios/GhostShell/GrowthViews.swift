import SwiftUI
import WebKit

struct HatchIcon: View {
    let id: String
    var body: some View {
        if let key = GrowthRules.bundled?.shells[id]?.egg,
           let url = Bundle.main.url(forResource: key, withExtension: "png",
                                     subdirectory: "shelldex/growth/assets/shelldex/hatch"),
           let egg = UIImage(contentsOfFile: url.path) {
            Image(uiImage: egg).resizable().scaledToFit().accessibilityHidden(true)
        } else {
            Image(systemName: "oval.portrait.fill").accessibilityHidden(true)
        }
    }
}

private struct XPTrack: View {
    let p: GrowthProgress
    let award: MobileGrowth.Award?
    let light: Color
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var fill = 0.0
    @State private var pulse = false

    private var colors: [Color] {
        guard p.ready else { return [light.opacity(0.68), light, .white] }
        return EvolutionEmblem.colors(for: p.next?.form)
    }

    var body: some View {
        GeometryReader { proxy in
            Capsule().fill(light.opacity(0.19))
                .overlay(alignment: .leading) {
                    let h = proxy.size.height
                    Capsule().fill(LinearGradient(colors: colors,
                                                  startPoint: .leading, endPoint: .trailing))
                        .frame(width: h + (proxy.size.width - h) * CGFloat(fill))
                        .overlay(alignment: .trailing) {
                            Circle().fill(.white).frame(width: h, height: h)
                                .shadow(color: light, radius: h).shadow(color: light, radius: h * 0.5)
                                .scaleEffect(pulse ? 1.46 : 1)
                                .opacity(p.ready ? 0 : 1)
                        }
                        .opacity(fill > 0 ? 1 : 0)
                }
        }
        .task(id: p.xp) {
            pulse = false
            guard !reduced, let award, award.progress.xp == p.xp, award.progress.index == p.index else {
                fill = p.fraction
                return
            }
            fill = award.before
            withAnimation(.easeOut(duration: 0.3)) { pulse = true }
            if award.levelUp && !p.ready && p.needed > 0 {
                withAnimation(.easeOut(duration: 0.38)) { fill = 1 }
                try? await Task.sleep(nanoseconds: 560_000_000)
                guard !Task.isCancelled else { return }
                fill = 0
            }
            try? await Task.sleep(nanoseconds: 20_000_000)
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.54)) { fill = p.fraction }
            try? await Task.sleep(nanoseconds: 300_000_000)
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.44)) { pulse = false }
        }
        .id(p.index)
    }
}

struct LevelMeter: View {
    let shell: Shell
    let p: GrowthProgress
    let award: MobileGrowth.Award?
    let light: Color
    let unit: CGFloat
    @Environment(\.accessibilityReduceMotion) private var reduced
    @Environment(\.colorScheme) private var scheme
    @State private var readySince = Date()

    private var level: some View {
        Text("Lv \(p.level)").font(.system(size: unit * 3.9, weight: .semibold))
    }

    private var evolution: some View {
        let glow = Color(red: 0.46, green: 0.54, blue: 1)
        let ink = scheme == .dark ? Color(red: 0.87, green: 0.92, blue: 1) : Color(red: 0.16, green: 0.20, blue: 0.43)
        let diameter = min(40, max(30, unit * 10.4))
        let track = XPTrack(p: p, award: award, light: glow).frame(height: unit * 1.25)
        return HStack(spacing: unit * 3) {
            level.foregroundStyle(ink)
            TimelineView(.animation(minimumInterval: 1.0 / 60, paused: reduced)) { tick in
                let elapsed = tick.date.timeIntervalSince(readySince)
                let phase = reduced ? 0 : elapsed.truncatingRemainder(dividingBy: 3.2) / 3.2
                ZStack(alignment: .trailing) {
                    track.overlay {
                        if phase >= 0.08 && phase <= 0.32 {
                            let x = (phase - 0.08) / 0.24 * 1.5
                            Capsule().fill(LinearGradient(stops: [
                                .init(color: .clear, location: 0), .init(color: .white, location: 0.84),
                                .init(color: .clear, location: 1)
                            ], startPoint: UnitPoint(x: x - 0.5, y: 0.5), endPoint: UnitPoint(x: x, y: 0.5)))
                        }
                    }
                    .padding(.trailing, 44)
                    .shadow(color: glow.opacity(0.45), radius: unit * 1.5)
                    Button { MobileGrowth.shared.evolve(shell.id) } label: {
                        EvolutionEmblem(form: p.next?.form ?? "baby", phase: phase)
                            .padding(scheme == .dark ? 0 : diameter * 0.11)
                            .frame(width: diameter, height: diameter)
                            .background(scheme == .dark ? Color.clear : Color(red: 0.09, green: 0.11, blue: 0.23), in: Circle())
                            .shadow(color: glow.opacity(0.5), radius: unit * 3)
                            .frame(width: 44, height: 44).contentShape(Circle())
                    }
                    .buttonStyle(Touch())
                    .accessibilityLabel("Evolve " + shell.name)
                }
            }
            .onAppear { readySince = Date() }
        }
    }

    var body: some View {
        if p.ready {
            evolution
        } else {
            VStack(spacing: unit * 2.1) {
                HStack {
                    level
                    Spacer()
                    Text(p.amount).font(.system(size: unit * 3.45, weight: .medium))
                        .foregroundStyle(Color.primary.opacity(0.83))
                }.monospacedDigit()
                XPTrack(p: p, award: award, light: light).frame(height: unit * 1.45)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Level \(p.level), \(p.amount)")
        }
    }
}

private struct AwardSparks: View {
    let wide: Bool
    let tint: Color
    @State private var start = Date()
    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 45)) { tick in
            let ms = tick.date.timeIntervalSince(start) * 1000
            Canvas { context, size in
                let count = wide ? 28 : 7
                let half = Double(size.width) / 2
                for i in 0..<count {
                    let t = (ms - Double(i % 6) * 62) / (wide ? 1240.0 : 790.0)
                    guard t > 0, t < 1 else { continue }
                    let angle = Double(i) * 2.4
                    let reach = t * (2 - t) * Double(12 + i * 23 % 31)
                    let x = wide ? half + cos(angle) * (half - 4 + reach) : 16 + (2*half-32) * Double(i) / Double(count)
                    let y = Double(size.height) / 2 + (wide ? sin(angle) * (17 + reach) : 11 - reach)
                    let r = 1 + Double(i % 3) * 0.75
                    var star = Path()
                    star.move(to: CGPoint(x: x, y: y - r*1.4))
                    let center = CGPoint(x: x, y: y)
                    star.addQuadCurve(to: CGPoint(x: x+r, y: y), control: center)
                    star.addQuadCurve(to: CGPoint(x: x, y: y+r*1.4), control: center)
                    star.addQuadCurve(to: CGPoint(x: x-r, y: y), control: center)
                    star.addQuadCurve(to: CGPoint(x: x, y: y-r*1.4), control: center)
                    star.closeSubpath()
                    context.opacity = min(1, t*6, (1-t)*1.5)
                    context.fill(star, with: .color(i.isMultiple(of: 2) ? Color(red: 0.62, green: 0.8, blue: 1) : tint))
                }
            }
        }
    }
}

struct AwardPill: View {
    let award: MobileGrowth.Award
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var appeared = false

    var body: some View {
        let level = award.levelUp ? " · Level \(award.progress.level)" : ""
        let tint = award.slug == "milk_pastoral_hd" ? Color(red: 1, green: 0.68, blue: 0.85) : Color.mint
        let light = award.levelUp ? Color(red: 0.64, green: 0.87, blue: 1) : tint
        VStack(spacing: 4) {
            Text((award.levelUp ? "✦  " : "") + award.name + level + "  +\(award.gain) XP")
                .font(.subheadline.weight(.semibold)).foregroundStyle(award.levelUp ? light : .white)
            XPTrack(p: award.progress, award: award, light: light).frame(height: 3)
        }
            .fixedSize(horizontal: true, vertical: false)
            .padding(.horizontal, 18).padding(.vertical, 10)
            .background(Color(red: 0.03, green: 0.07, blue: 0.16).opacity(0.95), in: Capsule())
            .shadow(color: light.opacity(0.3), radius: 14)
            .overlay { if !reduced { AwardSparks(wide: award.levelUp || award.lucky, tint: tint) } }
            .opacity(appeared ? 1 : 0).offset(y: appeared || reduced ? 0 : 14)
            .task {
                if award.levelUp && !reduced { UINotificationFeedbackGenerator().notificationOccurred(.success) }
                withAnimation(reduced ? nil : .spring(response: 0.38, dampingFraction: 0.67)) { appeared = true }
                try? await Task.sleep(nanoseconds: award.levelUp ? 2_600_000_000 : 1_800_000_000)
                guard !Task.isCancelled else { return }
                withAnimation(reduced ? nil : .easeOut(duration: 0.25)) { appeared = false }
                try? await Task.sleep(nanoseconds: 300_000_000)
                if MobileGrowth.shared.award?.id == award.id { MobileGrowth.shared.award = nil }
            }
    }
}

struct GrowthPanel: View {
    let shell: Shell
    let p: GrowthProgress
    let u: CGFloat
    let glow: Color
    @Environment(\.accessibilityReduceMotion) private var reduced
    private let growth = MobileGrowth.shared

    private var egg: some View {
        Button { growth.hatch(shell.id) } label: {
            HatchIcon(id: shell.id)
                .padding(u * 1.35).frame(width: u * 11.7, height: u * 11.7)
                .background(glow.opacity(0.15), in: Circle())
                .background(Color(red: 0.07, green: 0.1, blue: 0.14), in: Circle())
                .frame(maxWidth: .infinity, minHeight: u * 15)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(p.hatched ? "Replay hatch" : "Hatch " + shell.name)
    }

    @ViewBuilder private func medallion(_ index: Int) -> some View {
        let active = index == p.index
        let next = index == p.index + 1 && !p.ready
        let age = growth.rules?.stages[index]
        let side = u * (active ? 13.6 : 11.7)
        let portrait = ZStack {
            Circle().fill(Color(red: 0.07, green: 0.1, blue: 0.14))
            Circle().fill(glow.opacity(active ? 0.38 : (next ? 0.19 : 0.07)))
            if index <= p.index, let url = shell.growthClip("idle", index: index),
               let still = UIImage(contentsOfFile: url.path) {
                Image(uiImage: still).resizable().scaledToFit().padding(u)
            } else {
                Image(systemName: "sparkles").font(.system(size: u * 4.2)).foregroundStyle(glow.opacity(next ? 0.98 : 0.5))
            }
        }
        .frame(width: side, height: side)
        .shadow(color: active ? glow.opacity(0.34) : .clear, radius: u * 2)
        .overlay(alignment: .bottom) {
            if next, let age {
                Text("Lv \(age.level)").font(.system(size: u * 3, weight: .semibold))
                    .foregroundStyle(glow).padding(.horizontal, u * 1.3)
                    .background(Color(red: 0.06, green: 0.08, blue: 0.13), in: Capsule()).offset(y: u * 4)
            }
        }
        .overlay(alignment: .bottomTrailing) {
            if index > 0 && index <= p.index {
                Image(systemName: "play.fill").font(.system(size: u * 2.3))
                    .foregroundStyle(glow).frame(width: u*5, height: u*5)
                    .background(Color(red: 0.07, green: 0.09, blue: 0.13), in: Circle())
            }
        }
        .frame(maxWidth: .infinity, minHeight: u * 15)
        if index <= p.index {
            Button {
                if index == 0 { growth.hatch(shell.id) }
                else { growth.replay(shell.id, index: index) }
            } label: { portrait.contentShape(Rectangle()) }
                .buttonStyle(.plain)
                .accessibilityLabel(index == 0 ? (p.hatched ? "Replay first form" : "Hatch first form") :
                    "Replay level \(age?.level ?? 0) evolution")
                .accessibilityAddTraits(active ? .isSelected : [])
        } else {
            portrait.accessibilityElement(children: .ignore)
                .accessibilityLabel(next ? "Next evolution at level \(age?.level ?? 0)" : "Locked form")
        }
    }
    var body: some View {
        VStack(spacing: 0) {
            Text(p.age.rarity.uppercased()).font(.system(size: u * 3, weight: .bold))
                .tracking(u * 0.65).foregroundStyle(glow)
            Spacer()
            Text(shell.name).font(.system(size: u * 9.2, design: .serif))
            Spacer()
            LevelMeter(shell: shell, p: p, award: growth.award?.slug == shell.id ? growth.award : nil, light: glow, unit: u)
                .frame(width: u * 79).environment(\.colorScheme, .dark)
            Spacer()
            HStack(spacing: 0) {
                egg
                ForEach(0..<(growth.rules?.stages.count ?? 0), id: \.self) { i in medallion(i) }
            }.background { Rectangle().fill(glow.opacity(0.28)).frame(width: u * 73.3, height: 1) }
                .padding(.bottom, p.ready ? 0 : u * 4)
            Spacer()
        }.padding(.horizontal, u * 2.5).padding(.vertical, u * 3).frame(height: u * 64)
    }
}

private struct RevealCanvas: UIViewRepresentable {
    let scene: URL
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .nonPersistent()
        let view = WKWebView(frame: .zero, configuration: config)
        view.scrollView.isScrollEnabled = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.isOpaque = false
        view.loadFileURL(scene, allowingReadAccessTo: Bundle.main.bundleURL)
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {}
    static func dismantleUIView(_ view: WKWebView, coordinator: ()) {
        view.stopLoading()
        view.pauseAllMediaPlayback(completionHandler: nil)
    }
}

struct GrowthScene: View {
    @EnvironmentObject private var stage: Stage
    let reveal: MobileGrowth.Reveal
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduced
    @State private var done = false
    private var heading: String {
        let name = Shell.find(reveal.slug).name
        if reveal.hatch { return "Welcome, " + name }
        guard let level = GrowthRules.bundled?.stages[reveal.index].level else { return name }
        return name + " · Level \(level)"
    }

    private var url: URL? {
        guard let file = Bundle.main.url(forResource: "scene", withExtension: "html", subdirectory: "shelldex/growth")
        else { return nil }
        var url = URLComponents(url: file, resolvingAgainstBaseURL: false)
        url?.fragment = [reveal.slug,String(reveal.index),reveal.hatch ? "hatch" : "evolve"].joined(separator: "/")
        return url?.url
    }
    var body: some View {
        ZStack(alignment: .topTrailing) {
            Color(red: 0.03, green: 0.05, blue: 0.1).ignoresSafeArea()
            if let url, !reduced {
                RevealCanvas(scene: url).ignoresSafeArea()
            } else {
                let shell = Shell.find(reveal.slug)
                VStack {
                    if let clip = shell.growthClip("idle", index: reveal.index), let image = UIImage(contentsOfFile: clip.path) {
                        Image(uiImage: image).resizable().scaledToFit().frame(maxWidth: 260)
                    }
                    if let stage = GrowthRules.bundled?.stages[reveal.index] {
                        EvolutionEmblem(form: stage.form, phase: 0).frame(width: 32, height: 32)
                    }
                    Text(heading)
                        .font(.system(.title, design: .serif)).foregroundStyle(.white)
                }.frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            if reveal.hatch && (done || reduced) && stage.deployed.isEmpty {
                Button {
                    dismiss()
                    stage.selected = Shell.find(reveal.slug)
                    stage.swarm = false
                    stage.deploy(to: .inApp)
                } label: {
                    HStack(spacing: 8) {
                        Glyph("Deploy")
                        Text("Deploy").font(.headline)
                    }
                    .padding(.horizontal, 24).frame(minHeight: 50).background(.white, in: Capsule())
                    .foregroundStyle(Color.black.opacity(0.88))
                }
                .padding(.bottom, 24)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
                .transition(reduced ? .identity : .opacity.combined(with: .offset(y: 15)))
            }
            Button(done || reduced ? "Done" : "Skip") { dismiss() }
                .font(.subheadline.bold()).foregroundStyle(.white).padding(.horizontal, 18).frame(height: 44)
                .background(.black.opacity(0.55),in: Capsule()).padding(18)
        }.task {
            guard !reduced, let beat = GrowthRules.bundled?.shells[reveal.slug]?.beat else { return }
            try? await Task.sleep(nanoseconds: UInt64(beat * 1_000_000_000))
            guard !Task.isCancelled else { return }
            UIImpactFeedbackGenerator(style: .soft).impactOccurred()
            if reveal.hatch { try? await Task.sleep(nanoseconds: 3_150_000_000) }
            guard !Task.isCancelled else { return }
            withAnimation(.easeOut(duration: 0.36)) { done = true }
        }
    }
}
