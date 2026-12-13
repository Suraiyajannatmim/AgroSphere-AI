export type Size = {acres:string; classification:'small'|'medium'|'large'|null; count:number};

export function digits(value:string){
  return value.replace(/[০-৯]/g, n=>String(n.charCodeAt(0)-'০'.charCodeAt(0)));
}

// Work in the smallest decimal unit present in the inputs. Never round at a boundary.
export function preview(plots:{id:string; area_acres:string}[], input:string, replace?:string):Size|null{
  const values=[digits(input.trim()), ...plots.filter(p=>p.id!==replace).map(p=>String(p.area_acres))];
  if(values.some(v=>v.length>256 || !/^(?:\d+\.?\d*|\.\d+)$/.test(v)))return null;
  const places=Math.max(...values.map(v=>v.split('.')[1]?.length||0));
  const scale=10n**BigInt(places);
  const amounts=values.map(value=>{
    const [whole,part='']=value.split('.');
    return BigInt((whole||'0')+part.padEnd(places,'0'));
  });
  if(amounts[0]<=0n || amounts[0]>10000n*scale)return null;
  const total=amounts.reduce((a,b)=>a+b,0n);
  const tail=(total%scale).toString().padStart(places,'0').replace(/0+$/,'');
  return {acres:String(total/scale)+(tail?'.'+tail:''),count:amounts.length,
    classification:total<scale?'small':total<5n*scale?'medium':'large'};
}
