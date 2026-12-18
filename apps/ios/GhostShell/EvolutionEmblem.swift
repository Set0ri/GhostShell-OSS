import SwiftUI

// Native counterpart of shared/shelldex/growth/icons. The ready meter
// supplies the clock so that the sweep and the drawing stay in phase.
struct EvolutionEmblem: View {
    let form: String
    let phase: Double

    static func colors(for form: String?) -> [Color] {
        let tips: [Int]
        switch form {
        case "adolescent": tips = [0x32c8c9, 0x81fac3]
        case "adult": tips = [0x2ccbd5, 0xb0ffdf]
        case "ancient": tips = [0xe174bd, 0xffa6ae]
        case "legendary": tips = [0xc497ff, 0xffe4ff]
        default: tips = [0x73c2ff, 0x8df8ff]
        }
        return ([0xae87ff, 0x8094ff] + tips).map(ink)
    }

    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 64, y: size.height / 64)
            switch form {
            case "baby": genome(context)
            case "adolescent": seedling(context)
            case "adult": sapling(context)
            case "ancient": wildfire(context)
            case "legendary": sovereign(context)
            default: break
            }
        }.accessibilityHidden(true)
    }

    private func pulse(_ start: Double, _ peak: Double, _ end: Double, delay: Double = 0) -> Double {
        let t = phase - delay
        if t < start || t >= end { return 0 }
        return t < peak ? ease((t-start)/(peak-start)) : 1-ease((t-peak)/(end-peak))
    }

    private static let stem = Path { p in
        p.move(to: point(32,55))
        p.addCurve(to: point(34,28), control1: point(30,47), control2: point(31,36))
    }
    private static let leaves = [true, false].map { left in
        [false, true].map { vein in
            Path { p in
                if left {
                    p.move(to: point(4,19))
                    p.addCurve(to: point(30,39), control1: point(19,17), control2: point(30,23))
                    if vein { p.addQuadCurve(to: point(4,19), control: point(18,21)) }
                    else { p.addCurve(to: point(4,19), control1: point(14,41), control2: point(5,34)) }
                } else {
                    p.move(to: point(29,32))
                    p.addCurve(to: point(59,7), control1: point(30,14), control2: point(42,6))
                    if vein { p.addQuadCurve(to: point(29,32), control: point(42,12)) }
                    else { p.addCurve(to: point(29,32), control1: point(59,23), control2: point(48,34)) }
                }
            }
        }
    }

    private static func drawLeaf(_ ctx: GraphicsContext, side: Int, shade: GraphicsContext.Shading) {
        let mint = gradient(8,35,[0xdaffed,0x81fac3,0x26d5ad])
        ctx.fill(leaves[side][0], with: side == 0 ? shade : mint)
        ctx.fill(leaves[side][1], with: side == 0 ? mint : gradient(7,32,[0xf5fdff,0xdaffed,0x81fac3]))
    }

    private func seedling(_ ctx: GraphicsContext) {
        var stem = ctx
        let stretch = 1 - 0.21*pulse(0.08,0.22,0.37) + 0.07*pulse(0.22,0.37,0.46) + 0.025*pulse(0.46,0.57,0.73)
        stem.pivot(32,55, x: 1, y: stretch)
        stem.stroke(Self.stem, with: .color(ink(0x81fac3)), style: StrokeStyle(lineWidth: 5.7, lineCap: .round))
        for side in 0...1 {
            let left = side == 0
            let delay = left ? 0.0 : 0.025
            let fold = pulse(0.11,0.23,0.36,delay: delay)
            let angle = 28*fold - 9*pulse(0.23,0.36,0.46,delay: delay)
                + 3*pulse(0.36,0.46,0.56,delay: delay) - 2*pulse(0.46,0.56,0.74,delay: delay)
            var leaf = stem
            leaf.pivot(left ? 30 : 29, left ? 39 : 32, turn: left ? angle : -angle, x: 1-0.37*fold, y: 1-0.2*fold)
            Self.drawLeaf(leaf, side: side, shade: gradient(19,39,[0x81fac3,0x26d5ad,0x159ca3]))
        }
    }

    private static let saplingStem = Path { p in
        p.move(to: point(32,57))
        p.addCurve(to: point(32,21), control1: point(29,46), control2: point(32,32))
    }
    private func sapling(_ ctx: GraphicsContext) {
        var plant = ctx
        let stretch = 1 - 0.28*pulse(0.08,0.22,0.37) + 0.055*pulse(0.22,0.37,0.48)
            - 0.03*pulse(0.37,0.48,0.58) + 0.014*pulse(0.48,0.58,0.72)
        plant.pivot(32,57,x: 1,y: stretch)
        plant.stroke(Self.saplingStem, with: .color(ink(0x62f3d8)), style: StrokeStyle(lineWidth: 5.1, lineCap: .round))
        // Same contours as Seedling, with a smaller second pair opening last.
        func branch(_ side: Int, _ x: Double, _ y: Double, _ sx: Double, _ sy: Double, _ delay: Double) {
            let fold = pulse(0.10,0.22,0.35,delay: delay)
            let open = pulse(0.22,0.35,0.45,delay: delay)
            let settle = pulse(0.35,0.45,0.55,delay: delay)
            let echo = pulse(0.45,0.55,0.66,delay: delay)
            let rebound = 0.03*open - 0.02*settle + 0.01*echo
            let angle = 26*fold - 8*open + 4*settle - 2*echo
            var leaf = plant
            leaf.translateBy(x: x, y: y)
            leaf.scaleBy(x: sx, y: sy)
            leaf.rotate(by: .degrees(side == 0 ? angle : -angle))
            leaf.scaleBy(x: 1-0.31*fold+rebound, y: 1-0.2*fold+rebound)
            leaf.translateBy(x: side == 0 ? -30 : -29, y: side == 0 ? -39 : -32)
            Self.drawLeaf(leaf, side: side, shade: gradient(19,39,[0x70ffe0,0x2ddccc,0x2194cc]))
        }
        branch(0,31,47,0.98,0.93,0)
        branch(1,32,44,0.9,0.74,0.02)
        branch(0,31,26,0.74,0.74,0.06)
        branch(1,32,22,0.66,0.68,0.08)
    }

    private static let turn = [0.12,0.21,0.26,0.29,0.32,0.35,0.38,0.41,0.44,0.48,0.53,0.60,0.69]
    private func genome(_ ctx: GraphicsContext) {
        var helix = ctx
        helix.pivot(32,32,turn: 18)
        var angle = 0.0
        if let i = Self.turn.firstIndex(where: { phase < $0 }), i > 0 {
            let t = Self.turn[i-1]
            angle = (Double(i-1) + (phase-t)/(Self.turn[i]-t)) * .pi / 6
        }
        func dx(_ y: Double) -> Double { 13.4 * cos((y-8) * .pi / 22 + angle) }
        let links = Path { p in
            for rung in 0...8 {
                let y = 10 + Double(rung)*5.5
                p.move(to: point(32-dx(y),y))
                p.addLine(to: point(32+dx(y),y))
            }
        }
        helix.stroke(links, with: .color(ink(0x588bff)), style: StrokeStyle(lineWidth: 2.6, lineCap: .round))
        for sign in [-1.0, 1.0] {
            var strand = Path()
            strand.move(to: point(32+sign*dx(8),8))
            for row in 1...24 {
                let y = 8 + 2*Double(row)
                strand.addLine(to: point(32+sign*dx(y),y))
            }
            let colors = sign < 0 ? [0x4decff,0x588bff,0x9456ff] : [0xf5fdff,0xddfffd,0x4decff]
            helix.stroke(strand, with: gradient(8,56,colors), style: StrokeStyle(lineWidth: 4.6, lineCap: .round, lineJoin: .round))
        }
    }

    private static let core = Path { p in
        p.move(to: point(32,58))
        p.addCurve(to: point(26,38), control1: point(18,57), control2: point(18,46))
        p.addQuadCurve(to: point(30,42), control: point(25,44))
        p.addQuadCurve(to: point(34,25), control: point(37,35))
        p.addCurve(to: point(32,58), control1: point(52,42), control2: point(45,57))
    }
    private static let heart = Path { p in
        p.move(to: point(32,58))
        p.addQuadCurve(to: point(33,43), control: point(22,53))
        p.addQuadCurve(to: point(32,58), control: point(42,55))
    }
    private static let ember = Path { $0.addLines([point(0,-3.5),point(2.4,0),point(0,3.5),point(-2.4,0)]) }

    private func wildfire(_ ctx: GraphicsContext) {
        let squeeze = pulse(0.06,0.22,0.35), flare = pulse(0.22,0.35,0.46)
        let settle = pulse(0.35,0.46,0.56), echo = pulse(0.46,0.56,0.72)
        let sx = 1 + 0.08*squeeze - 0.06*flare + 0.02*settle - 0.02*echo
        let sy = 1 - 0.21*squeeze + 0.04*flare - 0.05*settle + 0.02*echo
        let u = sin(4 * Double.pi * phase)
        let heat = (1 - cos(4 * Double.pi * phase)) / 2
        var fire = ctx
        fire.pivot(32,59,x: sx,y: sy)
        let mantle = Path { p in
            p.move(to: point(33,59))
            p.addCurve(to: point(20+3*u,20+4*u), control1: point(8,59), control2: point(4,36))
            p.addQuadCurve(to: point(24+u,34+2*u), control: point(16+u,33))
            p.addCurve(to: point(32+5*u,4+2*u), control1: point(18-3*u,18+2*u), control2: point(36+6*u,17))
            p.addQuadCurve(to: point(42,34-3*u), control: point(53-2*u,20-u))
            p.addQuadCurve(to: point(51-2*u,23-5*u), control: point(50-u,32-2*u))
            p.addCurve(to: point(33,59), control1: point(62,43), control2: point(49,59))
        }
        fire.fill(mantle, with: gradient(4,59,[0xffadae,0xff648f,0xac5aff]))
        fire.pivot(32,58,turn: -3+9*heat,x: 1,y: 0.92+0.16*heat)
        fire.fill(Self.core, with: gradient(25,58,[0xfff9ee,0xffabd9]))
        fire.fill(Self.heart, with: .color(.white))
        for side in [0.0,1.0] {
            let age = phase - side*0.075
            if age <= 0.25 || age >= 0.60 { continue }
            let alpha = pulse(0.25,0.36,0.60,delay: side*0.075)
            let rise = age < 0.36 ? 5-7*alpha : -15+13*alpha
            var spark = ctx
            spark.translateBy(x: 12+40*side, y: 18-side+rise)
            spark.scaleBy(x: 0.28+0.72*alpha, y: 0.28+0.72*alpha)
            spark.opacity = alpha
            spark.fill(Self.ember, with: .color(ink(side == 0 ? 0xff8ba4 : 0xffe1ef)))
        }
    }

    private static let crown = Path { p in
        p.move(to: point(6,21))
        p.addQuadCurve(to: point(32,13), control: point(26,44))
        p.addQuadCurve(to: point(58,21), control: point(38,44))
        p.addLine(to: point(50,46))
        p.addQuadCurve(to: point(14,46), control: point(32,41))
    }
    private static let band = Path { p in
        p.move(to: point(16,53))
        p.addQuadCurve(to: point(48,53), control: point(32,49))
    }
    private static let jewel = Path { $0.addLines([point(32,30),point(35.3,35),point(32,40),point(28.7,35)]) }
    private func sovereign(_ ctx: GraphicsContext) {
        let lift = 3*pulse(0.14,0.24,0.35) - 2*pulse(0.24,0.35,0.48) + 0.9*pulse(0.35,0.48,0.66)
        var crown = ctx
        crown.translateBy(x: 0, y: lift)
        crown.fill(Self.crown, with: gradient(13,46,[0xffe4ff,0xe4baff,0xab77ff]))
        for x in [6.0,58.0] { crown.fill(dot(x,16,3.6), with: .color(ink(0xffe4ff))) }
        let pop = 1 - 0.24*pulse(0.14,0.24,0.34,delay: 0.025) + 0.13*pulse(0.24,0.34,0.42,delay: 0.025)
        var jewel = ctx
        jewel.fill(dot(32,9,4.6*pop), with: .color(.white))
        let dim = pulse(0.14,0.24,0.37,delay: 0.022)
        var band = ctx
        band.opacity = 1-0.45*dim
        band.pivot(32,52,x: 1-0.17*dim+0.06*pulse(0.24,0.37,0.47,delay: 0.022))
        band.stroke(Self.band, with: .color(ink(0xe4baff)), style: StrokeStyle(lineWidth: 4.7,lineCap: .round))
        jewel.pivot(32,35,x: 1-0.45*pulse(0.15,0.25,0.38,delay: 0.034)+0.16*pulse(0.25,0.38,0.48,delay: 0.034))
        jewel.fill(Self.jewel, with: .color(.white))
    }
}

