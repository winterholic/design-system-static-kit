// Review actual residual findings as well as regressions. No change to the gate.
export function residualErrors(rows){
 return rows.flatMap(row=>(row.widths??[]).flatMap(({width,scan})=>(scan.findings??[]).filter(f=>!f.exempt&&f.severity==='error').map(f=>({
  id:row.id,templateId:row.templateId,request:row.request,mode:row.mode,width,code:f.code,role:f.role,locator:f.locator,text:f.text,evidence:f.evidence,
  screenshots:{before:row.id+'-'+width+'-before.png',after:row.id+'-'+width+'-after.png'}
 }))));
}
export function reviewWidths(row,diff){
 const widths=new Set(residualErrors([row]).map(f=>f.width));
 for(const f of [...diff.regressions,...diff.worsened])widths.add(f.width);
 if(row.runtimeErrors?.length||diff.statusChanges?.length)for(const w of row.widths??[])widths.add(w.width);
 return [...widths].filter(w=>(row.widths??[]).some(x=>x.width===w)).sort((a,b)=>b-a);
}
