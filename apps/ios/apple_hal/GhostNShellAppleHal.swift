import Foundation
import SwiftUI

#if os(macOS)
import AppKit
#elseif os(iOS)
import UIKit
#endif

/**
 * GhostNShell 2.0 — macOS & iOS Hardware Abstraction Layer (`GhostNShellAppleHal.swift`).
 *
 * Bridges directly to `libghostnshell_ffi.a` / `libghostnshell_ffi.dylib` via the C ABI
 * defined in `include/ghostnshell.h`, providing:
 * - Multi-source Sprite Atlas (`GhostAppleSpriteAtlas`): loads real PNG/GIF sprite frames from
 *   app bundle (`assets/shimeji/<shell>/`), `<Application Support>/GhostNShell/studio_shells/<shell>/`,
 *   or runtime Base64 PNG registrations (`compiled_sprites`), with stylized fallback only when
 *   no sprite frame exists.
 * - Dynamic Multi-Companion Hit-Testing (`hitTestCompanion(at:)`): tests pointer coordinates
 *   against every active 64-byte `CompanionStateSnapshot` in reverse z-order without hardcoded
 *   coordinates or single-companion ID assumptions.
 * - macOS (`GhostMacOverlayWindowController`): frameless transparent `NSPanel` (`.borderless`,
 *   `isOpaque = false`, `.screenSaver` level) hosting `NSHostingView<GhostAppleOverlayStageView>`
 *   with live 60 Hz mouse pass-through toggling (`ignoresMouseEvents`) over non-companion regions.
 * - iOS & macOS (`GhostAppleOverlayStageView` / `GhostIOSOverlayHostView`): zero-copy SwiftUI
 *   `TimelineView` + `Canvas` stage with `< 5.0pt` tap tray toggle vs `>= 5.0pt` drag/fling parity.
 */
public final class GhostAppleSpriteAtlas {
    public static let shared = GhostAppleSpriteAtlas()

    private let lock = NSLock()
    private var imageCache: [String: Image] = [:]
    private var companionShellBindings: [UInt32: String] = [:]

    public init() {}

    public func bindCompanionShell(companionId: UInt32, shellId: String) {
        lock.lock()
        companionShellBindings[companionId] = shellId.trimmingCharacters(in: .whitespacesAndNewlines)
        lock.unlock()
    }

    public func shellId(for companionId: UInt32) -> String {
        lock.lock()
        let bound = companionShellBindings[companionId]
        lock.unlock()
        if let bound, !bound.isEmpty {
            return bound
        }
        return companionId == 1 ? "antigravity" : "aria"
    }

    public func registerBase64Sprite(shellId: String, frameKey: String = "idle", base64Png: String) -> Bool {
        let cleanB64: String
        if let range = base64Png.range(of: "base64,") {
            cleanB64 = String(base64Png[range.upperBound...])
        } else {
            cleanB64 = base64Png
        }
        guard let data = Data(base64Encoded: cleanB64, options: .ignoreUnknownCharacters),
              let img = Self.decodeSwiftUIImage(from: data) else {
            return false
        }
        lock.lock()
        imageCache["\(shellId):\(frameKey)"] = img
        imageCache["\(shellId):idle"] = imageCache["\(shellId):idle"] ?? img
        lock.unlock()
        return true
    }

    public func resolveSpriteImage(companionId: UInt32, frameIndex: UInt16, locomotionState: UInt8) -> Image? {
        let sid = shellId(for: companionId)
        let frameSlot = Int(frameIndex % 12)
        let actionKey: String
        switch locomotionState {
        case 1: actionKey = "walk"
        case 2: actionKey = "run"
        case 5: actionKey = "fall"
        case 6: actionKey = "climb"
        case 10: actionKey = "sit"
        case 11: actionKey = "sleep"
        default: actionKey = "idle"
        }

        let probeKeys = [
            "\(sid):frame_\(String(format: "%03d", frameSlot))",
            "\(sid):\(actionKey)",
            "\(sid):shime\((frameSlot % 3) + 1)",
            "\(sid):idle",
            "\(sid):preview",
        ]

        lock.lock()
        for k in probeKeys {
            if let hit = imageCache[k] {
                lock.unlock()
                return hit
            }
        }
        lock.unlock()

        if let diskOrBundle = loadFromDiskOrBundle(shellId: sid, frameSlot: frameSlot, actionKey: actionKey) {
            lock.lock()
            imageCache["\(sid):frame_\(String(format: "%03d", frameSlot))"] = diskOrBundle
            lock.unlock()
            return diskOrBundle
        }
        return nil
    }

