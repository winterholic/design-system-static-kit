/** Standalone function intentionally safe to serialize into page.evaluate.
 * An explicit fixture input enables Node unit tests of resource classification. */
export function summarizeEntryResources(input){
  const {entries,origin}=input??{entries:performance.getEntriesByType('resource'),origin:location.origin};
  const groups={script:{count:0,known:0,transfer:0,decoded:0},css:{count:0,known:0,transfer:0,decoded:0},svg:{count:0,known:0,transfer:0,decoded:0}};
  for(const entry of entries){
    const url=new URL(entry.name,origin);
    if(url.origin!==origin)continue;
    const path=url.pathname.toLowerCase();
    const kind=path.endsWith('.svg')||url.searchParams.get('part')==='svg'?'svg':path.endsWith('.css')?'css':path.endsWith('.js')||entry.initiatorType==='script'?'script':null;
    if(!kind)continue;
    const group=groups[kind];group.count++;
    if(entry.decodedBodySize>0||entry.encodedBodySize>0||entry.transferSize>0){
      group.known++;group.transfer+=entry.transferSize;group.decoded+=entry.decodedBodySize;
    }
  }
  return Object.fromEntries(Object.entries(groups).flatMap(([kind,g])=>[
    [kind+'Requests',g.count],[kind+'KnownSizes',g.known],
    ...(g.count===g.known?[[kind+'TransferBytes',g.transfer],[kind+'DecodedBytes',g.decoded]]:[])
  ]));
}
