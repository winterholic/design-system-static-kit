import {assessmentFixture,expiredAssessment,submittedAssessment} from './assessment-presets.mjs';
import {visitFixture,emptyVisits,restrictedVisits} from './visit-presets.mjs';
import {applicantFixture,restrictedApplicants,emptyApplicants} from './applicant-presets.mjs';
import {civicFixture,correctionCivic,restrictedCivic,completedCivic} from './civic-presets.mjs';
/** @type {Array<[string, 'assessment'|'visit'|'applicant'|'civic', string, string, object]>} */
const cases=[
 ["assessment","assessment","학습 평가","응답 초안과 재시험",assessmentFixture],
 ["assessment-expired","assessment","시간 종료 평가","모의 시간 종료",expiredAssessment],
 ["assessment-submitted","assessment","제출 결과","정수 채점과 결과",submittedAssessment],
 ["visits","visit","방문 기록·예약","측정 및 예약 기록",visitFixture],
 ["visits-restricted","visit","접근 제한 방문","민감값 비노출",restrictedVisits],
 ["visits-empty","visit","빈 방문 기록","기록 없음",emptyVisits],
 ["applicants","applicant","지원자 평가","단계와 근거 비교",applicantFixture],
 ["applicants-restricted","applicant","제한된 지원 기록","평가값 비노출",restrictedApplicants],
 ["applicants-empty","applicant","빈 지원 기록","기록 없음",emptyApplicants],
 ["civic","civic","공공 신청","단계별 신청과 서류",civicFixture],
 ["civic-correction","civic","서류 보완","보완 기록과 누락",correctionCivic],
 ["civic-restricted","civic","읽기 전용 신청","편집 제한",restrictedCivic],
 ["civic-completed","civic","완료 신청","완료 기록",completedCivic]
];
export const CIVIC_LEARNING_PRESETS=Object.freeze(cases.map(([id,kind,label,description])=>Object.freeze({id,kind,label,description})));
export function civicLearningPresetInput(id){const p=cases.find(x=>x[0]===id);return p?{kind:p[1],input:JSON.parse(JSON.stringify(p[4]))}:null;}
