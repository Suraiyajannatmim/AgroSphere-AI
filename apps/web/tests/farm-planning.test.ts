import {describe,it,expect} from 'vitest';
import {harvestForecast,reminderCalendar} from '../src/lib/farm-planning';
describe('harvest projection',()=>{
  it('accounts for existing cash margin and remaining costs',()=>expect(harvestForecast('100','35','500','-1000')).toEqual({sales:3500,margin:2000}));
  it('allows zero and losses',()=>expect(harvestForecast('0','35','100','0')).toEqual({sales:0,margin:-100}));
  it('rejects missing, negative, infinite and out of range inputs',()=>{
    for(const kg of ['','-1','Infinity','1000001']) expect(harvestForecast(kg,'20','0','0')).toBeNull();
    expect(harvestForecast('1','2','0','NaN')).toBeNull();
  });
});
describe('calendar export',()=>{
  const date=new Date('2026-12-08T00:00:00Z');
  it('preserves the all-day date and escapes calendar content',()=>{
    const result=reminderCalendar([{id:'abc',label:'Water, check; beds\nEND:VEVENT',due_on:'2026-12-09'}],date);
    expect(result).toContain('DTSTART;VALUE=DATE:20261209');
    expect(result).toContain('SUMMARY:Water\\, check\\; beds\\nEND:VEVENT');
    expect(result.match(/\r\nEND:VEVENT\r\n/g)).toHaveLength(1);
  });
  it('skips invalid dates and folds long Bengali lines by byte length',()=>{
    const result=reminderCalendar([{id:'bad',label:'bad',due_on:'2026-02-30'},{id:'good',label:'ফসল পরীক্ষা '.repeat(20),due_on:'2026-12-09'}],date);
    expect(result).not.toContain('UID:bad');
    expect(result.split('\r\n').every(line=>new TextEncoder().encode(line).length<=75)).toBe(true);
    expect(result.replace(/\r\n /g,'')).toContain('SUMMARY:'+'ফসল পরীক্ষা '.repeat(20));
  });
});
