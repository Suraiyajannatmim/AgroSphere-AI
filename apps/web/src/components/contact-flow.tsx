'use client';

import {useEffect,useRef,useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {ApiError,request} from '@/lib/api';
import {digits} from '@/lib/farm-size';
import {FeatureDialog} from './feature-dialog';

type Mode='off'|'local'|'live';
type Challenge={challenge:string;expires_in:number;cooldown:number;mode:Mode};
export function ContactFlow({locale,rain=false,close}:{locale:string;rain?:boolean;close:()=>void}){
 const t=(en:string,bn:string)=>locale==='bn'?bn:en;
 const [contact,setContact]=useState('');
 const [code,setCode]=useState('');
 const [challenge,setChallenge]=useState<Challenge>();
 const [ticket,setTicket]=useState('');
 const [done,setDone]=useState(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [remaining,setRemaining]=useState(0);
 const form=useRef<HTMLFormElement>(null);
 const options=useQuery({queryKey:['recovery-options'],enabled:!rain,retry:false,
   queryFn:()=>request<{email:Mode;sms:Mode}>('/auth/recovery/options')});
 const channel=contact.includes('@')?'email':'sms';
 const disabled=!rain&&options.data&&(contact?options.data[channel]==='off':
   options.data.sms==='off'&&options.data.email==='off');
 const cooldown=challenge?Math.max(0,remaining-challenge.expires_in+challenge.cooldown):0;
 const expired=challenge&&remaining<=0;
 const base=rain?'/rain/verify':'/auth/recovery';
 useEffect(()=>{
   if(!challenge||done)return;
   const end=Date.now()+challenge.expires_in*1000;
   const timer=window.setInterval(()=>setRemaining(Math.max(0,Math.ceil((end-Date.now())/1000))),1000);
   return ()=>clearInterval(timer);
 },[challenge,done]);
 useEffect(()=>{form.current?.querySelector<HTMLElement>('input,button')?.focus()},[challenge,ticket,done]);
 async function send(){
   const normalized=digits(contact.trim()).replace(/^01(\d{9})$/,'+8801$1');
   const result=await request<Challenge>(base+'/start'+(rain?'?locale='+locale:''),{
     method:'POST',body:rain?undefined:JSON.stringify({contact:normalized,locale})});
   setCode('');setTicket('');setRemaining(result.expires_in);setChallenge(result);
 }
 const unavailable=t('Delivery is unavailable for this contact method.','এই মাধ্যমে কোড পাঠানো যাচ্ছে না।');
 async function run(fn:()=>Promise<void>){
   if(busy)return;
   setBusy(true);setError('');
   try{await fn()}catch(e){
     const status=e instanceof ApiError?e.status:0;
     setError(status===429?t('Too many attempts. Wait before trying again.','অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।'):
       status===503||status===403?unavailable:status===400?t('Invalid, used or expired code. Request a new code if needed.','কোড ভুল, ব্যবহৃত বা মেয়াদোত্তীর্ণ। প্রয়োজনে নতুন কোড নিন।'):
       status===422?t('Check the email, Bangladesh phone number or code.','ইমেইল, বাংলাদেশের মোবাইল নম্বর বা কোড যাচাই করুন।'):
       t('Could not connect. Try again.','সংযোগ পাওয়া যায়নি। আবার চেষ্টা করুন।'));
   }finally{setBusy(false)}
 }
 async function submit(data:FormData){
   if(!challenge)return send();
   if(!ticket){
     const proof=await request<{ticket:string}>(rain?base:base+'/verify',{
       method:'POST',body:JSON.stringify({challenge:challenge.challenge,code:digits(code)})});
     if(rain)setDone(true);else setTicket(proof.ticket);
   }else{
     const password=String(data.get('password'));
     const confirm_password=String(data.get('repeat'));
     if(password!==confirm_password){setError(t('Passwords must match.','পাসওয়ার্ড দুটি মিলতে হবে।'));return}
     await request(base+'/finish',{method:'POST',body:JSON.stringify({challenge:challenge.challenge,ticket,password,confirm_password})});
     setDone(true);
   }
 }
 return <FeatureDialog title={rain?t('Verify alert contact','সতর্কতার যোগাযোগ যাচাই'):t('Reset password','পাসওয়ার্ড পরিবর্তন')} onClose={close}>
   <form ref={form} onSubmit={e=>{e.preventDefault();const data=new FormData(e.currentTarget);void run(()=>submit(data))}}>
    {done?<p role="status">{rain?t('Verified. You can now enable delivery.','যাচাই হয়েছে। এবার বার্তা চালু করতে পারবেন।'):
      t('Password changed. Sign in with your new password.','পাসওয়ার্ড বদলেছে। নতুন পাসওয়ার্ড দিয়ে প্রবেশ করুন।')}</p>:<>
      {!challenge&&!rain&&<label>{t('Email or Bangladesh mobile number','ইমেইল বা বাংলাদেশের মোবাইল নম্বর')}
        <input required autoComplete="username" value={contact} onChange={e=>{setError('');setContact(e.target.value)}} maxLength={254}/></label>}
      {disabled&&<p role="status">{t('Password recovery is unavailable for this method.','এই মাধ্যমে পাসওয়ার্ড পুনরুদ্ধার করা যাচ্ছে না।')}</p>}
      {options.isError&&<button type="button" className="text-link" onClick={()=>void options.refetch()}>{t('Check availability again','আবার যাচাই করুন')}</button>}
      {challenge&&<>
        {!ticket&&<>
          <p>{rain?t('Check the contact you used to sign in.','প্রবেশের সময় ব্যবহৃত যোগাযোগ মাধ্যম দেখুন।'):
            t('If the account is eligible, check your email or SMS for a code.','অ্যাকাউন্টটি উপযুক্ত হলে ইমেইল বা এসএমএসে কোড দেখুন।')}</p>
          {challenge.mode==='local'&&<p>{t('Local test only. Check the private test outbox.','শুধু স্থানীয় পরীক্ষা। ব্যক্তিগত টেস্ট আউটবক্স দেখুন।')}</p>}
          <label>{t('Six-digit code','ছয় অঙ্কের কোড')}<input required autoComplete="one-time-code" inputMode="numeric"
            minLength={6} maxLength={6} value={code} onChange={e=>setCode(e.target.value)}/></label>
        </>}
        {ticket&&<>
          <label>{t('New password (10–128 characters)','নতুন পাসওয়ার্ড (১০–১২৮ অক্ষর)')}<input required type="password" name="password" autoComplete="new-password" minLength={10} maxLength={128}/></label>
          <label>{t('Confirm password','পাসওয়ার্ড নিশ্চিত করুন')}<input required type="password" name="repeat" autoComplete="new-password"/></label>
        </>}
        {expired?<p role="alert">{t('Code expired. Request another.','কোডের মেয়াদ শেষ। নতুন কোড নিন।')}</p>:
          <small>{t('Time left','বাকি সময়')} · {Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</small>}
      </>}
      {error&&<p className="error" role="alert">{error}</p>}
      <button type="submit" className="btn primary" disabled={busy||!!disabled||!!expired||(!rain&&!options.data)}>
        {ticket?t('Save new password','নতুন পাসওয়ার্ড সংরক্ষণ'):challenge?t('Verify code','কোড যাচাই'):t('Send code','কোড পাঠান')}</button>
      {challenge&&<button className="text-link" type="button" disabled={busy||cooldown>0} onClick={()=>void run(send)}>
        {t('Resend code','আবার কোড পাঠান')} {cooldown>0?'('+cooldown+')':''}</button>}
    </>}
    <button type="button" className="btn secondary" onClick={close}>{rain?t('Close','বন্ধ করুন'):t('Back to sign in','প্রবেশ পাতায় ফিরুন')}</button>
   </form>
 </FeatureDialog>;
}
