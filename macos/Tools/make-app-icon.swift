// Draws the RDesk icon: a white screen on blue, plus a pointer. One drawing, two outputs:
//   macos/Apps/RDesk/Assets.xcassets/AppIcon.appiconset   the Mac app icon (PNG)
//   web/apps/viewer/public/favicon.svg                     the web favicon
// Run from the repo root: swift macos/Tools/make-app-icon.swift
import AppKit
import CoreGraphics

let canvas: CGFloat = 1024

// Shared geometry, in a 1024 canvas with y growing downwards.
let body = CGRect(x: 100, y: 100, width: 824, height: 824)
let bodyRadius: CGFloat = 185
let screen = CGRect(x: 232, y: 270, width: 560, height: 380)
let screenRadius: CGFloat = 48
let lineWidth: CGFloat = 52
let stand = (top: CGPoint(x: 512, y: 676), bottom: CGPoint(x: 512, y: 740))
let base = (left: CGPoint(x: 392, y: 760), right: CGPoint(x: 632, y: 760))
// The pointer, coming from outside the screen: someone controls it from afar.
let pointerPoints = [(0, 0), (0, 300), (72, 232), (124, 344), (176, 320), (124, 208), (220, 208)].map {
  CGPoint(x: 548 + CGFloat($0.0), y: 350 + CGFloat($0.1))
}
let pointerStroke: CGFloat = 22
let colors = (top: "6B93FF", bottom: "3A5FE0", pointerEdge: "1E3A9E")

func color(_ hex: UInt32, _ alpha: CGFloat = 1) -> CGColor {
  CGColor(
    srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
    blue: CGFloat(hex & 0xFF) / 255, alpha: alpha)
}

func drawIcon(in ctx: CGContext) {
  // Flip so that y grows downwards, as in the SVG.
  ctx.translateBy(x: 0, y: canvas)
  ctx.scaleBy(x: 1, y: -1)

  // macOS icon grid: an 824 pt rounded square centred on the 1024 canvas.
  let bodyPath = CGPath(roundedRect: body, cornerWidth: bodyRadius, cornerHeight: bodyRadius, transform: nil)

  ctx.saveGState()
  ctx.setShadow(offset: CGSize(width: 0, height: 10), blur: 24, color: color(0x000000, 0.3))
  ctx.addPath(bodyPath)
  ctx.setFillColor(color(0x4F7CFF))
  ctx.fillPath()
  ctx.restoreGState()

  ctx.saveGState()
  ctx.addPath(bodyPath)
  ctx.clip()
  if let gradient = CGGradient(
    colorsSpace: CGColorSpace(name: CGColorSpace.sRGB),
    colors: [color(hex(colors.top)), color(hex(colors.bottom))] as CFArray,
    locations: [0, 1])
  {
    ctx.drawLinearGradient(gradient, start: CGPoint(x: 512, y: 100), end: CGPoint(x: 512, y: 924), options: [])
  }
  ctx.restoreGState()

  let white = color(0xFFFFFF)

  // The screen: outline, a lighter inside, the stand.
  let screenPath = CGPath(roundedRect: screen, cornerWidth: screenRadius, cornerHeight: screenRadius, transform: nil)
  ctx.addPath(screenPath)
  ctx.setFillColor(color(0xFFFFFF, 0.14))
  ctx.fillPath()
  ctx.addPath(screenPath)
  ctx.setStrokeColor(white)
  ctx.setLineWidth(lineWidth)
  ctx.strokePath()

  ctx.setLineCap(.round)
  ctx.setLineWidth(lineWidth)
  ctx.move(to: stand.top)
  ctx.addLine(to: stand.bottom)
  ctx.move(to: base.left)
  ctx.addLine(to: base.right)
  ctx.strokePath()

  let pointer = CGMutablePath()
  pointer.addLines(between: pointerPoints)
  pointer.closeSubpath()

  ctx.saveGState()
  ctx.setShadow(offset: CGSize(width: 0, height: 8), blur: 18, color: color(0x0A1A5C, 0.45))
  ctx.addPath(pointer)
  ctx.setFillColor(white)
  ctx.fillPath()
  ctx.restoreGState()
  ctx.addPath(pointer)
  ctx.setStrokeColor(color(hex(colors.pointerEdge)))
  ctx.setLineWidth(pointerStroke)
  ctx.setLineJoin(.round)
  ctx.strokePath()
}

