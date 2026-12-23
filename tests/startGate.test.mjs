import assert from 'node:assert/strict';
import {test} from 'node:test';
import {startRideDecision} from '../src/startGate.ts';
test('permission dialog never silently starts background recorder',()=>{
 for(const state of ['active','inactive','background',null])assert.equal(startRideDecision(true,state),'retap');
});
test('existing grants require explicitly active app before native start',()=>{
 assert.equal(startRideDecision(false,'active'),'start');
 for(const state of ['inactive','background',null])assert.equal(startRideDecision(false,state),'not-active');
});
