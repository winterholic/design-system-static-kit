import {readFileSync} from 'node:fs';
import {buildDriftPlan,auditUpstreamDrift} from './upstream-drift.mjs';
import {collectUpstreamSnapshot} from './upstream-observe.mjs';
import {auditIntake} from './intake.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../../docs/dev/external-materials/'+name,import.meta.url),'utf8'));
try{
 const intake=read('intake.json'),rights=read('study-rights.json'),valid=auditIntake(intake);
 if(!valid.ok)throw Error('Invalid intake manifest');
 const plan=buildDriftPlan(intake,rights),args=process.argv.slice(2);
 if(args.length===1&&args[0]==='--plan')console.log(JSON.stringify(plan,null,2));
 else{
  let snapshot;
  if(args.length===1&&args[0]==='--collect')snapshot=await collectUpstreamSnapshot(plan,{token:process.env.GITHUB_TOKEN});
  else if(args.length===2&&args[0]==='--snapshot'){
   const input=JSON.parse(readFileSync(args[1],'utf8'));snapshot=input.snapshot??input;
  }else throw Error('Usage: node scripts/external-materials/check-upstream-drift.mjs --plan | --collect | --snapshot <json>');
  const report=auditUpstreamDrift(plan,snapshot);
  console.log(JSON.stringify({snapshot,report},null,2));
  process.exitCode=!report.ok?1:report.reviewRequired?2:0;
 }
}catch(e){console.error(e.message);process.exitCode=1;}
