// Explicit, read-only GitHub public API observation. No pin updates, imports, or approvals.
const sha=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const MAX_BYTES=32*1024*1024;
class InvalidResponse extends Error {}
async function json(fetchImpl,url,token){
 const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'};
 if(token)headers.Authorization='Bearer '+token;
 const r=await fetchImpl(url,{method:'GET',headers,redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('GitHub request failed');
 if(Number(r.headers?.get('content-length'))>MAX_BYTES)throw new InvalidResponse();
 let size=0;const chunks=[];
 if(!r.body)throw new InvalidResponse();
 for await(const chunk of r.body){size+=chunk.byteLength;if(size>MAX_BYTES)throw new InvalidResponse();chunks.push(chunk);}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new InvalidResponse();}
}
export async function collectUpstreamSnapshot(plan,{fetchImpl=globalThis.fetch,token,observedAt=new Date().toISOString()}={}){
 const sources=[];
 for(const s of plan){
  let commit=null;
  const base={id:s.id,repository:s.repository};
  const match=/^https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]*)\/([A-Za-z0-9_.-]+)$/.exec(s.repository);
  if(!match||['.','..'].includes(match[2]))throw Error('Invalid GitHub source URL');
  const url='https://api.github.com/repos/'+encodeURIComponent(match[1])+'/'+encodeURIComponent(match[2]);
  try{
   const commits=await json(fetchImpl,url+'/commits?per_page=1',token);
   const entry=Array.isArray(commits)&&commits[0];
   if(!sha(entry?.sha)||!sha(entry?.commit?.tree?.sha))throw new InvalidResponse();
   commit=entry.sha;
   const tree=await json(fetchImpl,url+'/git/trees/'+entry.commit.tree.sha+'?recursive=1',token);
   if(tree?.sha!==entry.commit.tree.sha||!Array.isArray(tree.tree)||typeof tree.truncated!=='boolean')throw new InvalidResponse();
   if(tree.truncated){sources.push({...base,commit,status:'unavailable',reason:'tree-truncated',files:[]});continue;}
   const tracked=new Set(s.paths.map(p=>p.path)),found=new Map();
   for(const f of tree.tree){
    if(!f||typeof f.path!=='string')throw new InvalidResponse();
    if(!tracked.has(f.path))continue;
    if(found.has(f.path))throw new InvalidResponse();
    const regular=f.type==='blob'&&['100644','100755'].includes(f.mode);
    if(regular&&!sha(f.sha))throw new InvalidResponse();
    found.set(f.path,{path:f.path,kind:regular?'blob':'other',blob:regular?f.sha:null});
   }
   const files=s.paths.map(p=>found.get(p.path)??{path:p.path,kind:'missing',blob:null});
   sources.push({...base,commit,status:'observed',files});
  }catch(e){
   sources.push({...base,commit,status:'unavailable',reason:e instanceof InvalidResponse?'invalid-response':'fetch-failed',files:[]});
  }
 }
 return {version:1,scope:'upstream-drift-observation',observedAt,sources};
}
