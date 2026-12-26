'use client';

import {useRef, useState} from 'react';
import Link from 'next/link';
import {
  ArrowDownUp, ArrowRight, BadgeCheck, Bell, Camera, ChevronDown, Cpu, Ellipsis,
  History, House, ListChecks, LogOut, MapPin, Moon, NotebookPen, Phone, Settings,
  ShoppingBasket, Sprout, Sun, UserRound, X,
} from 'lucide-react';
import {useSession} from '@/lib/session';
import profileStyles from './workspace-profile.module.css';

type Locale = 'en' | 'bn';
const farmLinks = [
  {path:'dashboard', label:['Home','প্রথম পাতা'], Icon:House},
  {path:'agrodoctor', label:['Check crop','ফসল পরীক্ষা'], Icon:Camera},
  {path:'market', label:['Prices','দাম'], Icon:ArrowDownUp},
  {path:'farm-tools', label:['Farm records','খামারের খাতা'], Icon:NotebookPen},
] as const;
const shopLinks = [
  {path:'marketplace/browse', label:['Buy produce','পণ্য কিনুন'], Icon:ShoppingBasket},
  {path:'marketplace/orders', label:['Orders','অর্ডার'], Icon:ListChecks},
  {path:'marketplace/auctions', label:['Auctions','নিলাম'], Icon:ArrowDownUp},
  {path:'marketplace/account', label:['Account','অ্যাকাউন্ট'], Icon:Settings},
] as const;
const groups = [
  {heading:['Selling','বিক্রি'], links:[
    {path:'marketplace/seller', label:['Sell your produce','পণ্য বিক্রি করুন'], Icon:ShoppingBasket},
    {path:'marketplace/browse', label:['Browse market','বাজার দেখুন'], Icon:ShoppingBasket},
    {path:'agrorescue', label:['Plan a sale','বিক্রির পরিকল্পনা'], Icon:ArrowDownUp},
  ]},
  {heading:['Your farm','আপনার খামার'], links:[
    {path:'farms', label:['Farms and plots','খামার ও জমি'], Icon:MapPin},
    {path:'action-center', label:['Actions','করণীয়'], Icon:ListChecks},
    {path:'history', label:['History and alerts','ইতিহাস ও সতর্কতা'], Icon:History},
  ]},
  {heading:['Settings and help','সেটিংস ও সহায়তা'], links:[
    {path:'settings', label:['Settings','সেটিংস'], Icon:Settings},
    {path:'phone-access', label:['Button phone access','বাটন ফোন সেবা'], Icon:Phone},
    {path:'devices', label:['Future devices','ভবিষ্যৎ ডিভাইস'], Icon:Cpu},
  ]},
] as const;
const plansLink = {path:'plans', label:['Subscription plans','সাবস্ক্রিপশন প্ল্যান'], Icon:BadgeCheck} as const;
type Entry = typeof plansLink | typeof farmLinks[number] | typeof shopLinks[number] | typeof groups[number]['links'][number];
type Props = {locale:Locale; route:string; farmer:boolean; demo:boolean; dark:boolean; unread:number;
  onTheme:()=>void; onSignOut:()=>void;};

function label(entry:readonly [string,string], locale:Locale) {
  return entry[locale === 'bn' ? 1 : 0];
}

function NavLink({entry, locale, route, onNavigate}:{
  entry:Entry; locale:Locale; route:string; onNavigate?:()=>void;
}) {
  const path = entry.path;
  const current = route === path || route.startsWith(path + '/') ||
    (path === 'marketplace/browse' && ['marketplace', 'marketplace/products', 'marketplace/farmers'].some(
      value => route === value || (value !== 'marketplace' && route.startsWith(value + '/')),
    ));
  return <Link href={`/${locale}/${path}`} aria-current={current?'page':undefined} onClick={onNavigate}>
    <entry.Icon size={21} strokeWidth={1.8} aria-hidden/>
    <span>{label(entry.label,locale)}</span>
  </Link>;
}

