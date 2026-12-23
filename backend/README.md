# ROADA IDHU? V4 — Local owner dashboard
**Release state: automation deferred.** This implementation is local/manual only. It includes no remote endpoint, account creation, auth provider, upload queue, cloud SDK, remote database or automated collection. Existing APK ride history remains on the phone; tester explicitly chooses a diagnostic Share export and owner manually saves the JSON file. Nothing in this dashboard connects to an internet service or files a grievance.

## Run (Node 24 or newer)
From repository root:
```sh
# Completely fabricated preview
node backend/server.mjs --demo

# Manually review one or more owner-selected diagnostic JSON files
node backend/server.mjs --manual ride1.json ride2.json
```
Open http://127.0.0.1:8787 in your local browser. Terminal prints a temporary one-hour owner login: `owner-demo` for synthetic demo or `owner-local` for manual file review, with a randomly generated password. Avoid sharing your terminal/password. Stop the server when finished. No paid service or npm dependency is needed for the local dashboard. The server is loopback-only, refuses non-loopback Host/origins, uses a random HttpOnly/SameSite session cookie and serves aggregate information to authenticated owner sessions. It is not suitable for publishing on the internet. Source files are not altered or deleted; memory-only import is discarded on restart, and rerunning with the same owner-selected files restores the dashboard.

## Data accepted
- Existing `roada-diagnostic-v1` shared by the user via Share sensor diagnostics. V4 optionally includes class/fuel, mount, illustrative grouped total, reported stop duration/expense, and episode membership. No plate, vehicle/tester ID, real GPS or ride date. Therefore the dashboard explicitly shows **date not supplied**, no GPS groups and no distinct vehicle count if only those reports are imported. All files are one local source, not independent tester counts. Date filters exclude unknown dates. Legacy symbolic totals are not combined with V4 illustrative values. No stop notes accepted. Exact duplicate redacted projections are conservatively collapsed. Manual import supports up to 100 files, 256 KiB each.
- The separately documented `roada-beta-v1` redacted schema can represent optional rounded coordinates only if a person deliberately exports them; the current APK does not send these. A local-only builder/validator (`src/manualReport.ts`) demonstrates selective fields, opaque trip IDs, separate impact/route choices, endpoint trimming, strict limits, and no unapproved data movement. It powers the fabricated map example. Existing Share-with-GPS output is separate; do not automatically join it to diagnostics or upload it. No real GPS source has been added.
- Dashboard distinguishes raw candidate count and grouped episodes when supplied; severity, unknown cause, speed, GPS data quality, observed distance, vehicle category/fuel, stop reason/downtime, illustrative value and optional **user-reported unverified** expense. Map is a coarse GPS schematic only for explicitly shared rounded report points (or synthetic demo). Grid groups are not map-matched road segments or confirmed potholes. Zero reports do not establish smooth roads.
- Aggregate export strips coordinates and raw traces/identifiers. No actual damage/compensation amount is calculated. A symbolic/illustrative tariff is explicitly not a verified road-related financial loss.

## Validation
```sh
node --test backend/dashboard.test.mjs
```
Six local tests passed: strict redaction/schema, synthetic aggregate filters and repeat evidence, HTTP owner sign-in/denial/logout and location-free export, manual file deduplication/one-source semantics, legacy/incomplete metadata handling, and current V4 diagnostic category/fuel/grouped scenario/stop expense. Actual hosted login/remote sync/retention scheduling are **not part of V4**. No Supabase project was provisioned. Independent prototype research exercised role/consent isolation, revocation, retry and expiration in a synthetic local PostgreSQL environment; the deferred network/auth and RPC implementation is not shipped. Any future central collection needs separate approval, verified secure enrollment, real tester consent, RLS/access and deletion testing, retention enforcement and quota review.

