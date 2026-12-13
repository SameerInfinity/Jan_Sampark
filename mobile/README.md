# Jan Sampark mobile app

The citizen and student app for **Jan Sampark — MLA Public Connect & Student Internship Management**.
Flutter, Android first and iOS compatible. Platform developed by **NKSKILLEDGE Private Limited**.

Citizens file and track grievances, read verified scheme information, follow announcements, register for
events and request appointments with the MLA. Students apply for internships, respond to placement offers
and download certificates. Every screen is in English, हिंदी and मराठी.

## Requirements

- Flutter **3.47 or newer** (tested on 3.50.3 stable). Check with `flutter --version`. Material and Cupertino come from the `material_ui` and `cupertino_ui` packages, as Flutter 3.47+ recommends.
- Android Studio with an Android SDK and an emulator, or an Android phone with USB debugging.
- Xcode 15+ for iOS (macOS only).
- The backend running locally. See the [root README](../README.md): `docker compose up -d`, then
  `npm install`, `npx prisma migrate deploy`, `npm run db:seed` and `npm run dev` in `backend/`.

## First-time setup

The `android/` and `ios/` folders are committed, already patched for this app, so after cloning you only need:

```bash
cd mobile
flutter pub get
```

If you delete the platform folders, or want to regenerate them with a newer Flutter template, run the setup script:

```powershell
# Windows
cd mobile
powershell -ExecutionPolicy Bypass -File tool/setup.ps1
```

```bash
# macOS / Linux
cd mobile
bash tool/setup.sh
```

The script is safe to run again. It:

1. runs `flutter create . --org in.nkskilledge --project-name jan_sampark --platforms=android,ios`
   (existing files such as `lib/`, `pubspec.yaml` and this README are kept);
2. patches `android/app/src/main/AndroidManifest.xml`:
   - adds the `INTERNET` and `POST_NOTIFICATIONS` permissions;
   - sets `android:usesCleartextTraffic="true"`, because the development API is plain http;
   - sets the app label to "Jan Sampark";
   - adds `<queries>` entries for https, `tel:` and `mailto:` links;
3. sets `minSdk` to 23 in `android/app/build.gradle.kts`, or in `build.gradle` on older templates;
4. adds the camera, photo library and local network usage descriptions to `ios/Runner/Info.plist`;
5. runs `flutter pub get`.

## Run

Start the backend first (`npm run dev` in `backend/`, port 4000).

```bash
# Android emulator: the default API address 10.0.2.2:4000 reaches the host computer
flutter run

# Physical phone on the same Wi-Fi: use the computer's LAN address
flutter run --dart-define=API_URL=http://192.168.1.20:4000

# iOS simulator: the simulator shares the Mac's network
flutter run --dart-define=API_URL=http://localhost:4000
```

To find the LAN address, run `ipconfig` on Windows or `ipconfig getifaddr en0` on macOS. Windows Firewall
may need to allow Node.js on private networks.

The app adds `/api/v1` to `API_URL` itself (`lib/core/config.dart`).

### Release build

```bash
flutter build apk --release --dart-define=API_URL=https://api.example.org
```

A production API should use https. `usesCleartextTraffic` can then be removed from the Android manifest.

## Demo accounts

These come from the backend seed (`npm run db:seed`):

| Role | Mobile number |
|---|---|
| Citizen (Sunita Waghmare, Pimpalgaon) | 98765 43210 |
| Student (Aditya Joshi) | 91234 56780 |

While the backend runs with `OTP_DEV_MODE=true` (the default outside production), no SMS is sent. The OTP
screen shows the code in a "Demo code" box with a **Use** button. Any other valid number goes through
registration.

## Push notifications (optional)

The app runs without Firebase. If no Firebase configuration is found, `PushService.initializeFirebase()` logs
one line and push stays off. The in-app notification list still works, because the server stores every
notification.

To turn push on:

1. Create a Firebase project and add an Android app with package `in.nkskilledge.jan_sampark`. For iOS, use
   the bundle ID `in.nkskilledge.janSampark`, or whatever Xcode shows under Runner, Signing.
