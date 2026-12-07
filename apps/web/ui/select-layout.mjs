/** Presentation-only helpers: preserve option identity and registry ordering. */
export function groupSelectOptions(options) {
  const groups=new Map();
  options.forEach((option,index)=>{
    const name=option.group??null;
    if(!groups.has(name))groups.set(name,{name,items:[]});
    groups.get(name).items.push({option,index});
  });
  return [...groups.values()];
}
export function sameSelectPlacement(a,b) {
  if(a===b)return true;
  if(!a||!b||a.mode!==b.mode)return false;
  if(a.mode==='sheet')return true;
  return a.left===b.left&&a.width===b.width&&a.maxHeight===b.maxHeight&&a.top===b.top&&a.bottom===b.bottom;
}
