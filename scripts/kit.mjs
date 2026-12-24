#!/usr/bin/env node
import {writeFile, readFile} from 'node:fs/promises';
import {createBlueprint, migrateBlueprint, blueprintSchema, themes, palettes, templateList, nodeTypes, nodeSpecs, pageTypes, axes} from '../src/catalog.mjs';
import {validateBlueprint, compileBlueprint} from '../src/service/index.mjs';
import {readBlueprint, writeOutput, checkOutput, pretty} from './output.mjs';
const [command, ...args] = process.argv.slice(2);
// 검증·컴파일은 Studio·REST·MCP와 같은 서비스 계층(src/service)을 거친다. 출력은 예전 CLI와 같게 path [code] message 줄로 낸다.
const lines = errors => errors.map(x => `${x.path} [${x.code}] ${x.message}`).join('\n');
const rejected = r => { throw new Error(r.errors[0].code === 'CONTRAST_GATE' ? 'Contrast gate failed' : r.errors[0].code === 'INTERNAL' ? r.errors[0].message : 'Invalid blueprint:\n' + lines(r.errors)); };
const usage = 'Usage: kit catalog | schema | templates | themes | init <template> <file.json> [theme] | migrate <blueprint.json> <out.json> [--to <catalogVersion>] | validate <file.json> | build <file.json> --out <directory> | check <directory> | platform-export <request.json> --out <new-directory> | platform-export-batch <batch.json> --out <new-directory> | platform <list|detail|recommend|propose|compatibility|assemble|workspaces|workspace-specimen|workspace-board|external-study|native-studies|native-study> <request.json>';
try {
  if (command === 'catalog' && args.length === 0) console.log(pretty({counts: {themes: Object.keys(themes).length, palettes: Object.keys(palettes).length, templates: templateList.length, nodeTypes: nodeTypes.length, pageTypes: Object.keys(pageTypes).length}, axes, nodes: Object.fromEntries(nodeTypes.map(t => [t, nodeSpecs[t].label]))}));
  else if (['platform-export','platform-export-batch'].includes(command) && args.length === 3 && args[1] === '--out') {
    const {exportAgentPage,exportAgentPages} = await import('./agent-page-export.mjs');
    let input;
    try { input=await readBlueprint(args[0]); } catch { process.stdout.write(pretty({ok:false,stage:'request',errors:[{code:'BAD_REQUEST_FILE',path:'$input',message:'Cannot read a bounded JSON request file.',hint:'Provide a readable JSON file within the existing request size limit.'}]})); process.exitCode=1; }
    if (process.exitCode!==1) {
    const result = await (command==='platform-export-batch'?exportAgentPages:exportAgentPage)(input,args[2]);
    process.stdout.write(pretty(result));
    if (!result.ok) process.exitCode = 1;
    }
  }
  else if (command === 'platform' && args.length === 2) {
    // Existing CLI commands must not load the optional platform command adapter.
    const {platformCommands, runPlatformCommand} = await import('./platform-cli.mjs');
    if (!platformCommands.includes(args[0])) throw new Error(usage);
    const result = runPlatformCommand(args[0], await readBlueprint(args[1]));
    process.stdout.write(pretty(result));
    if (!result.ok) process.exitCode = 1;
  }
  else if (command === 'schema' && args.length === 0) console.log(pretty(blueprintSchema()));
  else if (command === 'templates' && args.length === 0) console.log(templateList.map(t => `${t.id.padEnd(22)} ${t.pageType.padEnd(10)} ${t.theme.padEnd(11)} ${t.label}`).join('\n'));
  else if (command === 'themes' && args.length === 0) console.log(Object.values(themes).map(t => `${t.id.padEnd(11)} ${t.category.padEnd(12)} ${t.palettes.join(', ')}`).join('\n'));
  else if (command === 'init' && (args.length === 2 || args.length === 3)) { await writeFile(args[1], pretty(createBlueprint(args[0], args[2])), {flag: 'wx'}); console.log('Created ' + args[1]); }
  else if (command === 'migrate' && (args.length === 2 || (args.length === 4 && args[2] === '--to'))) { const b = migrateBlueprint(await readBlueprint(args[0]), args[3]); const r = validateBlueprint(b); if (!r.ok) throw new Error(lines(r.errors)); await writeFile(args[1], pretty(b), {flag: 'wx'}); console.log('Migrated ' + args[0] + ' → ' + args[1]); }
  else if (command === 'validate' && args.length === 1) { const r = validateBlueprint(await readBlueprint(args[0])); if (!r.ok) throw new Error(lines(r.errors)); console.log('VALID ' + args[0]); }
  else if (command === 'build' && args.length === 3 && args[1] === '--out') { const blueprint = await readBlueprint(args[0]); const r = compileBlueprint(blueprint, {include: []}); if (!r.ok) rejected(r); const path = await writeOutput(blueprint, args[2]); console.log('BUILT ' + path); }
  else if (command === 'check' && args.length === 1) { await checkOutput(args[0]); console.log('VERIFIED ' + args[0]); }
  else throw new Error(usage);
} catch (e) { console.error(e.message); process.exitCode = 1; }
