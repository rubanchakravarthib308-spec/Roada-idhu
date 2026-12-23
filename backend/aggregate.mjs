import {buildBetaReport,validateBetaReport} from '../src/manualReport.ts';
import {createHash} from 'node:crypto';
export function demoReports(now=Date.now()){
 const day=new Date(now).toISOString().slice(0,10), t=Date.parse(day+'T08:00:00Z');
 const make=(id,vehicleClass,fuel,offset,who,score)=>{
  const route=[{t,latitude:0.01,longitude:0.01,accuracy:5,speed:6},{t:t+60000,latitude:0.012,longitude:0.012,accuracy:5,speed:6},{t:t+120000,latitude:0.014,longitude:0.014,accuracy:5,speed:6}];
  const hit={t:t+62000,score,acceleration:8,jerk:110,latitude:0.012+offset,longitude:0.012,accuracy:5,speed:6,gpsAgeMs:200,cause:'road-like',confirmed:false};
  const ride={id:'ride-'+t,start:t,end:t+130000,distance:500,demo:false,pricingVersion:'v4',sensitivity:'standard',route,impacts:[hit,{...hit,t:t+72000,score:45,latitude:0.0122,longitude:0.0123,cause:'unknown'}],stops:who==='tester2'?[{reason:'puncture',startedAt:t+90000,endedAt:t+110000,expense:120}]:[]};
  const p=buildBetaReport(ride,{vehicleId:'vehicle-'+who+'-fixture',vehicleClass,fuel,mount:'fixed',illustrativeTotal:0.12},{enabled:true,impactLocations:true,fullRoute:false},'trip-'+id.padStart(32,'0'));
  return {tester_id:who,trip_id:p.tripId,received_at:new Date(now).toISOString(),expires_at:new Date(now+86400_000).toISOString(),report:p};
 };
 return [make('1','bike','petrol',.00001,'tester1',85),make('2','car','ev',.00002,'tester2',74),make('3','bike','petrol',.00002,'tester1',61)];
}
function coordKey(p,grid=.00025){return Math.floor(p.lat/grid)+':'+Math.floor(p.lon/grid)}
const round=(n,d=2)=>Number(n.toFixed(d));
const validDay=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s);
export function aggregate(rows,filters={},demo=false){
 const {from,to,vehicleClass,fuel}=filters;
 if((from&&!validDay(from))||(to&&!validDay(to))||(from&&to&&from>to))throw Error('Invalid date range');
 const visible=rows.filter(({report:r})=>(!from||(r.day!==null&&r.day>=from))&&(!to||(r.day!==null&&r.day<=to))&&(!vehicleClass||r.vehicleClass===vehicleClass)&&(!fuel||r.fuel===fuel));
 const testers=new Set(),vehicles=new Set(),clusters=new Map(),daily=new Map(),stopReasons={},categories={};
 const bands={minor:0,mid:0,high:0,severe:0},causes={'road-like':0,'manoeuvre-like':0,unknown:0};let distanceM=0,events=0,episodes=0,episodeRides=0,confirmed=0,locationCount=0,speedS=0,speedN=0,accuracyS=0,accuracyN=0,illustrativeTotal=0,pricedRides=0,reportedExpense=0,expenseCount=0,stopSeconds=0,lastSync=null,routeRideCount=0;
 for(const row of visible){
  const r=row.report;const trip=row.tester_id+':'+row.trip_id;
  testers.add(row.tester_id);if(r.vehicleId)vehicles.add(row.tester_id+':'+r.vehicleId);distanceM+=r.distanceM;routeRideCount+=r.routePointCount>0?1:0;
  lastSync=lastSync===null||row.received_at>lastSync?row.received_at:lastSync;
  if(r.illustrativeTotal!==null){illustrativeTotal+=r.illustrativeTotal;pricedRides++}if(Number.isInteger(r.episodeCount)){episodes+=r.episodeCount;episodeRides++}
  const dayKey=r.day??'Not supplied';const d=daily.get(dayKey)??{day:dayKey,rides:0,impacts:0,km:0};d.rides++;d.km+=r.distanceM/1000;d.impacts+=r.impacts.length;daily.set(dayKey,d);
  const label=r.vehicleClass+' / '+r.fuel;categories[label]=(categories[label]??0)+1;
  for(const h of r.impacts){
   events++;bands[h.band]=(bands[h.band]??0)+1;causes[h.cause]=(causes[h.cause]??0)+1;confirmed+=h.confirmed?1:0;
   if(h.speedKmh!==null){speedS+=h.speedKmh;speedN++}
   if(Number.isFinite(h.accuracyM)){accuracyS+=h.accuracyM;accuracyN++}
   if(h.point){
    locationCount++;const k=coordKey(h.point);let c=clusters.get(k);if(!c){c={latS:0,lonS:0,n:0,road:0,unknown:0,confirmed:0,accuracy:0,trips:new Set(),testers:new Set(),vehicles:new Set(),roadTrips:new Set(),roadTesters:new Set(),first:r.day,last:r.day};clusters.set(k,c)}
    c.n++;c.latS+=h.point.lat;c.lonS+=h.point.lon;c.accuracy=Math.max(c.accuracy,h.point.accuracyM);c.trips.add(trip);c.testers.add(row.tester_id);if(r.vehicleId)c.vehicles.add(row.tester_id+':'+r.vehicleId);
    if(h.cause==='road-like'){c.road++;c.roadTrips.add(trip);c.roadTesters.add(row.tester_id)}else if(h.cause==='unknown')c.unknown++;
    if(h.confirmed)c.confirmed++;if(r.day<c.first)c.first=r.day;if(r.day>c.last)c.last=r.day;
   }
  }
  for(const s of r.stops){stopReasons[s.reason]=(stopReasons[s.reason]??0)+1;stopSeconds+=s.durationS;if(s.reportedExpense!==null){reportedExpense+=s.reportedExpense;expenseCount++}}
 }
 // These are coarse grid cells, not map-matched road segments. Boundary splits are expected;
 // require distinct tester road-like reports before calling a cell a recurrent candidate.
 const points=[...clusters.values()].map(c=>({lat:round(c.latS/c.n,4),lon:round(c.lonS/c.n,4),candidateCount:c.n,roadLike:c.road,unknown:c.unknown,observerConfirmed:c.confirmed,distinctTrips:c.trips.size,distinctTesters:c.testers.size,distinctVehicles:c.vehicles.size,repeatedRoadCandidate:c.roadTrips.size>=2&&c.roadTesters.size>=2,accuracyM:Math.max(30,c.accuracy),first:c.first,last:c.last})).sort((a,b)=>Number(b.repeatedRoadCandidate)-Number(a.repeatedRoadCandidate)||b.candidateCount-a.candidateCount);
 return{demo,filters:{from:from??null,to:to??null,vehicleClass:vehicleClass??null,fuel:fuel??null},rides:visible.length,testers:testers.size,vehicles:vehicles.size,distanceKm:round(distanceM/1000,3),candidateEvents:events,candidateEpisodes:episodeRides?episodes:null,episodeRides,eventsPerKm:distanceM>0?round(events/(distanceM/1000)):null,confirmed,causes,bands,locationCount,locationCoverage:events?round(100*locationCount/events):null,routeRideCount,gpsAccuracyMeanM:accuracyN?round(accuracyS/accuracyN):null,gpsSpeedMeanKmh:speedN?round(speedS/speedN):null,pricedRides,illustrativeTotal:pricedRides?round(illustrativeTotal):null,reportedExpense:expenseCount?round(reportedExpense):null,expenseCount,stopMinutes:round(stopSeconds/60),stopReasons,categories,daily:[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(d=>({...d,km:round(d.km,3)})),clusters:points.slice(0,1500),clusterCount:points.length,lastSync};
}
export function aggregateExport(a){const {clusters,...rest}=a;return {...rest,clusters:clusters.map(({lat,lon,...c})=>c),exportNote:'Non-identifying summary only; rounded GPS locations and raw routes omitted. Small beta counts are not traffic totals.'}}

/** Explicit owner-controlled file import. No external transmission; no inferred tester identities. */
function diagnosticRow(v,now){
 if(v.demo!==false||v.interrupted===true||typeof v.distanceM!=='number'||!Number.isFinite(v.distanceM)||v.distanceM<0||v.distanceM>500000||!Array.isArray(v.impacts)||v.impacts.length>1000)throw Error('Invalid or incomplete real ride diagnostic');
 // Existing app diagnostics deliberately omit date, category, fuel, vehicle ID, coordinates and grouped price total. Never infer them.
 const allowed=['schema','demo','pricingVersion','sensitivity','mount','calibration','episodeCount','stableMount','interrupted','distanceM','sampleCount','droppedSamples','gpsRejectedCandidateSamples','routePointCount','impacts','vehicleClass','fuel','tariff','illustrativeTotal','stops'];
 if(Object.keys(v).some(k=>!allowed.includes(k)))throw Error('Unexpected diagnostic fields');
 const hitFields=['index','offsetS','severity','score','price','verticalAcceleration','jerk','accuracyM','gpsSpeedKmh','gpsAgeMs','autoCause','observedCause','confirmed','motionWindow','episode','includedInIllustrativeTotal'];
 const impacts=v.impacts.map(h=>{if(!h||typeof h!=='object'||Object.keys(h).some(k=>!hitFields.includes(k))||!Number.isFinite(h.score)||h.score<0||h.score>100)throw Error('Invalid diagnostic event');
  const band=h.score<55?'minor':h.score<65?'mid':h.score<78?'high':'severe';
  return{band,cause:['road-like','manoeuvre-like','unknown'].includes(h.autoCause)?h.autoCause:'unknown',confirmed:h.confirmed===true,accuracyM:Number.isFinite(h.accuracyM)&&h.accuracyM>0&&h.accuracyM<=25?h.accuracyM:null,speedKmh:Number.isFinite(h.gpsSpeedKmh)&&h.gpsSpeedKmh>=0&&h.gpsSpeedKmh<=300?h.gpsSpeedKmh:null};});
 const vehicleClass=['bike','scooter','auto','car','suv','taxi','lgv','mgv','hgv','bus','other'].includes(v.vehicleClass)?v.vehicleClass:'unknown';
 const fuel=['petrol','diesel','ev','cng','lpg','hybrid','other'].includes(v.fuel)?v.fuel:'unknown';
 const illustrativeTotal=v.pricingVersion==='v4'&&Number.isFinite(v.illustrativeTotal)&&v.illustrativeTotal>=0&&v.illustrativeTotal<=100000?v.illustrativeTotal:null;
 const episodeCount=Number.isInteger(v.episodeCount)&&v.episodeCount>=0&&v.episodeCount<=impacts.length?v.episodeCount:null;
 const stops=(v.stops??[]);if(!Array.isArray(stops)||stops.length>100)throw Error('Invalid diagnostic stops');
 const safeStops=stops.map(s=>{if(!s||typeof s!=='object'||Object.keys(s).some(k=>!['reason','durationS','reportedExpense'].includes(k))||!['normal','traffic','fuel','puncture','breakdown','incident','rest','other','prefer-not'].includes(s.reason)||!Number.isFinite(s.durationS)||s.durationS<0||s.durationS>14400||(s.reportedExpense!=null&&(!Number.isFinite(s.reportedExpense)||s.reportedExpense<0||s.reportedExpense>10000000)))throw Error('Invalid diagnostic stop');return{reason:s.reason,durationS:s.durationS,reportedExpense:s.reportedExpense??null}});
 // Hash only a compact local redacted projection for replay dedup. No raw private payload held by server.
 const identity={distanceM:v.distanceM,pricingVersion:v.pricingVersion??null,impacts,episodeCount,vehicleClass,fuel,illustrativeTotal,stops:safeStops,sampleCount:Number.isFinite(v.sampleCount)?v.sampleCount:null};
 const tripId='diagnostic-'+createHash('sha256').update(JSON.stringify(identity)).digest('hex').slice(0,32);
 return {tester_id:'local-manual-source',trip_id:tripId,received_at:new Date(now).toISOString(),report:{tripId,vehicleId:null,vehicleClass,fuel,day:null,distanceM:v.distanceM,routePointCount:Number.isFinite(v.routePointCount)?v.routePointCount:0,illustrativeTotal,impacts,stops:safeStops,episodeCount,dateUnknown:true}};
}
export function manualRows(values,now=Date.now()){
 const rows=new Map();
 for(const value of values.flatMap(v=>Array.isArray(v)?v:[v])){
  if(value&&value.schema==='roada-diagnostic-v1'){const row=diagnosticRow(value,now);if(!rows.has(row.trip_id))rows.set(row.trip_id,row);continue}
  validateBetaReport(value,{enabled:true,impactLocations:true,fullRoute:true});
  const epoch=Date.parse(value.day+'T00:00:00Z');
  if(epoch<now-31*86400_000||epoch>now+2*86400_000)continue;
  if(!rows.has(value.tripId))rows.set(value.tripId,{tester_id:'local-manual-source',trip_id:value.tripId,report:value,received_at:new Date(now).toISOString(),expires_at:new Date(epoch+31*86400_000).toISOString()})
 }
 return [...rows.values()];
}

