'use client';
import {useEffect,useRef} from 'react';
export function LayoutPartExport({files,bundleName='layout-part-files.json',testId='layout-part'}:{files:Record<string,string>;bundleName?:string;testId?:string}){
 const pending=useRef(new Map<string,number>());
 useEffect(()=>()=>{for(const [url,timer] of pending.current){window.clearTimeout(timer);URL.revokeObjectURL(url);}pending.current.clear();},[]);
 function download(bundle:boolean){
  const contents=bundle?JSON.stringify({files},null,2)+'\n':files['index.html'];
  const url=URL.createObjectURL(new Blob([contents],{type:bundle?'application/json':'text/html;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download=bundle?bundleName:'index.html';document.body.appendChild(a);a.click();a.remove();
  const timer=window.setTimeout(()=>{URL.revokeObjectURL(url);pending.current.delete(url);},1000);pending.current.set(url,timer);
 }
 return <div><button type="button" data-testid={testId+'-export-html'} onClick={()=>download(false)}>현재 HTML 다운로드</button>{' '}<button type="button" data-testid={testId+'-export-bundle'} onClick={()=>download(true)}>원본 파일 묶음 다운로드</button></div>;
}
