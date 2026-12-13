export type ReportReading={analyte:string;label:string;value:string;unit:string;method:string;interpretation:string};
const definitions:Record<string,{field:string;unit:string;max:number;min:number}>={
 pH:{field:'ph',unit:'',max:14,min:0.01},
 nitrogen:{field:'nitrogen_mg_kg',unit:'mg/kg',max:100000,min:0},
 phosphorus:{field:'phosphorus_mg_kg',unit:'mg/kg',max:100000,min:0},
 potassium:{field:'potassium_mg_kg',unit:'mg/kg',max:100000,min:0},
 organic_carbon:{field:'organic_carbon_pct',unit:'%',max:100,min:0},
 electrical_conductivity:{field:'ec_ds_m',unit:'ds/m',max:100,min:0},
};
// Copy only unambiguous single values in the exact units of the record form.
// No conversion, inference of available N, or interpretation of ranges.
export function reportDraft(readings:ReportReading[]){
 const values:Record<string,string>={};const notes:string[]=[];
 for(const row of readings){
  const d=definitions[row.analyte];if(!d||readings.filter(r=>r.analyte===row.analyte).length!==1)continue;
  const unit=row.unit.trim().toLowerCase().replace(/\s+/g,'');
  const value=row.value.trim();
  if(unit!==d.unit||!/^\d+(?:\.\d+)?$/.test(value))continue;
  const n=Number(value);if(!Number.isFinite(n)||n<d.min||n>d.max)continue;
  values[d.field]=value;
  if(row.method.trim())notes.push(row.label+': '+row.method);
 }
 return {values,note:notes.join('; ').slice(0,500)};
}
