import {describe,it,expect} from 'vitest';
import {fertilizerRanges} from '../src/lib/fertilizer-planning';
describe('fertilizer ranges',()=>{
 it('converts elemental P and K from oxide label grades',()=>{const r=fertilizerRanges('potato',['medium','low','optimum'],1,[46,46,60])!;expect(r[0].nutrient).toEqual([46,90]);expect(r[1].kg[0]).toBeCloseTo(21*.40468564224/(.46*.4364));expect(r[2].kg[1]).toBeCloseTo(45*.40468564224/(.60*.8301));});
 it('uses distinct summer and winter tables',()=>{expect(fertilizerRanges('tomato_summer',['low','medium','low'],1,[46,46,60])![0].nutrient).toEqual([61,90]);expect(fertilizerRanges('tomato_winter',['low','medium','low'],1,[46,46,60])![0].nutrient).toEqual([81,120]);});
 it('rejects invalid area, grades and unsupported classes',()=>{expect(fertilizerRanges('potato',['medium','low','optimum'],0,[46,46,60])).toBeNull();expect(fertilizerRanges('potato',['medium','low','optimum'],1,[0,46,60])).toBeNull();expect(fertilizerRanges('potato',['high' as never,'low','optimum'],1,[46,46,60])).toBeNull();});
});
