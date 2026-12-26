'use client';

import Link from 'next/link';
import type {ReactNode} from 'react';
import {ArrowRight, ArrowUpRight, Bell, Camera, Droplet, History, Info, ListChecks, MapPin, NotebookPen, ShoppingBasket, Sprout, ScanLine, CalendarDays, ChartNoAxesCombined, Wallet, MessageCircle, BookOpen, Download, Phone} from 'lucide-react';
import type {Action, Farm, Plot} from '@/lib/types';
import {FarmToMarket} from './farm-to-market';
type Props = {
  locale: 'en' | 'bn';
  farm?: Farm;
  plot?: Plot;
  plotCrop?: string;
  actions: Action[];
  plotControl: ReactNode;
  weather: ReactNode;
  demo: boolean;
};

export function FarmHome({locale,farm,plot,plotCrop,actions,plotControl,weather,demo}:Props) {
  const t = (en:string,bn:string) => locale==='bn'?bn:en;
  const link = (path:string) => `/${locale}/${path}`;
  const pending = actions.filter(action=>action.status==='open').length;
  const location = farm?.location_name || farm?.district;
  const hasWeatherLocation = Boolean(farm?.location_consent && farm.latitude != null && farm.longitude != null);
  return <>
    <div className="farm-start">
      <section className="field-cover" aria-labelledby="field-cover-title">
        <div className="field-photo" aria-hidden="true"/>
        <div className="field-cover-content">
          <h1 id="field-cover-title">{t('My farm','আমার খামার')}</h1>
          {location && <div className="field-location"><MapPin size={16} aria-hidden/>{location}</div>}
          <p>{t('Scan crop photos, understand your soil and plan the next farm task.','ফসলের ছবি পরীক্ষা, মাটির তথ্য ও পরবর্তী কৃষিকাজের পরিকল্পনা করুন।')}</p>
          <Link href={link('agrodoctor')} className="btn field-cover-action">
            <Camera size={19} aria-hidden/>{t('Check a photo','ছবি পরীক্ষা করুন')}<ArrowUpRight size={18} aria-hidden/>
          </Link>
        </div>
        <div className="field-plot">{plotControl}</div>
        {demo && <div className="field-demo">
          <Info size={17} aria-hidden/>
          <span>{hasWeatherLocation ? t('Sample market prices','বাজারদরের নমুনা তথ্য')
            : t('Sample weather and prices','আবহাওয়া ও দামের নমুনা তথ্য')}</span>
          <Link href={link('transparency')}>{t('View sources','উৎস দেখুন')}<ArrowUpRight size={16} aria-hidden/></Link>
        </div>}
      </section>
      {weather}
      <section className="panel competition-toolkit">
        <div className="toolkit-heading"><div><h2>{t('Your farm toolkit','খামারের সরঞ্জাম')}</h2><p>{t('From field observations to everyday decisions.','জমির পর্যবেক্ষণ থেকে প্রতিদিনের সিদ্ধান্ত।')}</p></div></div>
        <div className="competition-tool-grid">
          {[
            ['agrodoctor',Camera,'Crop doctor','ফসল পরীক্ষা','Photo-based screening','ছবি দিয়ে পরীক্ষা'],
            ['farm-tools#soil',Sprout,'Soil intelligence','মাটির তথ্য','Soil, satellite & NPK','মাটি, উপগ্রহ ও NPK'],
            ['farm-tools#irrigation',Droplet,'Water planner','সেচ পরিকল্পনা','Liters and pump time','পানি ও পাম্পের সময়'],
            ['farm-tools#calendar',Bell,'Calendar & alerts','পঞ্জিকা ও সতর্কতা','Reminders and crop tasks','রিমাইন্ডার ও কৃষিকাজ'],
            ['farm-tools#season',CalendarDays,'Season planner','মৌসুম পরিকল্পনা','Recurring field tasks','পুনরাবৃত্ত কৃষিকাজ'],
            ['farm-tools#report',ChartNoAxesCombined,'Farm report','খামারের প্রতিবেদন','Performance and downloads','কার্যক্রম ও ডাউনলোড'],
            ['farm-tools#ledger',Wallet,'Profit planner','লাভের হিসাব','Income and expenses','আয় ও ব্যয়'],
            ['farm-tools#offline',Download,'Offline copy','অফলাইন কপি','Prepare saved records','সংরক্ষিত তথ্য প্রস্তুত করুন'],
          ].map(([path,Symbol,en,bn,description,descriptionBn])=>{
            const TileIcon=Symbol as typeof Camera;
            return <Link key={String(path)} href={link(String(path))} className="competition-tool"><span className="tool-tile-icon"><TileIcon size={23} aria-hidden/></span><span><strong>{t(String(en),String(bn))}</strong><small>{t(String(description),String(descriptionBn))}</small></span><ArrowRight className="tool-tile-arrow" size={17} aria-hidden/></Link>;
          })}
          <button type="button" className="competition-tool" onClick={()=>window.dispatchEvent(new CustomEvent('agrosphere:open-farmer-chat',{detail:{plotId:plot?.id}}))}><span className="tool-tile-icon"><MessageCircle size={23} aria-hidden/></span><span><strong>{t('AI farmer assistant','AI কৃষি সহায়ক')}</strong><small>{t('Voice and text','কথা ও লেখা')}</small></span><ArrowRight className="tool-tile-arrow" size={17} aria-hidden/></button>
          <Link href={link('judge-demo')} className="competition-tool"><span className="tool-tile-icon"><Sprout size={23} aria-hidden/></span><span><strong>{t('Judges demo','বিচারকদের ডেমো')}</strong><small>{t('Preloaded farm and market examples','প্রস্তুত খামার ও বাজারের উদাহরণ')}</small></span><ArrowRight className="tool-tile-arrow" size={17} aria-hidden/></Link>
          <Link href={link('phone-access')} className="competition-tool"><span className="tool-tile-icon"><Phone size={23} aria-hidden/></span><span><strong>{t('Button phone access','বাটন ফোন সেবা')}</strong><small>{t('SMS, voice and USSD preview','SMS, ভয়েস ও USSD ডেমো')}</small></span><ArrowRight className="tool-tile-arrow" size={17} aria-hidden/></Link>
          <a className="competition-tool" href="/offline-farm.html"><span className="tool-tile-icon"><BookOpen size={23} aria-hidden/></span><span><strong>{t('Offline notebook','অফলাইন খাতা')}</strong><small>{t('Read saved records','সংরক্ষিত তথ্য পড়ুন')}</small></span><ArrowRight className="tool-tile-arrow" size={17} aria-hidden/></a>
        </div>
      </section>
      <section className="farm-shortcuts" aria-labelledby="farm-shortcuts-title">
        <h2 id="farm-shortcuts-title">{t('Farm tools','খামারের কাজ')}</h2>
        <div className="farm-shortcut-list">
          {plot&&['potato','tomato'].includes(plot.crop)&&<Link href={link('farm-tools#irrigation')}>
            <span className="task-symbol rain-symbol"><Droplet size={23} aria-hidden/></span>
            <span><strong>{t('Plan irrigation','সেচের পরিকল্পনা')}</strong><small>{t('Estimate how much water your plot needs','জমিতে কত পানি লাগতে পারে হিসাব করুন')}</small></span>
            <ArrowRight size={18} aria-hidden/>
          </Link>}
          <Link href={link('market')}>
            <span className="task-symbol market-symbol"><ShoppingBasket size={23} aria-hidden/></span>
            <span><strong>{t('Compare prices','দাম তুলনা করুন')}</strong><small>{t('See what you could earn after costs','খরচ বাদে কত পাবেন দেখুন')}</small></span>
            <ArrowRight size={18} aria-hidden/>
          </Link>
          <Link href={link('farm-tools')}>
            <span className="task-symbol record-symbol"><NotebookPen size={23} aria-hidden/></span>
            <span><strong>{t('Open records','খাতা খুলুন')}</strong><small>{t('Reminders, expenses and storage','রিমাইন্ডার, আয়-ব্যয় ও সংরক্ষণ')}</small></span>
            <ArrowRight size={18} aria-hidden/>
          </Link>
        </div>
      </section>
    </div>
    <div className="farm-follow">
      <section className="farm-summary">
        <h2><Sprout size={22} aria-hidden/>{t('Selected plot','নির্বাচিত জমি')}</h2>
        {plot ? <><strong>{plot.name}</strong>
          <p>{plotCrop}{farm&&' · '+farm.name}</p></> :
          <p>{t('Add a plot to save photos and keep farm records together.','ছবি ও খামারের হিসাব একসঙ্গে রাখতে জমি যোগ করুন।')}</p>}
        <Link href={link(farm?'farms/'+encodeURIComponent(farm.id):'farms')} className="farm-inline-link">{plot?t('Manage plots','জমির তথ্য দেখুন'):t('Set up a farm','খামার যোগ করুন')}<ArrowRight size={17} aria-hidden/></Link>
      </section>
      <section className="farm-summary">
        <h2><ListChecks size={22} aria-hidden/>{t('Follow up','পরের কাজ')}</h2>
        {pending>0?<p><Bell size={17} aria-hidden/> {new Intl.NumberFormat(locale==='bn'?'bn-BD':'en-BD').format(pending)} {t('open actions','টি কাজ বাকি')}</p>:
          <p>{t('Review saved crop checks and reminders.','আগের ফসল পরীক্ষা ও রিমাইন্ডার দেখুন।')}</p>}
        <div className="farm-follow-links">
          <Link href={link('action-center')} className="farm-inline-link">{t('View actions','করণীয় দেখুন')}<ArrowRight size={17} aria-hidden/></Link>
          <Link href={link('history')} className="farm-inline-link"><History size={17} aria-hidden/>{t('Open history','ইতিহাস দেখুন')}</Link>
        </div>
      </section>
    </div>
    <FarmToMarket locale={locale} crop={plot?.crop}/>
  </>;
}
