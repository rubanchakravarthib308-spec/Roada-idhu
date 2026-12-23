// Local owner-selected report format only. No network, background collection, or upload queue.
// Explicitly select fields; do not serialise Ride or VehicleProfile directly.
export type TelemetryConsent={enabled:boolean;impactLocations:boolean;fullRoute:boolean};
export const DEFAULT_TELEMETRY_CONSENT:TelemetryConsent={enabled:false,impactLocations:false,fullRoute:false};
export type TelemetryProfile={vehicleId:string;vehicleClass:string;fuel:string;mount:string;illustrativeTotal?:number|null};
type Point={t:number;latitude:number;longitude:number;accuracy:number;speed:number|null};
type Hit={t:number;score:number;acceleration:number;jerk:number;latitude:number;longitude:number;accuracy:number;speed?:number|null;gpsAgeMs?:number;cause?:string;userCause?:string;confirmed?:boolean;motionWindow?:{verticalPeak:number;verticalRms:number;horizontalRms:number;pulseMs:number;windowMs:number;samples:number;stableMount:boolean;gpsValid:boolean;peakGyroRadS?:number;speedDeltaMs?:number;bearingDeltaDeg?:number}};
export type TelemetryRide={id:string;start:number;end:number;distance:number;demo:boolean;interrupted?:boolean;sensitivity?:string;impacts:Hit[];route?:Point[];routeTruncated?:boolean;stableMount?:boolean;samples?:number;dropped?:number;gpsRejected?:number;pricingVersion?:string;stops?:readonly {reason:string;startedAt:number;endedAt?:number|null;expense?:number|null}[]};
type SharedPoint={lat:number;lon:number;accuracyM:number};
type SharedImpact={id:string;offsetS:number;band:string;score:number;verticalAcceleration:number;jerk:number;accuracyM:number;speedKmh:number|null;gpsAgeMs:number|null;cause:string;observedCause:string|null;confirmed:boolean;motion:{verticalPeak:number;verticalRms:number;horizontalRms:number;pulseMs:number;windowMs:number;samples:number;peakGyroRadS:number|null;speedDeltaMs:number|null;bearingDeltaDeg:number|null}|null;point?:SharedPoint};
type SharedStop={reason:string;durationS:number;reportedExpense:number|null};
export type BetaReport={
 schema:'roada-beta-v1'; appVersion:'0.4.0'; consentVersion:1; tripId:string; vehicleId:string; vehicleClass:string; fuel:string; mount:string; day:string; sensitivity:'standard'|'sensitive';
 distanceM:number;durationS:number;sampleCount:number|null;droppedSamples:number|null;gpsRejected:number|null;routePointCount:number;pricingVersion:string;
 illustrativeTotal:number|null;impacts:SharedImpact[];stops:SharedStop[];route?:SharedPoint[];
};
const MAX_REPORT_BYTES=262144, MAX_EVENTS=1000, MAX_ROUTE=2000, MAX_STOPS=100;
const END_TRIM=100; // metres, additionally round ~11m; never infer anonymity
const vehicleClasses=['bike','motorcycle','scooter','auto','car','suv','taxi','truck','light-goods','medium-truck','heavy-truck','lgv','mgv','hgv','bus','other'];
const fuels=['petrol','diesel','ev','electric','cng','lpg','hybrid','other','unknown','lng'];
const mounts=['fixed','secured','handheld','handheld-passenger','passenger','unknown','loose','other'];
const stopReasons=['fuel','puncture','flat-tyre','breakdown','traffic','rest','normal','normal-stop','incident','other','prefer-not-to-say'];
const causes=['road-like','manoeuvre-like','unknown'];
const observed=['road','speed-breaker','manoeuvre','unknown'];
const bands=['minor','mid','high','severe'];
const round=(n:number,d=3)=>Number(n.toFixed(d));
function finite(v:unknown,min:number,max:number):v is number{return typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max}
function number(v:unknown,min:number,max:number,name:string):number{if(!finite(v,min,max))throw new Error('Invalid '+name);return v}
function optional(v:unknown,min:number,max:number):number|null{return finite(v,min,max)?round(v):null}
function bounded(v:unknown,min:number,max:number):number{return finite(v,min,max)?round(v):0}
function normalized(v:unknown,options:readonly string[],fallback:string):string{const n=typeof v==='string'?v.trim().toLowerCase().replace(/[_ ]+/g,'-'):'';return options.includes(n)?n:fallback}
function id(v:unknown,name:string,pattern:RegExp):string{if(typeof v!=='string'||!pattern.test(v))throw new Error('Invalid '+name);return v}
const tripPattern=/^trip-[a-f0-9]{32}$/;
// Non-secret opaque IDs; security comes from auth UID and RLS, not ID randomness.
const newTripId=()=> 'trip-'+Array.from({length:8},()=>Math.floor(Math.random()*65536).toString(16).padStart(4,'0')).join('');
const vehiclePattern=/^(?:vehicle|veh|profile)-[a-zA-Z0-9-]{8,80}$/;
function isObject(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==='object'&&!Array.isArray(v)}
function exact(v:unknown,required:string[],optionalKeys:string[]=[]):Record<string,unknown>{
 if(!isObject(v)||!required.every(k=>Object.prototype.hasOwnProperty.call(v,k))||Object.keys(v).some(k=>!required.includes(k)&&!optionalKeys.includes(k)))throw new Error('Invalid telemetry fields');
 return v;
}
function choice(v:unknown,choices:readonly string[],name:string){if(typeof v!=='string'||!choices.includes(v))throw new Error('Invalid '+name)}
function nullable(v:unknown,min:number,max:number,name:string){if(v!==null)number(v,min,max,name)}
function near(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number}){
 const r=Math.PI/180;const p=Math.sin((b.latitude-a.latitude)*r/2)**2+Math.cos(a.latitude*r)*Math.cos(b.latitude*r)*Math.sin((b.longitude-a.longitude)*r/2)**2;
 return 6371000*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,p))));
}
function validPoint(p:{latitude:number;longitude:number;accuracy:number}){return finite(p.latitude,-90,90)&&finite(p.longitude,-180,180)&&finite(p.accuracy,.1,25)}
function sharePoint(p:{latitude:number;longitude:number;accuracy:number},ends:{first:Point;last:Point}|null):SharedPoint|undefined{
 if(!ends||!validPoint(p)||near(p,ends.first)<=END_TRIM+20||near(p,ends.last)<=END_TRIM+20)return;
 return {lat:round(p.latitude,4),lon:round(p.longitude,4),accuracyM:Math.max(15,Math.round(p.accuracy))};
}
function dayIsValid(s:unknown):boolean{return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s}
function band(score:number){return score<55?'minor':score<65?'mid':score<78?'high':'severe'}
function pointValid(v:unknown){const o=exact(v,['lat','lon','accuracyM']);number(o.lat,-90,90,'lat');number(o.lon,-180,180,'lon');number(o.accuracyM,15,25,'accuracyM');if(round(o.lat as number,4)!==o.lat||round(o.lon as number,4)!==o.lon)throw new Error('Unrounded location')}
function sanitizeConsent(s:TelemetryConsent):TelemetryConsent{
 const enabled=s.enabled===true;return{enabled,impactLocations:enabled&&s.impactLocations===true,fullRoute:enabled&&s.fullRoute===true};
}
/** Strict validator used by local server and client. Supabase RPC repeats field allowlists/ranges. */
export function validateBetaReport(value:unknown,consent:TelemetryConsent):asserts value is BetaReport{
 if(!consent.enabled)throw new Error('Telemetry not consented');
 // UTF-8 is ASCII by shape except no arbitrary strings. Reject large raw payload too.
 if(JSON.stringify(value).length>MAX_REPORT_BYTES)throw new Error('Telemetry report too large');
 const o=exact(value,['schema','appVersion','consentVersion','tripId','vehicleId','vehicleClass','fuel','mount','day','sensitivity','distanceM','durationS','sampleCount','droppedSamples','gpsRejected','routePointCount','pricingVersion','illustrativeTotal','impacts','stops'],['route']);
 if(o.schema!=='roada-beta-v1'||o.appVersion!=='0.4.0'||o.consentVersion!==1)throw new Error('Unsupported schema');
 id(o.tripId,'tripId',tripPattern);id(o.vehicleId,'vehicleId',vehiclePattern);choice(o.vehicleClass,vehicleClasses,'vehicleClass');choice(o.fuel,fuels,'fuel');choice(o.mount,mounts,'mount');
 if(!dayIsValid(o.day))throw new Error('Invalid day');
 choice(o.sensitivity,['standard','sensitive'],'sensitivity');number(o.distanceM,0,500_000,'distance');const seconds=number(o.durationS,0,14400,'duration');
 nullable(o.sampleCount,0,1_000_000,'sampleCount');nullable(o.droppedSamples,0,1_000_000,'droppedSamples');nullable(o.gpsRejected,0,1_000_000,'gpsRejected');number(o.routePointCount,0,4000,'routePointCount');
 if(o.pricingVersion!=='v4')throw new Error('Not a V4 completed ride');
 nullable(o.illustrativeTotal,0,100_000,'illustrativeTotal');
 if(!Array.isArray(o.impacts)||o.impacts.length>MAX_EVENTS)throw new Error('Too many impacts');
 const ids=new Set<string>();
 for(const v of o.impacts){
  const h=exact(v,['id','offsetS','band','score','verticalAcceleration','jerk','accuracyM','speedKmh','gpsAgeMs','cause','observedCause','confirmed','motion'],['point']);
  const hid=id(h.id,'event id',/^[1-9][0-9]{0,3}$/);if(ids.has(hid))throw new Error('Duplicate impact ID');ids.add(hid);
  number(h.offsetS,0,seconds,'offsetS');const score=number(h.score,0,100,'score');if(h.band!==band(score))throw new Error('Severity mismatch');
  number(h.verticalAcceleration,-300,300,'acceleration');number(h.jerk,-100_000,100_000,'jerk');number(h.accuracyM,.1,25,'accuracy');
  nullable(h.speedKmh,0,300,'speed');nullable(h.gpsAgeMs,0,5000,'gpsAge');choice(h.cause,causes,'cause');
  if(h.observedCause!==null)choice(h.observedCause,observed,'observedCause');
  if(typeof h.confirmed!=='boolean')throw new Error('Invalid confirmation');
  if(h.motion!==null){const m=exact(h.motion,['verticalPeak','verticalRms','horizontalRms','pulseMs','windowMs','samples','peakGyroRadS','speedDeltaMs','bearingDeltaDeg']);
   number(m.verticalPeak,0,300,'verticalPeak');number(m.verticalRms,0,300,'verticalRms');number(m.horizontalRms,0,300,'horizontalRms');number(m.pulseMs,0,5000,'pulseMs');number(m.windowMs,0,5000,'windowMs');number(m.samples,0,1000,'motion samples');nullable(m.peakGyroRadS,0,100,'gyro');nullable(m.speedDeltaMs,-100,100,'speed delta');nullable(m.bearingDeltaDeg,0,360,'bearing delta');}
  if(h.point!==undefined){if(!consent.impactLocations)throw new Error('No impact location consent');pointValid(h.point)}
 }
 if(!Array.isArray(o.stops)||o.stops.length>MAX_STOPS)throw new Error('Too many stops');
 for(const v of o.stops){const s=exact(v,['reason','durationS','reportedExpense']);choice(s.reason,stopReasons,'stop reason');number(s.durationS,0,seconds,'stop duration');nullable(s.reportedExpense,0,1_000_000,'reportedExpense')}
 if(o.route!==undefined){if(!consent.fullRoute||!Array.isArray(o.route)||o.route.length>MAX_ROUTE)throw new Error('No route consent or route too large');for(const p of o.route)pointValid(p)}
}
/** Preserve no private profile fields, descriptions, registration, timestamps, raw sensor stream. */
export function buildBetaReport(ride:TelemetryRide,profile:TelemetryProfile,consent:TelemetryConsent,opaqueTripId=newTripId()):BetaReport|null{
 if(!consent.enabled||ride.demo||ride.interrupted||ride.pricingVersion!=='v4')return null;
 const seconds=number(Math.round((ride.end-ride.start)/1000),0,14400,'duration');
 const path=ride.route?.filter(validPoint)??[];
 const ends=!ride.routeTruncated&&path.length>=2?{first:path[0],last:path[path.length-1]}:null;
 const p:BetaReport={schema:'roada-beta-v1',appVersion:'0.4.0',consentVersion:1,tripId:opaqueTripId,vehicleId:profile.vehicleId,vehicleClass:normalized(profile.vehicleClass,vehicleClasses,'other'),fuel:normalized(profile.fuel,fuels,'unknown'),mount:normalized(profile.mount,mounts,'unknown'),
 day:new Date(ride.start).toISOString().slice(0,10),sensitivity:ride.sensitivity==='sensitive'?'sensitive':'standard',distanceM:Math.round(ride.distance),durationS:seconds,
 sampleCount:optional(ride.samples,0,1_000_000),droppedSamples:optional(ride.dropped,0,1_000_000),gpsRejected:optional(ride.gpsRejected,0,1_000_000),routePointCount:ride.route?.length??0,
 pricingVersion:'v4',illustrativeTotal:optional(profile.illustrativeTotal,0,100_000),impacts:[],stops:[]};
 if(ride.impacts.length>MAX_EVENTS)throw new Error('Report exceeds impact limit; kept on device');
 p.impacts=ride.impacts.map((x,i)=>{
  const loc=consent.impactLocations?sharePoint(x,ends):undefined;
  const h:SharedImpact={id:String(i+1),offsetS:Math.max(0,Math.min(seconds,Math.round((x.t-ride.start)/1000))),band:band(x.score),score:x.score,
   verticalAcceleration:round(x.acceleration),jerk:round(x.jerk),accuracyM:round(x.accuracy),speedKmh:optional(typeof x.speed==='number'?x.speed*3.6:null,0,300),gpsAgeMs:optional(x.gpsAgeMs,0,5000),
   cause:normalized(x.cause,causes,'unknown'),observedCause:x.userCause?normalized(x.userCause,observed,'unknown'):null,confirmed:x.confirmed===true,motion:null};
  if(x.motionWindow){const m=x.motionWindow;h.motion={verticalPeak:bounded(m.verticalPeak,0,300),verticalRms:bounded(m.verticalRms,0,300),horizontalRms:bounded(m.horizontalRms,0,300),pulseMs:bounded(m.pulseMs,0,5000),windowMs:bounded(m.windowMs,0,5000),samples:bounded(m.samples,0,1000),peakGyroRadS:optional(m.peakGyroRadS,0,100),speedDeltaMs:optional(m.speedDeltaMs,-100,100),bearingDeltaDeg:optional(m.bearingDeltaDeg,0,360)}}
  if(loc)h.point=loc;return h;
 });
 p.stops=(ride.stops??[]).map(s=>({reason:normalized(s.reason,stopReasons,'other'),durationS:Math.max(0,Math.min(seconds,Math.round(((s.endedAt??ride.end)-s.startedAt)/1000))),reportedExpense:optional(s.expense,0,1_000_000)}));
 if(consent.fullRoute&&ends){const stride=Math.max(1,Math.ceil(path.length/MAX_ROUTE));p.route=path.filter((_,i)=>i%stride===0).flatMap(f=>{const shared=sharePoint(f,ends);return shared?[shared]:[]})}
 validateBetaReport(p,consent);return p;
}

