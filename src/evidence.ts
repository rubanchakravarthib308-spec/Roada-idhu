export type Cause = 'road-like'|'manoeuvre-like'|'unknown';
export type Evidence = {cause:Cause; reason:string};
export type MotionWindow = {verticalPeak:number; verticalRms:number; horizontalRms:number; pulseMs:number; windowMs:number; samples:number; stableMount:boolean; gpsValid:boolean; peakGyroRadS?:number; speedDeltaMs?:number; bearingDeltaDeg?:number};
export function classifyImpact(w:MotionWindow):Evidence {
 const unknown=(reason:string):Evidence=>({cause:'unknown',reason});
 if(!w.stableMount||!w.gpsValid||w.samples<5||w.windowMs<300||![w.verticalPeak,w.verticalRms,w.horizontalRms,w.pulseMs,w.windowMs].every(x=>Number.isFinite(x)&&x>=0))return unknown('insufficient-quality');
 if(w.peakGyroRadS!=null&&(!Number.isFinite(w.peakGyroRadS)||w.peakGyroRadS>1.5))return unknown('device-rotation');
 const speedChanged=Number.isFinite(w.speedDeltaMs)&&Math.abs(w.speedDeltaMs!)>=1.5;
 const headingChanged=Number.isFinite(w.bearingDeltaDeg)&&Math.abs(w.bearingDeltaDeg!)>=25;
 const horizontalStrong=w.horizontalRms>=1.2&&w.horizontalRms>=1.4*w.verticalRms;
 if(w.windowMs>=750&&horizontalStrong&&(speedChanged||headingChanged)&&(w.verticalPeak<4.5||w.horizontalRms>=2*w.verticalRms))return {cause:'manoeuvre-like',reason:'horizontal-motion-and-travel-change'};
 if(w.verticalPeak>=4.5&&w.pulseMs<=450&&w.verticalRms>=1.6*Math.max(.1,w.horizontalRms)&&!speedChanged&&!headingChanged&&w.peakGyroRadS!=null)return {cause:'road-like',reason:'short-dominant-vertical-pulse'};
 return unknown('mixed-or-insufficient-evidence');
}
export type RouteFix={t:number;latitude:number;longitude:number;accuracy:number;speed:number|null};
export type RouteHit={latitude:number;longitude:number;cause?:Cause;confirmed?:boolean};
export type CompareRide={id:string;demo?:boolean;distanceM:number;setupKey?:string|null;track?:RouteFix[];impacts?:RouteHit[];interrupted?:boolean};
type Seg={a:RouteFix;b:RouteFix;m:RouteFix;dist:number;heading:number;speed:number};
const rad=Math.PI/180;
const valid=(p:RouteFix)=>Number.isFinite(p.t)&&Number.isFinite(p.latitude)&&Math.abs(p.latitude)<=90&&Number.isFinite(p.longitude)&&Math.abs(p.longitude)<=180&&Number.isFinite(p.accuracy)&&p.accuracy>0&&p.accuracy<=12&&p.speed!=null&&Number.isFinite(p.speed)&&p.speed>=1.5;
function xy(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number}){return {x:(b.longitude-a.longitude)*rad*6371000*Math.cos((a.latitude+b.latitude)*.5*rad),y:(b.latitude-a.latitude)*rad*6371000};}
const distance=(a:{latitude:number;longitude:number},b:{latitude:number;longitude:number})=>{const p=xy(a,b);return Math.hypot(p.x,p.y);};
const angle=(a:number,b:number)=>Math.abs(((a-b+540)%360)-180);
function segments(track:RouteFix[]=[]):Seg[]{const out:Seg[]=[];for(let i=1;i<track.length;i++){const a=track[i-1],b=track[i];if(!valid(a)||!valid(b)||b.t<=a.t||b.t-a.t>5000)continue;const p=xy(a,b),dist=Math.hypot(p.x,p.y);if(dist<2||dist>70)continue;out.push({a,b,m:{...a,latitude:(a.latitude+b.latitude)/2,longitude:(a.longitude+b.longitude)/2},dist,heading:(Math.atan2(p.x,p.y)/rad+360)%360,speed:(a.speed!+b.speed!)/2});}return out;}
function nearSegment(h:RouteHit,s:Seg){if(!Number.isFinite(h.latitude)||!Number.isFinite(h.longitude))return false;const p=xy(s.a,h),v=xy(s.a,s.b);const f=Math.max(0,Math.min(1,(p.x*v.x+p.y*v.y)/(s.dist*s.dist)));return Math.hypot(p.x-f*v.x,p.y-f*v.y)<=15;}
const length=(s:Seg[])=>s.reduce((n,x)=>n+x.dist,0);
function rate(ride:CompareRide,s:Seg[]){return (ride.impacts??[]).filter(h=>h.cause==='road-like'&&s.some(x=>nearSegment(h,x))).length/(length(s)/1000);}
export function compareRoutes(a:CompareRide,b:CompareRide){
 const no=(reason:string)=>({comparable:false as const,reason});
 if(a.id===b.id||a.demo||b.demo||a.interrupted||b.interrupted)return no('distinct-complete-real-rides-required');
 if(!a.setupKey||a.setupKey!==b.setupKey)return no('vehicle-device-mount-mode-not-comparable');
 if(!Number.isFinite(a.distanceM)||!Number.isFinite(b.distanceM)||a.distanceM<100||b.distanceM<100)return no('insufficient-distance');
 if((a.track?.length??0)>4000||(b.track?.length??0)>4000)return no('track-too-long');
 const aa=segments(a.track),bb=segments(b.track);if(length(aa)<.8*a.distanceM||length(bb)<.8*b.distanceM)return no('insufficient-gps-coverage');
 const ma:Seg[]=[],mb:Seg[]=[];let j0=0;
 for(const x of aa){let best=-1,min=16;for(let j=j0;j<bb.length;j++){const y=bb[j],d=distance(x.m,y.m);if(d<=15&&d<min&&angle(x.heading,y.heading)<=35&&Math.abs(x.speed-y.speed)<=Math.max(2,.25*Math.min(x.speed,y.speed))){best=j;min=d;}}if(best>=0){ma.push(x);mb.push(bb[best]);j0=best+1;}}
 const da=length(ma),db=length(mb);if(da<100||db<100||da/a.distanceM<.8||db/b.distanceM<.8)return no('different-route-direction-speed-or-coverage');
 const first=rate(a,ma),second=rate(b,mb);return {comparable:true as const,coverageA:Math.min(1,da/a.distanceM),coverageB:Math.min(1,db/b.distanceM),matchedKmA:da/1000,matchedKmB:db/1000,roadLikePerKmA:first,roadLikePerKmB:second,difference:second-first,note:'Experimental suspected events/km; not measured road condition, zero events does not prove a smooth road.'};
}
