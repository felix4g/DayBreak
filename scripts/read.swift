import Vision
import AppKit
let i=NSImage(contentsOfFile:CommandLine.arguments[1])!.cgImage(forProposedRect:nil,context:nil,hints:nil)!
let r=VNRecognizeTextRequest(); try! VNImageRequestHandler(cgImage:i).perform([r])
for o in r.results ?? [] { let b=o.boundingBox; print("LOOK",Int(b.minX*100),Int(100-b.maxY*100),o.topCandidates(1)[0].string) }
