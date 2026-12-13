'use client';

import Link from 'next/link';
import {useId,useState} from 'react';
import {preview,type Size} from '@/lib/farm-size';
import type {Plot} from '@/lib/types';
import {FeatureDialog} from './feature-dialog';

export type SavedPlot=Plot & {farmer_size:Size;offer_plans?:boolean};
export function SizeText({size,locale}:{size:Size;locale:string}){
  const bn=locale==='bn';
  if(!size.classification)return <span>{bn?'কৃষকের শ্রেণি জানতে জমি যোগ করুন।':'Add a plot to calculate farmer size.'}</span>;
  const labels={small:['Small Farmer','ক্ষুদ্র কৃষক'],medium:['Medium Farmer','মাঝারি কৃষক'],large:['Large Farmer','বড় কৃষক']};
  const total=size.acres.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
  return <strong>{bn?total.replace(/\d/g,n=>'০১২৩৪৫৬৭৮৯'[Number(n)])+' একর':total+(total==='1'?' acre':' acres')} · {labels[size.classification][bn?1:0]}</strong>;
}

export function AreaInput({locale,value,setValue,plots,replace,label}:{
  locale:string;value:string;setValue:(value:string)=>void;plots:Plot[];replace?:string;label?:string;
}){
  const id=useId();
  const size=preview(plots,value,replace);
  const bn=locale==='bn';
  return <div>
    <label>{bn?'ক্ষেত্রফল (একর)':'Area (acres)'}
      <input aria-label={label} inputMode="decimal" value={value} required aria-invalid={!size}
        aria-describedby={id} onChange={e=>setValue(e.target.value)}/></label>
    <div id={id} aria-live="polite">{size?<><small>{bn?'সব খামারে মোট জমি':'Total across farms'}</small><br/>
      <SizeText size={size} locale={locale}/></>:<span className="error">{bn?'শূন্যের বেশি এবং সর্বোচ্চ ১০,০০০ একর লিখুন।':'Enter more than 0 and at most 10,000 acres.'}</span>}</div>
  </div>;
}

export function SizeDialog({result,locale,close}:{result:SavedPlot;locale:string;close:()=>void}){
  const [offer,setOffer]=useState(false);
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  return offer?<FeatureDialog key="plans" title={t('Explore farmer plans','কৃষকের প্ল্যান দেখুন')} onClose={close}>
    <p>{t('Compare three plans. Your trial starts only when you confirm.','তিনটি প্ল্যান তুলনা করুন। নিশ্চিত করলেই ট্রায়াল শুরু হবে।')}</p>
    <Link className="btn primary" href={'/'+locale+'/settings/subscription/plans'}>{t('Compare plans','প্ল্যান তুলনা করুন')}</Link>
    <button className="btn secondary" onClick={close}>{t('Maybe later','পরে দেখব')}</button>
  </FeatureDialog>:<FeatureDialog key="size" title={t('Farmer size','কৃষকের শ্রেণি')} onClose={()=>result.offer_plans?setOffer(true):close()}>
    <p>{t('Total cultivated area across all farms','সব খামারের মোট আবাদি জমি')}</p>
    <SizeText size={result.farmer_size} locale={locale}/>
    <button className="btn primary" onClick={()=>result.offer_plans?setOffer(true):close()}>
      {result.offer_plans?t('Continue','এগিয়ে যান'):t('Done','ঠিক আছে')}</button>
  </FeatureDialog>;
}
