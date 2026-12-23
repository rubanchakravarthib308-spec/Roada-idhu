import type { LocalPoiData } from "./fuelPOIs";
import { fromFuelRows } from "./fuelRows.ts";
import { rows as part0 } from "./fuelData/tn-00.ts";
import { rows as part1 } from "./fuelData/tn-01.ts";
import { rows as part2 } from "./fuelData/tn-02.ts";
import { rows as part3 } from "./fuelData/tn-03.ts";
import { rows as part4 } from "./fuelData/tn-04.ts";
import { rows as part5 } from "./fuelData/tn-05.ts";
import { rows as part6 } from "./fuelData/tn-06.ts";
import { rows as part7 } from "./fuelData/tn-07.ts";
import { rows as part8 } from "./fuelData/tn-08.ts";
import { rows as part9 } from "./fuelData/tn-09.ts";
import { rows as part10 } from "./fuelData/tn-10.ts";
import { rows as part11 } from "./fuelData/tn-11.ts";
import { rows as part12 } from "./fuelData/tn-12.ts";
import { rows as part13 } from "./fuelData/tn-13.ts";
// Licensed provider directory snapshot, not a live inventory. See FUEL-DATA.md.
export const bundledFuelPOIs:LocalPoiData={source:"India Fuel Outlets dataset · Tamil Nadu (Jul–Aug 2026)",license:"CC BY 4.0",stations:fromFuelRows([...part0,...part1,...part2,...part3,...part4,...part5,...part6,...part7,...part8,...part9,...part10,...part11,...part12,...part13])};
