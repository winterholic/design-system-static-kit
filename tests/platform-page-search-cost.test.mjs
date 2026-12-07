import test from 'node:test';
import assert from 'node:assert/strict';
import {paletteViability,diversify,diversifyInOrder,DIVERSITY_PENALTY} from '../src/platform/page.mjs';

test('existential palette pre-beam check stops after a passing set and preserves all-fail reasons',()=>{
  const sets=['a','b','c'].map(id=>({id}));
  const called=[];
  const graph={runChecks(palette,set,ctx){called.push([palette,set,ctx]);return [{ok:set==='b',reason:'fail '+set}];}};
  assert.equal(paletteViability('p',sets,'dark',graph),null);
  assert.deepEqual(called,[['p','a',{mode:'dark'}],['p','b',{mode:'dark'}]]);
  const failures={runChecks(_p,set){return [{ok:false,reason:'fail '+set}];}};
  assert.deepEqual(paletteViability('p',sets,'light',failures),[{code:'P_CHECK_PALETTE_SUBTOKEN',with:'a, b, c',reason:'어느 서브토큰 세트와도 결합하지 못한다: fail a'}]);
  assert.equal(paletteViability('p',[], 'light',failures),null);
  assert.equal(paletteViability('p',sets,'light',{runChecks(){return [];}}),null);
});

test('lazy ranking matches original greedy diversity scoring and stable ties',()=>{
  const candidates=Array.from({length:24},(_,i)=>({id:i,score:100-Math.floor(i/2),selection:{palette:'p'+i%3,subtokenSet:'s'+i%2,typeSystem:'t'+i%4,families:{a:'f'+i%2}}}));
  const remaining=[...candidates], expected=[];
  const overlap=(a,b)=>Number(a.palette===b.palette)+Number(a.subtokenSet===b.subtokenSet)+Number(a.typeSystem===b.typeSystem)+Number(JSON.stringify(a.families)===JSON.stringify(b.families));
  while(remaining.length){
    const score=c=>c.score-DIVERSITY_PENALTY*Math.max(0,...expected.map(e=>overlap(c.selection,e.selection)));
    let at=0;for(let i=1;i<remaining.length;i++)if(score(remaining[i])>score(remaining[at]))at=i;
    const [chosen]=remaining.splice(at,1);
    expected.push({...chosen,adjusted:score(chosen)});
  }
  assert.deepEqual(diversify(candidates),expected);
  const iter=diversifyInOrder(candidates);
  assert.deepEqual(iter.next().value,expected[0]);
  assert.deepEqual(iter.next().value,expected[1]);
  assert.deepEqual([...iter],expected.slice(2));
});
