import {DOC_SAMPLE} from './type-scenarios.mjs';

export {DOC_SAMPLE};

// 재료 비교용 입력 콘텐츠. 조립 요청의 content 이고, 화면(HTML)은 모두 Core 가 만든다. 한글·영문·숫자·코드가 섞이도록 썼다.
export const DASH_SAMPLE = {
  name: 'Static Kit',
  title: '운영 현황 Operations',
  kpis: [
    {label: '활성 사용자 Active', value: '12,840', trend: 'up', delta: '+3.2%'},
    {label: '신규 가입 Signups', value: '1,284', trend: 'up', delta: '+8.1%'},
    {label: '전환율 Conversion', value: '4.6%', trend: 'down', delta: '-0.4%'},
    {label: '평균 응답 Latency', value: '182ms', trend: 'down', delta: '-12ms'},
  ],
  table: {
    title: '최근 주문 Orders',
    columns: ['주문 번호', '고객 Customer', '금액 Amount', '상태 Status'],
    rows: [['#10421', '김서연 Seoyeon', '₩128,000', '결제 완료'], ['#10420', 'Daniel Park', '₩54,900', '배송 중'], ['#10419', '이도윤 Doyun', '₩212,500', '준비 중'], ['#10418', 'Mina Choi', '₩39,000', '결제 완료']],
  },
};
export const SAMPLES = {
  doc: {label: '문서', purpose: 'editorial-docs', content: DOC_SAMPLE},
  dash: {label: '대시보드', purpose: 'work-dashboard', content: DASH_SAMPLE},
} as const;
export type SampleId = keyof typeof SAMPLES;
