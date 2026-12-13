'use client';

import Link from 'next/link';
import {useMutation, useQuery} from '@tanstack/react-query';
import {request} from '@/lib/api';
import {day, number, type Locale} from './farm-tools-data';

type Totals = {receipts:string; expenses:string; net:string; entries:number};
type Status = {
  active:boolean;
  plan:'free';
  joined_at:string|null;
  summary:null | {start:string; end:string; total:Totals; plots:(Totals & {id:string; name:string})[]};
};

export function FarmerPro({locale,userId}:{locale:Locale; userId:string}) {
  const t = (en:string, bn:string) => locale==='bn' ? bn : en;
  const money = (value:string) => '৳' + number(value,locale,2);
  const membership = useQuery({
    queryKey:['farmer-pro',userId],
    queryFn:({signal})=>request<Status>('/farmer-pro',{signal}),
    retry:false, gcTime:0, staleTime:0,
  });
  const update = useMutation({
    mutationFn:(active:boolean)=>request('/farmer-pro',{method:'PUT',body:JSON.stringify({active})}),
    onSettled:async()=>{await membership.refetch();},
  });
  const data = membership.data;
  const report = data?.summary;
  return <div className="farm-tools">
    <section className="panel">
      <div className="row between wrap">
        <h2>{t('Farmer Pro','ফার্মার প্রো')}</h2>
        <Link className="text-link" href={'/'+locale+'/settings'}>{t('Back to settings','সেটিংসে ফিরুন')}</Link>
      </div>
      <p>{t('See receipts, expenses and net cash across all your plots for the last 30 days.',
        'গত ৩০ দিনে সব জমির মোট আয়, ব্যয় ও নগদ হিসাব একসঙ্গে দেখুন।')}</p>
      <p>{t('Free to join. No payment details, expiry or automatic charges. You can leave anytime and keep your farm records.',
        'বিনামূল্যে যোগ দিন। পেমেন্টের তথ্য লাগবে না। মেয়াদ শেষ হবে না বা নিজে থেকে টাকা কাটবে না। সদস্যপদ ছাড়লেও আপনার খামারের রেকর্ড থাকবে।')}</p>
      {membership.isError ? <div role="alert">
        <p>{t('Could not check your membership.','সদস্যপদ যাচাই করা যায়নি।')}</p>
        <button className="btn secondary" onClick={()=>void membership.refetch()}>{t('Retry','আবার চেষ্টা করুন')}</button>
      </div> : !data ? <p role="status">{t('Checking membership…','সদস্যপদ যাচাই হচ্ছে…')}</p> :
        <div className="row between wrap">
          <span role="status" className="badge green">{data.active ? t('Active · Free','সক্রিয় · বিনামূল্যে') : t('Free membership','বিনামূল্যে সদস্যপদ')}</span>
          <button className={data.active?'btn secondary':'btn primary'} disabled={update.isPending || membership.isFetching}
            onClick={()=>update.mutate(!data.active)}>
            {update.isPending ? t('Saving…','সংরক্ষণ হচ্ছে…') : data.active ?
              t('Leave Farmer Pro','সদস্যপদ ছাড়ুন') : t('Join for free','বিনামূল্যে যোগ দিন')}
          </button>
        </div>}
      {update.isError && <p role="alert">{t('Could not confirm the change. Check your membership before trying again.',
        'পরিবর্তন নিশ্চিত করা যায়নি। আবার চেষ্টা করার আগে সদস্যপদ দেখুন।')}</p>}
      <Link className="text-link" href={'/'+locale+'/settings/subscription/plans'}>
        {t('Manage subscription','সাবস্ক্রিপশন পরিচালনা')}
      </Link>
    </section>
    {report && !membership.isError && <section className="panel">
      <h2>{t('All-plot cash summary','সব জমির নগদ হিসাব')}</h2>
      <p>{day(report.start,locale)} – {day(report.end,locale)} · {t('Bangladesh time · BDT','বাংলাদেশ সময় · টাকা')}</p>
      {report.total.entries ? <>
        <dl className="farm-tool-totals">
          <div><dt>{t('Receipts','আয়')}</dt><dd>{money(report.total.receipts)}</dd></div>
          <div><dt>{t('Expenses','ব্যয়')}</dt><dd>{money(report.total.expenses)}</dd></div>
          <div><dt>{t('Net cash','নিট নগদ')}</dt><dd>{money(report.total.net)}</dd></div>
        </dl>
        <ul className="farm-tool-list">{report.plots.map(plot=><li key={plot.id}>
          <div><strong>{plot.name}</strong><small>{t('Receipts','আয়')} {money(plot.receipts)} · {t('Expenses','ব্যয়')} {money(plot.expenses)}</small></div>
          <strong>{money(plot.net)}</strong>
        </li>)}</ul>
        <p className="helper">{t('Based only on entries in your cash ledger. Missing costs or sales will change the result.',
          'শুধু আয়-ব্যয়ের খাতায় লেখা তথ্যের হিসাব। কোনো খরচ বা বিক্রি বাদ গেলে ফল বদলে যাবে।')}</p>
      </> : <p>{t('No entries in this period. Record a sale or an expense to see your totals.',
        'এই সময়ে কোনো হিসাব নেই। মোট দেখতে বিক্রি বা খরচ লিখুন।')}</p>}
      <Link className="btn secondary" href={'/'+locale+'/farm-tools#ledger'}>{t('Open cash ledger','আয়-ব্যয়ের খাতা খুলুন')}</Link>
    </section>}
  </div>;
}
