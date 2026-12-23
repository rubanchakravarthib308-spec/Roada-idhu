# Validation — prototype (2026-12-23)

- Node synthetic tests: 7 passed.
- TypeScript typecheck: passed on original and privacy-hardened source.
- Android and iOS JavaScript bundle exports: passed on v0.1.
- Native Android release-mode test APK: Gradle assembleRelease passed, signed with the prototype debug key (not intended for production).
- APK package: in.roadaidhu.app; versionName 0.1.0; versionCode 1; Android 7+ (API 24); ARM64 and ARMv7.
- APK signature verification: v2 valid; ZIP integrity check passed.
- Manifest: Android allowBackup=false; no overlay, external storage, or background-location permission.
- APK SHA-256: 1b4a7e0a173d176de98662d429acc2a15210bbc74c29c07a09f887acd2e08baf
- V0.1 physical Android screen recording: installation, motion/GPS samples, stored ride and suspected impact were observed. User reported missed impacts on rough roads. Ground-truth false-positive and missed-event rates remain unknown. iOS native signing/installation not tested.
- No app-store registration, public deployment, paid API or paid build service.

## V0.2 follow-up
- Added ride-only keep-awake component using Expo KeepAwake; AppState auto-save remains. Phone timeout behavior requires a physical 30-second retest.
- Optional sensitive trial: lower detection floors; retains GPS, debounce and warmup gating. Ten synthetic tests passed, including a moderate pulse missed by standard mode, GPS gating, debounce and report labeling. Synthetic evidence is not evidence of actual pothole accuracy.
- TypeScript check and Android/iOS Metro exports passed. Custom full-size and Android adaptive launcher assets generated and configured. Native build passed; physical V0.2 validation pending.
- Upgrade signing: V0.1 certificate digest matches the current prototype debug keystore; V0.2 APK signature verified and certificate matches V0.1.
- Android release-mode test APK: Gradle assembleRelease succeeded, 317 tasks. Package in.roadaidhu.app, versionName 0.2.0, versionCode 2, APK v2 signature verified, ARM64/ARMv7, min API 24, target API 36. ZIP integrity passed. Android allowBackup remains false; no overlay, external storage or background location permission. KeepAwakeModule present in APK.
- V0.2 APK: roada-idhu-v0.2-android-test.apk, 37,429,177 bytes, SHA-256 69949f2ab13db1c9b2962975e689bbf9619bb0a95b1acb5ec1a7f3d724ef3600.
- Physical timeout and detection sensitivity retest not performed; APK remains owner-only. No public release, paid tooling or store deployment.

## V0.3 private field-test candidate
- V0.2 tester reported 6 suspected impacts over 0.73 km with sensitivity set to Sensitive. This is a qualitative user success report, not ground truth; saved per-impact fields can be exported via V0.3 diagnostic option, continuous raw samples were not recorded.
- 22 Node synthetic tests pass: impact detection, movement/GPS/debounce gates, cause evidence/unknowns, route direction/setup/coverage matching, coordinate-redacted diagnostics, tariff boundary/legacy preservation, and speed/age reporting. TypeScript and Android/iOS Metro export passed; local Expo Android recorder discovered by autolinker. Initial native candidate compiled after resolving toolchain network and generated package namespace issues. Final fresh incremental rebuild (1m58s, 352 tasks) succeeded after tariff and speed badge changes; all physical background/screen-lock, storage recovery, map and field accuracy tests pending.
- No map API/billing setup, no automatic external transfer, no paid tooling, no public release. See V03-ACCEPTANCE.md for exact test cases and limitations.

- Final native v0.3 APK: roada-idhu-v0.3-android-test.apk, 37,609,237 bytes, SHA-256 14ef8b20d37a1c6175fc74c18b7c9908f3078bb954e3f986acdb803f973b193a. Package in.roadaidhu.app, v0.3.0/code 3, Android API24+, ARM64/ARMv7. Signature v2 valid with same prototype debug cert as v0.2; ZIP integrity passed. Native recorder service non-exported with location foreground service type; manifest includes fine/coarse location, foreground service/location, notification and wake lock permissions; no ACCESS_BACKGROUND_LOCATION, no public export and allowBackup=false. Native classes, GPS age/speed/pricingVersion keys and latest JS diagnostic/speed UI strings verified inside APK.
- Owner-only APK delivered; stable main remains v0.2 until acceptance of v0.3-candidate. No physical v0.3 execution claimed.

## V0.3.1 hotfix and map-first layout
- Physical v0.3 test on Ruban's Android repeatedly failed at startRide with "Start ride while ROADA IDHU is visible", despite the on-screen app. This was our window-focus guard, not evidence of a phone defect. The hotfix checks a live resumed Android LifecycleOwner instead (window focus is not foreground visibility; OS still enforces FGS start rules). JS checks existing grants, requests only missing grants, and requires an explicit new tap after permission dialogs; no silent background start. See Android Activity/FGS official documentation.
- Map-first live and history screen with a bundled Leaflet 1.9.4 map renderer (BSD license), WebView local HTML, restricted network source, actual OSM raster tiles only after explicit opt-in, map off control, local overlays and visible attribution, compact Ride control card, local vehicle preset with no registration required. No reverse geocoding, paid key, or automatic telemetry. Foreground map tile requests reveal the viewed area and must follow OSM usage policy; no offline prefetch/bulk. Use for limited private beta, not guaranteed production CDN.
- Old rides, tariff, route opt-in and app package remain unchanged. 26 host tests passed (including explicit start gate and a mocked Leaflet tile/marker/route call test); TypeScript passes. Real headless browser unavailable due browser binary/install failure; map visual and WebView runtime not verified. Native hotfix final build passed; physical start/recording/map verification remain pending. APK v0.3 is superseded for phone testing once hotfix is available.

- Final Android v0.3.1 build passed (8m31s, 391 tasks) after retrying Gradle distribution and Maven dependencies. The generated Android build used a build-only Google repository group filter to avoid querying non-Google Maven artifacts; app source and dependency lock were unchanged.
- APK: roada-idhu-v0.3.1-android-test.apk; 38,282,042 bytes; SHA-256 7b191208e33e97de994a4d345ed9cdb6b7fbb6f7caf3bcd0672dff2f79e03d5d. in.roadaidhu.app v0.3.1/code 4, ARM64/ARMv7 API24+. ZIP integrity and APK v2 signature verified; same prototype debug signing certificate as v0.3. Native recorder and WebView classes, new lifecycle error message, and absence of prior erroneous focus rejection string verified in DEX; final bundle contains map enable, vehicle profile and GPS speed UI. Manifest has location foreground service non-exported, no background location permission. Owner-only APK delivered. No phone runtime acceptance claimed.
- Final v0.3.1 iOS Metro export passed; no signed iOS binary or native iOS background recording claim.