2. The quickest route is the FlutterFire CLI, run from `mobile/`:
   ```bash
   dart pub global activate flutterfire_cli
   flutterfire configure
   ```
   It writes `android/app/google-services.json` and `ios/Runner/GoogleService-Info.plist`, and adds the
   `com.google.gms.google-services` Gradle plugin. The app calls `Firebase.initializeApp()` without
   options, so the generated `lib/firebase_options.dart` is not needed. You can delete it or leave it.
3. To do it by hand instead, download `google-services.json` into `android/app/` and apply the Google
   services plugin:
   - in `android/settings.gradle.kts`, under `plugins`, add
     `id("com.google.gms.google-services") version "4.4.2" apply false`;
   - in `android/app/build.gradle.kts`, under `plugins`, add `id("com.google.gms.google-services")`.

   For iOS, add `GoogleService-Info.plist` to Runner in Xcode.
4. iOS also needs the Push Notifications capability, an APNs key uploaded to Firebase, and
   `platform :ios, '13.0'` in `ios/Podfile`.
5. Give the backend a service account: set `FIREBASE_SERVICE_ACCOUNT_PATH` in `backend/.env`.

After sign-in the app registers its FCM token with `POST /api/v1/me/device-tokens`. It subscribes to the topics the
server broadcasts to: `all`, `citizens` or `students`, and `locality_<id>`. Tapping a notification opens the
matching complaint, application, appointment or event.

## Project layout

```
lib/
  main.dart                  starts Firebase (optional), shared preferences, Riverpod
  app.dart                   MaterialApp.router, theme, locale, push routing
  core/
    config.dart              API_URL (--dart-define), absolute URL helper
    api/                     dio client with token refresh, ApiException, paging, file uploads
    auth/                    tokens (secure storage), user model, auth controller
    l10n/                    S: every string in en / hi / mr, hand-written (no gen-l10n)
    push/                    Firebase Cloud Messaging, topic subscriptions
    router/                  go_router: redirects, bottom-tab shell, all routes
    theme/                   tokens (colour, spacing, radius) and ThemeData
    utils/                   formatting (IST), validators, links, revision counters
    widgets/                 panels, docket stubs, status labels, lists, forms, sheets
  features/
    onboarding/              splash, language choice, three-step introduction
    auth/                    phone, OTP, registration with consent
    home/                    home tab, bottom navigation shell
    complaints/              file, list, detail and timeline, receipt, feedback, track by docket
    schemes/                 list with search and filters, detail with the official link
    announcements/           Updates tab, announcement detail
    events/                  event detail with registration, my registrations
    appointments/            request with slots or a preferred day, list, detail
    internships/             list, detail, apply, applications, placement reply, certificates
    notifications/           list with read state
    profile/                 Me tab, edit details, student details and resume, data export, delete
    public/                  office config, villages and wards, complaint categories
    about/                   office contact, developer credit
test/widget_test.dart        validator and string checks
tool/setup.ps1, setup.sh     platform folder generation and patches
```

### Conventions

- **No code generation.** Models are written by hand with `fromJson`. Strings live in
  `lib/core/l10n/strings_*.dart`, one getter per string with English, Hindi and Marathi side by side.
- **Dates.** The server sends UTC. Times are shown in IST (`toIst` in `core/utils/format.dart`). Calendar
  dates such as a date of birth or a preferred appointment day are shown as they are, with no shift.
- **Errors.** The server sends English messages and stable `code`s. `S.errorText` maps each code to text in
  the user's language.
- **Lists refresh after changes.** Screens bump a revision counter (`core/utils/revision.dart`) after a
  change, and the lists that watch it reload.

## Troubleshooting

- **"No connection to the server"**: check that the backend is running and that `API_URL` is reachable
  from the device. Open `<API_URL>/health` (for example `http://192.168.1.20:4000/health`) in the phone's browser; it should show `"status":"ok"`.
- **Photos or PDFs do not open**: file links are signed and expire after 10 minutes. The app asks for a fresh
  link each time you open a file, so reopen it from the screen.
- **The Android build fails on minSdk**: run the setup script again, or set `minSdk = 23` in
  `android/app/build.gradle.kts`.
- **iOS `pod install` complains about the deployment target**: set `platform :ios, '13.0'` at the top of
  `ios/Podfile`.
- **Fonts look plain on first launch offline**: IBM Plex Sans, IBM Plex Sans Devanagari and IBM Plex Mono load through
  `google_fonts` and are cached after the first launch with internet. Until then the system font is used.
