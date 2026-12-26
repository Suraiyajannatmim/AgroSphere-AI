'use client';

import {useState} from 'react';
import Link from 'next/link';
import {ArrowLeft, BatteryFull, Phone, PhoneOff, Signal, Delete, Info} from 'lucide-react';
import styles from './button-phone-demo.module.css';

type Screen='dial'|'menu'|'crop'|'field'|'weather'|'market'|'actions'|'ended';
const options=['crop','field','weather','market','actions'] as const;
const keys=['1','2','3','4','5','6','7','8','9','*','0','#'];
const letters=['','ABC','DEF','GHI','JKL','MNO','PQRS','TUV','WXYZ','','+',''];

export function ButtonPhoneDemo({locale}:{locale:'en'|'bn'}) {
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const [screen,setScreen]=useState<Screen>('dial');
  const [input,setInput]=useState('');
  const [error,setError]=useState('');
  const [visited,setVisited]=useState<Screen[]>([]);
  const names=[t('Crop health','ফসলের স্বাস্থ্য'),t('Field conditions','জমির অবস্থা'),t('Rain & irrigation','বৃষ্টি ও সেচ'),t('Market prices','বাজারদর'),t('Action plan','করণীয়')];
  const replies:Record<string,string>={
    crop:t('Tomato: sample assessment uncertain. Inspect affected leaves and ask an expert before treatment.','টমেটো: নমুনা মূল্যায়ন অনিশ্চিত। আক্রান্ত পাতা দেখুন ও চিকিৎসার আগে বিশেষজ্ঞের পরামর্শ নিন।'),
    field:t('East zone: sample NDVI fell from 0.65 to 0.54. Check plants and soil on site.','পূর্ব অংশ: নমুনা NDVI ০.৬৫ থেকে ০.৫৪ হয়েছে। মাঠে গাছ ও মাটি পরীক্ষা করুন।'),
    weather:t('Sample rain: 12 mm. Check soil moisture and drainage before irrigation. Not a live forecast.','নমুনা বৃষ্টি: ১২ মিমি। সেচের আগে মাটির আর্দ্রতা ও নিষ্কাশন দেখুন। লাইভ পূর্বাভাস নয়।'),
    market:t('Sample tomato prices: farm ৳30/kg, market ৳36/kg. Verify actual rates and transport costs.','নমুনা টমেটোর দর: খামারে ৳৩০/কেজি, বাজারে ৳৩৬/কেজি। আসল দর ও পরিবহন খরচ যাচাই করুন।'),
    actions:t('Inspect leaves, check the east zone, review soil moisture and verify market prices.','পাতা দেখুন, পূর্ব অংশ পরীক্ষা করুন, মাটির আর্দ্রতা ও বাজারদর যাচাই করুন।')
  };
  function add(key:string){setError('');setInput(prev=>prev.length<(screen==='dial'?8:2)?prev+key:prev);}
  function send(){
    setError('');
    if(screen==='dial'||screen==='ended'){
      if(input==='*123#'){setScreen('menu');setInput('');setVisited([]);}
      else setError(t('Enter the example code *123# first.','আগে নমুনা কোড *123# লিখুন।'));
    } else if(input==='0'){setScreen('menu');setInput('');}
    else if(screen==='menu'&&/^[1-5]$/.test(input)){
      const next=options[Number(input)-1];setScreen(next);setVisited(prev=>prev.includes(next)?prev:[...prev,next]);setInput('');
    } else setError(t('Choose a valid menu number.','সঠিক মেনু নম্বর বেছে নিন।'));
  }
  const end=()=>{setScreen('ended');setInput('');setError('');};
  const reset=()=>{setScreen('dial');setInput('');setError('');setVisited([]);};
  return <main className={styles.page} lang={locale}>
    <header className={styles.header}><Link href={`/${locale}/demo`}><ArrowLeft size={18}/>{t('Farm workflow','খামারের কর্মধারা')}</Link><strong>AgroSphere</strong><Link href={`/${locale==='en'?'bn':'en'}/phone-demo`}>{locale==='en'?'বাংলা':'English'}</Link></header>
    <div className={styles.layout}>
      <section className={styles.copy}>
        <span className={styles.tag}>{t('Accessibility demo','অ্যাক্সেসিবিলিটি ডেমো')}</span>
        <h1>{t('Farming on a button phone','বাটন ফোনে কৃষি সেবা')}</h1>
        <p>{t('Explore the same sample farm through a USSD-style menu. No smartphone app required in the proposed service.','USSD-এর মতো মেনুতে একই নমুনা খামারের তথ্য দেখুন। প্রস্তাবিত সেবায় স্মার্টফোন অ্যাপ লাগবে না।')}</p>
        <ol className={styles.instructions}><li>{t('Dial the example code','নমুনা কোড ডায়াল করুন')} <code>*123#</code></li><li>{t('Press the green call button.','সবুজ কল বাটন চাপুন।')}</li><li>{t('Enter a menu number and press Send.','মেনু নম্বর লিখে Send চাপুন।')}</li></ol>
        <div className={styles.progress}><strong>{visited.length}/5 {t('services explored','সেবা দেখা হয়েছে')}</strong><progress value={visited.length} max={5}/></div>
        <div className={styles.notice}><Info size={20}/><p>{t('Browser simulation only. The code is illustrative, not a real dialing instruction. No operator connection, messages, real calls, live data, or account access.','শুধু ব্রাউজার সিমুলেশন। কোডটি নমুনা, আসল ডায়াল নির্দেশনা নয়। অপারেটর সংযোগ, মেসেজ, কল, লাইভ তথ্য বা অ্যাকাউন্ট অ্যাক্সেস নেই।')}</p></div>
      </section>
      <section className={styles.phone} aria-label={t('Interactive button phone','ইন্টারঅ্যাকটিভ বাটন ফোন')}>
        <div className={styles.speaker}/><div className={styles.brand}>AgroSphere</div>
        <div className={styles.screen}>
          <div className={styles.status}><Signal size={15}/><span>DEMO</span><BatteryFull size={19}/></div>
          <div className={styles.screenContent} aria-live="polite">
            {screen==='dial'&&<><strong>{t('USSD simulation','USSD সিমুলেশন')}</strong><p>{t('Enter example code *123#','নমুনা কোড *123# লিখুন')}</p></>}
            {screen==='menu'&&<><strong>{t('Gazipur sample farm','গাজীপুর নমুনা খামার')}</strong><ol>{names.map((name,i)=><li key={name}>{i+1}. {name}</li>)}</ol><small>{t('Choose 1–5','১–৫ বেছে নিন')}</small></>}
            {screen==='ended'&&<><strong>{t('Session ended','সেশন শেষ')}</strong><p>{t('Restart to explore again.','আবার দেখতে রিস্টার্ট করুন।')}</p></>}
            {options.some(x=>x===screen)&&<><strong>{names[options.indexOf(screen as typeof options[number])]}</strong><p>{replies[screen]}</p><small>{t('0. Main menu','০. মূল মেনু')}</small></>}
            {error&&<small role="alert" className={styles.error}>{error}</small>}
          </div>
          <div className={styles.input} aria-label={t('Entered digits','লিখিত নম্বর')}>{input||'_'}</div>
        </div>
        <div className={styles.softkeys}><button aria-label={t('Send or call','পাঠান বা কল')} onClick={send}><Phone size={19}/><span>{screen==='dial'?t('Call','কল'):t('Send','পাঠান')}</span></button><button aria-label={t('Delete digit','নম্বর মুছুন')} onClick={()=>{setInput(v=>v.slice(0,-1));setError('');}}><Delete size={18}/></button><button aria-label={t('End session','সেশন শেষ করুন')} onClick={end}><PhoneOff size={19}/><span>{t('End','শেষ')}</span></button></div>
        <div className={styles.keypad}>{keys.map((key,i)=><button key={key} aria-label={`Key ${key}`} onClick={()=>add(key)}><b>{key}</b><small>{letters[i]||' '}</small></button>)}</div>
        <button className={styles.reset} onClick={reset}>{t('Restart demo','ডেমো রিস্টার্ট')}</button>
      </section>
    </div>
  </main>;
}
