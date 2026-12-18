import SwiftUI

struct Glyph: View {
    let name: String
    let size: CGFloat

    init(_ name: String, _ size: CGFloat = 22) { self.name = name; self.size = size }

    var body: some View {
        Image(name).renderingMode(.template).resizable().scaledToFit()
            .frame(width: size, height: size).accessibilityHidden(true)
    }
}
