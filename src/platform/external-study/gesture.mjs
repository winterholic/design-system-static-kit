// Adapted from UI SDK (Apache-2.0), pinned 123792385d262fed6243714fc47d47025ed40097.
// Modified: TypeScript annotations removed; bounded inputs and sampled positions.
// See rights-data.mjs and third_party/ui-sdk for source and license.
// UIScrollView rubber band: https://oleb.net/blog/2014/05/scrollview-inertia-bouncing-rubberbanding/
function rubberBand(overshoot,dimension,coefficient=.55){
 if(overshoot<=0)return 0;
 return (1-1/((overshoot*coefficient)/dimension+1))*dimension;
}
// Clockwise equal wedges, with a center dead zone (sector.ts).
function sectorOf(dx,dy,count,{deadZone=18,start=0}={}){
 if(count<1||Math.hypot(dx,dy)<deadZone)return -1;
 const turn=(Math.atan2(dx,-dy)/(2*Math.PI)-start+2)%1;
 return Math.round(turn*count)%count;
}
// Analytic damped spring (spring.ts), px/ms.
function solveSpring(response,dampingRatio,displacement,velocity){
 const omega=2*Math.PI/(response*1000),zeta=dampingRatio;
 if(Math.abs(zeta-1)<1e-6){const b=velocity+omega*displacement;return t=>Math.exp(-omega*t)*(displacement+b*t);}
 if(zeta<1){const decay=zeta*omega,damped=omega*Math.sqrt(1-zeta*zeta),b=(velocity+decay*displacement)/damped;return t=>Math.exp(-decay*t)*(displacement*Math.cos(damped*t)+b*Math.sin(damped*t));}
 const root=Math.sqrt(zeta*zeta-1),fast=-omega*(zeta+root),slow=-omega*(zeta-root),slowWeight=(velocity-fast*displacement)/(slow-fast),fastWeight=displacement-slowWeight;
 return t=>slowWeight*Math.exp(slow*t)+fastWeight*Math.exp(fast*t);
}
const number=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const round=x=>Math.round(x*10000)/10000;
export function gestureStudy({overshoot=120,dimension=160,dx=32,dy=-24,sectors=8,response=.4,damping=.75}={}){
 if(!number(overshoot,0,1000)||!number(dimension,24,400)||!number(dx,-400,400)||!number(dy,-400,400)||!Number.isInteger(sectors)||!number(sectors,4,12)||!number(response,.15,1)||!number(damping,.3,2))throw new TypeError('EXT_GESTURE_PARAMS');
 const solve=solveSpring(response,damping,dimension,0);
 return {resistance:round(rubberBand(overshoot,dimension)),sector:sectorOf(dx,dy,sectors),samples:Array.from({length:41},(_,i)=>({ms:i*25,position:round(solve(i*25))}))};
}
