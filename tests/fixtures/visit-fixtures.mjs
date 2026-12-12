export const visitFixture={title:'합성 방문 기록',subject:'DEMO-001',access:'full',visits:[
 {id:'visit-a',day:'2026-12-01',kind:'consultation',measurements:[{kind:'temperature',state:'recorded',value:365},{kind:'pulse',state:'missing',value:null}]},
 {id:'visit-b',day:'2026-12-08',kind:'followup',measurements:[{kind:'weight',state:'recorded',value:720},{kind:'pulse',state:'withheld',value:null}]}
 ],appointments:[
 {id:'appointment-a',day:'2026-12-01',time:'10:00',kind:'consultation',state:'completed',visitId:'visit-a'},
 {id:'appointment-b',day:'2026-12-08',time:'09:30',kind:'followup',state:'completed',visitId:'visit-b'},
 {id:'appointment-c',day:'2026-12-15',time:'11:00',kind:'screening',state:'scheduled',visitId:null},
 {id:'appointment-d',day:'2026-12-10',time:'14:00',kind:'followup',state:'cancelled',visitId:null}
 ]};
export const emptyVisits={...visitFixture,visits:[],appointments:[]};
export const restrictedVisits={...visitFixture,access:'restricted',visits:visitFixture.visits.map(v=>({...v,measurements:v.measurements.map(m=>m.state==='recorded'?{kind:m.kind,state:'withheld',value:null}:m)}))};
