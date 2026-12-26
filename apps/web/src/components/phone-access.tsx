'use client';

import {useState} from 'react';
import Link from 'next/link';
import {ArrowLeft, ArrowRight, CheckCircle2, CloudRain, Info, MessageSquare, Phone, Sprout, Wallet, Grid3X3} from 'lucide-react';
import styles from './phone-access.module.css';

type Locale = 'en' | 'bn';
type Channel = 'sms' | 'voice' | 'ussd';
type Topic = 'market' | 'weather' | 'crop';
const channels = [
  {id:'sms', Icon:MessageSquare, en:'SMS', bn:'এসএমএস', description:'Ask by text and read replies.', descriptionBn:'মেসেজে প্রশ্ন ও উত্তর।'},
  {id:'voice', Icon:Phone, en:'Bangla voice / IVR', bn:'বাংলা ভয়েস / আইভিআর', description:'Call and choose a topic or speak.', descriptionBn:'কল করে বিষয় বাছুন বা প্রশ্ন বলুন।'},
  {id:'ussd', Icon:Grid3X3, en:'USSD menu', bn:'ইউএসএসডি মেনু', description:'Navigate with the phone keypad.', descriptionBn:'কিপ্যাড দিয়ে মেনু ব্যবহার করুন।'},
] as const;
const topics = [
  {id:'market', Icon:Wallet, en:'Compare buyer offers', bn:'ক্রেতার দাম তুলনা', query:'100 kg: A ৳40/kg, transport ৳100; B ৳45/kg, transport ৳800?', queryBn:'১০০ কেজি: A ৪০ টাকা, গাড়ি ১০০; B ৪৫ টাকা, গাড়ি ৮০০?', reply:'A: ৳3,900. B: ৳3,700. A leaves ৳200 more after the entered transport costs.', replyBn:'A: ৩,৯০০ টাকা। B: ৩,৭০০ টাকা। দেওয়া পরিবহন খরচ বাদে A থেকে ২০০ টাকা বেশি থাকবে।'},
  {id:'weather', Icon:CloudRain, en:'Weather guidance', bn:'আবহাওয়ার তথ্য', query:'Will it rain at my farm?', queryBn:'আমার জমিতে কি বৃষ্টি হবে?', reply:'Select your farm location and confirm a fresh forecast. No live weather reading is available in this preview.', replyBn:'জমির অবস্থান বেছে নতুন পূর্বাভাস নিশ্চিত করুন। এই ডেমোতে লাইভ আবহাওয়া নেই।'},
  {id:'crop', Icon:Sprout, en:'Crop help', bn:'ফসলের সহায়তা', query:'My tomato leaves have spots. What should I do?', queryBn:'টমেটোর পাতায় দাগ। কী করব?', reply:'Describe the visible signs. For photo screening, use AgroDoctor on a smartphone or ask a trusted person to help. A possible condition needs field confirmation.', replyBn:'দাগের লক্ষণ জানান। ছবি পরীক্ষার জন্য স্মার্টফোনে AgroDoctor ব্যবহার করুন বা বিশ্বস্ত কারও সাহায্য নিন। মাঠে যাচাই করা প্রয়োজন।'},
] as const;