    private func loadFromDiskOrBundle(shellId: String, frameSlot: Int, actionKey: String) -> Image? {
        let fm = FileManager.default
        let fileCandidates = [
            String(format: "frame_%03d.png", frameSlot),
            "\(actionKey).png",
            "shime\((frameSlot % 3) + 1).png",
            "idle.png",
            "preview.png",
        ]

        if let appSupport = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask).first {
            let studioDir = appSupport
                .appendingPathComponent("GhostNShell", isDirectory: true)
                .appendingPathComponent("studio_shells", isDirectory: true)
                .appendingPathComponent(shellId, isDirectory: true)
            for name in fileCandidates {
                let fileURL = studioDir.appendingPathComponent(name)
                if fm.fileExists(atPath: fileURL.path),
                   let data = try? Data(contentsOf: fileURL),
                   let decoded = Self.decodeSwiftUIImage(from: data) {
                    return decoded
                }
            }
        }

        let subdirs = [
            "assets/shimeji/\(shellId)",
            "characters/\(shellId)",
            "studio_shells/\(shellId)",
        ]
        for subdir in subdirs {
            for name in fileCandidates {
                let stem = (name as NSString).deletingPathExtension
                let ext = (name as NSString).pathExtension
                if let url = Bundle.main.url(forResource: stem, withExtension: ext, subdirectory: subdir),
                   let data = try? Data(contentsOf: url),
                   let decoded = Self.decodeSwiftUIImage(from: data) {
                    return decoded
                }
            }
        }
        return nil
    }

    private static func decodeSwiftUIImage(from data: Data) -> Image? {
        #if os(macOS)
        guard let nsImg = NSImage(data: data) else { return nil }
        return Image(nsImage: nsImg)
        #elseif os(iOS)
        guard let uiImg = UIImage(data: data) else { return nil }
        return Image(uiImage: uiImg)
        #else
        return nil
        #endif
    }
}

public final class GhostNShellAppleBridge {
    fileprivate var rawHandle: OpaquePointer?

    public init(width: UInt32 = 1920, height: UInt32 = 1080) {
        self.rawHandle = ghostnshell_engine_create(width, height)
    }

    deinit {
        if let handle = rawHandle {
            ghostnshell_engine_destroy(handle)
            rawHandle = nil
        }
    }

    public func spawnCompanion(id: UInt32, x: Float, y: Float, shellId: String? = nil) {
        guard let handle = rawHandle else { return }
        if let shellId, !shellId.isEmpty {
            GhostAppleSpriteAtlas.shared.bindCompanionShell(companionId: id, shellId: shellId)
        }
        ghostnshell_engine_spawn_companion(handle, id, x, y)
    }

    public func tick(dtSeconds: Float) {
        guard let handle = rawHandle else { return }
        ghostnshell_engine_tick(handle, dtSeconds)
    }

    public func setPerformanceMode(mode: UInt8, customFps: UInt32 = 60) {
        guard let handle = rawHandle else { return }
        ghost_set_performance_mode(handle, mode, customFps)
    }

    public func handleDrag(id: UInt32, x: Float, y: Float) {
        guard let handle = rawHandle else { return }
        ghostnshell_engine_handle_drag(handle, id, x, y)
    }

    public func releaseDrag(id: UInt32, vx: Float, vy: Float) {
        guard let handle = rawHandle else { return }
        ghostnshell_engine_release_drag(handle, id, vx, vy)
    }

    public func uiPointerDown(id: UInt32, x: Float, y: Float) {
        guard let handle = rawHandle else { return }
        ghostnshell_ui_pointer_down(handle, id, x, y)
    }

