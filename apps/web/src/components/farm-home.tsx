'use client';

import Link from 'next/link';
import {useState, type ReactNode} from 'react';
import {ArrowRight, ArrowUpRight, Bell, BookOpen, CalendarDays, Camera, ChartNoAxesCombined, Check, CloudRain, Droplet, History, Info, ListChecks, MapPin, MessageCircle, NotebookPen, Satellite, Search, ShoppingBasket, Sprout, Wallet, X} from 'lucide-react';
import type {Action, Case, Farm, Plot} from '@/lib/types';
import {formatTime} from '@/lib/api';
import {FarmToMarket} from './farm-to-market';
import {stages} from './farm-tools-data';

type LoadState = 'pending' | 'error' | 'success';
type Lens = 'crop' | 'field' | 'market';
type Category = 'all' | 'grow' | 'plan' | 'sell' | 'records';
type Props = {
  locale: 'en' | 'bn';
  farm?: Farm;
  plot?: Plot;
  plotCrop?: string;
  actions: Action[];
  actionsState: LoadState;
  latestCase?: Case;
  casesTotal: number;
  casesState: LoadState;
  plotControl: ReactNode;
  weather: ReactNode;
  demo: boolean;
  sample?: { navigate: (path: string) => string; onGuide: () => void };
};

const lenses = [
  {id:'crop', Icon:Sprout, label:['Crop care','ফসলের যত্ন']},
  {id:'field', Icon:Droplet, label:['Soil & water','মাটি ও পানি']},
  {id:'market', Icon:ShoppingBasket, label:['Harvest & sell','ফসল ও বিক্রি']},
] as const;
const categories = [
  ['all','All tools','সব কাজ'], ['grow','Grow','চাষ'], ['plan','Plan','পরিকল্পনা'],
  ['sell','Sell','বিক্রি'], ['records','Records','খাতা'],
] as const;
const tools = [
  {category:'grow', path:'agrodoctor', Icon:Camera, label:['Crop doctor','ফসল পরীক্ষা'], desc:['Photo-based screening','ছবি দিয়ে পরীক্ষা']},
  {category:'grow', path:'farm-tools#soil', Icon:Sprout, label:['Soil intelligence','মাটির তথ্য'], desc:['Soil, satellite & NPK','মাটি, উপগ্রহ ও NPK']},
  {category:'grow', path:'farm-tools#irrigation', Icon:Droplet, label:['Plan irrigation','সেচ পরিকল্পনা'], desc:['Water and pump time','পানি ও পাম্পের সময়']},
  {category:'plan', path:'farm-tools#calendar', Icon:Bell, label:['Calendar & alerts','পঞ্জিকা ও সতর্কতা'], desc:['Reminders and crop tasks','রিমাইন্ডার ও কৃষিকাজ']},
  {category:'plan', path:'farm-tools#season', Icon:CalendarDays, label:['Season planner','মৌসুম পরিকল্পনা'], desc:['Recurring field tasks','পুনরাবৃত্ত কৃষিকাজ']},
  {category:'sell', path:'market', Icon:ShoppingBasket, label:['Compare prices','দাম তুলনা করুন'], desc:['Compare estimates after costs','খরচ বাদে দাম তুলনা']},
  {category:'sell', path:'agrorescue', Icon:ChartNoAxesCombined, label:['Plan a sale','বিক্রির পরিকল্পনা'], desc:['Explore storage and sale options','সংরক্ষণ ও বিক্রির উপায়']},
  {category:'records', path:'farm-tools#report', Icon:ChartNoAxesCombined, label:['Farm report','খামারের প্রতিবেদন'], desc:['Performance and downloads','কার্যক্রম ও ডাউনলোড']},
  {category:'records', path:'farm-tools#ledger', Icon:Wallet, label:['Profit planner','লাভের হিসাব'], desc:['Income and expenses','আয় ও ব্যয়']},
  {category:'records', path:'farm-tools#offline', Icon:NotebookPen, label:['Offline copy','অফলাইন কপি'], desc:['Prepare saved records','সংরক্ষিত তথ্য প্রস্তুত করুন']},
  {category:'records', path:'/offline-farm.html', Icon:BookOpen, label:['Offline notebook','অফলাইন খাতা'], desc:['Read saved records','সংরক্ষিত তথ্য পড়ুন']},
] as const;

