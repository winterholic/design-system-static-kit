import {notFound} from 'next/navigation';
import {ColorWorkbenchPage} from '@/features/platform/color-workbench-page';
import {material,platformReady} from '@/features/platform/platform.server';
import {first} from '@/features/platform/labels';

type Props={params:Promise<{paletteId:string}>;searchParams:Promise<Record<string,string|string[]|undefined>>};
export async function generateMetadata({params}:Props){const id=`palette:${(await params).paletteId}`;return {title:`${platformReady()?material(id)?.label??'팔레트':'팔레트'} · Materials`};}
export default async function PalettePage({params,searchParams}:Props){
  const {paletteId}=await params;
  if(platformReady()&&!material(`palette:${paletteId}`))notFound();
  const mode=first((await searchParams).mode);
  const initial=await searchParams;
  return <ColorWorkbenchPage entry="detail" paletteId={paletteId} path={`/materials/palettes/${encodeURIComponent(paletteId)}`} searchParams={Promise.resolve({...initial,tab:first(initial.tab)??'sets',palette:paletteId,mode:mode??initial.mode})}/>;
}
