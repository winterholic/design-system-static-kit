const COLOR = /^#[0-9a-f]{6}$/i;

/** @typedef {{key:string,value:string,seed?:string,variable?:string,source?:string,ramp?:Record<string,string>}} ColorWorkbenchRow */
/** @typedef {{id:string,label:string,rows:ColorWorkbenchRow[]}} ColorWorkbenchLayer */
/** @typedef {{role:string,mode:string,from:string,originalStep:string,initial:string,adjusted:string}} ColorAdjustment */

/**
 * @param {{paletteSeeds?:Record<string,string>,mode:'light'|'dark',core:{ramps?:Record<string,Record<string,string>>,roles?:Record<string,string>,roleVariables?:Record<string,string>,vars:Record<string,string>,states?:Record<string,string>,components?:Record<string,Record<string,string>>,charts?:Record<string,any>},compiledTokens?:Record<string,string>,adjustments?:ColorAdjustment[]}} input
 * @returns {{mode:string,layers:ColorWorkbenchLayer[],resolvedTokens:[string,string][],adjustments:ColorAdjustment[]}|null}
 */
export function buildColorWorkbenchDisplay({paletteSeeds, mode, core, compiledTokens, adjustments = []}) {
  if (!core?.ramps || !core?.roles || !core?.roleVariables || !core?.states || !core?.components || !core?.charts) return null;

  const primitive = Object.entries(paletteSeeds ?? {}).map(([key, seed]) => ({
    key,
    value: seed,
    seed,
    ramp: core.ramps[key] ?? {},
  }));
  const semantic = Object.entries(core.roles).map(([key, value]) => ({
    key,
    value,
    variable: core.roleVariables?.[key] ?? '',
  }));
  const state = Object.entries(core.states).map(([key, value]) => ({key, value}));
  const component = Object.entries(core.components).flatMap(([name, values]) => Object.entries(values).map(([part, value]) => ({key: `${name}.${part}`, value})));
  const chart = [];
  for (const [name, series] of Object.entries(core.charts)) {
    if (!Array.isArray(series)) continue;
    for (const [index, value] of series.entries()) {
      const source = name === 'categorical' ? core.charts.categoricalSources?.[index]
        : name === 'sequential' ? core.charts.sequentialSource
          : name === 'diverging' ? index < 3 ? core.charts.divergingSources?.low : index === 3 ? 'neutral' : core.charts.divergingSources?.high
            : undefined;
      if (typeof value === 'string' && COLOR.test(value)) chart.push({key: `${name}.${index + 1}`, value, ...(source ? {source} : {})});
    }
  }
  const layers = [
    {id: 'primitive', label: 'Primitive · 시드와 Core 램프', rows: primitive},
    {id: 'semantic', label: 'Semantic · 역할과 CSS 변수', rows: semantic},
    {id: 'state', label: 'State · 상태별 값', rows: state},
    {id: 'component', label: 'Component · 구성 요소 의미 토큰', rows: component},
    {id: 'chart', label: 'Chart · 시각화 색과 출처', rows: chart},
  ];
  const resolvedTokens = Object.entries(compiledTokens ?? {}).filter(([, value]) => typeof value === 'string' && COLOR.test(value)).sort(([a], [b]) => a.localeCompare(b));
  return {
    mode,
    layers,
    resolvedTokens,
    adjustments: adjustments.filter(change => change.mode === mode),
  };
}
