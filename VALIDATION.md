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
- 22 Node synthetic tests pass: impact detection, movement/GPS/debounce gates, cause evidence/unknowns, route direction/setup/coverage matching, coordinate-redacted diagnostics, tariff boundary/legacy preservation, and speed/age reporting. TypeScript and Android/iOS Metro export passed; local Expo Android recorder discovered by autolinker. Initial native candidate compiled after resolving toolchain network and generated package namespace issues. Final rebuild after tariff and speed indicator changes pending; all physical background/screen-lock, storage recovery, map and field accuracy tests pending.
- No map API/billing setup, no automatic external transfer, no paid tooling, no public release. See V03-ACCEPTANCE.md for exact test cases and limitations.
