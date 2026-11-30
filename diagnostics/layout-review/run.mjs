import {createRequire} from 'node:module';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join, resolve} from 'node:path';

const productRequire = createRequire(resolve(process.env.CANDIDATE_DIR, 'apps/web/package.json'));
const {chromium} = productRequire('@playwright/test');
const OUT = resolve(process.env.EVIDENCE_DIR ?? 'evidence');
const widths = [320, 390, 768, 1024, 1280, 1440];
const height = 900;
const views = [
  {id: 'explore-page-2', path: '/explore?page=2'},
  {id: 'components-list', path: '/components'},
  {id: 'color-wellness-calm', path: '/materials/color?palette=static-kit&set=wellness-calm&mode=light&tab=sets&page=1'},
  {id: 'typography-erp', path: '/materials/typography?preset=erp'},
  {id: 'data-table-playground', path: '/components/data-table?tab=playground'},
  {id: 'bottom-navigation-purpose-sticky', path: '/components/purpose/navigation/bottom?v_position=sticky&device=390', targeted: true},
  {id: 'studio', path: '/studio'},
];
const targets = [
  {id: 'baseline', base: process.env.BASELINE_BASE_URL, sha: process.env.BASELINE_SHA, dir: process.env.BASELINE_DIR},
  {id: 'candidate', base: process.env.CANDIDATE_BASE_URL, sha: process.env.CANDIDATE_SHA, dir: process.env.CANDIDATE_DIR},
];
const cssEscape = value => globalThis.CSS?.escape ? CSS.escape(value) : String(value).replace(/[^a-zA-Z0-9_-]/g, '\\$&');

function selectorFor(el) {
  if (el.id) return `#${cssEscape(el.id)}`;
  const parts = [];
  for (let n = el; n && n.nodeType === 1 && parts.length < 5; n = n.parentElement) {
    let p = n.localName;
    if (n.classList.length) p += `.${[...n.classList].slice(0, 2).map(cssEscape).join('.')}`;
    const parent = n.parentElement;
    if (parent) {
      const peers = [...parent.children].filter(x => x.localName === n.localName);
      if (peers.length > 1) p += `:nth-of-type(${peers.indexOf(n) + 1})`;
    }
    parts.unshift(p);
    if (n.parentElement?.id) { parts.unshift(`#${cssEscape(n.parentElement.id)}`); break; }
  }
  return parts.join(' > ');
}

