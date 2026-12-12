export const assessmentFixture={title:'웹 접근성 기초 평가',course:'합성 LMS 과정',duration:180,elapsed:30,attempt:1,maxAttempts:2,state:'draft',questions:[
 {id:'q1',prompt:'키보드로 조작하는 기본 버튼 요소는?',points:40,options:[{id:'a',label:'button'},{id:'b',label:'span'},{id:'c',label:'div'}],correct:'a',explanation:'button은 기본 키보드 및 의미를 제공합니다.'},
 {id:'q2',prompt:'의미 있는 이미지에 제공해야 하는 정보는?',points:30,options:[{id:'a',label:'무조건 빈 대체 텍스트'},{id:'b',label:'맥락에 맞는 대체 텍스트'}],correct:'b',explanation:'의미와 기능을 전달하는 대체 텍스트가 필요합니다.'},
 {id:'q3',prompt:'오류 상태는 색상만으로 표현해도 충분한가?',points:30,options:[{id:'a',label:'그렇다'},{id:'b',label:'아니다'}],correct:'b',explanation:'오류는 텍스트 또는 다른 단서도 제공해야 합니다.'}
 ],answers:[{questionId:'q1',optionId:'a'}]};
export const expiredAssessment={...assessmentFixture,state:'expired',elapsed:180};
export const submittedAssessment={...assessmentFixture,state:'submitted',answers:[...assessmentFixture.answers,{questionId:'q2',optionId:'a'}]};
