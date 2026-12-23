import type {Ride} from './detector';
const KEY='roada-foreground-checkpoint:v1';
export const MAX_FOREGROUND_RIDE_MS=4*60*60*1000;
export const MAX_FOREGROUND_IMPACTS=3000;
export const FOREGROUND_CHECKPOINT_INTERVAL_MS=5000;
type LocalStorage={getItem(k:string):Promise<string|null>;setItem(k:string,v:string):Promise<unknown>;removeItem(k:string):Promise<unknown>};
type Envelope={version:1;ride:Ride};
/** Latest-only local checkpoint while the foreground recorder is active.
 * Serial writes avoid restoring an older snapshot after a newer save.
 * iOS can suspend/terminate immediately; no guarantee of the final write.
 */
export class ForegroundCheckpoint{
 private pending:string|null=null;
 private writing=false;
 private tail:Promise<void>=Promise.resolve();
 private storage:LocalStorage;
 constructor(storage:LocalStorage){this.storage=storage}
 write(ride:Ride):Promise<void>{
  if(ride.demo||ride.impacts.length>MAX_FOREGROUND_IMPACTS||(ride.route?.length??0)>4000||(ride.stops?.length??0)>100) return Promise.reject(Error('Invalid foreground checkpoint'));
  this.pending=JSON.stringify({version:1,ride} satisfies Envelope);
  if(!this.writing){this.writing=true;this.tail=this.flush();}
  return this.tail;
 }
 private async flush():Promise<void>{
  try{while(this.pending!==null){const snapshot=this.pending;this.pending=null;await this.storage.setItem(KEY,snapshot)}}
  finally{this.writing=false;}
 }
 async clear():Promise<void>{
  // Caller must have stopped sampling before clearing. A past write failure
  // must not prevent removal after a successful final history save.
  if(this.writing)await this.tail.catch(()=>{});
  this.pending=null;await this.storage.removeItem(KEY);
 }
 async read():Promise<Ride|null>{
  const raw=await this.storage.getItem(KEY);return raw?recoverCheckpoint(raw):null;
 }
}
export function recoverCheckpoint(raw:string):Ride{
 if(raw.length>8000000)throw Error('Foreground checkpoint too large');
 const record:unknown=JSON.parse(raw);
 if(!record||typeof record!=='object'||(record as Envelope).version!==1)throw Error('Invalid foreground checkpoint');
 const r=(record as Envelope).ride;
 if(!r||typeof r.id!=='string'||!/^ride-\d{10,16}$/.test(r.id)||r.demo!==false||!Number.isFinite(r.start)||!Number.isFinite(r.end)||r.end<r.start||r.end-r.start>MAX_FOREGROUND_RIDE_MS+10000||
   !Number.isFinite(r.distance)||r.distance<0||!Array.isArray(r.impacts)||r.impacts.length>MAX_FOREGROUND_IMPACTS||
   (r.route!==undefined&&(!Array.isArray(r.route)||r.route.length>4000))||
   (r.stops!==undefined&&(!Array.isArray(r.stops)||r.stops.length>100)))throw Error('Invalid foreground checkpoint');
 // Never call a recovered, incomplete ride complete. Close an open stop at
 // the last available checkpoint, not at the later relaunch time.
 const stops=r.stops?.map(s=>({...s,endedAt:s.endedAt??Math.max(s.startedAt,r.end)}));
 return {...r,stops,interrupted:true,interruptionReason:'Foreground recorder interrupted; last saved checkpoint recovered'};
}
/** Same ID may be in both history and checkpoint if final save succeeded but
 * the app stopped before clearing the checkpoint. Preserve completed history.
 */
export function mergeRecoveredRide(history:Ride[],recovered:Ride|null):{history:Ride[];added:boolean}{
 if(!recovered||history.some(r=>r.id===recovered.id))return {history,added:false};
 return {history:[recovered,...history].slice(0,50),added:true};
}
