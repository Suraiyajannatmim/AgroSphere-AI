'use client';

import {useState,type ReactNode} from 'react';
import Link from 'next/link';
import {useSearchParams} from 'next/navigation';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {ArrowRight,Check,Clock3,Crown,Sprout,ShoppingBasket,ShieldCheck} from 'lucide-react';
import {request} from '@/lib/api';
import {FeatureDialog} from './feature-dialog';

type Plan={id:'trial'|'standard'|'premium';en:string;bn:string;description:[string,string];benefits:[string,string][];price_bdt:number|null};
type Status={plans:Plan[];trial:'available'|'active'|'expired';preferred_plan:string|null;trial_end:string|null};

type Locale='en'|'bn';

function planPrice(locale:Locale){
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  return (plan:Plan)=>plan.id==='trial'?t('৳0 · Free','৳০ · বিনামূল্যে'):plan.price_bdt?
    '৳'+plan.price_bdt.toLocaleString(locale==='bn'?'bn-BD':'en-BD')+t(' / month',' / মাস'):t('Pricing coming soon','মূল্য শীঘ্রই জানানো হবে');
}

// Centers in the supplied 1408 × 794 logo sheet. Exclude its verification footer.
const methods = [
  ['Visa',112,173],['Mastercard',260,173],['bKash',1150,173],['Nagad',1298,173],
  ['Rocket',111,321],['Upay',259,321],['American Express',408,173],['UnionPay',556,173],
  ['Diners Club',704,173],['DBBL Nexus',853,173],['Q-Cash',1001,173],['Trust Axiata Pay',407,321],
] as const;

function PaymentPreview({locale,compact=false}:{locale:Locale;compact?:boolean}){
  const bn=locale==='bn';
  return <section className="ag-pay-preview" aria-label={bn?'পেমেন্ট পদ্ধতি':'Payment methods'}>
    <h3>{bn?'পেমেন্ট পদ্ধতি':'Payment methods'} <span>{bn?'প্রিভিউ':'Preview'}</span></h3>
    <p>{bn?'প্রস্তাবিত গেটওয়ে SSLCOMMERZ। এখন পেমেন্ট নেওয়া হচ্ছে না।':
      'Planned gateway · SSLCOMMERZ. These methods are for preview only.'}</p>
    <ul>{methods.slice(0,compact?6:methods.length).map(([name,x,y])=>
      <li key={name} title={name}><span role="img" aria-label={name}
        style={{backgroundPosition:((x-55)/(1408-110)*100)+'% '+((y-55)/(794-110)*100)+'%'}}/></li>
    )}</ul>
  </section>;
}

function PlanCards({locale,role,plans,status,action}:{
  locale:Locale;role:string;plans:Plan[];status?:Status;
  action?:(plan:Plan,free:boolean,selected:boolean)=>ReactNode;
}){
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const price=planPrice(locale);
  return (
    <div className="ag-plans">
      {plans.map(plan=>{
        const free=plan.id==='trial';
        const Icon=free?Clock3:plan.id==='premium'?Crown:role==='farmer'?Sprout:ShoppingBasket;
        const selected=status?.preferred_plan===plan.id;
        return <article className="panel" data-tier={plan.id} data-selected={selected||free&&status?.trial==='active'} key={plan.id}>
          <span className="icon-box"><Icon size={22}/></span>
          <h2>{plan[locale]}</h2>
          <strong>{price(plan)}</strong>
          <p>{t(...plan.description)}</p>
          <ul>{plan.benefits.map(pair=><li key={pair[0]}><Check size={18}/>{t(...pair)}</li>)}</ul>
          {!action && <details>
            <summary>{free?t('How the trial works','ট্রায়ালের নিয়ম'):t('Monthly plan details','মাসিক প্ল্যানের বিবরণ')}</summary>
            <p>{free?t('The 30 days start when you confirm in your account. You can try it once. It ends automatically with no charge.',
              'অ্যাকাউন্টে নিশ্চিত করার দিন থেকে ৩০ দিন গণনা শুরু। একবারই নেওয়া যাবে। মেয়াদ শেষে নিজে থেকেই বন্ধ হবে, কোনো খরচ নেই।'):
              t('Save this as your preferred monthly plan in your account. Your access stays the same, and any active trial continues. Payments and automatic renewals are off.',
              'অ্যাকাউন্টে মাসিক প্ল্যানটি পছন্দ হিসেবে সংরক্ষণ করতে পারবেন। বর্তমান সুবিধা ও ট্রায়াল চালু থাকবে। পেমেন্ট ও স্বয়ংক্রিয় নবায়ন বন্ধ।')}</p>
          </details>}
          {action?.(plan,free,selected)}
        </article>;
      })}
    </div>
  );
}

