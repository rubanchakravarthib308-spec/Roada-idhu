# Validation — prototype (2026-12-23)

- Node synthetic tests: 7 passed.
- TypeScript typecheck: passed on original and privacy-hardened source.
- Android and iOS JavaScript bundle exports: passed on v0.1.
- Native Android release-mode test APK: Gradle assembleRelease passed, signed with the prototype debug key (not intended for production).
- APK package: in.roadaidhu.app; versionName 0.1.0; versionCode 1; Android 7+ (API 24); ARM64 and ARMv7.
- APK signature verification: v2 valid; ZIP integrity check passed.
- Manifest: Android allowBackup=false; no overlay, external storage, or background-location permission.
- APK SHA-256: 1b4a7e0a173d176de98662d429acc2a15210bbc74c29c07a09f887acd2e08baf
- Physical phone installation, motion/GPS permissions, ride detection, false-positive and missed-event rates: not tested. iOS native signing/installation not tested.
- No app-store registration, public deployment, paid API or paid build service.
