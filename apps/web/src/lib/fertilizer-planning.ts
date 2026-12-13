// BARC FRG 2024, printed pp. 91, 98, 99. Elemental N/P/K kg/ha ranges.
// Only use independently confirmed soil fertility classes for the listed crop and season.
export const guide='https://apps.barc.gov.bd/fertilizer_recommendation/FRG%20English%2030.10.2024.pdf';
export const classes=['optimum','medium','low','very_low'] as const;
export type Fertility=typeof classes[number];
export type Crop='potato'|'tomato_winter'|'tomato_summer';
type Range=[number,number];
const rows:Record<Crop,Range[][]>={
 potato:[[[0,45],[0,10],[0,45]],[[46,90],[11,20],[46,90]],[[91,135],[21,30],[91,135]],[[136,180],[31,40],[136,180]]],
 tomato_winter:[[[0,40],[0,15],[0,25]],[[41,80],[16,30],[26,50]],[[81,120],[31,45],[51,75]],[[121,160],[46,60],[76,100]]],
 tomato_summer:[[[0,30],[0,11],[0,25]],[[31,60],[12,22],[26,50]],[[61,90],[23,33],[51,75]],[[91,120],[34,44],[76,100]]],
};
export function fertilizerRanges(crop:Crop,soil:Fertility[],acres:number,grades:number[]){
 if(!Object.hasOwn(rows,crop)||soil.length!==3||grades.length!==3||!Number.isFinite(acres)||acres<=0||acres>10000||!grades.every(v=>Number.isFinite(v)&&v>0&&v<=100))return null;
 if(!soil.every(c=>classes.includes(c)))return null;
 const ha=acres*.40468564224;
 // Label P2O5 and K2O percentages converted to elemental P and K fractions.
 const fractions=[grades[0]/100,grades[1]/100*.4364,grades[2]/100*.8301];
 return soil.map((c,i)=>{const nutrient=rows[crop][classes.indexOf(c)][i];return {nutrient,kg:nutrient.map(v=>v*ha/fractions[i]) as Range};});
}
