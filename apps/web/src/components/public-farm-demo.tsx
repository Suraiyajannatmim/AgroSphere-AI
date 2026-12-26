'use client';

import Link from 'next/link';
import {useEffect, useState} from 'react';
import {ArrowLeft, ArrowRight, Camera, Check, ChevronRight, CloudRain, Download, Home, Info, ListChecks, MapPin, Moon, RotateCcw, Satellite, ShoppingBasket, Sprout, Sun} from 'lucide-react';
import {FarmHome} from './farm-home';
import type {Action,Farm,Plot} from '@/lib/types';
import styles from './public-farm-demo.module.css';

type Step = 'home' | 'crop' | 'satellite' | 'water' | 'market' | 'summary';
type Task = Exclude<Step,'home'|'summary'>;
const tasks:Task[]=['crop','satellite','water','market'];
const steps:Step[]=['home',...tasks,'summary'];
const isStep=(v:string):v is Step=>steps.some(step=>step===v);
const observations=[
  {name:'North',bn:'উত্তর',before:0.68,after:0.71},
  {name:'East',bn:'পূর্ব',before:0.65,after:0.54},
  {name:'South',bn:'দক্ষিণ',before:0.62,after:0.65},
  {name:'West',bn:'পশ্চিম',before:0.72,after:0.69},
];
const meta={mode:'demo',source_name:'Synthetic demo fixture',is_simulated:true};
function sampleLink(path:string) {
  if(path.startsWith('#'))return path;
  if(path.includes('/field-watch/'))return '#satellite';
  if(path.startsWith('agrodoctor'))return '#crop';
  if(path.startsWith('market'))return '#market';
  if(path.includes('irrigation')||path.includes('weather'))return '#water';
  return '#summary';
}

