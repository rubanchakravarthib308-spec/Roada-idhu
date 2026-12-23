import { metres } from './rideInsights.ts';
export type FuelPoi={id:string;name:string;latitude:number;longitude:number;fuel:('petrol'|'diesel'|'cng'|'lpg'|'ev')[]};
export type LocalPoiData={source:string;license:string;stations:FuelPoi[]};
export function parsePoiData(raw:string):LocalPoiData{
 if(raw.length>150000)throw Error('Station dataset too large');
 const x=JSON.parse(raw);
 if(!x||typeof x.source!=='string'||!x.source.trim()||x.source.length>200||typeof x.license!=='string'||!x.license.trim()||x.license.length>200||!Array.isArray(x.stations)||x.stations.length>500)throw Error('Need source, license and up to 500 stations');
 const ids=new Set<string>();
 const stations=x.stations.map((s:any):FuelPoi=>{
  if(!s||typeof s.id!=='string'||!s.id||s.id.length>80||ids.has(s.id)||typeof s.name!=='string'||!s.name.trim()||s.name.length>100||!Number.isFinite(s.latitude)||Math.abs(s.latitude)>90||!Number.isFinite(s.longitude)||Math.abs(s.longitude)>180||!Array.isArray(s.fuel)||s.fuel.length>5||s.fuel.some((f:unknown)=>!['petrol','diesel','cng','lpg','ev'].includes(String(f))))throw Error('Invalid station record');
  ids.add(s.id);return {id:s.id,name:s.name,latitude:s.latitude,longitude:s.longitude,fuel:[...new Set(s.fuel)] as FuelPoi['fuel']};
 });
 return {source:x.source.trim(),license:x.license.trim(),stations};
}
export function nearbyStations(data:LocalPoiData|null,position:{latitude:number;longitude:number}|null,radiusKm=5):FuelPoi[]{
 if(!data||!position||!Number.isFinite(position.latitude)||!Number.isFinite(position.longitude))return [];
 return data.stations.map(s=>({s,d:metres(s,position)})).filter(x=>x.d<=radiusKm*1000).sort((a,b)=>a.d-b.d).slice(0,40).map(x=>x.s);
}
// Entirely synthetic; visible only on the expressly labelled sample ride.
export const sampleStations:LocalPoiData={source:'Synthetic demonstration, not real locations',license:'MIT',stations:[{id:'demo-1',name:'Sample petrol station',latitude:12.9204,longitude:80.1904,fuel:['petrol','diesel']},{id:'demo-2',name:'Sample EV charger',latitude:12.9214,longitude:80.1904,fuel:['ev']}]};