export function PhoneAccess({locale}:{locale:Locale}) {
  const bn=locale==='bn';
  const t=(en:string, bangla:string)=>bn?bangla:en;
  const [channel,setChannel]=useState<Channel>('sms');
  const [topic,setTopic]=useState<Topic>('market');
  const [shown,setShown]=useState(false);
  const selected=topics.find(item=>item.id===topic)!;
  const selectedChannel=channels.find(item=>item.id===channel)!;
  function chooseChannel(value:Channel){setChannel(value);setShown(false);}
  function chooseTopic(value:Topic){setTopic(value);setShown(false);}
  return <main className={styles.page} lang={locale}>
    <header className={styles.topbar}>
      <Link href={`/${locale}`} className={styles.brand}><Sprout size={25} aria-hidden/>AgroSphere</Link>
      <nav className={styles.nav} aria-label={t('Page navigation','পাতার মেনু')}>
        <Link href={`/${locale==='en'?'bn':'en'}/phone-access`} hrefLang={locale==='en'?'bn':'en'}>{bn?'English':'বাংলা'}</Link>
        <Link href={`/${locale}`}><ArrowLeft size={16} aria-hidden/>{t('Back to workspace','খামারে ফিরুন')}</Link>
      </nav>
    </header>
    <section className={styles.hero}>
      <div>
        <p className={styles.eyebrow}><Phone size={16} aria-hidden/>{t('Button phone access','বাটন ফোনে কৃষি সেবা')}</p>
        <h1>{t('Farming intelligence for every phone.','সব ফোনে কৃষির তথ্য।')}</h1>
        <p>{t('No smartphone? Explore how a farmer could use AgroSphere through text, Bangla voice or a keypad menu without mobile internet.','স্মার্টফোন নেই? মোবাইল ইন্টারনেট ছাড়াই মেসেজ, বাংলা কল বা কিপ্যাড মেনুর মাধ্যমে AgroSphere ব্যবহারের পরিকল্পনা দেখুন।')}</p>
        <div className={styles.notice} role="note"><Info size={19} aria-hidden/><span><strong>{t('Planned channels · interactive preview','পরিকল্পিত সেবা · ইন্টার‍্যাক্টিভ ডেমো')}</strong>{t('No telecom number, SMS gateway or live voice service is connected. Examples below are simulated, not sent to a phone or AI provider.','কোনো ফোন নম্বর, SMS গেটওয়ে বা লাইভ ভয়েস সেবা সংযুক্ত নেই। নিচের উদাহরণগুলো সিমুলেশন; কোনো ফোন বা AI সেবায় পাঠানো হয় না।')}</span></div>
      </div>
      <div className={styles.network} aria-label={t('Planned connection','পরিকল্পিত সংযোগ')}>
        <span><Phone size={27} aria-hidden/>{t('Button phone','বাটন ফোন')}</span>
        <ArrowRight size={21} aria-hidden/>
        <span><Grid3X3 size={27} aria-hidden/>{t('Telecom gateway','টেলিকম গেটওয়ে')}</span>
        <ArrowRight size={21} aria-hidden/>
        <span><Sprout size={27} aria-hidden/>{t('AgroSphere AI','AgroSphere AI')}</span>
      </div>
    </section>
    <section className={styles.demo} aria-labelledby="phone-demo-title">
      <div className={styles.controls}>
        <h2 id="phone-demo-title">{t('Try a phone experience','ফোন ব্যবহারের ডেমো দেখুন')}</h2>
        <div className={styles.channels} role="group" aria-label={t('Access channel','সেবার মাধ্যম')}>
          {channels.map(({id, Icon, en, bn:labelBn, description, descriptionBn})=><button key={id} type="button" aria-pressed={channel===id} onClick={()=>chooseChannel(id)}><Icon size={25} aria-hidden/><span><strong>{t(en,labelBn)}</strong><small>{t(description,descriptionBn)}</small></span>{channel===id&&<CheckCircle2 size={19} aria-hidden/>}</button>)}
        </div>
        <h3>{t('Choose a farmer question','কৃষকের প্রশ্ন বাছুন')}</h3>
        <div className={styles.topics} role="group" aria-label={t('Example question','নমুনা প্রশ্ন')}>
          {topics.map(({id, Icon, en, bn:labelBn},index)=><button type="button" key={id} aria-pressed={topic===id} onClick={()=>chooseTopic(id)}><Icon size={19} aria-hidden/>{channel==='ussd'?`${index+1}. `:''}{t(en,labelBn)}</button>)}
        </div>
        <button type="button" className={styles.primary} onClick={()=>setShown(true)}>{t('Show simulated reply','নমুনা উত্তর দেখুন')}<ArrowRight size={19} aria-hidden/></button>
        <p className={styles.helper}>{t('The preview uses fixed examples and collects no personal information.','ডেমোতে নির্দিষ্ট উদাহরণ ব্যবহার করা হয়; ব্যক্তিগত তথ্য নেওয়া হয় না।')}</p>
      </div>
      <div className={styles.phoneArea}>
        <div className={styles.phone}>
          <div className={styles.speaker} aria-hidden/>
          <div className={styles.screen} aria-live="polite">
            <div className={styles.screenTitle}><strong>AgroSphere</strong><small>{t('SIMULATION','সিমুলেশন')}</small></div>
            <p className={styles.channelName}>{t(selectedChannel.en,selectedChannel.bn)}</p>
            <div className={styles.message}><small>{channel==='voice'?t('Example call transcript','নমুনা কলের কথোপকথন'):channel==='ussd'?t('Selected menu option','বেছে নেওয়া মেনু'):t('Example SMS','নমুনা SMS')}</small><p>{channel==='ussd'?t(selected.en,selected.bn):t(selected.query,selected.queryBn)}</p></div>
            <div className={styles.reply}><small>{t('Simulated response','নমুনা উত্তর')}</small><p>{shown?t(selected.reply,selected.replyBn):t('Choose a topic and preview the reply.','বিষয় বেছে নমুনা উত্তর দেখুন।')}</p></div>
          </div>
          <div className={styles.keypad} aria-hidden="true">{['1','2','3','4','5','6','7','8','9','*','0','#'].map(key=><span key={key}>{key}</span>)}</div>
        </div>
      </div>
    </section>
    <section className={styles.limits}>
      <div><h2>{t('Available by phone in the proposed service','পরিকল্পিত ফোন সেবায় যা থাকবে')}</h2><p>{t('Buyer comparisons, weather advisories, task reminders and basic crop questions.','ক্রেতার দাম তুলনা, আবহাওয়ার পরামর্শ, কাজের রিমাইন্ডার ও ফসলের সাধারণ প্রশ্ন।')}</p></div>
      <div><h2>{t('Still needs a smartphone','স্মার্টফোন লাগবে যেসব কাজে')}</h2><p>{t('Crop-photo screening, maps, satellite imagery and creating detailed listings. A trusted helper can assist when needed.','ফসলের ছবি পরীক্ষা, ম্যাপ, উপগ্রহের ছবি ও বিস্তারিত পণ্যের বিজ্ঞাপন। প্রয়োজনে বিশ্বস্ত কেউ সাহায্য করতে পারবেন।')}</p></div>
      <div><h2>{t('Direct farmer-to-buyer access','কৃষক থেকে সরাসরি ক্রেতা')}</h2><p>{t('The proposed phone service supports direct communication, with consent, without requiring a sales intermediary. Telecom access and cost still need validation.','সম্মতি নিয়ে সরাসরি যোগাযোগের পরিকল্পনা; বিক্রিতে বাধ্যতামূলক মধ্যস্বত্বভোগী নয়। টেলিকম সংযোগ ও খরচ যাচাই বাকি।')}</p></div>
    </section>
  </main>;
}
