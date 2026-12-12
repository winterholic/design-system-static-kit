import {normalizeTimeline,planTimeline} from './timeline-model.mjs';
// Atomic local proposal, never edits the original snapshot. New conflicts are rejected;
// existing conflicts can be repaired incrementally. Only time/track changes are allowed.
export function editTimelineDraft(input,operation){
 const d=normalizeTimeline(input);
 if(!operation||typeof operation!=='object'||Array.isArray(operation)||Object.keys(operation).length!==5||!['kind','id','trackId','start','end'].every(k=>Object.hasOwn(operation,k))||operation.kind!=='reschedule')throw new TypeError('Invalid reschedule operation');
 const original=d.intervals.find(x=>x.id===operation.id),destination=d.tracks.find(t=>t.id===operation.trackId);
 if(!original||!destination)throw new TypeError('Unknown interval or destination');
 if(d.tracks.find(t=>t.id===original.trackId).locked||destination.locked||['cancelled','unavailable','done'].includes(original.status))throw new TypeError('잠긴 트랙 또는 확정된 종료 상태는 편집할 수 없습니다.');
 const next=normalizeTimeline({...d,intervals:d.intervals.map(x=>x.id===original.id?{...x,trackId:operation.trackId,start:operation.start,end:operation.end}:x)});
 const key=i=>i.kind+':'+i.ids.join('>');
 const before=new Set(planTimeline(d).issues.map(key));
 const introduced=planTimeline(next).issues.filter(i=>!before.has(key(i)));
 if(introduced.length)throw new TypeError('새 충돌 또는 의존성 위반: '+introduced[0].label);
 return next;
}
