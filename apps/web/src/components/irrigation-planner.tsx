'use client';

import Link from 'next/link';
import {WaterCalculator} from './water-calculator';
import {useQuery} from '@tanstack/react-query';
import {CalendarDays, CloudRain, Droplet, Leaf, MapPin, RefreshCw, Ruler} from 'lucide-react';
import {ApiError, formatTime, request} from '@/lib/api';
import type {Plot} from '@/lib/types';
import {day, number, stages, type Locale} from './farm-tools-data';

type Outlook = {
  area_acres: number;
  kc: number;
  location: string;
  rain_credit_pct: number;
  recent_rain_mm: number | null;
  checked_at: string;
  total_net_liters: number;
  days: {date: string; rain_mm: number; rain_credit_liters: number; net_liters: number}[];
};

const WEATHER_REFRESH_MS = 10 * 60 * 1000;

export function IrrigationPlanner({plot, locale, base, userId}: {
  plot: Plot; locale: Locale; base: string; userId: string;
}) {
  const t = (en: string, bn: string) => locale === 'bn' ? bn : en;
  const supported = plot.crop === 'potato' || plot.crop === 'tomato';
  const forecast = useQuery({
    queryKey: ['irrigation-outlook', userId, plot.id, plot.crop, plot.stage, plot.area_acres],
    queryFn: ({signal}) => request<Outlook>(base + '/irrigation', {signal, cache: 'no-store'}),
    enabled: supported,
    retry: false,
    staleTime: 600_000,
    refetchOnWindowFocus: false,
    refetchInterval: ({state}) => state.error instanceof ApiError && [409, 422].includes(state.error.status)
      ? false : WEATHER_REFRESH_MS,
  });
  const plan = forecast.data;
  const today = plan?.days[0];
  const recentRain = plan?.recent_rain_mm ?? 0;
  const needsLocation = forecast.error instanceof ApiError && forecast.error.status === 409;
  const crop = plot.crop === 'tomato' ? t('Tomato', 'টমেটো') : plot.crop === 'potato' ? t('Potato', 'আলু') : plot.crop;
  const stage = stages.find(([en]) => en === plot.stage)?.[locale === 'bn' ? 1 : 0] ?? plot.stage;
  const liters = (value: number) => value > 0 && value < 1 ? '<' + number(1, locale, 0) : number(value, locale, 0);
  const locationLink = '/' + locale + '/farms/' + encodeURIComponent(plot.farm_id) + '#farm-location';
  const peak = plan ? Math.max(1, ...plan.days.map(item => item.net_liters)) : 1;

  return <section className="irrigation-planner" aria-labelledby="irrigation-title">
    <header className="irrigation-heading">
      <span className="task-symbol rain-symbol"><Droplet size={22} aria-hidden/></span>
      <div>
        <h2 id="irrigation-title">{t('Irrigation planner', 'সেচের পরিকল্পনা')}</h2>
        <p>{t('Water estimates for your selected plot', 'নির্বাচিত জমির পানির আনুমানিক চাহিদা')}</p>
      </div>
    </header>

    <dl className="irrigation-plot-facts">
      <div><Leaf size={20} aria-hidden/><div><dt>{t('Crop', 'ফসল')}</dt><dd>{crop} · {stage}</dd></div></div>
      <div><Ruler size={20} aria-hidden/><div><dt>{t('Land', 'জমি')}</dt><dd>{plot.name} · {number(plot.area_acres, locale)} {t('acres', 'একর')}</dd></div></div>
      <div><MapPin size={20} aria-hidden/><div><dt>{t('Location', 'অবস্থান')}</dt><dd>
        {plan?.location ?? (needsLocation ? <Link href={locationLink}>{t('Save farm location', 'খামারের অবস্থান সংরক্ষণ করুন')}</Link> : '—')}
      </dd></div></div>
    </dl>

    {!supported ? <section className="panel">
      <p>{t('Automatic crop-stage forecast supports tomato and potato. The water calculator below works for any plot.', 'স্বয়ংক্রিয় পূর্বাভাস টমেটো ও আলুর জন্য। নিচের পানির হিসাব সব জমির জন্য ব্যবহার করুন।')}</p>
    </section> : forecast.isPending ? <section className="panel" role="status">
      {t('Getting the forecast and calculating water needs…', 'পূর্বাভাস থেকে পানির চাহিদা হিসাব হচ্ছে…')}
    </section> : forecast.isError || !plan || !today ? <section className="panel irrigation-empty">
      <p role="alert">{needsLocation
        ? t('Save your farm location to get a forecast for this plot.', 'এই জমির পূর্বাভাস পেতে খামারের অবস্থান সংরক্ষণ করুন।')
        : forecast.error instanceof ApiError && forecast.error.status === 422
          ? t('Save the crop’s current growth stage in Calendar & alerts.', 'পঞ্জিকা ও সতর্কতায় ফসলের বর্তমান বৃদ্ধির পর্যায় সংরক্ষণ করুন।')
          : t('Weather-based estimate is unavailable. Use the water calculator below with your field measurements.', 'আবহাওয়াভিত্তিক হিসাব পাওয়া যাচ্ছে না। নিচে জমির মাপ দিয়ে পানির হিসাব করুন।')}</p>
      {needsLocation ? <Link className="btn secondary" href={locationLink}>{t('Set farm location', 'খামারের অবস্থান দিন')}</Link>
        : forecast.error instanceof ApiError && forecast.error.status === 422 ? <a className="btn secondary" href="#calendar">
          {t('Open calendar', 'পঞ্জিকা খুলুন')}</a>
        : <button type="button" className="btn secondary" onClick={() => void forecast.refetch()} disabled={forecast.isFetching}>
          <RefreshCw size={16} aria-hidden/>{t('Try again', 'আবার চেষ্টা করুন')}
        </button>}
    </section> : <>
      <div className="row wrap between irrigation-refresh">
        <span>{t('Weather checked', 'আবহাওয়া যাচাই করা হয়েছে')} <time dateTime={plan.checked_at}>{formatTime(plan.checked_at, locale)}</time></span>
        <button type="button" className="btn secondary" onClick={() => void forecast.refetch()} disabled={forecast.isFetching}>
          <RefreshCw size={16} aria-hidden/>{forecast.isFetching ? t('Checking…', 'যাচাই হচ্ছে…') : t('Update weather', 'আবহাওয়া হালনাগাদ করুন')}
        </button>
      </div>
      <div className="irrigation-outlook">
        <section className="panel irrigation-today" aria-labelledby="water-today">
          <div className="irrigation-card-label"><Droplet size={19} aria-hidden/><h3 id="water-today">{t('Water needed today', 'আজকের পানির চাহিদা')}</h3></div>
          <p className="irrigation-amount" aria-live="polite"><strong>{liters(today.net_liters)}</strong> {t('liters', 'লিটার')}</p>
          <p>{today.rain_credit_liters > 0
            ? t('Rain reduces today’s estimate by ', 'বৃষ্টির কারণে আজকের হিসাবে পানি কমেছে ') + liters(today.rain_credit_liters) + t(' liters.', ' লিটার।')
            : t('Estimated water the crop needs today.', 'আজ ফসলের পানির আনুমানিক চাহিদা।')}</p>
          <div className="irrigation-rain"><CloudRain size={18} aria-hidden/>
            <span>{t('Rain forecast today', 'আজকের বৃষ্টির পূর্বাভাস')}</span>
            <strong>{number(today.rain_mm, locale, 1)} {t('mm', 'মিমি')}</strong>
          </div>
          {recentRain > 0 && <div className="irrigation-rain"><Droplet size={18} aria-hidden/>
            <span>{t('Recent rain in the weather model', 'আবহাওয়া মডেলে সাম্প্রতিক বৃষ্টি')}</span>
            <strong>{number(recentRain, locale, 1)} {t('mm', 'মিমি')}</strong>
          </div>}
          <p className="irrigation-advice">{t(
            'If it’s raining on your plot, wait and check the soil before irrigating. Account for any water you already applied.',
            'জমিতে বৃষ্টি হলে অপেক্ষা করুন এবং সেচ দেওয়ার আগে মাটি পরীক্ষা করুন। আগে দেওয়া পানিও হিসাবে ধরুন।',
          )}</p>
        </section>

        <section className="panel irrigation-week" aria-labelledby="water-week">
          <div className="irrigation-card-label"><CalendarDays size={19} aria-hidden/><h3 id="water-week">{t('7-day water outlook', '৭ দিনের পানির পূর্বাভাস')}</h3></div>
          <p className="irrigation-amount"><strong>{liters(plan.total_net_liters)}</strong> {t('liters total', 'লিটার মোট')}</p>
          <ul className="irrigation-bars" aria-label={t('Estimated daily water needs', 'প্রতিদিনের আনুমানিক পানির চাহিদা')}>
            {plan.days.map((item, index) => <li key={item.date}>
              <time dateTime={item.date}>{index === 0 ? t('Today', 'আজ') : day(item.date, locale, {month: 'short', day: 'numeric'})}</time>
              <span className="irrigation-bar-track" aria-hidden><span style={{width: (item.net_liters / peak * 100) + '%'}}/></span>
              <span>{liters(item.net_liters)} {t('L', 'লি.')}</span>
            </li>)}
          </ul>
        </section>
      </div>
      <details className="panel irrigation-method">
        <summary>{t('How we estimate water', 'পানির হিসাব যেভাবে হয়')}</summary>
        <p>{t(
          'We use the land size and saved crop stage. Open-Meteo supplies daily reference water loss (ET₀) and forecast rain for this location. FAO‑56 crop coefficients convert ET₀ to crop water use.',
          'জমির আয়তন ও সংরক্ষিত বৃদ্ধির পর্যায় ব্যবহার করা হয়। ওপেন-মিটিও এই এলাকার দৈনিক রেফারেন্স পানি ক্ষয় (ET₀) ও বৃষ্টির পূর্বাভাস দেয়। এফএও‑৫৬ ফসল সহগ দিয়ে ফসলের পানির ব্যবহার হিসাব করা হয়।',
        )}</p>
        <p>{t(
          'The estimate counts up to ' + plan.rain_credit_pct + '% of each day’s forecast rain toward that day’s needs. It uses the current stage across the week. The liters represent water needed at the roots. Soil storage and irrigation losses vary by field.',
          'প্রতিদিনের পূর্বাভাসের বৃষ্টির সর্বোচ্চ ' + number(plan.rain_credit_pct, locale, 0) + '% সেই দিনের চাহিদায় ধরা হয়। পুরো সপ্তাহে বর্তমান পর্যায় ব্যবহার করা হয়। লিটারের হিসাব শিকড়ে প্রয়োজনীয় পানির জন্য। জমিভেদে মাটির পানি ধরে রাখা ও সেচের ক্ষয় ভিন্ন হয়।',
        )}</p>
        <p>{t(
          'The planner checks the weather every 10 minutes while open. For today it uses the larger of the daily rain forecast and the latest rain interval from the weather model. Local showers can differ from the model.',
          'এই পাতা খোলা থাকলে প্রতি ১০ মিনিটে আবহাওয়া যাচাই করা হয়। আজকের মোট বৃষ্টির পূর্বাভাস ও মডেলের সর্বশেষ বৃষ্টির পরিমাণের মধ্যে বড়টি ধরা হয়। আপনার জমির বৃষ্টি মডেল থেকে ভিন্ন হতে পারে।',
        )}</p>
        <div className="row wrap">
          <a className="text-link" href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">Open-Meteo · CC BY 4.0</a>
          <a className="text-link" href="https://www.fao.org/4/X0490E/x0490e0b.htm" target="_blank" rel="noreferrer">FAO‑56</a>
        </div>
      </details>
    </>}
    <WaterCalculator key={plot.id} plot={plot} locale={locale}/>
  </section>;
}
