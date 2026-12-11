import {mkdir,writeFile} from 'node:fs/promises';
const base='https://design-system-static-kit.vercel.app';
const expected=process.env.EXPECTED_SHA;
if(!/^[0-9a-f]{40}$/.test(expected??''))throw Error('EXPECTED_SHA must be an exact Git SHA');
const receipt={base,expected,startedAt:new Date().toISOString(),checks:[]};
async function get(path,method='GET'){
  const start=performance.now();
  const response=await fetch(base+path,{method,redirect:'error',signal:AbortSignal.timeout(25000),headers:{'cache-control':'no-cache'}});
  const body=method==='HEAD'?'':await response.text();
  const check={path,method,status:response.status,contentType:response.headers.get('content-type'),cacheControl:response.headers.get('cache-control'),ms:Math.round(performance.now()-start)};
  receipt.checks.push(check);
  if(!response.ok)throw Error(method+' '+path+' HTTP '+response.status);
  return {check,body};
}
try{
  const {check,body}=await get('/api/version');
  const version=JSON.parse(body);receipt.version=version;
  if(version.commitSha!==expected||version.gitCommitSha!==expected||!version.buildId)throw Error('Production build identity mismatch');
  if(!check.cacheControl?.includes('no-store'))throw Error('Version response lacks no-store');
  const head=await get('/api/version','HEAD');
  if(!head.check.cacheControl?.includes('no-store'))throw Error('HEAD response lacks no-store');
  for(const path of ['/','/explore','/materials/color?palette=static-kit&tab=sets&browse=1','/studio/assemble?purpose=work-dashboard&step=swap','/components?category=charts']){
    const {check,body}=await get(path);
    if(!check.contentType?.includes('text/html')||!body.includes('<html'))throw Error('Expected HTML at '+path);
    if(!body.includes('<main'))throw Error('Missing main landmark at '+path);
  }
  const final=await get('/api/version');
  const versionAfter=JSON.parse(final.body);
  if(versionAfter.commitSha!==expected||versionAfter.gitCommitSha!==expected||versionAfter.buildId!==version.buildId)throw Error('Deployment changed during check');
  receipt.passed=true;
}catch(error){
  receipt.passed=false;receipt.error=String(error);process.exitCode=1;
}finally{
  receipt.finishedAt=new Date().toISOString();
  await mkdir('perf-evidence',{recursive:true});
  await writeFile('perf-evidence/production-readiness.json',JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt));
}
