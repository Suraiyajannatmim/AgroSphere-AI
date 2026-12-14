'use client';
import dynamic from 'next/dynamic';
import {useId,useState} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import {LoaderCircle,MapPin,Search,Check,Plus} from 'lucide-react';
import {request} from '@/lib/api';
import {BangladeshArea} from './bd-area';
import type {Area} from '@/lib/bd-area';
import {areaMapCenter} from '@/lib/area-map-center';
import type {Farm} from '@/lib/types';

const FarmMap=dynamic(()=>import('./farm-map'),{ssr:false,loading:()=> <div className="skeleton map"/>});
export type AreaSelection={latitude:number;longitude:number;label:string;district:string;country:string};
type Place=AreaSelection&{id:string;name:string};
type SearchResult={results:Place[];source_name:string};
type Perform=(fn:()=>Promise<unknown>,message?:string)=>Promise<void>;

export function LocationPicker({value,onChange,locale='en',area={}}:{value:AreaSelection|null;onChange:(area:AreaSelection|null)=>void;locale?:string;area?:Area}){
 const id=useId();const bn=locale==='bn';const t=(en:string,bnText:string)=>bn?bnText:en;
 const center=areaMapCenter(area);
 const [query,setQuery]=useState('');const [result,setResult]=useState<SearchResult>();
 const [searching,setSearching]=useState(false);const [error,setError]=useState('');
 const [latitude,setLatitude]=useState(value?.latitude.toString()??'');
 const [longitude,setLongitude]=useState(value?.longitude.toString()??'');
 const valid=latitude.trim()!==''&&longitude.trim()!==''&&Number.isFinite(Number(latitude))&&Number.isFinite(Number(longitude))&&Math.abs(Number(latitude))<=90&&Math.abs(Number(longitude))<=180;
 function choose(area:AreaSelection){onChange(area);setLatitude(String(area.latitude));setLongitude(String(area.longitude))}
 function point(lat:number,lon:number){choose({latitude:lat,longitude:lon,label:`Map point ${lat.toFixed(5)}, ${lon.toFixed(5)}`,district:'Selected area',country:''})}
 async function search(){
  if(query.trim().length<2)return;setSearching(true);setError('');setResult(undefined);
  try{setResult(await request<SearchResult>(`/locations/search?q=${encodeURIComponent(query.trim())}&language=${bn?'bn':'en'}`))}
  catch(e){setError((e as Error).message)}finally{setSearching(false)}
 }
 return <div className="location-picker">
  <label htmlFor={`${id}-search`}>{t('Search any area','যেকোনো এলাকা খুঁজুন')}</label>
  <div className="area-search-row"><input id={`${id}-search`} placeholder={t('Town, district or village, e.g. Sylhet','শহর, জেলা বা গ্রামের নাম লিখুন')} value={query} disabled={searching} maxLength={100} onChange={e=>{setQuery(e.target.value);setResult(undefined)}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void search()}}}/><button type="button" className="btn secondary" disabled={searching||query.trim().length<2} onClick={search}>{searching?<LoaderCircle className="spin" size={16}/>:<Search size={16}/>} {t('Search','খুঁজুন')}</button></div>
  {error&&<div className="error" role="alert">{error}</div>}
  {result&&<div className="area-results" aria-label={t('Area search results','অনুসন্ধানের ফলাফল')}>
   {result.results.length?result.results.map(area=><button type="button" className="area-result" key={area.id} onClick={()=>{choose(area);setResult(undefined);setQuery(area.name)}}><MapPin size={16}/><span><strong>{area.label}</strong><small>{area.latitude.toFixed(5)}, {area.longitude.toFixed(5)}</small></span></button>):<p className="helper">{t('No places found. Try a nearby town or select a point on the map.','কোনো এলাকা পাওয়া যায়নি। কাছাকাছি শহর খুঁজুন অথবা মানচিত্রে স্থান নির্বাচন করুন।')}</p>}
   <small className="helper">{result.source_name}</small>
  </div>}
  <FarmMap lat={value?.latitude??center.lat} lon={value?.longitude??center.lon} zoom={value?12:center.zoom} demo={!value} onSelect={point}/>
  {!value&&<p className="helper" role="status">{t('Map preview:','মানচিত্রের প্রাকদর্শন:')} {bn?center.bn:center.en}. {area.union?t('Union/ward coordinates are not available; refine the point within the upazila.','ইউনিয়ন/ওয়ার্ডের স্থানাঙ্ক নেই; উপজেলার মধ্যে সঠিক স্থান বাছুন।'):t('Choose your actual farm point on the map; the preview is not saved.','মানচিত্রে খামারের সঠিক স্থান বাছুন; প্রাকদর্শন সংরক্ষিত হয় না।')}</p>}
  <p className="helper">{t('Search worldwide, click anywhere on the map, or drag the pin. A selected point is not a surveyed farm boundary.','নাম দিয়ে খুঁজুন, মানচিত্রে ক্লিক করুন অথবা পিন সরান। নির্বাচিত বিন্দু জমির জরিপকৃত সীমানা নয়।')}</p>
  <div className="form-grid area-coordinates"><label htmlFor={`${id}-lat`}>{t('Latitude','অক্ষাংশ')}<input id={`${id}-lat`} inputMode="decimal" type="number" min="-90" max="90" step="any" value={latitude} onChange={e=>setLatitude(e.target.value)}/></label><label htmlFor={`${id}-lon`}>{t('Longitude','দ্রাঘিমাংশ')}<input id={`${id}-lon`} inputMode="decimal" type="number" min="-180" max="180" step="any" value={longitude} onChange={e=>setLongitude(e.target.value)}/></label></div>
  <div className="row wrap"><button type="button" className="btn secondary" disabled={!valid} onClick={()=>point(Number(latitude),Number(longitude))}>{t('Use coordinates','স্থানাঙ্ক ব্যবহার করুন')}</button>{value&&<button type="button" className="text-link" onClick={()=>{onChange(null);setLatitude('');setLongitude('')}}>{t('Clear selection','নির্বাচন মুছুন')}</button>}</div>
  {value&&<div className="selected-area" role="status"><MapPin size={18}/><div><strong>{value.label}</strong><small>{value.latitude.toFixed(5)}, {value.longitude.toFixed(5)} · {t('Preview — save below to apply','প্রাকদর্শন — প্রয়োগ করতে সংরক্ষণ করুন')}</small></div></div>}
 </div>;
}

