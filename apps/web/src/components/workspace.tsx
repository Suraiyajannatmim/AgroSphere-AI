'use client';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {useState,useEffect} from 'react';
import {useQuery,useQueryClient,useInfiniteQuery} from '@tanstack/react-query';
import {MotionConfig} from 'motion/react';
import {Sprout,CloudRain,ChartNoAxesCombined,MapPin,History,Settings,Leaf,ArrowUpRight,Plus,ShieldCheck,Bell,X,Cpu,Check,Info,Download,Trash2,CheckCircle2,Activity,TriangleAlert,RefreshCw} from 'lucide-react';
import {request,download,formatTime} from '@/lib/api';
import type {Farm,Plot,Action,Case,Model,Meta,Device,NotificationItem,PaginatedCases,User} from '@/lib/types';
import {Marketplace} from './marketplace';
import {AccountAccess} from './account-access';
import {ProfileEditor} from './profile-editor';
import {SizeDialog,SizeText,type SavedPlot} from './plot-size';
import type {Size} from '@/lib/farm-size';
import {PublicPlans,Subscription} from './subscription';
import {RainSettings,AlertStatus} from './rain-alerts';
import {FarmerPro} from './farmer-pro';
import {AdminConsole} from './admin-console';
import {AgroRescue} from './agrorescue';
import {FarmerChat} from './farmer-chat';
import {DoctorStudio,CaseDetail,CaseList,CasePagination,useDoctorCapabilities,cropName} from './doctor-studio';
import {FarmDetail,FarmDirectory} from './farm-workspace';
import {FieldWatch} from './field-watch';
import {PlotWeather} from './flood-outlook';
import {FarmTools, FarmToolsNotice} from './farm-tools';
import {FarmHome} from './farm-home';
import {FarmWorkflow} from './farm-workflow';
import {FarmPrices} from './farm-prices';
import {WorkspaceDock, WorkspaceHeader, WorkspaceRail} from './farm-navigation';
import {useSession} from '@/lib/session';

const titles: Record<string, [string, string]> = {
  dashboard: ['My farm', 'আমার খামার'],
  workflow: ['Farm workflow', 'খামারের কর্মধারা'],
  agrodoctor: ['Check a crop', 'ফসল পরীক্ষা'],
  market: ['Compare selling prices', 'বিক্রির দাম তুলনা করুন'],
  agrorescue: ['Plan a sale', 'বিক্রির পরিকল্পনা'],
  'action-center': ['Farm actions', 'খামারের করণীয়'],
  farms: ['Farms and plots', 'খামার ও জমি'],
  'farm-tools': ['Farm records', 'খামারের খাতা'],
  history: ['History and alerts', 'ইতিহাস ও সতর্কতা'],
  transparency: ['Data and models', 'তথ্য ও মডেল'],
  devices: ['Future devices', 'ভবিষ্যৎ ডিভাইস'],
  settings: ['Settings', 'সেটিংস'],
};