    public func uiPointerMove(id: UInt32, x: Float, y: Float) {
        guard let handle = rawHandle else { return }
        ghostnshell_ui_pointer_move(handle, id, x, y)
    }

    public func uiPointerUp(id: UInt32, currentTime: Double) -> Int32 {
        guard let handle = rawHandle else { return 2 }
        return ghostnshell_ui_pointer_up(handle, id, currentTime)
    }

    public func userGrabStart(id: UInt32, currentTime: Double) {
        guard let handle = rawHandle else { return }
        ghostnshell_control_user_grab_start(handle, id, currentTime)
    }

    public func userGrabEnd(id: UInt32) {
        guard let handle = rawHandle else { return }
        ghostnshell_control_user_grab_end(handle, id)
    }

    public func catalogShellCount() -> UInt32 {
        guard let handle = rawHandle else { return 0 }
        return ghostnshell_catalog_get_shell_count(handle)
    }

    public func applySquash(id: UInt32, impulse: Float) {
        guard let handle = rawHandle else { return }
        ghostnshell_engine_apply_squash(handle, id, impulse)
    }

    public func setAura(id: UInt32, aura: UInt8) {
        guard let handle = rawHandle else { return }
        ghostnshell_engine_set_aura(handle, id, aura)
    }

    public func spawnItem(id: UInt32, itemType: UInt8, x: Float, y: Float) {
        guard let handle = rawHandle else { return }
        ghostnshell_engine_spawn_item(handle, id, itemType, x, y)
    }

    public func readZeroCopySnapshots() -> UnsafeBufferPointer<CompanionStateSnapshot> {
        guard let handle = rawHandle else {
            return UnsafeBufferPointer(start: nil, count: 0)
        }
        var count: Int = 0
        guard let typedPtr = ghost_engine_get_snapshot_buffer(handle, &count), count > 0 else {
            return UnsafeBufferPointer(start: nil, count: 0)
        }
        return UnsafeBufferPointer(start: typedPtr, count: count)
    }

    public func snapshot(for companionId: UInt32) -> CompanionStateSnapshot? {
        let snapshots = readZeroCopySnapshots()
        for snap in snapshots where snap.companion_id == companionId {
            return snap
        }
        return nil
    }

    public static func companionHitRect(for snap: CompanionStateSnapshot, hitPadding: CGFloat = 10.0) -> CGRect {
        let sx = CGFloat(max(0.25, snap.scale_x))
        let sy = CGFloat(max(0.25, snap.scale_y))
        let bw = 64.0 * sx + hitPadding * 2.0
        let bh = 84.0 * sy + hitPadding * 2.0
        let cx = CGFloat(snap.x)
        let cy = CGFloat(snap.y) - (42.0 * sy)
        return CGRect(x: cx - bw * 0.5, y: cy - bh * 0.5, width: bw, height: bh)
    }

    /**
     * Dynamically hit-tests `point` (in top-left stage coordinates) against ALL active
     * companions in reverse z-order, returning the topmost hit `CompanionStateSnapshot`.
     */
    public func hitTestCompanion(at point: CGPoint, hitPadding: CGFloat = 10.0) -> CompanionStateSnapshot? {
        let snapshots = readZeroCopySnapshots()
        guard !snapshots.isEmpty else { return nil }
        for idx in stride(from: snapshots.count - 1, through: 0, by: -1) {
            let snap = snapshots[idx]
            if snap.companion_id == 0 { continue }
            if Self.companionHitRect(for: snap, hitPadding: hitPadding).contains(point) {
                return snap
            }
        }
        return nil
    }
}

public final class GhostAppleInteractionState {
    public var hasActiveInteraction: Bool = false
    public init() {}
}

// Reuse the stage clock and the 24-unit icon grid. The outer button keeps
// a stable target while only its vector artwork moves.
private struct GhostTrayButtonStyle: ButtonStyle {
    enum Glyph: Int { case tickle, aura, treat, close }
    let glyph: Glyph
    let now: Date
    let background: Color