export function FarmLocationEditor({farm,perform,locale='en'}:{farm:Farm;perform:Perform;locale?:string}){
 const qc=useQueryClient();const bn=locale==='bn';const t=(en:string,bnText:string)=>bn?bnText:en;
 const [open,setOpen]=useState(false);
 const [area,setArea]=useState<Area>(farm.area||{});
 const [district,setDistrict]=useState(farm.district);
 const [revision,setRevision]=useState(0);
 const [cleared,setCleared]=useState(false);
 function resetPoint(){
   if(selection)setCleared(true);
   setRevision(v=>v+1);setSelection(null);setConsent(false);
 }
 const [selection,setSelection]=useState<AreaSelection|null>(()=>farm.latitude!=null&&farm.longitude!=null?{latitude:farm.latitude,longitude:farm.longitude,label:farm.location_name||farm.district,district:farm.district,country:farm.country||''}:null);
 const [consent,setConsent]=useState(false);const [saving,setSaving]=useState(false);
 return <details onToggle={event=>setOpen(event.currentTarget.open)}>
  <summary>{farm.location_consent?t('Edit farm location','খামারের অবস্থান বদলান'):t('Set farm location','খামারের অবস্থান দিন')}</summary>
  {open&&<div className="farm-location-editor"><h3>{t('Choose your farm area','আপনার খামারের এলাকা নির্বাচন করুন')}</h3>
  <BangladeshArea locale={locale} area={area} change={(next,label)=>{
    if(next.district!==area.district||next.division!==area.division)setDistrict(label||'');
    setArea(next);resetPoint();
  }}/>
  {!area.district&&<label>{t('District / area name','জেলা / এলাকার নাম')}
    <input required maxLength={80} value={district} onChange={e=>{setDistrict(e.target.value);if(selection)resetPoint()}}/></label>}
  {cleared&&<p role="status">{t('Area changed. Choose your weather pin again if needed.','এলাকা বদলেছে। প্রয়োজনে আবার আবহাওয়ার স্থান বাছুন।')}</p>}
  <LocationPicker key={revision} area={area} value={selection} onChange={point=>{
    setSelection(point);setConsent(false);setCleared(false);
    if(point&&!area.district&&(point.district!=='Selected area'||!district))setDistrict(point.district);
  }} locale={locale}/>
  <label className="checkbox-label"><input type="checkbox" disabled={!selection} checked={consent} onChange={e=>setConsent(e.target.checked)}/>{t('Save this location for my farm and use it for live Open-Meteo weather. I confirm the pin matches the area.','এই অবস্থান খামারের জন্য সংরক্ষণ করুন এবং সরাসরি আবহাওয়ার তথ্যের জন্য Open-Meteo-তে ব্যবহার করুন। পিনটি এই এলাকার।')}</label>
  <button type="button" className="btn primary full" disabled={!district.trim()||!!(selection&&!consent)||saving||!!(area.ward&&!/^[1-9][0-9]{0,2}$/.test(area.ward))} onClick={async()=>{setSaving(true);try{await perform(async()=>{
   const pinOnly=selection&&!farm.area&&!area.division;
   const saved=await request<Farm>(`/farms/${farm.id}`+(pinOnly?'/location':''),{method:'PATCH',body:JSON.stringify({
     district:district.trim(),latitude:selection?.latitude??null,longitude:selection?.longitude??null,
     location_name:selection?.label??null,country:selection?.country??'',location_consent:!!selection&&consent,
     ...(!pinOnly&&{area:area.district?Object.fromEntries(Object.entries(area).filter(([,v])=>!!v)):null})
   })});
   setCleared(false);setConsent(false);
   qc.setQueryData<Farm[]>(['farms'],previous=>previous?.map(item=>item.id===saved.id?saved:item));
  },!selection?t('Area saved without a weather pin.','আবহাওয়ার পিন ছাড়া এলাকা সংরক্ষিত হয়েছে।'):t('Area saved. Live weather now uses your selected location.','এলাকা সংরক্ষিত হয়েছে। নির্বাচিত অবস্থানের আবহাওয়া দেখানো হচ্ছে।'))}finally{setSaving(false)}}}>{saving?<LoaderCircle className="spin" size={16}/>:<Check size={16}/>} {!selection?t('Save area without coordinates','স্থানাঙ্ক ছাড়া এলাকা সংরক্ষণ করুন'):t('Save area & use live weather','এলাকা সংরক্ষণ ও আবহাওয়া দেখুন')}</button>
 </div>}
 </details>;
}