function Badge({children,tone='green'}:{children:React.ReactNode;tone?:string}){return <span className={`badge ${tone}`}>{children}</span>}
function Source({meta}:{meta?:Meta}){if(!meta)return null;return <div className="source"><Badge tone={meta.is_simulated?'amber':'green'}>{meta.mode}</Badge><span>{meta.source_name}</span>{meta.freshness==='stale'&&<Badge tone="amber">Stale</Badge>}{meta.observed_at&&<span>Observed {meta.observed_at}</span>}</div>}
function Panel({children,className=''}:{children:React.ReactNode;className?:string}){return <section className={`panel ${className}`}>{children}</section>}
function Empty({children}:{children:React.ReactNode}){return <div className="empty"><Leaf size={28}/><p>{children}</p></div>}
function App({locale,page}:{locale:'en'|'bn';page:string}){
 const bn=locale==='bn';const t=(en:string,be:string)=>bn?be:en;const qc=useQueryClient();
 const router=useRouter();
 const {state,user,serviceError,selectedPlotId,setSelectedPlotId,plot,plots,plotsLoading,plotsFailed,refreshSession,signOut,dark,setDarkLocal}=useSession();
 const session=state==='authenticated';
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const route=page==='landing'&&session?(user?.role==='customer'?'marketplace':'dashboard'):page;
 const [active, childId, farmSection, fieldPlotId, fieldSelection]=route.split('/');
 const farmDetailId=active==='farms'?childId:undefined;
 const farmerTools=active==='farm-tools';
 const farmsQuery=useQuery({queryKey:['farms'],queryFn:()=>request<Farm[]>('/farms'),enabled:session&&user?.role==='farmer'});
 const farms=farmsQuery.data??[];
 const farm=farms.find(f=>f.id===plot?.farm_id);
 const openedFarm=farms.find(f=>f.id===farmDetailId);
 const watchedPlot=plots.find(p=>p.id===fieldPlotId&&p.farm_id===farmDetailId);
 const chatPlot=farmDetailId&&plot?.farm_id!==farmDetailId?undefined:plot;
 const {data:capabilities}=useDoctorCapabilities();
 const caseQuery=useInfiniteQuery({
  queryKey:['cases',user?.id,plot?.id],initialPageParam:0,
  queryFn:({pageParam})=>request<PaginatedCases>(`/doctor/cases?plot_id=${encodeURIComponent(plot!.id)}&offset=${pageParam}&limit=20`),
  getNextPageParam:(last)=>last.has_more?last.offset+last.limit:undefined,
  enabled:session&&user?.role==='farmer'&&!!plot,
 });
 const cases=caseQuery.data?.pages.flatMap(page=>page.items)??[];
 const casesTotal=caseQuery.data?.pages[0]?.total??0;
 const casesHasMore=caseQuery.hasNextPage;
 const casesFetching=caseQuery.isFetching;
 const onLoadMore=()=>{if(!caseQuery.isFetching)void caseQuery.fetchNextPage()};
 const {data:actions=[]}=useQuery({queryKey:['actions',plot?.id],queryFn:()=>request<Action[]>('/actions'+(plot?'?plot_id='+plot.id:'')),enabled:session});
 const {data:model}=useQuery({queryKey:['model',plot?.crop],queryFn:()=>request<Model>('/doctor/models/current?crop='+encodeURIComponent(plot?.crop||'tomato')),enabled:session&&active==='transparency'});
 const {data:notifList=[]}=useQuery<NotificationItem[]>({queryKey:['notifs-h'],queryFn:()=>request<NotificationItem[]>('/notifications?limit=20'),enabled:session,staleTime:15000,refetchInterval:30000});
 const unreadCount=(notifList as NotificationItem[]).filter(n=>!n.read).length;
 async function perform(fn:()=>Promise<unknown>,message='Saved'){setBusy(true);setError('');try{await fn();setNotice(message);await qc.invalidateQueries()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 const link=(path:string)=>`/${locale}/${path}`;
 function openPlot(destination:Plot,path:string){
  setSelectedPlotId(destination.id);
  router.push(link(path));
 }
 const [result,setResult]=useState<{saved:SavedPlot;redirect:boolean}>();
 const size=useQuery({queryKey:['farmer-size',user?.id],queryFn:()=>request<Size>('/farmer-size'),
  enabled:session&&user?.role==='farmer'&&active==='farms'&&!farmSection});
 function showSize(saved:SavedPlot,redirect=false){
  qc.setQueryData(['farmer-size',user?.id],saved.farmer_size);
  setResult({saved,redirect});
 }
 function savePlot(saved:SavedPlot,created:boolean){
  qc.setQueryData<Plot[]>(['plots'],previous=>created
   ? [...(previous??[]).filter(item=>item.id!==saved.id),saved]
   : previous?.map(item=>item.id===saved.id?saved:item));
  showSize(saved,created);
 }
 if(state==='checking')return <div className="app-shell" style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center'}}><div className="skeleton" style={{width:300,height:60,borderRadius:12}}/></div>;
 if(state==='service_error')return <div className="auth-page"><Logo/><div className="panel" style={{textAlign:'center',padding:'40px',maxWidth:500,color:'#20372c'}}><TriangleAlert size={42} style={{color:'#a24035'}}/><h2 style={{marginTop:20}}>Service unavailable</h2><p>{serviceError}</p><button className="btn primary" onClick={()=>void refreshSession()}><RefreshCw size={16}/> Retry</button></div></div>;
 if(state==='anonymous'&&page==='marketplace/auth')return <AccountAccess locale={locale} marketplace/>;
 if(state==='anonymous'&&active==='marketplace')return <div className={`app-shell ${dark?'dark':''}`}><main style={{width:'100%',maxWidth:1400,margin:'auto',padding:24}}><Marketplace locale={locale} path={page}/></main></div>;
 if(state==='anonymous')return <AccountAccess locale={locale}/>;

 const farmer=user?.role==='farmer';
 const farmerHome=farmer&&active==='dashboard';
 const demo=farmer&&!user?.email&&!user?.phone;
 const title=active==='settings'&&childId==='subscription'?t('Subscription','সাবস্ক্রিপশন'):t(...(titles[active]||titles.dashboard));
 const showPlot=farmer&&['dashboard','workflow','agrodoctor','market','agrorescue','farm-tools','action-center','history','devices'].includes(active);
 const plotCrop=plot?cropName(plot.crop,capabilities,locale):undefined;
 const intro=active==='agrodoctor'&&!route.includes('/')
   ? t('Use one clear photo of the affected leaf or produce.','আক্রান্ত পাতা বা ফল-সবজির একটি স্পষ্ট ছবি দিন।') : '';
 const plotPicker=<label className="plot-switch"><span><MapPin size={17} aria-hidden/>{t('Plot','জমি')}</span>
        <select aria-label={t('Select plot','জমি বেছে নিন')} value={selectedPlotId||''} disabled={!plots.length}
          onChange={e=>setSelectedPlotId(e.target.value)}>
          {!plots.length&&<option value="">{t('Loading plots…','জমি লোড হচ্ছে…')}</option>}
          {plots.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
       </label>;
 const plotControl=plots.length||plotsLoading
  ? plotPicker
  : <Link className="btn secondary" href={link('farms')}>{t('Set up a farm','খামার যোগ করুন')}</Link>;
 return <div className={`app-shell farmer-shell ${dark?'dark':''}`}>
  <a href="#main-content" className="skip-link">{t('Skip to main content','মূল অংশে যান')}</a>
  <WorkspaceRail locale={locale} route={route} farmer={farmer}/>
  <div className="farm-main-shell">
   <WorkspaceHeader locale={locale} route={route} farmer={farmer} demo={demo} dark={dark} unread={unreadCount}
    onTheme={()=>setDarkLocal(!dark)} onSignOut={()=>void signOut().then(()=>location.assign(`/${locale}`))}/>
   <main key={route} id="main-content" className="workspace-main farm-workspace-main workspace-page-enter">

    {active!=='marketplace'&&!farmerHome&&!farmDetailId&&<div className="farm-page-heading">
      <div><h1>{title}</h1>{intro&&<p>{intro}</p>}</div>
      {showPlot&&(active==='agrodoctor'&&plots.length?
       <details className="farm-switch-plot">
        <summary>{t('Switch farm plot','খামারের জমি বদলান')}</summary>
        {plotPicker}
       </details>:plotControl)}
    </div>}
    {error&&<div className="error" role="alert">{error}<button onClick={()=>setError('')} aria-label={t('Dismiss error','বন্ধ করুন')}><X size={19}/></button></div>}
    {notice&&<div className="notice" role="status"><CheckCircle2 size={18}/>{notice}
      <button onClick={()=>setNotice('')} aria-label={t('Dismiss notification','বার্তা বন্ধ করুন')}><X size={19}/></button></div>}
    {farmerHome&&<FarmHome locale={locale} farm={farm} plot={plot} plotCrop={plotCrop} actions={actions} plotControl={plotControl} demo={demo}
      weather={<PlotWeather key={plot?.id} locale={locale} plot={plot} farm={farm} demo={demo}
        loading={plotsLoading||farmsQuery.isPending} locationFailed={plotsFailed||farmsQuery.isError||Boolean(plot&&!farm)}
        retryLocation={()=>{void qc.invalidateQueries({queryKey:['plots']});void farmsQuery.refetch()}} busy={busy} perform={perform}/>}/>}
    {active==='dashboard'&&!farmer&&<Marketplace locale={locale} path="marketplace/browse"/>}
    {active==='workflow'&&(farmer&&user
      ? plot&&farm?<FarmWorkflow key={user.id+':'+plot.id} locale={locale} userId={user.id} farm={farm} plot={plot}/>
        : <Panel><p>{plotsLoading||farmsQuery.isPending?t('Loading plot…','জমি লোড হচ্ছে…'):t('Select or create a farm plot to start your workflow.','কর্মধারা শুরু করতে খামারের জমি বেছে নিন বা তৈরি করুন।')}</p><Link className="btn secondary" href={link('farms')}>{t('Manage farms','খামার পরিচালনা করুন')}</Link></Panel>
      : <Panel><p>{t('Farm workflow is available to farmers.','খামারের কর্মধারা কৃষক অ্যাকাউন্টে পাওয়া যায়।')}</p></Panel>)}

    {active==='agrodoctor'&&user?.role!=='farmer'&&<Panel><h2>{t('AgroDoctor is for farmer accounts','অ্যাগ্রোডক্টর কৃষক অ্যাকাউন্টের জন্য')}</h2><Link className="btn primary" href={link('marketplace')}>{t('Go to marketplace','বাজারে যান')}</Link></Panel>}
 {active==='agrodoctor'&&user?.role==='farmer'&&(page.split('/')[1]?<CaseDetail key={page.split('/')[1]} id={page.split('/')[1]} perform={perform} locale={locale}/>:<DoctorStudio onPlotSaved={showSize} key={`${plot?.id||'no-plot'}:${plot?.crop||''}`} plot={plot} plots={plots} plotsLoading={plotsLoading} farms={farms} farmStatus={farmsQuery.status} retryFarms={()=>void farmsQuery.refetch()} onSelectPlot={setSelectedPlotId} cases={cases} casesTotal={casesTotal} casesHasMore={casesHasMore} casesFetching={casesFetching} casesError={caseQuery.error?.message} onLoadMore={onLoadMore} locale={locale}/>)}
 {active==='agrorescue'&&<AgroRescue locale={locale} plot={plot}/>}
 {active==='marketplace'&&<Marketplace locale={locale} path={route}/>}
 {active==='market'&&(farmer&&plotsLoading
  ? <Panel><p role="status">{t('Loading prices for your plot…','জমির দাম লোড হচ্ছে…')}</p></Panel>
  : farmer&&plotsFailed
   ? <Panel><p role="alert">{t('Could not load your plots.','জমির তথ্য লোড করা যায়নি।')}</p>
      <button type="button" className="btn secondary" onClick={()=>void qc.invalidateQueries({queryKey:['plots']})}>{t('Retry','আবার চেষ্টা করুন')}</button></Panel>
   : <FarmPrices key={plot?.id??'no-plot'} locale={locale} plot={plot} cropName={plotCrop} demo={demo} farmer={farmer}/>)}
 {active==='action-center'&&<Panel><ActionList actions={actions} perform={perform} locale={locale}/></Panel>}
 {result&&<SizeDialog locale={locale} result={result.saved} close={()=>{
  setResult(undefined);
  if(result.redirect)openPlot(result.saved,'dashboard#plot-weather');
 }}/>}
 {active==='farms'&&farmer&&!farmSection&&<div className="row wrap" aria-live="polite">
   <span>{t('Farmer size','কৃষকের শ্রেণি')}</span>
   {size.data?<SizeText size={size.data} locale={locale}/>:size.isError?
    <button className="text-link" onClick={()=>void size.refetch()}>{t('Could not load total. Retry','মোট পাওয়া যায়নি। আবার চেষ্টা করুন')}</button>:t('Loading…','লোড হচ্ছে…')}
 </div>}
 {active==='farms'&&(
  !farmer ? <Panel><p>{t('Farm management is available to farmer accounts.','খামার পরিচালনা কৃষক অ্যাকাউন্টে পাওয়া যায়।')}</p></Panel>
  : farmsQuery.isError||plotsFailed ? <Panel><p role="alert">{t('Could not load your farms and plots.','খামার ও জমির তথ্য লোড করা যায়নি।')}</p>
    <button type="button" className="btn secondary" onClick={()=>{void farmsQuery.refetch();void qc.invalidateQueries({queryKey:['plots']})}}>{t('Retry','আবার চেষ্টা করুন')}</button></Panel>
  : farmsQuery.isPending||plotsLoading ? <p role="status">{t('Loading farms and plots…','খামার ও জমি লোড হচ্ছে…')}</p>
  : openedFarm && farmSection==='field-watch' ? watchedPlot
    ? <FieldWatch key={watchedPlot.id + ':' + (fieldSelection ?? '')} plot={watchedPlot} farm={openedFarm} locale={locale} userId={user!.id} selection={fieldSelection}/>
    : <Panel><p>{t('Plot not found','জমি পাওয়া যায়নি')}</p><Link href={link('farms/'+openedFarm.id)}>{t('Back to farm','খামারে ফিরুন')}</Link></Panel>
  : openedFarm ? <FarmDetail farm={openedFarm} plots={plots} busy={busy}
    perform={perform} locale={locale} onPlotSaved={savePlot} onPlotAction={openPlot}/>
  : farmDetailId ? <Panel><h1>{t('Farm not found','খামার পাওয়া যায়নি')}</h1>
    <Link className="farm-inline-link" href={link('farms')}>{t('Back to farms and plots','খামার ও জমির তালিকায় ফিরুন')}</Link></Panel>
  : <FarmDirectory farms={farms} plots={plots} busy={busy} perform={perform} locale={locale} onPlotSaved={savePlot}/>)}
 {farmerTools&&user?.role==='farmer'&&<FarmTools key={plot?.id} locale={locale} plot={plot} userId={user.id} actions={actions}/>}
 {farmerTools&&user?.role!=='farmer'&&<Panel>{t('Farm tools are available to farmer accounts.','খামারের কাজ কৃষক অ্যাকাউন্টে পাওয়া যায়।')}</Panel>}
 {active==='dashboard'&&user?.role==='farmer'&&plot&&<FarmToolsNotice locale={locale} plotId={plot.id} userId={user.id}/>}
 {active==='history'&&<><HistoryView farmer={farmer} cases={cases} locale={locale} perform={perform}/><CasePagination total={casesTotal} shown={cases.length} hasMore={casesHasMore} pending={casesFetching} onLoadMore={onLoadMore}/>{caseQuery.error&&<p className="error" role="alert">{caseQuery.error.message}</p>}</>}
 {active==='transparency'&&<Transparency model={model}/>}
 {active==='devices'&&<Devices plot={plot} perform={perform}/>}
 {active==='settings'&&(childId==='profile'&&user
  ? <ProfileEditor key={user.id} locale={locale} userId={user.id}/>
  : childId==='subscription'&&user&&(user.role==='customer'||(farmer&&farmSection==='plans'))
  ? <Subscription key={user.id} locale={locale} role={user.role} userId={user.id}/>
  : childId==='subscription'&&farmer&&user
  ? <FarmerPro key={user.id} locale={locale} userId={user.id}/>
  : <><Link className="btn secondary" href={link('settings/profile')}>{t('Edit profile','প্রোফাইল বদলান')}</Link>
    <Link className="btn secondary" href={link('plans')}>{t('Subscription plans','সাবস্ক্রিপশন প্ল্যান')}</Link>
    {farmer&&<Link className="btn secondary" href={link('settings/subscription')}>{t('Farmer Pro · Free','ফার্মার প্রো · বিনামূল্যে')}</Link>}
    <SettingsView locale={locale} dark={dark} setDark={setDarkLocal} user={user} perform={perform}/>
    {farmer&&<RainSettings locale={locale}/>}</>)}
    </main>
  </div>
  <WorkspaceDock locale={locale} route={route} farmer={farmer}/>
  {session&&user?.role==='farmer'&&<FarmerChat locale={locale} userId={user.id}
   caseId={active==='agrodoctor'?route.split('/')[1]:undefined}
   plotId={active==='agrodoctor'&&childId?undefined:chatPlot?.id}
   plotName={active==='agrodoctor'&&childId?undefined:chatPlot?.name}/>}</div>
}
function Logo(){return <div className="logo"><span><Sprout size={25}/></span><div>ZYNTRIX<small>AGROSPHERE <b>AI</b></small></div></div>}
type Perform=(fn:()=>Promise<unknown>,message?:string)=>Promise<void>;
function ActionList({actions,perform,locale}:{actions:Action[];perform:Perform;locale:'en'|'bn'}) {
 const t=(en:string,bn:string)=>locale==='bn'?bn:en;
 if(!actions.length)return <Empty>{t('No actions yet.','এখন কোনো কাজ নেই।')}</Empty>;
 return <div className="actions">{actions.map(action=>{
   const done=action.status==='done';
   const waiting=action.status==='snoozed';
   const update=(status:string,message:string)=>perform(()=>request(`/actions/${action.id}`,{
    method:'PATCH',body:JSON.stringify({status}),
   }),message);
   return <div className={`action-row ${action.status}`} key={action.id}>
    <button className="check-button" aria-label={t(done?`Reopen ${action.title}`:`Complete ${action.title}`,done?'আবার খুলুন':'সম্পন্ন করুন')}
      title={t(done?'Reopen action':'Complete action',done?'আবার খুলুন':'সম্পন্ন করুন')}
      onClick={()=>update(done?'open':'done',t('Action updated','কাজ হালনাগাদ হয়েছে'))}>{done&&<Check size={17}/>}</button>
    <div><strong>{action.title}</strong><p>{action.reason}</p><Source meta={action.meta}/></div>
    <button className="btn secondary" disabled={waiting} onClick={()=>update('snoozed',t('Saved for later','পরে করার জন্য রাখা হয়েছে'))}>
      {waiting?t('Saved for later','পরে রাখা হয়েছে'):t('Later','পরে')}
    </button>
   </div>;
 })}</div>;
}

function HistoryView({cases,locale,perform,farmer}:{farmer:boolean;cases:Case[];locale:'en'|'bn';perform:Perform}) {
 const t=(en:string,bn:string)=>locale==='bn'?bn:en;
 const history=useQuery({queryKey:['history'],queryFn:()=>request<{id:string;event:string;created_at:string}[]>('/history')});
 const notifications=useQuery({queryKey:['notifications'],queryFn:()=>request<(NotificationItem & {
  title_bn?:string; delivery?:string; farm_id?:string; field_watch_plot?:string; field_watch_observation?:string; field_watch_report?:string;
 })[]>('/notifications'),refetchInterval:30000});
 return <>
  {farmer&&<RainSettings locale={locale}/>}
  <Panel><h2>{t('Screening history','আগের ফসল পরীক্ষা')}</h2><CaseList cases={cases} locale={locale}/></Panel>
  <div className="two-grid">
   <Panel><h2>{t('In-app notifications','অ্যাপের বার্তা')}</h2>
    {notifications.isPending?<p role="status">{t('Loading notifications…','বার্তা লোড হচ্ছে…')}</p>:
     notifications.isError?<p role="alert">{t('Could not load notifications.','বার্তা লোড করা যায়নি।')}</p>:
     notifications.data.length?notifications.data.map(note=><div className="timeline-row" key={note.id}>
      <Bell size={19} aria-hidden/>{note.field_watch_plot && note.farm_id
        ? <Link className="text-link" href={'/'+locale+'/farms/'+note.farm_id+'/field-watch/'+note.field_watch_plot+
          '/'+(note.field_watch_observation ?? note.field_watch_report)}>
          {note.field_watch_observation
            ? t('Vegetation declined. Check the highlighted area.','গাছের সবুজভাব কমেছে। চিহ্নিত অংশটি পরীক্ষা করুন।')
            : t('Weekly Field Watch report','জমির সাপ্তাহিক প্রতিবেদন')}
        </Link> : <span>{locale==='bn'&&note.title_bn?note.title_bn:note.title}
          {note.delivery&&<AlertStatus locale={locale} delivery={note.delivery}/>}</span>}
      <button className="text-link" disabled={note.read} onClick={()=>perform(()=>request(`/notifications/${note.id}`,{method:'PATCH'}),t('Marked read','পঠিত হিসেবে রাখা হয়েছে'))}>
       {note.read?t('Read','পঠিত'):t('Mark read','পঠিত করুন')}</button>
     </div>):<p>{t('No notifications yet.','এখন কোনো বার্তা নেই।')}</p>}
   </Panel>
   <Panel><h2>{t('Activity timeline','কাজের ইতিহাস')}</h2>
    {history.isPending?<p role="status">{t('Loading activity…','কাজের ইতিহাস লোড হচ্ছে…')}</p>:
     history.isError?<p role="alert">{t('Could not load activity.','কাজের ইতিহাস লোড করা যায়নি।')}</p>:
     history.data.length?history.data.map(event=><div key={event.id} className="timeline-row">
      <Activity size={19} aria-hidden/><div><strong>{event.event.replaceAll('.',' · ')}</strong><small>{formatTime(event.created_at,locale)}</small></div>
     </div>):<p>{t('Your saved activity will appear here.','সংরক্ষিত কাজ এখানে দেখা যাবে।')}</p>}
   </Panel>
  </div>
 </>;
}

function Transparency({model}:{model?:Model}){const vision=model?.model_id==='groq-vision';return <><div className="metrics-grid"><Panel><ShieldCheck size={26}/><h3>AgroDoctor model</h3><Badge tone="amber">{vision?'Groq vision · photo screening':model?.available?'Trained · not field-validated':'No trained model installed'}</Badge><p>Version: {model?.version||'Loading'}</p>{vision?<p>Assesses visible symptoms on leaves and produce. The cause can remain uncertain.</p>:<p>Supported disease labels: {model?.labels.length?model.labels.join(', '):'None in abstaining demo mode'}</p>}<p>Validation metrics: {model?.metrics?JSON.stringify(model.metrics):'Unavailable. No accuracy claims.'}</p></Panel><Panel><CloudRain size={26}/><h3>Weather & flood</h3><Badge tone="amber">Scenario or explicit live request</Badge><p>Open-Meteo adapter requires consented coordinates. Failed live requests show unavailable, with no silent simulated fallback.</p><p>Official FFWC feed is not connected. Rain rules are illustrative preparedness thresholds.</p></Panel><Panel><ChartNoAxesCombined size={26}/><h3>Market evidence</h3><Badge tone="amber">Samples or private imports</Badge><p>Initial ৳42 and ৳46 observations are synthetic examples dated 15 November 2026.</p><p>CSV imports retain original dates and declared sources. Forecasting is disabled.</p></Panel></div><Panel><span className="eyebrow">MODEL CARD · LIMITATIONS</span><h2>We show the boundaries, too.</h2>{(model?.limitations||[]).map(l=><div key={l} className="advice"><Info size={17}/>{l}</div>)}{!vision&&<p>PlantVillage is a candidate controlled-image dataset. Its Hugging Face card declares CC BY-SA 3.0; training requires a verified manifest, source grouping, permission and held-out evaluation. Controlled-image results would not demonstrate field readiness.</p>}<div className="row wrap"><a className="btn secondary" href={vision?model.source_url:"https://huggingface.co/datasets/mohanty/PlantVillage"} target="_blank" rel="noreferrer">{vision?'Groq vision documentation':'Dataset card'} <ArrowUpRight size={15}/></a><a className="btn secondary" href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">Weather documentation <ArrowUpRight size={15}/></a></div></Panel><Panel><h3>Safety & privacy</h3><p>Photos are stored privately and re-encoded to remove metadata. Cases are only accessible to their owner. Training reuse consent defaults to off. You can export your records, delete individual cases, or delete your workspace in Settings. This prototype has not received independent security, agronomic or translation review.</p></Panel></>}
function Devices({plot,perform}:{plot?:Plot;perform:Perform}){const {data:devices=[]}=useQuery({queryKey:['devices'],queryFn:()=>request<Device[]>('/devices')});const [credential,setCredential]=useState<{id:string;key:string;plot_id:string}>();return <><Panel className="device-intro"><Cpu size={38}/><div><Badge tone="neutral">HARDWARE LATER</Badge><h2>A stable bridge to future sensors.</h2><p>There are no physical sensors connected. Register a virtual device and send a signed simulation through the same authenticated endpoint intended for ESP32.</p></div></Panel><div className="two-grid"><Panel><h3>Virtual device test</h3><p>Selected plot: {plot?.name}</p><button className="btn primary" disabled={!plot} onClick={()=>perform(async()=>setCredential(await request('/devices',{method:'POST',body:JSON.stringify({name:'Virtual ESP32',plot_id:plot!.id})})),'Device registered; credential is visible only in this session')}><Plus size={17}/>Register virtual device</button>{credential&&<><p className="helper">The device credential is held only in this page’s memory. Production provisioning must store it securely on the device.</p><button className="btn secondary" onClick={()=>perform(()=>request('/device/readings',{method:'POST',headers:{'X-Device-Key':credential.key},body:JSON.stringify({schema_version:'1.0',event_id:`virtual-${Date.now()}`,device_id:credential.id,plot_id:credential.plot_id,timestamp:new Date().toISOString(),source_type:'simulator',measurements:{soil_moisture_adc:2150,air_temperature_c:29.1,relative_humidity_pct:76.2},calibration_id:null})}),'Simulated event persisted through authenticated ingestion')}><Activity size={17}/>Send simulated reading</button></>}</Panel><Panel><h3>Calibration comes first.</h3><p>Raw ADC values stay raw. They are never displayed as moisture percentages or volumetric water content without a soil-specific calibration.</p><p>Remaining field work: wiring, device provisioning, calibration, TLS connectivity, enclosure, power and field validation.</p></Panel></div>{devices.map(d=><Panel key={d.id}><div className="row between"><h3>{d.name}</h3><Badge tone="amber">{d.status}</Badge></div><small>Device ID: {d.id}</small>{d.last_reading&&<><p>Source: {d.last_reading.source_type}</p><div className="reading-grid">{Object.entries(d.last_reading.measurements).filter(([,v])=>v!==null).map(([k,v])=><div key={k}><small>{k.replaceAll('_',' ')}</small><strong>{v}</strong></div>)}</div><p className="helper">{d.last_reading.quality_flags.join(' · ')}</p></>}</Panel>)}</>}
function SettingsView({locale,dark,setDark,user,perform}:{locale:string;dark:boolean;setDark:(v:boolean)=>void;user:User|null;perform:Perform}){
 const t=(en:string,bn:string)=>locale==='bn'?bn:en;
 const [consent,setConsent]=useState(()=>user?.preferences?.retraining_consent??false);
 const [lang,setLang]=useState(locale);
 const [confirm,setConfirm]=useState('');
 // Keep consent in sync if user preferences load after mount
 useEffect(()=>{if(user?.preferences)setConsent(user.preferences.retraining_consent)},[user?.preferences]);
 return <div className="two-grid"><Panel><h2>{t('Your preferences','আপনার পছন্দ')}</h2><label>{t('Language','ভাষা')}<select value={lang} onChange={e=>setLang(e.target.value as 'en'|'bn')}><option value="en">English</option><option value="bn">বাংলা</option></select></label><label>{t('Appearance','থিম')}<select value={dark?'dark':'light'} onChange={e=>setDark(e.target.value==='dark')}><option value="light">{t('Light','হালকা')}</option><option value="dark">{t('Dark','গাঢ়')}</option></select></label><label className="checkbox-label"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{t('Allow future consideration of my images for retraining (requires additional review)','মডেল প্রশিক্ষণের জন্য আমার ছবি ভবিষ্যতে পর্যালোচনার অনুমতি দিন')}</label><button className="btn primary" onClick={()=>perform(async()=>{await request('/me',{method:'PATCH',body:JSON.stringify({language:lang,theme:dark?'dark':'light',retraining_consent:consent})});if(lang!==locale)location.href=`/${lang}/settings`},'Preferences saved')}>{t('Save preferences','পছন্দ সংরক্ষণ করুন')}</button><p className="helper">{t('Money: BDT · Rain: mm · Display time: Asia/Dhaka. Notifications stay inside the app.','টাকা, বৃষ্টির পরিমাণ মিলিমিটারে ও বাংলাদেশের সময় দেখানো হয়।')}</p></Panel><Panel><h2>{t('Your data, your control.','আপনার তথ্য')}</h2><p>{t('Download your private records as JSON. Photo binaries are available through private case endpoints.','আপনার ব্যক্তিগত রেকর্ড JSON ফাইলে ডাউনলোড করুন।')}</p><button className="btn secondary" onClick={()=>perform(()=>download('/me/export','agrosphere-export.json'),'Data exported')}><Download size={16}/>{t('Export workspace','রেকর্ড ডাউনলোড করুন')}</button><hr/>{process.env.NEXT_PUBLIC_DEPLOYMENT_TIER==='cloud_demo'&&<details className="soil-details"><summary>{t('Cloud storage & service limits','ক্লাউড সেবার সীমা')}</summary><p>{t('This hosted demo uses limited cloud storage and database resources. Export important records.','অনলাইন ডেমোর ক্লাউড স্টোরেজ ও ডেটাবেসের সীমা আছে। প্রয়োজনীয় রেকর্ড ডাউনলোড করুন।')}</p></details>}<h3>{t('Delete this workspace','খামারের তথ্য মুছুন')}</h3><p>{t('This permanently removes records, device readings, session and stored photos.','রেকর্ড, ডিভাইসের তথ্য, সেশন ও ছবি স্থায়ীভাবে মুছে যাবে।')}</p><label>{t('Type DELETE to enable deletion','মুছতে DELETE লিখুন')}<input value={confirm} onChange={e=>setConfirm(e.target.value)}/></label><button className="btn danger" disabled={confirm!=='DELETE'} onClick={()=>perform(async()=>{await request('/me',{method:'DELETE'});localStorage.removeItem('agrosphere-token');location.href=`/${locale}`})}><Trash2 size={16}/>{t('Delete my workspace','খামারের তথ্য মুছুন')}</button></Panel></div>}
function WorkspaceEntry(props:{locale:'en'|'bn';page:string}){
 const {state,user}=useSession();
 if(props.page==='plans')return <PublicPlans locale={props.locale} role={user?.role}/>;
 if(props.page==='admin'||props.page.startsWith('admin/')||(props.page==='landing'&&state==='authenticated'&&user?.role==='admin')){
  return <AdminConsole locale={props.locale} section={props.page.split('/')[1]}/>;
 }
 return <App {...props}/>;
}
export default function Workspace(props:{locale:'en'|'bn';page:string}){return <MotionConfig reducedMotion="user"><WorkspaceEntry {...props}/></MotionConfig>}
