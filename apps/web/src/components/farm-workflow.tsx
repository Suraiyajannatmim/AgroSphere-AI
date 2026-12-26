'use client';

import {useState} from 'react';
import Link from 'next/link';
import {ArrowRight, Camera, Check, CloudRain, ListChecks, RotateCcw, Satellite, ShoppingBasket} from 'lucide-react';
import type {Farm,Plot} from '@/lib/types';
import styles from './farm-workflow.module.css';

const ids=['crop','field','water','market','actions'] as const;
type Step=typeof ids[number];
const isStep=(value:unknown):value is Step=>ids.some(id=>id===value);

export function FarmWorkflow({locale,userId,farm,plot}:{locale:'en'|'bn';userId:string;farm:Farm;plot:Plot}) {
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  // Store only the farmer's own manual checklist in the current browser tab.
  // This does not represent service results or overwrite database records.
  const storageKey='agrosphere-workflow:'+encodeURIComponent(userId)+':'+encodeURIComponent(plot.id);
  const [reviewed,setReviewed]=useState<Step[]>(()=>{
    try {const value:unknown=JSON.parse(sessionStorage.getItem(storageKey)||'[]');return Array.isArray(value)?value.filter(isStep):[];}
    catch{return [];}
  });
  const [persistFailed,setPersistFailed]=useState(false);
  const update=(next:Step[])=>{
    setReviewed(next);
    try {sessionStorage.setItem(storageKey,JSON.stringify(next));setPersistFailed(false);}
    catch {setPersistFailed(true);}
  };
  const steps=[
    {id:'crop' as const,Icon:Camera,title:t('Crop health','ফসলের স্বাস্থ্য'),detail:t('Open AgroDoctor, inspect crop photo evidence and save your observation if needed.','অ্যাগ্রোডক্টর খুলে ফসলের ছবির প্রমাণ পরীক্ষা করুন ও প্রয়োজন হলে পর্যবেক্ষণ সংরক্ষণ করুন।'),path:'agrodoctor',button:t('Open AgroDoctor','অ্যাগ্রোডক্টর খুলুন')},
    {id:'field' as const,Icon:Satellite,title:t('Field conditions','জমির অবস্থা'),detail:t('Review available satellite observations and their source and date for this plot.','এই জমির উপলব্ধ উপগ্রহ পর্যবেক্ষণ, উৎস ও তারিখ দেখুন।'),path:`farms/${encodeURIComponent(farm.id)}/field-watch/${encodeURIComponent(plot.id)}`,button:t('Open Field Watch','জমির নজরদারি খুলুন')},
    {id:'water' as const,Icon:CloudRain,title:t('Rain and irrigation','বৃষ্টি ও সেচ'),detail:t('Review weather context, then check soil moisture before making an irrigation plan.','আবহাওয়ার প্রেক্ষাপট দেখুন, তারপর সেচ পরিকল্পনার আগে মাটির আর্দ্রতা পরীক্ষা করুন।'),path:'dashboard#plot-weather',button:t('Review plot weather','জমির আবহাওয়া দেখুন'),extra:'farm-tools#irrigation'},
    {id:'market' as const,Icon:ShoppingBasket,title:t('Market comparison','বাজার তুলনা'),detail:t('Compare available prices and transport costs before choosing a buyer.','ক্রেতা বেছে নেওয়ার আগে উপলব্ধ দাম ও পরিবহন খরচ তুলনা করুন।'),path:'market',button:t('Compare selling prices','বিক্রির দাম তুলনা করুন')},
    {id:'actions' as const,Icon:ListChecks,title:t('Farm action center','খামারের করণীয়'),detail:t('Review the follow-up actions actually saved for the selected farm plot.','নির্বাচিত জমির জন্য সত্যিই সংরক্ষিত পরবর্তী কাজ পর্যালোচনা করুন।'),path:'action-center',button:t('Open farm actions','খামারের করণীয় খুলুন')},
  ];
  return <section className={`panel ${styles.workflow}`} aria-label={t('Farm decision workflow','খামারের সিদ্ধান্তের কর্মধারা')}>
    <header className={styles.head}><div><h2>{plot.name}</h2><p>{farm.name} · {t('Manual review checklist','নিজে পর্যালোচনার তালিকা')}</p></div><button type="button" onClick={()=>update([])} className="btn secondary"><RotateCcw size={16}/>{t('Reset progress','অগ্রগতি রিসেট')}</button></header>
    <div className={styles.progress}><strong>{reviewed.length}/5 {t('reviewed','পর্যালোচিত')}</strong><progress max={5} value={reviewed.length} aria-label={t('Workflow review progress','কর্মধারা পর্যালোচনার অগ্রগতি')}/></div>
    <p className={styles.hint}>{t('Open each existing tool, review its results, then return to this workflow and mark the step reviewed. Progress is a personal checklist, not proof of a successful analysis. It stays in this browser tab for this plot.','প্রতিটি বিদ্যমান টুল খুলে ফল দেখুন, তারপর কর্মধারায় ফিরে ধাপটি পর্যালোচিত চিহ্নিত করুন। অগ্রগতি ব্যক্তিগত তালিকা, সফল বিশ্লেষণের প্রমাণ নয়। এটি এই ব্রাউজার ট্যাবে এই জমির জন্য থাকে।')}</p>
    {persistFailed&&<p role="status">{t('Browser storage unavailable; progress is temporary.','ব্রাউজারে সংরক্ষণ সম্ভব নয়; অগ্রগতি সাময়িক।')}</p>}
    <ol className={styles.steps}>
      {steps.map(({id,Icon,title,detail,path,button,extra},index)=><li key={id} data-reviewed={reviewed.includes(id)}>
        <span className={styles.node}>{reviewed.includes(id)?<Check size={21}/>:<Icon size={21}/>}</span>
        <div className={styles.stepCopy}><h3>{index+1}. {title}</h3><p>{detail}</p><div className={styles.stepLinks}><Link href={`/${locale}/${path}`} className="btn secondary">{button}<ArrowRight size={16}/></Link>{extra&&<Link href={`/${locale}/${extra}`} className="btn secondary">{t('Open irrigation planner','সেচ পরিকল্পনা খুলুন')}<ArrowRight size={16}/></Link>}</div></div>
        <label className={styles.review}><input type="checkbox" checked={reviewed.includes(id)} onChange={event=>update(event.target.checked?[...reviewed,id]:reviewed.filter(item=>item!==id))}/>{t('Reviewed','পর্যালোচিত')}</label>
      </li>)}
    </ol>
    <footer><Link href={`/${locale}/dashboard`} className="btn secondary">{t('Return to farm','খামারে ফিরুন')}</Link><Link href={`/${locale}/demo`} className="btn primary">{t('Try sample workflow','নমুনা কর্মধারা দেখুন')}<ArrowRight size={16}/></Link></footer>
  </section>;
}
