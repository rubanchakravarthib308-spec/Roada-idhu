import type { Cause, MotionWindow } from './evidence';
import { priceFor, weightedValue, weight, money, maintenanceBreakdown } from './vehicle.ts';
import type { TariffSnapshot, VehicleProfile, RideStop } from './vehicle';
import { groupImpacts } from './rideInsights.ts';
// Adapted in concept from Dear Gormint (MIT), copyright 2026 Pankaj Tanwar.
// See LICENSE and NOTICE.md. This is a heuristic, not a pothole classifier.
export type Vec = { x: number; y: number; z: number };
export type Fix = { t: number; latitude: number; longitude: number; accuracy: number; speed: number | null };
export type Sensitivity = 'standard' | 'sensitive';
export type Severity = 'minor' | 'major' | 'severe';
export type Impact = {
  t: number; severity: Severity; score: number; acceleration: number; jerk: number;
  latitude: number; longitude: number; accuracy: number; confirmed: boolean; speed?: number; gpsAgeMs?:number; cause?: Cause; causeReason?: string; motionWindow?: MotionWindow; userCause?: 'road'|'speed-breaker'|'manoeuvre'|'unknown';
};
export type PricingVersion = 'v3'|'v4';
export type Ride = { id: string; start: number; end: number; distance: number; impacts: Impact[]; demo: boolean; sensitivity?: Sensitivity; route?: Fix[]; routeTruncated?: boolean; setupKey?: string|null; stableMount?: boolean; interrupted?: boolean; interruptionReason?: string; samples?:number; dropped?:number; gpsRejected?:number; pricingVersion?:PricingVersion; vehicleProfile?:VehicleProfile; tariff?:TariffSnapshot|null; stops?:RideStop[]; calibration?:{samples:number;peakGyro:number|null;motionRms:number|null;complete:boolean} };
export const VERSION = 'tn-impact-v0.1';
export function verticalAcceleration(linear: Vec, total: Vec): number | null {
  const g = { x: total.x - linear.x, y: total.y - linear.y, z: total.z - linear.z };
  const length = Math.hypot(g.x, g.y, g.z);
  if (!Number.isFinite(length) || length < 6 || length > 13) return null;
  const value = (linear.x*g.x + linear.y*g.y + linear.z*g.z) / length;
  return Number.isFinite(value) ? value : null;
}
export function validFix(fix: Fix | null, t: number): fix is Fix {
  return !!fix && Number.isFinite(fix.t) && t >= fix.t && t-fix.t <= 5000
    && Number.isFinite(fix.latitude) && Math.abs(fix.latitude) <= 90
    && Number.isFinite(fix.longitude) && Math.abs(fix.longitude) <= 180
    && Number.isFinite(fix.accuracy) && fix.accuracy > 0 && fix.accuracy <= 25;
}
export function distanceMeters(a: Fix, b: Fix): number {
  const rad = Math.PI / 180;
  const dlat = (b.latitude - a.latitude)*rad, dlon = (b.longitude-a.longitude)*rad;
  const s = Math.sin(dlat/2)**2 + Math.cos(a.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin(dlon/2)**2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.max(0,Math.min(1,s))));
}
export class Detector {
  private readonly sensitivity: Sensitivity;
  constructor(sensitivity: Sensitivity = 'standard') { this.sensitivity = sensitivity; }
  private previous: number | null = null;
  private filtered = 0;
  private started: number | null = null;
  private lastImpact = -Infinity;
  private baseline = 0;
  private jerkBaseline = 0;
  process(t: number, acceleration: number, location: Fix | null): Impact | null {
    if (!Number.isFinite(t) || !Number.isFinite(acceleration)) return null;
    if (this.started === null) this.started = t;
    const dt = this.previous === null ? 0 : (t-this.previous)/1000;
    if (dt <= 0 || dt > .15) {
      if (this.previous !== null && t < this.previous) return null;
      this.previous = t; this.filtered = acceleration; return null;
    }
    this.previous = t;
    const before = this.filtered;
    this.filtered = .35 * acceleration + .65 * before;
    const jerk = (this.filtered-before)/dt;
    const a = Math.abs(this.filtered), j = Math.abs(jerk);
    const sensitive = this.sensitivity === 'sensitive';
    const aThreshold = Math.max(sensitive ? 4.5 : 6.5, this.baseline*(sensitive ? 4 : 5));
    const jThreshold = Math.max(sensitive ? 35 : 55, this.jerkBaseline*(sensitive ? 4 : 5));
    if (t-this.started < 3000 || (a < aThreshold && j < jThreshold)) {
      this.baseline = .98*this.baseline + .02*a;
      this.jerkBaseline = .98*this.jerkBaseline + .02*j;
    }
    if (t-this.started < 3000 || t-this.lastImpact < 650
       || a < aThreshold || j < jThreshold
       || !validFix(location,t) || location.speed === null || !Number.isFinite(location.speed) || location.speed < 1.5) return null;
    this.lastImpact = t;
    const score = Math.min(100, Math.round(25*a/aThreshold + 20*j/jThreshold));
    return {t,severity:score<55?'minor':score<78?'major':'severe',score,acceleration:this.filtered,jerk,
      latitude:location.latitude,longitude:location.longitude,accuracy:location.accuracy,confirmed:false,speed:location.speed??undefined,gpsAgeMs:t-location.t};
  }
}
export function tariffBand(score:number):'minor'|'mid'|'high'|'severe' {
  return score<55?'minor':score<65?'mid':score<78?'high':'severe';
}
export function impactPrice(impact:Impact, pricingVersion?:PricingVersion, tariff?:TariffSnapshot|null):number|null {
  if(pricingVersion==='v4')return priceFor(impact.score,tariff);
  return pricingVersion==='v3'?({minor:5,mid:10,high:15,severe:25}[tariffBand(impact.score)]):({minor:10,major:50,severe:200}[impact.severity]);
}
export function protestTotal(impacts: Impact[], pricingVersion?:PricingVersion,tariff?:TariffSnapshot|null): number|null {
  if(pricingVersion==='v4')return weightedValue(groupImpacts(impacts).reduce((total,g)=>total+weight(g.representative.score),0),tariff);
  return impacts.reduce((total,i)=>total+(impactPrice(i,pricingVersion)??0),0);
}
export function demoRide(): Ride {
  const start = Date.now();
  const points: Array<[Severity,number]> = [['minor',52],['major',66],['severe',90]];
  return {id:'demo-'+start,start,end:start+180000,distance:1800,demo:true,
    impacts:points.map(([severity,score],i)=>({t:start+(i+1)*30000, severity,score,acceleration:8+i*3,jerk:80+i*25,
    latitude:12.92+i*.001,longitude:80.19,accuracy:10,confirmed:false}))};
}
export function report(ride: Ride, tamil: boolean, includeLocations: boolean): string {
  const count = ride.impacts.length;
  const v4=ride.pricingVersion==='v4'; const total=protestTotal(ride.impacts,ride.pricingVersion,ride.tariff);
  const lines = tamil
    ? ['ரோடா இது? — '+(ride.demo?'மாதிரி தரவு':'பயண அறிக்கை'), 'சந்தேகிக்கப்படும் சாலை அதிர்வுகள்: '+count,
       'தூரம்: '+(ride.distance/1000).toFixed(2)+' கி.மீ.', (v4?'விளக்க மதிப்பு: '+money(total):'நகைச்சுவைக் கணக்கு: ₹'+total),
       'இது அரசு ஆவணம் அல்ல; இழப்பீட்டுக் கோரிக்கையும் அல்ல. குழிகளை நேரில் சரிபார்க்கவும்.']
    : ['ROADA IDHU? — '+(ride.demo?'SYNTHETIC DEMO':'Ride report'), 'Suspected road impacts: '+count,
       'Distance: '+(ride.distance/1000).toFixed(2)+' km', (v4?'Illustrative impact value: '+money(total):'Satirical bill: ₹'+total),
       'Independent prototype. Not a government document or compensation claim. Verify suspected potholes manually.'];
  if(v4){
    const b=maintenanceBreakdown(ride.distance,total,ride.tariff);
    if(b)lines.push(
      (tamil?'வழக்கமான பராமரிப்பு மதிப்பீடு: ':'Normal maintenance estimate: ')+money(b.normal),
      (tamil?'மொத்த பயணப் பராமரிப்பு மதிப்பீடு: ':'Ride maintenance total: ')+money(b.total),
      (tamil?'தூரப் பெருக்கி: ':'Distance multiplier: ')+'×'+b.multiplier,
      (tamil?'விளக்கப் பெருக்க மதிப்பு: ':'Adjusted illustrative value: ')+money(b.adjusted),
      tamil?'பயனர் தேர்ந்தெடுத்த மதிப்பீட்டு முறை; உண்மை இழப்பு அல்ல. எரிபொருள் செலவு சேர்க்கப்படவில்லை.':'User-defined distance scenario, not an actual charge or industry wear standard. Fuel excluded.'
    );
    else lines.push(tamil?'பயணப் பராமரிப்பு மதிப்பீடு கிடைக்கவில்லை.':'Ride maintenance breakdown unavailable (needs recorded distance and a valid maintenance baseline).');
  }
  if(v4){lines.push(tamil?'v4 — மதிப்பீடு மட்டும், உண்மை இழப்பு அல்ல':'v4 illustrative scenario only; actual road-related loss not estimable');lines.push('Candidate motion episodes: '+groupImpacts(ride.impacts).length);if(ride.tariff)lines.push('Baseline ₹'+ride.tariff.baseline.toFixed(4)+'/km, '+ride.tariff.source+'; 25% / 5 weighted events/km');else lines.push('Maintenance baseline unavailable');if(ride.vehicleProfile)lines.push('Vehicle class / fuel: '+ride.vehicleProfile.vehicleClass+' / '+ride.vehicleProfile.fuel);if(ride.stops?.length)lines.push('Stops: '+ride.stops.length+' · downtime: '+Math.round(ride.stops.reduce((n,x)=>n+Math.max(0,(x.endedAt??ride.end)-x.startedAt),0)/1000)+'s · user-reported expenses: ₹'+ride.stops.reduce((n,x)=>n+(x.expense??0),0).toFixed(2));}
  else lines.push(tamil?('கணக்கு முறை: '+(ride.pricingVersion==='v3'?'v0.3':'v0.1/0.2')):('Tariff: '+(ride.pricingVersion==='v3'?'v0.3 (₹5/10/15/25)':'legacy v0.1/0.2 (₹10/50/200)')));
  if(!ride.demo) lines.push(tamil ? ('உணர்திறன்: '+(ride.sensitivity==='sensitive'?'அதிகம் (சோதனை)':'இயல்பு')) : ('Sensitivity: '+(ride.sensitivity==='sensitive'?'Sensitive (experimental)':'Standard')));
  if(!ride.demo) { const road=ride.impacts.filter(i=>i.cause==='road-like').length; const manoeuvre=ride.impacts.filter(i=>i.cause==='manoeuvre-like').length; lines.push(tamil?('சாலை போன்றவை: '+road+', இயக்கம்: '+manoeuvre+', தெரியவில்லை: '+(ride.impacts.length-road-manoeuvre)):('Road-like: '+road+', possible manoeuvre: '+manoeuvre+', unknown: '+(ride.impacts.length-road-manoeuvre))); }
  if(includeLocations && !ride.demo) for(const [idx,i] of ride.impacts.entries()) {
    lines.push((idx+1)+'. '+i.latitude.toFixed(5)+', '+i.longitude.toFixed(5)+' (±'+Math.round(i.accuracy)+'m; '+(i.confirmed?'user-confirmed':'unverified')+')'+(typeof i.speed==='number'&&Number.isFinite(i.speed)?' · '+(i.speed*3.6).toFixed(1)+' km/h GPS':''));
  }
  return lines.join('\n');
}
/** Redacted diagnostics: no exact GPS, route, vehicle label, or timestamp. */
export function diagnosticReport(ride:Ride): string {
 const finite=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)?Number(value.toFixed(3)):undefined;
 const groups=ride.pricingVersion==='v4'?groupImpacts(ride.impacts):undefined;
 const episodeByIndex=new Map<number,{episode:number;included:boolean}>();
 groups?.forEach((g,n)=>{const representativeIndex=g.indices.find(i=>ride.impacts[i]===g.representative);g.indices.forEach(index=>episodeByIndex.set(index,{episode:n+1,included:index===representativeIndex}));});
 const value=ride.pricingVersion==='v4'?protestTotal(ride.impacts,'v4',ride.tariff):undefined;
 const payload={schema:'roada-diagnostic-v1',demo:ride.demo,pricingVersion:ride.pricingVersion??'legacy',sensitivity:ride.sensitivity??'standard',
   vehicleClass:ride.vehicleProfile?.vehicleClass,fuel:ride.vehicleProfile?.fuel,mount:ride.vehicleProfile?.mount,
   tariff:ride.pricingVersion==='v4'?(ride.tariff?{version:'v4',baseline:finite(ride.tariff.baseline),source:ride.tariff.source,referenceDate:ride.tariff.referenceDate,extraShare:ride.tariff.extraShare,pointsPerKm:ride.tariff.pointsPerKm}:null):undefined,
   illustrativeTotal:value===null?null:finite(value),stops:ride.stops?.map(s=>({reason:s.reason,durationS:Math.round(Math.max(0,(s.endedAt??ride.end)-s.startedAt)/1000),reportedExpense:finite(s.expense)??null})),
   calibration:ride.calibration,episodeCount:groups?.length,stableMount:ride.stableMount??false,interrupted:ride.interrupted??false,distanceM:Math.round(ride.distance),
   sampleCount:ride.samples,droppedSamples:ride.dropped,gpsRejectedCandidateSamples:ride.gpsRejected,
   routePointCount:ride.route?.length??0,impacts:ride.impacts.map((i,n)=>({
     index:n+1,episode:episodeByIndex.get(n)?.episode,includedInIllustrativeTotal:episodeByIndex.get(n)?.included,offsetS:Math.max(0,Math.round((i.t-ride.start)/1000)),severity:ride.pricingVersion==='v3'||ride.pricingVersion==='v4'?tariffBand(i.score):i.severity,score:i.score,price:impactPrice(i,ride.pricingVersion,ride.tariff),
     verticalAcceleration:finite(i.acceleration),jerk:finite(i.jerk),accuracyM:finite(i.accuracy),gpsSpeedKmh:finite(typeof i.speed==='number'?i.speed*3.6:undefined),gpsAgeMs:finite(i.gpsAgeMs),
     autoCause:i.cause??'unknown',observedCause:i.userCause,confirmed:i.confirmed,
     motionWindow:i.motionWindow?{verticalPeak:finite(i.motionWindow.verticalPeak),verticalRms:finite(i.motionWindow.verticalRms),
       horizontalRms:finite(i.motionWindow.horizontalRms),pulseMs:finite(i.motionWindow.pulseMs),windowMs:finite(i.motionWindow.windowMs),samples:i.motionWindow.samples,
       stableMount:i.motionWindow.stableMount,gpsValid:i.motionWindow.gpsValid,peakGyroRadS:finite(i.motionWindow.peakGyroRadS),speedDeltaMs:finite(i.motionWindow.speedDeltaMs),bearingDeltaDeg:finite(i.motionWindow.bearingDeltaDeg)}:undefined
   }))};
 return JSON.stringify(payload,null,2);
}
