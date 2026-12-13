'use client';
import Link from 'next/link';
import {useQuery} from '@tanstack/react-query';
import {ArrowRight, Droplets, FlaskConical, Layers, MapPin, RefreshCw, ScanLine, Sprout, Thermometer} from 'lucide-react';
import {ApiError,formatTime,request} from '@/lib/api';
import type {Plot} from '@/lib/types';
import {number,type Locale} from './farm-tools-data';
import {SoilMeasurements} from './soil-measurements';

type Soil = {checked_at:string;location:string;weather:{status:string;time:string|null;model?:string;reason?:string;values:Record<string,number|null>};
  soilgrids:{status:string;depth_cm:string;resolution_m:number;values:Record<string,number|null>}};

export function SoilInsights({locale,plot,base,userId}:{locale:Locale;plot:Plot;base:string;userId:string}) {
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const q=useQuery({queryKey:['soil-insights',userId,plot.id],queryFn:({signal})=>request<Soil>(base+'/soil',{signal,cache:'no-store'}),
    staleTime:15*60*1000,retry:false,refetchOnWindowFocus:false});
  const val=(x:number|null|undefined,unit='')=>x==null?'—':number(x,locale,2)+unit;
  const needsLocation=q.error instanceof ApiError&&q.error.status===409;
  const ph=q.data?.soilgrids.values.phh2o;
  const weather=q.data?.weather;
  return <div className="soil-studio">
    <header className="soil-hero">
      <div className="soil-hero-copy"><span className="soil-kicker"><Sprout size={16} aria-hidden/> {t('FIELD INTELLIGENCE','জমির তথ্য')}</span>
      <h2>{t('Smart Soil Intelligence','স্মার্ট মাটির তথ্য')}</h2>
      <p>{t('Understand your soil. Plan nutrients and water with confidence in the data.','মাটির তথ্য বুঝুন। পুষ্টি ও পানির পরিকল্পনা করুন।')}</p>
      <span className="soil-location"><MapPin size={16} aria-hidden/>{plot.name}{q.data?.location?' · '+q.data.location:''}</span></div>
      <div className="soil-hero-symbol" aria-hidden><Layers size={78} strokeWidth={1.15}/><Sprout size={38} strokeWidth={1.5}/></div>
    </header>
    <nav className="soil-actions" aria-label={t('Soil tools','মাটির সরঞ্জাম')}>
      <button type="button" onClick={()=>document.getElementById("soil-report")?.scrollIntoView({block:"start"})}><ScanLine size={21} aria-hidden/><span>{t('Scan a soil report','রিপোর্ট স্ক্যান')}</span><ArrowRight size={17} aria-hidden/></button>
      <button type="button" onClick={()=>document.getElementById("soil-fertilizer")?.scrollIntoView({block:"start"})}><FlaskConical size={21} aria-hidden/><span>{t('Plan fertilizer','সার পরিকল্পনা')}</span><ArrowRight size={17} aria-hidden/></button>
      <a href="#irrigation"><Droplets size={21} aria-hidden/><span>{t('Calculate water','পানি হিসাব')}</span><ArrowRight size={17} aria-hidden/></a>
    </nav>
    <section className="panel soil-panel">
      <div className="soil-section-head"><div><h3>{t('Soil profile','মাটির বৈশিষ্ট্য')}</h3><small>{t('SoilGrids · mapped estimates · 0–5 cm · 250 m','SoilGrids · মানচিত্রভিত্তিক অনুমান · ০–৫ সেমি · ২৫০ মিটার')}</small></div>
      <button type="button" className="btn secondary" disabled={q.isFetching} onClick={()=>void q.refetch()}><RefreshCw size={16} aria-hidden/>{t('Refresh','হালনাগাদ')}</button></div>
      {q.isPending&&<p role="status">{t('Loading soil profile…','মাটির তথ্য আনা হচ্ছে…')}</p>}
      {q.isError&&<div className="soil-empty" role="alert"><p>{needsLocation?t('Save your farm location and consent to unlock soil insights.','মাটির তথ্য পেতে জমির অবস্থান সংরক্ষণ ও সম্মতি দিন।'):t('Soil services could not be reached. Try refreshing.','মাটির তথ্য সেবা পাওয়া যায়নি। আবার চেষ্টা করুন।')}</p>{needsLocation&&<Link className="btn secondary" href={'/'+locale+'/farms/'+encodeURIComponent(plot.farm_id)+'#farm-location'}>{t('Set farm location','খামারের অবস্থান দিন')}</Link>}</div>}
      {q.data&&<><dl className="soil-metrics">
        <div><dt>{t('Soil pH','মাটির পিএইচ')}</dt><dd>{val(ph)}</dd><small>{ph==null?t('No data','তথ্য নেই'):ph<7?t('Acidic','অম্লীয়'):ph>7?t('Alkaline','ক্ষারীয়'):t('Neutral','নিরপেক্ষ')}</small></div>
        <div><dt>{t('Organic carbon','জৈব কার্বন')}</dt><dd>{val(q.data.soilgrids.values.soc)} <span>{q.data.soilgrids.values.soc!=null?'g/kg':''}</span></dd><small>{t('Mapped topsoil estimate','উপরের মাটির অনুমান')}</small></div>
        <div><dt>{t('Total nitrogen','মোট নাইট্রোজেন')}</dt><dd>{val(q.data.soilgrids.values.nitrogen)} <span>{q.data.soilgrids.values.nitrogen!=null?'g/kg':''}</span></dd><small>{t('Not plant-available N','উদ্ভিদের গ্রহণযোগ্য N নয়')}</small></div>
      </dl><small className="soil-timestamp">{t('Retrieved','তথ্য আনার সময়')} · {formatTime(q.data.checked_at,locale)}</small></>}
      <details className="soil-details"><summary>{t('Data sources & methods','তথ্যের উৎস ও পদ্ধতি')}</summary>
      <p>{t('SoilGrids describes historical, regional soil-property estimates, not a laboratory test. Available N, P, K, salinity and exact pH need soil samples. Use verified laboratory readings or adviser-approved targets for fertilizer and irrigation calculations. Only consented farm coordinates are sent to the data services.','SoilGrids ঐতিহাসিক ও আঞ্চলিক অনুমান, পরীক্ষাগারের ফল নয়। সহজলভ্য N, P, K, লবণাক্ততা ও সঠিক পিএইচের জন্য মাটির নমুনা দরকার। সার ও সেচের হিসাবের জন্য যাচাই করা পরীক্ষা বা কৃষি পরামর্শকের নির্ধারিত মান ব্যবহার করুন। সম্মতি দেওয়া জমির স্থানাঙ্কই তথ্য সেবায় পাঠানো হয়।')}</p><div className="row wrap"><a href="https://soilgrids.org" target="_blank" rel="noreferrer">ISRIC SoilGrids</a><a href="https://srdi.gov.bd/" target="_blank" rel="noreferrer">SRDI Bangladesh</a></div></details>
    </section>
    <section className="panel soil-panel">
      <div className="soil-section-head"><div><h3><Droplets size={21} aria-hidden/> {t('Soil moisture & temperature','মাটির আর্দ্রতা ও তাপমাত্রা')}</h3><small>Open-Meteo · {t('regional model estimate','আঞ্চলিক মডেলের অনুমান')}{weather?.model?' · '+weather.model:''}</small></div></div>
      {q.isPending?<p role="status">{t('Checking moisture data…','আর্দ্রতার তথ্য দেখা হচ্ছে…')}</p>:weather?.status==='available'?<>
        <dl className="soil-metrics soil-moisture">{[['0–1','soil_moisture_0_to_1cm'],['1–3','soil_moisture_1_to_3cm'],['3–9','soil_moisture_3_to_9cm'],['9–27','soil_moisture_9_to_27cm']].map(([depth,key])=><div key={key}><dt>{depth} cm</dt><dd>{val(weather.values[key],'%')}</dd><small>{t('Volumetric water','পানির আয়তন')}</small></div>)}<div><dt><Thermometer size={16} aria-hidden/> {t('Surface','উপরিভাগ')}</dt><dd>{val(weather.values.soil_temperature_0cm,' °C')}</dd><small>{t('Temperature','তাপমাত্রা')}</small></div></dl>{weather.time&&<small className="soil-timestamp">{formatTime(weather.time,locale)}</small>}
      </>:<div className="soil-empty"><Droplets size={27} aria-hidden/><div><strong>{t('Moisture forecast unavailable','আর্দ্রতার পূর্বাভাস পাওয়া যাচ্ছে না')}</strong><p>{weather?.reason==='http_429'?t('Provider usage limit reached. Try again later.','তথ্য সেবার সীমা শেষ। পরে চেষ্টা করুন।'):t('Use satellite observations or measured soil readings below.','নিচের উপগ্রহ বা মাপা মাটির তথ্য ব্যবহার করুন।')}</p></div></div>}
      <details className="soil-details"><summary>{t('About moisture data','আর্দ্রতার তথ্য সম্পর্কে')}</summary><p>{t('Weather-model moisture is volumetric water content on a regional grid, not a plot sensor reading. Satellite relative saturation is a separate quantity.','আবহাওয়া মডেলের আর্দ্রতা আঞ্চলিক আয়তনভিত্তিক অনুমান, জমির সেন্সরের মাপ নয়। উপগ্রহের আপেক্ষিক সম্পৃক্ততা আলাদা মান।')}</p><a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">Open-Meteo</a></details>
    </section>
    <SoilMeasurements locale={locale} plot={plot} base={base} userId={userId}/>
  </div>;
}
