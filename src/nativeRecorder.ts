import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { Sensitivity, Ride } from './detector';
import type { VehicleProfile, TariffSnapshot, StopReason } from './vehicle';
export type NativeStatus={recording:boolean;starting:boolean;rideId?:string;distance?:number;count?:number;total?:number;weightedPoints?:number;paused?:boolean;vehicleProfile?:VehicleProfile|null;tariff?:TariffSnapshot|null;calibration?:Ride["calibration"];samples?:number;gps?:boolean;speedKmh?:number|null;position?:{latitude:number;longitude:number;accuracy:number}|null;routePoints?:number;dropped?:number;gpsRejected?:number;previewImpacts?:Array<{latitude:number;longitude:number;score:number;cause?:Ride["impacts"][number]["cause"]}>;error?:string};
interface NativeRecorder {
 startRide(id:string,sensitivity:Sensitivity,recordRoute:boolean,stableMount:boolean,setupKey:string|null,metadata:string):Promise<void>;
 pauseRide(reason:StopReason):Promise<void>;
 resumeRide(expense:number|null):Promise<void>;
 getStatus():Promise<string>;
 stopRide(expense:number|null):Promise<void>;
 readCompletedRide():Promise<string|null>;
 ackCompletedRide(id:string):Promise<void>;
}
export const nativeRecorder=Platform.OS==='android'?requireOptionalNativeModule<NativeRecorder>('RoadaRideRecorder'):null;
