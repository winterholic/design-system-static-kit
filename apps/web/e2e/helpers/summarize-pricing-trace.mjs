import fs from 'node:fs';

const inputs = process.argv.slice(2);
if (inputs.length !== 2) throw new Error('usage: node summarize-pricing-trace.mjs <390.jsonl> <1280.jsonl>');
const summaries = [];
for (const path of inputs) {
  const events = fs.readFileSync(path, 'utf8').split(/\r?\n/).filter(Boolean).map(line => {
    const json = line.startsWith('[ci-rsc-server] ') ? line.slice('[ci-rsc-server] '.length) : line;
    return JSON.parse(json);
  });
  const selected = events.find(event => ['pricing-rsc', 'pricing-document'].includes(event.route) && event.stage === 'request-received' && event.selection?.visual === 'bold');
  if (!selected) throw new Error(`${path}: did not observe a pricing request with visual=bold`);
  const requestEvents = events.filter(event => event.requestId === selected.requestId);
  const stages = ['studio-handoff-start', 'first-headers-sent', 'first-response-bytes', 'core-assembleDesign-start', 'core-assembleDesign-end', 'studio-handoff-end', 'response-finished'];
  const found = Object.fromEntries(stages.map(stage => [stage, requestEvents.find(event => event.stage === stage)]));
  const missing = stages.filter(stage => !found[stage]);
  if (missing.length) throw new Error(`${path}: request ${selected.requestId} missing stages: ${missing.join(', ')}`);
  const order = stages.map(stage => requestEvents.indexOf(found[stage]));
  if (order.some((index, position) => position && index <= order[position - 1])) {
    throw new Error(`${path}: first headers/bytes → handoff → Core → response order did not hold for ${selected.requestId}`);
  }
  summaries.push({path, pid: selected.pid, requestId: selected.requestId, selection: selected.selection, eventOrder: stages.map(stage => ({stage, at: found[stage].at, elapsedMs: found[stage].elapsedMs, byteCount: found[stage].byteCount})), coreDurationMs: found['core-assembleDesign-end'].durationMs, responseBytes: found['response-finished'].byteCount});
}
fs.writeFileSync('evidence/focus-server-order.json', JSON.stringify(summaries, null, 2) + '\n');
console.log(JSON.stringify(summaries, null, 2));
