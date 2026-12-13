'use client';

import Link from 'next/link';
import {useRef, useState, type FormEvent} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {UserRound} from 'lucide-react';
import {ApiError, request} from '@/lib/api';
import {PROFILE_PHOTO_TYPES, readProfilePhoto, validProfilePhoto} from '@/lib/profile-photo';
import {useSession} from '@/lib/session';
import type {User} from '@/lib/types';
import styles from './workspace-profile.module.css';

type Profile = Pick<User, 'id' | 'name' | 'age' | 'gender' | 'has_signup_photo'> & {
  address: string;
  has_national_id: boolean;
};

export function ProfileEditor({locale, userId}: {locale: 'en' | 'bn'; userId: string}) {
  const t = (en: string, bn: string) => locale === 'bn' ? bn : en;
  const client = useQueryClient();
  const {signupPhotoUrl, applyProfile, user} = useSession();
  const queryKey = ['account-profile', userId];
  const profile = useQuery({
    queryKey,
    queryFn: ({signal}) => request<Profile>('/me/profile', {signal, cache: 'no-store'}),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [newPhoto, setNewPhoto] = useState(false);
  const pending = useRef(false);
  const current = profile.data;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!current || pending.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const field = (name: string) => String(fields.get(name) ?? '').trim();
    const upload = fields.get('photo');
    const photo = upload instanceof File && upload.name ? upload : undefined;
    const name = field('name');
    const address = field('address');
    const nationalId = field('national_id').replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 0x09e6));
    setSaved(false);
    setError('');
    if (!name) {
      setError(t('Enter your full name.', 'আপনার পুরো নাম লিখুন।'));
      return;
    }
    if (photo && !validProfilePhoto(photo)) {
      setError(t('Choose a JPG, PNG, or WebP image up to 1 MB.', '১ এমবির মধ্যে একটি জেপিজি, পিএনজি বা ওয়েবপি ছবি বেছে নিন।'));
      return;
    }
    if (nationalId && !/^(?:[0-9]{10}|[0-9]{13}|[0-9]{17})$/.test(nationalId)) {
      setError(t('Enter exactly 10, 13, or 17 digits for the national ID.', 'জাতীয় পরিচয়পত্রের জন্য ঠিক ১০, ১৩ অথবা ১৭টি অঙ্ক লিখুন।'));
      return;
    }
    const gender = field('gender') || 'skip';
    const removePhoto = fields.get('remove_photo') === 'on';
    pending.current = true;
    setBusy(true);
    try {
      const data = await request<Profile>('/me/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          age: field('age') ? Number(field('age')) : null,
          ...(gender !== (current.gender ?? 'skip') ? {gender} : {}),
          ...(address !== current.address ? {address} : {}),
          ...(nationalId ? {national_id: nationalId} : {}),
          ...(photo ? {photo_base64: await readProfilePhoto(photo)} : removePhoto ? {photo_base64: null} : {}),
        }),
      });
      client.setQueryData(queryKey, data);
      applyProfile(data, Boolean(photo) || removePhoto);
      for (const key of ['photo', 'national_id']) (form.elements.namedItem(key) as HTMLInputElement).value = '';
      setNewPhoto(false);
      setSaved(true);
    } catch (failure) {
      setError(failure instanceof ApiError && failure.status === 422
        ? t('Check your profile details and photo, then try again.', 'প্রোফাইলের তথ্য ও ছবি দেখে আবার চেষ্টা করুন।')
        : failure instanceof ApiError && failure.status === 503
          ? t('Private profile storage is unavailable right now.', 'প্রোফাইলের ব্যক্তিগত তথ্য সংরক্ষণের সেবা এখন পাওয়া যাচ্ছে না।')
          : t('Could not save your profile. Try again.', 'প্রোফাইল সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <><section className={'panel ' + styles.editor} aria-labelledby="profile-title">
    <h2 id="profile-title">{t('Edit profile', 'প্রোফাইল বদলান')}</h2>
    <p>{t('Manage your personal details and the photo shown in your workspace.', 'ব্যক্তিগত তথ্য ও কর্মক্ষেত্রে দেখানো ছবি পরিবর্তন করুন।')}</p>
    {profile.isPending && <p role="status">{t('Loading your profile…', 'প্রোফাইল লোড হচ্ছে…')}</p>}
    {profile.isError && <div>
      <p role="alert">{t('Could not load your profile.', 'প্রোফাইল লোড করা যায়নি।')}</p>
      <button type="button" className="btn secondary" onClick={() => void profile.refetch()}>{t('Retry', 'আবার চেষ্টা করুন')}</button>
    </div>}
    {current && <form onSubmit={save} onChange={() => {setError('');setSaved(false)}}>
      <fieldset className={styles.editorFields} disabled={busy}>
        <div className={styles.editorPhoto}>
          <span className={styles.avatar}>
            {/* eslint-disable-next-line @next/next/no-img-element -- Authorized photo is an in-memory blob. */}
            {signupPhotoUrl ? <img src={signupPhotoUrl} alt={t('Your profile photo', 'আপনার প্রোফাইলের ছবি')}/>
              : <UserRound size={23} aria-hidden/>}
          </span>
          <div>
            <label>{t('Profile photo (optional)', 'প্রোফাইল ছবি (ঐচ্ছিক)')}
              <input type="file" name="photo" accept={PROFILE_PHOTO_TYPES} aria-describedby="profile-photo-note"
                onChange={event => setNewPhoto(Boolean(event.currentTarget.files?.length))}/>
            </label>
            <small id="profile-photo-note">{t('JPG, PNG, or WebP up to 1 MB.', 'জেপিজি, পিএনজি বা ওয়েবপি, সর্বোচ্চ ১ এমবি।')}</small>
            {current.has_signup_photo && !newPhoto && <label className="checkbox-label"><input name="remove_photo" type="checkbox"/>
              {t('Remove current photo', 'বর্তমান ছবি সরান')}
            </label>}
          </div>
        </div>
        <label className={styles.wide}>{t('Full name', 'পুরো নাম')}
          <input name="name" autoComplete="name" required maxLength={120} defaultValue={current.name}/>
        </label>
        <label>{t('Age', 'বয়স')}<input name="age" type="number" min={1} max={120} step={1} defaultValue={current.age ?? ''}/></label>
        <label>{t('Gender', 'লিঙ্গ')}<select name="gender" defaultValue={current.gender ?? 'skip'}>
          <option value="skip">{t('Prefer not to say', 'বলতে চাই না')}</option>
          <option value="female">{t('Female', 'নারী')}</option>
          <option value="male">{t('Male', 'পুরুষ')}</option>
        </select></label>
        <div className={styles.wide}>
          <label htmlFor="profile-address">{t('Address', 'ঠিকানা')}</label>
          <textarea id="profile-address" name="address" rows={2} maxLength={500} minLength={5}
            autoComplete="street-address" defaultValue={current.address}/>
        </div>
        <label className={styles.wide}>{current.has_national_id ? t('Replace national ID', 'জাতীয় পরিচয়পত্র নম্বর বদলান') : t('National ID (optional)', 'জাতীয় পরিচয়পত্র নম্বর (ঐচ্ছিক)')}
          <input name="national_id" type="password" autoComplete="off" inputMode="numeric" maxLength={17}
            aria-describedby="profile-id-note"/>
        </label>
        <small id="profile-id-note" className={styles.wide}>{current.has_national_id
          ? t('Leave blank to keep your saved ID.', 'সংরক্ষিত নম্বর রাখতে ঘরটি খালি রাখুন।')
          : t('Enter 10, 13, or 17 digits if you want to save an ID.', 'নম্বর সংরক্ষণ করতে ১০, ১৩ অথবা ১৭টি অঙ্ক দিন।')}</small>
      </fieldset>
      {(user?.email || user?.phone) && <p className={styles.contact}>{t('Sign-in contact', 'অ্যাকাউন্টের যোগাযোগ')}{' · '}{user.email ?? user.phone}</p>}
      <div className="row wrap">
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? t('Saving…', 'সংরক্ষণ হচ্ছে…') : t('Save profile', 'প্রোফাইল সংরক্ষণ করুন')}
        </button>
        <Link className="btn secondary" href={'/' + locale + '/settings'}>{t('Preferences', 'পছন্দসমূহ')}</Link>
      </div>
      {saved && <p className="notice" role="status">{t('Profile saved.', 'প্রোফাইল সংরক্ষিত হয়েছে।')}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </form>}
  </section><AccountSessions locale={locale} userId={userId}/></>;
}


function AccountSessions({locale,userId}:{locale:'en'|'bn';userId:string}) {
  const t=(en:string,bn:string)=>locale==='bn'?bn:en;
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const query=useQuery({queryKey:['account-sessions',userId],queryFn:({signal})=>request<{active_sessions:number}>('/auth/sessions',{signal,cache:'no-store'}),retry:false});
  async function revoke(){
    if(busy || !window.confirm(t('Sign out every other session? This device stays signed in.','অন্য সব সেশন থেকে বের হবেন? এই ডিভাইস চালু থাকবে।')))return;
    setBusy(true);setNotice('');
    try{
      await request('/auth/sessions/others',{method:'DELETE'});
      await query.refetch();
      setNotice(t('Other sessions signed out.','অন্য সেশনগুলো বন্ধ হয়েছে।'));
    }catch{
      setNotice(t('Could not sign out other sessions. Try again.','অন্য সেশন বন্ধ করা যায়নি। আবার চেষ্টা করুন।'));
    }finally{setBusy(false);}
  }
  return <section className="panel">
    <h2>{t('Account security','অ্যাকাউন্ট নিরাপত্তা')}</h2>
    <p>{t('Manage active sign-in sessions. Several sessions may belong to one device.','সক্রিয় লগইন সেশন দেখুন। একই ডিভাইসে একাধিক সেশন থাকতে পারে।')}</p>
    {query.isPending?<p role="status">{t('Checking sessions…','সেশন দেখা হচ্ছে…')}</p>:query.isError?<><p role="alert">{t('Session information unavailable.','সেশনের তথ্য পাওয়া যায়নি।')}</p><button type="button" className="btn secondary" onClick={()=>void query.refetch()}>{t('Retry','আবার চেষ্টা করুন')}</button></>:<p><strong>{new Intl.NumberFormat(locale==='bn'?'bn-BD':'en-BD').format(query.data.active_sessions)}</strong> {t('active sessions','সক্রিয় সেশন')}</p>}
    <button type="button" className="btn secondary" disabled={busy||!query.data||query.data.active_sessions<2} onClick={()=>void revoke()}>{t('Sign out other sessions','অন্য সেশন বন্ধ করুন')}</button>
    {notice&&<p role="status">{notice}</p>}
  </section>;
}