export function FarmHome({locale,farm,plot,plotCrop,actions,actionsState,latestCase,casesTotal,casesState,plotControl,weather,demo,sample}:Props) {
  const t = (en:string,bn:string) => locale==='bn'?bn:en;
  const i = locale==='bn'?1:0;
  const local = (value:readonly [string,string]) => value[i];
  const link = (path:string) => sample ? sample.navigate(path) : `/${locale}/${path}`;
  const NavLink = sample ? 'a' : Link;
  const numbers = new Intl.NumberFormat(locale==='bn'?'bn-BD':'en-BD',{maximumFractionDigits:3});
  const [lens,setLens] = useState<Lens>('crop');
  const [category,setCategory] = useState<Category>('all');
  const [query,setQuery] = useState('');
  const openActions = actions.filter(action=>action.status==='open' && (!plot || action.plot_id===plot.id));
  const location = farm?.location_name || farm?.district;
  const hasWeatherLocation = Boolean(farm?.location_consent && farm.latitude != null && farm.longitude != null);
  const stageIndex = stages.findIndex(([name])=>name===plot?.stage);
  const fieldLink = plot && farm ? link(`farms/${encodeURIComponent(farm.id)}/field-watch/${encodeURIComponent(plot.id)}`) : link('farms');
  const stageName = plot && stageIndex>=0 ? stages[stageIndex][i] : plot?.stage;
  const matching = tools.filter(tool=>(!sample||['agrodoctor','farm-tools#irrigation','market'].includes(tool.path))&&(category==='all'||tool.category===category)&&[...tool.label,...tool.desc].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const openChat = () => sample ? sample.onGuide() : window.dispatchEvent(new CustomEvent('agrosphere:open-farmer-chat',{detail:{plotId:plot?.id}}));
  const savedCase = casesState==='success' ? latestCase : undefined;

  return <div className="field-desk">
    <header className="field-desk-heading">
      <div>
        <div className="fd-location"><MapPin size={16} aria-hidden/>{location || t('Your growing space','আপনার চাষের স্থান')}</div>
        <h1>{t('My farm','আমার খামার')}</h1>
      </div>
      <div className="fd-plot-control">{plotControl}</div>
    </header>

    <section className="fd-command" aria-label={t('Interactive farm workspace','খামারের ইন্টার‌্যাক্টিভ কর্মক্ষেত্র')}>
      <div className="fd-landscape" data-lens={lens}>
        <div className="field-photo" aria-hidden="true"/>
        <div className="fd-landscape-header">
          <span>{t('Selected plot','নির্বাচিত জমি')}</span>
          <h2>{plot?.name || t('Choose your plot','আপনার জমি বেছে নিন')}</h2>
          {plot && <p>{plotCrop || plot.crop} · {numbers.format(Number(plot.area_acres))} {t(Number(plot.area_acres)===1?'acre':'acres','একর')}{farm && ' · '+farm.name}</p>}
        </div>
        <div className="fd-hotspots" role="group" aria-label={t('Explore your farm','খামারের কাজ বেছে নিন')}>
          {lenses.map(({id,Icon,label})=><button key={id} type="button" className="fd-hotspot" data-hotspot={id} aria-pressed={lens===id} aria-controls="fd-lens-panel" onClick={()=>setLens(id)}>
            <span className="fd-hotspot-icon"><Icon size={22} strokeWidth={1.9} aria-hidden/></span><span>{local(label)}</span>
          </button>)}
        </div>
        <div className="fd-scene-caption"><Info size={14} aria-hidden/>{t('Illustrative field scene · not satellite imagery','খামারের নমুনা দৃশ্য · উপগ্রহের ছবি নয়')}</div>
      </div>
      <div className="fd-inspector" id="fd-lens-panel" aria-live="polite">
        <div key={lens} className="fd-inspector-content">
          {lens==='crop' ? <>
            <span className="fd-inspector-icon"><Camera size={27} aria-hidden/></span>
            <h2>{t('Look closer at your crop','ফসলকে কাছ থেকে দেখুন')}</h2>
            <p>{sample?t('Explore a simulated crop screening and save sample observations for this plot.','সিমুলেটেড ফসল পরীক্ষা দেখে এই জমির নমুনা পর্যবেক্ষণ সংরক্ষণ করুন।'):t('Screen a leaf or produce photo, then keep the observation with this plot.','পাতা বা ফলের ছবি পরীক্ষা করে এই জমির খাতায় রাখুন।')}</p>
            <div className="fd-evidence">
              <span>{sample?t('Saved sample observations','সংরক্ষিত নমুনা পর্যবেক্ষণ'):t('Saved screenings','সংরক্ষিত পরীক্ষা')}</span>
              <strong>{!plot ? '—' : casesState==='pending' ? '…' : casesState==='error' ? t('Unavailable','তথ্য নেই') : numbers.format(casesTotal)}</strong>
              {savedCase && <small>{t('Latest: ','সর্বশেষ: ')}{formatTime(savedCase.created_at,locale)} · {savedCase.meta.is_simulated?t('Sample','নমুনা'):savedCase.meta.source_name}</small>}
            </div>
            <NavLink href={link('agrodoctor')} className="fd-main-action"><Camera size={21} aria-hidden/>{sample?t('Check a sample photo','নমুনা ছবি পরীক্ষা করুন'):t('Check a photo','ছবি পরীক্ষা করুন')}<ArrowUpRight size={20} aria-hidden/></NavLink>
            {savedCase && <NavLink className="fd-minor-action" href={link('agrodoctor/'+encodeURIComponent(savedCase.id))}>{t('Open latest screening','সর্বশেষ পরীক্ষা খুলুন')}<ArrowRight size={17} aria-hidden/></NavLink>}
          </> : lens==='field' ? <>
            <span className="fd-inspector-icon"><Satellite size={27} aria-hidden/></span>
            <h2>{t('Read the field before acting','কাজের আগে জমির তথ্য দেখুন')}</h2>
            <p>{t('Review rainfall, soil estimates and available satellite observations.','বৃষ্টি, মাটির আনুমানিক তথ্য ও প্রাপ্য উপগ্রহ পর্যবেক্ষণ দেখুন।')}</p>
            <div className="fd-evidence">
              <span>{t('Weather context','আবহাওয়ার প্রেক্ষাপট')}</span>
              <strong className="fd-evidence-text">{hasWeatherLocation?t('Saved farm pin','খামারের অবস্থান আছে'):demo?t('Sample weather','নমুনা আবহাওয়া'):location?t('District context','জেলার তথ্য'):t('Location needed','অবস্থান প্রয়োজন')}</strong>
              <small>{sample?t('Explore a simulated NDVI comparison in Field Watch.','জমির নজরদারিতে নমুনা NDVI তুলনা দেখুন।'):t('Satellite availability is shown in Field Watch.','উপগ্রহের প্রাপ্যতা জমির নজরদারিতে দেখানো হয়।')}</small>
            </div>
            <NavLink href={fieldLink} className="fd-main-action"><Satellite size={20} aria-hidden/>{plot&&farm?t('Open Field Watch','জমির নজরদারি খুলুন'):t('Set up a farm','খামার যোগ করুন')}<ArrowUpRight size={20} aria-hidden/></NavLink>
            <NavLink className="fd-minor-action" href={link(sample?'farm-tools#irrigation':'farm-tools#soil')}>{sample?t('Explore rainfall scenario','বৃষ্টির পরিস্থিতি দেখুন'):t('Explore soil information','মাটির তথ্য দেখুন')}<ArrowRight size={17} aria-hidden/></NavLink>
            <a className="fd-minor-action" href={sample?link('dashboard#plot-weather'):'#plot-weather'}><CloudRain size={18} aria-hidden/>{t('View plot weather','জমির আবহাওয়া দেখুন')}<ArrowRight size={17} aria-hidden/></a>
          </> : <>
            <span className="fd-inspector-icon"><ShoppingBasket size={27} aria-hidden/></span>
            <h2>{t('Make the harvest count','ফসলের ন্যায্য দাম খুঁজুন')}</h2>
            <p>{t('Compare recorded market prices and your costs before choosing where to sell.','কোথায় বিক্রি করবেন ঠিক করার আগে বাজারদর ও খরচ তুলনা করুন।')}</p>
            <div className="fd-evidence">
              <span>{t('Crop for comparison','তুলনার ফসল')}</span>
              <strong className="fd-evidence-text">{plotCrop || plot?.crop || t('Choose a plot','জমি বেছে নিন')}</strong>
              <small>{t('Market price estimates are not guaranteed earnings.','আনুমানিক দাম লাভের নিশ্চয়তা নয়।')}</small>
            </div>
            <NavLink href={link('market')} className="fd-main-action"><ShoppingBasket size={20} aria-hidden/>{t('Open price comparison','দাম তুলনা খুলুন')}<ArrowUpRight size={20} aria-hidden/></NavLink>
            <NavLink className="fd-minor-action" href={link(sample?'action-center':'agrorescue')}>{sample?t('View action plan','করণীয় পরিকল্পনা দেখুন'):t('Explore sale options','বিক্রির উপায় দেখুন')}<ArrowRight size={17} aria-hidden/></NavLink>
          </>}
        </div>
        <button type="button" className="fd-ask" onClick={openChat}><MessageCircle size={20} aria-hidden/>{sample?t('View sample decision guide','নমুনা সিদ্ধান্ত নির্দেশিকা দেখুন'):t('Ask AI about this plot','এই জমি নিয়ে AI-কে জিজ্ঞাসা করুন')}<ArrowUpRight size={16} aria-hidden/></button>
      </div>
    </section>
    {demo && <div className="fd-demo-note field-demo"><Info size={17} aria-hidden/>
      <span>{sample?t('All farm data is illustrative. No live providers or account data.','সব খামার তথ্য নমুনা। লাইভ সেবা বা অ্যাকাউন্টের তথ্য নেই।'):hasWeatherLocation?t('Sample market prices','বাজারদরের নমুনা তথ্য'):t('Sample weather and prices','আবহাওয়া ও দামের নমুনা তথ্য')}</span>
      <NavLink href={link('transparency')}>{t('View sources','উৎস দেখুন')}<ArrowUpRight size={16} aria-hidden/></NavLink>
    </div>}

    <section className="fd-season" aria-labelledby="fd-season-title">
      <header><div><h2 id="fd-season-title">{t('Growing journey','ফসলের বৃদ্ধির যাত্রা')}</h2><p>{plot&&stageName?t('Recorded stage: ','সংরক্ষিত পর্যায়: ')+stageName:t('Choose a plot to see its recorded stage.','সংরক্ষিত পর্যায় দেখতে জমি বেছে নিন।')}</p></div>
        {!sample&&<NavLink href={link(plot?'farm-tools#calendar':'farms')} className="fd-inline">{plot?t('Update stage','পর্যায় বদলান'):t('Manage plots','জমি পরিচালনা করুন')}<ArrowRight size={17} aria-hidden/></NavLink>}</header>
      <ol className="fd-stage-line">
        {stages.map(([en,bn],index)=><li key={en} data-current={index===stageIndex} data-past={stageIndex>=0&&index<stageIndex} aria-current={index===stageIndex?'step':undefined}>
          <span className="fd-stage-node">{index===stageIndex?<Sprout size={20} aria-hidden/>:index<stageIndex?<Check size={16} aria-hidden/>:<span/>}</span>
          <span>{t(en,bn)}</span>
        </li>)}
      </ol>
    </section>

    <div className="fd-evidence-grid">
      <div className="fd-weather-slot">{weather}</div>
      <section className="fd-action-board" aria-labelledby="fd-actions-title">
        <header><div><h2 id="fd-actions-title"><ListChecks size={23} aria-hidden/>{t('Next actions','পরবর্তী কাজ')}</h2>
          <p>{actionsState==='success'&&plot ? numbers.format(openActions.length)+' '+t('open for this plot','টি কাজ বাকি'):t('Saved plot follow-ups','জমির সংরক্ষিত কাজ')}</p></div>
          <NavLink className="fd-icon-link" aria-label={t('Open actions','করণীয় খুলুন')} href={link('action-center')}><ArrowUpRight size={20} aria-hidden/></NavLink></header>
        {actionsState==='pending'&&plot?<p role="status">{t('Loading actions…','কাজ লোড হচ্ছে…')}</p>:actionsState==='error'&&plot?<p role="alert">{t('Actions could not be loaded. Open the action center to retry.','কাজ লোড করা যায়নি। আবার চেষ্টা করতে করণীয় খুলুন।')}</p>:!plot?<p>{t('Select a plot to view its actions.','কাজ দেখতে জমি বেছে নিন।')}</p>:openActions.length?<ol className="fd-actions-list">{openActions.slice(0,3).map(action=><li key={action.id}><span className="fd-action-dot" aria-hidden/><div><strong>{action.title}</strong><p>{action.reason}</p><small>{action.meta.is_simulated?t('Sample','নমুনা'):action.meta.source_name}{action.meta.freshness==='stale'?' · '+t('Check date','তারিখ দেখুন'):''}</small></div></li>)}</ol>:<div className="fd-no-actions"><Check size={27} aria-hidden/><p>{t('No saved open actions for this plot.','এই জমির জন্য কোনো খোলা কাজ নেই।')}</p></div>}
        <footer><NavLink href={link('action-center')} className="fd-inline">{t('View actions','করণীয় দেখুন')}<ArrowRight size={17} aria-hidden/></NavLink>{!sample&&<NavLink href={link('history')} className="fd-inline"><History size={17} aria-hidden/>{t('History','ইতিহাস')}</NavLink>}</footer>
      </section>
    </div>

    <section className="fd-tool-library" aria-labelledby="fd-tools-title">
      <header><h2 id="fd-tools-title">{t('Farm tools','খামারের কাজ')}</h2>
        <label className="fd-search"><Search size={19} aria-hidden/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={t('Find a tool','কাজ খুঁজুন')} aria-label={t('Find a tool','কাজ খুঁজুন')}/>{query&&<button onClick={()=>setQuery('')} type="button" aria-label={t('Clear search','অনুসন্ধান মুছুন')}><X size={18} aria-hidden/></button>}</label></header>
      <div className="fd-filters" role="group" aria-label={t('Filter farm tools','খামারের কাজ ছাঁকুন')}>
        {categories.filter(([id])=>!sample||id!=='plan'&&id!=='records').map(([id,en,bn])=><button key={id} aria-pressed={id===category} type="button" onClick={()=>setCategory(id)}>{t(en,bn)}</button>)}
      </div>
      <div className="fd-tool-list" aria-live="polite">
        {matching.map(({path,Icon,label,desc})=>{
          const entry=<><span className="fd-tool-icon"><Icon size={22} strokeWidth={1.8} aria-hidden/></span><span className="fd-tool-copy"><strong>{local(label)}</strong><small>{sample&&path==='farm-tools#irrigation'?t('Sample rainfall scenario','নমুনা বৃষ্টির পরিস্থিতি'):sample&&path==='agrodoctor'?t('Sample photo and checklist','নমুনা ছবি ও তালিকা'):local(desc)}</small></span><ArrowRight size={17} aria-hidden/></>;
          return path.startsWith('/')?<a href={path} key={path}>{entry}</a>:<NavLink href={link(path)} key={path}>{entry}</NavLink>;
        })}
        {!matching.length&&<p className="fd-no-tools">{t('No matching tools. Try another search or category.','কাজ পাওয়া যায়নি। অন্য শব্দ বা বিভাগ বেছে নিন।')}</p>}
      </div>
    </section>
    <FarmToMarket locale={locale} crop={plot?.crop} sampleHref={sample?link('market'):undefined}/>
  </div>;
}
