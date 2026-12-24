import {expect, test} from '@playwright/test';
import {Client, StreamableHTTPClientTransport} from '@modelcontextprotocol/client';
import {getComponentSpec,proposeSubtokenSets,recommendMaterials,checkCompatibility,assembleDesign,RENDER_REVISIONS} from '@winterholic/design-system-static-kit/service';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';

const tools = ['list_design_system', 'get_design_schema', 'get_component_spec', 'validate_blueprint', 'compile_design', 'explain_design_decisions', 'assemble_design', 'assemble_blueprint', 'list_materials', 'get_material', 'list_platform_materials', 'get_platform_material', 'propose_subtoken_sets', 'assemble_components', 'recommend_materials', 'check_compatibility', 'list_edit_ops', 'apply_edit', 'list_workspace_specimens', 'assemble_workspace_specimen', 'assemble_workspace_board', 'list_native_studies', 'assemble_native_study', 'assemble_external_study'];

test('REST Route Handlers serve OpenAPI, conditional reads, and validation diagnostics', async ({request}) => {
  const openapi = await request.get('/api/v1/openapi.json');
  expect(openapi.status()).toBe(200);
  expect(await openapi.json()).toMatchObject({openapi: '3.1.0', paths: {'/api/v1/compile': {post: expect.any(Object)}}});

  const url = '/api/v1/catalog?kind=templates&fields=id&limit=1';
  const list = await request.get(url);
  expect(list.status()).toBe(200);
  expect(await list.json()).toMatchObject({ok: true});
  const etag = list.headers().etag;
  expect(etag).toBeTruthy();
  expect((await request.get(url, {headers: {'if-none-match': etag}})).status()).toBe(304);

  const invalid = await request.post('/api/v1/validate', {data: {blueprint: {}}});
  expect(invalid.status()).toBe(422);
  expect(invalid.headers()['cache-control']).toBe('no-store');
  expect(await invalid.json()).toMatchObject({ok: false, errors: expect.arrayContaining([expect.objectContaining({code: 'REQUIRED', path: '$.version'})])});
});