export function PublicFarmDemo({locale}: {locale:'en'|'bn'}) {
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const [step,setStep]=useState<Step>('home');
  const [dark,setDark]=useState(false);
  const [zone,setZone]=useState(1);
  const [date,setDate]=useState<'before'|'after'>('after');
  const [sampleChecked,setSampleChecked]=useState(false);
  const [checks,setChecks]=useState<string[]>([]);
  const [rain,setRain]=useState(12);
  const [quantity,setQuantity]=useState(100);
  const [transport,setTransport]=useState(350);
  const [done,setDone]=useState<Task[]>([]);
  const [checkedActions,setCheckedActions]=useState<Task[]>([]);

  useEffect(()=>{
    const sync=()=>{const hash=window.location.hash.slice(1);if(isStep(hash)||!hash){setStep(isStep(hash)?hash:'home');window.scrollTo(0,0);}};
    sync();
    window.addEventListener('hashchange',sync);
    return()=>window.removeEventListener('hashchange',sync);
  },[]);
  const choose=(next:Step)=>{
    setStep(next);
    if(window.location.hash!=='#'+next)window.location.hash=next;
    window.scrollTo(0,0);
  };
  const invalidate=(task:Task)=>{
    setDone(prev=>prev.filter(item=>item!==task));
    setCheckedActions(prev=>prev.filter(item=>item!==task));
  };
  const reset=()=>{
    setZone(1);setDate('after');setSampleChecked(false);setChecks([]);setRain(12);setQuantity(100);setTransport(350);setDone([]);setCheckedActions([]);choose('home');
  };
  const save=(task:Task)=>{
    setDone(prev=>prev.includes(task)?prev:[...prev,task]);
    choose(steps[steps.indexOf(task)+1]);
  };
  const infos=[
    {id:'home' as const,icon:Home,name:t('My farm','আমার খামার'),short:t('Home','হোম')},
    {id:'crop' as const,icon:Camera,name:t('AgroDoctor','অ্যাগ্রোডক্টর'),short:t('Crop','ফসল')},
    {id:'satellite' as const,icon:Satellite,name:t('Field Watch','জমি পর্যবেক্ষণ'),short:t('Field','জমি')},
    {id:'water' as const,icon:CloudRain,name:t('Water planner','সেচ পরিকল্পনা'),short:t('Water','পানি')},
    {id:'market' as const,icon:ShoppingBasket,name:t('Market desk','বাজারের দাম'),short:t('Market','বাজার')},
    {id:'summary' as const,icon:ListChecks,name:t('Action center','করণীয়'),short:t('Actions','করণীয়')},
  ];
  const info=infos.find(item=>item.id===step)!;
  const current=observations[zone];
  const delta=current.after-current.before;
  const money=(n:number)=>'৳'+n.toLocaleString(locale==='bn'?'bn-BD':'en-BD');
  const farmNet=quantity*30,marketNet=quantity*36-transport;
  const marketChoice=marketNet===farmNet?t('Equal net proceeds','সমান নিট আয়'):marketNet>farmNet?t('Market buyer','বাজারের ক্রেতা'):t('Farm gate','খামারের দর');
  const items=[
    {id:'leaf',label:t('Inspect the underside of affected leaves','আক্রান্ত পাতার নিচের অংশ দেখুন')},
    {id:'spread',label:t('Check whether symptoms occur on nearby plants','পাশের গাছে একই লক্ষণ আছে কি না দেখুন')},
    {id:'photo',label:t('Capture a clear close-up for expert review','বিশেষজ্ঞের জন্য পরিষ্কার কাছের ছবি তুলুন')},
  ];
  const farm:Farm={id:'demo-farm',name:t('Gazipur sample farm','গাজীপুর নমুনা খামার'),district:t('Gazipur','গাজীপুর'),country:'Bangladesh',location_consent:false,meta};
  const plot:Plot={id:'demo-plot',farm_id:farm.id,name:t('Tomato plot A','টমেটো জমি A'),crop:'tomato',area_acres:'1',stage:'Fruiting',low_lying:false,meta};
  const decision:Record<Task,{title:string;value:string;reason:string}>={
    crop:{title:t('Inspect crop evidence','ফসলের প্রমাণ পরীক্ষা'),value:t('Sample assessment: uncertain','নমুনা মূল্যায়ন: অনিশ্চিত')+' · '+checks.length+'/3 '+t('checks recorded','পর্যবেক্ষণ নথিভুক্ত'),reason:t('Keep a clear leaf close-up and seek expert review before any treatment decision.','যেকোনো চিকিৎসার সিদ্ধান্তের আগে পরিষ্কার পাতার ছবি রাখুন ও বিশেষজ্ঞের পরামর্শ নিন।')},
    satellite:{title:t('Check vegetation changes','উদ্ভিদের পরিবর্তন পরীক্ষা'),value:t(current.name,current.bn)+' · '+t('Day 1','প্রথম দিন')+' '+current.before.toFixed(2)+' → '+t('Day 15','১৫তম দিন')+' '+current.after.toFixed(2)+' ('+(delta>=0?'+':'')+delta.toFixed(2)+')',reason:delta<0?t('The selected sample zone has a lower index. Inspect plants and soil before assuming a cause.','নির্বাচিত নমুনা অঞ্চলের সূচক কমেছে। কারণ অনুমান করার আগে গাছ ও মাটি পরীক্ষা করুন।'):t('The sample index is stable or higher. Confirm the field condition on the ground.','নমুনা সূচক স্থিতিশীল বা বেড়েছে। সরাসরি মাঠে অবস্থা নিশ্চিত করুন।')},
    water:{title:t('Review rainfall and drainage','বৃষ্টি ও নিষ্কাশন পর্যালোচনা'),value:rain+' mm '+t('scenario rain','নমুনা বৃষ্টি')+' · '+Math.max(0,20-rain)+' mm '+t('hypothetical gap','কাল্পনিক ঘাটতি'),reason:rain>=20?t('Check drainage and actual soil moisture; this sample target is not an irrigation prescription.','নিষ্কাশন ও আসল মাটির আর্দ্রতা দেখুন; এটি সেচের নির্দেশনা নয়।'):t('Check actual soil moisture before deciding whether to irrigate. The target is hypothetical.','সেচের সিদ্ধান্তের আগে আসল মাটির আর্দ্রতা পরীক্ষা করুন। লক্ষ্যটি কাল্পনিক।')},
    market:{title:t('Compare selling options','বিক্রির বিকল্প তুলনা'),value:marketChoice+' · '+t('difference','পার্থক্য')+' '+money(Math.abs(marketNet-farmNet)),reason:t('Verify a current price, transport quote and saleable quantity before committing.','বিক্রির আগে বর্তমান দাম, পরিবহন খরচ ও বিক্রয়যোগ্য পরিমাণ যাচাই করুন।')},
  };
  const actions:Action[]=done.map(task=>({id:'sample-'+task,title:decision[task].title,reason:decision[task].reason,topic:task,status:checkedActions.includes(task)?'done':'open',plot_id:plot.id,meta}));
  const pending=tasks.find(task=>!done.includes(task));
  const brand=<a href="#home" className="farm-brand"><span><Sprout size={22} aria-hidden/></span><strong>AgroSphere</strong></a>;
  const download=()=>{
    const report=[
      'AgroSphere AI — '+t('Sample farm action plan','নমুনা খামারের করণীয় পরিকল্পনা'),
      farm.name+' / '+plot.name,
      t('SIMULATED EXAMPLE. No live AI, satellite, weather or price data.','সিমুলেটেড উদাহরণ। লাইভ এআই, স্যাটেলাইট, আবহাওয়া বা বাজারদর নয়।'),
      ...tasks.map(task=>done.includes(task)?[decision[task].title,decision[task].value,decision[task].reason,checkedActions.includes(task)?t('Action marked done','কাজ সম্পন্ন হিসেবে চিহ্নিত'):t('Action pending','কাজ বাকি')].join('\n'):decision[task].title+' — '+t('Not completed','সম্পন্ন নয়')),
    ].join('\n\n');
    const objectUrl=URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));
    const a=document.createElement('a');a.href=objectUrl;a.download='agrosphere-sample-action-plan.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  };
  return <div className={`app-shell farmer-shell ${dark?'dark':''} ${styles.demo}`} lang={locale}>
    <a className="skip-link" href="#main-content">{t('Skip to main content','মূল অংশে যান')}</a>
    <aside className="farm-rail">
      {brand}
      <div className={styles.demoFarm}><span><MapPin size={16}/>{farm.name}</span><small>{plot.name} · {plot.area_acres} {t('acre','একর')}</small></div>
      <nav className="farm-rail-main" aria-label={t('Demo navigation','ডেমো নেভিগেশন')}>
        {infos.map(({id,icon:Icon,name})=><a href={'#'+id} key={id} aria-current={step===id?'page':undefined}><Icon size={20} aria-hidden/><span>{name}</span>{tasks.includes(id as Task)&&done.includes(id as Task)&&<Check size={17} className={styles.navCheck} aria-hidden/>}</a>)}
      </nav>
      <div className={styles.railProgress}><span>{t('Workflow progress','কাজের অগ্রগতি')} · {done.length}/4</span><div><i style={{width:`${done.length*25}%`}}/></div></div>
      <Link className={styles.exitRail} href={`/${locale}`}><ArrowLeft size={17}/>{t('Exit demo','ডেমো থেকে বের হন')}</Link>
    </aside>
    <div className="farm-main-shell">
      <header className="farm-top">
        {brand}
        <span className={styles.headerChip}><Sprout size={16}/>{t('Demo farm','ডেমো খামার')}</span>
        <div className="farm-top-tools">
          <Link className="farm-language" href={`/${locale==='en'?'bn':'en'}/demo#${step}`}>{locale==='en'?'বাংলা':'English'}</Link>
          <button type="button" className="farm-theme farm-icon" onClick={()=>setDark(v=>!v)} aria-label={dark?t('Light theme','হালকা থিম'):t('Dark theme','গাঢ় থিম')}>{dark?<Sun size={20}/>:<Moon size={20}/>}</button>
          <Link className="farm-signout" href={`/${locale}`} aria-label={t('Back to sign in','সাইন ইন পেজে ফিরুন')}><ArrowLeft size={18}/><span>{t('Exit demo','ডেমো থেকে বের হন')}</span></Link>
        </div>
      </header>
      <main id="main-content" className="workspace-main farm-workspace-main">
        <div className={styles.demoBanner}><Info size={19}/><span>{t('Interactive sample farm. All data is illustrative; no live AI, satellite, weather, or market request and no account data.','ইন্টারঅ্যাকটিভ নমুনা খামার। সব তথ্য উদাহরণ; লাইভ এআই, স্যাটেলাইট, আবহাওয়া বা বাজার তথ্য আনা হয় না। অ্যাকাউন্ট তথ্য নেই।')}</span><button onClick={reset} className={styles.reset}><RotateCcw size={15}/>{t('Reset demo','ডেমো রিসেট')}</button></div>
        <section className={styles.workflow} aria-label={t('Guided workflow','ধাপে ধাপে কাজ')}>
          <div className={styles.workflowTop}><h2>{t('Farm decision workflow','খামারের সিদ্ধান্তের ধাপ')}</h2><div className={styles.workflowActions}><strong>{done.length}/4 {t('saved','সংরক্ষিত')}</strong>{step==='home'&&<button className="btn primary" onClick={()=>choose(pending||'summary')}>{pending?(done.length?t('Continue workflow','কাজ চালিয়ে যান'):t('Start guided workflow','ধাপে ধাপে কাজ শুরু করুন')):t('Review action plan','করণীয় পরিকল্পনা দেখুন')}<ArrowRight size={17}/></button>}</div></div>
          <ol className={styles.workflowSteps}>
            {tasks.map((task,i)=>{const item=infos.find(info=>info.id===task)!;return <li key={task}><a href={'#'+task} aria-current={step===task?'step':undefined} data-complete={done.includes(task)}><span>{done.includes(task)?<Check size={17}/>:<item.icon size={18}/>}</span><strong>{item.short}</strong><small>{t('Step','ধাপ')} {i+1}</small></a></li>})}
            <li><a href="#summary" aria-current={step==='summary'?'step':undefined} data-complete={done.length===4}><span><ListChecks size={18}/></span><strong>{t('Action plan','করণীয়')}</strong><small>{t('Review','পর্যালোচনা')}</small></a></li>
          </ol>
        </section>
        {step==='home'?<FarmHome locale={locale} farm={farm} plot={plot} plotCrop={t('Tomato','টমেটো')} actions={actions} actionsState="success" casesState="success" casesTotal={done.includes('crop')?1:0} demo sample={{navigate:sampleLink,onGuide:()=>choose('summary')}}
          plotControl={<div className={styles.plotLabel}><MapPin size={17}/><span>{plot.name} · 1 {t('acre','একর')}</span></div>}
          weather={<section className="panel" id="plot-weather"><h2>{t('Sample rainfall outlook','নমুনা বৃষ্টির পরিস্থিতি')}</h2><p>{t('Hypothetical rainfall scenario','কাল্পনিক বৃষ্টির পরিস্থিতি')}</p><div className={styles.homeWeather}><CloudRain size={41}/><strong>{rain} mm</strong></div><a className="btn secondary" href="#water">{t('Open water planner','সেচ পরিকল্পনা খুলুন')}<ArrowRight size={16}/></a></section>}/>:<>
          <div className="farm-page-heading"><div><a className={styles.back} href="#home"><ArrowLeft size={16}/>{t('My farm','আমার খামার')}</a><h1>{info.name}</h1></div><div className={styles.plotLabel}><MapPin size={17}/>{plot.name}</div></div>
          <section className={`panel ${styles.panel}`} aria-labelledby="demo-panel-title">
            <header className={styles.panelHead}><div><span className={styles.sample}>{t('Sample data','নমুনা তথ্য')}</span><h2 id="demo-panel-title">{step==='crop'?t('Crop photo screening','ফসলের ছবি পরীক্ষা'):step==='satellite'?t('Vegetation index comparison','উদ্ভিদ সূচক তুলনা'):step==='water'?t('Rainfall scenario','বৃষ্টির পরিস্থিতি'):step==='market'?t('Compare net selling returns','নিট বিক্রয় আয় তুলনা'):t('Integrated farm action plan','সমন্বিত খামার পরিকল্পনা')}</h2></div><info.icon size={30}/></header>
            {step==='crop'&&<>
              <p>{t('Use the bundled tomato image to explore a screening workflow. This is an illustrative result, not AI inference or a confirmed diagnosis.','নমুনা টমেটোর ছবি ব্যবহার করে স্ক্রিনিং দেখুন। এটি উদাহরণ, এআই অনুমান বা নিশ্চিত রোগ নির্ণয় নয়।')}</p>
              <div className={styles.split}>
                <div className={styles.cropPhoto} role="img" aria-label={t('Illustrative tomato plants','টমেটো গাছের উদাহরণ')}><span>{t('Bundled sample photo','নমুনা ছবি')}</span></div>
                <div className={styles.metric}>
                  {!sampleChecked?<><Camera size={34}/><h3>{t('Photo ready for example screening','উদাহরণ স্ক্রিনিংয়ের জন্য ছবি প্রস্তুত')}</h3><button className="btn primary" onClick={()=>{setSampleChecked(true);invalidate('crop');}}>{t('Run sample screening','নমুনা স্ক্রিনিং চালান')}<ArrowRight size={17}/></button></>:<>
                    <span>{t('Simulated screening outcome','সিমুলেটেড স্ক্রিনিং ফল')}</span><strong>{t('Uncertain','অনিশ্চিত')}</strong>
                    <p>{t('The example photo is insufficient for confirmation. Review the evidence checklist.','উদাহরণ ছবি নিশ্চিত সিদ্ধান্তের জন্য যথেষ্ট নয়। প্রমাণের তালিকা দেখুন।')}</p>
                    {items.map(item=><label className={styles.check} key={item.id}><input type="checkbox" checked={checks.includes(item.id)} onChange={e=>{setChecks(prev=>e.target.checked?[...prev,item.id]:prev.filter(id=>id!==item.id));invalidate('crop');}}/>{item.label}</label>)}
                    <p>{checks.length}/3 {t('observations checked','পর্যবেক্ষণ চিহ্নিত')}</p>
                  </>}
                </div>
              </div>
            </>}
            {step==='satellite'&&<>
              <p>{t('Select an observation date and a zone to compare the sample normalized difference vegetation index (NDVI).','পর্যবেক্ষণের তারিখ ও অঞ্চল বেছে নিয়ে নমুনা NDVI সূচক তুলনা করুন।')}</p>
              <div className={styles.segment} role="group" aria-label={t('Observation date','পর্যবেক্ষণের তারিখ')}>
                <button aria-pressed={date==='before'} onClick={()=>setDate('before')}>{t('Day 1','প্রথম দিন')}</button>
                <button aria-pressed={date==='after'} onClick={()=>setDate('after')}>{t('Day 15','১৫তম দিন')}</button>
              </div>
              <div className={styles.split}>
                <div className={styles.plot}>
                  <small>{t('Schematic sample plot · not satellite imagery','জমির নমুনা চিত্র · স্যাটেলাইট ছবি নয়')}</small>
                  <div className={styles.zones}>
                    {observations.map((obs,i)=><button key={obs.name} aria-pressed={zone===i} onClick={()=>{setZone(i);invalidate('satellite');}} style={{background:obs[date]<0.60?'#bfa85a':obs[date]<0.67?'#71994e':'#3d794b',color:obs[date]>=0.67?'#fff':'#101e12'}}>
                      <span>{t(obs.name,obs.bn)}</span><strong>{obs[date].toFixed(2)}</strong>{zone===i&&<Check size={17}/>}
                    </button>)}
                  </div>
                  <div className={styles.legend}><span><i style={{background:'#bfa85a'}}/>{t('Lower','কম')}</span><span><i style={{background:'#71994e'}}/>{t('Medium','মাঝারি')}</span><span><i style={{background:'#3d794b'}}/>{t('Higher','বেশি')}</span></div>
                </div>
                <div className={styles.metric}><span>{t(current.name,current.bn)} · NDVI</span><strong>{current[date].toFixed(2)}</strong><p>{t('Change across dates','দুই তারিখের পরিবর্তন')}: <b>{delta>=0?'+':''}{delta.toFixed(2)}</b></p>
                  <div className={styles.bars}><div><span>{t('Day 1','প্রথম দিন')} · {current.before.toFixed(2)}</span><i style={{width:`${current.before*100}%`}}/></div><div><span>{t('Day 15','১৫তম দিন')} · {current.after.toFixed(2)}</span><i style={{width:`${current.after*100}%`}}/></div></div>
                  <p>{decision.satellite.reason}</p>
                </div>
              </div>
            </>}
            {step==='water'&&<>
              <p>{t('Change sample rainfall to compare against a hypothetical 20 mm water target. This is arithmetic, not an irrigation prescription.','নমুনা বৃষ্টি পরিবর্তন করে ২০ মিমি কাল্পনিক পানির লক্ষ্যের সাথে তুলনা করুন। এটি হিসাব, সেচের নির্দেশনা নয়।')}</p>
              <div className={styles.split}>
                <div className={styles.control}><CloudRain size={35}/><label htmlFor="sample-rain">{t('Scenario rainfall','নমুনা বৃষ্টিপাত')} <b>{rain} mm</b></label><input id="sample-rain" type="range" min={0} max={40} step={1} value={rain} onChange={e=>{setRain(Number(e.target.value));invalidate('water');}}/><div className={styles.rangeTicks}><span>0 mm</span><span>40 mm</span></div>
                  <div className={styles.bars}><div><span>{t('Target','লক্ষ্য')} · 20 mm</span><i style={{width:'50%',background:'#8aaf59'}}/></div><div><span>{t('Rain','বৃষ্টি')} · {rain} mm</span><i style={{width:`${rain/40*100}%`,background:'#5a94b1'}}/></div></div>
                </div>
                <div className={styles.metric}><span>{t('Unmet sample target','নমুনা লক্ষ্যের ঘাটতি')}</span><strong>{Math.max(0,20-rain)} <small>mm</small></strong><p>{rain>=20?t('Rain meets or exceeds the hypothetical target.','বৃষ্টি কাল্পনিক লক্ষ্য পূরণ করেছে।'):t('Rain is below the hypothetical target.','বৃষ্টি কাল্পনিক লক্ষ্যের নিচে।')}</p><p>{decision.water.reason}</p></div>
              </div>
            </>}
            {step==='market'&&<>
              <p>{t('Compare two hypothetical buyers after transport costs. Adjust the saleable quantity and transport cost.','পরিবহন খরচ বাদ দিয়ে দুই কাল্পনিক ক্রেতা তুলনা করুন। বিক্রয়যোগ্য পরিমাণ ও খরচ পরিবর্তন করুন।')}</p>
              <div className={styles.split}>
                <div className={styles.control}>
                  <label htmlFor="sample-weight">{t('Quantity','পরিমাণ')} <b>{quantity} kg</b></label><input id="sample-weight" type="range" min={10} max={500} step={10} value={quantity} onChange={e=>{setQuantity(Number(e.target.value));invalidate('market');}}/>
                  <label htmlFor="sample-fare">{t('Market transport cost','বাজার পরিবহন খরচ')} <b>{money(transport)}</b></label><input id="sample-fare" type="range" min={0} max={2500} step={50} value={transport} onChange={e=>{setTransport(Number(e.target.value));invalidate('market');}}/>
                  <div className={styles.buyer}><span>{t('Farm gate','খামারের দর')} · ৳30/kg</span><strong>{money(farmNet)}</strong></div>
                  <div className={styles.buyer}><span>{t('Market buyer','বাজারের ক্রেতা')} · ৳36/kg</span><strong>{money(marketNet)}</strong></div>
                  <small>{t('Net = quantity × assumed price − transport. Farm gate transport assumed zero.','নিট = পরিমাণ × কাল্পনিক দর − পরিবহন। খামার থেকে বিক্রির পরিবহন শূন্য ধরা হয়েছে।')}</small>
                </div>
                <div className={styles.metric}><span>{t('Higher sample net income','বেশি নমুনা নিট আয়')}</span><strong>{marketChoice}</strong><p>{t('Difference','পার্থক্য')}: <b>{money(Math.abs(marketNet-farmNet))}</b></p><p>{decision.market.reason}</p><p>{t('Assumed prices, not verified market rates.','কাল্পনিক দর, যাচাইকৃত বাজারদর নয়।')}</p></div>
              </div>
            </>}
            {step==='summary'&&<>
              <p>{t('Your saved observations and calculations are combined for the same sample tomato plot. Unsaved steps stay pending; editing a saved input requires saving it again.','একই নমুনা টমেটো জমির সংরক্ষিত পর্যবেক্ষণ ও হিসাব একত্র হয়েছে। অসংরক্ষিত কাজ বাকি থাকবে; তথ্য বদলালে আবার সংরক্ষণ করতে হবে।')}</p>
              <div className={styles.summaryList}>
                {tasks.map(task=><article key={task} className={styles.summaryItem}><header><h3>{decision[task].title}</h3><a href={'#'+task} className="text-link">{done.includes(task)?t('Edit','সম্পাদনা'):t('Complete step','ধাপ সম্পন্ন করুন')}<ChevronRight size={16}/></a></header>
                  {done.includes(task)?<><strong>{decision[task].value}</strong><p>{decision[task].reason}</p><label className={styles.check}><input type="checkbox" checked={checkedActions.includes(task)} onChange={e=>setCheckedActions(prev=>e.target.checked?[...prev,task]:prev.filter(item=>item!==task))}/>{t('Mark sample follow-up done','নমুনা পরবর্তী কাজ সম্পন্ন চিহ্নিত করুন')}</label></>:<p>{t('Not yet saved','এখনও সংরক্ষিত নয়')}</p>}
                </article>)}
              </div>
              <div className={styles.sources}><Info size={18}/><p>{t('Sources: manually authored demo fixtures and simple arithmetic. The photo is illustrative, the NDVI values synthetic, rainfall hypothetical and prices assumed. Live product features require a signed-in account and configured providers.','উৎস: হাতে তৈরি নমুনা ও সহজ হিসাব। ছবি উদাহরণ, NDVI কৃত্রিম, বৃষ্টি কাল্পনিক এবং দর অনুমানভিত্তিক। লাইভ সুবিধার জন্য সাইন ইন ও সংযুক্ত পরিষেবা প্রয়োজন।')}</p></div>
            </>}
            <footer className={styles.panelFoot}>
              <button className="btn secondary" onClick={()=>choose(steps[steps.indexOf(step)-1])}><ArrowLeft size={17}/>{t('Previous','আগের ধাপ')}</button>
              {step==='summary'?<button className="btn primary" disabled={!done.length} onClick={download}><Download size={17}/>{t('Download sample report','নমুনা রিপোর্ট ডাউনলোড')}</button>:<button className="btn primary" disabled={step==='crop'&&!sampleChecked} onClick={()=>save(step as Task)}>{t('Save & continue','সংরক্ষণ করে এগিয়ে যান')}<ArrowRight size={17}/></button>}
            </footer>
          </section>
        </>}
      </main>
    </div>
    <nav className={`farm-dock ${styles.dock}`} aria-label={t('Demo mobile navigation','মোবাইল ডেমো নেভিগেশন')}>{infos.map(({id,icon:Icon,short})=><a key={id} href={'#'+id} aria-current={step===id?'page':undefined}><Icon size={21} aria-hidden/><span>{short}</span></a>)}</nav>
  </div>;
}
