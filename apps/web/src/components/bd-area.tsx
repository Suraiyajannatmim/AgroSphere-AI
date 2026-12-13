'use client';

import {useId,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {request} from '@/lib/api';
import {levels,selectArea,type Area,type Level} from '@/lib/bd-area';
import {digits} from '@/lib/farm-size';

type Place = {id:string;en:string;bn:string};
type Props={locale:string;area:Area;change:(value:Area,district?:string)=>void};
const names={division:['Division','বিভাগ'],district:['District','জেলা'],upazila:['Upazila','উপজেলা'],union:['Union','ইউনিয়ন']};

function Search({locale,area,level,parent,change}:Props & {level:Level;parent?:string|null}){
  const id=useId();
  const bn=locale==='bn';
  const [term,setTerm]=useState<string|null>(null);
  const [index,setIndex]=useState(0);
  const enabled=level==='division'||!!parent;
  const query=useQuery({queryKey:['bd',level,parent],enabled,staleTime:Infinity,retry:false,
    queryFn:({signal})=>request<Place[]>('/locations/bangladesh?level='+level+(parent?'&parent='+parent:''),{signal})});
  const options=query.data||[];
  const saved=options.find(p=>p.id===area[level]);
  const filtered=options.filter(p=>(p.en+' '+p.bn).normalize().toLowerCase().includes((term||'').normalize().trim().toLowerCase()));
  const label=names[level][bn?1:0];
  const open=term!==null;
  function choose(p:Place){
    if(p.id!==area[level])change(selectArea(area,level,p.id),level==='district'?p.en:undefined);
    setTerm(null);
  }
  function step(next:number){
    if(!filtered.length)return;
    const n=(next+filtered.length)%filtered.length;
    setIndex(n);
    document.getElementById(id+'-'+n)?.scrollIntoView({block:'nearest'});
  }
  return <div className="ag-search">
    <label htmlFor={id}>{label}</label>
    <div className="ag-search-input"><input id={id} role="combobox" autoComplete="off" aria-autocomplete="list" disabled={!enabled}
      placeholder={enabled?(bn?'খুঁজুন…':'Search…'):(bn?'আগের ধাপ বাছুন':'Select parent first')}
      aria-expanded={open} aria-controls={id+'-list'} aria-activedescendant={open&&filtered[index]?id+'-'+index:undefined}
      value={term??(saved?(bn?saved.bn:saved.en):'')}
      onFocus={()=>{setTerm('');setIndex(0)}} onClick={()=>{if(!open){setTerm('');setIndex(0)}}}
      onChange={e=>{setTerm(e.target.value);setIndex(0)}} onBlur={()=>setTerm(null)}
      onKeyDown={e=>{
        if(e.key==='Escape'&&open){e.stopPropagation();e.preventDefault();setTerm(null)}
        if(e.key==='ArrowDown'||e.key==='ArrowUp'){
          e.preventDefault();if(!open)setTerm('');
          step(!open?0:index+(e.key==='ArrowDown'?1:-1));
        }
        if(e.key==='Enter'&&open){e.preventDefault();if(filtered[index])choose(filtered[index])}
      }}/>
    {area[level]&&<button type="button" className="ag-clear" aria-label={(bn?'মুছুন ':'Clear ')+label}
      onClick={()=>change(selectArea(area,level,''))}>×</button>}</div>
    {query.isError&&<button type="button" className="text-link" onClick={()=>void query.refetch()}>
      {bn?'তালিকা পাওয়া যায়নি। আবার চেষ্টা করুন':'List unavailable. Retry'}</button>}
    <div role="listbox" id={id+'-list'} aria-label={label} hidden={!open} className="ag-options">
      {open&&filtered.map((p,i)=><button key={p.id} type="button" id={id+'-'+i} tabIndex={-1}
        role="option" aria-selected={i===index} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(p)}>
        {bn?p.bn:p.en} · {bn?p.en:p.bn}</button>)}
      {open&&!filtered.length&&<small role="status">{query.isFetching?(bn?'লোড হচ্ছে…':'Loading…'):
        (bn?'ফল পাওয়া যায়নি':'No results')}</small>}
    </div>
  </div>;
}

export function BangladeshArea(props:Props){
  const {locale,area,change}=props;
  const bn=locale==='bn';
  const invalid=!!area.ward&&!/^[1-9][0-9]{0,2}$/.test(area.ward);
  return <fieldset className="ag-areas">
    <legend>{bn?'বাংলাদেশের এলাকা (ঐচ্ছিক)':'Bangladesh area (optional)'}</legend>
    {levels.map((level,i)=><Search key={level+'-'+(i?area[levels[i-1]]:'')} {...props}
      level={level} parent={i?area[levels[i-1]]:undefined}/>)}
    <label>{bn?'ওয়ার্ড নম্বর (নিজে লিখুন)':'Ward number (manual)'}
      <input inputMode="numeric" pattern="[1-9][0-9]{0,2}" disabled={!area.union} value={area.ward||''}
        aria-invalid={invalid} onChange={e=>change({...area,ward:digits(e.target.value)||null})}/></label>
    {invalid&&<span role="alert">{bn?'১ থেকে ৯৯৯ পর্যন্ত পূর্ণ সংখ্যা লিখুন।':'Enter a whole number from 1 to 999.'}</span>}
    <small>{bn?'কিছু শহর ও ইউনিয়ন তালিকায় নেই। ওয়ার্ডের তালিকা নেই। প্রয়োজনে শুধু জেলা লিখুন।':
      'Some towns and unions are missing. Wards are unlisted. You can save a district only.'}{' '}
      <a href="https://github.com/nuhil/bangladesh-geocode" target="_blank" rel="noreferrer">Bangladesh Geocode</a></small>
  </fieldset>;
}