    func makeBody(configuration: Configuration) -> some View {
        VStack(spacing: 2) {
            TrayGlyph(glyph: glyph, now: now, pressed: configuration.isPressed)
                .frame(width: 17, height: 17)
                .accessibilityHidden(true)
            configuration.label.lineLimit(1).minimumScaleFactor(0.75)
        }
        .frame(width: 48, height: 44)
        .background(background, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
        .contentShape(Rectangle())
        .opacity(configuration.isPressed ? 0.76 : 1)
    }

    private struct TrayGlyph: View {
        let glyph: Glyph
        let now: Date
        let pressed: Bool
        @Environment(\.accessibilityReduceMotion) private var reduced
        @State private var start: Date?

        var body: some View {
            let elapsed = now.timeIntervalSince(start ?? .distantPast)
            let t = reduced ? 0.0 : max(0, min(1, elapsed / 0.65))
            let lift = CGFloat(sin(t * .pi))
            let swing = CGFloat(sin(t * 2 * .pi))
            Canvas { context, size in
                context.scaleBy(x: size.width / 24, y: size.height / 24)
                let ink = GraphicsContext.Shading.color(.white)
                let pen = StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round)
                switch glyph {
                case .tickle:
                    context.translateBy(x: 12, y: 12 - 2 * lift)
                    context.rotate(by: .degrees(14 * Double(swing)))
                    var smile = Path()
                    smile.addEllipse(in: CGRect(x: -9, y: -9, width: 18, height: 18))
                    for x: CGFloat in [-3.5, 3.5] {
                        smile.move(to: CGPoint(x: x - 1, y: -1))
                        smile.addQuadCurve(to: CGPoint(x: x + 1, y: -1), control: CGPoint(x: x, y: -3 - lift))
                    }
                    smile.move(to: CGPoint(x: -4, y: 2))
                    smile.addQuadCurve(to: CGPoint(x: 4, y: 2), control: CGPoint(x: 0, y: 6 + 3 * lift))
                    context.stroke(smile, with: ink, style: pen)
                case .aura:
                    for (x, y, r) in [(10.0, 13.0, 8.5), (19, 5, 3.2), (19, 19, 2.4)] {
                        var star = Path()
                        star.move(to: CGPoint(x: 0, y: -r))
                        for tip in [CGPoint(x: r, y: 0), CGPoint(x: 0, y: r), CGPoint(x: -r, y: 0), CGPoint(x: 0, y: -r)] {
                            star.addQuadCurve(to: tip, control: .zero)
                        }
                        var layer = context
                        layer.translateBy(x: x, y: y)
                        layer.rotate(by: .degrees(22 * Double(swing)))
                        let scale = 1 + (r > 5 ? -0.26 : 0.45) * lift
                        layer.scaleBy(x: scale, y: scale)
                        layer.fill(star, with: ink)
                    }
                case .treat:
                    context.fill(Path(ellipseIn: CGRect(x: 10, y: 3 - 2.7 * lift, width: 4, height: 4)), with: ink)
                    context.translateBy(x: 12, y: 20)
                    context.scaleBy(x: 1 + 0.08 * swing, y: 1 - 0.15 * swing)
                    var cake = Path(roundedRect: CGRect(x: -7, y: -11, width: 14, height: 11), cornerRadius: 2)
                    cake.move(to: CGPoint(x: -7, y: -5))
                    cake.addLine(to: CGPoint(x: 7, y: -5))
                    context.stroke(cake, with: ink, style: pen)
                case .close:
                    context.translateBy(x: 12, y: 12)
                    context.rotate(by: .degrees(90 * t - 14 * Double(swing)))
                    var cross = Path()
                    cross.move(to: CGPoint(x: -6, y: -6))
                    cross.addLine(to: CGPoint(x: 6, y: 6))
                    cross.move(to: CGPoint(x: 6, y: -6))
                    cross.addLine(to: CGPoint(x: -6, y: 6))
                    context.stroke(cross, with: ink, style: pen)
                }
            }
            .onAppear { start = now.addingTimeInterval(Double(glyph.rawValue) * 0.045) }
            .task(id: pressed) { if pressed { start = now } }
            .onHover { if $0 { start = now } }
        }
    }
}

