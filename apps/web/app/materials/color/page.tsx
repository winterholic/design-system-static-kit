import {ColorWorkbenchPage} from '@/features/platform/color-workbench-page';

export const metadata = {title:'색상 작업대 · Materials',description:'Core 팔레트·서브토큰 세트·실제 색 토큰을 고르고 내보냅니다.'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default function ColorPage({searchParams}:Props){return <ColorWorkbenchPage entry="color" searchParams={searchParams}/>;}