func hex(_ text: String) -> UInt32 { UInt32(text, radix: 16) ?? 0 }

func n(_ value: CGFloat) -> String { String(Int(value.rounded())) }

/// The favicon: the same drawing cropped to the rounded square, so that it fills the browser tab.
/// No shadows: they only blur at 16 px.
func faviconSVG() -> String {
  let points = pointerPoints.map { "\(n($0.x)) \(n($0.y))" }.joined(separator: " L")
  return """
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="\(n(body.minX)) \(n(body.minY)) \(n(body.width)) \(n(body.height))">\
    <title>RDesk</title>\
    <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">\
    <stop offset="0" stop-color="#\(colors.top)"/><stop offset="1" stop-color="#\(colors.bottom)"/>\
    </linearGradient></defs>\
    <rect x="\(n(body.minX))" y="\(n(body.minY))" width="\(n(body.width))" height="\(n(body.height))" \
    rx="\(n(bodyRadius))" fill="url(#bg)"/>\
    <rect x="\(n(screen.minX))" y="\(n(screen.minY))" width="\(n(screen.width))" height="\(n(screen.height))" \
    rx="\(n(screenRadius))" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-width="\(n(lineWidth))"/>\
    <path d="M\(n(stand.top.x)) \(n(stand.top.y))V\(n(stand.bottom.y))M\(n(base.left.x)) \(n(base.left.y))\
    H\(n(base.right.x))" stroke="#fff" stroke-width="\(n(lineWidth))" stroke-linecap="round"/>\
    <path d="M\(points)Z" fill="#fff" stroke="#\(colors.pointerEdge)" stroke-width="\(n(pointerStroke))" \
    stroke-linejoin="round"/>\
    </svg>

    """
}

struct IconError: Error {}

func png(size: Int) throws -> Data {
  guard let space = CGColorSpace(name: CGColorSpace.sRGB),
    let ctx = CGContext(
      data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: space,
      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
  else { throw IconError() }
  ctx.interpolationQuality = .high
  ctx.scaleBy(x: CGFloat(size) / canvas, y: CGFloat(size) / canvas)
  drawIcon(in: ctx)
  guard let image = ctx.makeImage(),
    let data = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])
  else { throw IconError() }
  return data
}

let catalog = URL(fileURLWithPath: "macos/Apps/RDesk/Assets.xcassets")
let set = catalog.appendingPathComponent("AppIcon.appiconset")
try FileManager.default.createDirectory(at: set, withIntermediateDirectories: true)

var images: [[String: String]] = []
for points in [16, 32, 128, 256, 512] {
  for scale in [1, 2] {
    let name = "icon_\(points)x\(points)\(scale == 2 ? "@2x" : "").png"
    try png(size: points * scale).write(to: set.appendingPathComponent(name))
    images.append(["idiom": "mac", "size": "\(points)x\(points)", "scale": "\(scale)x", "filename": name])
  }
}
let info = ["author": "xcode", "version": 1] as [String: Any]
let contents: [String: Any] = ["images": images, "info": info]
try JSONSerialization.data(withJSONObject: contents, options: [.prettyPrinted, .sortedKeys])
  .write(to: set.appendingPathComponent("Contents.json"))
try JSONSerialization.data(withJSONObject: ["info": info], options: [.prettyPrinted, .sortedKeys])
  .write(to: catalog.appendingPathComponent("Contents.json"))
print("wrote \(set.path)")

let favicon = URL(fileURLWithPath: "web/apps/viewer/public/favicon.svg")
try Data(faviconSVG().utf8).write(to: favicon)
print("wrote \(favicon.path)")
