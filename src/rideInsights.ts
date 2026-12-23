import type { Impact, Ride } from './detector.ts';
type Point={latitude:number;longitude:number};
const valid=(p:Point)=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;
export function metres(a:Point,b:Point):number{
 const rad=Math.PI/180;return Math.hypot((b.latitude-a.latitude)*rad*6371000,(b.longitude-a.longitude)*rad*6371000*Math.cos((a.latitude+b.latitude)*rad/2));
}
/** Candidate motion episodes, not proof of distinct road defects. Preserve all raw triggers. */
export function groupImpacts(impacts:Impact[]){
 const groups:{representative:Impact;indices:number[];anchor:Impact}[]=[];
 impacts.forEach((hit,index)=>{
  const last=groups.at(-1);const a=last?.anchor;
  const near=!!a&&valid(a)&&valid(hit)&&a.accuracy>0&&a.accuracy<=12&&hit.accuracy>0&&hit.accuracy<=12&&metres(a,hit)<=Math.max(5,Math.min(12,a.accuracy+hit.accuracy));
  const w=a?.motionWindow, v=hit.motionWindow;
  // Consecutive sensor windows must overlap and describe a sustained pulse,
  // with comparable speed. Same coordinates alone never imply one episode.
  const dt=a?hit.t-a.t:Infinity;
  const overlap=!!w&&!!v&&dt>0&&dt<=900&&dt<v.windowMs&&Math.max(w.pulseMs,v.pulseMs)>=300;
  const speed=typeof a?.speed==='number'&&typeof hit.speed==='number'&&Number.isFinite(a.speed)&&Number.isFinite(hit.speed)&&Math.abs(a.speed-hit.speed)<=1;
  if(last&&near&&overlap&&speed){last.indices.push(index);if(hit.score>last.representative.score)last.representative=hit;}
  else groups.push({representative:hit,indices:[index],anchor:hit});
 });
 return groups;
}
/** Recurrence across distinct rides within uncertainty. No fleet-wide or causal claim. */
export function recurringCandidates(rides:Ride[]){
 type Cluster={latitude:number;longitude:number;accuracy:number;rideIds:Set<string>;roadLikeRides:Set<string>;count:number};
 const clusters:Cluster[]=[];let remaining=5000;
 for(const ride of rides.slice(0,50)){
  if(remaining<=0)break;if(ride.demo||ride.interrupted)continue;
  for(const {representative:h} of groupImpacts(ride.impacts.slice(0,3000))){
   if(remaining--<=0)break;
   if(!valid(h)||!Number.isFinite(h.accuracy)||h.accuracy<=0||h.accuracy>12)continue;
   // Bound worst-case work for older phones; absence means no coverage.
   const c=clusters.find(x=>metres(x,h)<=Math.max(5,Math.min(12,x.accuracy+h.accuracy)));
   const target=c??(clusters.length<1000?{latitude:h.latitude,longitude:h.longitude,accuracy:h.accuracy,rideIds:new Set<string>(),roadLikeRides:new Set<string>(),count:0}:null);
   if(!target)continue;
   if(!c)clusters.push(target);
   target.rideIds.add(ride.id);if(h.cause==='road-like')target.roadLikeRides.add(ride.id);target.count++;
  }
 }
 return clusters.filter(x=>x.rideIds.size>=2).map(x=>({latitude:x.latitude,longitude:x.longitude,rideCount:x.rideIds.size,roadLikeRideCount:x.roadLikeRides.size,eventCount:x.count})).sort((a,b)=>b.rideCount-a.rideCount).slice(0,100);
}
