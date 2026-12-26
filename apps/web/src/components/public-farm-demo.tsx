'use client';

import Link from 'next/link';
import {useEffect, useState} from 'react';
import {ArrowLeft, ArrowRight, Check, ChevronRight, CloudRain, RotateCcw, Satellite, ShoppingBasket, Sprout} from 'lucide-react';
import styles from './public-farm-demo.module.css';

type Lens = 'satellite' | 'crop' | 'water' | 'market';
const lenses = ['satellite','crop','water','market'] as const;
const isLens = (value: string): value is Lens => lenses.some(lens => lens === value);

const observations = [
  {name:'North', bn:'উত্তর', before:0.68, after:0.71},
  {name:'East', bn:'পূর্ব', before:0.65, after:0.54},
  {name:'South', bn:'দক্ষিণ', before:0.62, after:0.65},
  {name:'West', bn:'পশ্চিম', before:0.72, after:0.69},
];

export function PublicFarmDemo({locale}: {locale:'en'|'bn'}) {
  const t = (en:string,bn:string)=>locale==='bn'?bn:en;
  const [lens,setLens]=useState<Lens>('satellite');
  const [zone,setZone]=useState(1);
  const [date,setDate]=useState<'before'|'after'>('after');
  const [checks,setChecks]=useState<string[]>([]);
  const [rain,setRain]=useState(12);
  const [quantity,setQuantity]=useState(100);
  const [transport,setTransport]=useState(350);
  const [done,setDone]=useState<Lens[]>([]);
  useEffect(()=>{
    const sync=()=>{const hash=window.location.hash.slice(1); if(isLens(hash))setLens(hash);};
    sync();
    window.addEventListener('hashchange',sync);
    return()=>window.removeEventListener('hashchange',sync);
  },[]);
  const choose=(next:Lens)=>{
    setLens(next);
    window.history.replaceState(null,'','#'+next);
  };
  const reset=()=>{setZone(1);setDate('after');setChecks([]);setRain(12);setQuantity(100);setTransport(350);setDone([]);choose('satellite');};
  const infos=[
    {id:'satellite' as const,icon:Satellite,name:t('Field watch','জমি পর্যবেক্ষণ'),subtitle:t('Compare vegetation','উদ্ভিদের তুলনা')},
    {id:'crop' as const,icon:Sprout,name:t('AgroDoctor','অ্যাগ্রোডক্টর'),subtitle:t('Inspect crop evidence','ফসলের প্রমাণ পরীক্ষা')},
    {id:'water' as const,icon:CloudRain,name:t('Water planner','সেচ পরিকল্পনা'),subtitle:t('Explore rain scenarios','বৃষ্টির পরিস্থিতি')},
    {id:'market' as const,icon:ShoppingBasket,name:t('Market desk','বাজার'),subtitle:t('Compare net income','নিট আয় তুলনা')},
  ];
  const info=infos.find(item=>item.id===lens)!;
  const current=observations[zone];
  const delta=current.after-current.before;
  const money=(n:number)=>'৳'+n.toLocaleString(locale==='bn'?'bn-BD':'en-BD');
  const farmNet=quantity*30, marketNet=quantity*36-transport;
  const items=[
    {id:'leaf',label:t('Inspect the underside of affected leaves','আক্রান্ত পাতার নিচের অংশ দেখুন')},
    {id:'spread',label:t('Check whether symptoms occur on nearby plants','পাশের গাছে একই লক্ষণ আছে কি না দেখুন')},
    {id:'photo',label:t('Capture a clear close-up for expert review','বিশেষজ্ঞের জন্য পরিষ্কার কাছের ছবি তুলুন')},
  ];
  return <main className={styles.demo} lang={locale}>
    <header className={styles.header}>
      <Link className={styles.brand} href={`/${locale}`}><Sprout size={24}/>AgroSphere</Link>
      <div className={styles.headerLinks}>
        <Link href={`/${locale==='en'?'bn':'en'}/demo#${lens}`}>{locale==='en'?'বাংলা':'English'}</Link>
        <Link href={`/${locale}`}><ArrowLeft size={16}/>{t('Back to sign in','সাইন ইন পেজে ফিরুন')}</Link>
      </div>
    </header>
    <section className={styles.intro}>
      <div><p className={styles.eyebrow}>{t('Interactive sample farm','ইন্টারঅ্যাকটিভ নমুনা খামার')}</p>
        <h1>{t('Make the next farm decision.','খামারের পরবর্তী সিদ্ধান্ত নিন।')}</h1>
        <p>{t('Try four connected workflows. All values are illustrative; no live satellite, AI, weather or market request is made. Nothing is saved to a real account.','চারটি সংযুক্ত কাজ করে দেখুন। সব মান নমুনা; লাইভ স্যাটেলাইট, এআই, আবহাওয়া বা বাজার তথ্য আনা হয় না। আসল অ্যাকাউন্টে কিছু সংরক্ষণ হয় না।')}</p></div>
      <button className={styles.reset} onClick={reset}><RotateCcw size={17}/>{t('Reset demo','ডেমো রিসেট')}</button>
    </section>
    <div className={styles.workspace}>
      <aside className={styles.rail} aria-label={t('Demo workflows','ডেমোর কাজ')}>
        <div className={styles.farm}><Sprout size={24}/><div><strong>{t('Sample tomato farm','নমুনা টমেটো খামার')}</strong><small>{t('Illustrative plot','নমুনা জমি')}</small></div></div>
        {infos.map(({id,icon:Icon,name,subtitle})=><button className={styles.lensButton} key={id} onClick={()=>choose(id)} aria-pressed={lens===id}>
          <Icon size={22}/><span><strong>{name}</strong><small>{subtitle}</small></span>{done.includes(id)?<Check size={17}/>:<ChevronRight size={16}/>}
        </button>)}
        <div className={styles.progress}><span>{t('Workflows reviewed','পর্যালোচিত কাজ')}: {done.length}/4</span><div><i style={{width:`${done.length*25}%`}}/></div></div>
      </aside>
      <section className={styles.panel} aria-labelledby="demo-panel-title">
        <header className={styles.panelHead}><div><span className={styles.sample}>{t('Sample data','নমুনা তথ্য')}</span><h2 id="demo-panel-title">{info.name}</h2></div><info.icon size={34}/></header>
        {lens==='satellite'&&<>
          <p>{t('Select an observation date and a zone. Compare the sample vegetation index (NDVI) across the two dates.','পর্যবেক্ষণের তারিখ ও অঞ্চল বেছে নিন। দুই তারিখের নমুনা উদ্ভিদ সূচক (NDVI) তুলনা করুন।')}</p>
          <div className={styles.segment} aria-label={t('Observation date','পর্যবেক্ষণের তারিখ')}>
            <button aria-pressed={date==='before'} onClick={()=>setDate('before')}>{t('Day 1','প্রথম দিন')}</button>
            <button aria-pressed={date==='after'} onClick={()=>setDate('after')}>{t('Day 15','১৫তম দিন')}</button>
          </div>
          <div className={styles.split}>
            <div className={styles.plot}>
              <small>{t('Schematic plot · not satellite imagery','জমির নমুনা চিত্র · স্যাটেলাইট ছবি নয়')}</small>
              <div className={styles.zones}>
                {observations.map((obs,i)=><button key={obs.name} aria-pressed={zone===i} onClick={()=>setZone(i)} style={{background:obs[date]<0.60?'#bfa85a':obs[date]<0.67?'#71994e':'#3d794b',color:obs[date]>=0.67?'#fff':'#101e12'}}>
                  <span>{t(obs.name,obs.bn)}</span><strong>{obs[date].toFixed(2)}</strong>{zone===i&&<Check size={17}/>}
                </button>)}
              </div>
              <div className={styles.legend}><span><i style={{background:'#bfa85a'}}/>{t('Lower','কম')}</span><span><i style={{background:'#71994e'}}/>{t('Medium','মাঝারি')}</span><span><i style={{background:'#3d794b'}}/>{t('Higher','বেশি')}</span></div>
            </div>
            <div className={styles.metric}>
              <span>{t(current.name,current.bn)} · NDVI</span>
              <strong>{current[date].toFixed(2)}</strong>
              <p>{t('Change across dates','দুই তারিখের পরিবর্তন')}: <b>{delta>=0?'+':''}{delta.toFixed(2)}</b></p>
              <p>{delta<0?t('This zone has a lower sample value. Inspect the plants before deciding why.','এই অঞ্চলের নমুনা মান কমেছে। কারণ জানার আগে গাছ পরীক্ষা করুন।'):t('This sample zone is stable or greener. Confirm conditions on the ground.','এই নমুনা অঞ্চলের মান স্থিতিশীল বা বেড়েছে। সরাসরি অবস্থা পরীক্ষা করুন।')}</p>
            </div>
          </div>
        </>}
        {lens==='crop'&&<>
          <p>{t('Practice recording observations before asking for a crop assessment. This photo illustrates a workflow, not a disease diagnosis.','ফসলের মূল্যায়ন চাওয়ার আগে পর্যবেক্ষণ নথিভুক্ত করে দেখুন। ছবিটি কাজের উদাহরণ, রোগ নির্ণয় নয়।')}</p>
          <div className={styles.split}>
            <div className={styles.cropPhoto} role="img" aria-label={t('Illustrative tomato plants','টমেটো গাছের উদাহরণ')}><span>{t('Sample photo','নমুনা ছবি')}</span></div>
            <div className={styles.metric}>
              <h3>{t('Evidence checklist','প্রমাণের তালিকা')}</h3>
              {items.map(item=><label className={styles.check} key={item.id}><input type="checkbox" checked={checks.includes(item.id)} onChange={e=>setChecks(prev=>e.target.checked?[...prev,item.id]:prev.filter(id=>id!==item.id))}/>{item.label}</label>)}
              <p>{checks.length}/3 {t('observations checked','পর্যবেক্ষণ চিহ্নিত')}</p>
              <p>{checks.length===3?t('Evidence checklist complete. In the signed-in product, submit your own crop photo for screening.','প্রমাণের তালিকা পূর্ণ। সাইন ইন করলে নিজের ফসলের ছবি স্ক্রিনিংয়ের জন্য দিন।'):t('Complete the checklist to prepare for expert review.','বিশেষজ্ঞ পর্যালোচনার জন্য তালিকাটি পূরণ করুন।')}</p>
            </div>
          </div>
        </>}
        {lens==='water'&&<>
          <p>{t('Change the sample rainfall to see how it compares with a hypothetical 20 mm water target. This is arithmetic, not an irrigation prescription.','নমুনা বৃষ্টি পরিবর্তন করে ২০ মিমি কাল্পনিক পানির লক্ষ্যের সাথে তুলনা করুন। এটি হিসাব, সেচের নির্দেশনা নয়।')}</p>
          <div className={styles.split}>
            <div className={styles.control}><CloudRain size={35}/><label htmlFor="sample-rain">{t('Scenario rainfall','নমুনা বৃষ্টিপাত')} <b>{rain} mm</b></label><input id="sample-rain" type="range" min={0} max={40} step={1} value={rain} onChange={e=>setRain(Number(e.target.value))}/>
              <div className={styles.rangeTicks}><span>0 mm</span><span>40 mm</span></div>
              <div className={styles.rainBars}><div><span>{t('Target','লক্ষ্য')} · 20 mm</span><i style={{width:'50%',background:'#b6d88b'}}/></div><div><span>{t('Rain','বৃষ্টি')} · {rain} mm</span><i style={{width:`${rain/40*100}%`,background:'#73aac0'}}/></div></div>
            </div>
            <div className={styles.metric}><span>{t('Unmet sample target','নমুনা লক্ষ্যের ঘাটতি')}</span><strong>{Math.max(0,20-rain)} <small>mm</small></strong><p>{rain>=20?t('Rain meets or exceeds the hypothetical target. Check drainage and actual soil moisture.','বৃষ্টি কাল্পনিক লক্ষ্য পূরণ করেছে। নিষ্কাশন ও আসল মাটির আর্দ্রতা পরীক্ষা করুন।'):t('Rain is below the hypothetical target. Check actual soil moisture before making any irrigation decision.','বৃষ্টি কাল্পনিক লক্ষ্যের নিচে। সেচের সিদ্ধান্তের আগে আসল মাটির আর্দ্রতা পরীক্ষা করুন।')}</p></div>
          </div>
        </>}
        {lens==='market'&&<>
          <p>{t('Compare two hypothetical buyers after transport costs. Edit quantity and transport to explore the trade-off.','পরিবহন খরচ বাদ দিয়ে দুই কাল্পনিক ক্রেতা তুলনা করুন। পরিমাণ ও খরচ পরিবর্তন করে দেখুন।')}</p>
          <div className={styles.split}>
            <div className={styles.control}>
              <label htmlFor="sample-weight">{t('Quantity','পরিমাণ')} <b>{quantity} kg</b></label><input id="sample-weight" type="range" min={10} max={500} step={10} value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/>
              <label htmlFor="sample-fare">{t('Market transport cost','বাজার পরিবহন খরচ')} <b>{money(transport)}</b></label><input id="sample-fare" type="range" min={0} max={2500} step={50} value={transport} onChange={e=>setTransport(Number(e.target.value))}/>
              <div className={styles.buyer}><span>{t('Farm gate','খামারের দর')} · ৳30/kg</span><strong>{money(farmNet)}</strong></div>
              <div className={styles.buyer}><span>{t('Market buyer','বাজারের ক্রেতা')} · ৳36/kg</span><strong>{money(marketNet)}</strong></div>
            </div>
            <div className={styles.metric}><span>{t('Higher sample net income','বেশি নমুনা নিট আয়')}</span><strong>{marketNet===farmNet?t('Tie','সমান'):marketNet>farmNet?t('Market','বাজার'):t('Farm gate','খামার')}</strong><p>{t('Difference','পার্থক্য')}: <b>{money(Math.abs(marketNet-farmNet))}</b></p><p>{t('These are assumed prices, not verified market rates. Other costs and product quality may change the result.','এগুলো কাল্পনিক দর, যাচাইকৃত বাজারদর নয়। অন্য খরচ ও পণ্যের মান ফল বদলাতে পারে।')}</p></div>
          </div>
        </>}
        <footer className={styles.panelFoot}>
          <button className={styles.complete} aria-pressed={done.includes(lens)} onClick={()=>setDone(prev=>prev.includes(lens)?prev.filter(item=>item!==lens):[...prev,lens])}><Check size={17}/>{done.includes(lens)?t('Reviewed','পর্যালোচিত'):t('Mark as reviewed','পর্যালোচিত হিসেবে চিহ্নিত')}</button>
          {lens!=='market'?<button className={styles.next} onClick={()=>choose(lenses[lenses.indexOf(lens)+1])}>{t('Next workflow','পরের কাজ')}<ArrowRight size={17}/></button>:<Link className={styles.next} href={`/${locale}`}>{t('Return to AgroSphere','অ্যাগ্রোস্ফিয়ারে ফিরুন')}<ArrowRight size={17}/></Link>}
        </footer>
      </section>
    </div>
  </main>;
}
