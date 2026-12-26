'use client';

import {useState} from 'react';
import Link from 'next/link';
import {ArrowRight, Camera, CheckCircle2, CloudRain, Droplet, House, MessageCircle, Phone, RotateCcw, ShoppingBasket, Sprout, Wallet, MapPin, CalendarDays, Info, UserRound} from 'lucide-react';
import styles from './judge-demo.module.css';

type Locale='en'|'bn';
type Tab='farm'|'doctor'|'market'|'rescue'|'phone'|'plans';
type Channel='sms'|'voice'|'ussd';
type Topic='market'|'weather'|'crop';
const tabs=[
  {id:'farm',en:'My farm',bn:'আমার খামার',Icon:House},
  {id:'doctor',en:'AgroDoctor',bn:'AgroDoctor',Icon:Camera},
  {id:'market',en:'KrishiMarket',bn:'KrishiMarket',Icon:ShoppingBasket},
  {id:'rescue',en:'AgroRescue',bn:'AgroRescue',Icon:Wallet},
  {id:'phone',en:'Button phone',bn:'বাটন ফোন',Icon:Phone},
  {id:'plans',en:'Business model',bn:'বিজনেস মডেল',Icon:Sprout},
] as const;
const initial={kg:398, priceA:42, priceB:46, costA:600, costB:2400};
type Scenario=typeof initial;
function calculate(s:Scenario){const a=s.kg*s.priceA-s.costA,b=s.kg*s.priceB-s.costB;return {a,b,diff:Math.abs(a-b),winner:a===b?'tie':a>b?'A':'B'} as const}
export function JudgeDemo({locale}:{locale:Locale}){
  const bn=locale==='bn',t=(en:string,bangla:string)=>bn?bangla:en;
  const n=(value:number)=>new Intl.NumberFormat(bn?'bn-BD':'en-BD',{maximumFractionDigits:2}).format(value);
  const money=(value:number)=>'৳'+n(value);
  const [tab,setTab]=useState<Tab>('farm');
  const [plot,setPlot]=useState<'tomato'|'potato'>('tomato');
  const [screened,setScreened]=useState(false);
  const [followup,setFollowup]=useState(false);
  const [listing,setListing]=useState(false);
  const [contact,setContact]=useState<'A'|'B'|null>(null);
  const [s,setScenario]=useState<Scenario>(initial);
  const [saved,setSaved]=useState(false);
  const [channel,setChannel]=useState<Channel>('sms');
  const [topic,setTopic]=useState<Topic>('market');
  const [reply,setReply]=useState(false);
  const [sms,setSms]=useState('MARKET');
  const [unknown,setUnknown]=useState(false);
  const [plan,setPlan]=useState<'trial'|'standard'|'premium'|null>(null);
  const value=calculate(s);
  const crop=plot==='tomato'?t('Tomato','টমেটো'):t('Potato','আলু');
  const winner=value.winner==='tie'?t('Both offers are equal','দুই অফার সমান'):value.winner==='A'?t('Buyer A — Local market','ক্রেতা A — স্থানীয় বাজার'):t('Buyer B — Dhaka market','ক্রেতা B — ঢাকার বাজার');
  function update(k:keyof Scenario,v:string){const numeric=Number(v);setScenario(old=>({...old,[k]:Math.max(0,Math.min(100000,Number.isFinite(numeric)?Math.round(numeric):0))}));setSaved(false);setReply(false)}
  function reset(){setTab('farm');setPlot('tomato');setScreened(false);setFollowup(false);setListing(false);setContact(null);setScenario(initial);setSaved(false);setChannel('sms');setTopic('market');setReply(false);setSms('MARKET');setUnknown(false);setPlan(null)}
  function open(next:Tab){setTab(next)}
  function chooseChannel(next:Channel){setChannel(next);setReply(false);setUnknown(false)}
  function chooseTopic(next:Topic){setTopic(next);setReply(false);setUnknown(false);setSms(next.toUpperCase())}
  function send(){setUnknown(false);if(channel==='sms'){
    const q=sms.trim().toLowerCase();
    if(/market|buyer|price|দাম|বাজার|ক্রেতা/.test(q))setTopic('market');
    else if(/weather|rain|আবহাওয়া|আবহাওয়া|বৃষ্টি/.test(q))setTopic('weather');
    else if(/crop|leaf|disease|ফসল|পাতা|রোগ/.test(q))setTopic('crop');
    else {setUnknown(true);setReply(false);return}
  }setReply(true)}
  function phoneReply(){
    if(unknown)return t('Try MARKET, WEATHER or CROP.','MARKET, WEATHER বা CROP লিখুন।');
    if(!reply)return t('Choose a service and send a sample request.','সেবা বেছে নমুনা অনুরোধ পাঠান।');
    if(topic==='market')return t(`A: ${money(value.a)}. B: ${money(value.b)}. ${winner}. ${value.winner==='tie'?'No difference':money(value.diff)+' more after costs'}.`,`A: ${money(value.a)}। B: ${money(value.b)}। ${winner}। ${value.winner==='tie'?'পার্থক্য নেই':money(value.diff)+' বেশি'}।`);
    if(topic==='weather')return t('Sample forecast: rain possible tomorrow. Check the conditional advisory and confirm a fresh forecast before acting.','নমুনা পূর্বাভাস: কাল বৃষ্টির সম্ভাবনা। কাজের আগে নতুন পূর্বাভাস নিশ্চিত করুন।');
    return t('Describe leaf symptoms. Photo screening needs a smartphone or a trusted helper. Ask an extension officer to confirm uncertain findings.','পাতার লক্ষণ জানান। ছবি পরীক্ষায় স্মার্টফোন বা বিশ্বস্ত কারও সাহায্য লাগবে। অনিশ্চিত ফল কৃষি বিশেষজ্ঞকে দেখান।');
  }

  return <main className={styles.root} lang={locale}>
    <aside className={styles.sidebar}>
      <div className={styles.logo}><Sprout size={29} aria-hidden/><div>AgroSphere<small>AI · ZYNTRIX</small></div></div>
      <div className={styles.profile}><span className={styles.avatar}><UserRound size={24} aria-hidden/></span><div><strong>{t('Rahim · demo farmer','রহিম · নমুনা কৃষক')}</strong><small>{t('Sample account','নমুনা অ্যাকাউন্ট')}</small></div></div>
      <nav className={styles.nav} aria-label={t('Demo tools','ডেমোর টুলস')}>{tabs.map(({id,en,bn:labelBn,Icon})=><button key={id} type="button" onClick={()=>open(id)} aria-current={tab===id?'page':undefined}><Icon size={19} aria-hidden/><span>{t(en,labelBn)}</span></button>)}</nav>
      <div className={styles.foot}><Link href={`/${locale}`}>{t('Open standard workspace','মূল অ্যাপ খুলুন')} <ArrowRight size={15} aria-hidden/></Link><button type="button" onClick={reset}><RotateCcw size={16} aria-hidden/>{t('Reset demo','ডেমো রিসেট করুন')}</button></div>
    </aside>
    <div className={styles.main}>
      <header className={styles.header}><div><p className={styles.eyebrow}>{t('Judges demo · self-contained','বিচারকদের ডেমো · স্বয়ংসম্পূর্ণ')}</p><h1>{t(tabs.find(i=>i.id===tab)!.en,tabs.find(i=>i.id===tab)!.bn)}</h1></div><Link className={styles.lang} href={`/${bn?'en':'bn'}/judge-demo`} hrefLang={bn?'en':'bn'}>{bn?'English':'বাংলা'}</Link></header>
      <div className={styles.notice} role="note"><Info size={19} aria-hidden/><span>{t('All farm, crop, weather, listing and account data are illustrative. This demo performs local interactions and calculations; no real account, live model inference, payments, calls or SMS are created.','খামার, ফসল, আবহাওয়া, পণ্য ও অ্যাকাউন্টের তথ্য নমুনা। ডেমোতে স্থানীয় হিসাব ও কাজ হয়; বাস্তব অ্যাকাউন্ট, মডেল ইনফারেন্স, টাকা, কল বা SMS নয়।')}</span></div>
      {tab==='farm'&&<>
        <section className={styles.hero}><div><p><MapPin size={17} aria-hidden/>{t('Gazipur, Bangladesh · sample location','গাজীপুর, বাংলাদেশ · নমুনা স্থান')}</p><h2>{t('Rahim’s vegetable farm','রহিমের সবজি খামার')}</h2><p>{t('A connected view of the farm, crop observations, weather and selling decisions.','খামার, ফসল, আবহাওয়া ও বিক্রির সিদ্ধান্ত একসঙ্গে।')}</p><button type="button" className={styles.primary} onClick={()=>open('doctor')}>{t('Review crop health','ফসলের অবস্থা দেখুন')}<ArrowRight size={17} aria-hidden/></button></div></section>
        <div className={styles.panel}><h2>{t('Saved plots','সংরক্ষিত জমি')}</h2><div className={styles.grid2}>{(['tomato','potato'] as const).map(id=><button className={styles.plot} key={id} aria-pressed={plot===id} onClick={()=>{setPlot(id);setScreened(false);setFollowup(false)}} type="button"><span className={styles.cropIcon}><Sprout size={28}/></span><span><strong>{id==='tomato'?t('Tomato plot · A','টমেটো জমি · A'):t('Potato plot · B','আলু জমি · B')}</strong><small>{id==='tomato'?t('0.25 acre · harvest ready','০.২৫ একর · ফসল প্রস্তুত'):t('0.15 acre · growing','০.১৫ একর · বাড়ছে')}</small></span>{plot===id&&<CheckCircle2 size={19} aria-hidden/>}</button>)}</div></div>
        <div className={styles.grid3}>
          <div className={styles.panel}><CloudRain size={24}/><h3>{t('Weather sample','আবহাওয়ার নমুনা')}</h3><strong className={styles.big}>28°C</strong><p>{t('Rain possible tomorrow · illustrative','কাল বৃষ্টির সম্ভাবনা · নমুনা')}</p><button className={styles.link} onClick={()=>{chooseTopic('weather');open('phone')}}>{t('See phone advisory','ফোনে পরামর্শ দেখুন')}<ArrowRight size={15}/></button></div>
          <div className={styles.panel}><Droplet size={24}/><h3>{t('Soil & irrigation','মাটি ও সেচ')}</h3><strong className={styles.big}>6.4 pH</strong><p>{t('Example recorded lab value; check moisture before irrigating.','নমুনা ল্যাব মান; সেচের আগে আর্দ্রতা পরীক্ষা করুন।')}</p></div>
          <div className={styles.panel}><CalendarDays size={24}/><h3>{t('Farm records','খামারের রেকর্ড')}</h3><strong className={styles.big}>{n(3+Number(followup)+Number(saved))}</strong><p>{t('Sample tasks and saved decisions','নমুনা কাজ ও সংরক্ষিত সিদ্ধান্ত')}</p><button className={styles.link} onClick={()=>open('rescue')}>{t('Review harvest plan','বিক্রির পরিকল্পনা')}<ArrowRight size={15}/></button></div>
        </div>
      </>}
      {tab==='doctor'&&<section className={styles.panel}><div className={styles.sectionTitle}><span><Camera size={27}/></span><div><h2>{t('Crop screening follow-up','ফসল স্ক্রিনিং ও ফলোআপ')}</h2><p>{t('Selected sample plot: ','নির্বাচিত নমুনা জমি: ')}{crop}</p></div></div><div className={styles.grid2}><div className={styles.observation}><span className={styles.tag}>{t('Illustrative observation','নমুনা পর্যবেক্ষণ')}</span><h3>{t('Farmer reports leaf spots','কৃষক পাতায় দাগ দেখেছেন')}</h3><p>{t('Open the example report to see how a screening result can become a saved farm action. No image is sent to a model.','নমুনা রিপোর্ট খুলে দেখুন কীভাবে ফসল পরীক্ষার ফল থেকে খামারের কাজ তৈরি হয়। কোনো ছবি AI মডেলে পাঠানো হয় না।')}</p><button type="button" className={styles.primary} onClick={()=>setScreened(true)}>{t('Open example screening','নমুনা রিপোর্ট খুলুন')}<ArrowRight size={17}/></button></div><div className={styles.result} aria-live="polite"><h3>{t('Screening result','স্ক্রিনিংয়ের ফল')}</h3>{screened?<><span className={styles.tag}>{t('Uncertain · field check needed','অনিশ্চিত · মাঠে পরীক্ষা প্রয়োজন')}</span><p>{t('Leaf spots can have several causes. Inspect the affected and nearby plants and ask an agricultural adviser to confirm.','পাতায় দাগের নানা কারণ থাকতে পারে। আক্রান্ত ও কাছের গাছ পরীক্ষা করুন এবং কৃষি বিশেষজ্ঞকে দেখান।')}</p><button className={styles.primary} type="button" onClick={()=>setFollowup(true)} disabled={followup}>{followup?t('Follow-up saved in demo','ডেমোতে কাজ সংরক্ষিত'):t('Save follow-up task','ফলোআপ কাজ সংরক্ষণ')}</button></>:<p>{t('Open the example screening first.','প্রথমে নমুনা রিপোর্ট খুলুন।')}</p>}</div></div><button type="button" className={styles.link} onClick={()=>open('market')}>{t('Continue to direct market','সরাসরি বাজারে যান')}<ArrowRight size={16}/></button></section>}
      {tab==='market'&&<>
        <div className={styles.panel}><div className={styles.sectionTitle}><span><ShoppingBasket size={27}/></span><div><h2>{t('Sell directly to buyers','সরাসরি ক্রেতার কাছে বিক্রি')}</h2><p>{t('Sample marketplace. No order or real contact is sent.','নমুনা বাজার। বাস্তব অর্ডার বা বার্তা পাঠানো হয় না।')}</p></div></div>
          <div className={styles.listing}><div className={styles.produceImage} role="img" aria-label={t('Illustrative tomatoes','টমেটোর নমুনা ছবি')}/><div><span className={styles.tag}>{listing?t('Sample listing published','নমুনা বিজ্ঞাপন প্রকাশিত'):t('Draft listing','বিজ্ঞাপনের খসড়া')}</span><h3>{t('Fresh tomatoes from Rahim’s farm','রহিমের খামারের টাটকা টমেটো')}</h3><p>{n(s.kg)} {t('kg available · Gazipur','কেজি পাওয়া যাবে · গাজীপুর')}</p><button className={styles.primary} type="button" onClick={()=>setListing(true)} disabled={listing}>{listing?t('Published locally','ডেমোতে প্রকাশিত'):t('Publish sample listing','নমুনা বিজ্ঞাপন প্রকাশ করুন')}</button></div></div>
        </div>
        <div className={styles.grid2}>{(['A','B'] as const).map(id=><div className={styles.panel} key={id}><span className={styles.tag}>{t('Sample buyer','নমুনা ক্রেতা')} {id}</span><h3>{id==='A'?t('Local vegetable shop','স্থানীয় সবজির দোকান'):t('Dhaka retailer','ঢাকার খুচরা বিক্রেতা')}</h3><strong className={styles.big}>{money(id==='A'?s.priceA:s.priceB)}<small> / kg</small></strong><p>{t('Entered transport & handling: ','দেওয়া পরিবহন ও অন্যান্য খরচ: ')}{money(id==='A'?s.costA:s.costB)}</p><button className={styles.secondary} type="button" onClick={()=>setContact(id)}>{t('Preview direct buyer contact','সরাসরি ক্রেতার যোগাযোগ দেখুন')}<MessageCircle size={17}/></button></div>)}</div>
        {contact&&<div className={styles.result} role="status"><strong>{t('Sample conversation with buyer','ক্রেতার সঙ্গে নমুনা কথোপকথন')} {contact}</strong><p>{t('Farmer: Can we agree on quantity, price and delivery? Buyer: Let’s confirm the details directly. No real message sent.','কৃষক: পরিমাণ, দাম ও ডেলিভারি ঠিক করব? ক্রেতা: সরাসরি বিস্তারিত নিশ্চিত করি। বাস্তব বার্তা যায়নি।')}</p></div>}
        <button className={styles.primary} type="button" onClick={()=>open('rescue')}>{t('Compare the two offers','দুই অফার তুলনা করুন')}<ArrowRight size={17}/></button>
      </>}
      {tab==='rescue'&&<section className={styles.panel}>
        <div className={styles.sectionTitle}><span><Wallet size={27}/></span><div><h2>{t('A higher price is not always better','বেশি দাম মানেই বেশি আয় নয়')}</h2><p>{t('Edit saleable quantity, prices and costs to calculate net sale proceeds.','বিক্রয়যোগ্য পরিমাণ, দাম ও খরচ বদলে হাতে থাকা টাকা হিসাব করুন।')}</p></div></div>
        <label className={styles.field}>{t('Saleable quantity (kg)','বিক্রয়যোগ্য পরিমাণ (কেজি)')}<input type="number" aria-label={t('Saleable quantity (kg)','বিক্রয়যোগ্য পরিমাণ (কেজি)')} min="0" max="100000" value={s.kg} onChange={e=>update('kg',e.target.value)}/></label>
        <div className={styles.grid2}>{(['A','B'] as const).map(id=><div key={id} className={`${styles.offer} ${value.winner===id?styles.good:''}`}><h3>{id==='A'?t('Buyer A · Local','ক্রেতা A · স্থানীয়'):t('Buyer B · Dhaka','ক্রেতা B · ঢাকা')}</h3><label className={styles.field}>{t('Price per kg (BDT)','প্রতি কেজির দাম (টাকা)')}<input type="number" min="0" max="100000" aria-label={`Buyer ${id} price`} value={id==='A'?s.priceA:s.priceB} onChange={e=>update(id==='A'?'priceA':'priceB',e.target.value)}/></label><label className={styles.field}>{t('Selling costs (BDT)','বিক্রির খরচ (টাকা)')}<input type="number" min="0" max="100000" aria-label={`Buyer ${id} costs`} value={id==='A'?s.costA:s.costB} onChange={e=>update(id==='A'?'costA':'costB',e.target.value)}/></label><p>{t('Gross sale: ','মোট বিক্রি: ')}{money(s.kg*(id==='A'?s.priceA:s.priceB))}</p><strong className={styles.big}>{money(id==='A'?value.a:value.b)}</strong><small>{t('After entered costs','দেওয়া খরচ বাদে')}</small></div>)}</div>
        <div className={styles.result} aria-live="polite"><strong>{winner}</strong><h2>{value.winner==='tie'?t('Equal proceeds','সমান টাকা'):t('Extra proceeds: ','অতিরিক্ত টাকা: ')+money(value.diff)}</h2><p>{t('Illustrative sale proceeds before cultivation and other unentered expenses; not total profit or guaranteed price.','চাষ ও অন্য খরচের আগে নমুনা বিক্রয়লব্ধ টাকা; মোট লাভ বা নিশ্চিত বাজারদর নয়।')}</p><button type="button" className={styles.primary} onClick={()=>setSaved(true)} disabled={saved}>{saved?t('Plan saved in demo','ডেমোতে পরিকল্পনা সংরক্ষিত'):t('Save selling plan','বিক্রির পরিকল্পনা সংরক্ষণ')}</button></div>
        <button className={styles.link} type="button" onClick={()=>{chooseTopic('market');open('phone')}}>{t('See the same answer on a button phone','বাটন ফোনে একই উত্তর দেখুন')}<ArrowRight size={16}/></button>
      </section>}
      {tab==='phone'&&<section className={styles.panel}>
        <div className={styles.sectionTitle}><span><Phone size={27}/></span><div><h2>{t('Button phone access','বাটন ফোনে কৃষি সেবা')}</h2><p>{t('Simulated channels · same current selling comparison · no telecom gateway connected.','নমুনা সেবা · একই বিক্রির হিসাব · টেলিকম সংযোগ নেই।')}</p></div></div>
        <div className={styles.grid2}><div><h3>{t('Choose a channel','সেবার মাধ্যম বাছুন')}</h3><div className={styles.channel}>{(['sms','voice','ussd'] as const).map(id=><button type="button" key={id} aria-pressed={channel===id} onClick={()=>chooseChannel(id)}>{id==='sms'?'SMS':id==='voice'?t('Bangla voice / IVR','বাংলা ভয়েস / IVR'):'USSD'}</button>)}</div><h3>{t('Choose a question','প্রশ্ন বাছুন')}</h3><div className={styles.channel}>{(['market','weather','crop'] as const).map((id,i)=><button type="button" key={id} aria-pressed={topic===id} onClick={()=>chooseTopic(id)}>{i+1}. {id==='market'?t('Market','বাজার'):id==='weather'?t('Weather','আবহাওয়া'):t('Crop help','ফসলের সহায়তা')}</button>)}</div>{channel==='sms'?<label className={styles.field}>{t('Sample SMS command','নমুনা SMS কমান্ড')}<input value={sms} onChange={e=>{setSms(e.target.value);setReply(false);setUnknown(false)}} aria-label={t('Sample SMS command','নমুনা SMS কমান্ড')} maxLength={120}/></label>:<p>{channel==='ussd'?t('Press 1, 2 or 3 on the simulated keypad.','নমুনা কিপ্যাডে ১, ২ বা ৩ চাপুন।'):t('Choose a topic to preview what an IVR voice response could say.','IVR ভয়েস উত্তর কেমন হবে দেখতে বিষয় বাছুন।')}</p>}<button className={styles.primary} type="button" onClick={send}>{t('Run phone simulation','ফোনের নমুনা চালান')}<ArrowRight size={17}/></button><p className={styles.helper}>{t('No real call or SMS. The market reply uses the edited AgroRescue values.','বাস্তব কল বা SMS নয়। বাজারের উত্তর AgroRescue-এর বর্তমান হিসাব ব্যবহার করে।')}</p></div>
        <div className={styles.phoneWrap}><div className={styles.phone}><div className={styles.speaker}/><div className={styles.phoneScreen} aria-live="polite"><small>{t('AGROSPHERE · SIMULATED','AGROSPHERE · নমুনা')}</small><h3>{channel.toUpperCase()}</h3><p>{channel==='sms'?sms:channel==='voice'?t('Example call transcript','নমুনা কলের কথোপকথন'):t('1. Market  2. Weather  3. Crop','১. বাজার ২. আবহাওয়া ৩. ফসল')}</p><strong>{phoneReply()}</strong></div><div className={styles.keypad}>{['1','2','3','4','5','6','7','8','9','*','0','#'].map((key,i)=><button type="button" key={key} disabled={i>2||channel==='sms'} aria-label={t('Key ','কী ')+key} onClick={()=>chooseTopic((['market','weather','crop'] as const)[i])}>{key}</button>)}</div></div></div></div>
      </section>}
      {tab==='plans'&&<section className={styles.panel}><div className={styles.sectionTitle}><span><Sprout size={27}/></span><div><h2>{t('Earn by creating value','সেবা দিয়ে আয়')}</h2><p>{t('Proposed subscriptions, no mandatory sale commission. No payment is enabled.','প্রস্তাবিত সাবস্ক্রিপশন; বাধ্যতামূলক বিক্রয় কমিশন নয়। পেমেন্ট চালু নেই।')}</p></div></div><div className={styles.grid3}>{([{id:'trial',name:'Trial',bn:'ট্রায়াল',price:0},{id:'standard',name:'Standard',bn:'স্ট্যান্ডার্ড',price:49},{id:'premium',name:'Premium',bn:'প্রিমিয়াম',price:99}] as const).map(p=><div className={styles.offer} key={p.id}><h3>{t(p.name,p.bn)}</h3><strong className={styles.big}>{money(p.price)}</strong><p>{t('Proposed monthly price','প্রস্তাবিত মাসিক মূল্য')}</p><button className={styles.secondary} type="button" onClick={()=>setPlan(p.id)}>{plan===p.id?t('Selected in demo','ডেমোতে নির্বাচিত'):t('Preview plan','প্ল্যান দেখুন')}</button></div>)}</div><div className={styles.result}><h3>{t('Next: direct farmer pilot','পরবর্তী ধাপ: সরাসরি কৃষক পাইলট')}</h3><p>{t('Proposed 50-farmer pilot to validate usability, buyer comparison, willingness to pay and operating costs. No measured revenue or field impact yet.','প্রস্তাবিত ৫০ কৃষকের পাইলটে ব্যবহার, ক্রেতা তুলনা, মূল্য দেওয়ার আগ্রহ ও খরচ যাচাই করা হবে। এখনো মাঠপর্যায়ের প্রভাব বা আয় পরিমাপ হয়নি।')}</p></div></section>}
      <footer className={styles.footer}><span>{t('AgroSphere AI · Field to market','AgroSphere AI · মাঠ থেকে বাজার')}</span><Link href={`/${locale}/phone-access`}>{t('Full phone-access concept','সম্পূর্ণ ফোন সেবার ধারণা')} <ArrowRight size={15}/></Link></footer>
    </div>
  </main>
}
