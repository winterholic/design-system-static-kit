import {readFileSync} from 'node:fs';
import {auditIntake} from './intake.mjs';
const manifest=JSON.parse(readFileSync(new URL('../../docs/dev/external-materials/intake.json',import.meta.url),'utf8'));
const result=auditIntake(manifest);
console.log(JSON.stringify(result,null,2));
if(!result.ok)process.exitCode=1;