private func ink(_ rgb: Int) -> Color {
    Color(red: Double(rgb >> 16)/255, green: Double((rgb >> 8) & 255)/255, blue: Double(rgb & 255)/255)
}
private func point(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x, y: y) }
private func dot(_ x: Double, _ y: Double, _ r: Double) -> Path {
    Path(ellipseIn: CGRect(x: x-r, y: y-r, width: r*2, height: r*2))
}
private func gradient(_ a: Double, _ b: Double, _ colors: [Int]) -> GraphicsContext.Shading {
    .linearGradient(Gradient(colors: colors.map(ink)), startPoint: point(32,a), endPoint: point(32,b))
}
private extension GraphicsContext {
    mutating func pivot(_ cx: Double, _ cy: Double, turn: Double = 0, x: Double = 1, y: Double? = nil) {
        translateBy(x: cx, y: cy)
        rotate(by: .degrees(turn))
        scaleBy(x: x, y: y ?? x)
        translateBy(x: -cx, y: -cy)
    }
}

// Invert the SVG timing curve cubic-bezier(.42,0,.23,1).
private func ease(_ t: Double) -> Double {
    if t <= 0 { return 0 }
    if t >= 1 { return 1 }
    var lo = 0.0, hi = 1.0
    for _ in 0..<12 {
        let u = (lo+hi)*0.5, v = 1-u
        if 3*u*v*(0.42*v+0.23*u)+u*u*u < t { lo = u } else { hi = u }
    }
    let u = (lo+hi)*0.5
    return u*u*(3-2*u)
}
