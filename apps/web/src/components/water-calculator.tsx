'use client';
import {useState} from 'react';
import type {Plot} from '@/lib/types';
import {number,type Locale} from './farm-tools-data';
import {irrigationVolume} from '@/lib/irrigation-volume';

export function WaterCalculator({plot,locale}:{plot:Plot;locale:Locale}){
 const t=(en:string,bn:string)=>locale==='bn'?bn:en;
 const [mode,setMode]=useState<'target'|'root'|'paddy'>(plot.crop==='rice'?'paddy':'target');
 const [irrigationMethod,setIrrigationMethod]=useState<'surface'|'sprinkler'|'drip'|'custom'>('surface');
 const efficiencies={surface:60,sprinkler:75,drip:90} as const;
 const [result,setResult]=useState<ReturnType<typeof irrigationVolume>>(null);
 const [error,setError]=useState(false);
 function calculate(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  const data=new FormData(e.currentTarget);
  const n=(key:string)=>{const v=String(data.get(key)??'').trim();return v===''?NaN:Number(v);};
  const flow=String(data.get('flow')??'').trim();
  const balance=mode==='root'?{method:'root' as const,rootDepthCm:n('root'),fieldCapacityPct:n('capacity'),currentMoisturePct:n('moisture')}:mode==='paddy'?{method:'paddy' as const,targetDepthCm:n('target'),currentDepthCm:n('current')}:{method:'target' as const,depthMm:n('depth'),effectiveRainMm:n('rain'),alreadyAppliedMm:n('applied')};
  const output=irrigationVolume({areaAcres:Number(plot.area_acres),efficiencyPct:irrigationMethod==='custom'?n('efficiency'):efficiencies[irrigationMethod],flowLMin:flow?Number(flow):null,balance});
  setResult(output);setError(!output);
 }
 const input=(key:string,label:string,min:number,max:number,required=true,defaultValue?:string)=><label key={key}>{label}<input name={key} type="number" min={min} max={max} step="any" required={required} defaultValue={defaultValue}/></label>;
 return <section className="panel" aria-labelledby="water-calculator-heading">
  <h3 id="water-calculator-heading">{t('Smart water calculator','স্মার্ট সেচের পানি হিসাব')}</h3>
  <p>{plot.name} · {number(plot.area_acres,locale)} {t('acres','একর')}</p>
  <p>{t('Calculate liters from your measured field conditions or an adviser’s target irrigation depth. Works even when weather services are unavailable.','জমির বাস্তব পরিমাপ বা কৃষি পরামর্শকের নির্ধারিত পানির গভীরতা থেকে লিটার হিসাব করুন। আবহাওয়া সেবা বন্ধ থাকলেও কাজ করবে।')}</p>
  <details className="panel"><summary>{t('Change calculation method (optional)','হিসাবের পদ্ধতি বদলান (ঐচ্ছিক)')}</summary>
<label>{t('Calculation method','হিসাবের পদ্ধতি')}<select value={mode} onChange={e=>{setMode(e.target.value as typeof mode);setResult(null);setError(false);}}><option value="target">{t('Known irrigation depth','নির্ধারিত পানির গভীরতা')}</option><option value="root">{t('Measured root-zone moisture','শিকড়ের স্তরে মাপা আর্দ্রতা')}</option>{plot.crop==='rice'&&<option value="paddy">{t('Paddy standing-water depth','ধানের জমিতে দাঁড়ানো পানির গভীরতা')}</option>}</select></label>
  </details>
  <form key={mode} onSubmit={calculate} onChange={()=>{setResult(null);setError(false);}}>
   <div className="form-grid">
    {mode==='target'?<>{input('depth',t('Target net water depth (mm)','নির্ধারিত পানির গভীরতা (মিমি)'),0,1000)}</>:mode==='root'?<>{input('root',t('Effective root depth (cm)','শিকড়ের কার্যকর গভীরতা (সেমি)'),0.1,200)}{input('capacity',t('Measured field capacity (% by volume)','মাটির পানি ধারণক্ষমতা (আয়তন %)'),0.1,75)}{input('moisture',t('Measured root-zone moisture (% by volume)','শিকড়ের স্তরের মাপা আর্দ্রতা (আয়তন %)'),0,75)}</>:<>{input('target',t('Adviser-approved target standing depth (cm)','পরামর্শক নির্ধারিত পানির গভীরতা (সেমি)'),0,100)}{input('current',t('Current measured standing depth (cm)','বর্তমানে মাপা পানির গভীরতা (সেমি)'),0,100)}</>}
    <label>{t('How do you water your field?','কীভাবে জমিতে সেচ দেন?')}<select value={irrigationMethod} onChange={e=>{setIrrigationMethod(e.target.value as typeof irrigationMethod);setResult(null);setError(false);}}><option value="surface">{t('Surface / flood / furrow','প্লাবন / নালা সেচ')}</option><option value="sprinkler">{t('Sprinkler','স্প্রিংকলার সেচ')}</option><option value="drip">{t('Drip irrigation','ড্রিপ সেচ')}</option><option value="custom">{t('Other / measured efficiency','অন্যান্য / মাপা কার্যকারিতা')}</option></select></label>
    {irrigationMethod==='custom'?input('efficiency',t('Measured or estimated efficiency (%)','মাপা বা আনুমানিক কার্যকারিতা (%)'),10,100):null}
   </div>
   <details className="panel"><summary>{t('Optional details: rain, previous watering, pump','ঐচ্ছিক তথ্য: বৃষ্টি, আগের সেচ, পাম্প')}</summary><div className="form-grid">
    {mode==='target'&&<>{input('rain',t('Effective rainfall for this target (mm)','এই হিসাবের কার্যকর বৃষ্টি (মিমি)'),0,1000,true,'0')}{input('applied',t('Net irrigation already applied (mm)','ইতিমধ্যে দেওয়া কার্যকর সেচ (মিমি)'),0,1000,true,'0')}</>}
    {input('flow',t('Pump flow (liters/min, optional)','পাম্পের প্রবাহ (লিটার/মিনিট, ঐচ্ছিক)'),0.001,100000,false)}
   </div>{mode==='target'&&<p className="helper">{t('Rain and previous watering default to zero. Update them if water has already reached your field.','বৃষ্টি ও আগের সেচ শূন্য ধরা হয়েছে। জমিতে পানি পেয়ে থাকলে তথ্য দিন।')}</p>}</details>
   <p id="efficiency-note" className="helper">{t('Typical planning defaults, not measured field efficiency. Choose Other to enter a known value.','এগুলো পরিকল্পনার আনুমানিক মান, জমিতে মাপা কার্যকারিতা নয়। জানা মান দিতে অন্যান্য বেছে নিন।')}</p>
   {irrigationMethod!=='custom'&&<p className="helper">{t('Estimated efficiency: ','আনুমানিক কার্যকারিতা: ')}{efficiencies[irrigationMethod]}%</p>}
   {mode==='root'&&<p className="helper">{t('Use measured average root-zone volumetric moisture and measured field capacity. Do not substitute satellite relative saturation or shallow modeled moisture. Refill to field capacity is a volume estimate, not a decision about when to irrigate.','শিকড়ের স্তরের মাপা গড় আর্দ্রতা ও পানি ধারণক্ষমতা দিন। উপগ্রহের আপেক্ষিক সম্পৃক্ততা বা উপরিভাগের অনুমান ব্যবহার করবেন না। এটি পানির পরিমাণের হিসাব, কখন সেচ দেবেন তার নির্দেশ নয়।')}</p>}
   {mode==='paddy'&&<p className="helper">{t('This only estimates the volume to raise standing water to your chosen depth. It excludes future seepage, percolation and evaporation. Follow local rice irrigation guidance.','এটি শুধু নির্ধারিত গভীরতা পর্যন্ত পানি বাড়ানোর হিসাব। ভবিষ্যৎ চুইয়ে যাওয়া ও বাষ্পীভবন অন্তর্ভুক্ত নয়। স্থানীয় ধান সেচের পরামর্শ অনুসরণ করুন।')}</p>}
   <button className="btn primary" type="submit">{t('Calculate water needed','প্রয়োজনীয় পানি হিসাব করুন')}</button>
  </form>
  {error&&<p role="alert">{t('Check the values and units before calculating.','মান ও একক ঠিক করে আবার হিসাব করুন।')}</p>}
  {result&&<div aria-live="polite"><dl className="farm-tool-totals"><div><dt>{t('Net water needed','জমিতে কার্যকর পানি')}</dt><dd>{number(result.netLiters,locale,1)} L</dd></div><div><dt>{t('Water to supply including losses','ক্ষয়সহ সরবরাহের পানি')}</dt><dd>{number(result.grossLiters,locale,1)} L</dd></div><div><dt>{t('Net depth','কার্যকর গভীরতা')}</dt><dd>{number(result.netMm,locale,2)} mm</dd></div>{result.pumpMinutes!==null&&<div><dt>{t('Estimated pump run time','পাম্প চালানোর আনুমানিক সময়')}</dt><dd>{number(result.pumpMinutes,locale,1)} {t('min','মিনিট')}</dd></div>}</dl><p>{result.netLiters===0?t('No additional water is indicated by the entered values.','আপনার দেওয়া তথ্য অনুযায়ী অতিরিক্ত পানি দরকার নেই।'):t('Planning estimate based on your entries, not a measured irrigation prescription. Check drainage and actual field conditions.','আপনার তথ্যের ভিত্তিতে অনুমান। জমির পানি নিষ্কাশন ও বাস্তব অবস্থা যাচাই করুন।')}</p></div>}
 </section>;
}
