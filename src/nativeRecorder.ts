import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { Sensitivity } from './detector';
export type NativeStatus={recording:boolean;starting:boolean;rideId?:string;distance?:number;count?:number;total?:number;samples?:number;gps?:boolean;speedKmh?:number|null;position?:{latitude:number;longitude:number;accuracy:number}|null;routePoints?:number;dropped?:number;gpsRejected?:number;error?:string};
interface NativeRecorder {
 startRide(id:string,sensitivity:Sensitivity,recordRoute:boolean,stableMount:boolean,setupKey:string|null):Promise<void>;
 getStatus():Promise<string>;
 stopRide():Promise<void>;
 readCompletedRide():Promise<string|null>;
 ackCompletedRide(id:string):Promise<void>;
}
export const nativeRecorder=Platform.OS==='android'?requireOptionalNativeModule<NativeRecorder>('RoadaRideRecorder'):null;
