import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Detector, verticalAcceleration, validFix, distanceMeters, demoRide, protestTotal, report } from '../src/detector.ts';
const fix=(t,speed=8,accuracy=10)=>({t,latitude:12.92,longitude:80.19,accuracy,speed});
function prime(d) { for(let t=0;t<4000;t+=20) assert.equal(d.process(t, .1,fix(t)),null); }
test('projects acceleration into gravity direction; stationary and horizontal movement rejected',()=>{
 assert.equal(verticalAcceleration({x:0,y:0,z:5},{x:0,y:0,z:14.81}),5);
 assert.equal(verticalAcceleration({x:5,y:0,z:0},{x:5,y:0,z:9.81}),0);
 assert.equal(verticalAcceleration({x:0,y:0,z:0},{x:0,y:0,z:0}),null);
});
test('sharp moving impact emits GPS-tagged unconfirmed event; debounce',()=>{
 const d=new Detector();prime(d);
 const e=d.process(4000,40,fix(4000));assert.ok(e);assert.equal(e.confirmed,false);
 assert.ok(e.score>0&&e.score<=100);assert.equal(d.process(4020,-40,fix(4020)),null);
});
test('stationary, unknown speed, stale and inaccurate GPS never geotag a jolt',()=>{
 for(const f of [fix(4000,0),fix(4000,null),fix(-2000),fix(4000,8,60),null]){
  const d=new Detector();prime(d);assert.equal(d.process(4000,40,f),null);
 }
});
test('location validation and distance',()=>{
 assert.ok(validFix(fix(1000),1100));assert.equal(validFix(fix(2000),1000),false);
 assert.equal(distanceMeters(fix(1000),fix(1000)),0);
 assert.ok(distanceMeters(fix(1000),{...fix(1000),latitude:12.921})>100);
});
test('out-of-order sensor samples ignored',()=>{const d=new Detector();prime(d);assert.equal(d.process(1000,99,fix(1000)),null);});
test('demo is synthetic, satire deterministic, no coordinate share in demo',()=>{
 const ride=demoRide();assert.equal(protestTotal(ride.impacts),260);
 assert.match(report(ride,false,true),/SYNTHETIC DEMO/);assert.doesNotMatch(report(ride,false,true),/12\.92/);
});
test('precise location is opt-in, even for a live ride',()=>{
 const ride={...demoRide(),demo:false};
 assert.doesNotMatch(report(ride,false,false),/12\.92/);
 assert.match(report(ride,false,true),/12\.92/);
});

test('sensitive trial detects a moderate synthetic pulse standard misses',()=>{
 const standard=new Detector(), sensitive=new Detector('sensitive');
 prime(standard);prime(sensitive);
 assert.equal(standard.process(4000,15,fix(4000)),null);
 assert.ok(sensitive.process(4000,15,fix(4000)));
});
test('sensitive trial preserves moving GPS gating and debounce',()=>{
 for(const f of [fix(4000,0),fix(4000,null),fix(-2000),fix(4000,8,60),null]){
  const d=new Detector('sensitive');prime(d);assert.equal(d.process(4000,40,f),null);
 }
 const d=new Detector('sensitive');prime(d);
 assert.ok(d.process(4000,15,fix(4000)));assert.equal(d.process(4020,-40,fix(4020)),null);
});
test('reports distinguish experimental sensitive ride from legacy standard',()=>{
 const ride={...demoRide(),demo:false};
 assert.match(report(ride,false,false),/Sensitivity: Standard/);
 assert.match(report({...ride,sensitivity:'sensitive'},false,false),/Sensitive \(experimental\)/);
});
test('diagnostic export omits exact trip coordinates, route and vehicle label',async()=>{
 const {diagnosticReport}=await import('../src/detector.ts');
 const ride={...demoRide(),demo:false,setupKey:'secret-vehicle',route:[fix(1000)],impacts:[{...demoRide().impacts[0],userCause:'road',cause:'unknown'}]};
 const text=diagnosticReport(ride);assert.doesNotMatch(text,/latitude|longitude|12\.92|secret-vehicle|setupKey/);
 assert.match(text,/observedCause/);assert.equal(JSON.parse(text).routePointCount,1);
});
test('new four price bands have explicit boundaries; existing saved totals unchanged',async()=>{
 const {impactPrice,tariffBand}=await import('../src/detector.ts');
 const item=demoRide().impacts[0];
 for(const [score,band,price] of [[0,'minor',5],[54,'minor',5],[55,'mid',10],[64,'mid',10],[65,'high',15],[77,'high',15],[78,'severe',25],[100,'severe',25]]){
   assert.equal(tariffBand(score),band);assert.equal(impactPrice({...item,score},'v3'),price);
 }
 assert.equal(protestTotal(demoRide().impacts),260);assert.equal(protestTotal(demoRide().impacts,'v3'),45);
});
test('GPS speed and age are recorded on new events and redacted diagnostics include km/h',async()=>{
 const {diagnosticReport}=await import('../src/detector.ts');
 const d=new Detector();prime(d);
 const event=d.process(4000,40,fix(3900,8));assert.ok(event);assert.equal(event.speed,8);assert.equal(event.gpsAgeMs,100);
 const ride={...demoRide(),demo:false,impacts:[event]};
 assert.equal(JSON.parse(diagnosticReport(ride)).impacts[0].gpsSpeedKmh,28.8);
 assert.match(report(ride,false,true),/28\.8 km\/h GPS/);
});
