export const levels=['division','district','upazila','union'] as const;
export type Level=typeof levels[number];
export type Area=Partial<Record<Level|'ward',string|null>>;
export function selectArea(area:Area,level:Level,id:string):Area{
  if(area[level]===id)return area;
  return {...Object.fromEntries(levels.slice(0,levels.indexOf(level)).map(parent=>[parent,area[parent]])),[level]:id};
}
