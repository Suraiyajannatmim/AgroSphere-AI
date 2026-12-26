'use client';

import Link from 'next/link';
import {ContactFlow} from './contact-flow';
import {useEffect, useRef, useState, type FormEvent} from 'react';
import {useQuery} from '@tanstack/react-query';
import {ArrowRight, ArrowUpRight, CloudRain, Languages, LoaderCircle, Play, Satellite, ShieldCheck, ShoppingBasket, Sprout, X} from 'lucide-react';
import {ApiError, FRONTEND_PREVIEW, VERCEL_DEMO, request, setSessionToken} from '@/lib/api';
import {PROFILE_PHOTO_TYPES, readProfilePhoto, validProfilePhoto} from '@/lib/profile-photo';
import styles from './account-access.module.css';

type Locale = 'en' | 'bn';
type Role = 'farmer' | 'customer' | 'admin';
type Purpose = 'login' | 'signup';
type AccountOptions = {
  signup: boolean; password_login: boolean;
};
type SignupProfile = {
  name: string; age: number; role: 'farmer' | 'customer'; national_id: string; address: string;
  gender: string; photo_base64?: string; password: string; confirm_password: string;
};
type Warnings = Partial<Record<string, string>>;

function latinDigits(value: string) {
  return value.replace(/[০-৯]/g, digit => String(digit.charCodeAt(0) - 0x09e6));
}

function bangladeshPhone(value: string) {
  const digits = latinDigits(value).trim().replace(/[ -]/g, '');
  return /^01[0-9]{9}$/.test(digits) ? '+88' + digits
    : /^1[0-9]{9}$/.test(digits) ? '+880' + digits
    : /^8801[0-9]{9}$/.test(digits) ? '+' + digits : digits;
}

