import assert from 'node:assert/strict';
import {test} from 'node:test';
import {newProfile,tariffFor,priceFor,money,profileKey,validExpense,weight,compatibleFuels,distanceMultiplier,maintenanceBreakdown} from '../src/vehicle.ts';
import {demoRide,protestTotal,report,diagnosticReport} from '../src/detector.ts';
import {groupImpacts,recurringCandidates} from '../src/rideInsights.ts';
import {parsePoiData,nearbyStations,sampleStations} from '../src/fuelPOIs.ts';
const p={...newProfile('vehicle-test-12345'),vehicleClass:'bike',fuel:'petrol'};
test('CEEW-derived V4 scenario uses exact values and explicit severity boundaries',()=>{
 const t=tariffFor(p);assert.equal(t.baseline,.31);assert.equal(t.source,'CEEW-2025-table-5');
 assert.equal(money(priceFor(54,t)),'₹0.02');assert.equal(money(priceFor(55,t)),'₹0.03');assert.equal(money(priceFor(65,t)),'₹0.05');assert.equal(money(priceFor(78,t)),'₹0.08');
 assert.deepEqual([0,54,55,64,65,77,78,100].map(weight),[1,1,2,2,3,3,5,5]);
 assert.equal(money(priceFor(100,tariffFor({...p,vehicleClass:'hgv',fuel:'diesel'}))),'₹2.45');
 assert.equal(money(priceFor(100,tariffFor({...p,vehicleClass:'car',fuel:'ev'}))),'₹0.07');
 assert.equal(money(priceFor(100,tariffFor({...p,vehicleClass:'auto',fuel:'cng'}))),'₹0.16');
});
test('LPG or unsupported class/fuel stays unavailable; audited owner baseline allowed',()=>{
 assert.equal(tariffFor({...p,fuel:'lpg'}),null);assert.ok(compatibleFuels('car').includes('lpg'));
 assert.equal(priceFor(99,null),null);assert.equal(protestTotal(demoRide().impacts,'v4',null),null);
 const t=tariffFor({...p,fuel:'lpg',baseline:{expense:500,distanceKm:1000,period:'2026-01'}});assert.equal(t.source,'owner-reported');assert.equal(t.baseline,.5);
 assert.equal(tariffFor({...p,fuel:'lpg',baseline:{expense:500,distanceKm:0,period:'2026-01'}}),null);
});
test('legacy totals are unchanged and V4 reports distinguish scenario vs actual',()=>{
 const d=demoRide();assert.equal(protestTotal(d.impacts),260);assert.equal(protestTotal(d.impacts,'v3'),45);
 const r={...d,demo:false,pricingVersion:'v4',vehicleProfile:{...p,nickname:'private plate ABC'},tariff:tariffFor(p)};
 assert.match(report(r,false,false),/Illustrative impact value/);assert.match(report(r,false,false),/actual road-related loss not estimable/);
 assert.doesNotMatch(diagnosticReport(r),/private plate ABC|latitude|longitude/);assert.match(diagnosticReport(r),/episodeCount/);
});
const w={verticalPeak:14,verticalRms:4,horizontalRms:2,pulseMs:400,windowMs:1000,samples:50,stableMount:true,gpsValid:true};
const h={...demoRide().impacts[0],t:1000,speed:5,motionWindow:w,accuracy:3};
test('same GPS alone cannot merge raw triggers; overlap and speed evidence conservative grouping',()=>{
 assert.equal(groupImpacts([h,{...h,t:3000}]).length,2);
 assert.equal(groupImpacts([h,{...h,t:1700,motionWindow:undefined}]).length,2);
 assert.equal(groupImpacts([h,{...h,t:1700,speed:9}]).length,2);
 const g=groupImpacts([h,{...h,t:1700,score:99}]);assert.equal(g.length,1);assert.deepEqual(g[0].indices,[0,1]);assert.equal(g[0].representative.score,99);
 assert.equal(protestTotal([h,{...h,t:1700,score:99}],'v4',tariffFor(p)),priceFor(99,tariffFor(p)));
});
test('recurring candidates require two distinct completed real rides',()=>{
 const r={...demoRide(),demo:false,id:'r1',impacts:[h,h]};assert.equal(recurringCandidates([r]).length,0);
 assert.equal(recurringCandidates([r,{...r,id:'r2',interrupted:true}]).length,0);
 const c=recurringCandidates([r,{...r,id:'r2'}]);assert.equal(c.length,1);assert.equal(c[0].rideCount,2);assert.equal(c[0].roadLikeRideCount,0);
});
test('mounted route key only when fixed + position; fuel, vehicle and sensitivity separate',()=>{
 assert.equal(profileKey(p,'standard'),null);const a={...p,mount:'fixed',mountPosition:'handlebar'};
 assert.ok(profileKey(a,'standard'));assert.notEqual(profileKey(a,'standard'),profileKey(a,'sensitive'));assert.notEqual(profileKey(a,'standard'),profileKey({...a,fuel:'ev'},'standard'));
});
test('stop expense validation distinguishes omitted, invalid and reported amounts',()=>{
 assert.equal(validExpense(''),undefined);assert.equal(validExpense('0'),0);assert.equal(validExpense('250.50'),250.5);assert.equal(validExpense('-1'),null);assert.equal(validExpense('NaN'),null);
});
test('fuel station dataset accepts only bounded local licensed points and never guesses from empty data',()=>{
 const x=parsePoiData(JSON.stringify(sampleStations));assert.equal(x.stations.length,2);assert.equal(nearbyStations(null,h).length,0);assert.equal(nearbyStations(x,h).length,2);assert.equal(nearbyStations(x,{latitude:0,longitude:0}).length,0);
 assert.throws(()=>parsePoiData(JSON.stringify({...x,source:''})));assert.throws(()=>parsePoiData(JSON.stringify({...x,stations:[{...x.stations[0],latitude:200}]})));
});
test('manual V4 diagnostic report has nonidentifying tariff and stop metrics only',()=>{
 const d=demoRide();const r={...d,demo:false,pricingVersion:'v4',vehicleProfile:{...p,nickname:'PRIVATE-PLATE',model:'MY PRIVATE MODEL',mountPosition:'PRIVATE POSITION',baseline:{expense:100,distanceKm:500,period:'PRIVATE PERIOD'}},tariff:{...tariffFor(p),period:'PRIVATE PERIOD'},stops:[{reason:'puncture',startedAt:d.start+1000,endedAt:d.start+61000,expense:250}]};
 const raw=diagnosticReport(r),parsed=JSON.parse(raw);
 assert.equal(parsed.vehicleClass,'bike');assert.equal(parsed.fuel,'petrol');assert.equal(parsed.tariff.source,'CEEW-2025-table-5');assert.ok(parsed.illustrativeTotal>0);
 assert.deepEqual(parsed.stops,[{reason:'puncture',durationS:60,reportedExpense:250}]);assert.equal(parsed.impacts[0].episode,1);assert.equal(parsed.impacts[0].includedInIllustrativeTotal,true);
 assert.doesNotMatch(raw,/PRIVATE|vehicle-test-12345|latitude|longitude|startedAt|endedAt|setupKey|mountPosition|nickname|model|period/);
});

