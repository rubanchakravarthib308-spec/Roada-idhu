# ROADA IDHU? V4: private iPhone testing (SDK 58)

Status as of 24 December 2026 (IST): iOS foreground source and iOS JavaScript bundle validated; **no signed IPA, Xcode compilation, real iPhone run or iOS background-motion parity claim**. No ROADA IDHU? App Store submission, paid service, account creation, credentials or publication was performed.

## Cheapest currently supported route: Expo Go on iPhone

The India App Store [Expo Go listing](https://apps.apple.com/in/app/expo-go/id982107779) currently shows version 58.0.9 (14 December) and SDK 58 support, free, requiring iOS 16.4+. Our lockfile pins Expo 58.1.5 and React Native 0.88.2. Expo SDK 59 was released 16 December, but [the rollout announcement](https://expo.dev/changelog/sdk-59-beta) says the store version stays on SDK 58 until early January, then moves to SDK 59. Verify the installed Expo Go SDK before starting: **do not upgrade the original Android project or try to install an unsigned IPA.** Physical iOS Expo Go requires a matching SDK; if the store switches, the tested SDK58 branch is no longer compatible until we validate a separate upgrade or native build ([version mismatch guidance](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/)).

1. Use a private local copy of this branch on Windows, macOS or Linux with Node.js 22.13+ (Node 24 was used for validation). Keep the repository private.
2. Install the free [Expo Go](https://apps.apple.com/in/app/expo-go/id982107779) app on the iPhone and confirm its SDK is 58. The host app is Expo Go, **not a standalone ROADA IDHU? installation**.
3. Use an existing Expo account on both the iPhone Expo Go app and the CLI. Current [Expo documentation](https://docs.expo.dev/get-started/start-developing/) requires the same signed-in account on both for physical iOS. We did not create an account; if you do not have one, that prerequisite must be resolved before this route can work. Never pass passwords, tokens or Apple signing credentials to others.
4. On the trusted computer in this project directory:

   ```sh
   npm ci
   npx expo login
   npx expo start --go --lan
   ```

   Sign in only using your own existing account. Do not set `EXPO_OFFLINE=1` or `CI=1` for this interactive dev-server login. Put the phone and computer on the same trusted Wi-Fi network, allow Local Network in iOS if prompted, and open the QR code in Camera/Expo Go. Keep the server running; avoid exposing a tunnel or publicly sharing the development link. If Windows firewall prompts, allow only the trusted private network. A server on a remote cloud computer cannot simply be reached via a phone's local Wi-Fi; use a local checkout. No new public endpoint is required.
5. While parked, choose a vehicle category and powertrain, then the safe mount/position and sensitivity. Test **Try sample ride** first. For real recording, grant Motion & Fitness and When In Use **Precise Location** (Settings > Privacy & Security > Location Services > Expo Go); location services must be enabled. If iOS only permits approximate location or GPS speed is unavailable, real impact detection cannot establish the required GPS evidence. Use a passenger or a securely supported phone; never handle it while driving. Apple's [motorcycle vibration guidance](https://support.apple.com/en-in/102175) is relevant for a bike mount.
6. Keep ROADA IDHU? visible. Use Stop & Save while parked. Switching apps, locking, an incoming call/control centre or other inactive state ends an active foreground ride; it **does not** continue recording. The app writes a local latest-only checkpoint about every five seconds and on pause/resume; if iOS suspends before final save, reopen to recover the last successful checkpoint as **Interrupted**. Some final data may be lost. Completed history is not duplicated or overwritten by a stale checkpoint. A native iOS build is still foreground-only with this code.

Expo Go is a development preview. Reconnect to the same local server if it needs to reload; do not rely on it to start/reload a project without server access. A standalone build is better for independent offline road trials. The iPhone home screen displays Expo Go, not our own launcher icon. All ROADA IDHU? ride records remain local; precise GPS sharing and redacted diagnostics are separate manual user actions. Optional online basemap still sends the visible area to OpenStreetMap. Expo Go is a separate third-party host whose own account/usage/diagnostic policies apply ([App Store privacy disclosure](https://apps.apple.com/in/app/expo-go/id982107779)); its use is not a guarantee of an entirely offline/private host.

## Independent native app on an owned iPhone, free with a Mac

An [Apple Personal Team in Xcode](https://developer.apple.com/help/account/basics/about-your-developer-account) permits personal testing using an existing free Apple Account, not unrestricted beta distribution. Provisioning expires after seven days, with limits including three registered devices and three apps per device; rebuild/reinstall when necessary. This route needs access to a suitable Mac and Xcode (SDK58 [minimum Xcode 26.4](https://docs.expo.dev/versions/v58.0.0/); check [Apple Xcode system requirements](https://developer.apple.com/xcode/system-requirements/), and use a version supporting the phone's iOS). It does not require paid membership for testing one's own device.

On that Mac, using this private checkout:
```sh
npm ci
npx expo prebuild --platform ios
```
Open the generated `ios/*.xcworkspace` in Xcode (if CocoaPods workspace exists), or the generated Xcode project. Select your Personal Team in Signing & Capabilities, enable automatic signing, and resolve bundle identifier availability for your own account if prompted. Connect your own iPhone via USB, unlock and trust the Mac, enable Developer Mode when Xcode asks, select it as the destination and run the app. Alternatively, after configuring signing, `npx expo run:ios --device` is the local Expo route ([official local development instructions](https://docs.expo.dev/get-started/set-up-your-environment/?buildEnv=local&device=physical&mode=development-build&platform=ios)). A normal development build may need a local Metro server; to test an independent bundle, use Xcode's Release run configuration on the connected device. No Expo or Apple account creation or signing step has been done here.

A signed distributed IPA/TestFlight/internal ad hoc installation for other people generally requires Apple's paid Developer Program; a Personal Team is not a distribution mechanism. We have not set up EAS Build, EAS Go/TestFlight, App Store or public hosting. An Android APK cannot install on iOS.

## Feature parity and honest background roadmap

| Capability | Android native APK | iOS foreground source / Expo Go |
|---|---|---|
| Vehicle profiles, pricing scenario, history, stop reasons and manual sharing | V4 | Same JS source |
| GPS speed, motion sensor and ride data | Native Android recorder | Expo DeviceMotion/Location foreground; device permission and GPS quality required |
| Screen stay-awake during visible ride | Yes | Yes, while app visible |
| Continue recording on manual lock/another app | Native Android service design, actual device acceptance remains required | **No.** Ends ride; last checkpoint recovery |
| Cause attribution | Tentative native motion-window quality, physical calibration pending | **Unknown** until equivalent motion-window evidence is implemented |
| Fuel map layer | Licensed area-specific stored dataset only | Same JS map layer; no unsupported availability claims |
| Automatic synchronization | Deferred | Deferred |

Official SDK58 references confirm [DeviceMotion](https://docs.expo.dev/versions/v58.0.0/sdk/devicemotion/), [Location](https://docs.expo.dev/versions/v58.0.0/sdk/location/), [AsyncStorage](https://docs.expo.dev/versions/v58.0.0/sdk/async-storage/), [KeepAwake](https://docs.expo.dev/versions/v58.0.0/sdk/keep-awake/) and [WebView](https://docs.expo.dev/versions/v58.0.0/sdk/webview/) are supported on iOS/Expo Go; local Android recorder only loads on Android. DeviceMotion inputs are defined in m/s², but real iPhone orientation, cadence, motion quality and GPS must still be calibrated and validated. A JavaScript export is not a device test.

Expo Go does not support iOS background location tasks; native build + declared capability and permission would be necessary ([Expo background location requirements](https://docs.expo.dev/versions/v58.0.0/sdk/location/#background-location)). Apple may suspend inactive apps and queues some location updates ([Apple background location](https://developer.apple.com/documentation/corelocation/handling-location-updates-in-the-background)). Apple's [CMSensorRecorder](https://developer.apple.com/documentation/coremotion/cmsensorrecorder/recordaccelerometer%28forduration%3A%29) can record accelerometer data at 50 Hz for a bounded period when suspended or terminated. That is raw accelerometer capture, not continuous live DeviceMotion/gyro/gravity/GPS windows, and a fixed-duration collection may outlive a Stop action. It is not a drop-in equivalent for this app. Future background research needs a signed native module, user-controlled stopping, a documented privacy-safe background-location mode, timestamps and synchronization, quality thresholds, and physical validation of lock/force-stop behavior. Do not use silent audio, unjustified location or other background-mode workarounds simply to keep the app alive. No background iOS permission or mode is enabled in V4.

## Reproducible validation evidence (Linux source environment)

```sh
npm ci --no-audit --no-fund
npm test
npm run typecheck
EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1 CI=1 npx expo install --check
EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1 CI=1 npx expo config --type introspect --json
EXPO_NO_TELEMETRY=1 EXPO_OFFLINE=1 CI=1 npx expo export --platform ios --output-dir dist-ios
```

Node 24.24.0 and npm 11.21.3: install succeeded (477 packages); **41/41 host tests** (including checkpoint recovery/coalescing/dedup/failure handling); TypeScript passed. Offline dependency check reported up-to-date (offline warning noted); lockfile and bundled Expo module versions independently matched SDK58. Config introspection succeeded: iOS Info.plist contains `NSMotionUsageDescription`, `NSLocationWhenInUseUsageDescription`, no `NSLocationAlways*` keys or `UIBackgroundModes`. iOS bundle export succeeded with 654 modules, 1.9 MB Hermes bytecode, SHA-256 `d2083a88d2a8e0b2c29623517e2b891bf02eefa1bdbbf8d2a09bcc8ae17a98f9`. This hash applies to the tested source before subsequent licensed fuel-data changes; a newer bundle may differ. It is a JS bundle artifact, not an IPA. Linux cannot execute Xcode or iOS simulator; build/sign/physical execution and live sensor accuracy were not verified. The owner deferred physical testing at this stage.