async function pageMetrics(page, width) {
  return page.evaluate(({width, selectorForSource}) => {
    const selectorFor = el => {
      if (el.id) return `#${CSS.escape(el.id)}`;
      const parts = [];
      for (let n = el; n && n.nodeType === 1 && parts.length < 5; n = n.parentElement) {
        let p = n.localName;
        if (n.classList.length) p += `.${[...n.classList].slice(0, 2).map(c => CSS.escape(c)).join('.')}`;
        const parent = n.parentElement;
        if (parent) {
          const peers = [...parent.children].filter(x => x.localName === n.localName);
          if (peers.length > 1) p += `:nth-of-type(${peers.indexOf(n) + 1})`;
        }
        parts.unshift(p);
        if (n.parentElement?.id) { parts.unshift(`#${CSS.escape(n.parentElement.id)}`); break; }
      }
      return parts.join(' > ');
    };
    const visible = el => {
      const s = getComputedStyle(el), r = el.getBoundingClientRect();
      return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) > 0 && r.width > 0 && r.height > 0;
    };
    const rect = el => { const r = el.getBoundingClientRect(); return {x: r.x, y: r.y, width: r.width, height: r.height, top: r.top, right: r.right, bottom: r.bottom, left: r.left}; };
    const contrast = [];
    for (const el of document.querySelectorAll('h1,h2,h3,h4,p,li,a,button,label,th,td,dt,dd,summary,legend,figcaption,span,strong,em,small,code')) {
      if (!visible(el)) continue;
      const text = (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ');
      if (!text || text.length > 280 || el.children.length > 8) continue;
      const fg = getComputedStyle(el).color;
      const fgAlpha = (fg.match(/rgba?\(([^)]+)\)/)?.[1] ?? '').split(/[\s,\/]+/).filter(Boolean).map(Number);
      const translucentForeground = fgAlpha.length >= 4 && fgAlpha[3] < 0.995;
      let bg = null, bgSelector = null, composite = false;
      for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
        const s = getComputedStyle(n);
        if (s.backgroundImage && s.backgroundImage !== 'none') { composite = true; bgSelector ??= selectorFor(n); break; }
        if ([getComputedStyle(n, '::before').backgroundImage, getComputedStyle(n, '::after').backgroundImage].some(image => image && image !== 'none')) { composite = true; bgSelector ??= selectorFor(n); break; }
        const m = s.backgroundColor.match(/rgba?\(([^)]+)\)/);
        if (m) {
          const a = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number);
          if (a.length < 4 || a[3] >= 0.995) { bg = s.backgroundColor; bgSelector = selectorFor(n); break; }
        }
      }
      const swatch = el.closest('[class*="swatch"],[class*="palette"],[data-swatch],[data-color]');
      const style = getComputedStyle(el), px = Number.parseFloat(style.fontSize), weight = Number.parseInt(style.fontWeight, 10) || 400;
      const threshold = px >= 24 || (px >= 18.67 && weight >= 700) ? 3 : 4.5;
      const sourceKind = swatch ? 'color-swatch-or-palette-label' : composite ? 'image-or-composite-background' : bg ? 'solid-computed-background' : 'transparent-or-unresolved-background';
      const status = swatch || composite || !bg || translucentForeground ? 'hold' : 'measured';
      const rgb = s => { const a = s.match(/[\d.]+/g)?.map(Number) ?? []; return a.length >= 3 ? a.slice(0,3) : null; };
      const lum = color => { const c = rgb(color); if (!c) return null; const linear = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]; };
      const foregroundLum = lum(fg), backgroundLum = bg ? lum(bg) : null;
      const ratio = foregroundLum == null || backgroundLum == null ? null : (Math.max(foregroundLum, backgroundLum) + 0.05) / (Math.min(foregroundLum, backgroundLum) + 0.05);
      contrast.push({selector: selectorFor(el), text: text.slice(0, 180), foreground: fg, background: bg,
        backgroundSelector: bgSelector, fontSizePx: px, fontWeight: weight,
        threshold, sourceKind, status: status === 'measured' && ratio == null ? 'hold' : status, ratio: status === 'measured' ? ratio : null,
        result: status !== 'measured' || ratio == null ? 'hold' : ratio + 1e-5 >= threshold ? 'pass' : 'violation',
      });
    }
    const tables = [...document.querySelectorAll('table')].filter(visible).map(table => {
      const r = rect(table), s = getComputedStyle(table), parent = table.parentElement, pr = parent ? rect(parent) : null, ps = parent ? getComputedStyle(parent) : null;
      const cells = [...table.querySelectorAll('th,td')].filter(visible).map(el => ({selector: selectorFor(el), text: (el.innerText || '').trim().slice(0, 100), rect: rect(el), clientWidth: el.clientWidth, scrollWidth: el.scrollWidth}));
      let clippingAncestor = null, scrollAncestor = null;
      for (let n = parent; n && n !== document.body; n = n.parentElement) {
        const ns = getComputedStyle(n);
        if (!clippingAncestor && ['hidden','clip'].includes(ns.overflowX) && n.scrollWidth > n.clientWidth + 1) clippingAncestor = {selector: selectorFor(n), overflowX: ns.overflowX, clientWidth: n.clientWidth, scrollWidth: n.scrollWidth};
        if (!scrollAncestor && ['auto','scroll'].includes(ns.overflowX) && n.scrollWidth > n.clientWidth + 1) scrollAncestor = {selector: selectorFor(n), overflowX: ns.overflowX, clientWidth: n.clientWidth, scrollWidth: n.scrollWidth, tabIndex: n.tabIndex, role: n.getAttribute('role'), ariaLabel: n.getAttribute('aria-label'), focusable: n.tabIndex >= 0};
      }
      const extendsParent = Boolean(pr && (r.left < pr.left - 1 || r.right > pr.right + 1));
      return {selector: selectorFor(table), rect: r, clientWidth: table.clientWidth, scrollWidth: table.scrollWidth, parentSelector: parent ? selectorFor(parent) : null,
        parentRect: pr, parentClientWidth: parent?.clientWidth ?? null, parentScrollWidth: parent?.scrollWidth ?? null,
        overflowX: s.overflowX, parentOverflowX: ps?.overflowX ?? null, extendsParent, clippingAncestor, scrollAncestor,
        likelyClipped: Boolean(clippingAncestor || (extendsParent && !scrollAncestor)), horizontallyScrollable: Boolean(scrollAncestor || ['auto','scroll'].includes(s.overflowX)),
        clippedOrScrollable: table.scrollWidth > table.clientWidth + 1 || extendsParent || Boolean(clippingAncestor || scrollAncestor), cells};
    });
    const smallControls = [...document.querySelectorAll('a,button,input,select,textarea,[role="button"],[role="link"]')].filter(visible).map(el => {
      const r = rect(el); return {selector: selectorFor(el), text: (el.getAttribute('aria-label') || el.innerText || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 140), width: r.width, height: r.height, rect: r,
        below44: r.width < 44 || r.height < 44, visuallyHidden: Boolean(el.closest('.visually-hidden,[aria-hidden="true"]'))};
    }).filter(x => x.below44 && !x.visuallyHidden);
    const swatches = [...document.querySelectorAll('span[class*="seedChip"],span[class*="stepChip"],span[class*="stripChip"],span[class*="swatch"]:not([class*="swatches"]),span[class*="swatches"] > i,span[class*="swatches"] > span,i[class*="swatch"],[data-swatch],[data-color]')].filter(visible).map(el => ({selector: selectorFor(el), rect: rect(el), background: getComputedStyle(el).backgroundColor,
      backgroundImage: getComputedStyle(el).backgroundImage, purpose: 'color sample fill; no text contrast pair'}));
    const nonTextVisuals = [...document.querySelectorAll('img,svg,canvas,video,iframe')].filter(visible).map(el => ({selector: selectorFor(el), kind: el.localName, rect: rect(el), source: el.getAttribute('src') || el.getAttribute('data-src') || null,
      role: el.getAttribute('role'), ariaLabel: el.getAttribute('aria-label')}));
    const bottomNavSamples = [...document.querySelectorAll('.pf-bottom,[class*="bottomNav"],[class*="BottomNav"]')].filter(visible).map(el => {
      const r = rect(el), s = getComputedStyle(el);
      return {selector: selectorFor(el), position: s.position, rect: r, stickyRequested: el.hasAttribute('data-sticky'), width: r.width, height: r.height,
        parent: el.parentElement ? selectorFor(el.parentElement) : null, scrollHeight: el.parentElement?.scrollHeight ?? null, clientHeight: el.parentElement?.clientHeight ?? null};
    });
    const fixedBottom = [...document.querySelectorAll('nav,[role="navigation"],footer,[class*="bottomNav"],[class*="BottomNav"],.pf-bottom')].filter(visible).map(el => {
      const r = rect(el), s = getComputedStyle(el), x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
      const oldVisibility = el.style.visibility; el.style.visibility = 'hidden'; const under = document.elementFromPoint(x, y); el.style.visibility = oldVisibility;
      return {selector: selectorFor(el), position: s.position, rect: r, viewportBottomGap: innerHeight - r.bottom,
        elementAtCenter: under ? selectorFor(under) : null, coversMainAtCenter: Boolean(under && under.closest('main'))};
    }).filter(x => ['fixed','sticky'].includes(x.position) && x.rect.bottom >= innerHeight - 80);
    return {viewport: {width, height: innerHeight, devicePixelRatio}, page: {title: document.title, scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, scrollHeight: document.documentElement.scrollHeight}, contrast, tables, smallControls, swatches, nonTextVisuals, bottomNavSamples, fixedBottom};
  }, {width, selectorForSource: selectorFor.toString()});
}