public struct GhostAppleOverlayStageView: View {
    private let bridge: GhostNShellAppleBridge
    private let spriteAtlas: GhostAppleSpriteAtlas
    private let onActiveInteractionChanged: ((Bool) -> Void)?

    @State private var openTrayCompanionId: UInt32? = nil
    @State private var activeDragId: UInt32? = nil
    @State private var dragOriginCompanionPos: CGPoint? = nil
    @State private var dragStarted: Bool = false
    @State private var nextTreatItemId: UInt32 = 1000

    public init(
        bridge: GhostNShellAppleBridge,
        spriteAtlas: GhostAppleSpriteAtlas = .shared,
        onActiveInteractionChanged: ((Bool) -> Void)? = nil
    ) {
        self.bridge = bridge
        self.spriteAtlas = spriteAtlas
        self.onActiveInteractionChanged = onActiveInteractionChanged
    }

    public var body: some View {
        TimelineView(.animation) { timeline in
            ZStack(alignment: .topLeading) {
                Canvas { context, _ in
                    bridge.tick(dtSeconds: 1.0 / 60.0)
                    let snapshots = bridge.readZeroCopySnapshots()
                    for snap in snapshots {
                        if snap.companion_id == 0 { continue }
                        let sx = CGFloat(max(0.05, snap.scale_x))
                        let sy = CGFloat(max(0.05, snap.scale_y))
                        let cx = CGFloat(snap.x)
                        let cy = CGFloat(snap.y) - (44.0 * sy)

                        // 1. Living Light Ambient Aura
                        let auraR = CGFloat(max(24.0, 60.0 * snap.aura_intensity)) * sx
                        let auraRect = CGRect(x: cx - auraR, y: cy - auraR, width: auraR * 2, height: auraR * 2)
                        context.fill(
                            Path(ellipseIn: auraRect),
                            with: .color(Color.indigo.opacity(Double(min(0.65, snap.aura_intensity))))
                        )

                        // 2. Grounded Contact Shadow
                        let sw = 64.0 * sx
                        let sh = 12.0 * max(0.35, sy)
                        let shadowRect = CGRect(
                            x: cx - (sw * 0.5),
                            y: CGFloat(snap.contact_shadow_y) - (sh * 0.5),
                            width: sw,
                            height: sh
                        )
                        context.fill(
                            Path(ellipseIn: shadowRect),
                            with: .color(Color.black.opacity(Double(snap.contact_shadow_opacity)))
                        )

                        // 3. Real Sprite Frame Resolution (with facing_left mirror & rotation) + Stylized Fallback
                        let bw = 64.0 * sx
                        let bh = 80.0 * sy
                        let bodyRect = CGRect(x: cx - (bw * 0.5), y: cy - (bh * 0.5), width: bw, height: bh)
                        if let spriteImg = spriteAtlas.resolveSpriteImage(
                            companionId: snap.companion_id,
                            frameIndex: snap.current_frame,
                            locomotionState: snap.locomotion_state
                        ) {
                            var resolved = context.resolve(spriteImg)
                            resolved.shading = nil
                            context.drawLayer { layerCtx in
                                layerCtx.translateBy(x: cx, y: cy)
                                if snap.rotation != 0 {
                                    layerCtx.rotate(by: .radians(Double(snap.rotation)))
                                }
                                if snap.facing_left != 0 {
                                    layerCtx.scaleBy(x: -1.0, y: 1.0)
                                }
                                let localRect = CGRect(x: -bw * 0.5, y: -bh * 0.5, width: bw, height: bh)
                                layerCtx.draw(resolved, in: localRect)
                            }
                        } else {
                            context.fill(
                                Path(roundedRect: bodyRect, cornerRadius: 20.0 * sx),
                                with: .color(Color(red: 0.51, green: 0.55, blue: 0.97))
                            )
                        }
                    }
                }
                .gesture(
                    DragGesture(minimumDistance: 0)
                        .onChanged { value in
                            if activeDragId == nil {
                                guard let hit = bridge.hitTestCompanion(at: value.startLocation) else {
                                    openTrayCompanionId = nil
                                    onActiveInteractionChanged?(false)
                                    return
                                }
                                activeDragId = hit.companion_id
                                dragOriginCompanionPos = CGPoint(x: CGFloat(hit.x), y: CGFloat(hit.y))
                                onActiveInteractionChanged?(true)
                                bridge.uiPointerDown(
                                    id: hit.companion_id,
                                    x: Float(value.startLocation.x),
                                    y: Float(value.startLocation.y)
                                )
                            }
                            guard let cid = activeDragId else { return }
                            bridge.uiPointerMove(
                                id: cid,
                                x: Float(value.location.x),
                                y: Float(value.location.y)
                            )
                            let dist = hypot(value.translation.width, value.translation.height)
                            if dist >= 5.0 || dragStarted {
                                if !dragStarted {
                                    dragStarted = true
                                    bridge.userGrabStart(id: cid, currentTime: Date().timeIntervalSince1970)
                                }
                                openTrayCompanionId = nil
                                let origin = dragOriginCompanionPos ?? value.startLocation
                                let targetX = Float(origin.x + value.translation.width)
                                let targetY = Float(origin.y + value.translation.height)
                                bridge.handleDrag(id: cid, x: targetX, y: targetY)
                            }
                        }
                        .onEnded { value in
                            guard let cid = activeDragId else { return }
                            let now = Date().timeIntervalSince1970
                            let uiEvent = bridge.uiPointerUp(id: cid, currentTime: now)
                            let wasDragging = dragStarted
                            activeDragId = nil
                            dragOriginCompanionPos = nil
                            dragStarted = false
                            if wasDragging || uiEvent == 0 {
                                bridge.userGrabEnd(id: cid)
                                bridge.releaseDrag(
                                    id: cid,
                                    vx: Float(value.velocity.width),
                                    vy: Float(value.velocity.height)
                                )
                                onActiveInteractionChanged?(openTrayCompanionId != nil)
                            } else if uiEvent == 1 {
                                openTrayCompanionId = cid
                                onActiveInteractionChanged?(true)
                            } else {
                                openTrayCompanionId = nil
                                onActiveInteractionChanged?(false)
                            }
                        }
                )

                // Borderless Liquid-Glass Quick-Action Satellite Tray when a companion is tapped
                if let trayCid = openTrayCompanionId, let traySnap = bridge.snapshot(for: trayCid) {
                    GeometryReader { viewport in
                        let sy = CGFloat(max(0.25, traySnap.scale_y))
                        // Four 48pt targets, three 8pt gaps and 12pt side insets.
                        let halfWidth = min(120.0, viewport.size.width / 2)
                        let halfHeight = min(30.0, viewport.size.height / 2)
                        let trayX = min(max(halfWidth, CGFloat(traySnap.x)), viewport.size.width - halfWidth)
                        let headY = CGFloat(traySnap.y) - (98.0 * sy)
                        let trayY = min(max(halfHeight, headY), viewport.size.height - halfHeight)
                        HStack(spacing: 8) {
                            Button("Tickle") {
                                bridge.applySquash(id: trayCid, impulse: -3.2)
                            }
                            .buttonStyle(GhostTrayButtonStyle(glyph: .tickle, now: timeline.date, background: Color.white.opacity(0.14)))

                            Button("Aura") {
                                bridge.setAura(id: trayCid, aura: 3)
                            }
                            .buttonStyle(GhostTrayButtonStyle(glyph: .aura, now: timeline.date, background: Color.indigo.opacity(0.28)))

                            Button("Treat") {
                                let itemId = nextTreatItemId
                                nextTreatItemId &+= 1
                                bridge.spawnItem(
                                    id: itemId,
                                    itemType: 1,
                                    x: traySnap.x + 28.0,
                                    y: max(80.0, traySnap.y - 110.0)
                                )
                            }
                            .buttonStyle(GhostTrayButtonStyle(glyph: .treat, now: timeline.date, background: Color.cyan.opacity(0.24)))

                            Button("Close") {
                                openTrayCompanionId = nil
                                onActiveInteractionChanged?(false)
                            }
                            .buttonStyle(GhostTrayButtonStyle(glyph: .close, now: timeline.date, background: Color.white.opacity(0.10)))
                        }
                        .font(.system(size: 12, weight: .semibold, design: .rounded))
                        .foregroundStyle(Color.white)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                        .shadow(color: Color.black.opacity(0.32), radius: 18, x: 0, y: 8)
                        .position(x: trayX, y: trayY)
                    }
                }
            }
        }
    }
}

