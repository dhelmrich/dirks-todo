#!/usr/bin/env bash
# Build the web bundle, sync it into the Android project and produce a debug APK.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
# shellcheck source=/dev/null
source scripts/android-env.sh

npm run build
npx cap sync android

(
  cd android
  ./gradlew assembleDebug
)

APK="android/app/build/outputs/apk/debug/app-debug.apk"
echo
echo "APK: $(pwd)/${APK}"
echo "Size: $(du -h "${APK}" | cut -f1)"
echo
echo "Install on a connected device with: adb install -r ${APK}"
