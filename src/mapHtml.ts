import {leafletCSS,leafletJS} from './leafletInline.ts';
export const buildMapHtml=()=>`<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1,user-scalable=no">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src https://tile.openstreetmap.org data:; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'">
<style>${leafletCSS}\nhtml,body,#map{height:100%;width:100%;margin:0;background:#e9f0ed;font-family:system-ui,sans-serif} #map{height:100%}.leaflet-container{font-family:system-ui,sans-serif}.leaflet-control-zoom{border:0!important;border-radius:14px!important;overflow:hidden;box-shadow:0 2px 8px #0003!important}.leaflet-control-zoom a{width:34px!important;height:34px!important;line-height:34px!important}.leaflet-control-attribution{font-size:10px!important}</style></head>
<body><div id="map"></div><script>${leafletJS.replace(/<\/script/gi,'<\\/script')}</script><script>
let map, marker, uncertainty, pathLayer, pinLayer, first=true,lastCenter=null,lastPan=0,lastRouteKey='';
const valid=p=>p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;
const ll=p=>[p.latitude,p.longitude];
window.roadaUpdate=function(data){
 const point=valid(data.position)?data.position:null;const route=(data.route||[]).filter(valid);const pins=(data.impacts||[]).filter(valid);
 const center=point||route[0]||pins[0];if(!center)return;
 if(!map){
  map=L.map('map',{zoomControl:true,attributionControl:true,scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false}).setView(ll(center),17);
  map.attributionControl.setPrefix(false);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,minZoom:3,keepBuffer:0,updateWhenIdle:true,updateWhenZooming:false,attribution:'© OpenStreetMap contributors'}).addTo(map);
  pinLayer=L.layerGroup().addTo(map);pathLayer=L.layerGroup().addTo(map);
 }
 if(point){
  if(!marker){marker=L.circleMarker(ll(point),{radius:9,color:'white',weight:3,fillColor:'#007aff',fillOpacity:1}).addTo(map);}
  else marker.setLatLng(ll(point));
  if(Number.isFinite(point.accuracy)&&point.accuracy>0){
   if(!uncertainty)uncertainty=L.circle(ll(point),{radius:point.accuracy,color:'#007aff',weight:1,fillColor:'#007aff',fillOpacity:.13}).addTo(map);
   else uncertainty.setLatLng(ll(point)).setRadius(point.accuracy);
  }
  if(data.live&&Date.now()-lastPan>2500&&(!lastCenter||map.distance(lastCenter,ll(point))>40)){
   map.panTo(ll(point),{animate:false});lastCenter=ll(point);lastPan=Date.now();
  }
 }
 const routeKey=route.length+':'+(route[0]?.t||0)+':'+(route[route.length-1]?.t||0)+':'+pins.length;
 if(routeKey!==lastRouteKey){lastRouteKey=routeKey;pathLayer.clearLayers();pinLayer.clearLayers();
  let segment=[];const segments=[];
  for(const p of route){if(segment.length&&p.t-segment[segment.length-1].t>5000){if(segment.length>1)segments.push(segment.map(ll));segment=[];}segment.push(p);}if(segment.length>1)segments.push(segment.map(ll));
  for(const s of segments)L.polyline(s,{color:'#007aff',weight:5,opacity:.85}).addTo(pathLayer);
  for(const p of pins.slice(0,500))L.circleMarker(ll(p),{radius:6,color:'white',weight:2,fillColor:p.cause==='road-like'?'#ff453a':p.cause==='manoeuvre-like'?'#ff9f0a':'#8e8e93',fillOpacity:1}).addTo(pinLayer);
 }
 if(first){first=false;if(!data.live&&(route.length+pins.length)>1){const bounds=L.latLngBounds([...route,...pins].map(ll));if(bounds.isValid())map.fitBounds(bounds,{padding:[24,24],maxZoom:18});}}
};
</script></body></html>`;
