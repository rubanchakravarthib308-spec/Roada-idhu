# ROADA IDHU? / ரோடா இது?

**An independent, bilingual road-impact research prototype for Tamil Nadu.**
One React Native + Expo source repo for Android and iOS. No backend, service fees, ads, paid API, or store publication. Inspired by Dear Gormint; see NOTICE.md and LICENSE. This is a private development candidate until intentionally released.

## V0.3.1 features
- Tamil/English UI, live ride session, a clearly synthetic demonstration. On Android standalone v0.3, a notification-bound native foreground service is designed to continue user-started recording across app switches and screen lock (real-phone verification pending); foreground-only fallback on iOS/Expo Go. See V03-ACCEPTANCE.md.
- Standard sensitivity preserves v0.1 thresholds. An opt-in higher-sensitivity trial lowers the vertical acceleration and jerk floors; it may detect smaller jolts but increase false positives. It does not compensate for all handheld motion or improve confirmed pothole accuracy. The selected mode is saved in the ride report; older rides display Standard.
- Foreground-only motion + GPS, gravity-axis projection, adaptive threshold/debounce, suspected impact severity. Requires fresh location, accuracy <=25 m, and a known moving speed; otherwise rejects detections. Sample timing is callback-based and not a laboratory instrument.
- On-device ride history (up to 50 most recent rides), individual deletion, post-ride manual verification toggle, basic text sharing; exact impact coordinates excluded by default and only included after explicit confirmation.
- Optional on-device GPS trace, evidence-based tentative cause categories and redacted sensor diagnostics; compare completed trips only when movement and setup are comparable. Optional map-first OpenStreetMap raster view, route and location overlay with local Leaflet renderer; enabled only after consent. Individual external markers remain explicit; no automated map-data extraction, automatic telemetry, or paid map APIs. See V03-ACCEPTANCE.md.
- Satirical bill for new v0.3 rides (₹5 / ₹10 / ₹15 / ₹25 by score band); legacy saved rides keep ₹10 / ₹50 / ₹200. Not a valuation, legal damages or government invoice.
- Optional link to the official Tamil Nadu CM Helpline. No complaint is submitted automatically.

## Quick start (Windows/macOS/Linux)
Install Node.js 24 LTS and npm. Install Expo Go on a real Android or iPhone. From the root:
```sh
npm ci
npm test
npm run typecheck
npx expo start
```
Scan the QR code from Expo Go on Android or with the iPhone camera. Keep the phone and developer machine on the same network. For iOS, sign in to the same free Expo account in Expo Go and Expo CLI when required by Expo SDK 58. If LAN connectivity fails, try Expo's documented tunnel mode; no paid account is required for Expo Go.

**No stores:** Android can test in Expo Go or install the private v0.1 standalone test APK. See VALIDATION.md for its SHA-256 and limitations. The APK is debug-signed for testing, not production distribution. On iOS, Expo Go can run the development project without distributing an independent iOS app. A GitHub repository by itself does not install an iPhone app for every member of the public. Standalone iOS distribution requires Apple's supported signing/distribution route. No Apple membership or Google Play developer account has been purchased.

## Safety and privacy
Operate only when parked or by a passenger. Do not deliberately hit potholes, interact while driving, or use a mount that can damage the phone. [Apple motorcycle vibration warning](https://support.apple.com/en-in/102175).
Motion and location recording only during user-started rides. Android native foreground service is visible via notification and can run when the UI is inactive; iOS foreground-only until proven otherwise. Android requires precise GPS and notification permission. Stop via app or notification; forced stops can interrupt recording. Secure the phone before travel; holding it can dampen motion or add false signals. Screen stay-awake and Android partial wake lock increase battery use only during recording. Screen wake does not change the phone-wide timeout. No automatic background recording. The app does not upload ride data. Android app-data backup is disabled; OS-level transfer/backup behavior may differ by platform. Location is personally sensitive, local storage is not encrypted; delete rides if necessary. Share only when desired, never a home address or sensitive journey. GPS is approximate; do not identify or accuse a road authority from an unverified impact. Official reporting is separate.

This detects road jolts, not confirmed potholes. Braking, speed bumps, road joints, device position, and vehicle suspension affect the output. It is not a road safety warning system. Consult official road authorities and road signs.

## Current validation and next milestones
The synthetic tests check vertical projection, impact gating, stale GPS, stationary and unknown speed, debounce, distance, and privacy-safe reporting. TypeScript and Metro bundle exports can be checked with:
```sh
npm run typecheck
npm test
npx expo export --platform android --platform ios
```
V0.1 standalone Android test APK was built and signature-verified. A physical Android screen recording showed real GPS distance, sensor samples, a saved impact and a ride report; the user reported missed impacts on a poor road. V0.2 changes are experimental; retest the 30-second timeout and both sensitivity settings while safely travelling as a passenger, comparing independently observed jolts. Accuracy, government integration and production release are not claimed. iOS has no standalone binary. Test v0.3 on real devices before sharing with the public; see V03-ACCEPTANCE.md. Collect consented labelled rides on normal journeys, compare suspected impacts against independently verified road defects and speed breakers, measure false positives and missed detections, then calibrate per device/vehicle. Do not upload personal ride histories to GitHub.

See VALIDATION.md for run results.

Map assets: Leaflet 1.9.4 bundled locally; reproduce inline code with `node scripts/build-map-runtime.mjs`. License: LICENSE.leaflet. Map tiles © OpenStreetMap contributors, https://www.openstreetmap.org/copyright; limited private test only; https://operations.osmfoundation.org/policies/tiles/.