function Brand({locale, farmer}:{locale:Locale; farmer:boolean}) {
  return <Link href={`/${locale}/${farmer?'dashboard':'marketplace/browse'}`} className="farm-brand">
    <span><Sprout size={23} strokeWidth={1.8} aria-hidden/></span><strong>AgroSphere</strong>
  </Link>;
}

function ProfileAvatar({url,alt=''}:{url?:string;alt?:string}) {
  return <span className={profileStyles.avatar}>
    {/* eslint-disable-next-line @next/next/no-img-element -- This private image is available as an in-memory blob URL. */}
    {url?<img src={url} alt={alt} width={34} height={34} decoding="async"/>:<UserRound size={18} aria-hidden/>}
  </span>;
}

function WorkspaceProfile({locale,onNavigate}:{locale:Locale;onNavigate?:()=>void}) {
  const {user, signupPhotoUrl} = useSession();
  if (!user) return null;
  return <Link className={profileStyles.profile} href={`/${locale}/settings/profile`} onClick={onNavigate}>
    <ProfileAvatar url={signupPhotoUrl} alt={label(['Your profile photo','আপনার প্রোফাইলের ছবি'],locale)}/>
    <span className={profileStyles.identity}>
      <strong>{user.name}</strong>
      <small>{label(['My account','আমার অ্যাকাউন্ট'],locale)}</small>
    </span>
  </Link>;
}

export function WorkspaceRail({locale,route,farmer}:Pick<Props,'locale'|'route'|'farmer'>) {
  const links = farmer ? farmLinks : shopLinks;
  return <aside className="farm-rail">
    <Brand locale={locale} farmer={farmer}/>
    <nav className="farm-rail-main" aria-label={label(['Main navigation','প্রধান নেভিগেশন'],locale)}>
      {links.map(entry=><NavLink key={entry.path} entry={entry} locale={locale} route={route}/>)}
      <NavLink entry={plansLink} locale={locale} route={route}/>
    </nav>
    {farmer&&<details className="farm-rail-more" open={groups.some(group=>group.links.some(entry=>entry.path===route||route.startsWith(entry.path+'/'))) || undefined}>
      <summary><Ellipsis size={21} aria-hidden/>{label(['More tools','আরও কাজ'],locale)}<ChevronDown size={17} aria-hidden/></summary>
      {groups.map(group=><nav key={group.heading[0]} aria-label={label(group.heading,locale)}>
        <p>{label(group.heading,locale)}</p>
        {group.links.map(entry=><NavLink key={entry.path} entry={entry} locale={locale} route={route}/>)}
      </nav>)}
    </details>}
    <a href="tel:16123" className="farm-rail-help"><Phone size={17} aria-hidden/>
      <span>{label(['Agriculture helpline','কৃষি কল সেন্টার'],locale)}<b>16123</b></span>
    </a>
    <WorkspaceProfile locale={locale}/>
  </aside>;
}

