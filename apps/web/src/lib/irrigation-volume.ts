// Geometry and measured water balance; no synthetic field measurements.
export const ACRE_M2=4046.8564224;
type Target={method:'target';depthMm:number;effectiveRainMm:number;alreadyAppliedMm:number};
type Root={method:'root';rootDepthCm:number;fieldCapacityPct:number;currentMoisturePct:number};
type Paddy={method:'paddy';targetDepthCm:number;currentDepthCm:number};
type Input={areaAcres:number;efficiencyPct:number;flowLMin:number|null;balance:Target|Root|Paddy};
const range=(n:number,min:number,max:number)=>Number.isFinite(n)&&n>=min&&n<=max;
export function irrigationVolume(input:Input){
 const {areaAcres,efficiencyPct,flowLMin,balance:b}=input;
 if(!range(areaAcres,0.000001,10000)||!range(efficiencyPct,10,100)||(flowLMin!==null&&!range(flowLMin,0.001,100000)))return null;
 let net:number;
 if(b.method==='target'){
  if(![b.depthMm,b.effectiveRainMm,b.alreadyAppliedMm].every(n=>range(n,0,1000)))return null;
  net=Math.max(0,b.depthMm-b.effectiveRainMm-b.alreadyAppliedMm);
 }else if(b.method==='root'){
  if(!range(b.rootDepthCm,0.1,200)||!range(b.fieldCapacityPct,0.1,75)||!range(b.currentMoisturePct,0,75))return null;
  net=Math.max(0,b.fieldCapacityPct-b.currentMoisturePct)*b.rootDepthCm/10;
 }else{
  if(!range(b.targetDepthCm,0,100)||!range(b.currentDepthCm,0,100))return null;
  net=Math.max(0,b.targetDepthCm-b.currentDepthCm)*10;
 }
 const netLiters=net*areaAcres*ACRE_M2;
 const grossLiters=netLiters*100/efficiencyPct;
 return {netMm:net,netLiters,grossLiters,pumpMinutes:flowLMin===null?null:grossLiters/flowLMin};
}