test('production REST output can mount the 2.6.0 component runtimes', async ({page, request}) => {
  const fixture = await request.get('/examples/dashboard-overview/blueprint.json');
  expect(fixture.status()).toBe(200);
  const blueprint = await fixture.json();
  blueprint.catalogVersion = '2.6.0';
  const controls = [
    ['button-control', 'button'], ['input-control', 'input'], ['card-surface', 'card'], ['navigation-menu', 'navigation'],
    ['modal-dialog', 'modal'], ['tabs-control', 'tabs'], ['tooltip', 'tooltip'], ['feedback-message', 'feedback'],
  ];
  for (const [type] of controls) {
    const spec = getComponentSpec({type, catalogVersion: '2.6.0'});
    expect(spec.ok, type).toBe(true);
    blueprint.tree.children.push(spec.value.example);
  }
  const result = await request.post('/api/v1/compile', {data: {blueprint, include: ['html'], html: 'full'}});
  expect(result.status()).toBe(200);
  const {value} = await result.json();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setContent(value.html);
  // NOTE: Modal·Tooltip 예시는 내부에 Button·Input 컨트롤을 품으므로 다른 컨트롤 밖에 있는 루트만 센다.
  const roots = await page.evaluate(ids => Object.fromEntries(ids.map(id => [id,
    [...document.querySelectorAll(`[data-ctl=${id}]`)].filter(el => !el.parentElement?.closest('[data-ctl]')).length])),
  controls.map(([, id]) => id));
  for (const [, id] of controls) expect(roots[id], id).toBe(1);
  expect(errors).toEqual([]);
  const modal = page.locator('[data-ctl=modal]');
  const trigger = modal.locator('.kit-ctl-modal-trigger button');
  await trigger.click();
  await expect(modal.locator('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(modal.locator('dialog')).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  expect(errors).toEqual([]);
});

for (const mode of ['modern', 'legacy']) {
  test(`MCP ${mode} client connects to Next and compiles the same document as REST`, async ({baseURL, request}) => {
    const fixture = await request.get('/examples/saas-landing/blueprint.json');
    expect(fixture.status()).toBe(200);
    const blueprint = await fixture.json();
    const include = ['html', 'manifest'];
    const rest = await request.post('/api/v1/compile', {data: {blueprint, include}});
    expect(rest.status()).toBe(200);
    const restResult = await rest.json();
    expect(restResult).toMatchObject({ok: true, value: {html: expect.stringContaining('<!doctype html>')}});

    const client = new Client({name: 'web-channel-test', version: '1.0.0'}, mode === 'modern'
      ? {versionNegotiation: {mode: {pin: '2026-07-28'}}}
      : {});
    try {
      await client.connect(new StreamableHTTPClientTransport(new URL('/api/mcp', baseURL)));
      expect(Boolean(client.getDiscoverResult())).toBe(mode === 'modern');
      expect((await client.listTools()).tools.map(tool => tool.name)).toEqual(tools);

      const invalid = await client.callTool({name: 'validate_blueprint', arguments: {blueprint: {}}});
      expect(invalid).toMatchObject({isError: true, structuredContent: {ok: false, errors: expect.arrayContaining([expect.objectContaining({code: 'REQUIRED', path: '$.version'})])}});
      const compiled = await client.callTool({name: 'compile_design', arguments: {blueprint, include, html: 'full'}});
      expect(compiled.isError).toBe(false);
      expect(compiled.structuredContent).toEqual(restResult);
    } finally {
      await client.close();
    }
  });
}

test('REST and MCP accept explicit 2.5 Blueprints and describe the warning fields', async ({baseURL, request}) => {
  const fixture = await request.get('/examples/dashboard-overview/blueprint.json');
  expect(fixture.status()).toBe(200);
  const blueprint = await fixture.json();
  expect(blueprint.catalogVersion).toBe('2.4.0');
  const grid = blueprint.tree.children.find(node => node.type === 'grid');
  expect(grid).toBeDefined();
  blueprint.catalogVersion = '2.5.0';
  grid.columns = 'two';
  grid.children = [1, 2, 3, 4].map(n => ({type: 'metric', label: `지표 ${n}`, value: '10'}));

  const args = {blueprint, catalogVersion: '2.5.0'};
  const validation = await request.post('/api/v1/validate', {data: args});
  expect(validation.status()).toBe(200);
  const restResult = await validation.json();
  expect(restResult).toMatchObject({ok: true, catalogVersion: '2.4.0', warnings: expect.arrayContaining([
    expect.objectContaining({code: 'CONTRACT_V03', severity: 'warning', contract: 'V03'}),
  ])});
  const mismatch = await request.post('/api/v1/validate', {data: {...args, catalogVersion: '2.4.0'}});
  expect(mismatch.status()).toBe(422);

  const schema = await (await request.get('/api/v1/schema?target=blueprint')).json();
  expect(schema.value.properties.catalogVersion.enum).toContain('2.5.0');
  const openapi = await (await request.get('/api/v1/openapi.json')).json();
  expect(openapi['x-catalogVersion']).toBe('2.4.0');

  const client = new Client({name: 'web-version-test', version: '1.0.0'});
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL('/api/mcp', baseURL)));
    const validated = await client.callTool({name: 'validate_blueprint', arguments: args});
    expect(validated.isError).toBe(false);
    expect(validated.structuredContent).toEqual(restResult);
    const include = ['html', 'manifest'];
    const rest = await request.post('/api/v1/compile', {data: {...args, include}});
    expect(rest.status()).toBe(200);
    const compiled = await client.callTool({name: 'compile_design', arguments: {...args, include, html: 'full'}});
    expect(compiled.structuredContent).toEqual(await rest.json());
    const {tools} = await client.listTools();
    const validate = tools.find(tool => tool.name === 'validate_blueprint');
    const expected = {severity: {enum: ['info', 'warning']}, contract: {type: 'string'}};
    expect(validate.outputSchema.properties.warnings.items.properties).toMatchObject(expected);
  } finally {
    await client.close();
  }
});

