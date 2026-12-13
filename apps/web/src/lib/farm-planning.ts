// Pure helpers: no network, storage or account mutation.
export function harvestForecast(kg: string, price: string, cost: string, margin: string) {
  const inputs = [kg, price, cost];
  const numbers = inputs.map(Number);
  const current = Number(margin);
  if (inputs.some(v => !v.trim()) || !margin.trim() || !Number.isFinite(current) ||
      numbers.some((v,i) => !Number.isFinite(v) || v < 0 || v > [1e6,1e6,1e9][i])) return null;
  const [weight, unitPrice, remainingCost] = numbers;
  const sales = Math.round(weight * unitPrice * 100) / 100;
  return {sales, margin: Math.round((current + sales - remainingCost) * 100) / 100};
}
type Reminder = {id:string; label:string; due_on:string};
const esc = (s:string) => s.replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
function fold(line:string) {
  const enc = new TextEncoder();
  let result = '', part = '', size = 0;
  for (const char of line) {
    const bytes = enc.encode(char).length;
    if (size + bytes > 75) {result += part + '\r\n'; part = ' '; size = 1;}
    part += char; size += bytes;
  }
  return result + part;
}
export function reminderCalendar(reminders: Reminder[], timestamp: Date = new Date()) {
  const stamp=timestamp.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//AgroSphere//Farm reminders//EN','CALSCALE:GREGORIAN'];
  for (const r of reminders) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(r.due_on)) continue;
    const date = new Date(r.due_on+'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==r.due_on) continue;
    lines.push('BEGIN:VEVENT','UID:'+esc(r.id)+'@agrosphere','DTSTAMP:'+stamp,
      'DTSTART;VALUE=DATE:'+r.due_on.replace(/-/g,''),'SUMMARY:'+esc(r.label),'END:VEVENT');
  }
  return [...lines,'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
}
