'use client';

import Link from 'next/link';
import {useState} from 'react';
import {ArrowLeft, ArrowRight, Camera, CloudRain, MapPin, NotebookPen, Plus, Satellite} from 'lucide-react';
import {request} from '@/lib/api';
import type {Farm, Plot} from '@/lib/types';
import {cropName, useDoctorCapabilities} from './doctor-studio';
import {AreaInput,type SavedPlot} from './plot-size';
import {digits,preview} from '@/lib/farm-size';
import {FarmCreateForm, FarmLocationEditor} from './location-picker';

type Locale = 'en' | 'bn';
type Perform = (fn: () => Promise<unknown>, message?: string) => Promise<void>;
type FarmProps = {
  farms: Farm[];
  plots: Plot[];
  busy: boolean;
  locale: Locale;
  perform: Perform;
  onPlotSaved: (plot: SavedPlot, created: boolean) => void;
};
const stages = [
  ['Seedling','চারা'], ['Vegetative','বৃদ্ধি'], ['Flowering','ফুল আসছে'],
  ['Fruiting','ফল ধরছে'], ['Harvest','ফসল সংগ্রহ'],
] as const;

function farmPage(locale: Locale, id: string) {
  return `/${locale}/farms/${encodeURIComponent(id)}`;
}

function stageName(stage: string, locale: Locale) {
  return locale === 'bn' ? stages.find(([value]) => value === stage)?.[1] ?? stage : stage;
}

function farmLocation(farm: Farm) {
  return farm.location_name || [farm.district, farm.country].filter(Boolean).join(' · ');
}

export function FarmDirectory({farms, plots, busy, locale, perform, onPlotSaved}: FarmProps) {
  const t = (en: string, bn: string) => locale === 'bn' ? bn : en;
  const {data: capabilities} = useDoctorCapabilities();
  return <>
    {farms.length > 0 && <div className="farm-card-grid">
      {farms.map(farm => {
        const farmPlots = plots.filter(plot => plot.farm_id === farm.id);
        const crops = [...new Set(farmPlots.map(plot => cropName(plot.crop, capabilities, locale)))];
        const count = new Intl.NumberFormat(locale).format(farmPlots.length);
        return <Link key={farm.id} id={'farm-' + farm.id} className="farm-card"
          href={farmPage(locale, farm.id)} aria-label={t(`Open farm ${farm.name}`, `${farm.name} খামার খুলুন`)}>
          <h2>{farm.name}</h2>
          <p className="farm-card-location"><MapPin size={17} aria-hidden/>{farmLocation(farm)}</p>
          <p className="farm-card-plots">
            {t(`${count} ${farmPlots.length === 1 ? 'plot' : 'plots'}`, `${count}টি জমি`)}
            {crops.length > 0 && ' · ' + crops.join(', ')}
          </p>
          <span className="farm-card-action">{t('Open farm','খামার খুলুন')}<ArrowRight size={18} aria-hidden/></span>
        </Link>;
      })}
    </div>}
    <div className="two-grid">
      <section className="panel"><h2>{t('Create a farm','খামার তৈরি করুন')}</h2>
        <FarmCreateForm perform={perform} locale={locale}/>
      </section>
      <section className="panel"><h2>{t('Add a crop plot','ফসলের জমি যোগ করুন')}</h2>
        {farms.length
          ? <PlotForm plots={plots} farms={farms} busy={busy} perform={perform} locale={locale} onPlotSaved={onPlotSaved}/>
          : <p>{t('Create a farm first, then add its crop and area here.','আগে খামার তৈরি করুন। তারপর এখানে ফসল আর জমির আয়তন দিন।')}</p>}
      </section>
    </div>
  </>;
}

