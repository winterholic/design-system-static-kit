import {ColorWorkbenchPage} from '@/features/platform/color-workbench-page';

export const metadata={title:'직접 색상 입력 · Materials',description:'입력한 색을 Core 서브토큰 제안 서비스로 확인합니다. 입력은 저장하지 않습니다.'};
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
export default function CustomPalettePage({searchParams}:Props){return <ColorWorkbenchPage entry="custom" searchParams={searchParams}/>;}
