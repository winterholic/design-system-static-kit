export const applicantFixture={title:'합성 지원자 평가',access:'full',applicants:[
 {id:'DEMO-101',stage:'interview',reviews:[{criterion:'implementation',state:'recorded',rating:'demonstrated'},{criterion:'testing',state:'recorded',rating:'partial'},{criterion:'documentation',state:'pending',rating:null}]},
 {id:'DEMO-102',stage:'screening',reviews:[{criterion:'implementation',state:'recorded',rating:'partial'},{criterion:'testing',state:'withheld',rating:null},{criterion:'documentation',state:'recorded',rating:'demonstrated'}]},
 {id:'DEMO-103',stage:'rejected',reviews:[{criterion:'implementation',state:'recorded',rating:'notDemonstrated'},{criterion:'testing',state:'pending',rating:null},{criterion:'documentation',state:'pending',rating:null}]}
 ],interviews:[{id:'meet-a',applicantId:'DEMO-101',day:'2026-12-15',time:'10:00',state:'scheduled'},{id:'meet-b',applicantId:'DEMO-103',day:'2026-12-09',time:'14:00',state:'completed'},{id:'meet-c',applicantId:'DEMO-102',day:'2026-12-10',time:'11:00',state:'cancelled'}]};
export const restrictedApplicants={...applicantFixture,access:'restricted',applicants:applicantFixture.applicants.map(a=>({...a,reviews:a.reviews.map(r=>r.state==='recorded'?{criterion:r.criterion,state:'withheld',rating:null}:r)}))};
export const emptyApplicants={...applicantFixture,applicants:[],interviews:[]};
