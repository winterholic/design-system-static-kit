import test from 'node:test';
import assert from 'node:assert/strict';
import {colorRamp,colorContrast,colorMix,readableColor,COLOR_STEPS} from '../src/color-tokens.mjs';
import {deltaE} from '../src/platform/color.mjs';

// Frozen reference formula from the pre-optimization implementation.
const rgb=h=>{if(!/^#[\da-f]{6}$/i.test(h))throw Error('COLOR_PALETTE: internal swatch is not six-digit hex');return h.slice(1).match(/../g).map(x=>parseInt(x,16));};
const hex=a=>'#'+a.map(x=>Math.round(x).toString(16).padStart(2,'0')).join('').toUpperCase();
const mix=(a,b,t)=>hex(rgb(a).map((x,i)=>x*(1-t)+rgb(b)[i]*t));
const lum=h=>rgb(h).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const ramp=seed=>Object.fromEntries(COLOR_STEPS.map(step=>{const n=Number(step);return [step,n<500?mix(seed,'#FFFFFF',(500-n)/520):mix(seed,'#000000',(n-500)/620)];}));
const lab=h=>{
  const [r,g,b]=rgb(h).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const f=t=>t>216/24389?Math.cbrt(t):(24389/27*t+16)/116;
  const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
};
const distance=(a,b)=>Math.hypot(...lab(a).map((v,i)=>v-lab(b)[i]));
const readable=(seed,bg,min)=>{
  const bgs=Array.isArray(bg)?bg:[bg],passes=c=>bgs.every(x=>contrast(c,x)>=min);
  if(passes(seed))return seed;
  for(let i=1;i<=100;i++)for(const target of ['#000000','#FFFFFF']){const c=mix(seed,target,i/100);if(passes(c))return c;}
  throw Error('COLOR_CONTRAST: no passing mapping for '+seed);
};
const sample=i=>'#'+((Math.imul(i,0x9e3779b1)>>>0)&0xffffff).toString(16).padStart(6,'0');
test('exact old contrast and deltaE arithmetic across all channel bytes and deterministic colors',()=>{
  for(let i=0;i<256;i++){
    const byte=i.toString(16).padStart(2,'0');
    for(const c of ['#'+byte+'0000','#00'+byte+'00','#0000'+byte,'#'+byte.repeat(3)]){
      assert.equal(colorContrast(c,'#ffffff'),contrast(c,'#ffffff'));
      assert.equal(deltaE(c,'#000000'),distance(c,'#000000'));
    }
  }
  for(let i=0;i<6000;i++){
    const a=sample(i),b=sample(i+1);
    assert.equal(colorContrast(a,b),contrast(a,b));
    assert.equal(deltaE(a,b),distance(a,b));
  }
});
test('mix, ramp and readable mapping retain exact output, including casing and thresholds',()=>{
  for(let i=0;i<2200;i++){
    const a=sample(i),b=sample(i+1);
    assert.deepEqual(colorRamp(a),ramp(a));
    for(const t of [0,.005,.125,.5,.995,1])assert.equal(colorMix(a,b,t),mix(a,b,t));
  }
  for(let i=0;i<80;i++)for(const min of [3,4.5,7]){
    const a=sample(i),bg=i%2?['#FFFFFF','#F5F5F5']:'#111111';
    assert.equal(readableColor(a,bg,min),readable(a,bg,min));
  }
  assert.equal(readableColor('#aabbcc','#000000',3),'#aabbcc');
  assert.throws(()=>colorContrast('#fff','#FFFFFF'),/COLOR_PALETTE/);
  assert.throws(()=>colorRamp('invalid'),/COLOR_PALETTE/);
});
test('cached ramp returns fresh mutable copies before and after eviction',()=>{
  const a=sample(42),first=colorRamp(a);first['500']='changed';delete first['50'];
  assert.deepEqual(colorRamp(a),ramp(a));
  for(let i=3000;i<5200;i++)colorRamp(sample(i));
  assert.deepEqual(colorRamp(a),ramp(a));
});