export function AccountAccess({locale, marketplace = false}: {locale: Locale; marketplace?: boolean}) {
  const t = (en: string, bn: string) => locale === 'bn' ? bn : en;
  const [purpose, setPurpose] = useState<Purpose>('login');
  const [passwordMatch, setPasswordMatch] = useState<'empty' | 'typing' | 'match' | 'mismatch'>('empty');
  const [fieldsWithWarnings, setFieldsWithWarnings] = useState<Warnings>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const signupDialog = useRef<HTMLDialogElement>(null);
  const signupButton = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const options = useQuery({
    queryKey: ['auth-options'],
    queryFn: () => request<AccountOptions>('/auth/options'),
    enabled: !FRONTEND_PREVIEW,
  });
  const showAccountForm = !FRONTEND_PREVIEW && (options.data?.password_login ?? !VERCEL_DEMO);
  const [recover,setRecover] = useState(false);
  const signup = purpose === 'signup';
  const signupReady = options.data?.signup === true;
  const title = FRONTEND_PREVIEW ? t('Website preview', 'ওয়েবসাইটের প্রিভিউ')
    : !showAccountForm ? t('Sign-in is unavailable', 'এখন সাইন ইন করা যাচ্ছে না')
    : signup ? t('Create your account', 'অ্যাকাউন্ট তৈরি করুন') : t('Sign in to AgroSphere', 'অ্যাগ্রোস্ফিয়ারে প্রবেশ করুন');
  const mobileFormat = t('Enter a Bangladesh mobile number, such as 01712345678 or +8801712345678.',
    'বাংলাদেশের একটি মোবাইল নম্বর লিখুন, যেমন ০১৭১২৩৪৫৬৭৮ বা +৮৮০১৭১২৩৪৫৬৭৮।');
  const nidFormat = t('Enter exactly 10, 13, or 17 digits.', 'ঠিক ১০, ১৩ অথবা ১৭টি অঙ্ক লিখুন।');

  useEffect(() => {
    const dialog = signupDialog.current;
    if (signup && dialog && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>('#account-title')?.focus();
    } else if (!signup && returnFocus.current) {
      signupButton.current?.focus();
      returnFocus.current = false;
    }
  }, [signup]);

  function fieldFeedback(name: string, hint?: string) {
    const describedBy = [hint, fieldsWithWarnings[name] && `account-warning-${name}`].filter(Boolean).join(' ');
    return {'aria-invalid': Boolean(fieldsWithWarnings[name]), 'aria-describedby': describedBy || undefined};
  }

  function warning(name: string) {
    return fieldsWithWarnings[name]
      && <small className="account-field-warning" id={`account-warning-${name}`}>{fieldsWithWarnings[name]}</small>;
  }

  function clearWarnings() {
    setFieldsWithWarnings({});
    setError('');
  }

  function changePurpose(mode: Purpose) {
    if (pending.current || purpose === mode) return;
    returnFocus.current = mode === 'login';
    setPurpose(mode);
    setPasswordMatch('empty');
    clearWarnings();
  }

  function checkConfirmation(form: HTMLFormElement, allowPrefix: boolean) {
    const password = (form.elements.namedItem('password') as HTMLInputElement).value;
    const confirm = (form.elements.namedItem('confirm_password') as HTMLInputElement).value;
    setPasswordMatch(!confirm ? 'empty' : password === confirm ? 'match'
      : allowPrefix && password.startsWith(confirm) ? 'typing' : 'mismatch');
  }

  function finish({token, user}: {token: string; user: {role: Role}}) {
    setSessionToken(token);
    const dest = user.role === 'admin' ? 'admin'
      : marketplace || user.role === 'customer' ? 'marketplace' : 'dashboard';
    window.location.assign(`/${locale}/${dest}`);
  }

  async function run(stage: Purpose, action: () => Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 429) {
          setError(t('Too many attempts. Please wait before trying again.', 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।'));
        } else if (err.status === 401 && stage === 'login') {
          setError(t('The contact or password is incorrect.', 'যোগাযোগের তথ্য বা পাসওয়ার্ড ভুল।'));
        } else if (err.status === 409 && stage === 'signup') {
          setError(t('An account already uses this email address or mobile number. Sign in to continue.',
            'এই ইমেইল ঠিকানা বা মোবাইল নম্বর দিয়ে একটি অ্যাকাউন্ট খোলা আছে। এগিয়ে যেতে প্রবেশ করুন।'));
        } else if (err.status === 503 && stage === 'signup') {
          setError(t('Signup is temporarily unavailable. Please try again later.',
            'নতুন অ্যাকাউন্ট খোলা সাময়িকভাবে বন্ধ। পরে আবার চেষ্টা করুন।'));
        } else if (err.status === 422 && stage === 'signup') {
          setError(t('Check your signup details. If you added a photo, choose a supported image.',
            'নিবন্ধনের তথ্য দেখুন। ছবি যোগ করলে সমর্থিত ধরনের ছবি বেছে নিন।'));
        } else if (err.status === 0) {
          setError(t('Check your internet connection and try again.', 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।'));
        } else {
          setError(err.message);
        }
      } else {
        setError(t('Could not complete this step. Try again.', 'এই ধাপটি শেষ করা যায়নি। আবার চেষ্টা করুন।'));
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending.current || (signup && !signupReady)) return;
    const form = e.currentTarget;
    const fields = new FormData(form);
    const value = (field: string) => String(fields.get(field) || '');
    const enteredContact = value('contact').trim();
    const email = enteredContact.includes('@');
    const contact = email ? enteredContact : bangladeshPhone(enteredContact);
    const password = value('password');
    const invalid: Warnings = {};
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
      invalid.contact = t('Enter an email address such as name@example.com.', 'name@example.com-এর মতো একটি ইমেইল ঠিকানা লিখুন।');
    } else if (!email && !/^\+8801[0-9]{9}$/.test(contact)) {
      invalid.contact = /^[+০-৯0-9]/.test(enteredContact) ? mobileFormat
        : t('Enter your email address or Bangladesh mobile number.', 'আপনার ইমেইল ঠিকানা বা বাংলাদেশের মোবাইল নম্বর লিখুন।');
    }
    if (!password || (signup && ([...password].length < 10 || [...password].length > 128))) {
      invalid.password = signup
        ? t('Use 10 to 128 characters for your password.', 'পাসওয়ার্ডে ১০ থেকে ১২৮টি অক্ষর ব্যবহার করুন।')
        : t('Enter your password.', 'পাসওয়ার্ড লিখুন।');
    }
    const name = value('name').trim();
    const ageDigits = latinDigits(value('age'));
    const age = Number(ageDigits);
    const nationalId = latinDigits(value('national_id'));
    const address = value('address').trim();
    const gender = value('gender');
    const upload = fields.get('photo');
    const photo = upload instanceof File && upload.name ? upload : undefined;
    const confirmPassword = value('confirm_password');
    if (signup) {
      if (!name) invalid.name = t('Enter your full name.', 'আপনার পুরো নাম লিখুন।');
      if (!/^[0-9]{1,3}$/.test(ageDigits) || age < 1 || age > 120) {
        invalid.age = t('Enter a whole number from 1 to 120.', '১ থেকে ১২০-এর মধ্যে একটি পূর্ণ সংখ্যা লিখুন।');
      }
      if (!/^(?:[0-9]{10}|[0-9]{13}|[0-9]{17})$/.test(nationalId)) invalid.national_id = nidFormat;
      if (!gender) invalid.gender = t('Choose an option.', 'একটি বিকল্প বেছে নিন।');
      if ([...address].length < 5) {
        invalid.address = t('Enter your address using at least 5 characters.', 'কমপক্ষে ৫টি অক্ষরে আপনার ঠিকানা লিখুন।');
      }
      if (photo && !validProfilePhoto(photo)) {
        invalid.photo = t('Choose a JPG, PNG, or WebP portrait up to 1 MB.', '১ এমবির মধ্যে একটি জেপিজি, পিএনজি বা ওয়েবপি ছবি বেছে নিন।');
      }
      if (!confirmPassword || password !== confirmPassword) {
        invalid.confirm_password = confirmPassword
          ? t('Passwords do not match.', 'পাসওয়ার্ড দুটি মিলছে না।')
          : t('Enter the same password again.', 'একই পাসওয়ার্ড আবার লিখুন।');
      }
    }
    setFieldsWithWarnings(invalid);
    if (Object.keys(invalid).length > 0) {
      setError(t('Check the highlighted fields.', 'চিহ্নিত ঘরগুলো ঠিক করুন।'));
      const first = Array.from(form.elements).find(field =>
        (field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)
        && Boolean(invalid[field.name]));
      if (first instanceof HTMLElement) first.focus();
      return;
    }
    await run(purpose, async () => {
      if (!signup) {
        finish(await request<Parameters<typeof finish>[0]>('/auth/password', {
          method: 'POST', body: JSON.stringify({contact, password}),
        }));
        return;
      }
      const profile: SignupProfile = {
        name, age, role: value('role') === 'farmer' ? 'farmer' : 'customer',
        national_id: nationalId, address, gender,
        ...(photo ? {photo_base64: await readProfilePhoto(photo)} : {}),
        password,
        confirm_password: confirmPassword,
      };
      finish(await request<Parameters<typeof finish>[0]>('/auth/signup', {
        method: 'POST', body: JSON.stringify({contact, profile}),
      }));
    });
  }

  const accountLinks = <nav className={styles.mastActions} aria-label={t('Account links', 'অ্যাকাউন্টের লিংক')}>
        <Link href={'/'+locale+'/plans'}>{t('Subscription plans', 'সাবস্ক্রিপশন প্ল্যান')}</Link>
        {!FRONTEND_PREVIEW && <Link href={`/${locale}/admin`}>
          <ShieldCheck size={17} aria-hidden="true"/>{t('Admin sign in', 'অ্যাডমিন সাইন ইন')}
        </Link>}
        <Link className={styles.language} hrefLang={locale === 'en' ? 'bn' : 'en'}
          href={`/${locale === 'en' ? 'bn' : 'en'}${marketplace ? '/marketplace/auth' : ''}`}>
          <Languages size={17} aria-hidden="true"/>{locale === 'en' ? 'বাংলা' : 'English'}
        </Link>
    </nav>;

  const formPane = <section className={`account-form ${styles.formPane}`} aria-labelledby={signup ? undefined : 'account-title'}>
        {showAccountForm && <div className={styles.modes} role="group" aria-label={t('Account options', 'অ্যাকাউন্টের বিকল্প')}>
          {(['login', 'signup'] as const).map(mode => <button key={mode} type="button"
            ref={!signup && mode === 'signup' ? signupButton : undefined}
            aria-haspopup={!signup && mode === 'signup' ? 'dialog' : undefined}
            aria-pressed={purpose === mode} disabled={busy} onClick={() => changePurpose(mode)}>
            {mode === 'login' ? t('Sign in', 'প্রবেশ করুন') : t('Sign up', 'অ্যাকাউন্ট খুলুন')}
          </button>)}
        </div>}
        <h2 id="account-title" tabIndex={signup ? -1 : undefined} className={signup ? undefined : 'ui-reveal'}>{title}</h2>
        {showAccountForm && !signup && <p className={styles.description}>{t(
          'Use your mobile number or email to open your workspace.',
          'আপনার কাজের জায়গা খুলতে মোবাইল নম্বর বা ইমেইল ব্যবহার করুন।',
        )}</p>}
        {showAccountForm && signup && signupReady && <p className={styles.description}>{t(
          'Use a mobile number or email to create your account.',
          'মোবাইল নম্বর বা ইমেইল দিয়ে আপনার অ্যাকাউন্ট তৈরি করুন।',
        )}</p>}
        {FRONTEND_PREVIEW && <p>{t('Sign-in, account creation, and farm tools will be available when the AgroSphere API is connected.',
          'অ্যাগ্রোস্ফিয়ার এপিআই সংযুক্ত হলে সাইন ইন, অ্যাকাউন্ট তৈরি ও খামারের টুল ব্যবহার করা যাবে।')}</p>}
        {showAccountForm && signup && !signupReady && <p className="notice" role="status">
          {options.isPending ? t('Checking whether signup is available…', 'নতুন অ্যাকাউন্ট খোলা যাবে কি না দেখা হচ্ছে…')
            : t('Signup is unavailable. You can still sign in to an existing account.',
              'এখন নতুন অ্যাকাউন্ট খোলা যাচ্ছে না। আগে থেকে অ্যাকাউন্ট থাকলে প্রবেশ করতে পারেন।')}
        </p>}
        {showAccountForm && (!signup || signupReady) &&
          <form key={purpose} onSubmit={submit} className={`account-fields ${styles.fields}`} data-mode={purpose} aria-busy={busy} noValidate
            onChange={e => {
              const target = e.target;
              if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement)) return;
              const editsPassword = signup && ['password', 'confirm_password'].includes(target.name);
              if (fieldsWithWarnings[target.name] || (editsPassword && fieldsWithWarnings.confirm_password)) {
                setFieldsWithWarnings(previous => ({
                  ...previous, [target.name]: undefined,
                  ...(editsPassword ? {confirm_password: undefined} : {}),
                }));
              }
              if (editsPassword) {
                checkConfirmation(e.currentTarget, target.name === 'confirm_password');
              }
            }}>
            {signup && <>
              <fieldset className={styles.rolePicker} disabled={busy}>
                <legend>{t('Account type', 'অ্যাকাউন্টের ধরন')}</legend>
                <div>
                  <label>
                    <input name="role" type="radio" value="farmer" defaultChecked={!marketplace}/>
                    <span><Sprout size={19} aria-hidden/>{t('Farmer', 'কৃষক')}</span>
                  </label>
                  <label>
                    <input name="role" type="radio" value="customer" defaultChecked={marketplace}/>
                    <span><ShoppingBasket size={19} aria-hidden/>{t('Customer', 'ক্রেতা')}</span>
                  </label>
                </div>
              </fieldset>
              <label>{t('Full name', 'পুরো নাম')}
                <input name="name" autoComplete="name" maxLength={120} required disabled={busy} {...fieldFeedback('name')}/>{warning('name')}
              </label>
              <label>{t('Age in years', 'বয়স (বছর)')}
                <input name="age" inputMode="numeric" maxLength={3} required disabled={busy} {...fieldFeedback('age')}/>{warning('age')}
              </label>
              <fieldset className={styles.identity} disabled={busy}>
                <legend>{t('Private signup details', 'নিবন্ধনের ব্যক্তিগত তথ্য')}</legend>
                <label>{t('Bangladesh national ID number', 'বাংলাদেশের জাতীয় পরিচয়পত্র নম্বর')}
                  <input name="national_id" inputMode="numeric" autoComplete="off"
                    pattern="(?:[0-9০-৯]{10}|[0-9০-৯]{13}|[0-9০-৯]{17})" required
                    maxLength={17} {...fieldFeedback('national_id', fieldsWithWarnings.national_id ? undefined : 'nid-format')}/>
                  {warning('national_id') || <small id="nid-format">{nidFormat}</small>}
                </label>
                <label>{t('Gender', 'লিঙ্গ')}<select name="gender" defaultValue="" required {...fieldFeedback('gender')}>
                  <option value="" disabled>{t('Choose an option', 'বেছে নিন')}</option>
                  <option value="male">{t('Male', 'পুরুষ')}</option>
                  <option value="female">{t('Female', 'মহিলা')}</option>
                  <option value="skip">{t('Prefer not to say', 'বলতে চাই না')}</option>
                </select>{warning('gender')}</label>
                <label className={styles.wideField}>{t('Address', 'ঠিকানা')}<textarea name="address" rows={2} autoComplete="street-address"
                  minLength={5} maxLength={500} required {...fieldFeedback('address')}/>{warning('address')}</label>
                <div className={styles.wideField}>
                  <label>{t('Profile photo (optional)', 'প্রোফাইল ছবি (ঐচ্ছিক)')}<input name="photo" type="file"
                    accept={PROFILE_PHOTO_TYPES} disabled={busy} {...fieldFeedback('photo', 'account-photo-hint')}/></label>
                  {warning('photo')}
                  <small id="account-photo-hint">{t('JPG, PNG, or WebP up to 1 MB. You can add or change it later in your profile.',
                    'জেপিজি, পিএনজি বা ওয়েবপি, সর্বোচ্চ ১ এমবি। পরে প্রোফাইলে ছবি যোগ বা বদলাতে পারবেন।')}</small>
                </div>
                <label>{t('Set password', 'পাসওয়ার্ড দিন')}<input name="password" type="password" autoComplete="new-password"
                  minLength={10} maxLength={128} required {...fieldFeedback('password')}/>{warning('password')}</label>
                <div>
                  <label htmlFor="confirm-account-password">{t('Confirm password', 'পাসওয়ার্ড আবার লিখুন')}</label>
                  <input id="confirm-account-password" name="confirm_password" type="password" autoComplete="new-password"
                    minLength={10} maxLength={128} required
                    {...fieldFeedback('confirm_password', 'password-match-status')}
                    aria-invalid={passwordMatch === 'mismatch' || Boolean(fieldsWithWarnings.confirm_password)}
                    onBlur={event => {if (event.currentTarget.form) checkConfirmation(event.currentTarget.form, false);}}/>
                  <small id="password-match-status" role="status"
                    className={passwordMatch === 'mismatch' ? 'account-field-warning' : styles.passwordMatch}>
                    {!fieldsWithWarnings.confirm_password && (passwordMatch === 'mismatch'
                      ? t('Passwords do not match.', 'পাসওয়ার্ড দুটি মিলছে না।')
                      : passwordMatch === 'match' ? t('Passwords match.', 'পাসওয়ার্ড দুটি মিলেছে।') : '')}
                  </small>
                  {warning('confirm_password')}
                </div>
              </fieldset>
            </>}
            <label className={styles.wideField}>{t('Email or phone number', 'ইমেইল বা মোবাইল নম্বর')}
              <input name="contact" type="text" autoComplete="username" autoCapitalize="none" spellCheck={false}
                maxLength={254} required disabled={busy}
                placeholder={t('name@example.com or 01712345678', 'name@example.com বা ০১৭১২৩৪৫৬৭৮')}
                {...fieldFeedback('contact')}/>
              {warning('contact')}
            </label>
            {purpose === 'login' && <label>{t('Password', 'পাসওয়ার্ড')}
              <input name="password" type="password" autoComplete="current-password" maxLength={1024}
                required disabled={busy} {...fieldFeedback('password')}/>{warning('password')}
            </label>}
            {!signup && <button type="button" className="text-link" disabled={busy} onClick={()=>setRecover(true)}>
              {t('Forgot password?', 'পাসওয়ার্ড ভুলে গেছেন?')}
            </button>}
            <button className={`btn primary ${styles.submit}`} disabled={busy}>
              {signup ? t('Create account', 'অ্যাকাউন্ট তৈরি করুন') : t('Sign in', 'প্রবেশ করুন')}
              {busy ? <LoaderCircle size={16} className="account-spinner" aria-hidden="true"/> : <ArrowRight size={16} aria-hidden="true"/>}
            </button>
          </form>}
        {error && <p className="error" role="alert">{error}</p>}
        {signup && <div className={styles.signupLinks}>{accountLinks}</div>}
      </section>;

  return <main className={styles.screen} lang={locale}>
    <header className={styles.masthead}>
      <Link className={styles.wordmark} href={`/${locale}`}>
        <span><Sprout size={21} aria-hidden="true"/></span>AgroSphere
      </Link>
      {!signup && accountLinks}
    </header>
    {recover && <ContactFlow locale={locale} close={()=>setRecover(false)}/>}
    {signup ? <dialog ref={signupDialog} className={styles.signupDialog} aria-labelledby="account-title"
      onCancel={event => { event.preventDefault(); changePurpose('login'); }}>
      <button type="button" className={styles.signupClose} disabled={busy} onClick={() => changePurpose('login')}
        aria-label={t('Close signup', 'নিবন্ধন বন্ধ করুন')}>
        <X size={21} aria-hidden="true"/>
      </button>
      {formPane}
    </dialog> : <div className={styles.layout}>
      <section className={styles.welcome} aria-labelledby="account-welcome-title">
        <div className={styles.welcomeCopy}>
          <h1 id="account-welcome-title">
            <span className="account-headline-line"><span>{t('Know your field.', 'নিজের জমি জানুন।')}</span></span>{' '}
            <span className="account-headline-line"><span>{t('Grow smarter.', 'বুদ্ধিমত্তায় চাষ করুন।')}</span></span>
          </h1>
          <p>{t('From satellite observations to crop health and market decisions — one connected farm workspace.',
            'স্যাটেলাইট পর্যবেক্ষণ থেকে ফসলের স্বাস্থ্য ও বাজারের সিদ্ধান্ত — খামারের সব কাজ এক জায়গায়।')}</p>
          <Link className={styles.demoLaunch} href={`/${locale}/demo`}>
            <Play size={18} aria-hidden="true" fill="currentColor"/>{t('Launch interactive demo', 'ইন্টারঅ্যাকটিভ ডেমো চালু করুন')}<ArrowUpRight size={19} aria-hidden="true"/>
          </Link>
          <small className={styles.demoNote}>{t('No sign-in needed · sample farm', 'সাইন ইন লাগবে না · নমুনা খামার')}</small>
        </div>
        <div className={styles.landscape}>
          <div className={`account-farm-art ${styles.fieldscape}`} aria-hidden="true"/>
          <div className={styles.landscapeCaption}>{t('Farm landscape illustration', 'খামারের চিত্র')}</div>
          <div className={styles.lensRail} aria-label={t('Explore sample workflows', 'নমুনা কাজ দেখুন')}>
            {[
              {id:'satellite', icon:Satellite, label:t('Field watch', 'জমি পর্যবেক্ষণ')},
              {id:'crop', icon:Sprout, label:t('Crop care', 'ফসলের যত্ন')},
              {id:'water', icon:CloudRain, label:t('Irrigation', 'সেচ')},
              {id:'market', icon:ShoppingBasket, label:t('Market', 'বাজার')},
            ].map(({id,icon:Icon,label})=><Link key={id} href={`/${locale}/demo#${id}`}>
              <Icon size={21} aria-hidden="true"/><span>{label}</span><ArrowUpRight size={14} aria-hidden="true"/>
            </Link>)}
          </div>
        </div>
      </section>
      {formPane}
    </div>}
  </main>;
}
