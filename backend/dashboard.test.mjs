import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBetaReport,validateBetaReport,DEFAULT_TELEMETRY_CONSENT} from '../src/manualReport.ts';
import {aggregate,aggregateExport,demoReports,manualRows} from './aggregate.mjs';
import {createServer,demoProvider} from './server.mjs';
const goodConsent={enabled:true,impactLocations:true,fullRoute:true};
const noGps={enabled:true,impactLocations:false,fullRoute:false};
const base=Date.now()-300000;
const route=[{t:base,latitude:0.01,longitude:.01,accuracy:5,speed:4},{t:base+100000,latitude:0.012,longitude:.012,accuracy:5,speed:4},{t:base+200000,latitude:.014,longitude:.014,accuracy:5,speed:4}];
const hit={t:base+100000,score:80,acceleration:6,jerk:70,latitude:0.012001,longitude:.012002,accuracy:4,speed:5,confirmed:false,cause:'road-like',motionWindow:{verticalPeak:10,verticalRms:3,horizontalRms:1,pulseMs:130,windowMs:1000,samples:50,peakGyroRadS:.5,gpsValid:true,stableMount:true}};
const ride={id:'ride-'+base,start:base,end:base+250000,distance:650,demo:false,pricingVersion:'v4',route,impacts:[hit,{...hit,t:base+3000,latitude:route[0].latitude,longitude:route[0].longitude}],stops:[{reason:'puncture',startedAt:base+150000,endedAt:base+160000,expense:90,note:'do not upload'}],secret:'private'};
const profile={vehicleId:'vehicle-random-fake',vehicleClass:'bike',fuel:'petrol',mount:'fixed',illustrativeTotal:.08,nickname:'secret registration'};
test('redaction, opaque trip ID, independent location choices, no demo/interrupted upload',()=>{
 const p=buildBetaReport(ride,profile,goodConsent);validateBetaReport(p,goodConsent);
 assert.match(p.tripId,/^trip-[a-f0-9]{32}$/);assert.ok(!JSON.stringify(p).includes(String(base)));assert.ok(!JSON.stringify(p).includes('secret'));
 assert.equal(p.impacts[0].point.lat,.012);assert.equal(p.impacts[0].point.accuracyM,15);assert.equal(p.impacts[1].point,undefined);assert.equal(p.route.length,1);
 const no=buildBetaReport(ride,profile,noGps);assert.ok(!('route'in no));assert.ok(no.impacts.every(x=>!('point'in x)));
 assert.ok(!('route'in buildBetaReport(ride,profile,{...goodConsent,fullRoute:false})));
 assert.ok(buildBetaReport(ride,profile,{...goodConsent,impactLocations:false}).impacts.every(x=>!x.point));
 assert.equal(buildBetaReport({...ride,demo:true},profile,goodConsent),null);assert.equal(buildBetaReport({...ride,interrupted:true},profile,goodConsent),null);
 assert.equal(buildBetaReport(ride,profile,DEFAULT_TELEMETRY_CONSENT),null);
 assert.ok(buildBetaReport({...ride,route:undefined},profile,goodConsent).impacts.every(x=>!x.point));
 assert.throws(()=>validateBetaReport({...p,registration:'x'},goodConsent));const bad=structuredClone(p);bad.impacts[0].motion.private='test';assert.throws(()=>validateBetaReport(bad,goodConsent));
 assert.throws(()=>validateBetaReport(p,noGps));const duplicate=structuredClone(p);duplicate.impacts[1].id=duplicate.impacts[0].id;assert.throws(()=>validateBetaReport(duplicate,goodConsent));
});
test('dashboard aggregate filters, dedup distinct traversals, separate money and redacted export',()=>{
 const data=demoReports();const a=aggregate(data,{},true);assert.equal(a.rides,3);assert.equal(a.testers,2);assert.equal(a.vehicles,2);assert.equal(a.candidateEvents,6);assert.equal(a.causes.unknown,3);assert.equal(a.illustrativeTotal,.36);assert.equal(a.reportedExpense,120);assert.equal(a.clusters.filter(c=>c.repeatedRoadCandidate).length,1);
 assert.equal(aggregate(data,{fuel:'ev'}).rides,1);assert.equal(aggregate(data,{vehicleClass:'bike'}).testers,1);assert.equal(aggregate([],{}).eventsPerKm,null);
 const ex=aggregateExport(a);assert.ok(!('lat'in ex.clusters[0]));assert.ok(!JSON.stringify(ex).includes('tester1'));assert.ok(!JSON.stringify(ex).includes('vehicle-tester'));
});
test('HTTP owner sign-in, no unauthorized summary/export, filter and logout',async()=>{
 const server=createServer(demoProvider({password:'test-only-password'}));await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
 const url='http://127.0.0.1:'+server.address().port;
 assert.equal((await fetch(url+'/api/summary')).status,401);assert.equal((await fetch(url+'/api/export')).status,401);
 assert.equal((await fetch(url+'/api/login',{method:'POST',body:JSON.stringify({email:'owner-demo',password:'wrong'})})).status,401);
 assert.equal((await fetch(url+'/api/login',{method:'POST',headers:{Origin:'http://evil.invalid'},body:'{}'})).status,403);
 const login=await fetch(url+'/api/login',{method:'POST',body:JSON.stringify({email:'owner-demo',password:'test-only-password'})});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];
 const summary=await fetch(url+'/api/summary?fuel=ev',{headers:{Cookie:cookie}});assert.equal(summary.status,200);assert.equal((await summary.json()).rides,1);
 const exported=await fetch(url+'/api/export',{headers:{Cookie:cookie}});assert.equal(exported.status,200);assert.ok(!(await exported.json()).clusters.some(c=>'lat'in c));
 assert.equal((await fetch(url+'/api/logout',{method:'POST',headers:{Cookie:cookie},body:'{}'})).status,200);assert.equal((await fetch(url+'/api/summary',{headers:{Cookie:cookie}})).status,401)
 }finally{await new Promise(r=>server.close(r))}
});

