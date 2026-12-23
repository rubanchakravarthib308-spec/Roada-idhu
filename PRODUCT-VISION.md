# ROADA IDHU? — Product vision: evidence-backed road intelligence
Date: 2026-12-23. Founder direction: make historical road impact data useful to commuters, people who prefer smoother rides, vehicle owners/fleets and road authorities.

## Product promise
Measure and compare observed road roughness and ride impacts, identify recurring problem stretches, and present evidence people can use for informed route choices, vehicle maintenance conversations and civic reporting. A road-like signal is a hypothesis, not a confirmed pothole or causal diagnosis.

## Four audiences
1. **Comfort-focused commuters:** older people, passengers who experience back pain, pregnant passengers, and others who prefer fewer jolts. Compare alternative routes using recent observed roughness, data coverage and additional travel distance/time (once licensed routing is integrated). Label the result “lower reported roughness,” never “medically safe,” guaranteed safe, or a substitute for professional advice.
2. **Individual vehicle owners:** car, bike, auto, scooter and truck owners, including people protecting new vehicles. Historical route charts, detected intensity at observed GPS speed, separate road-like/manoeuvre-like/unknown events, repeated-location evidence. Flag a cross-route vibration pattern as a reason to inspect the mount or vehicle, not a verified fault or damage diagnosis.
3. **Transport/fleet operators:** compare like-for-like vehicles and securely mounted phone setups, vehicle class, routes, speeds, trip counts and impacts/km. Distinct vehicle IDs are pseudonymous and consented. Avoid attributing blame to individual drivers; braking/steering may be necessary to avoid hazards. No employment decisions or driver penalties from immature heuristics.
4. **Government and civic reporting:** show a named road or mapped segment (with map source and location uncertainty), date first/last observed, unique consenting traversals, distinct vehicles, repeated confirmed-by-observer defects, candidate event counts by severity, coverage and anonymized evidence. Create a reviewable grievance draft with optional consented photographs and a link to the responsible authority's official portal. Never auto-submit or publicly accuse; require human validation and approval. Do not infer authority solely from nearest road.

## Evidence ledger and metrics
- Versioned trip → impact evidence → mapped segment → distinct pass/vehicle counts → recent road-quality indicator (coverage and uncertainty displayed).
- Denominator: observed traversals and matched distance, not simply the number of sensor hits. Deduplicate by trip and event IDs. Repeat reports from independent trips/vehicles help identify recurring road-induced events; one repeated phone vibration alone does not establish causality. Compare per km within comparable speed, vehicle, mount, sensitivity, direction and GPS coverage. Unknowns shown separately; no reports = insufficient evidence, not a smooth road.
- Separate estimated roughness from real damage. Current ₹5/10/15/25 values are **symbolic protest amounts** only; aggregating them gives a symbolic total, not rupees actually lost or compensation.
- Total vehicles crossing a public road cannot be inferred from opted-in app testers. Show observed consenting traversal counts; only use separately verified traffic counts when available and label source, date, extrapolation and uncertainty.
- Actual financial impact would require independent evidence such as maintenance/repair invoices, incident/damage verification, traffic exposure and a defensible attribution model. Never conflate the two, or claim an amount payable by government.
- All outputs show observation date, coverage, uncertainty, and current limitations. Report road changes over time only when comparable samples support them.

## Delivery stages
- **V0.3.1:** private map-first app, background recording and diagnostics; real-world validation pending.
- **V0.4:** consent-based automatic uploads, private review dashboard, tester/vehicle class and setup, location clusters and basic road roughness history. Exact route upload separately opt-in; no raw private histories in public data.
- **V0.5:** compare routes with licensed map/routing data and adequate coverage, historical road conditions, aggregate fleet reports and draft civic grievance packages. No medical or liability guarantees.
- **Later:** independently validate detection and actual cost model against consented, independently observed defects and maintenance data before making stronger claims.

## Test gates
- Multiple independent normal passenger rides, including same route on different days and different vehicle classes. Ground-truth labels after parking; never intentionally hit defects or apply harsh braking.
- Compare false positives, missed defects, route map matching, speed/mount/vehicle confounders, data quality, and classification uncertainty. Establish minimum coverage and sample count before route recommendations.
- Privacy and governance: explicit opt-in, delete/withdraw, bounded retention, least-privilege access, no number plates or full personal tracks by default, aggregated public map only when reviewed and non-identifying. Civic grievance draft sent only on explicit user approval. No paid infrastructure or external release without owner decision.

Related: V04-BETA-TELEMETRY.md, V03-ACCEPTANCE.md, VALIDATION.md.
