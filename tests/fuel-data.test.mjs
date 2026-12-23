import test from 'node:test';
import assert from 'node:assert/strict';
import { bundledFuelPOIs } from '../src/bundledFuelPOIs.ts';
import { nearbyStations } from '../src/fuelPOIs.ts';
import { fromFuelRows } from '../src/fuelRows.ts';
test('Tamil Nadu snapshot: 6677 source-identified records, valid plausible coordinates, no duplicate IDs',()=>{
 const rows=bundledFuelPOIs.stations;
 assert.equal(rows.length,6677);
 assert.equal(new Set(rows.map(s=>s.id)).size,6677);
 assert.ok(rows.every(s=>s.latitude>=7.9&&s.latitude<=13.7&&s.longitude>=76&&s.longitude<=80.6&&s.name.length<=100&&/^(iocl|bpcl|hpcl|jio)-/.test(s.id)));
 assert.equal(rows.filter(s=>s.fuel.length===0).length,730);
 assert.ok(rows.some(s=>s.fuel.includes('lpg')));
 assert.ok(rows.some(s=>s.fuel.includes('ev')));
 assert.ok(rows.some(s=>s.fuel.includes('cng')));
});
test('known nearby source pin can be found offline; limited to 40 and no fabricated entries',()=>{
 const first=bundledFuelPOIs.stations[0];
 const nearby=nearbyStations(bundledFuelPOIs,first);
 assert.equal(nearby[0].id,first.id);assert.ok(nearby.length<=40);
 assert.equal(nearbyStations(bundledFuelPOIs,{latitude:0,longitude:0}).length,0);
});
test('mask 0 stays unknown; declared LPG, EV and CNG distinct',()=>{
 assert.deepEqual(fromFuelRows([['test','Unknown',12,80,0]])[0].fuel,[]);
 assert.deepEqual(fromFuelRows([['test','Declared',12,80,28]])[0].fuel,['cng','lpg','ev']);
});
