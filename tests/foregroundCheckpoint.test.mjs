import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ForegroundCheckpoint,recoverCheckpoint,mergeRecoveredRide,MAX_FOREGROUND_IMPACTS} from '../src/foregroundCheckpoint.ts';
import {demoRide} from '../src/detector.ts';
const start=1700000000000;
const ride={...demoRide(),id:'ride-'+start,start,end:start+5000,demo:false,pricingVersion:'v4',impacts:[],stops:[{reason:'puncture',startedAt:start+1000}]};
function storage(){const s=new Map();return {getItem:async k=>s.get(k)??null,setItem:async(k,v)=>{s.set(k,v)},removeItem:async k=>s.delete(k)}}
test('local checkpoint recovery is interrupted, closes stop at checkpoint end',async()=>{
 const c=new ForegroundCheckpoint(storage());await c.write(ride);const r=await c.read();
 assert.equal(r.interrupted,true);assert.equal(r.stops[0].endedAt,ride.end);assert.equal(r.id,ride.id);assert.match(r.interruptionReason,/checkpoint recovered/);
 await c.clear();assert.equal(await c.read(),null);
});
test('completed history preserved if app stopped before checkpoint cleanup',()=>{
 const r=recoverCheckpoint(JSON.stringify({version:1,ride}));
 const complete={...ride,interrupted:false};const a=mergeRecoveredRide([complete],r);assert.equal(a.added,false);assert.equal(a.history[0].interrupted,false);
 const b=mergeRecoveredRide([],r);assert.equal(b.added,true);assert.equal(b.history[0].interrupted,true);
});
test('latest-only writes coalesce and clear after pending flush',async()=>{
 const s=storage(),original=s.setItem;let resume;const first=new Promise(r=>{resume=r});let writes=0;
 s.setItem=async(k,v)=>{if(++writes===1)await first;await original(k,v)};
 const c=new ForegroundCheckpoint(s);const one=c.write(ride);const two=c.write({...ride,end:start+6000});const three=c.write({...ride,end:start+7000});resume();
 await Promise.all([one,two,three]);assert.equal(writes,2);assert.equal((await c.read()).end,start+7000);await c.clear();assert.equal(await c.read(),null);
});
test('malformed, synthetic, oversized and invalid time checkpoints rejected',async()=>{
 assert.throws(()=>recoverCheckpoint('not json'));
 assert.throws(()=>recoverCheckpoint(JSON.stringify({version:1,ride:{...ride,end:start-1}})));
 assert.throws(()=>recoverCheckpoint(JSON.stringify({version:1,ride:{...ride,demo:true}})));
 const c=new ForegroundCheckpoint(storage());await assert.rejects(c.write({...ride,impacts:Array(MAX_FOREGROUND_IMPACTS+1).fill({})}));
});
test('local storage failure never reports successful save; retry can replace checkpoint',async()=>{
 const s=storage(),original=s.setItem;let fail=true;s.setItem=async(k,v)=>{if(fail){fail=false;throw Error('disk')}await original(k,v)};
 const c=new ForegroundCheckpoint(s);await assert.rejects(c.write(ride));assert.equal(await c.read(),null);await c.write(ride);assert.equal((await c.read()).id,ride.id);
});