export function PublicPlans({locale,role}:{locale:Locale;role?:string}){
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const params=useSearchParams();
  const audience=params.get('for')||role;
  const customer=audience==='customer';
  const view=customer?'customer':'farmer';
  const query=useQuery({
    queryKey:['public-plans',view],
    queryFn:({signal})=>request<{plans:Plan[]}>('/subscription/plans?role='+view,{signal}),
    staleTime:60000,
  });
  const home='/'+locale;
  const manage=role==='farmer'?'/settings/subscription/plans':'/settings/subscription';
  const other=locale==='en'?'bn':'en';
  return <main className="ag-catalog ag-plan-page" lang={locale}>
    <header className="row between wrap">
      <Link href={home} className="row ag-brand"><Sprout size={26}/>AgroSphere AI</Link>
      <Link className="btn secondary" href={'/'+other+'/plans?for='+view} hrefLang={other}>{t('বাংলা','English')}</Link>
    </header>
    <div className="ag-plan-intro">
      <h1>{t('Subscription plans','সাবস্ক্রিপশন প্ল্যান')}</h1>
      <p>{t('Compare proposed benefits. All current features are still free.',
        'প্রস্তাবিত সুবিধাগুলো তুলনা করুন। বর্তমান সব সুবিধা বিনামূল্যে ব্যবহার করতে পারবেন।')}</p>
      <nav aria-label={t('Plan audience','প্ল্যানের ধরন')}>
        <Link href={home+'/plans?for=farmer'} scroll={false} aria-current={!customer?'page':undefined}>
          <Sprout size={18}/>{t('Farmers','কৃষক')}</Link>
        <Link href={home+'/plans?for=customer'} scroll={false} aria-current={customer?'page':undefined}>
          <ShoppingBasket size={18}/>{t('Customers','ক্রেতা')}</Link>
      </nav>
    </div>
    {query.data?<PlanCards key={view} plans={query.data.plans} locale={locale} role={view}/>:
      <div className="panel" role="status">{query.isError?
        <button className="btn secondary" onClick={()=>void query.refetch()}>{t('Plans unavailable. Retry','প্ল্যান পাওয়া যায়নি। আবার চেষ্টা করুন')}</button>:
        t('Loading plans…','প্ল্যান লোড হচ্ছে…')}</div>}
    <PaymentPreview locale={locale}/>
    <footer className="row between wrap">
      <p className="row"><ShieldCheck size={22}/>{t('Payments are in preview. No charges or automatic renewals.',
        'পেমেন্ট প্রিভিউ পর্যায়ে। কোনো টাকা কাটা হবে না বা স্বয়ংক্রিয় নবায়ন হবে না।')}</p>
      {role===view?<Link href={home+manage} className="btn primary">{t('Manage my plan','আমার প্ল্যান পরিচালনা করুন')}<ArrowRight size={18}/></Link>:
        <Link href={home} className="btn primary">{role?t('Back to dashboard','ড্যাশবোর্ডে ফিরুন'):t('Sign in','সাইন ইন')}<ArrowRight size={18}/></Link>}
    </footer>
  </main>;
}

