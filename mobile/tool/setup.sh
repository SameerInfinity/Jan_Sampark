#!/usr/bin/env bash
# Generates the Android and iOS project folders for the Jan Sampark app and
# applies the settings the app needs. Safe to run more than once.
#
#   cd mobile
#   bash tool/setup.sh
#
# Requires Flutter 3.47 or newer on PATH, and perl (present on macOS and
# most Linux distributions).
set -euo pipefail

cd "$(dirname "$0")/.."

if ! command -v flutter >/dev/null 2>&1; then
  echo "Flutter is not on PATH. Install Flutter 3.47 or newer, then run this script again." >&2
  exit 1
fi

echo "==> flutter create (adds android/ and ios/, keeps existing files)"
flutter create . --org in.nkskilledge --project-name jan_sampark --platforms=android,ios

# ---------------------------------------------------------------- Android
MANIFEST="android/app/src/main/AndroidManifest.xml"
[ -f "$MANIFEST" ] || { echo "Missing $MANIFEST" >&2; exit 1; }

if ! grep -q 'android.permission.INTERNET' "$MANIFEST"; then
  perl -0pi -e 's/\s*<application/\n    <uses-permission android:name="android.permission.INTERNET"\/>\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"\/>\n\n    <application/' "$MANIFEST"
fi

# App name shown under the launcher icon.
perl -0pi -e 's/android:label="[^"]*"/android:label="Jan Sampark"/' "$MANIFEST"

# The development API runs on plain http (10.0.2.2 or a LAN address).
if ! grep -q 'usesCleartextTraffic' "$MANIFEST"; then
  perl -0pi -e 's/<application/<application android:usesCleartextTraffic="true"/' "$MANIFEST"
fi

# Let url_launcher find a browser, the dialler and a mail app on Android 11+.
if ! grep -q 'android:scheme="tel"' "$MANIFEST"; then
  INTENTS='        <intent>\n            <action android:name="android.intent.action.VIEW"\/>\n            <data android:scheme="https"\/>\n        <\/intent>\n        <intent>\n            <action android:name="android.intent.action.DIAL"\/>\n            <data android:scheme="tel"\/>\n        <\/intent>\n        <intent>\n            <action android:name="android.intent.action.SENDTO"\/>\n            <data android:scheme="mailto"\/>\n        <\/intent>\n'
  if grep -q '<queries>' "$MANIFEST"; then
    perl -0pi -e "s/<queries>/<queries>\n${INTENTS}/" "$MANIFEST"
  else
    perl -0pi -e "s/<\/manifest>/    <queries>\n${INTENTS}    <\/queries>\n<\/manifest>/" "$MANIFEST"
  fi
fi
echo "==> AndroidManifest.xml patched"

# minSdk 23 (flutter_secure_storage and Firebase Messaging need it).
if [ -f android/app/build.gradle.kts ]; then
  perl -pi -e 's/minSdk\s*=\s*flutter\.minSdkVersion/minSdk = 23/g' android/app/build.gradle.kts
  echo "==> build.gradle.kts: minSdk = 23"
elif [ -f android/app/build.gradle ]; then
  perl -pi -e 's/minSdkVersion\s+flutter\.minSdkVersion/minSdkVersion 23/g; s/minSdk\s*=\s*flutter\.minSdkVersion/minSdk = 23/g' android/app/build.gradle
  echo "==> build.gradle: minSdk 23"
else
  echo "No android/app/build.gradle(.kts) found; set minSdk to 23 by hand." >&2
fi

# -------------------------------------------------------------------- iOS
PLIST="ios/Runner/Info.plist"
if [ -f "$PLIST" ] && ! grep -q 'NSCameraUsageDescription' "$PLIST"; then
  # Insert before the last </dict>, which closes the top-level dictionary.
  perl -0pi -e 's{</dict>(?![\s\S]*</dict>)}{\t<key>NSCameraUsageDescription</key>\n\t<string>Take a photo of the problem to attach to your complaint.</string>\n\t<key>NSPhotoLibraryUsageDescription</key>\n\t<string>Choose photos of the problem to attach to your complaint.</string>\n\t<key>NSLocalNetworkUsageDescription</key>\n\t<string>Connect to the Jan Sampark server on your local network during development.</string>\n\t<key>NSAppTransportSecurity</key>\n\t<dict>\n\t\t<key>NSAllowsLocalNetworking</key>\n\t\t<true/>\n\t</dict>\n</dict>}' "$PLIST"
  echo "==> Info.plist: camera, photo library and local network keys added"
fi

echo "==> flutter pub get"
flutter pub get

echo
echo "Done. Start the backend, then run:"
echo "  flutter run                                              # Android emulator"
echo "  flutter run --dart-define=API_URL=http://<LAN-IP>:4000   # physical phone"