public typealias GhostIOSOverlayHostView = GhostAppleOverlayStageView

#if os(macOS)
public final class GhostMacOverlayWindowController {
    public let bridge: GhostNShellAppleBridge
    public let panel: NSPanel
    public let interactionState: GhostAppleInteractionState
    private var hitTestTimer: Timer?

    public var hasActiveInteraction: Bool {
        get { interactionState.hasActiveInteraction }
        set { interactionState.hasActiveInteraction = newValue }
    }

    public init(
        bridge: GhostNShellAppleBridge? = nil,
        spriteAtlas: GhostAppleSpriteAtlas = .shared,
        screen: NSScreen = NSScreen.main ?? NSScreen.screens[0]
    ) {
        let visible = screen.visibleFrame
        let resolvedBridge = bridge ?? GhostNShellAppleBridge(
            width: UInt32(max(320.0, visible.width)),
            height: UInt32(max(240.0, visible.height))
        )
        let stateBox = GhostAppleInteractionState()
        self.bridge = resolvedBridge
        self.interactionState = stateBox
        let overlayPanel = Self.makeFramelessOverlayWindow(
            bridge: resolvedBridge,
            spriteAtlas: spriteAtlas,
            screen: screen,
            interactionState: stateBox
        )
        self.panel = overlayPanel
        startDynamicMouseHitTestLoop()
    }

