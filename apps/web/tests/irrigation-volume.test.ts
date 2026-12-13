import {describe,it,expect} from 'vitest';
import {irrigationVolume,ACRE_M2} from '../src/lib/irrigation-volume';
const base={areaAcres:1,efficiencyPct:80,flowLMin:100};
describe('water volume',()=>{
 it('converts net depth to liters and accounts for efficiency and pump flow',()=>{const r=irrigationVolume({...base,balance:{method:'target',depthMm:5,effectiveRainMm:1,alreadyAppliedMm:1}})!;expect(r.netLiters).toBeCloseTo(3*ACRE_M2);expect(r.grossLiters).toBeCloseTo(3*ACRE_M2/.8);expect(r.pumpMinutes).toBeCloseTo(r.grossLiters/100);});
 it('never recommends a negative volume after rainfall',()=>expect(irrigationVolume({...base,balance:{method:'target',depthMm:1,effectiveRainMm:3,alreadyAppliedMm:0}})?.grossLiters).toBe(0));
 it('computes root-zone deficit from measured volumetric fractions',()=>expect(irrigationVolume({...base,balance:{method:'root',rootDepthCm:30,fieldCapacityPct:30,currentMoisturePct:20}})?.netMm).toBe(30));
 it('does not refill above field capacity',()=>expect(irrigationVolume({...base,balance:{method:'root',rootDepthCm:30,fieldCapacityPct:30,currentMoisturePct:35}})?.netLiters).toBe(0));
 it('calculates paddy top-up depth without extrapolating future losses',()=>expect(irrigationVolume({...base,balance:{method:'paddy',targetDepthCm:3,currentDepthCm:1}})?.netMm).toBe(20));
 it('rejects invalid or missing inputs',()=>{const balance={method:'target' as const,depthMm:5,effectiveRainMm:0,alreadyAppliedMm:0};expect(irrigationVolume({...base,efficiencyPct:0,balance})).toBeNull();expect(irrigationVolume({...base,areaAcres:NaN,balance})).toBeNull();expect(irrigationVolume({...base,flowLMin:0,balance})).toBeNull();});
});
