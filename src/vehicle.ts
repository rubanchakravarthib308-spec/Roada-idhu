export const vehicleClasses=['bike','scooter','auto','car','suv','taxi','lgv','mgv','hgv','bus','other'] as const;
export const fuels=['petrol','diesel','ev','cng','lpg','hybrid','other'] as const;
export const mounts=['fixed','passenger-handheld','loose-unknown'] as const;
export type VehicleClass=typeof vehicleClasses[number];
export type Fuel=typeof fuels[number];
export type Mount=typeof mounts[number];
export type MaintenanceBaseline={expense:number;distanceKm:number;period:string};
export type VehicleProfile={id:string;nickname:string;vehicleClass:VehicleClass;fuel:Fuel;mount:Mount;mountPosition?:string;model?:string;year?:string;odometer?:number;baseline?:MaintenanceBaseline};
export type TariffSnapshot={version:'v4';baseline:number;source:'CEEW-2025-table-5'|'owner-reported';referenceDate:string;extraShare:0.25;pointsPerKm:5;period?:string};
const market:Partial<Record<VehicleClass,Partial<Record<Fuel,number>>>>={
 bike:{petrol:.31,ev:.22},scooter:{petrol:.31,ev:.22},
 auto:{petrol:.61,cng:.64,ev:.42,diesel:.61},
 car:{petrol:.30,cng:.50,ev:.28,diesel:.50,hybrid:.58},
 taxi:{petrol:.30,cng:.50,ev:.28,hybrid:.58},
 suv:{petrol:.61,diesel:.77,ev:.58,hybrid:.86},
 lgv:{diesel:.61,cng:.64,ev:.42},mgv:{diesel:9.80,cng:10.32,ev:6.75},
 hgv:{diesel:9.80,cng:10.57,ev:6},bus:{diesel:13.36,cng:13.36,ev:7}
};
export function compatibleFuels(c:VehicleClass): Fuel[]{
 // Research baseline coverage is not a vehicle homologation list. Keep explicit
 // 'other' and LPG conversion support, never silently substitute another fuel.
 if(c==='bike'||c==='scooter')return ['petrol','ev','cng','lpg','other'];
 if(c==='auto')return ['petrol','diesel','ev','cng','lpg','other'];
 if(c==='lgv'||c==='mgv'||c==='hgv'||c==='bus')return ['diesel','ev','cng','lpg','other'];
 return [...fuels];
}
export function newProfile(id:string):VehicleProfile{return {id,nickname:'',vehicleClass:'other',fuel:'other',mount:'loose-unknown',mountPosition:'',model:''}}
export function validBaseline(b?:MaintenanceBaseline):b is MaintenanceBaseline{
 return !!b&&Number.isFinite(b.expense)&&b.expense>=0&&b.expense<=10000000&&Number.isFinite(b.distanceKm)&&b.distanceKm>0&&b.distanceKm<=1000000&&typeof b.period==='string'&&b.period.trim().length>0&&b.period.length<=100;
}
export function tariffFor(p:VehicleProfile):TariffSnapshot|null {
 const owner=validBaseline(p.baseline);
 const baseline=owner?p.baseline!.expense/p.baseline!.distanceKm:market[p.vehicleClass]?.[p.fuel];
 if(baseline==null||!Number.isFinite(baseline)||baseline<0)return null;
 return {version:'v4',baseline,source:owner?'owner-reported':'CEEW-2025-table-5',referenceDate:owner?'owner-reported':'2025-06-17',extraShare:.25,pointsPerKm:5,...(owner?{period:p.baseline!.period.trim()}: {})};
}
export function weight(score:number):number{return !Number.isFinite(score)||score<0||score>100?0:score<55?1:score<65?2:score<78?3:5}
export function weightedValue(points:number,snapshot?:TariffSnapshot|null):number|null{
 if(!snapshot||snapshot.version!=='v4'||!Number.isFinite(snapshot.baseline)||snapshot.baseline<0||snapshot.extraShare!==.25||snapshot.pointsPerKm!==5||!Number.isFinite(points)||points<0)return null;
 return snapshot.baseline*snapshot.extraShare/snapshot.pointsPerKm*points;
}
export function priceFor(score:number,snapshot?:TariffSnapshot|null):number|null{
 return !weight(score)?null:weightedValue(weight(score),snapshot);
}
export function money(value:number|null):string{return value===null||!Number.isFinite(value)?'—':'₹'+(Math.round((value+1e-9)*100)/100).toFixed(2)}
// A user-defined awareness scenario, not an OEM wear tariff, invoice or claim.
// Distance thresholds apply to the recorded metres (including decimal km).
export const MAINTENANCE_SCENARIO='distance-multiplier-v1';
export function distanceMultiplier(distanceM:number):number|null {
 if(!Number.isFinite(distanceM)||distanceM<=0)return null;
 return distanceM<=5000?50:distanceM<=10000?20:distanceM<=25000?15:distanceM<=40000?10:5;
}
export function maintenanceBreakdown(distanceM:number,impactValue:number|null,snapshot?:TariffSnapshot|null){
 const multiplier=distanceMultiplier(distanceM);
 if(multiplier===null||!snapshot||snapshot.version!=='v4'||!Number.isFinite(snapshot.baseline)||snapshot.baseline<0||impactValue===null||!Number.isFinite(impactValue)||impactValue<0)return null;
 // Round each displayed component to paise, then add and scale the displayed total.
 const paise=(n:number)=>Math.round((n+1e-9)*100);
 const normal=paise(snapshot.baseline*distanceM/1000),impact=paise(impactValue);
 const total=normal+impact,adjusted=total*multiplier;
 if(![normal,impact,total,adjusted].every(Number.isSafeInteger))return null;
 return {version:MAINTENANCE_SCENARIO,normal:normal/100,impact:impact/100,total:total/100,multiplier,adjusted:adjusted/100};
}
export function profileKey(p:VehicleProfile,sensitivity:string):string|null {
 return p.mount==='fixed'&&p.mountPosition?.trim()? [p.id,p.vehicleClass,p.fuel,p.mountPosition.trim().toLowerCase().slice(0,32),sensitivity].join('|').slice(0,128):null;
}
export const stopReasons=['normal','traffic','fuel','puncture','breakdown','incident','rest','other','prefer-not'] as const;
export type StopReason=typeof stopReasons[number];
export type RideStop={reason:StopReason;startedAt:number;endedAt?:number;expense?:number};
export function validExpense(value:string):number|null|undefined{
 if(!value.trim())return undefined;
 if(!/^\d+(\.\d{1,2})?$/.test(value.trim()))return null;
 const n=Number(value);return Number.isFinite(n)&&n>=0&&n<=10000000?n:null;
}
