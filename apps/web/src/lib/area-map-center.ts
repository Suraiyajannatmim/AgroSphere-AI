import type {Area} from './bd-area';
import {areaPoints} from './area-map-points';

type Point = {lat:number;lon:number;en:string;bn:string};
export function areaMapCenter(area:Area){
 for(const level of ['upazila','district','division'] as const){
  const points:Readonly<Record<string,Point>>=areaPoints[level];
  const id=area[level];
  if(id&&points[id])return {...points[id],level,zoom:level==='upazila'?12:level==='district'?10:8};
 }
 return {lat:23.685,lon:90.3563,en:'Bangladesh',bn:'বাংলাদেশ',level:'country' as const,zoom:6.5};
}