async function captureTarget(browser, target) {
  const context = await browser.newContext({viewport: {width: 1280, height}, reducedMotion: 'no-preference'});
  const page = await context.newPage();
  const output = {id: target.id, sha: target.sha, pages: [], motion: [], studioMotion: []};
  for (const view of views) for (const width of widths) {
    await page.setViewportSize({width, height});
    let response = null, failure = null;
    try {
      response = await page.goto(new URL(view.path, target.base).href, {waitUntil: 'domcontentloaded', timeout: 60000});
      await page.locator('main').first().waitFor({state: 'visible', timeout: 15000});
      if (view.id === 'data-table-playground') {
        await page.waitForFunction(() => [...document.querySelectorAll('iframe')].some(frame => {
          try { return Boolean(frame.contentDocument?.querySelector('table')); } catch { return false; }
        }), {timeout: 15000}).catch(error => { failure = `any preview table wait: ${error}`; });
      } else if (view.targeted) {
        const mainPreview = page.locator('[data-testid="main-preview"]');
        if (await mainPreview.count()) {
          await mainPreview.scrollIntoViewIfNeeded();
          await mainPreview.locator('iframe').waitFor({state: 'visible', timeout: 15000}).catch(error => { failure = `main specimen iframe wait: ${error}`; });
          await page.waitForTimeout(250);
          await page.evaluate(() => scrollTo(0, 0));
        }
        await page.waitForTimeout(300);
      }
    } catch (error) { failure = String(error); }
    const status = response?.status() ?? null;
    const record = {view: view.id, targeted: Boolean(view.targeted), path: view.path, width, height, status, finalUrl: page.url(), failure, screenshot: null};
    if (status === 200) {
      await page.screenshot({path: join(OUT, 'screenshots', target.id, `${view.id}-${width}.png`), fullPage: true, animations: 'disabled'});
      record.screenshot = `screenshots/${target.id}/${view.id}-${width}.png`;
      record.metrics = await pageMetrics(page, width);
      record.embeddedFrames = [];
      for (const frame of page.frames().slice(1)) {
        try { record.embeddedFrames.push({url: frame.url(), metrics: await pageMetrics(frame, width)}); }
        catch (error) { record.embeddedFrames.push({url: frame.url(), error: String(error)}); }
      }
    }
    output.pages.push(record);
  }
  // Real Foundations Motion specimen: exercise hover in each media preference and record CSS + observed effect.
  for (const width of widths) {
    await page.setViewportSize({width, height});
    const path = '/materials/foundations?category=motion';
    const modes = [];
    for (const reducedMotion of ['no-preference','reduce']) {
      await page.emulateMedia({reducedMotion});
      const response = await page.goto(new URL(path, target.base).href, {waitUntil: 'domcontentloaded', timeout: 60000});
      const button = page.locator('[class*="motionDemo"] button').first();
      let observation = {mediaRequested: reducedMotion, mediaMatches: false, targetFound: await button.count() > 0, duration: null, transformBefore: null, transformAfter: null, animationCount: null, status: response?.status() ?? null};
      if (observation.targetFound && observation.status === 200) {
        await button.scrollIntoViewIfNeeded();
        observation = {...observation, ...(await button.evaluate(el => ({mediaMatches: matchMedia('(prefers-reduced-motion: reduce)').matches,
          duration: getComputedStyle(el).transitionDuration, transformBefore: getComputedStyle(el).transform,
          animationCount: el.getAnimations().length})))};
        const box = await button.boundingBox();
        if (box) { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.waitForTimeout(reducedMotion === 'reduce' ? 180 : 60); }
        observation.transformAfter = await button.evaluate(el => getComputedStyle(el).transform);
      }
      modes.push(observation);
    }
    output.motion.push({path, width, modes});
  }
  // Studio representative control: record whether an actual interaction has a measurable transition under each preference.
  for (const reducedMotion of ['no-preference','reduce']) {
    await page.emulateMedia({reducedMotion});
    const path = '/studio';
    const response = await page.goto(new URL(path, target.base).href, {waitUntil: 'domcontentloaded', timeout: 60000});
    const button = page.locator('main button:visible').first();
    const result = {path, reducedMotion, mediaMatches: await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches), status: response?.status() ?? null, targetFound: await button.count() > 0};
    if (result.status === 200 && result.targetFound) {
      result.before = await button.evaluate(el => ({text: el.innerText.trim().slice(0,100), transform: getComputedStyle(el).transform, transitionDuration: getComputedStyle(el).transitionDuration, animationName: getComputedStyle(el).animationName, animations: el.getAnimations().map(a => ({playState:a.playState, currentTime:a.currentTime, duration:a.effect?.getTiming().duration}))}));
      await page.getByRole('tab', {name: '디자인'}).click().catch(() => {});
      const dark = page.getByRole('radio', {name: /^다크/}).first();
      if (await dark.count() && await dark.isEnabled()) {
        result.interaction = 'select Studio dark mode';
        await dark.click();
        result.selected = await dark.isChecked();
      } else {
        result.interaction = 'hover first visible Studio control';
        await button.hover();
      }
      await page.waitForTimeout(180);
      result.after = await button.evaluate(el => ({transform: getComputedStyle(el).transform, transitionDuration: getComputedStyle(el).transitionDuration, animationName: getComputedStyle(el).animationName, animations: el.getAnimations().map(a => ({playState:a.playState, currentTime:a.currentTime, duration:a.effect?.getTiming().duration}))}));
      result.measurableMotion = result.before.transitionDuration !== '0s' || result.before.animationName !== 'none' || result.after.transform !== result.before.transform;
    }
    output.studioMotion.push(result);
  }
  await context.close();
  return output;
}

