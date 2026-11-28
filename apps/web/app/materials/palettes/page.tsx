import {ColorWorkbenchPage} from '@/features/platform/color-workbench-page';

export const metadata={title:'팔레트 라이브러리 · Materials',description:'210개 Core 팔레트를 검색하고 색상 작업대로 이어갑니다.'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default function PalettesPage({searchParams}:Props){return <ColorWorkbenchPage entry="palettes" searchParams={searchParams}/>;}
