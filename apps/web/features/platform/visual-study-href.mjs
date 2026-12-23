/** @param {{left:string,right:string,mode:string,device:number}} s */
export const visualStudyHref=s=>'/studio/visual-study?'+new URLSearchParams({left:s.left,right:s.right,mode:s.mode,device:String(s.device)});
