#!/usr/bin/env node
import {readBlueprint,pretty} from './output.mjs';
import {planAdoption,applyAdoption} from './project-adoption.mjs';
const [command,...args]=process.argv.slice(2);
let result;
if((command==='plan'&&args.length===3)||(command==='apply'&&args.length===4)){
  let request;
  try{request=await readBlueprint(args[0]);}catch{
    result={ok:false,stage:'request',errors:[{code:'ADOPT_FILE',path:'$input',message:'Expected readable bounded JSON.'}]};
  }
  if(!result)result=command==='plan'?await planAdoption(request,args[1],args[2]):await applyAdoption(request,args[1],args[2],args[3]);
}else result={ok:false,stage:'request',errors:[{code:'ADOPT_USAGE',path:'$',message:'Usage: kit:adopt plan <mapping.json> <export-root> <project-root> | kit:adopt apply <mapping.json> <export-root> <project-root> <digest>'}]};
process.stdout.write(pretty(result));
if(!result.ok)process.exitCode=1;