export function WorkspaceHeader({locale, route, farmer, demo, dark, unread, onTheme, onSignOut}:Props) {
  const other = locale === 'en' ? 'bn' : 'en';
  const themeLabel = dark ? label(['Light theme','হালকা থিম'],locale) : label(['Dark theme','গাঢ় থিম'],locale);
  return <header className="farm-top">
    <Brand locale={locale} farmer={farmer}/>
    {demo&&<span className="farm-demo-chip">{label(['Demo farm','ডেমো খামার'],locale)}</span>}
    <div className="farm-top-tools">
      <Link href={`/${other}/${route}`} hrefLang={other} lang={other} className="farm-language">
        {other==='bn'?'বাংলা':'English'}
      </Link>
      <button type="button" className="farm-theme farm-icon" onClick={onTheme} aria-label={themeLabel} title={themeLabel}>
        {dark?<Sun size={20} aria-hidden/>:<Moon size={20} aria-hidden/>}
      </button>
      <Link href={`/${locale}/${farmer?'history':'marketplace/notifications'}`} className="farm-icon farm-bell"
        aria-label={unread?label([`Notifications (${unread} unread)`,`বার্তা (${unread}টি অপঠিত)`],locale):label(['Notifications','বার্তা'],locale)}>
        <Bell size={21} aria-hidden/>{unread>0&&<i aria-hidden/>}
      </Link>
      <button type="button" className="farm-signout" onClick={onSignOut}
        aria-label={label(['Sign out','বের হন'],locale)} title={label(['Sign out','বের হন'],locale)}>
        <LogOut size={19} aria-hidden/><span>{label(['Sign out','বের হন'],locale)}</span>
      </button>
      <WorkspaceMore locale={locale} route={route} farmer={farmer} dark={dark} onTheme={onTheme}/>
    </div>
  </header>;
}

export function WorkspaceDock({locale,route,farmer}:Pick<Props,'locale'|'route'|'farmer'>) {
  const links = farmer ? farmLinks : shopLinks;
  return <nav className="farm-dock" aria-label={label(['Main navigation','প্রধান নেভিগেশন'],locale)}>
    {links.map(entry=><NavLink key={entry.path} entry={entry} locale={locale} route={route}/>)}
  </nav>;
}

function WorkspaceMore({locale,route,farmer,dark,onTheme}:Pick<Props,'locale'|'route'|'farmer'|'dark'|'onTheme'>) {
  const {signupPhotoUrl} = useSession();
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened,setOpened] = useState(false);
  const close = () => dialog.current?.close();

  return <>
      <button type="button" className="farm-mobile-more farm-icon" aria-label={label(['More','আরও'],locale)}
        aria-haspopup="dialog" aria-controls="farm-navigation" aria-expanded={opened}
        onClick={()=>{dialog.current?.showModal();setOpened(true);}}>
        {signupPhotoUrl?<ProfileAvatar url={signupPhotoUrl}/>:<Ellipsis size={24} aria-hidden/>}
      </button>
    <dialog ref={dialog} id="farm-navigation" className="farm-nav-sheet" aria-labelledby="farm-navigation-title"
      onClose={()=>setOpened(false)}>
      <div className="farm-sheet-inner">
        <header><h2 id="farm-navigation-title">{label(['More tools','আরও কাজ'],locale)}</h2>
          <button type="button" autoFocus className="farm-icon" aria-label={label(['Close menu','মেনু বন্ধ করুন'],locale)} onClick={close}>
            <X size={23} aria-hidden/>
          </button>
        </header>
        <WorkspaceProfile locale={locale} onNavigate={close}/>
        <nav aria-label={label(['Other destinations','অন্যান্য পাতা'],locale)}>
          <NavLink entry={plansLink} locale={locale} route={route} onNavigate={close}/>
          <NavLink entry={farmer?farmLinks[3]:shopLinks[3]} locale={locale} route={route} onNavigate={close}/>
          {farmer&&groups.map(group=><section key={group.heading[0]}>
            <h3>{label(group.heading,locale)}</h3>
            {group.links.map(entry=><NavLink key={entry.path} entry={entry} locale={locale} route={route} onNavigate={close}/>)}
          </section>)}
          <button type="button" onClick={onTheme} className="farm-sheet-theme">
            {dark?<Sun size={21} aria-hidden/>:<Moon size={21} aria-hidden/>}
            {dark?label(['Light theme','হালকা থিম'],locale):label(['Dark theme','গাঢ় থিম'],locale)}
          </button>
          <a href="tel:16123" onClick={close}><Phone size={21} aria-hidden/>{label(['Agriculture helpline','কৃষি কল সেন্টার'],locale)}<ArrowRight size={18} aria-hidden/></a>
        </nav>
      </div>
    </dialog>
  </>;
}
