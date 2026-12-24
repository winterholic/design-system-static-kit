'use client';
import {useEffect,useRef} from 'react';

type Files = Record<string,string>;
/** No additional compile/download request: the current preview and exported files share the exact same Core result. */
export function FoundationExport({files}:{files:Files}) {
  const pending=useRef(new Map<string,number>());
  useEffect(()=>()=>{
    for(const [url,timer] of pending.current){window.clearTimeout(timer);URL.revokeObjectURL(url);}
    pending.current.clear();
  },[]);
  function save(bundle:boolean) {
    const body=bundle?JSON.stringify({files},null,2)+'\n':files['index.html'];
    const url=URL.createObjectURL(new Blob([body],{type:bundle?'application/json':'text/html;charset=utf-8'}));
    const link=document.createElement('a');
    link.href=url;link.download=bundle?'foundation-files.json':'index.html';
    document.body.appendChild(link);link.click();link.remove();
    const timer=window.setTimeout(()=>{URL.revokeObjectURL(url);pending.current.delete(url);},1000);
    pending.current.set(url,timer);
  }
  return <div>
    <button type="button" data-testid="foundation-export-html" onClick={()=>save(false)}>현재 HTML 다운로드</button>{' '}
    <button type="button" data-testid="foundation-export-files" onClick={()=>save(true)}>원본 파일 묶음(JSON) 다운로드</button>
  </div>;
}
