// Draws the RDesk app icon and writes macos/Apps/RDesk/Assets.xcassets/AppIcon.appiconset.
// Run from the repo root: swift macos/Tools/make-app-icon.swift
// Same look as the web favicon (web/apps/viewer/public/favicon.svg): a white screen on blue, plus a pointer.
import AppKit
import CoreGraphics

let canvas: CGFloat = 1024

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
  let body = CGRect(x: 100, y: 100, width: 824, height: 824)
  let bodyPath = CGPath(roundedRect: body, cornerWidth: 185, cornerHeight: 185, transform: nil)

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
    colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: [color(0x6B93FF), color(0x3A5FE0)] as CFArray,
    locations: [0, 1])
  {
    ctx.drawLinearGradient(gradient, start: CGPoint(x: 512, y: 100), end: CGPoint(x: 512, y: 924), options: [])
  }
  ctx.restoreGState()

  let white = color(0xFFFFFF)

  // The screen: outline, a lighter inside, the stand.
  let screen = CGRect(x: 232, y: 270, width: 560, height: 380)
  let screenPath = CGPath(roundedRect: screen, cornerWidth: 48, cornerHeight: 48, transform: nil)
  ctx.addPath(screenPath)
  ctx.setFillColor(color(0xFFFFFF, 0.14))
  ctx.fillPath()
  ctx.addPath(screenPath)
  ctx.setStrokeColor(white)
  ctx.setLineWidth(52)
  ctx.strokePath()

  ctx.setLineCap(.round)
  ctx.setLineWidth(52)
  ctx.move(to: CGPoint(x: 512, y: 676))
  ctx.addLine(to: CGPoint(x: 512, y: 740))
  ctx.move(to: CGPoint(x: 392, y: 760))
  ctx.addLine(to: CGPoint(x: 632, y: 760))
  ctx.strokePath()

  // The pointer, coming from outside the screen: someone controls it from afar.
  let tip = CGPoint(x: 548, y: 350)
  let pointer = CGMutablePath()
  pointer.move(to: tip)
  pointer.addLine(to: CGPoint(x: tip.x, y: tip.y + 300))
  pointer.addLine(to: CGPoint(x: tip.x + 72, y: tip.y + 232))
  pointer.addLine(to: CGPoint(x: tip.x + 124, y: tip.y + 344))
  pointer.addLine(to: CGPoint(x: tip.x + 176, y: tip.y + 320))
  pointer.addLine(to: CGPoint(x: tip.x + 124, y: tip.y + 208))
  pointer.addLine(to: CGPoint(x: tip.x + 220, y: tip.y + 208))
  pointer.closeSubpath()

  ctx.saveGState()
  ctx.setShadow(offset: CGSize(width: 0, height: 8), blur: 18, color: color(0x0A1A5C, 0.45))
  ctx.addPath(pointer)
  ctx.setFillColor(white)
  ctx.fillPath()
  ctx.restoreGState()
  ctx.addPath(pointer)
  ctx.setStrokeColor(color(0x1E3A9E))
  ctx.setLineWidth(22)
  ctx.setLineJoin(.round)
  ctx.strokePath()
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
