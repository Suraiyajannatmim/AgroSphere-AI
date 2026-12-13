'use client';
import {useRef,useState} from 'react';
import {getSessionToken} from '@/lib/api';
import {scheduleDates,farmMetrics,performanceCsv} from '@/lib/farm-season';
import {day,number,type FarmToolData,type Locale,type Localize,type Write} from './farm-tools-data';

export function SeasonPlanner({data,base,locale,t,write,busy}:{data:FarmToolData;base:string;locale:Locale;t:Localize;write:Write;busy:boolean}) {
  const [label,setLabel]=useState('');
  const [start,setStart]=useState(data.today);
  const [end,setEnd]=useState(data.today);
  const [interval,setInterval]=useState('7');
  const [running,setRunning]=useState(false);
  const [notice,setNotice]=useState('');
  const lock=useRef(false);
  const dates=scheduleDates(start,end,Number(interval));
  const task=label.trim();
  const valid=!!dates&&task.length>0&&task.length<=100&&start>=data.today;
  const saved=new Set(data.reminders.filter(r=>r.label===task).map(r=>r.due_on));
  const pending=valid?dates!.filter(date=>!saved.has(date)):[];
  async function save(){
    if(lock.current||!valid||!pending.length)return;
    const token=getSessionToken();
    if(!token)return;
    lock.current=true;setRunning(true);setNotice('');
    let count=0;
    try{
      for(const due_on of pending){
        if(getSessionToken()!==token)break;
        if(!await write(base+'/reminders','POST',{label:task,due_on}))break;
        count++;
      }
      setNotice(count===pending.length?t('All planned tasks saved to your cloud calendar.','সব পরিকল্পিত কাজ ক্লাউড পঞ্জিকায় সংরক্ষিত।'):
        t('Saved '+count+' of '+pending.length+'. Retry to save remaining tasks.',' '+count+'/'+pending.length+'টি কাজ সংরক্ষিত। বাকি কাজের জন্য আবার চেষ্টা করুন।'));
    }finally{lock.current=false;setRunning(false);}
  }
  return <section className="panel">
    <h2>{t('Recurring season tasks','মৌসুমের পুনরাবৃত্ত কাজ')}</h2>
    <p>{t('Build your own schedule for field scouting, irrigation checks or other tasks. Choose dates using local agricultural advice; this is not an automatic treatment recommendation.','জমি পর্যবেক্ষণ, সেচ পরীক্ষা বা অন্যান্য কাজের নিজস্ব সময়সূচি তৈরি করুন। স্থানীয় কৃষি পরামর্শ অনুযায়ী তারিখ বেছে নিন।')}</p>
    <form onSubmit={e=>{e.preventDefault();void save();}}>
      <fieldset disabled={running||busy}>
        <div className="form-grid">
          <label>{t('Task name','কাজের নাম')}<input required maxLength={100} value={label} onChange={e=>setLabel(e.target.value)}/></label>
          <label>{t('Start date','শুরুর তারিখ')}<input type="date" min={data.today} required value={start} onChange={e=>setStart(e.target.value)}/></label>
          <label>{t('End date','শেষের তারিখ')}<input type="date" min={start} required value={end} onChange={e=>setEnd(e.target.value)}/></label>
          <label>{t('Repeat every (days)','কত দিন পরপর')}<input type="number" min="1" max="90" step="1" required value={interval} onChange={e=>setInterval(e.target.value)}/></label>
        </div>
        {!dates&&<p role="alert">{t('Choose a valid range within one year, with at most 24 occurrences.','এক বছরের মধ্যে সর্বোচ্চ ২৪টি কাজের বৈধ তারিখ বেছে নিন।')}</p>}
        {valid&&<ul className="farm-tool-list">{dates!.map(date=><li key={date}><span>{day(date,locale)}</span><small>{saved.has(date)?t('Already saved','আগেই সংরক্ষিত'):t('Planned','পরিকল্পিত')}</small></li>)}</ul>}
        <button className="btn primary" disabled={!pending.length||pending.length+data.reminders.length>100}>{running?t('Saving…','সংরক্ষণ হচ্ছে…'):t('Save recurring tasks','পুনরাবৃত্ত কাজ সংরক্ষণ করুন')} ({number(pending.length,locale,0)})</button>
        {pending.length+data.reminders.length>100&&<p role="alert">{t('This would exceed the plot limit of 100 reminders.','জমির ১০০টি রিমাইন্ডারের সীমা অতিক্রম করবে।')}</p>}
      </fieldset>
    </form>
    {notice&&<p role="status">{notice}</p>}
    <a className="text-link" href="#calendar">{t('View saved calendar','সংরক্ষিত পঞ্জিকা দেখুন')}</a>
  </section>;
}

export function FarmPerformanceReport({data,locale}:{data:FarmToolData;locale:Locale}) {
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const m=farmMetrics(data);
  const money=(v:number)=>'৳'+number(v,locale,2);
  const kg=(v:number)=>number(v,locale,2)+t(' kg',' কেজি');
  const items=[[t('Recorded income','সংরক্ষিত আয়'),money(m.receipts)],[t('Recorded expenses','সংরক্ষিত ব্যয়'),money(m.expenses)],[t('Cash margin','নগদ লাভ/ক্ষতি'),money(m.margin)],[t('Remaining stock','অবশিষ্ট মজুত'),kg(m.remaining)],[t('Recorded storage loss','সংরক্ষণের ক্ষতি'),kg(m.loss)],[t('Storage loss rate','সংরক্ষণের ক্ষতির হার'),m.lossPct===null?'—':number(m.lossPct,locale,2)+'%'],[t('Due tasks','বাকি নির্ধারিত কাজ'),number(m.due,locale,0)]];
  function exportReport(){
    const url=URL.createObjectURL(new Blob([performanceCsv(data)],{type:'text/csv;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download='agrosphere-plot-report.csv';
    document.body.append(anchor);anchor.click();anchor.remove();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  return <section className="panel">
    <h2>{t('Farm performance report','খামারের কার্যক্রম প্রতিবেদন')}</h2>
    <p><strong>{data.plot_name}</strong> · {day(data.today,locale)}</p>
    <p>{t('Based on all saved entries for this plot, not a season-filtered report. Unrecorded costs or losses are excluded.','এই জমির সব সংরক্ষিত হিসাবের ভিত্তিতে। অরক্ষিত খরচ বা ক্ষতি অন্তর্ভুক্ত নয়।')}</p>
    <dl className="farm-tool-totals">{items.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    <button type="button" className="btn primary" onClick={exportReport}>{t('Download farm report (CSV)','খামার প্রতিবেদন ডাউনলোড (CSV)')}</button>
    <p className="helper">{t('The file contains private farm records. Share only with people you trust.','ফাইলে ব্যক্তিগত খামারের তথ্য আছে। শুধু বিশ্বস্ত ব্যক্তির সঙ্গে শেয়ার করুন।')}</p>
  </section>;
}
