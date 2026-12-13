export const MODES=Object.freeze(['light','dark']);
export const SPECIMEN_WIDTHS=Object.freeze([1440,1024,390]);
export const BOARD_WIDTHS=Object.freeze([1440,390]);
export function auditCases(specimens,boards){
 const spec=specimens.flatMap(s=>MODES.map(mode=>({key:'specimen--'+s.id.replace(':','--')+'--'+mode,id:s.id,kind:'specimen',request:{version:1,id:s.id,mode},widths:SPECIMEN_WIDTHS})));
 const board=boards.flatMap(b=>MODES.flatMap(mode=>['columns','stack'].map(layout=>({key:'board--'+b.id+'--'+mode+'--'+layout,id:b.id,kind:'board',request:{version:1,mode,layout,items:[...b.items]},widths:BOARD_WIDTHS}))));
 const cases=[...spec,...board];
 if(new Set(cases.map(c=>c.key)).size!==cases.length||cases.some(c=>!/^[a-z0-9-]+$/.test(c.key)))throw Error('Invalid case keys');
 return cases;
}
export function summarize(cases,rows){
 const actual=new Map(rows.map(r=>[r.key,r]));
 const missing=cases.filter(c=>!actual.has(c.key)).map(c=>c.key);
 const invalid=cases.filter(c=>{const r=actual.get(c.key);return r&&(!r.replay||r.status!=='rendered'||r.runtimeErrors.length||r.widths.length!==c.widths.length||c.widths.some(w=>!r.widths.some(s=>s.width===w&&s.dom?.contentLength>0&&s.screenshot)))}).map(c=>c.key);
 const widths=rows.flatMap(r=>r.widths??[]);
 const errors=widths.flatMap(w=>w.scan?.findings??[]).filter(f=>!f.exempt&&f.severity==='error').length;
 return {complete:missing.length===0&&invalid.length===0&&rows.length===cases.length&&actual.size===cases.length,planned:cases.length,rendered:rows.filter(r=>r.status==='rendered').length,measurements:widths.length,missing,invalid,layoutErrors:errors,overflow:widths.filter(w=>w.dom?.overflow>1).length,emptyScans:widths.filter(w=>!Object.values(w.scan?.scanned??{}).some(x=>x>0)).length,unnamedControls:widths.reduce((n,w)=>n+(w.dom?.unnamedControls??0),0),boardBoundaryFailures:widths.filter(w=>w.board&&!w.board.valid).length};
}