await mkdir(join(OUT, 'screenshots', 'candidate'), {recursive: true});
await mkdir(join(OUT, 'screenshots', 'baseline'), {recursive: true});
const browser = await chromium.launch({headless: true});
try {
  const results = [];
  for (const target of targets) results.push(await captureTarget(browser, target));
  const identity = {
    runId: process.env.GITHUB_RUN_ID ?? null,
    workflowCommit: process.env.GITHUB_SHA ?? null,
    productCandidateSha: process.env.CANDIDATE_SHA,
    comparisonBaselineSha: process.env.BASELINE_SHA,
    candidateBuildId: process.env.CANDIDATE_BUILD_ID,
    baselineBuildId: process.env.BASELINE_BUILD_ID,
    node: process.version,
    platform: `${process.platform}-${process.arch}`,
    playwrightVersion: JSON.parse(await readFile(resolve(productRequire.resolve('@playwright/test'), '..', 'package.json'), 'utf8')).version,
    chromiumVersion: browser.version(),
    runnerImage: process.env.RUNNER_IMAGE ?? null,
    viewports: widths.map(width => ({width,height})),
    views,
    overlayFiles: (process.env.OVERLAY_FILES ?? '').split(',').filter(Boolean),
    notes: [
      'Each product revision is built and served from its exact checkout; the diagnostics overlay is read from the Actions workflow checkout only.',
      'Screenshots cover 6 declared comparison paths x 6 viewports for each revision, plus a focused bottom-navigation route x 6 widths. Baseline non-200s are recorded unavailable and are not paired.',
      'Contrast uses computed foreground and the nearest opaque solid computed ancestor background. Image, gradient, swatch, and unresolved backgrounds are holds; this is a targeted sample, not a full accessibility pass.',
      'Target-size rows are CSS bounding-box observations (<44px on either axis), not a full WCAG target-size adjudication.',
    ],
  };
  const evidence = {identity, results};
  await writeFile(join(OUT, 'raw-results.json'), JSON.stringify(evidence, null, 2));
  const candidate = results.find(x => x.id === 'candidate');
  const prior = results.find(x => x.id === 'baseline');
  const baselinePools = prior.pages.flatMap(p => [p.metrics, ...(p.embeddedFrames ?? []).map(f => f.metrics)].filter(Boolean).map(metrics => ({page:p,metrics})));
  const counts = {screenshots: candidate.pages.filter(x => x.screenshot).length,
    pairedSampleScreenshots: candidate.pages.filter(x => x.screenshot && !x.targeted).length,
    targetedNavigationScreenshots: candidate.pages.filter(x => x.screenshot && x.targeted).length,
    baseline200: results.find(x => x.id === 'baseline').pages.filter(x => x.status === 200).length,
    baselineMissing: results.find(x => x.id === 'baseline').pages.filter(x => x.status !== 200).map(x => ({path:x.path,width:x.width,status:x.status})),
    contrast: {measured:0,pass:0,violation:0,hold:0}, smallTargets:0, tableCases:0, fixedBottomCases:0, bottomNavCases:0, swatches:0, nonTextVisuals:0};
  const pools = candidate.pages.flatMap(p => [p.metrics, ...(p.embeddedFrames ?? []).map(f => f.metrics)].filter(Boolean).map(metrics => ({page:p, metrics})));
  for (const {metrics} of pools) for (const row of metrics.contrast) { counts.contrast[row.result ?? row.status] = (counts.contrast[row.result ?? row.status] ?? 0) + 1; }
  counts.smallTargets = pools.reduce((n,{metrics}) => n + metrics.smallControls.length, 0);
  counts.tableCases = pools.reduce((n,{metrics}) => n + metrics.tables.length, 0);
  counts.fixedBottomCases = pools.reduce((n,{metrics}) => n + metrics.fixedBottom.length, 0);
  counts.bottomNavCases = pools.reduce((n,{metrics}) => n + metrics.bottomNavSamples.length, 0);
  counts.swatches = pools.reduce((n,{metrics}) => n + metrics.swatches.length, 0);
  counts.nonTextVisuals = pools.reduce((n,{metrics}) => n + metrics.nonTextVisuals.length, 0);
  await writeFile(join(OUT, 'summary.json'), JSON.stringify(counts, null, 2));
  const violations = pools.flatMap(({page:p,metrics}) => metrics.contrast.filter(x => x.result === 'violation').map(x => ({...x,path:p.path,width:p.width})));
  const holds = pools.flatMap(({page:p,metrics}) => metrics.contrast.filter(x => x.status === 'hold').map(x => ({...x,path:p.path,width:p.width})));
  const small = pools.flatMap(({page:p,metrics}) => metrics.smallControls.map(x => ({...x,path:p.path,width:p.width})));
  const tables = pools.flatMap(({page:p,metrics}) => metrics.tables.map(x => ({...x,path:p.path,width:p.width})));
  const baselineTables = baselinePools.flatMap(({page:p,metrics}) => metrics.tables.map(x => ({...x,path:p.path,width:p.width})));
  const candidatePageOverflows = candidate.pages.filter(p => p.metrics && p.metrics.page.scrollWidth > p.metrics.page.clientWidth + 1);
  const baselinePageOverflows = prior.pages.filter(p => p.metrics && p.metrics.page.scrollWidth > p.metrics.page.clientWidth + 1);
  const bottoms = pools.flatMap(({page:p,metrics}) => metrics.fixedBottom.map(x => ({...x,path:p.path,width:p.width})));
  const bottomNavs = pools.flatMap(({page:p,metrics}) => metrics.bottomNavSamples.map(x => ({...x,path:p.path,width:p.width})));
  const swatches = pools.flatMap(({page:p,metrics}) => metrics.swatches.map(x => ({...x,path:p.path,width:p.width})));
  const candidateContrast = new Map(pools.flatMap(({page:p,metrics}) => metrics.contrast.map(x => [`${p.path}|${p.width}|${x.selector}`, {...x,path:p.path,width:p.width}])));
  const baselineContrast = new Map(baselinePools.flatMap(({page:p,metrics}) => metrics.contrast.map(x => [`${p.path}|${p.width}|${x.selector}`, {...x,path:p.path,width:p.width}])));
  const pairedContrast = [...candidateContrast.entries()].flatMap(([key,now]) => {
    const before = baselineContrast.get(key);
    return before?.ratio != null && now.ratio != null ? [{path:now.path,width:now.width,selector:now.selector,before:before.ratio,after:now.ratio,change:now.ratio-before.ratio,foregroundBefore:before.foreground,foregroundAfter:now.foreground,backgroundBefore:before.background,backgroundAfter:now.background}] : [];
  });
  const md = [
    '# Linux Chromium layout review', '',
    `Run ${identity.runId}; workflow ${identity.workflowCommit}.`,
    `Candidate ${identity.productCandidateSha} (Build ID ${identity.candidateBuildId}); baseline ${identity.comparisonBaselineSha} (Build ID ${identity.baselineBuildId}).`,
    `Runtime: Node ${identity.node}; ${identity.platform}; Playwright ${identity.playwrightVersion}; Chromium ${identity.chromiumVersion}; ${identity.runnerImage}.`,
    `Overlay: ${identity.overlayFiles.join(', ')}. Candidate core comparison captures: ${counts.pairedSampleScreenshots}/36; extra bottom-navigation captures: ${counts.targetedNavigationScreenshots}/6. Baseline HTTP 200: ${prior.pages.filter(x => x.status === 200).length}/${views.length * widths.length}.`, '',
    '## Baseline routes without a paired capture', '',
    ...(counts.baselineMissing.length ? counts.baselineMissing.map(x => `- ${x.path} @ ${x.width}px: HTTP ${x.status ?? 'no response'} (not paired).`) : ['- None.']), '',
    '## Candidate contrast observations', '',
    `- Numeric solid-background samples: ${counts.contrast.pass + counts.contrast.violation}; pass ${counts.contrast.pass ?? 0}; below threshold ${violations.length}; hold ${counts.contrast.hold ?? 0}.`,
    '- The numeric rule is WCAG text contrast 4.5:1, or 3:1 for large text (24px or bold 18.67px). This targeted computed-color sample is not a full accessibility pass.',
    `- Same selector/path/width numeric pairs compared to the baseline: ${pairedContrast.length}.`,
    ...pairedContrast.filter(x => Math.abs(x.change) >= 0.01).map(x => `- CONTRAST CHANGE ${x.path} @${x.width}px selector=${x.selector}: ${x.before.toFixed(2)}→${x.after.toFixed(2)} (${x.change >= 0 ? '+' : ''}${x.change.toFixed(2)}); fg ${x.foregroundBefore}→${x.foregroundAfter}, bg ${x.backgroundBefore}→${x.backgroundAfter}.`),
    ...(violations.length ? violations.map(x => `- VIOLATION ${x.path} @${x.width}px selector=${x.selector}: fg ${x.foreground}, bg ${x.background} (${x.backgroundSelector}), ${x.ratio?.toFixed(2)}:1 / ${x.threshold}:1; “${x.text}”`) : ['- No measured pair fell below its selected threshold.']),
    ...(holds.length ? [`- Hold categories: ${[...new Set(holds.map(x => x.sourceKind))].join(', ')}. These rows retain selector, foreground/background where available, width, and reason in raw-results.json; no numeric pass is inferred.`,
      ...holds.slice(0, 30).map(x => `- HOLD ${x.path} @${x.width}px selector=${x.selector}: fg ${x.foreground}, bg ${x.background ?? 'unresolved'} (${x.backgroundSelector ?? 'none'}), kind=${x.sourceKind}, text="${x.text}".`)] : []),
    `- Color sample swatches: ${swatches.length} fill observations; these are visual color samples, not text foreground/background pairs. Image/SVG/canvas/video/iframe counts: ${counts.nonTextVisuals}; these were not assigned text contrast ratios.`,
    ...swatches.slice(0, 24).map(x => `- SWATCH ${x.path} @${x.width}px selector=${x.selector}: fill=${x.background}; image=${x.backgroundImage}; purpose=${x.purpose}.`), '',
    '## Reduced-motion observations', '',
    ...candidate.motion.map(row => {
      const np = row.modes.find(x => x.mediaRequested === 'no-preference'), reduce = row.modes.find(x => x.mediaRequested === 'reduce');
      return `- Foundations Motion @${row.width}px: no-preference match=${np?.mediaMatches}, transition=${np?.duration}, transform=${np?.transformBefore}→${np?.transformAfter}; reduce match=${reduce?.mediaMatches}, transition=${reduce?.duration}, transform=${reduce?.transformBefore}→${reduce?.transformAfter}; button=${reduce?.targetFound ? 'present' : 'missing'}.`;
    }),
    ...candidate.studioMotion.map(x => `- Studio interaction (${x.reducedMotion}): status=${x.status}, action=${x.interaction ?? 'not run'}, selected=${x.selected ?? 'n/a'}, control=${x.targetFound ? x.before?.text || 'present' : 'missing'}, transition=${x.before?.transitionDuration ?? 'n/a'}, animation=${x.before?.animationName ?? 'n/a'}, measured effect=${x.measurableMotion ?? 'not measured'}.`), '',
    '## Suspected layout issues', '',
    `- Candidate tables measured: ${tables.length}; likely clipped: ${tables.filter(x => x.likelyClipped).length}; horizontally scrollable: ${tables.filter(x => x.horizontallyScrollable).length}. Baseline tables measured: ${baselineTables.length}; likely clipped: ${baselineTables.filter(x => x.likelyClipped).length}; horizontally scrollable: ${baselineTables.filter(x => x.horizontallyScrollable).length}.`,
    ...[...baselineTables.map(x => ({...x, revision:'baseline'})), ...tables.map(x => ({...x, revision:'candidate'}))].filter(x => x.clippedOrScrollable).map(x => `- TABLE ${x.revision} ${x.path} @${x.width}px selector=${x.selector}: table ${x.clientWidth}/${x.scrollWidth}px, parent ${x.parentClientWidth}/${x.parentScrollWidth}px, extends parent=${x.extendsParent}, clip=${JSON.stringify(x.clippingAncestor)}, scroll=${JSON.stringify(x.scrollAncestor)}.`),
    `- Page horizontal overflow: candidate ${candidatePageOverflows.length} observations, baseline ${baselinePageOverflows.length}.`,
    ...candidatePageOverflows.map(p => { const frame = p.metrics.nonTextVisuals.find(x => x.kind === 'iframe'); return `- PAGE-OVERFLOW candidate ${p.path} @${p.width}px: document ${p.metrics.page.scrollWidth}/${p.metrics.page.clientWidth}px; iframe box=${frame ? `${frame.selector} ${frame.rect.x}–${frame.rect.right}px (${frame.rect.width}px)` : 'not found'}; embedded viewport/content overflow is a cause candidate, not proven from this geometry alone.`; }),
    ...baselinePageOverflows.map(p => `- PAGE-OVERFLOW baseline ${p.path} @${p.width}px: document ${p.metrics.page.scrollWidth}/${p.metrics.page.clientWidth}px.`),
    `- Visible controls with either CSS box axis under 44px: ${small.length} element-width observations. This is a geometry list, not a touch-device test.`,
    ...small.slice(0,40).map(x => `- SMALL ${x.path} @${x.width}px selector=${x.selector}: ${x.width}px × ${x.height}px “${x.text}”.`),
    `- Rendered bottom-nav targets: ${bottomNavs.length}; sticky-requested ${bottomNavs.filter(x => x.stickyRequested).length}.`,
    ...bottomNavs.map(x => `- NAV ${x.path} @${x.width}px selector=${x.selector}: position=${x.position}, sticky=${x.stickyRequested}, box=${x.width}px × ${x.height}px, scroll=${x.scrollHeight}/${x.clientHeight}px.`),
    `- Fixed/sticky bottom navigation candidates: ${bottoms.length}; observed center points over main content: ${bottoms.filter(x => x.coversMainAtCenter).length}.`,
    ...bottoms.filter(x => x.coversMainAtCenter).map(x => `- OVERLAP ${x.path} @${x.width}px selector=${x.selector}: ${JSON.stringify(x.rect)}; element at center ${x.elementAtCenter}.`), '',
    '## Scope and reading limits', '',
    '- Six-page × six-width captures are this run’s declared reproducible sample, with a separate bottom-navigation reproduction route at six widths. The prior worker report did not expose the exact route/state list in its shared result; this matrix is not claimed identical to the prior 36 screenshots.',
    '- A baseline route that returned a non-200 status is reported as unavailable rather than treated as a before/after pair. The candidate Data Table Playground preview uses a responsive renderer URL; the baseline exposes legacy tables. Full-page screenshots and raw JSON are included in the artifact.',
    '- Small-control, table, fixed-bottom, contrast, and motion observations identify reproduction targets and computed geometry; they do not certify full WCAG conformance or physical touch behavior.',
  ];
  await writeFile(join(OUT, 'report.md'), md.join('\n'));
  console.log(JSON.stringify({runId:identity.runId, productCandidateSha:identity.productCandidateSha, comparisonBaselineSha:identity.comparisonBaselineSha,
    candidateBuildId:identity.candidateBuildId, baselineBuildId:identity.baselineBuildId, node:identity.node, chromium:identity.chromiumVersion,
    screenshots:counts.screenshots, baseline200:counts.baseline200, baselineMissing:counts.baselineMissing.length, contrast:counts.contrast,
    smallTargets:counts.smallTargets, tableCases:counts.tableCases, fixedBottomCases:counts.fixedBottomCases, bottomNavCases:counts.bottomNavCases, swatches:counts.swatches, nonTextVisuals:counts.nonTextVisuals}, null, 2));
} finally { await browser.close(); }
