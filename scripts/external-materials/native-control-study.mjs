import {assembleNativeControlStudy} from '../../src/service/native-control-study.mjs';
let request;
try{request=JSON.parse(process.argv[2]??'{"version":1,"preset":"cascade-select","mode":"light"}');}catch{console.error('Expected JSON request');process.exit(1);}
const result=assembleNativeControlStudy(request);
if(!result.ok){console.error(JSON.stringify(result,null,2));process.exitCode=1;}else process.stdout.write(result.value.standalone);
