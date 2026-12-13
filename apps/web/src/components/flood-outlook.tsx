'use client';

import Link from 'next/link';
import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {CloudRain, Info, MapPin, RefreshCw} from 'lucide-react';
import {Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts';
import {ApiError, formatTime, request} from '@/lib/api';
import type {Farm, Plot, Weather} from '@/lib/types';

// District forecasts have no plot-specific thresholds or readiness advice.
type DistrictWeather = Omit<Weather, 'level' | 'threshold_mm' | 'location' | 'reasons' | 'disclaimer'> & {
  scope: 'district';
};

type Props = {
  locale: 'en' | 'bn';
  plot?: Plot;
  farm?: Farm;
  demo: boolean;
  loading: boolean;
  locationFailed: boolean;
  retryLocation: () => void;
  busy: boolean;
  perform: (action: () => Promise<unknown>, message?: string) => Promise<void>;
};

export function PlotWeather({locale, plot, farm, demo, loading, locationFailed, retryLocation, busy, perform}: Props) {
  const bn = locale === 'bn';
  const t = (en: string, text: string) => bn ? text : en;
  const numbers = new Intl.NumberFormat(bn ? 'bn-BD' : 'en-BD', {maximumFractionDigits: 1});
  const units = t('mm', 'মিমি');
  const [horizon, setHorizon] = useState(48);
  const [details, setDetails] = useState(false);
  const hasLocation = Boolean(farm?.location_consent && farm.latitude != null && farm.longitude != null);
  const district = !hasLocation && !demo && Boolean(farm?.area?.district || farm?.district);
  const mode = hasLocation ? 'LIVE' : district ? 'DISTRICT' : 'DEMO';
  const enabled = Boolean(plot && farm && !locationFailed && (hasLocation || demo || district));
  const forecast = useQuery({
    queryKey: ['weather', plot?.id, farm?.id, farm?.latitude, farm?.longitude, farm?.district, farm?.area?.district, farm?.country, horizon, mode, plot?.low_lying],
    queryFn: ({signal}) => request<Weather | DistrictWeather>(
      district ? '/weather/plots/' + encodeURIComponent(plot!.id) + '/district?horizon_hours=' + horizon :
      '/flood/plots/' + encodeURIComponent(plot!.id) + '/outlook?horizon_hours=' + horizon + '&mode=' + mode,
      {signal},
    ),
    staleTime: 600_000,
    refetchOnWindowFocus: false,
    enabled,
    retry: false,
  });
  const data = enabled && !forecast.isError ? forecast.data : undefined;
  const expired = data?.is_expired || data?.meta.freshness === 'expired';
  const stale = data?.meta.freshness === 'stale' || data?.meta.freshness === 'unknown';
  const hourly = data?.hourly.slice(0, horizon);
  const hasHourlyRain = hourly?.some(point => point.rain_mm > 0);
  const town = district ? farm?.district : farm?.location_name || farm?.district;
  const clock = new Intl.DateTimeFormat(bn ? 'bn-BD' : 'en-BD', {
    weekday: 'short', hour: 'numeric', timeZone: 'Asia/Dhaka',
  });
  const farmLink = '/' + locale + '/farms' + (farm ? '/' + encodeURIComponent(farm.id) + '#farm-location' : '');
  const backup=data?.meta.source_name==='MET Norway';
  const values = [
    [t('Next ' + horizon + ' hours', 'পরের ' + numbers.format(horizon) + ' ঘণ্টা'), expired ? null : data?.total_mm, units],
    [t('Past 24 hours', 'গত ২৪ ঘণ্টা'), data?.recent_rain?.last_24h_mm, units],
    [t('Past 7 days', 'গত ৭ দিন'), data?.recent_rain?.last_7d_mm, units],
    [backup?t('Forecast temperature','পূর্বাভাসের তাপমাত্রা'):t('Temperature', 'তাপমাত্রা'), data?.conditions?.temperature_c, '°C'],
    [backup?t('Forecast humidity','পূর্বাভাসের আর্দ্রতা'):t('Humidity', 'আর্দ্রতা'), data?.conditions?.humidity_pct, '%'],
    [backup?t('Forecast wind','পূর্বাভাসের বাতাস'):t('Wind', 'বাতাস'), data?.conditions?.wind_kmh, t('km/h', 'কিমি/ঘণ্টা')],
  ] as const;

  return <section className="panel plot-weather" id="plot-weather" aria-labelledby="plot-weather-title">
    <header className="plot-weather-header">
      <div>
        <h2 id="plot-weather-title"><CloudRain size={24} aria-hidden/>{t('Weather for your plot', 'জমির আবহাওয়া')}</h2>
        {plot && town && <p><MapPin size={16} aria-hidden/>{town} · {plot.name}</p>}
      </div>
      {data && (data.meta.is_simulated || stale || expired) && <span className="badge amber">
        {data.meta.is_simulated ? t('Sample weather', 'নমুনা আবহাওয়া')
          : expired ? t('Forecast expired', 'পূর্বাভাসের মেয়াদ শেষ')
          : t('Check forecast date', 'পূর্বাভাসের তারিখ দেখুন')}
      </span>}
    </header>
    {loading ? <p role="status">{t('Loading farm and plot…', 'খামার ও জমি লোড হচ্ছে…')}</p>
      : locationFailed ? <>
        <p role="alert">{t('Could not load the selected farm and plot.', 'নির্বাচিত খামার ও জমি লোড করা যায়নি।')}</p>
        <button type="button" className="btn secondary" onClick={retryLocation}>{t('Retry', 'আবার চেষ্টা করুন')}</button>
      </> : !plot || !farm ? <>
        <p>{t('Add a plot to see weather for its farm location.', 'খামারের আবহাওয়া দেখতে জমি যোগ করুন।')}</p>
        <Link className="btn secondary" href={farmLink}>{t('Set up a farm and plot', 'খামার ও জমি তৈরি করুন')}</Link>
      </> : !enabled || (district && forecast.error instanceof ApiError && forecast.error.status === 422) ? <>
        <p>{t('Save this plot’s farm location to see current weather, past rainfall and the forecast.', 'বর্তমান আবহাওয়া, আগের বৃষ্টিপাত ও পূর্বাভাস দেখতে এই জমির খামারের অবস্থান সংরক্ষণ করুন।')}</p>
        <Link className="btn secondary" href={farmLink}>{t('Set farm location', 'খামারের অবস্থান দিন')}</Link>
      </> : <>
        {district && <p className="helper"><strong>{t('District estimate', 'জেলার আনুমানিক আবহাওয়া')}</strong> · {t(
          'Weather may differ on your plot. Set your farm pin for local forecasts and rain alerts.',
          'আপনার জমির আবহাওয়া ভিন্ন হতে পারে। স্থানীয় পূর্বাভাস ও বৃষ্টির সতর্কতার জন্য খামারের অবস্থান দিন।'
        )}</p>}
        {forecast.isPending && !details && <p role="status">{t('Loading weather for this plot…', 'এই জমির আবহাওয়া লোড হচ্ছে…')}</p>}
        {forecast.isError && <p role="alert">{t('Forecast unavailable for this window. Try 24 or 48 hours in the details below.', 'এই সময়সীমার পূর্বাভাস নেই। নিচে ২৪ বা ৪৮ ঘণ্টা বেছে দেখুন।')}</p>}
        {data && <>
          <dl className="plot-weather-metrics">
            {values.filter(([,value])=>!backup||value!=null).map(([label, value, unit]) => <div key={label}>
              <dt>{label}</dt>
              <dd>{value == null ? <span>{t('Unavailable', 'তথ্য নেই')}</span> : <>{numbers.format(value)} <small>{unit}</small></>}</dd>
            </div>)}
          </dl>
          {expired || stale ? <p className="helper">{t('Refresh the forecast before using it for farm decisions.', 'খামারের সিদ্ধান্ত নেওয়ার আগে পূর্বাভাস হালনাগাদ করুন।')}</p>
            : !district && 'level' in data && <p className="plot-weather-advice">
              {data.level === 'prepare'
                ? t('Check drains and clear blocked channels before heavy rain. Protect seedlings and stored produce.', 'ভারী বৃষ্টির আগে নালা পরীক্ষা করুন ও বাধা সরান। চারা ও সংরক্ষিত ফসল সুরক্ষিত রাখুন।')
                : data.recent_rain?.last_24h_mm
                  ? t('Rain fell recently in this area. Check the soil and look for standing water before irrigating.', 'এই এলাকায় সম্প্রতি বৃষ্টি হয়েছে। সেচের আগে মাটি ও জমে থাকা পানি দেখুন।')
                  : t('Check soil moisture before irrigating and review the forecast before field work.', 'সেচের আগে মাটির আর্দ্রতা দেখুন এবং মাঠের কাজে যাওয়ার আগে পূর্বাভাস দেখে নিন।')}
            </p>}
          <div className="plot-weather-meta">
            <p className="helper">
              {data.meta.is_simulated
                ? t('Sample figures for the demo farm.', 'ডেমো খামারের নমুনা তথ্য।')
                : district ? t('Based on a public district location.', 'জেলার একটি পরিচিত স্থানের তথ্য অনুযায়ী।')
                : t('Weather and rainfall are estimates for the farm area.', 'আবহাওয়া ও বৃষ্টিপাত খামারের এলাকার আনুমানিক তথ্য।')}
              {backup&&' MET Norway · CC BY 4.0. '}{data.meta.retrieved_at && ' ' + t('Updated ', 'হালনাগাদ ') + formatTime(data.meta.retrieved_at, locale) + '.'}
            </p>
            {!data.meta.is_simulated && <a className="plot-weather-source" href={backup?'https://api.met.no/':'https://open-meteo.com/en/licence'}
              target="_blank" rel="noreferrer" title={t('Weather data source and licence', 'আবহাওয়ার তথ্যের উৎস ও লাইসেন্স')}
              aria-label={t('Weather data source and licence','আবহাওয়ার তথ্যের উৎস ও লাইসেন্স')}>
              <Info size={18} aria-hidden/>
            </a>}
          </div>
        </>}
        <div className="row wrap plot-weather-actions">
          <button type="button" className="btn secondary" disabled={forecast.isFetching} onClick={() => void forecast.refetch()}>
            <RefreshCw size={16} aria-hidden/>{forecast.isFetching ? t('Updating weather…', 'আবহাওয়া হালনাগাদ হচ্ছে…')
              : forecast.isError ? t('Retry forecast', 'আবার চেষ্টা করুন') : t('Refresh weather', 'আবহাওয়া হালনাগাদ করুন')}
          </button>
          <Link className="text-link" href={farmLink}>{hasLocation ? t('Edit farm location', 'খামারের অবস্থান বদলান') : t('Set farm location', 'খামারের অবস্থান দিন')}</Link>
        </div>
        <details className="plot-weather-details" onToggle={event => setDetails(event.currentTarget.open)}>
          <summary>{district ? t('Hourly rain forecast','ঘণ্টাভিত্তিক বৃষ্টির পূর্বাভাস') : t('Hourly rain and preparedness', 'ঘণ্টাভিত্তিক বৃষ্টি ও প্রস্তুতি')}</summary>
          {details && <>
            <div className="segmented plot-weather-window" role="group" aria-label={t('Forecast window', 'পূর্বাভাসের সময়সীমা')}>
              {[24, 48, 72].map(hours => <button key={hours} type="button" aria-pressed={hours === horizon}
                onClick={() => setHorizon(hours)}>{numbers.format(hours)} {t('hours', 'ঘণ্টা')}</button>)}
            </div>
            <div className="plot-weather-window-status" role="status">
              {forecast.isFetching ? <p>{t(
                'Loading the ' + horizon + '-hour forecast…',
                numbers.format(horizon) + ' ঘণ্টার পূর্বাভাস লোড হচ্ছে…',
              )}</p> : data && !expired && <>
                {data.valid_from && data.horizon_valid_until && <p className="helper">
                  {formatTime(data.valid_from, locale)} – {formatTime(data.horizon_valid_until, locale)}
                </p>}
                {hourly && hourly.length > 0 && !hasHourlyRain && <p className="plot-weather-dry">
                  {data.meta.is_simulated
                    ? t('The sample outlook shows no rain.', 'নমুনা পূর্বাভাসে বৃষ্টি নেই।')
                    : t('No rain expected in the next ' + horizon + ' hours.',
                      'আগামী ' + numbers.format(horizon) + ' ঘণ্টায় বৃষ্টির সম্ভাবনা নেই।')}
                </p>}
              </>}
            </div>
            {!expired && hasHourlyRain && <div className="chart" aria-label={t('Hourly rainfall forecast', 'ঘণ্টাভিত্তিক বৃষ্টির পূর্বাভাস')}>
              <ResponsiveContainer width="100%" height="100%"><AreaChart data={hourly}>
                <CartesianGrid vertical={false} stroke="var(--line)"/>
                <XAxis dataKey="time" minTickGap={52} tickFormatter={time => clock.format(new Date(time))}/>
                <YAxis unit={' ' + units} width={52}/>
                <Tooltip labelFormatter={time => formatTime(String(time), locale)}/>
                <Area type="linear" dataKey="rain_mm" name={t('Rainfall', 'বৃষ্টিপাত')} unit={' ' + units}
                  stroke="var(--primary)" fill="var(--mint)" isAnimationActive={false}/>
              </AreaChart></ResponsiveContainer>
            </div>}
            {!district && <label className="checkbox-label"><input type="checkbox" checked={plot.low_lying} disabled={busy}
              onChange={event => {
                const low_lying = event.target.checked;
                void perform(() => request('/flood/plots/' + plot.id + '/vulnerability', {
                  method: 'POST', body: JSON.stringify({low_lying}),
                }), t('Waterlogging history updated', 'জলাবদ্ধতার তথ্য সংরক্ষিত হয়েছে'));
              }}/>{t('My plot is low-lying or has prior waterlogging', 'আমার জমি নিচু বা আগে জলাবদ্ধতা হয়েছে')}</label>}
            {!district && data && 'threshold_mm' in data && !expired && <p className="helper">{t(
              'Rain readiness threshold for this plot is ' + numbers.format(data.threshold_mm) + ' mm in the selected window.',
              'নির্বাচিত সময়ে এই জমির বৃষ্টির প্রস্তুতির সীমা ' + numbers.format(data.threshold_mm) + ' মিমি।',
            )}</p>}
            <p className="helper">{t('For official flood warnings, check the Flood Forecasting and Warning Centre.', 'সরকারি বন্যা সতর্কতা জানতে বন্যা পূর্বাভাস ও সতর্কীকরণ কেন্দ্র দেখুন।')} {' '}
              <a href="https://www.ffwc.gov.bd/" target="_blank" rel="noreferrer">{t('Visit BWDB FFWC', 'সরকারি বুলেটিন দেখুন')}</a></p>
          </>}
        </details>
      </>}
  </section>;
}
