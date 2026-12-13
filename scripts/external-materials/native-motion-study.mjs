import {assembleNativeMotionStudy} from '../../src/service/native-motion-study.mjs';
let q;try{q=JSON.parse(process.argv[2]??'{"version":1,"preset":"text-scramble","mode":"light"}');}catch{console.error('Expected JSON request');process.exit(1);}
const r=assembleNativeMotionStudy(q);if(!r.ok){console.error(JSON.stringify(r,null,2));process.exitCode=1;}else process.stdout.write(r.value.standalone);
