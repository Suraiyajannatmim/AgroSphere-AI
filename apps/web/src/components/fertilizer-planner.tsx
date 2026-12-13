'use client';
import {useState,useRef} from 'react';
import {request} from '@/lib/api';
import type {Plot} from '@/lib/types';
import {number,type Locale} from './farm-tools-data';
import {classes,fertilizerRanges,guide,type Crop,type Fertility} from '@/lib/fertilizer-planning';
import {reportDraft,type ReportReading} from '@/lib/soil-report-draft';

type Reading=ReportReading;
type Scan={readings:Reading[];warning:string};
export function SoilReportScanner({base,locale,onDraft}:{base:string;locale:Locale;onDraft:(draft:ReturnType<typeof reportDraft>)=>void}){
 const t=(en:string,bn:string)=>locale==='bn'?bn:en;
 const [verified,setVerified]=useState(false);
 const [file,setFile]=useState<File>();const [consent,setConsent]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [report,setReport]=useState<Scan>();const lock=useRef(false);
 async function scan(){
  if(!file||!consent||lock.current)return;
  lock.current=true;setBusy(true);setError('');setReport(undefined);setVerified(false);
  try{const data=new FormData();data.append('image',file);data.append('consent','yes');setReport(await request<Scan>(base+'/soil/scan',{method:'POST',body:data}));}
  catch(e){setError((e as Error).message);}finally{lock.current=false;setBusy(false);}
 }
 return <section id="soil-report" className="panel soil-feature"><h3>{t('AI soil report scanner','AI মাটি পরীক্ষার রিপোর্ট স্ক্যানার')}</h3>
 <p>{t('Turn a clear soil report photo into readable nutrient values. Cover personal identifiers before uploading.','মাটি পরীক্ষার একটি পরিষ্কার ছবি থেকে পুষ্টির তথ্য পড়ুন। ব্যক্তিগত তথ্য ঢেকে দিন।')}</p>
 <label>{t('Report image (JPG, PNG, WebP, up to 8 MB)','রিপোর্টের ছবি (JPG, PNG, WebP, সর্বোচ্চ ৮ MB)')}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e=>{const f=e.target.files?.[0];setFile(f&&f.size<=8*1024*1024?f:undefined);setError(f&&f.size>8*1024*1024?t('Image too large','ছবি বড়'): '');setReport(undefined);setConsent(false);setVerified(false);}}/></label>
 <label className="checkbox-label"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/> {t('I consent to sending this image to Groq for transcription. AgroSphere does not save the report image.','রিপোর্ট পড়তে ছবিটি গ্রক-এ পাঠাতে সম্মত। AgroSphere রিপোর্টের ছবি সংরক্ষণ করে না।')}</label>
 <button className="btn primary" type="button" disabled={!file||!consent||busy} onClick={()=>void scan()}>{busy?t('Reading report…','রিপোর্ট পড়া হচ্ছে…'):t('Scan report','রিপোর্ট স্ক্যান করুন')}</button>
 {error&&<p role="alert">{error}</p>}{report&&<div aria-live="polite"><p><strong>{t('Unverified AI transcription — compare every entry with the original.','যাচাইহীন AI পাঠ — মূল রিপোর্টের সঙ্গে প্রতিটি মান মিলিয়ে নিন।')}</strong></p>{report.warning&&<p>{report.warning}</p>}{report.readings.length>0?<div className="table-wrap"><table><thead><tr><th>{t('Printed nutrient','পুষ্টি')}</th><th>{t('Value and unit','মান ও একক')}</th><th>{t('Method','পদ্ধতি')}</th><th>{t('Printed class','রিপোর্টের শ্রেণি')}</th></tr></thead><tbody>{report.readings.map((r,i)=><tr key={i}><td>{r.label}</td><td>{r.value} {r.unit||t('(unit unknown)','(একক অজানা)')}</td><td>{r.method||'—'}</td><td>{r.interpretation||'—'}</td></tr>)}</tbody></table></div>:<p>{t('No reliable entries found.','নির্ভরযোগ্য তথ্য পাওয়া যায়নি।')}</p>}{Object.keys(reportDraft(report.readings).values).length>0&&<div className="soil-review-actions"><label className="checkbox-label"><input type="checkbox" checked={verified} onChange={e=>setVerified(e.target.checked)}/>{t('I compared these entries and units with the original report.','মূল রিপোর্টের সঙ্গে মান ও একক মিলিয়েছি।')}</label><button type="button" className="btn secondary" disabled={!verified} onClick={()=>onDraft(reportDraft(report.readings))}>{t('Copy compatible readings to record','মিলে যাওয়া মান রেকর্ডে নিন')}</button></div>}<p>{t('Only matching units are copied. Review and save the editable record yourself. Fertility classes must be confirmed separately.','শুধু মিলে যাওয়া এককের মান নেওয়া হবে। সম্পাদনাযোগ্য রেকর্ড যাচাই করে নিজে সংরক্ষণ করুন। উর্বরতা শ্রেণি আলাদাভাবে নিশ্চিত করুন।')}</p></div>}
 </section>;
}

