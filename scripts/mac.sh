#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm test
APP=build/Daybreak.app
mkdir -p "$APP/Contents/MacOS"
for cpu in arm64 x86_64; do
  xcrun clang -target "$cpu-apple-macos13.0" -fobjc-arc -fblocks -O2 -Wall -Wno-undeclared-selector macos/Daybreak.m -framework Foundation -framework AppKit -framework WebKit -framework CoreFoundation -lobjc -o "build/Daybreak-$cpu"
done
xcrun lipo -create build/Daybreak-arm64 build/Daybreak-x86_64 -output "$APP/Contents/MacOS/Daybreak"
codesign --force -s - "$APP"
codesign --verify --strict --verbose "$APP"
ditto -c -k --sequesterRsrc --keepParent "$APP" build/Daybreak-2.0-macOS.zip
