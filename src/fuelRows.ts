import type { FuelPoi } from './fuelPOIs';
export type FuelRow=[id:string,name:string,latitude:number,longitude:number,declaredMask:number];
const types:FuelPoi['fuel']=['petrol','diesel','cng','lpg','ev'];
/** The provider snapshot only states declared offerings. 0 means not listed. */
export function fromFuelRows(rows:FuelRow[]):FuelPoi[]{
 return rows.map(([id,name,latitude,longitude,mask])=>({id,name,latitude,longitude,fuel:types.filter((_,i)=>(mask&(1<<i))!==0)}));
}
