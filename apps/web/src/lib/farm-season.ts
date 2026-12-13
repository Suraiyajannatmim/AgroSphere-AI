import type {FarmToolData} from '../components/farm-tools-data';
function dateValue(value:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?date.getTime():null;
}
export function scheduleDates(start:string,end:string,interval:number):string[]|null {
  const first=dateValue(start),last=dateValue(end);
  if(first===null||last===null||last<first||!Number.isInteger(interval)||interval<1||interval>90)return null;
  const step=interval*86400000;
  const count=Math.floor((last-first)/step)+1;
  if(count>24 || last-first>366*86400000)return null;
  return Array.from({length:count},(_,i)=>new Date(first+i*step).toISOString().slice(0,10));
}
type Cell=string|number;
export function safeCsv(rows:Cell[][]) {
  return '\uFEFF'+rows.map(row=>row.map(value=>{
    let s=String(value);
    // Neutralize formulas in all user-controlled text, including leading whitespace.
    if(typeof value==='string'&&(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }).join(',')).join('\r\n')+'\r\n';
}
export function farmMetrics(data:FarmToolData) {
  const totalStored=data.storage.reduce((sum,b)=>sum+Number(b.quantity_kg),0);
  const remaining=data.storage.reduce((sum,b)=>sum+Number(b.remaining_kg),0);
  const loss=data.storage.reduce((sum,b)=>sum+Number(b.loss_kg),0);
  return {expenses:Number(data.summary.expenses_bdt),receipts:Number(data.summary.receipts_bdt),
    margin:Number(data.summary.margin_bdt),totalStored,remaining,loss,lossPct:totalStored>0?loss/totalStored*100:null,
    due:data.reminders.filter(r=>r.due_on<=data.today).length};
}
export function performanceCsv(data:FarmToolData) {
  const m=farmMetrics(data);
  const rows:Cell[][]=[['AgroSphere plot report',data.plot_name],['As of',data.today],['Crop',data.calendar.crop],
    ['Planting date',data.planting_date||''],['Coverage','All recorded entries for this plot; not a season-filtered report'],
    ['Receipts BDT',m.receipts],['Expenses BDT',m.expenses],['Cash margin BDT',m.margin],
    ['Stored kg',m.totalStored],['Remaining kg',m.remaining],['Recorded loss kg',m.loss],
    [],['Ledger date','Type','Category','Description','Amount BDT'],
    ...data.ledger.map(r=>[r.date,r.kind,r.category,r.label,Number(r.amount_bdt)]),
    [],['Reminder date','Task'],...data.reminders.map(r=>[r.due_on,r.label]),
    [],['Storage batch','Harvest date','Stored date','Initial kg','Remaining kg','Loss kg'],
    ...data.storage.map(b=>[b.label,b.harvested_on,b.stored_on,Number(b.quantity_kg),b.remaining_kg,b.loss_kg])];
  return safeCsv(rows);
}
