# Tamil Nadu fuel station directory (offline snapshot)

Source: **India Fuel Outlets dataset, CC BY 4.0**, compiled by Berty Thomas / Pinly. https://github.com/bertythomas/india-fuel-stations . This compilation is independent, not endorsed by the oil companies. License text: LICENSE.fuel-data (https://creativecommons.org/licenses/by/4.0/). This data license applies to the station snapshot only; app code remains MIT.

Source commit `e5fdd8cfb21ebce81f39075a2b9b30526566d0f2` (2026-08-16), CSV gzip SHA-256 `82d60a212244dbc9e410655bdac7562c1f549cd963a2d0bdd1b54cfcf034272a` verified against pinned download:

https://raw.githubusercontent.com/bertythomas/india-fuel-stations/e5fdd8cfb21ebce81f39075a2b9b30526566d0f2/data/fuel_outlets_india.csv.gz

- Filtered the source-reported state exactly to Tamil Nadu (6,815 records). Excluded 137 missing coordinate pairs and one clearly outside the state's broad bounding box (7.9–13.7 N, 76.0–80.6 E). 6,677 remaining: IndianOil 2,939; BPCL 1,801; HPCL 1,825; Jio-bp 112. This is a directory snapshot, not proof of precise state-boundary membership, current operations, full coverage or exact station inventory.
- Collection dates: Jio-bp 2026-07-21; BPCL/HPCL 2026-08-14; IndianOil 2026-08-15. 730 records don't declare any fuel category we display. These are shown as stations with fuel types unlisted. Map only declared generic or equivalent premium petrol/diesel, CNG, LPG and EV charging. Battery swap isn't marked as charging. No inferred fuel offerings, prices, hours or operator names/phone numbers.
- Derived data retains source identifier, outlet name/brand, coordinates rounded to 5 decimal places and a declared-fuel mask. No individual operator, contact, raw address or user location. 14 small TS shards. User's live location stays on-device when calculating nearby candidates. OSM tile option remains separate; approximate viewport requests are disclosed and opt-in.
- Reproduce: `python3 scripts/build-tn-fuel-data.py <pinned CSV.gz>`. The generator checks the upstream SHA-256 and rejects replacement snapshots until reviewed. Generated shard files are attributed and licensed CC BY 4.0. No auto-update, no scraping and no live fuel inventory.
- The nearest 40 stations within 5 km appear when the fuel layer is enabled. Opening hours, stock and access remain unverified; confirm directly if needed. For outside-Tamil Nadu users, empty results mean no local directory coverage, not absence of stations.