export function FertilizerPlanner({plot,locale}:{plot:Plot;locale:Locale}){
 const t=(en:string,bn:string)=>locale==='bn'?bn:en;
 const [crop,setCrop]=useState<Crop>(plot.crop==='potato'?'potato':'tomato_winter');
 const [soil,setSoil]=useState<string[]>(['','','']);const [grade,setGrade]=useState(['46','46','60']);const [prices,setPrices]=useState(['','','']);const [confirmed,setConfirmed]=useState(false);
 const supported=plot.crop==='potato'||plot.crop==='tomato';
 const result=supported&&confirmed&&soil.every(Boolean)&&grade.every(v=>v.trim())?fertilizerRanges(crop,soil as Fertility[],Number(plot.area_acres),grade.map(Number)):null;
 const names=[t('Urea (N)','ইউরিয়া (N)'),t('TSP (P₂O₅)','টিএসপি (P₂O₅)'),t('MoP (K₂O)','এমওপি (K₂O)')];
 const classNames=[t('Optimum','উপযুক্ত'),t('Medium','মধ্যম'),t('Low','কম'),t('Very low','অতি কম')];
 const fmt=(x:number)=>number(x,locale,2);
 const costReady=prices.every(v=>v.trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=100000);
 return <section id="soil-fertilizer" className="panel soil-feature"><h3>{t('Smart fertilizer planner','স্মার্ট সার পরিকল্পনা')}</h3><p>{plot.name} · {fmt(Number(plot.area_acres))} {t('acres','একর')}</p>
 <p>{t('Plan seasonal NPK fertilizer ranges and costs using confirmed soil fertility classes. BARC FRG-2024 · not an exact dose.','নিশ্চিত মাটির উর্বরতা শ্রেণি অনুযায়ী মৌসুমি NPK সারের সীমা ও খরচ হিসাব করুন। BARC FRG-2024 · নির্দিষ্ট মাত্রা নয়।')}</p>
 {!supported?<p>{t('Verified tables currently cover potato and winter/summer tomato only. Ask an extension officer for this crop.','যাচাই করা টেবিল আপাতত আলু ও শীত/গ্রীষ্মকালীন টমেটোর জন্য। এই ফসলের জন্য কৃষি কর্মকর্তার পরামর্শ নিন।')}</p>:<>
 {plot.crop==='tomato'&&<label>{t('Season','মৌসুম')}<select value={crop} onChange={e=>{setCrop(e.target.value as Crop);setConfirmed(false);}}><option value="tomato_winter">{t('Winter tomato','শীতকালীন টমেটো')}</option><option value="tomato_summer">{t('Summer tomato','গ্রীষ্মকালীন টমেটো')}</option></select></label>}
 <p>{t('Guide yield goal','গাইডের ফলন লক্ষ্য')}: {crop==='potato'?'30 ± 3':crop==='tomato_winter'?'75 ± 7.5':'45 ± 4.5'} t/ha</p>
 <div className="form-grid">{['N','P','K'].map((n,i)=><label key={n}>{n} · {t('Confirmed fertility class','নিশ্চিত উর্বরতা শ্রেণি')}<select value={soil[i]} onChange={e=>{setSoil(old=>old.map((v,j)=>j===i?e.target.value:v));setConfirmed(false);}}><option value="">{t('Select confirmed class','নিশ্চিত শ্রেণি বেছে নিন')}</option>{classes.map((c,j)=><option key={c} value={c}>{classNames[j]}</option>)}</select></label>)}
 {names.map((n,i)=><label key={n}>{n} · {t('Bag grade % (check label)','বস্তায় লেখা গ্রেড %')}<input type="number" min="0.1" max="100" step="any" value={grade[i]} onChange={e=>setGrade(old=>old.map((v,j)=>j===i?e.target.value:v))}/></label>)}
 {names.map((n,i)=><label key={n}>{n} · {t('Price BDT/kg (optional)','দাম টাকা/কেজি (ঐচ্ছিক)')}<input type="number" min="0" max="100000" step="any" value={prices[i]} onChange={e=>setPrices(old=>old.map((v,j)=>j===i?e.target.value:v))}/></label>)}</div>
 <label className="checkbox-label"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> {t('I checked the guide variety/yield scope and all three laboratory fertility classes with a qualified adviser.','গাইডের জাত ও ফলন লক্ষ্য এবং তিনটি উর্বরতা শ্রেণি কৃষি পরামর্শকের সঙ্গে যাচাই করেছি।')}</label>
 {result&&<div aria-live="polite"><dl className="farm-tool-totals">{result.map((r,i)=><div key={i}><dt>{names[i]} · {t('seasonal product range','মৌসুমি সারের সীমা')}</dt><dd>{fmt(r.kg[0])}–{fmt(r.kg[1])} kg</dd><small>{r.nutrient[0]}–{r.nutrient[1]} kg/ha {['N','P','K'][i]}</small></div>)}</dl>{costReady&&<p>{t('Estimated purchase cost range','আনুমানিক ক্রয় খরচ')}: ৳{fmt(result.reduce((s,r,i)=>s+r.kg[0]*Number(prices[i]),0))}–৳{fmt(result.reduce((s,r,i)=>s+r.kg[1]*Number(prices[i]),0))}</p>}<p>{t('Do not apply this full seasonal range at once. Ask your adviser to select an exact dose and split schedule, accounting for earlier applications and other nutrients.','এই মৌসুমি সীমা একবারে প্রয়োগ করবেন না। আগের সার ও অন্যান্য পুষ্টি বিবেচনায় সঠিক মাত্রা ও কিস্তি কৃষি কর্মকর্তার কাছ থেকে নিন।')}</p></div>}
 </>}
 <a href={guide} target="_blank" rel="noreferrer">BARC FRG 2024 · {t('printed pp. 91, 98–99','মুদ্রিত পৃষ্ঠা ৯১, ৯৮–৯৯')}</a>
 </section>;
}
