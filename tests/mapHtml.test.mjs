import assert from 'node:assert/strict';
import {test} from 'node:test';
import vm from 'node:vm';
import {buildMapHtml} from '../src/mapHtml.ts';
test('local map document contains only inline scripts and restricted tile source',()=>{
 const html=buildMapHtml();
 assert.match(html,/Content-Security-Policy/);
 assert.match(html,/img-src https:\/\/tile\.openstreetmap\.org data:/);
 assert.doesNotMatch(html,/<script[^>]*src=/i);
 assert.match(html,/OpenStreetMap contributors/);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/ig)].map(m=>m[1]);
 assert.equal(scripts.length,2);
 for(const s of scripts)assert.doesNotThrow(()=>new vm.Script(s));
});
test('map does not load tiles before user-provided position, then plots mock route and candidate marker',()=>{
 const html=buildMapHtml(), script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/ig)][1][1];
 const calls={maps:0,tiles:0,markers:0,lines:0,circles:0};
 const stub=()=>({addTo(){return this},setLatLng(){return this},setRadius(){return this},clearLayers(){}});
 const map={setView(){return this},attributionControl:{setPrefix(){}},fitBounds(){},distance(){return 50},panTo(){}};
 const context={window:{},L:{map(){calls.maps++;return map},tileLayer(url,o){assert.equal(url,'https://tile.openstreetmap.org/{z}/{x}/{y}.png');assert.equal(o.keepBuffer,0);calls.tiles++;return stub()},circleMarker(){calls.markers++;return stub()},circle(){calls.circles++;return stub()},layerGroup:stub,polyline(){calls.lines++;return stub()},latLngBounds(){return {isValid(){return true}}}},Date};
 vm.runInNewContext(script,context);
 assert.equal(calls.tiles,0);
 context.window.roadaUpdate({position:null,route:[],impacts:[]});
 assert.equal(calls.tiles,0);
 const position={latitude:12.9,longitude:80.2,accuracy:10};
 context.window.roadaUpdate({position,route:[{...position,t:1000},{latitude:12.9003,longitude:80.2003,t:2000}],impacts:[{latitude:12.9002,longitude:80.2002,cause:'road-like'}],live:false});
 assert.equal(calls.maps,1);assert.equal(calls.tiles,1);assert.equal(calls.lines,1);assert.equal(calls.markers,2);assert.equal(calls.circles,1);
});