export function FarmDetail({
  farm, plots:allPlots, locale, busy, perform, onPlotSaved, onPlotAction,
}: Omit<FarmProps, 'farms'> & {farm: Farm; onPlotAction: (plot: Plot, path: string) => void}) {
  const t = (en: string, bn: string) => locale === 'bn' ? bn : en;
  const {data: capabilities} = useDoctorCapabilities();
  const plots = allPlots.filter(plot => plot.farm_id === farm.id);
  return <>
    <header className="farm-detail-heading">
      <Link className="farm-inline-link" href={`/${locale}/farms`}>
        <ArrowLeft size={17} aria-hidden/>{t('Farms and plots','খামার ও জমি')}
      </Link>
      <div className="farm-page-heading">
        <h1>{farm.name}</h1>
        <a className="btn primary" href="#add-crop-plot"><Plus size={18} aria-hidden/>{t('Add plot','জমি যোগ করুন')}</a>
      </div>
    </header>

    <section className="panel farm-detail-location" id="farm-location" aria-labelledby="farm-location-title">
      <h2 id="farm-location-title">{t('Farm location','খামারের অবস্থান')}</h2>
      <p className="farm-card-location"><MapPin size={17} aria-hidden/>{farmLocation(farm)}</p>
      <p className="helper">{farm.location_consent
        ? t('Plot weather uses this saved location.','জমির আবহাওয়ার জন্য এই অবস্থান ব্যবহার করা হয়।')
        : t('Save a map point to see local weather for this farm.','এই খামারের স্থানীয় আবহাওয়া দেখতে মানচিত্রে অবস্থান সংরক্ষণ করুন।')}</p>
      <FarmLocationEditor key={`${farm.id}:${farm.latitude}:${farm.longitude}`} farm={farm} perform={perform} locale={locale}/>
    </section>

    <section className="panel farm-detail-plots" aria-labelledby="farm-plots-title">
      <h2 id="farm-plots-title">{t('Crop plots','ফসলের জমি')}</h2>
      {plots.length === 0 && <p>{t('Add your first plot to see its weather, check a crop photo, and keep farm records.',
        'আবহাওয়া দেখতে, ফসলের ছবি পরীক্ষা করতে ও খামারের হিসাব রাখতে প্রথম জমিটি যোগ করুন।')}</p>}
      {plots.map(plot => <article className="farm-plot" key={plot.id} aria-labelledby={`plot-${plot.id}-title`}>
        <h3 id={`plot-${plot.id}-title`}>{plot.name}</h3>
        <p>{cropName(plot.crop, capabilities, locale)} · {new Intl.NumberFormat(locale, {maximumFractionDigits: 20}).format(Number(plot.area_acres))} {t('acres','একর')} · {stageName(plot.stage,locale)}</p>
        <div className="farm-plot-actions">
          <button type="button" className="btn secondary" onClick={() => onPlotAction(plot, 'agrodoctor')}>
            <Camera size={17} aria-hidden/>{t('Check crop','ফসল পরীক্ষা')}
          </button>
          <button type="button" className="btn secondary" onClick={() => onPlotAction(plot, 'dashboard#plot-weather')}>
            <CloudRain size={17} aria-hidden/>{t('Weather','আবহাওয়া')}
          </button>
          <button type="button" className="btn secondary" onClick={() => onPlotAction(plot, 'farm-tools')}>
            <NotebookPen size={17} aria-hidden/>{t('Farm records','খামারের খাতা')}
          </button>
          <Link className="btn secondary" href={farmPage(locale, farm.id) + '/field-watch/' + encodeURIComponent(plot.id)}>
            <Satellite size={17} aria-hidden/>{t('Field Watch','জমির নজরদারি')}
          </Link>
        </div>
        <details className="farm-plot-editor">
          <summary>{t('Edit plot details','জমির তথ্য বদলান')}</summary>
          <PlotForm plots={allPlots} key={`${plot.name}:${plot.area_acres}:${plot.stage}`} farms={[farm]} plot={plot}
            busy={busy} locale={locale} perform={perform} onPlotSaved={onPlotSaved}/>
          <button className="text-link" type="button" disabled={busy} onClick={()=>{
            if(window.confirm(plot.name+' · '+t('Delete this plot and its linked records? This cannot be undone.','জমি ও এর রেকর্ড মুছবেন? ফিরিয়ে আনা যাবে না।')))
              void perform(()=>request('/plots/'+plot.id,{method:'DELETE'}),t('Plot deleted','জমি মুছে ফেলা হয়েছে'));
          }}>{t('Delete plot','জমি মুছুন')}</button>
        </details>
      </article>)}
    </section>

    <section className="panel farm-detail-location" id="add-crop-plot" aria-labelledby="add-plot-title">
      <h2 id="add-plot-title">{t('Add a crop plot','ফসলের জমি যোগ করুন')}</h2>
      <PlotForm plots={allPlots} farms={[farm]} fixedFarm busy={busy} locale={locale} perform={perform} onPlotSaved={onPlotSaved}/>
    </section>
  </>;
}

