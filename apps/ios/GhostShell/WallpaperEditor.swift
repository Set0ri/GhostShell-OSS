import SwiftUI
import PhotosUI
import ImageIO

struct WallpaperEditor: View {
    let source: CGImage
    let widget: CGSize
    let screen: CGSize
    let shell: HomeCompanion
    let measured: Bool
    let commit: (WallpaperPlacement) -> Void
    @State var area: WallpaperPlacement
    let initialGuide: CGImage?
    @State private var reference: CGImage?
    @State private var guideItem: PhotosPickerItem?
    @State private var guideError = false
    @State private var suggested = false
    @State private var origin: CGPoint?
    @Environment(\.dismiss) private var dismiss

    private var pixels: CGSize { CGSize(width: source.width, height: source.height) }
    private var crop: CGRect { area.pixelRect(in: pixels, screen: screen, widget: widget) }

    private func move(x: CGFloat, y: CGFloat) {
        let w = crop.width * 0.5, h = crop.height * 0.5
        area.x = min(pixels.width - w, max(w, x)) / pixels.width
        area.y = min(pixels.height - h, max(h, y)) / pixels.height
    }

    private func nudge(_ direction: String, dx: CGFloat, dy: CGFloat) -> some View {
        Button {
            move(x: crop.midX + dx, y: crop.midY + dy)
        } label: {
            Image(systemName: "chevron." + direction).font(.body.bold()).frame(width: 44, height: 44)
                .background(.secondary.opacity(0.1), in: RoundedRectangle(cornerRadius: 14))
        }.accessibilityLabel("One pixel " + direction)
    }

    private var canvas: some View {
        GeometryReader { proxy in
            let scale = min(proxy.size.width / pixels.width, proxy.size.height / pixels.height)
            let bounds = CGRect(x: crop.minX * scale, y: crop.minY * scale,
                                width: crop.width * scale, height: crop.height * scale)
            let frame = RoundedRectangle(cornerRadius: 24 * scale * pixels.width / screen.width, style: .continuous)
            ZStack(alignment: .topLeading) {
                Image(decorative: reference ?? source, scale: 1).resizable()
                    .overlay(.black.opacity(reference == nil ? 0.34 : 0.1))
                if let patch = source.cropping(to: crop) {
                    Image(decorative: patch, scale: 1).resizable()
                        .overlay {
                            Artwork(shell: Shell.find(shell.id)).scaledToFit()
                                .frame(width: min(bounds.width, bounds.height) * 0.5)
                        }
                        .frame(width: bounds.width, height: bounds.height)
                        .clipShape(frame)
                        .overlay(frame.strokeBorder(.white, lineWidth: 1.5))
                        .shadow(color: .black.opacity(0.2), radius: 3)
                        .position(x: bounds.midX, y: bounds.midY)
                }
            }
            .frame(width: scale * pixels.width, height: scale * pixels.height)
            .clipShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0).onChanged { value in
                if origin == nil {
                    origin = bounds.contains(value.startLocation)
                        ? CGPoint(x: crop.midX, y: crop.midY)
                        : CGPoint(x: value.startLocation.x / scale, y: value.startLocation.y / scale)
                }
                if let origin {
                    move(x: origin.x + value.translation.width / scale, y: origin.y + value.translation.height / scale)
                }
            }.onEnded { _ in origin = nil })
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Wallpaper frame")
            .accessibilityIdentifier("wallpaper.frame")
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }

    private var instruction: String {
        if suggested { return "Check the suggested position. Drag or use the arrows to fine-tune." }
        return reference == nil ? "Drag the frame over the spot where your widget sits." : "Cover the widget in your guide with the frame."
    }

    var body: some View {
        NavigationStack {
            VStack(spacing: 10) {
                Text(instruction)
                    .multilineTextAlignment(.center).font(.subheadline).foregroundStyle(.secondary)
                canvas
                HStack(spacing: 7) {
                    nudge("left", dx: -1, dy: 0)
                    nudge("up", dx: 0, dy: -1)
                    Text("\(Int(crop.minX)), \(Int(crop.minY))")
                        .monospacedDigit().font(.caption).frame(minWidth: 70)
                    nudge("down", dx: 0, dy: 1)
                    nudge("right", dx: 1, dy: 0)
                }
                if !measured {
                    HStack {
                        Text("Frame size").font(.subheadline)
                        Slider(value: $area.zoom, in: 0.8...1.2, step: 0.001)
                        Text(area.zoom, format: .percent.precision(.fractionLength(1))).font(.caption.monospacedDigit())
                    }
                }
                if reference == nil {
                    PhotosPicker(selection: $guideItem, matching: .images, preferredItemEncoding: .current) {
                        Label("Add placement guide", systemImage: "square.on.square")
                    }
                    Text("Optional · Choose a second screenshot with the widget in place. Only the original supplies the wallpaper.")
                        .font(.caption).foregroundStyle(.secondary).multilineTextAlignment(.center)
                } else {
                    Button("Hide placement guide") { reference = nil; guideItem = nil; suggested = false }
                }
            }
            .padding(.horizontal, 18).padding(.bottom, 8)
            .navigationTitle("Match wallpaper").navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Use crop") { commit(area); dismiss() }.accessibilityIdentifier("wallpaper.use")
                }
            }
            .onAppear { reference = initialGuide }
            .task(id: guideItem) {
                guard let guideItem else { return }
                let image = await readWallpaper(guideItem)
                guard !Task.isCancelled else { return }
                guard let image, image.width == source.width, image.height == source.height else {
                    guideError = true
                    self.guideItem = nil
                    return
                }
                let original = source, footprint = crop.size, before = area
                let center = await Task.detached(priority: .userInitiated) {
                    WallpaperMatch.locate(source: original, guide: image, footprint: footprint)
                }.value
                guard !Task.isCancelled else { return }
                reference = image
                if let center, before == area {
                    move(x: center.x * pixels.width, y: center.y * pixels.height)
                    suggested = true
                }
            }
            .alert("Choose a screenshot with the same dimensions", isPresented: $guideError) { Button("OK") {} }
        }
    }
}

func readWallpaper(_ item: PhotosPickerItem) async -> CGImage? {
    guard let data = try? await item.loadTransferable(type: Data.self) else { return nil }
    return decodeWallpaper(data)
}

func decodeWallpaper(_ data: Data) -> CGImage? {
    guard let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
    let options = [kCGImageSourceCreateThumbnailFromImageAlways: true,
                   kCGImageSourceCreateThumbnailWithTransform: true,
                   kCGImageSourceThumbnailMaxPixelSize: 4096] as [CFString: Any]
    return CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary)
}