export function FarmCreateForm({perform,locale='en'}:{perform:Perform;locale?:string}){
 const t=(en:string,bn:string)=>locale==='bn'?bn:en;
 const [name,setName]=useState('');
 const [district,setDistrict]=useState('');
 const [area,setArea]=useState<Area>({});
 const [selection,setSelection]=useState<AreaSelection|null>(null);
 const [consent,setConsent]=useState(false);
 const [saving,setSaving]=useState(false);
 const [cleared,setCleared]=useState(false);
 const [revision,setRevision]=useState(0);
 function clearPin(){
   if(selection)setCleared(true);
   setSelection(null);setConsent(false);setRevision(n=>n+1);
 }
 return <form onSubmit={async e=>{
   e.preventDefault();setSaving(true);
   try{await perform(async()=>{
     const savedArea=area.district?Object.fromEntries(Object.entries(area).filter(([,v])=>!!v)):null;
     await request('/farms',{method:'POST',body:JSON.stringify({
       name:name.trim(),district:district.trim(),area:savedArea,latitude:selection?.latitude??null,
       longitude:selection?.longitude??null,location_name:selection?.label??null,
       country:selection?.country??null,location_consent:!!selection&&consent})});
     setName('');setDistrict('');setArea({});clearPin();setCleared(false);
   },t('Farm saved','খামার সংরক্ষিত হয়েছে'))}finally{setSaving(false)}
 }}>
  <label>{t('Farm name','খামারের নাম')}<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>
  <BangladeshArea locale={locale} area={area} change={(next,label)=>{
    if(next.district!==area.district||next.division!==area.division)setDistrict(label||'');
    setArea(next);clearPin();
  }}/>
  {!area.district&&<label>{t('District / area name','জেলা / এলাকার নাম')}<input required maxLength={80} value={district}
    onChange={e=>{setDistrict(e.target.value);if(selection)clearPin()}}/></label>}
  {cleared&&<p role="status">{t('Area changed. Choose your weather pin again if needed.','এলাকা বদলেছে। প্রয়োজনে আবার আবহাওয়ার স্থান বাছুন।')}</p>}
  <LocationPicker key={revision} area={area} value={selection} onChange={point=>{
    setConsent(false);setCleared(false);setSelection(point);
    if(point&&!area.district&&!district)setDistrict(point.district);
  }} locale={locale}/>
  <label className="checkbox-label"><input type="checkbox" checked={consent} disabled={!selection} onChange={e=>setConsent(e.target.checked)}/>
    {t('I confirm the pin matches this area and consent to storing it for weather lookup. Clear the pin to save without coordinates.',
       'পিনটি এই এলাকার। আবহাওয়ার জন্য স্থানাঙ্ক সংরক্ষণে সম্মত। স্থানাঙ্ক ছাড়া রাখতে পিন সরান।')}</label>
  <div className="row wrap">
    <button type="submit" className="btn primary" disabled={saving||!name.trim()||!district.trim()||Boolean(selection&&!consent)}>
      <Plus size={17}/>{t('Create farm','খামার তৈরি করুন')}</button>
  </div>
 </form>;
}