    deinit {
        hitTestTimer?.invalidate()
        hitTestTimer = nil
    }

    public static func makeFramelessOverlayWindow(
        bridge: GhostNShellAppleBridge? = nil,
        spriteAtlas: GhostAppleSpriteAtlas = .shared,
        screen: NSScreen = NSScreen.main ?? NSScreen.screens[0],
        interactionState: GhostAppleInteractionState? = nil
    ) -> NSPanel {
        let visible = screen.visibleFrame
        let panel = NSPanel(
            contentRect: visible,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.level = .screenSaver
        panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .stationary]
        panel.ignoresMouseEvents = true

        let activeBridge = bridge ?? GhostNShellAppleBridge(
            width: UInt32(max(320.0, visible.width)),
            height: UInt32(max(240.0, visible.height))
        )
        let stageView = GhostAppleOverlayStageView(
            bridge: activeBridge,
            spriteAtlas: spriteAtlas,
            onActiveInteractionChanged: { [weak panel] active in
                interactionState?.hasActiveInteraction = active
                if active {
                    panel?.ignoresMouseEvents = false
                }
            }
        )
        let hostingView = NSHostingView(rootView: stageView)
        hostingView.frame = NSRect(origin: .zero, size: visible.size)
        hostingView.autoresizingMask = [.width, .height]
        hostingView.wantsLayer = true
        hostingView.layer?.backgroundColor = NSColor.clear.cgColor
        panel.contentView = hostingView
        return panel
    }

    public func updatePassThroughHitTest(screenMouseLocation: NSPoint = NSEvent.mouseLocation) {
        let frame = panel.frame
        guard frame.width > 0, frame.height > 0 else {
            panel.ignoresMouseEvents = true
            return
        }
        // Convert AppKit bottom-left screen coordinates to top-left stage coordinates
        let stageX = screenMouseLocation.x - frame.minX
        let stageY = frame.maxY - screenMouseLocation.y
        let stagePoint = CGPoint(x: stageX, y: stageY)
        let overAnyCompanion = bridge.hitTestCompanion(at: stagePoint, hitPadding: 12.0) != nil
        panel.ignoresMouseEvents = !(overAnyCompanion || hasActiveInteraction)
    }

    private func startDynamicMouseHitTestLoop() {
        hitTestTimer?.invalidate()
        hitTestTimer = Timer.scheduledTimer(withTimeInterval: 1.0 / 60.0, repeats: true) { [weak self] _ in
            self?.updatePassThroughHitTest()
        }
    }
}
#endif
