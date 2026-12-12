export const civicFixture={title:'합성 시민 서비스 신청',reference:'DEMO-201',access:'editable',state:'draft',category:null,channel:null,documents:[{id:'form',state:'ready'},{id:'proof',state:'missing'},{id:'consent',state:'missing'}]};
export const correctionCivic={...civicFixture,reference:'DEMO-202',state:'correction',category:'facility',channel:'online',documents:[{id:'form',state:'ready'},{id:'proof',state:'correction'},{id:'consent',state:'ready'}]};
export const restrictedCivic={...correctionCivic,reference:'DEMO-203',access:'read-only'};
export const completedCivic={...correctionCivic,reference:'DEMO-204',access:'read-only',state:'completed',documents:correctionCivic.documents.map(x=>({...x,state:'ready'}))};
