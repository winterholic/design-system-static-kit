// Closed adapter boundary for trusted, default-content fragments only.
// Legacy single-study bytes remain unchanged. This is not a general CSS/JS transformer.
// Every selectable adapter is enumerated; no caller HTML, script, CSS, slot names or content.
import {behaviorStudy} from './behavior.mjs';
import {additionalStudy} from './additional.mjs';
import {workspaceStudy} from './workspace.mjs';
const specs=Object.freeze({
 'typeahead-listbox':{render:behaviorStudy,ids:[]},
 'range-selection':{render:behaviorStudy,ids:[]},
 'grid-navigation':{render:behaviorStudy,ids:[]},
 'reorder-list':{render:behaviorStudy,ids:[]},
 'dock':{render:workspaceStudy,ids:['ext-dock-output']},
 'terminal':{render:workspaceStudy,ids:['ext-work-replay']},
 'animated-list':{render:workspaceStudy,ids:['ext-work-replay']},
 'animated-circular-progress-bar':{render:additionalStudy,ids:['ext-gauge-fill','ext-gauge-value','ext-gauge-input']},
 'number-ticker':{render:additionalStudy,ids:['ext-next-number','ext-next-replay']},
 'word-rotate':{render:additionalStudy,ids:['ext-next-trigger']},
 'typing-animation':{render:additionalStudy,ids:['ext-next-trigger']},
 'glare-hover':{render:additionalStudy,ids:['ext-next-trigger']}
});
export const INTERACTIVE_COMPOSABLE_PRESETS=Object.freeze(Object.keys(specs));
const fail=()=>{throw new TypeError('EXT_SCOPE_CONTRACT');};
export function scopedInteractiveFragment(preset,slot){
 if(!INTERACTIVE_COMPOSABLE_PRESETS.includes(preset)||!Number.isInteger(slot)||slot<0||slot>2)fail();
 const spec=specs[preset],f=spec.render(preset),rootId='ext-slot-'+slot;
 const ids=[...f.html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
 if(ids.length!==spec.ids.length||new Set(ids).size!==ids.length||ids.some(id=>!spec.ids.includes(id)))fail();
 const local=id=>{if(!spec.ids.includes(id))fail();return rootId+'-'+id;};
 // Only fixed template ID attributes/references, never arbitrary text or caller fragments.
 const html=f.html.replace(/\b(id|for)="([^"]+)"/g,(_,attr,id)=>attr+'="'+local(id)+'"');
 const css=f.css.replace(/#(ext-[a-z0-9-]+)/g,(_,id)=>'#'+local(id));
 let script=f.script??'';
 script=script.replace(/document\.getElementById\("([^"]+)"\)/g,(_,id)=>'extRoot.querySelector("#'+local(id)+'")');
 script=script.replace(/document\.querySelector(All)?\((['"])([^'"]+)\2\)/g,(_,all,quote,selector)=>{
  if(!['[data-ext-behavior]','[data-ext-dock]','[data-ext-sequence]'].includes(selector))fail();
  return 'extRoot.querySelector'+(all??'')+'('+quote+selector+quote+')';
 });
 // Future adapter changes must be reviewed rather than silently escaping instance scope.
 if(/document\.(?:querySelector(?:All)?|getElementById|getElementsBy\w+)\s*\(/.test(script))fail();
 if(script)script=';{const extRoot=document.getElementById("'+rootId+'");if(extRoot){'+script+'}}';
 return {preset,slot,sourceId:f.sourceId,html:'<section id="'+rootId+'" data-ext-instance="'+slot+'" aria-label="'+preset+'">'+html+'</section>',css,script};
}