test('agent workflow: CLI, REST and MCP use identical platform inputs and results',async({baseURL,request})=>{
  test.setTimeout(120_000);
  // Independent REST and MCP clients, isolated from other E2E callers while retaining the production rate budget.
  const caller=()=>({'x-forwarded-for':randomUUID().replaceAll('-','').match(/.{4}/g).join(':')});
  const restHeaders=caller(),mcpHeaders=caller();
  const directory=await mkdtemp(join(tmpdir(),'kit-channel-parity-'));
  const cliFile=fileURLToPath(new URL('../../../scripts/kit.mjs',import.meta.url));
  const client=new Client({name:'platform-channel-parity',version:'1.0.0'});
  const palette='palette:static-kit';
  const propose={palette,mode:'dark',context:'dashboard'};
  const recommend={kind:'type-system',context:'dashboard',mode:'dark',selected:[palette,'subtoken-set:standard']};
  const compatibility={ids:[palette,'subtoken-set:standard'],mode:'dark',context:'dashboard'};
  const assembly={purpose:'work-dashboard',candidates:1,mode:'dark',palette,subtokenSet:'subtoken-set:standard',content:{title:'운영 현황',kpis:[{label:'완료',value:'12'},{label:'대기',value:'4'}]}};
  const revisedAssembly={purpose:'saas-landing',candidates:1,renderRevision:'responsive-1',content:{features:[{title:'A',body:'a'},{title:'B',body:'b'}]}};
  const include=['blueprint','manifest','standalone','css'];
  const cases=[
    ['propose','/api/v1/platform/propose-subtoken-sets','propose_subtoken_sets',propose,proposeSubtokenSets(propose)],
    ['propose','/api/v1/platform/propose-subtoken-sets','propose_subtoken_sets',{seeds:['#172554','#ffffff','#2563eb'],mode:'light'},proposeSubtokenSets({seeds:['#172554','#ffffff','#2563eb'],mode:'light'})],
    ['recommend','/api/v1/recommend','recommend_materials',recommend,recommendMaterials(recommend)],
    ['compatibility','/api/v1/compatibility','check_compatibility',compatibility,checkCompatibility(compatibility)],
    ['assemble','/api/v1/assemble','assemble_design',{...assembly,include},assembleDesign(assembly,{include})],
    ...RENDER_REVISIONS.map(renderRevision=>{const input={...revisedAssembly,renderRevision};return ['assemble','/api/v1/assemble','assemble_design',{...input,include},assembleDesign(input,{include})];}),
    ['propose','/api/v1/platform/propose-subtoken-sets','propose_subtoken_sets',{palette:'palette:not-registered'},proposeSubtokenSets({palette:'palette:not-registered'})],
  ];
  try{
    await client.connect(new StreamableHTTPClientTransport(new URL('/api/mcp',baseURL),{requestInit:{headers:mcpHeaders}}));
    const advertised=(await client.listTools()).tools.find(tool=>tool.name==='propose_subtoken_sets');
    expect(advertised.inputSchema.properties).toHaveProperty('palette');
    expect(advertised.inputSchema.properties).toHaveProperty('mode');
    const api=await (await request.get('/api/v1/openapi.json')).json();
    const schema=api.paths['/api/v1/platform/propose-subtoken-sets'].post.requestBody.content['application/json'].schema;
    expect(schema.oneOf).toEqual([{required:['palette']},{required:['seeds']}]);
    expect(api.paths['/api/v1/assemble'].post.requestBody.content['application/json'].schema.properties.renderRevision.enum).toEqual([...RENDER_REVISIONS]);
    expect((await client.listTools()).tools.find(tool=>tool.name==='assemble_design').inputSchema.properties.renderRevision.enum).toEqual([...RENDER_REVISIONS]);
    const candidates=[];
    for(const [i,[command,path,name,args,expected]] of cases.entries()){
      expect(expected.ok,command+' fixture').toBe(i!==cases.length-1);
      const file=join(directory,'request-'+i+'.json');
      await writeFile(file,JSON.stringify(args));
      let stdout;
      try{stdout=execFileSync(process.execPath,[cliFile,'platform',command,file],{encoding:'utf8',maxBuffer:8*1024*1024});expect(expected.ok).toBe(true);}
      catch(error){if(expected.ok||error.status!==1)throw error;stdout=error.stdout;}
      expect(JSON.parse(stdout)).toEqual(expected);
      const response=await request.post(path,{headers:restHeaders,data:args});
      expect(response.ok()).toBe(expected.ok);
      expect(await response.json()).toEqual(expected);
      const result=await client.callTool({name,arguments:args});
      expect(result.isError).toBe(!expected.ok);
      expect(result.structuredContent).toEqual(expected);
      if(command==='assemble')candidates.push({revision:args.renderRevision,value:expected.value.candidates[0].value});
    }
    expect(candidates.map(c=>c.revision)).toEqual([undefined,...RENDER_REVISIONS]);
    for(const {revision,value:candidate} of candidates){
    expect(candidate.blueprint.materials.renderRevision).toBe(revision);
    const args={blueprint:candidate.blueprint,include:['html','css'],html:'full'};
    const response=await request.post('/api/v1/compile',{headers:restHeaders,data:args});
    expect(response.ok()).toBe(true);
    const compiled=await response.json();
    expect(compiled.value.html).toBe(candidate.standalone);
    expect(compiled.value.css).toBe(candidate.css);
    const result=await client.callTool({name:'compile_design',arguments:args});
    expect(result.structuredContent).toEqual(compiled);
    }
  }finally{await client.close();await rm(directory,{recursive:true,force:true});}
});
