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
- TypeScript check and Android/iOS Metro exports passed. Custom full-size and Android adaptive launcher assets generated and configured. Native APK build and physical V0.2 validation pending.
- Upgrade signing: V0.1 certificate digest matches the current prototype debug keystore; native V0.2 APK still must be verified.
