// Keep emitted runtime bytes independent from bundler/minifier Function#toString.
import {readFileSync,writeFileSync} from 'node:fs';
const file=new URL('../src/materials/form-controls.mjs',import.meta.url);
const source=readFileSync(file,'utf8'),start=source.indexOf('export function attachFormControls('),end=source.indexOf('// Canonical emitted bytes:');
if(start<0||end<0)throw Error('Canonical runtime markers missing');
const runtime=source.slice(start+'export '.length,end).trimEnd();
const line='export const formControlRuntime = '+JSON.stringify(runtime)+';';
const actual=source.split('\n').find(s=>s.startsWith('export const formControlRuntime = '));
if(!actual)throw Error('Runtime export missing');
if(process.argv.includes('--check')){if(actual!==line)throw Error('Run node scripts/generate-form-control-runtime.mjs');}
else writeFileSync(file,source.replace(actual,()=>line));
