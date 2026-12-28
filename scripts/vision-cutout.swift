import Foundation
import Vision
import CoreImage
import AppKit

guard CommandLine.arguments.count >= 3 else {
    fputs("Usage: swift vision-cutout.swift <input> <output.png>\n", stderr)
    exit(1)
}

let inputURL = URL(fileURLWithPath: CommandLine.arguments[1])
let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])

guard let ciImage = CIImage(contentsOf: inputURL) else {
    fputs("Failed to load image\n", stderr)
    exit(1)
}

let request = VNGenerateForegroundInstanceMaskRequest()
let handler = VNImageRequestHandler(ciImage: ciImage, options: [:])
try handler.perform([request])

guard let result = request.results?.first else {
    fputs("No foreground instance detected\n", stderr)
    exit(1)
}

let maskBuffer = try result.generateScaledMaskForImage(forInstances: result.allInstances, from: handler)
let maskImage = CIImage(cvPixelBuffer: maskBuffer)

// 将软遮罩合成为透明背景 RGBA PNG
let blend = CIFilter(name: "CIBlendWithMask")!
blend.setValue(ciImage, forKey: kCIInputImageKey)
blend.setValue(CIImage(color: .clear).cropped(to: ciImage.extent), forKey: kCIInputBackgroundImageKey)
blend.setValue(maskImage, forKey: kCIInputMaskImageKey)

guard let outputCI = blend.outputImage else {
    fputs("Blend failed\n", stderr)
    exit(1)
}

let context = CIContext()
guard let cgImage = context.createCGImage(outputCI, from: ciImage.extent) else {
    fputs("CGImage render failed\n", stderr)
    exit(1)
}

let rep = NSBitmapImageRep(cgImage: cgImage)
guard let pngData = rep.representation(using: .png, properties: [:]) else {
    fputs("PNG encode failed\n", stderr)
    exit(1)
}
try pngData.write(to: outputURL)
print("OK:", outputURL.path)
