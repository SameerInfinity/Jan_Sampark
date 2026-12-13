# Generates the Android and iOS project folders for the Jan Sampark app and
# applies the settings the app needs. Safe to run more than once.
#
#   cd mobile
#   powershell -ExecutionPolicy Bypass -File tool/setup.ps1
#
# Requires Flutter 3.47 or newer on PATH.

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

if (-not (Get-Command flutter -ErrorAction SilentlyContinue)) {
  throw 'Flutter is not on PATH. Install Flutter 3.47 or newer, then run this script again.'
}

Write-Host '==> flutter create (adds android/ and ios/, keeps existing files)'
flutter create . --org in.nkskilledge --project-name jan_sampark '--platforms=android,ios'
if ($LASTEXITCODE -ne 0) { throw 'flutter create failed' }

function Read-Text([string]$path) { [System.IO.File]::ReadAllText($path) }
function Edit-First([string]$text, [string]$pattern, [string]$replacement) {
  # Replaces the first match only. The replacement is literal text.
  ([regex]$pattern).Replace($text, $replacement.Replace('$', '$$'), 1)
}
function Edit-All([string]$text, [string]$pattern, [string]$replacement) {
  ([regex]$pattern).Replace($text, $replacement.Replace('$', '$$'))
}
function Save-Text([string]$path, [string]$text) {
  [System.IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false)))
}

# ---------------------------------------------------------------- Android
$manifestPath = Join-Path $root 'android/app/src/main/AndroidManifest.xml'
if (-not (Test-Path $manifestPath)) { throw "Missing $manifestPath" }
$manifest = Read-Text $manifestPath

if ($manifest -notmatch 'android.permission.INTERNET') {
  $perms = @'
    <uses-permission android:name="android.permission.INTERNET"/>
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>

'@
  $manifest = Edit-First $manifest '\s*<application' ("`n" + $perms + '    <application')
}

# App name shown under the launcher icon.
$manifest = Edit-First $manifest 'android:label="[^"]*"' 'android:label="Jan Sampark"'

# The development API runs on plain http (10.0.2.2 or a LAN address).
if ($manifest -notmatch 'usesCleartextTraffic') {
  $manifest = Edit-First $manifest '<application' '<application android:usesCleartextTraffic="true"'
}

# Let url_launcher find a browser, the dialler and a mail app on Android 11+.
if ($manifest -notmatch 'android:scheme="tel"') {
  $intents = @'
        <intent>
            <action android:name="android.intent.action.VIEW"/>
            <data android:scheme="https"/>
        </intent>
        <intent>
            <action android:name="android.intent.action.DIAL"/>
            <data android:scheme="tel"/>
        </intent>
        <intent>
            <action android:name="android.intent.action.SENDTO"/>
            <data android:scheme="mailto"/>
        </intent>
'@
  if ($manifest -match '<queries>') {
    $manifest = Edit-First $manifest '<queries>' ("<queries>`n" + $intents)
  } else {
    $manifest = $manifest.Replace('</manifest>', "    <queries>`n$intents    </queries>`n</manifest>")
  }
}
Save-Text $manifestPath $manifest
Write-Host '==> AndroidManifest.xml patched'

# minSdk 23 (flutter_secure_storage and Firebase Messaging need it).
$kts = Join-Path $root 'android/app/build.gradle.kts'
$groovy = Join-Path $root 'android/app/build.gradle'
if (Test-Path $kts) {
  $g = Read-Text $kts
  $g = Edit-All $g 'minSdk\s*=\s*flutter\.minSdkVersion' 'minSdk = 23'
  Save-Text $kts $g
  Write-Host '==> build.gradle.kts: minSdk = 23'
} elseif (Test-Path $groovy) {
  $g = Read-Text $groovy
  $g = Edit-All $g 'minSdkVersion\s+flutter\.minSdkVersion' 'minSdkVersion 23'
  $g = Edit-All $g 'minSdk\s*=\s*flutter\.minSdkVersion' 'minSdk = 23'
  Save-Text $groovy $g
  Write-Host '==> build.gradle: minSdk 23'
} else {
  Write-Warning 'No android/app/build.gradle(.kts) found; set minSdk to 23 by hand.'
}

# -------------------------------------------------------------------- iOS
$plistPath = Join-Path $root 'ios/Runner/Info.plist'
if (Test-Path $plistPath) {
  $plist = Read-Text $plistPath
  if ($plist -notmatch 'NSCameraUsageDescription') {
    $keys = @'
	<key>NSCameraUsageDescription</key>
	<string>Take a photo of the problem to attach to your complaint.</string>
	<key>NSPhotoLibraryUsageDescription</key>
	<string>Choose photos of the problem to attach to your complaint.</string>
	<key>NSLocalNetworkUsageDescription</key>
	<string>Connect to the Jan Sampark server on your local network during development.</string>
	<key>NSAppTransportSecurity</key>
	<dict>
		<key>NSAllowsLocalNetworking</key>
		<true/>
	</dict>
'@
    $index = $plist.LastIndexOf('</dict>')
    if ($index -lt 0) { throw 'Info.plist has no closing </dict>' }
    $plist = $plist.Substring(0, $index) + $keys + "`n" + $plist.Substring($index)
    Save-Text $plistPath $plist
    Write-Host '==> Info.plist: camera, photo library and local network keys added'
  }
}

Write-Host '==> flutter pub get'
flutter pub get
if ($LASTEXITCODE -ne 0) { throw 'flutter pub get failed' }

Write-Host ''
Write-Host 'Done. Start the backend, then run:'
Write-Host '  flutter run                                         # Android emulator'
Write-Host '  flutter run --dart-define=API_URL=http://<LAN-IP>:4000   # physical phone'
