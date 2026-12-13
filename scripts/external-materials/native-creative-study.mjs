import {assembleNativeCreativeStudy} from '../../src/service/native-creative-study.mjs';
let q;try{q=JSON.parse(process.argv[2]??'{"version":1,"preset":"creative-review","mode":"light"}');}catch{console.error('Expected JSON request');process.exit(1);}
const r=assembleNativeCreativeStudy(q);if(!r.ok){console.error(JSON.stringify(r,null,2));process.exitCode=1;}else process.stdout.write(r.value.standalone);
