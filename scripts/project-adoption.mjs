// Adopt only exact, replayable standalone pages; never edit existing app sources.
import {lstat,realpath,mkdir,open,unlink,rmdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {checkOutput,filenames} from './output.mjs';

const sha=text=>createHash('sha256').update(text).digest('hex');
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const keys=(x,expected)=>Object.keys(x).sort().join('|')===expected.slice().sort().join('|');
const slug=/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
const reserved=/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/;
const maxPages=12;
const goodPath=x=>typeof x==='string'&&x.length<=512&&x.split('/').length<=8&&x.split('/').every(s=>slug.test(s)&&!reserved.test(s));
const fail=(stage,code,path,message)=>({ok:false,stage,errors:[{code,path,message}]});
const overlap=(a,b)=>a===b||a.startsWith(b+'/')||b.startsWith(a+'/');

async function rootDirectory(path){
  if(typeof path!=='string'||!path.trim())throw Error('Missing root directory');
  const full=resolve(path),stat=await lstat(full);
  if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Expected a real root directory');
  return realpath(full);
}
async function descend(root,parts){
  let current=root;
  for(const part of parts){
    current=join(current,part);
    const stat=await lstat(current);
    if(!stat.isDirectory()||stat.isSymbolicLink())throw Error('Expected existing real directory');
  }
  return current;
}
async function absent(path){
  try{await lstat(path);return false;}catch(e){if(e.code==='ENOENT')return true;throw e;}
}
async function cleanup(out,names){
  let complete=true;
  for(const name of names)try{await unlink(join(out,name));}catch(e){if(e.code!=='ENOENT')complete=false;}
  try{await rmdir(out);}catch(e){if(e.code!=='ENOENT')complete=false;}
  return complete;
}

async function prepare(request,sourceRoot,projectRoot){
  if(!plain(request)||!keys(request,['pages'])||!Array.isArray(request.pages)||request.pages.length<1||request.pages.length>maxPages)
    return fail('request','ADOPT_REQUEST','$.pages','Expected 1–12 page mappings and no extra fields.');
  const targets=[];
  for(const [i,p] of request.pages.entries()){
    const at='$.pages['+i+']';
    if(!plain(p)||!keys(p,['source','target'])||!(p.source==='.'||goodPath(p.source))||!goodPath(p.target))
      return fail('request','ADOPT_PATH',at,'Use portable lowercase directory paths; source may also be ".".');
    if(targets.some(t=>overlap(t,p.target)))
      return fail('request','ADOPT_OVERLAP',at+'.target','Target directories must be distinct and non-overlapping.');
    targets.push(p.target);
  }
  let source,project;
  try{source=await rootDirectory(sourceRoot);project=await rootDirectory(projectRoot);}catch{
    return fail('preflight','ADOPT_ROOT','$roots','Source and project roots must be existing real directories.');
  }
  const pages=[];
  for(const [i,p] of request.pages.entries()){
    const at='$.pages['+i+']';
    let from,files;
    try{
      from=await descend(source,p.source==='.'?[]:p.source.split('/'));
      files=await checkOutput(from);
    }catch{return fail('preflight','ADOPT_SOURCE',at+'.source','Source must pass the complete managed-page replay check.');}
    let target;
    try{
      const parts=p.target.split('/'),name=parts.pop();
      const parent=await descend(project,parts);
      target=join(parent,name);
      if(!await absent(target))return fail('preflight','ADOPT_EXISTS',at+'.target','Target already exists; adoption never replaces it.');
    }catch{return fail('preflight','ADOPT_TARGET',at+'.target','Target parent must be an existing directory without symbolic links.');}
    const hashes=Object.fromEntries(filenames.map(name=>[name,sha(files[name])]));
    pages.push({source:p.source,target:p.target,from,destination:target,files,hashes});
  }
  const plan={version:1,sourceRoot:source,projectRoot:project,pages:pages.map(p=>({source:p.source,target:p.target,files:p.hashes}))};
  return {ok:true,plan,digest:sha(JSON.stringify(plan)),pages};
}

/** Read-only dry run. Digest binds local roots, mapping order and exact file bytes. */
export async function planAdoption(request,sourceRoot,projectRoot){
  const p=await prepare(request,sourceRoot,projectRoot);
  if(!p.ok)return p;
  return {ok:true,stage:'planned',value:{plan:p.plan,digest:p.digest}};
}

/** Recheck the entire dry run before writing. Not a concurrent-filesystem transaction. */
export async function applyAdoption(request,sourceRoot,projectRoot,expectedDigest){
  if(typeof expectedDigest!=='string'||!/^[a-f0-9]{64}$/.test(expectedDigest))
    return fail('request','ADOPT_DIGEST','$digest','Provide the SHA-256 digest from a successful dry run.');
  const p=await prepare(request,sourceRoot,projectRoot);
  if(!p.ok)return p;
  if(p.digest!==expectedDigest)return fail('preflight','ADOPT_STALE','$digest','Plan or source changed; run a new dry run.');
  const owned=[];
  for(const [i,page] of p.pages.entries()){
    try{
      // Recheck parent chain and use exclusive creation. Never recursively remove user files.
      const segments=page.target.split('/');segments.pop();
      const parent=await descend(p.plan.projectRoot,segments);
      if(join(parent,page.target.split('/').at(-1))!==page.destination)throw Error('Target changed');
      await mkdir(page.destination);
      const entry={directory:page.destination,names:[]};owned.push(entry);
      for(const name of filenames){
        const handle=await open(join(page.destination,name),'wx');
        entry.names.push(name);
        try{await handle.writeFile(page.files[name]);}finally{await handle.close();}
      }
      const checked=await checkOutput(page.destination);
      for(const name of filenames)if(sha(checked[name])!==page.hashes[name])throw Error('Output differs');
    }catch{
      let cleanupComplete=true;
      for(const entry of owned.reverse())if(!await cleanup(entry.directory,entry.names))cleanupComplete=false;
      return {...fail('write','ADOPT_WRITE','$.pages['+i+'].target','Could not write and verify the new directory.'),cleanupComplete};
    }
  }
  return {ok:true,stage:'verified',value:{plan:p.plan,digest:p.digest}};
}
