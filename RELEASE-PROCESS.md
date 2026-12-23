# Release and validation process

The current public beta is [v0.4.1](https://github.com/rubanchakravarthib308-spec/Roada-idhu/releases/tag/v0.4.1). The existing verified APK and tag are not replaced by CI.

## Quality checks
- GitHub Actions validates proposed main-branch changes: locked dependency install, mobile tests, local-dashboard tests, TypeScript and Android/iOS JavaScript bundles.
- The optional manual Android CI build creates a short-lived release-mode test artifact and SHA-256 file. It is not an official release. Its runner-generated test signing key may not match the published beta, so never uninstall or replace an existing user's app to test it. Use an isolated test device/profile.
- No production signing secrets, automatic release publication, store submission, paid service, telemetry or deployment are enabled.
- CI can prove builds and synthetic tests, not actual ride accuracy or device behavior.

## Public release checklist
1. Review and approve the code and passing checks.
2. Update version and Android versionCode where an app update is needed.
3. Build using the authorized beta signing process; verify package, signature continuity, supported Android API/ABI, integrity and SHA-256.
4. Record results and physical test status in VALIDATION.md. Label untested behavior and limitations.
5. With maintainer approval, publish a new versioned pre-release and separate APK, preserving older releases.
6. Keep README installation links and iOS foreground-only instructions current.

Never attach personal ride data or credentials to GitHub. Standalone iOS distribution and any opt-in central upload are separate future decisions.