function PlotForm({
  farms, plots, locale, busy, perform, onPlotSaved, fixedFarm, plot,
}: FarmProps & {fixedFarm?: boolean; plot?: Plot}) {
  const t = (en: string, bn: string) => locale === 'bn' ? bn : en;
  const {data: capabilities, isError, refetch} = useDoctorCapabilities();
  const [farmId, setFarmId] = useState(farms[0].id);
  const [crop, setCrop] = useState('tomato');
  const [name, setName] = useState(plot?.name ?? '');
  const [area, setArea] = useState(plot?.area_acres ?? '1');
  const [stage, setStage] = useState(plot?.stage ?? 'Vegetative');
  const validArea = !!preview(plots, area, plot?.id);
  const selectedFarm = farms.find(farm => farm.id === farmId) ?? farms[0];

  return <form onSubmit={event => {
    event.preventDefault();
    if (busy || !name.trim() || !validArea || (!plot && !capabilities)) return;
    void perform(async () => {
      const details = {name: name.trim(), area_acres: digits(area.trim()), stage};
      const saved = plot
        ? await request<SavedPlot>(`/plots/${encodeURIComponent(plot.id)}`, {method: 'PATCH', body: JSON.stringify(details)})
        : await request<SavedPlot>('/plots', {method: 'POST', body: JSON.stringify({...details, crop, farm_id: selectedFarm.id})});
      onPlotSaved(saved, !plot);
    }, t('Plot saved','জমি সংরক্ষিত হয়েছে'));
  }}>
    {!plot && <>
      {!fixedFarm && <label>{t('Farm','খামার')}
        <select value={selectedFarm.id} onChange={event => setFarmId(event.target.value)}>
          {farms.map(farm => <option key={farm.id} value={farm.id}>{farm.name}</option>)}
        </select>
      </label>}
      <p className="helper">{selectedFarm.location_consent
        ? t('Weather will use this farm’s saved location.','এই খামারের সংরক্ষিত অবস্থানের আবহাওয়া দেখানো হবে।')
        : t('Save the farm’s location to see live weather for this plot.','এই জমির হালনাগাদ আবহাওয়া দেখতে খামারের অবস্থান সংরক্ষণ করুন।')}</p>
      <label>{t('Crop','ফসল')}<select aria-label={t('New plot crop','নতুন জমির ফসল')}
        value={crop} disabled={!capabilities} onChange={event => setCrop(event.target.value)}>
        {!capabilities && <option value="">{isError ? t('Crop choices unavailable','ফসলের তালিকা পাওয়া যায়নি') : t('Loading crops…','ফসলের তালিকা লোড হচ্ছে…')}</option>}
        {capabilities?.crops.map(item => <option key={item.id} value={item.id}>{locale === 'bn' ? item.name_bn : item.name_en}</option>)}
      </select></label>
      {!capabilities && isError && <button type="button" className="btn secondary" onClick={() => void refetch()}>{t('Retry crop list','ফসলের তালিকা আবার চেষ্টা করুন')}</button>}
    </>}
    <label>{t('Plot name','জমির নাম')}<input maxLength={100} required value={name} onChange={event => setName(event.target.value)}/></label>
    <div className="form-grid">
      <AreaInput locale={locale} value={area} setValue={setArea} plots={plots} replace={plot?.id}/>
      <label>{t('Crop stage','ফসলের পর্যায়')}<select value={stage} onChange={event => setStage(event.target.value)}>
        {plot && !stages.some(([value]) => value === plot.stage) && <option value={plot.stage}>{plot.stage}</option>}
        {stages.map(([en, bn]) => <option key={en} value={en}>{t(en,bn)}</option>)}
      </select></label>
    </div>
    <button className="btn primary" disabled={busy || (!plot && !capabilities) || !name.trim() || !validArea}>
      {plot ? t('Save plot details','জমির তথ্য সংরক্ষণ করুন') : <><Plus size={18} aria-hidden/>{t('Add plot','জমি যোগ করুন')}</>}
    </button>
  </form>;
}
