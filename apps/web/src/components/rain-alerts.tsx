'use client';

import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import Link from 'next/link';
import {request} from '@/lib/api';
import {ContactFlow} from './contact-flow';

type Settings={enabled:boolean;external:boolean;channel:'email'|'sms'|null;mode:'off'|'local'|'live';verified:boolean;missing:string[];farms:number};
export function RainSettings({locale}:{locale:'en'|'bn'}){
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const [verify,setVerify]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const query=useQuery({queryKey:['rain-settings'],retry:false,queryFn:async()=>{
    const settings=await request<Settings>('/rain/settings');
    if(!Array.isArray(settings?.missing))throw new Error('Invalid rain settings');
    return settings;
  }});
  const [saving,setSaving]=useState<{enabled:boolean;external:boolean}>();
  const data=query.data&&{...query.data,...saving};
  if(!data)return <p role="status">{query.isError?<button className="btn secondary" onClick={()=>void query.refetch()}>
    {t('Rain settings unavailable. Retry','বৃষ্টির সেটিংস পাওয়া যায়নি। আবার চেষ্টা করুন')}</button>:t('Loading…','লোড হচ্ছে…')}</p>;
  const channel=data.channel==='email'?t('email','ইমেইল'):t('SMS','এসএমএস');
  async function save(enabled:boolean,external:boolean){
    setBusy(true);setSaving({enabled,external});setMessage('');
    try{
      await request('/rain/settings',{method:'PUT',body:JSON.stringify({enabled,external,locale})});
      await query.refetch();setMessage(t('Preferences saved.','পছন্দ সংরক্ষিত হয়েছে।'));
    }catch{setMessage(t('Could not save. Check delivery settings.','সংরক্ষণ হয়নি। বার্তার সেটিংস দেখুন।'))}
    finally{setSaving(undefined);setBusy(false)}
  }
  return <section className="panel ag-rain">
    <h2>{t('Weather alerts','আবহাওয়ার সতর্কতা')}</h2>
    <p>{t('Near-term heavy rain, strong wind and heat alerts plus tomorrow’s rain forecast for saved weather pins. In-app updates while the server is running; not official emergency warnings.','সংরক্ষিত পিনের জন্য ভারী বৃষ্টি, প্রবল বাতাস, তাপমাত্রা ও আগামীকালের বৃষ্টির পূর্বাভাস। সার্ভার চালু থাকলে অ্যাপে বার্তা আসে; এটি সরকারি জরুরি সতর্কতা নয়।')}</p>
    {(!data.farms||data.missing.length>0)&&<p>{t('Choose a weather pin and allow location use','আবহাওয়ার পিন বেছে নিয়ে ব্যবহারের অনুমতি দিন')}
      {' · '}{data.missing.join(', ')} <Link className="text-link" href={'/'+locale+'/farms'}>{t('Manage farms','খামার পরিচালনা')}</Link></p>}
    <label className="checkbox-label"><input type="checkbox" checked={data.enabled} disabled={busy}
      onChange={e=>void save(e.target.checked,false)}/>{t('Show in History & alerts','ইতিহাস ও সতর্কতায় দেখান')}</label>
    {!data.channel?<p>{t('Sign in with email or mobile to set up delivery.','বার্তার জন্য ইমেইল বা মোবাইল দিয়ে প্রবেশ করুন।')}</p>:
      <>
        <p>{t('Last sign-in method','সর্বশেষ প্রবেশের মাধ্যম')} · {channel}</p>
        {data.mode==='off'?<p>{t('Delivery is unavailable. The operator must configure this channel.','বার্তা পাঠানো যাচ্ছে না। অপারেটরকে এই মাধ্যম চালু করতে হবে।')}</p>:<>
          {data.mode==='local'&&<strong>{t('Local test only. No messages leave this computer.','শুধু স্থানীয় পরীক্ষা। কোনো বার্তা বাইরে যাবে না।')}</strong>}
          {!data.verified&&<button className="btn secondary" onClick={()=>setVerify(true)}>{t('Verify','যাচাই করুন')} {channel}</button>}
        </>}
        <label className="checkbox-label"><input type="checkbox" checked={data.external}
          disabled={busy||!data.enabled||(!data.external&&(!data.verified||data.mode==='off'))}
          onChange={e=>void save(true,e.target.checked)}/>
          {t('I agree to receive rain alerts by my last verified sign-in method.','সর্বশেষ যাচাইকৃত প্রবেশের মাধ্যমে বৃষ্টির বার্তা পেতে সম্মত।')}</label>
      </>}
    <p role="status">{message}</p>
    {verify&&<ContactFlow locale={locale} rain close={()=>{setVerify(false);void query.refetch()}}/>}
  </section>;
}

export function AlertStatus({locale,delivery}:{locale:'en'|'bn';delivery:string}){
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const statuses:Record<string,string>={
    simulated:t('Local test only','শুধু স্থানীয় পরীক্ষা'),accepted:t('Provider accepted','প্রদানকারী গ্রহণ করেছে'),
    failed:t('Delivery failed','বার্তা পাঠানো যায়নি'),retry:t('Retry scheduled','আবার চেষ্টা করা হবে'),
    unknown:t('Delivery unconfirmed','বার্তা নিশ্চিত নয়'),unavailable:t('Channel unavailable','মাধ্যম বন্ধ'),
    in_app:t('In app only','শুধু অ্যাপে'),skipped:t('Delivery skipped','বাইরে পাঠানো হয়নি'),
    pending:t('Pending','অপেক্ষমাণ'),submitting:t('Awaiting confirmation','নিশ্চিত হওয়ার অপেক্ষায়')};
  return <small>{statuses[delivery]}</small>;
}
