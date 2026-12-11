# Agent workflow using registered materials

Use the same Core inputs in CLI, REST and MCP. Do not generate arbitrary CSS or assume that recommendation alone proves assembly success.

| Task | CLI after `npm run kit -- platform` | REST | MCP |
|---|---|---|---|
| Find materials | list query.json | GET /api/v1/platform/materials | list_platform_materials |
| Inspect material | detail query.json | GET /api/v1/platform/materials/{id} | get_platform_material |
| Recommend | recommend query.json | POST /api/v1/recommend | recommend_materials |
| Compatible sets | propose query.json | POST /api/v1/platform/propose-subtoken-sets | propose_subtoken_sets |
| Check combination | compatibility query.json | POST /api/v1/compatibility | check_compatibility |
| Assemble | assemble request.json | POST /api/v1/assemble | assemble_design |

The CLI writes a JSON service envelope to stdout; rejected Core requests exit 1 with the same diagnostic envelope. JSON syntax/file errors go to stderr. Choose material IDs from real results, retain the exact chosen IDs, inspect blocked/reason diagnostics, and explicitly request only needed output parts. CLI/REST use the Core default include when omitted; MCP defaults to manifest only, so set include explicitly for parity.

Example discovery JSON: `{"kind":"palette","limit":10}`. Set proposal: `{"palette":"palette:static-kit","mode":"light"}`. Example assembly request (a starting recipe, not a preverified claim):

```json
{"purpose":"work-dashboard","candidates":1,"content":{"title":"운영 현황","kpis":[{"label":"완료","value":"12"},{"label":"대기","value":"4"}]},"include":["blueprint","manifest"]}
```

```sh
npm run --silent kit -- platform assemble request.json > result.json
node --input-type=module -e 'import fs from "node:fs"; const r=JSON.parse(fs.readFileSync("result.json","utf8")); if(!r.ok) throw Error(JSON.stringify(r.errors)); fs.writeFileSync("assembled.json",JSON.stringify(r.value.candidates[0].value.blueprint),{flag:"wx"});'
npm run kit -- validate assembled.json
npm run kit -- build assembled.json --out output
npm run kit -- check output
```

Do not overwrite an existing Blueprint. The checker verifies every managed artifact against recompilation, not merely the presence of a manifest. For a rejected request, fix the indicated field using the diagnostic path and allowed alternatives; do not silently substitute a different design.

Candidate status: CLI commands and regression tests implemented; full CLI/REST/MCP journey and browser verification pending. No responsive revision or shell candidate adoption is implied.

### Channel contract correction

Registered-palette proposals must be advertised by both API channels, not only the CLI. REST schema requires exactly one of palette or seeds; MCP forwards the whole supported request (except transport catalogVersion) to Core. Context and mode are preserved. The browser integration test uses the actual HTTP endpoints and MCP client, runs the CLI with the identical request JSON, and compares Core envelopes and standalone/CSS replay. Tests are added, not yet observed passing.

Web #429 Layout Quality preflight failed on a syntax error in operations.mjs: the previous connector-side string replacement interpreted the literal regex terminator `$'` as a replacement expansion, injecting source text into the quoted pattern. Reconstructed the single proposal operation from the exact parent source via slicing (no replacement-string interpolation), preserving all other operations. No runtime parity result yet. Main Web #427 general 469/469, option matrix 30/30 and Verify #447 passed; composite gate still red.


### CLI startup isolation

Verify job 149681648272 failed the existing service substitution test: the new eager platform adapter imports six service exports even when validate/migrate/build is invoked against the deliberately minimal service stub. Load the adapter only for the `platform` command, preserving unknown-command usage, the existing service seam, stdout/stderr and exit codes. The original service substitution regression is unchanged; platform envelope and replay tests remain required. Web Layout Quality failures and the static sidebar failure are separate integration gates. CI rerun required.