test('manual local import validates schema, deduplicates and does not invent independent testers',()=>{
 const report=demoReports()[0].report,second=demoReports()[1].report;const rows=manualRows([report,report,second]);assert.equal(rows.length,2);assert.equal(aggregate(rows).testers,1);assert.throws(()=>manualRows([{...report,plate:'private'}]));
});

test('existing diagnostic-v1 manual input: no guessed date, GPS, vehicle, or grouped amount',()=>{
 const diag={schema:'roada-diagnostic-v1',demo:false,pricingVersion:'v4',distanceM:1233,routePointCount:250,impacts:[{index:1,score:90,autoCause:'unknown',gpsSpeedKmh:20,accuracyM:2,price:0.08,confirmed:false}],episodeCount:1,mount:'unknown'};
 const rows=manualRows([diag,diag]);assert.equal(rows.length,1);const s=aggregate(rows);assert.equal(s.rides,1);assert.equal(s.candidateEvents,1);assert.equal(s.vehicles,0);assert.equal(s.illustrativeTotal,null);assert.equal(s.locationCount,0);assert.equal(s.daily[0].day,'Not supplied');assert.equal(aggregate(rows,{from:'2020-01-01'}).rides,0);assert.throws(()=>manualRows([{...diag,plate:'private'}]));
});

test('new V4 diagnostic metadata retains category, grouped scenario and stop costs, not identity',()=>{
 const diag={schema:'roada-diagnostic-v1',demo:false,pricingVersion:'v4',vehicleClass:'bike',fuel:'ev',mount:'fixed',tariff:{version:'v4',baseline:.22,source:'CEEW-2025-table-5',referenceDate:'2025-06',extraShare:.25,pointsPerKm:5},illustrativeTotal:.055,stops:[{reason:'puncture',durationS:120,reportedExpense:150}],distanceM:1000,episodeCount:1,impacts:[{index:1,episode:1,includedInIllustrativeTotal:true,score:90,autoCause:'unknown',accuracyM:2}]};
 const s=aggregate(manualRows([diag]));assert.equal(s.categories['bike / ev'],1);assert.equal(s.candidateEpisodes,1);assert.equal(s.illustrativeTotal,.06);assert.equal(s.reportedExpense,150);assert.equal(s.stopMinutes,2);assert.equal(s.vehicles,0);assert.equal(s.locationCount,0);
 assert.equal(aggregate(manualRows([{...diag,pricingVersion:'v3',illustrativeTotal:515}])).illustrativeTotal,null);assert.throws(()=>manualRows([{...diag,stops:[{reason:'fuel',durationS:10,note:'private'}]}]));
});