export function Subscription({locale,role,userId}:{locale:'bn'|'en';role:string;userId:string}){
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const client=useQueryClient();
  const key=['subscription',userId];
  const query=useQuery({queryKey:key,queryFn:()=>request<Status>('/subscription'),refetchInterval:60000});
  const [choice,setChoice]=useState<Plan>();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const status=query.data;
  const price=planPrice(locale);
  if(!status)return <section className="panel" role="status">{query.isError?
    <button className="btn secondary" onClick={()=>void query.refetch()}>{t('Plans unavailable. Retry','প্ল্যান পাওয়া যায়নি। আবার চেষ্টা করুন')}</button>:t('Loading plans…','প্ল্যান লোড হচ্ছে…')}</section>;
  const trial=choice?.id==='trial';
  const preferred=status.plans.find(p=>p.id===status.preferred_plan);
  const date=status.trial_end&&new Intl.DateTimeFormat(locale==='bn'?'bn-BD':'en-BD',{
    dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dhaka'}).format(new Date(status.trial_end));
  const preview=t('Online payments are coming soon. No money will be charged.','অনলাইন পেমেন্ট শীঘ্রই আসছে। কোনো টাকা কাটা হবে না।');
  async function confirm(){
    if(!choice||busy)return;
    setBusy(true);setError('');
    try{
      const saved=await request<Status>('/subscription/'+(trial?'trial':'preference'),{
        method:trial?'POST':'PUT',body:JSON.stringify(trial?{confirm:true}:{plan:choice.id})});
      client.setQueryData(key,saved);
      setNotice(trial?t('Your 30-day trial has started.','আপনার ৩০ দিনের ট্রায়াল শুরু হয়েছে।'):
        t('Preference saved. Your current access is unchanged.','পছন্দ সংরক্ষিত। বর্তমান সুবিধা অপরিবর্তিত।'));
      setChoice(undefined);
    }catch{
      setError(t('Could not confirm. Check your current plan and try again.','নিশ্চিত করা যায়নি। বর্তমান প্ল্যান দেখে আবার চেষ্টা করুন।'));
      await query.refetch();
    }finally{setBusy(false)}
  }
  const states={available:t('Trial available','ট্রায়াল নেওয়া যাবে'),active:t('Trial active until','ট্রায়াল শেষ হবে'),expired:t('Trial expired on','ট্রায়াল শেষ হয়েছে')};
  return <div className="ag-plan-page">
    <section className="panel">
      <div className="row between wrap">
        <h2>{role==='farmer'?t('Farmer plans','কৃষকের প্ল্যান'):t('Customer plans','ক্রেতার প্ল্যান')}</h2>
        <span className="badge green">{states[status.trial]} {date} {date&&t('Dhaka','ঢাকা')}</span>
      </div>
      <p>{t('All current features remain available. Benefits below are proposed. No automatic renewal.',
        'বর্তমান সব সুবিধা চালু থাকবে। নিচের সুবিধাগুলো প্রস্তাবিত। স্বয়ংক্রিয় নবায়ন নেই।')}</p>
      <strong>{t('Preferred plan','পছন্দের প্ল্যান')} · {preferred?.[locale]??t('None selected','বাছাই করা হয়নি')}</strong>
      {notice&&<p className="notice" role="status">{notice}</p>}
    </section>
    <PlanCards locale={locale} role={role} plans={status.plans} status={status} action={(plan,free,selected)=>
          <button className={free?'btn primary':'btn secondary'} disabled={free&&status.trial!=='available'}
            onClick={()=>{setChoice(plan);setNotice('');setError('')}}>
            {free?(status.trial==='available'?t('Review free trial','ফ্রি ট্রায়াল দেখুন'):
              status.trial==='active'?t('Trial active','ট্রায়াল চলছে'):t('Trial expired','ট্রায়াল শেষ')):
              selected?t('Preferred · View summary','পছন্দের প্ল্যান · সারাংশ'):t('Review','দেখুন')+' '+plan[locale]}
          </button>
    }/>
    <PaymentPreview locale={locale}/>
    <p className="row"><ShieldCheck size={19}/>{preview}</p>
    {choice&&<FeatureDialog title={trial?t('Start your trial?','ট্রায়াল শুরু করবেন?'):t('Order summary','অর্ডারের সারাংশ')} onClose={()=>{if(!busy)setChoice(undefined)}}>
      <strong>{choice[locale]} · {price(choice)}</strong>
      {trial?<p>{t('Your one-time trial lasts 30 days from confirmation. It ends without a charge.',
        'একবারের ট্রায়াল নিশ্চিত করার পর ৩০ দিন চলবে। শেষে টাকা কাটা হবে না।')}</p>:<>
        <PaymentPreview locale={locale} compact/>
        <p>{preview}</p>
        <p>{t('Only your preference will be saved. Any active trial continues.','শুধু আপনার পছন্দ সংরক্ষিত হবে। চলমান ট্রায়াল বহাল থাকবে।')}</p>
      </>}
      {error&&<p role="alert">{error}</p>}
      <button className="btn primary" disabled={busy||trial&&status.trial!=='available'} onClick={()=>void confirm()}>
        {trial?t('Confirm and start trial','নিশ্চিত করে ট্রায়াল শুরু করুন'):t('Save preference','পছন্দ সংরক্ষণ করুন')}</button>
      <button className="btn secondary" disabled={busy} onClick={()=>setChoice(undefined)}>{t('Cancel','বাতিল')}</button>
    </FeatureDialog>}
  </div>;
}
