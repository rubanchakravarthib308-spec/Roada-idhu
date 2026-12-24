# ROADA IDHU? / ரோடா இது?

**An independent, bilingual road-impact research prototype for Tamil Nadu.**
One React Native + Expo source repo for Android and iOS. V4 is local-first: automatic telemetry is disabled at the owner’s request. No paid API, subscription or app-store publication. Inspired by Dear Gormint; see NOTICE.md and LICENSE. Experimental public beta source; physical accuracy and iOS foreground behavior are unverified. The source is not a production safety or diagnostic tool.

## V0.4 / V0.4.1 beta changes
- Compact map-first ride controls, multiple private vehicle profiles (class, fuel, mount, model and optional odometer/maintenance baseline). Vehicle enumeration includes two-, three- and four-wheelers, heavy vehicles, buses, EV, CNG, LPG and hybrid options. Setup details are local.
- Versioned illustrative impact values reflect the selected class/powertrain and severity. Baselines from CEEW Table 5 are research assumptions, not OEM tariffs; assumed 25% extra maintenance and five weighted events/km are a scenario, not calibrated estimates. Unsupported fuel/class remains unavailable unless the user provides a maintenance baseline. Unverified road-related loss remains unavailable. Earlier saved rides retain original prices.
- Ride detail and shared summary include the normal maintenance estimate (recorded km × saved baseline), existing grouped illustrative impact value, and their unadjusted sum. A separate user-defined awareness scenario (distance-multiplier-v1) multiplies that sum by 50 for up to 5 km, 20 for >5–10 km, 15 for >10–25 km, 10 for >25–40 km, and 5 above 40 km. Thresholds use recorded metres; the displayed components are rounded to paise before adding and multiplying. The adjusted value is not an actual maintenance expense, industry tariff, compensation claim, or road-caused loss; fuel and separately reported stop expenses are excluded. The value can drop across a band boundary. Missing baseline or positive distance leaves the breakdown unavailable. Existing saved impact values and diagnostic/dashboard schema are unchanged.
- Native Android ride recorder supports pause/resume with parked stop reason and optional reported expense, plus a stationary calibration-quality check; preserve sensor, GPS speed and location evidence. Group overlapping event windows only with time and movement corroboration; show recurring location candidates over distinct rides. Handheld/uncertain mounts do not establish cause.
- Fuel-station layer accepts bounded, explicitly licensed local POI data; the sample ride has clearly synthetic stations. V0.4.1 bundles 6,677 Tamil Nadu records from the CC BY 4.0 India Fuel Outlets directory snapshot (IndianOil, BPCL, HPCL, Jio-bp; Jul–Aug 2026). Unknown fuel types stay unlisted; no real-time inventory. See FUEL-DATA.md. Never treat empty data as no petrol bunks.
- Optional local, manual-only dashboard preview is separate from the phone app; automatic telemetry, cloud account and network upload code are excluded from V4 at the owner’s request. Local ride data and voluntary exports remain available.
- Android physical tests are still recommended for startup, pause, screen lock, app switching, recovery, map, speed and stop. iOS source/foreground fallback is not an installable signed iOS app; background recording is Android-only.

## V0.3.1 features (historical)
- Tamil/English UI, live ride session, a clearly synthetic demonstration. On Android standalone v0.3, a notification-bound native foreground service is designed to continue user-started recording across app switches and screen lock (real-phone verification pending); foreground-only fallback on iOS/Expo Go. See V03-ACCEPTANCE.md.
- Standard sensitivity preserves v0.1 thresholds. An opt-in higher-sensitivity trial lowers the vertical acceleration and jerk floors; it may detect smaller jolts but increase false positives. It does not compensate for all handheld motion or improve confirmed pothole accuracy. The selected mode is saved in the ride report; older rides display Standard.
- Foreground-only motion + GPS, gravity-axis projection, adaptive threshold/debounce, suspected impact severity. Requires fresh location, accuracy <=25 m, and a known moving speed; otherwise rejects detections. Sample timing is callback-based and not a laboratory instrument.
- On-device ride history (up to 50 most recent rides), individual deletion, post-ride manual verification toggle, basic text sharing; exact impact coordinates excluded by default and only included after explicit confirmation.
- Optional on-device GPS trace, evidence-based tentative cause categories and redacted sensor diagnostics; compare completed trips only when movement and setup are comparable. Optional map-first OpenStreetMap raster view, route and location overlay with local Leaflet renderer; enabled only after consent. Individual external markers remain explicit; no automated map-data extraction, automatic telemetry, or paid map APIs. See V03-ACCEPTANCE.md.
- Satirical bill for new v0.3 rides (₹5 / ₹10 / ₹15 / ₹25 by score band); legacy saved rides keep ₹10 / ₹50 / ₹200. Not a valuation, legal damages or government invoice.
- Optional link to the official Tamil Nadu CM Helpline. No complaint is submitted automatically.

## Quick start (Windows/macOS/Linux)
Install Node.js 24 LTS and npm. Install Expo Go (iPhone: SDK58-supported App Store version, iOS 16.4+) on a compatible device. See [iOS instructions](IOS-PRIVATE-TEST.md). From the root:
```sh
npm ci
npm test
npm run typecheck
npx expo start
```
Scan the QR code from Expo Go on Android or with the iPhone camera. Keep the phone and developer machine on the same network. For iOS, sign in to the same free Expo account in Expo Go and Expo CLI when required by Expo SDK 58. If LAN connectivity fails, try Expo's documented tunnel mode; no paid account is required for Expo Go.

**No stores:** Android can test in Expo Go or install the latest standalone beta test APK from [GitHub Releases](https://github.com/rubanchakravarthib308-spec/Roada-idhu/releases). Download only the verified asset, check the SHA-256 in VALIDATION.md, and do not install arbitrary APKs using the same prototype debug certificate. See VALIDATION.md for its SHA-256 and limitations. The APK is debug-signed for testing, not production distribution. On iOS, Expo Go can run the development project without distributing an independent iOS app. A GitHub repository by itself does not install an iPhone app for every member of the public. Standalone iOS distribution requires Apple's supported signing/distribution route. No Apple membership or Google Play developer account has been purchased.

## Safety and privacy
Operate only when parked or by a passenger. Do not deliberately hit potholes, interact while driving, or use a mount that can damage the phone. [Apple motorcycle vibration warning](https://support.apple.com/en-in/102175).
Motion and location recording only during user-started rides. Android native foreground service is visible via notification and can run when the UI is inactive; iOS foreground-only until proven otherwise. Android requires precise GPS and notification permission. Stop via app or notification; forced stops can interrupt recording. Secure the phone before travel; holding it can dampen motion or add false signals. Screen stay-awake and Android partial wake lock increase battery use only during recording. Screen wake does not change the phone-wide timeout. No automatic background recording. The V4 test APK does not upload ride data; future opt-in upload requires an explicitly provisioned backend and owner-enrolled tester credentials. Android app-data backup is disabled; OS-level transfer/backup behavior may differ by platform. Location is personally sensitive, local storage is not encrypted; delete rides if necessary. Share only when desired, never a home address or sensitive journey. GPS is approximate; do not identify or accuse a road authority from an unverified impact. Official reporting is separate.

Physical validation was waived by the owner for the beta publication; no claim of successful physical V0.4.1 or iPhone testing is made. This detects road jolts, not confirmed potholes. Braking, speed bumps, road joints, device position, and vehicle suspension affect the output. It is not a road safety warning system. Consult official road authorities and road signs.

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