test('new profile intentionally has no assumed vehicle tariff',()=>{const p=newProfile('vehicle-other-12345');assert.equal(p.vehicleClass,'other');assert.equal(p.fuel,'other');assert.equal(tariffFor(p),null);});

test('distance scenario has continuous coverage and explicit inclusive boundaries',()=>{
 assert.deepEqual([1,4999.99,5000,5000.01,10000,10000.01,25000,25000.01,40000,40000.01,50000].map(distanceMultiplier),[50,50,50,20,20,15,15,10,10,5,5]);
 for(const invalid of [0,-1,NaN,Infinity])assert.equal(distanceMultiplier(invalid),null);
});
test('maintenance scenario rounds displayed parts, preserves impact tariff, and excludes fuel',()=>{
 const tariff=tariffFor(p);
 const b=maintenanceBreakdown(2190,1.302,tariff);
 assert.deepEqual(b,{version:'distance-multiplier-v1',normal:.68,impact:1.30,total:1.98,multiplier:50,adjusted:99});
 assert.equal(maintenanceBreakdown(2190,1.302,null),null);
 assert.equal(maintenanceBreakdown(2190,null,tariff),null);
 assert.equal(maintenanceBreakdown(0,1.302,tariff),null);
 assert.equal(maintenanceBreakdown(2190,0,tariff).adjusted,34);
 assert.equal(maintenanceBreakdown(2190,-1,tariff),null);
 assert.equal(maintenanceBreakdown(2190,1.302,{...tariff,baseline:NaN}),null);
});
test('new split appears in shared ride report, legacy and diagnostic formats unchanged',()=>{
 const d=demoRide(),ride={...d,demo:false,pricingVersion:'v4',distance:2190,tariff:tariffFor(p)};
 const raw=report(ride,false,false),total=protestTotal(ride.impacts,'v4',ride.tariff),b=maintenanceBreakdown(ride.distance,total,ride.tariff);
 assert.ok(raw.includes('Normal maintenance estimate: '+money(b.normal)));
 assert.ok(raw.includes('Illustrative impact value: '+money(b.impact)));
 assert.ok(raw.includes('Ride maintenance total: '+money(b.total)));
 assert.ok(raw.includes('Distance multiplier: ×50'));
 assert.ok(raw.includes('Adjusted illustrative value: '+money(b.adjusted)));
 assert.ok(raw.includes('Fuel excluded'));
 assert.doesNotMatch(raw,/12\.92|80\.19/);
 assert.match(report(ride,true,false),/தூரப் பெருக்கி: ×50/);
 assert.doesNotMatch(report({...ride,pricingVersion:'v3'},false,false),/Distance multiplier/);
 assert.match(report({...ride,tariff:null},false,false),/breakdown unavailable/);
 assert.equal(JSON.parse(diagnosticReport(ride)).illustrativeTotal,Number(total.toFixed(3)));
});
