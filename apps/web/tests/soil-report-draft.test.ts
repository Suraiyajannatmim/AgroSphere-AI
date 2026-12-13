import {describe,it,expect} from 'vitest';
import {reportDraft,type ReportReading} from '../src/lib/soil-report-draft';
const row=(analyte:string,value:string,unit:string):ReportReading=>({analyte,value,unit,label:analyte,method:'lab method',interpretation:''});
describe('reviewed report draft',()=>{
 it('copies only explicit compatible values',()=>{const result=reportDraft([row('pH','6.5',''),row('phosphorus','8.5','mg/kg'),row('potassium','0.2','cmol/kg'),row('nitrogen','0.1','%')]);expect(result.values).toEqual({ph:'6.5',phosphorus_mg_kg:'8.5'});expect(result.note).toContain('phosphorus: lab method');});
 it('does not copy duplicates, ranges, guessed units or impossible values',()=>{expect(reportDraft([row('pH','15',''),row('phosphorus','5-9','mg/kg'),row('potassium','10','mg/kg'),row('potassium','20','mg/kg'),row('nitrogen','3','')]).values).toEqual({});});
});
