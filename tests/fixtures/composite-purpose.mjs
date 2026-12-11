import {getPurposeFamily} from '../../src/platform/families/index.mjs';

const part=(purpose,slot,id,patch={})=>({purpose,slot,id,family:'family:soft',...structuredClone(getPurposeFamily(purpose).example),...patch});
const repo='https://github.com/winterholic/design-system-static-kit';
const menu=[{label:'본문',href:'#main',icon:'home',current:true},{label:'도움말',href:repo,icon:'help-circle'}];
const shellSidebar=()=>part('purpose:navigation.sidebar','shell-aside','composite-sidebar',{content:{...getPurposeFamily('purpose:navigation.sidebar').example.content,brandHref:'#main',items:menu,footerItems:[{label:'설명서',href:repo+'#readme',icon:'file'},{label:'본문',href:'#main',icon:'grid'}]}});
const dashboardContent=()=>({title:'복합 운영 현황',kpis:[{label:'완료 작업',value:'12'},{label:'대기 작업',value:'4'}],charts:[{preset:'finance-monthly-close'}]});
const tools=()=>[part('purpose:feedback.progress','insights','composite-progress'),part('purpose:info.status-badge','insights','composite-status')];
export const compositeCases=()=>[
  {id:'sidebar-dashboard-tools',request:{purpose:'work-dashboard',pattern:'dashboard-grid',candidates:1,content:dashboardContent(),components:[shellSidebar(),...tools()]},text:['복합 운영 현황','완료 작업','대기 작업','파일 업로드 중','정상 작동'],chart:true},
  {id:'collapsible-settings-tabs-popover',request:{purpose:'work-dashboard',pattern:'admin-settings',candidates:1,components:[
    part('purpose:navigation.collapsible-sidebar','shell-aside','composite-collapse',{content:{label:'주요 메뉴',items:menu.map(({icon,...item})=>item)}}),
    part('purpose:navigation.tabs','panels','composite-tabs'),part('purpose:overlay.popover','panels','composite-settings-help')]},text:['프로필 설정','알림 설정','프로젝트 현황']},
  {id:'drawer-landing-local-menus',request:{purpose:'saas-landing',pattern:'marketing-landing',candidates:1,components:[
    part('purpose:navigation.drawer','shell-drawer','composite-drawer',{content:{...getPurposeFamily('purpose:navigation.drawer').example.content,items:[{label:'소개',href:'#main',current:true},{label:'기능',href:'#features'},{label:'요금',href:'#pricing'}]}}),
    part('purpose:overlay.popover','sections','composite-landing-help'),part('purpose:overlay.dropdown-menu','sections','composite-landing-menu')]},text:[],modal:true},
  {id:'fab-dashboard-tools',request:{purpose:'work-dashboard',pattern:'dashboard-grid',shell:'topbar',candidates:1,content:dashboardContent(),components:[part('purpose:button.fab','shell-action','composite-fab'),...tools()]},text:['복합 운영 현황','완료 작업','대기 작업','파일 업로드 중','정상 작동'],chart:true}
];
