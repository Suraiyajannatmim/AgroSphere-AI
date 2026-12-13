import {describe,it,expect} from 'vitest';
import {scheduleDates,safeCsv,farmMetrics,performanceCsv} from '../src/lib/farm-season';
import type {FarmToolData} from '../src/components/farm-tools-data';
describe('season tasks',()=>{
  it('generates dates across months and leap years',()=>expect(scheduleDates('2028-02-28','2028-03-02',2)).toEqual(['2028-02-28','2028-03-01']));
  it('rejects invalid dates, unbounded schedules and invalid intervals',()=>{
    expect(scheduleDates('2026-02-30','2026-03-03',1)).toBeNull();
    expect(scheduleDates('2026-01-01','2026-02-01',1)).toBeNull();
    expect(scheduleDates('2026-01-01','2026-01-02',0)).toBeNull();
    expect(scheduleDates('2026-01-02','2026-01-01',1)).toBeNull();
  });
});
describe('private plot reporting',()=>{
  const data={today:'2026-12-08',plot_name:'=test',planting_date:null,calendar:{crop:'rice'},summary:{receipts_bdt:'300',expenses_bdt:'500',margin_bdt:'-200'},storage:[{label:'grain',harvested_on:'2026-12-01',stored_on:'2026-12-02',quantity_kg:'50',remaining_kg:35,loss_kg:5}],ledger:[],reminders:[{label:'check',due_on:'2026-12-08'}]} as unknown as FarmToolData;
  it('uses weighted loss and recorded margin',()=>expect(farmMetrics(data)).toMatchObject({margin:-200,lossPct:10,remaining:35,due:1}));
  it('protects against spreadsheet formula injection and escapes quotes',()=>expect(safeCsv([[' =1','a"b',-2]])).toBe('\uFEFF"\' =1","a""b","-2"\r\n'));
  it('exports an honest snapshot with private labels escaped',()=>{const csv=performanceCsv(data);expect(csv).toContain('"\'=test"');expect(csv).toContain('"Cash margin BDT","-200"');expect(csv).toContain('not a season-filtered report');});
});
