import {e, icon, button, href, initials, stateMarkup, num, statusDot, STATUS_HEADER, cplOf, vlOf, flowAttrs} from './util.mjs';
import {mediaArt as rawMediaArt, ornamentArt as rawOrnamentArt, ratioCss, portrait, heroDeco} from './art.mjs';
import {renderChart} from './chart.mjs';
import {renderExtendedChart} from './chart-presets.mjs';
import {CHART_PLATFORM_KINDS} from '../catalog/chart-rules.mjs';
import {highlight} from './highlight.mjs';
import {bentoPlan, layoutRev, FLOW_BUDGETS, loneFields} from '../layout.mjs';
import {SPACE} from '../spacing.mjs';
import {compositionAttrs} from '../composition.mjs';
import {expressionApplies, FEATURED_COLUMNS} from '../catalog/expression.mjs';
// 2.6.0 재료 렌더 코드(select-table.md)를 그대로 쓴다. 이 두 파일만 컴파일 경로가 읽는 재료 모듈이다(tests/materials-registry.test.mjs).
import {renderSelect} from '../materials/select.mjs';
import {renderDataTable} from '../materials/table.mjs';
import {renderButton} from '../materials/button.mjs';
import {renderInput} from '../materials/input.mjs';
import {renderCard} from '../materials/card.mjs';
import {renderNavigation} from '../materials/navigation.mjs';
import {renderModal} from '../materials/modal.mjs';
import {renderTabs} from '../materials/tabs.mjs';
import {renderTooltip} from '../materials/tooltip.mjs';
import {renderFeedback} from '../materials/feedback.mjs';

const PRIMARY_ICON = {info: 'info', success: 'check-circle', warning: 'alert-triangle', danger: 'alert-circle'};
const EMPTY_ICON = {'first-use': 'sparkles', search: 'search', filter: 'filter', forbidden: 'lock', offline: 'wifi-off', 'not-found': 'map-pin', error: 'alert-circle', success: 'check-circle', maintenance: 'settings'};
/** Status pages show the status code itself as the picture, the way operating systems and CDNs do; other kinds keep the illustration. */
const CODE = {'not-found': '404', error: '500', forbidden: '403', maintenance: '503'};
const TREND = {up: ['trending-up', '증가'], down: ['trending-down', '감소'], flat: ['minus', '변동 없음']};
const STAR = n => '★'.repeat(n) + '☆'.repeat(5 - n);
const bar = (n, c) => `<span class="kit-bar" style="width:${n}%"${c ? ` data-tone="${c}"` : ''}></span>`;

/** Each renderer: (node, depth, ctx, render) -> html. Heading level = min(depth, 6); only `section` raises depth. */
export function makeRenderer(b, design = null) {
  const ctx = {b, seq: 0, art: 0, gid: 0, anchors: [], arts: [], place: null};
  // Every picture placed on the page is logged with its content key (ids stripped) so the page rule P01 can report a repeated large picture. Thumbnails are small by design.
  const SMALL_PLACES = new Set(['summary', 'menu']);
  const artKey = svg => svg.replace(/^<svg[^>]*>|<\/svg>$/g, '').replace(/ id="[^"]*"/g, '').replace(/url\(#[^)]*\)/g, '').replace(/href="#[^"]*"/g, '');
  const logArt = (svg, kind, motif) => { if (svg && !SMALL_PLACES.has(ctx.place)) ctx.arts.push({place: ctx.place, kind, motif: motif ?? null, key: artKey(svg)}); return svg; };
  const mediaArt = (kind, ratio, ornament, label, variant, opts) => logArt(rawMediaArt(kind, ratio, ornament, label, variant, opts), kind, opts?.motif);
  const ornamentArt = (...args) => logArt(rawOrnamentArt(...args), 'ornament', null);
  const collect = n => { if (n.type === 'section' && n.anchor) ctx.anchors.push({anchor: n.anchor, title: n.title}); n.children?.forEach(collect); };
  collect(b.tree);
  const o = b.ornament;
  const R = {};
  const kids = (n, depth) => n.children.map(x => render(x, depth)).join('');
  const contentFlow = (node, count, cap, kind = 'plain') => {
    const flow = design?.byNode.get(node)?.flow;
    if (!flow) return flowAttrs(count, cap, kind);
    const attrs = flowAttrs(count, flow.cap, 'span');
    return attrs ? `${attrs} data-flow-min="${flow.minCell}" data-flow-gap="${flow.gap}"` : '';
  };
  const rev2 = layoutRev(b) === 2;
  /** 카탈로그 2.5.0: 표현력 필드(비율·강조 칸·풀쿼트·구역 간격·전폭 미디어)와 렌더러 수정 R2~R4. 2.4.0 이하는 속성을 하나도 더하지 않는다. */
  const x25 = expressionApplies(b);
  /** 칸이 작은 흐름(히어로 수치·사진 메뉴): 기본 알고리즘은 그대로 두고 칸 최소폭과 실제 gap 토큰 값만 밴드에 넘긴다. gap은 spacing 역할 이름이다. */
  const budgetFlow = (count, cap, budget, gapRole) => {
    const attrs = flowAttrs(count, cap, 'plain');
    return attrs ? `${attrs} data-flow-min="${FLOW_BUDGETS[budget].minCell}" data-flow-gap="${SPACE[b.density][gapRole]}"` : '';
  };
  const heading = (depth, text, id, cls = '') => `<h${Math.min(depth, 6)} id="${id}-title"${cls ? ` class="${cls}"` : ''}>${e(text)}</h${Math.min(depth, 6)}>`;
  const digits = x => Number(String(x).replace(/[^\d]/g, ''));
  const hashOf = text => [...String(text)].reduce((h, ch) => (h * 31 + ch.codePointAt(0)) % 100003, 7);
  /** A small deterministic sparkline for a metric: the shape follows the stated trend, the wobble follows the label. */
  const spark = n => {
    const h = hashOf(n.label + n.value), up = n.trend === 'up' ? 1 : n.trend === 'down' ? -1 : 0, pts = Array.from({length: 8}, (_, i) => { const base = 14 - up * (i - 3.5) * 1.5, wob = ((h >> i) % 5 - 2) * 1.1; return [i * 8, Math.max(3, Math.min(25, base + wob))]; });
    const line = pts.map((q, i) => (i ? 'L' : 'M') + num(q[0]) + ' ' + num(q[1])).join('');
    return `<svg class="kit-spark" viewBox="0 0 56 28" aria-hidden="true" focusable="false"><path d="${line}L56 28L0 28Z" class="sp-a"/><path d="${line}" class="sp-l"/><circle cx="${num(pts[7][0])}" cy="${num(pts[7][1])}" r="2.2" class="sp-d"/></svg>`;
  };
  /** Wordmark-style logo for a customer name: a small geometric mark picked from the name, plus one of four type treatments. */
  const logoMark = name => {
    const k = hashOf(name) % 8, shapes = [
      '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="3.2"/><circle cx="12" cy="12" r="3.4" fill="currentColor"/>',
      '<circle cx="9" cy="12" r="7" fill="currentColor" fill-opacity=".85"/><circle cx="15" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/>',
      '<rect x="4" y="4" width="16" height="16" rx="3" transform="rotate(45 12 12)" fill="currentColor"/>',
      '<path d="M12 3L22 20H2Z" fill="currentColor"/>',
      '<path d="M4 6H20M4 12H15M4 18H20" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" fill="none"/>',
      '<path d="M12 2L21 7V17L12 22L3 17V7Z" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
      '<path d="M3 20A9 9 0 0 1 21 20Z" fill="currentColor"/><circle cx="12" cy="8" r="3.4" fill="currentColor"/>',
      '<path d="M12 3V21M3 12H21" stroke="currentColor" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
    ];
    return `<svg class="kit-logo-mark" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${shapes[k]}</svg>`;
  };
  /** Comparison tables: a bare yes/no cell reads faster as a mark than as a word (the word stays for assistive tech). */
  const YES = /^(포함|지원|가능|제공|예|○|O|✓|✔)$/, NO = /^(없음|미지원|불가|아니오|×|X|✗|✕|—|-)$/;
  const PERSON = /^(담당자?|작성자|고객|이름|멤버|구성원|리뷰어|신청자|받는 ?분)$/;
  const eyebrow = t => t ? `<p class="kit-eyebrow">${e(t)}</p>` : '';
  const actionsRow = items => items?.length ? `<div class="kit-actions">${items.map(button).join('')}</div>` : '';
  const gid = () => 'g' + (ctx.gid++);
  const visual = (kind, ratio, label, motif) => kind === 'ornament' ? ornamentArt(o) : mediaArt(kind, ratio, o, label, 0, {motif, id: gid()});

  /** A page-header directly above a hero / empty-state would stack two display titles; it renders as a compact lead (or folds into the same title). */
  const norm = t => String(t ?? '').replace(/[\s.,!?·~…]/g, '');
  const leadOf = (h, next) => next?.type === 'hero' ? 'hero' : next?.type === 'empty-state' ? (norm(next.title) === norm(h.title) ? 'same' : 'state') : null;
  R.page = (n, d) => n.children.map((x, i) => { ctx.lead = x.type === 'page-header' ? leadOf(x, n.children[i + 1]) : null; return render(x, 2); }).join('');
  const metaRow = items => items?.length ? `<ul class="kit-doc-meta">${items.map((x, i) => `<li${i === 0 && /^v?\d+(\.\d+)+/.test(x) ? ' data-version="yes"' : ''}>${e(x)}</li>`).join('')}</ul>` : '';
  R['page-header'] = n => n.avatar
    ? `<header class="kit-page-header" data-profile="yes" data-align="start"${ctx.lead ? ` data-lead="${ctx.lead}"` : ''}><div class="kit-profile-banner" aria-hidden="true"></div><div class="kit-profile-main"><span class="kit-avatar kit-avatar-xl" data-art="portrait" aria-hidden="true">${portrait(n.avatar)}</span><div class="kit-profile-id">${eyebrow(n.eyebrow)}<h1>${e(n.title)}</h1>${n.description ? `<p>${e(n.description)}</p>` : ''}${metaRow(n.meta)}</div>${actionsRow(n.actions)}</div>${n.stats ? `<dl class="kit-profile-stats"${rev2 ? budgetFlow(n.stats.length, Math.min(n.stats.length, 4), 'stat', 'gap') : ''}>${n.stats.map(x => `<div><dt>${e(x.label)}</dt><dd>${e(x.value)}</dd></div>`).join('')}</dl>` : ''}</header>`
    : `<header class="kit-page-header" data-align="${n.align ?? 'start'}"${ctx.lead ? ` data-lead="${ctx.lead}"` : ''}>${eyebrow(n.eyebrow)}<h1>${e(n.title)}</h1>${n.description ? `<p>${e(n.description)}</p>` : ''}${metaRow(n.meta)}${n.stats ? `<dl class="kit-profile-stats">${n.stats.map(x => `<div><dt>${e(x.label)}</dt><dd>${e(x.value)}</dd></div>`).join('')}</dl>` : ''}${actionsRow(n.actions)}</header>`;
  R.hero = (n, d, id) => {
    const variant = design?.byNode.get(n)?.page?.heroForm ?? n.variant;
    const art = ['split', 'product'].includes(variant) && n.visual ? (n.visual === 'ornament' ? ornamentArt(o) : mediaArt(n.visual, '4:3', o, '', 0, {motif: n.motif, id: gid()})) : '';
    if (art && n.visual !== 'ornament' && design?.page?.artStart === 'after-hero') ctx.art++;
    const decorative = art.replace(' role="img" aria-label=""', ' aria-hidden="true"');
    const deco = !decorative && ['statement', 'cover'].includes(variant) ? `<div class="kit-hero-deco" aria-hidden="true">${heroDeco(variant, o)}</div>` : '';
    const facts = n.facts ? `<dl class="kit-hero-facts"${rev2 ? budgetFlow(n.facts.length, Math.min(n.facts.length, 4), 'fact', 'item') : ''}>${n.facts.map(f => `<div><dt>${e(f.label)}</dt><dd>${e(f.value)}</dd></div>`).join('')}</dl>` : '';
    const frame = ['chart', 'diagram'].includes(n.visual) ? ' data-frame="window"' : '';
    return `<section class="kit-hero" data-variant="${variant}"${decorative ? ' data-visual="yes"' : ''}${x25 && decorative && n.ratio && n.ratio !== 'even' ? ` data-ratio="${n.ratio}"` : ''} aria-labelledby="${id}-title"><div class="kit-hero-copy" data-cpl="${cplOf(n.title)}">${eyebrow(n.eyebrow)}${heading(d, n.title, id)}<p>${e(n.body)}</p>${actionsRow([n.action, n.secondaryAction].filter(Boolean))}${facts}</div>${decorative ? `<div class="kit-hero-visual"${frame}>${decorative}</div>` : ''}${deco}</section>`;
  };
  R.section = (n, d, id) => `<section class="kit-section" data-surface="${n.surface === 'flat' ? 'plain' : n.surface ?? 'plain'}"${x25 && (n.surface === 'plain' || n.surface === 'flat') ? ' data-fill="none"' : ''}${x25 && n.surface === 'flat' ? ' data-flat="yes"' : ''}${x25 && n.space && n.space !== 'normal' ? ` data-space="${n.space}"` : ''}${n.align === 'center' ? ' data-align="center"' : ''}${n.anchor ? ` id="s-${n.anchor}"` : ''} aria-labelledby="${id}-title"><div class="kit-section-inner"><header class="kit-section-head">${eyebrow(n.eyebrow)}${heading(d, n.title, id)}${n.description ? `<p class="kit-section-desc">${e(n.description)}</p>` : ''}</header>${kids(n, d + 1)}</div></section>`;
  R.grid = (n, d) => x25 && n.children[0]?.featured === 'yes' && FEATURED_COLUMNS.includes(n.columns)
    ? `<div class="kit-grid" data-columns="${n.columns}" data-flow-featured data-n="${n.children.length}" data-cap="${{three: 3, four: 4}[n.columns]}">${kids(n, d)}</div>`
    : `<div class="kit-grid" data-columns="${n.columns}"${flowAttrs(n.children.length, {two: 2, three: 3, four: 4}[n.columns], design ? 'span' : n.children.every(c => c.type === 'metric' || (c.type === 'card' && c.visual)) ? 'dense' : 'span')}>${kids(n, d)}</div>`;
  R.split = (n, d) => `<div class="kit-split" data-reverse="${n.reverse ?? 'normal'}" data-align="${n.align ?? 'center'}" data-ratio="${n.ratio ?? 'even'}">${n.children.map(x => `<div class="kit-split-cell">${render(x, d)}</div>`).join('')}</div>`;
  R.aside = (n, d) => {
    const main = `<div class="kit-aside-main">${render(n.children[0], d)}</div>`, side = `<aside class="kit-aside-side" aria-label="${e(n.label)}">${render(n.children[1], d)}</aside>`;
    return `<div class="kit-aside" data-side="${n.side}" data-sticky="${n.sticky ?? 'no'}" data-size="${n.size ?? 'narrow'}">${n.side === 'start' ? side + main : main + side}</div>`;
  };
  R.bento = (n, d) => {
    const plan = bentoPlan(n.children, {pair: rev2});
    const cells = plan.map(p => {
      const child=n.children[p.index], rendered=render(child,d);
      const html=['responsive-3','responsive-4'].includes(b.materials?.renderRevision)&&child.type==='media'
        ? rendered.replace('preserveAspectRatio="xMidYMid slice"','preserveAspectRatio="xMidYMid meet"')
        : rendered;
      return `<div class="kit-bento-cell" data-cell="${p.cell}"${p.tail ? ' data-tail' : ''}>${html}</div>`;
    }).join('');
    return `<div class="kit-bento" data-count="${n.children.length}" data-feature="${plan[0].cell === 'feature' ? 'yes' : 'no'}">${cells}</div>`;
  };
  R.tabs = (n, d, id) => {
    const tabs = n.children.map((t, i) => `<button type="button" role="tab" id="${id}-tab-${i}" aria-controls="${id}-panel-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${e(t.label)}</button>`).join('');
    const panels = n.children.map((t, i) => `<div role="tabpanel" class="kit-tabpanel" id="${id}-panel-${i}" aria-labelledby="${id}-tab-${i}"${i ? ' hidden' : ''} tabindex="0">${kids(t, d)}</div>`).join('');
    return `<div class="kit-tabs" data-variant="${n.variant ?? 'underline'}" data-tabs><div class="kit-tablist" role="tablist" aria-label="${e(n.children.map(t => t.label).join(' · '))}">${tabs}</div>${panels}</div>`;
  };
  R.kanban = (n, d) => `<div class="kit-kanban" role="group" aria-label="칸반 보드" tabindex="0">${n.children.map(x => render(x, d)).join('')}</div>`;
  R.lane = (n, d, id) => `<section class="kit-lane" aria-labelledby="${id}-title"><header>${heading(d, n.title, id)}<span class="kit-count" aria-label="${n.children.length}개">${n.children.length}</span></header>${n.children.length ? `<div class="kit-lane-cards">${kids(n, d + 1)}</div>` : '<p class="kit-muted">비어 있습니다.</p>'}</section>`;
  R.task = n => `<article class="kit-task">${n.label ? `<span class="kit-badge">${e(n.label)}</span>` : ''}<strong>${e(n.title)}</strong><footer>${n.assignee ? `<span class="kit-avatar" aria-hidden="true">${e(initials(n.assignee))}</span><span>${e(n.assignee)}</span>` : ''}${n.priority ? `<span class="kit-priority" data-priority="${n.priority}">${icon(n.priority === '높음' ? 'arrow-up' : n.priority === '낮음' ? 'arrow-down' : 'minus')}${n.priority}</span>` : ''}</footer></article>`;
  R.timeline = (n, d, id) => ['release', 'log'].includes(n.variant) ? `<section class="kit-timeline" data-variant="${n.variant}" aria-labelledby="${id}-title">${heading(d, n.title, id)}<ol>${n.items.map(x => `<li${x.status ? ` data-status="${x.status}"` : ''}><div class="kit-rel-meta"><span class="kit-rel-ver">${e(x.time)}</span>${x.date ? `<time>${e(x.date)}</time>` : ''}${x.status ? `<span class="kit-badge">${x.status}</span>` : ''}</div><div class="kit-rel-body"><strong>${e(x.title)}</strong>${x.description ? `<p>${e(x.description)}</p>` : ''}${x.changes ? `<ul class="kit-changes">${x.changes.map(c => `<li data-kind="${c.kind}"><span class="kit-change-kind">${c.kind}</span><span>${e(c.text)}</span></li>`).join('')}</ul>` : ''}</div></li>`).join('')}</ol></section>` : `<section class="kit-timeline" data-variant="${n.variant ?? 'line'}" aria-labelledby="${id}-title">${heading(d, n.title, id)}<ol${design?.byNode.get(n)?.sequence ? contentFlow(n, n.items.length, 3) : ''}>${n.items.map(x => `<li${x.status ? ` data-status="${x.status}"` : ''}><span class="kit-dot" aria-hidden="true">${x.status === '완료' ? icon('check') : ''}</span><div><time>${e(x.time)}</time><strong>${e(x.title)}</strong>${x.description ? `<p>${e(x.description)}</p>` : ''}${x.status ? `<span class="kit-badge">${x.status}</span>` : ''}</div></li>`).join('')}</ol></section>`;
  R.steps = (n, d, id) => `<section class="kit-steps" data-layout="${n.layout ?? 'vertical'}" aria-labelledby="${id}-title">${heading(d, n.title, id)}<ol${n.layout === 'horizontal' ? contentFlow(n, n.items.length, 4) : n.layout === 'cards' ? contentFlow(n, n.items.length, 3) : design?.byNode.get(n)?.sequence ? contentFlow(n, n.items.length, 4) : ''}>${n.items.map(x => `<li><strong>${e(x.title)}</strong>${x.description ? `<p>${e(x.description)}</p>` : ''}</li>`).join('')}</ol></section>`;
  R.reel = (n, d, id) => `<section class="kit-reel"${n.title ? ` aria-labelledby="${id}-title"` : ' aria-label="가로로 넘겨 보기"'}>${n.title ? heading(d, n.title, id) : ''}<div class="kit-reel-track" role="region" aria-label="${e(n.title ?? '가로로 넘겨 보기')}" tabindex="0">${n.children.map(x => `<div class="kit-reel-item">${render(x, d + 1)}</div>`).join('')}</div></section>`;
  R['master-detail'] = (n, d, id) => `<section class="kit-md" aria-labelledby="${id}-title">${heading(d, n.title, id)}<div class="kit-md-grid"><ul class="kit-md-list">${n.items.map((x, i) => `<li${i === n.selected ? ' aria-current="true"' : ''} data-state="${x.state ?? 'read'}"><strong>${e(x.title)}</strong>${x.meta ? `<span class="kit-muted">${e(x.meta)}</span>` : ''}<p>${e(x.preview)}</p>${x.state === 'unread' ? '<span class="kit-badge">읽지 않음</span>' : ''}</li>`).join('')}</ul><article class="kit-md-detail"><h${Math.min(d + 1, 6)}>${e(n.detail.title)}</h${Math.min(d + 1, 6)}>${n.detail.meta ? `<p class="kit-muted">${e(n.detail.meta)}</p>` : ''}<div>${n.detail.body.split(/\n\n+/).map(p => `<p>${e(p)}</p>`).join('')}</div></article></div></section>`;
  R.chat = (n, d, id) => `<section class="kit-chat" aria-labelledby="${id}-title">${heading(d, n.title, id)}<ol class="kit-chat-log">${n.messages.map(m => `<li data-from="${m.from}"><span class="kit-avatar" aria-hidden="true">${e(initials(m.name))}</span><div><p class="kit-chat-meta"><strong>${e(m.name)}</strong>${m.time ? ` <time>${e(m.time)}</time>` : ''}</p><p class="kit-bubble">${e(m.text)}</p></div></li>`).join('')}</ol></section>`;
  R.calendar = (n, d, id) => {
    const first = new Date(Date.UTC(n.year, n.month - 1, 1)).getUTCDay(), days = new Date(Date.UTC(n.year, n.month, 0)).getUTCDate();
    const byDay = new Map(); n.events.forEach(ev => byDay.set(ev.day, [...(byDay.get(ev.day) ?? []), ev]));
    const cells = []; for (let i = 0; i < first; i++) cells.push('<td class="kit-off"></td>'); for (let day = 1; day <= days; day++) cells.push(`<td${byDay.has(day) ? ' data-event="yes"' : ''}><span class="kit-day"${day === n.today ? ' aria-current="date"' : ''}>${day}${day === n.today ? '<span class="kit-sr"> 오늘</span>' : ''}</span>${byDay.has(day) ? `<ul>${byDay.get(day).map(ev => `<li${ev.tone ? ` data-tone="${ev.tone}"` : ''}>${ev.time ? `<time>${e(ev.time)}</time> ` : ''}${e(ev.title)}</li>`).join('')}</ul>` : ''}</td>`);
    while (cells.length % 7) cells.push('<td class="kit-off"></td>');
    const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(`<tr>${cells.slice(i, i + 7).join('')}</tr>`);
    const wd = ['일', '월', '화', '수', '목', '금', '토'];
    return `<section class="kit-calendar" aria-labelledby="${id}-title">${heading(d, n.title, id)}<div class="kit-table-scroll" tabindex="0" role="region" aria-label="${n.year}년 ${n.month}월 달력"><table><caption>${n.year}년 ${n.month}월</caption><thead><tr>${wd.map(w => `<th scope="col">${w}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>${n.events.length ? `<ul class="kit-cal-agenda" aria-hidden="true">${[...n.events].sort((a, b) => a.day - b.day).map(ev => `<li${ev.tone ? ` data-tone="${ev.tone}"` : ''}><time>${n.month}월 ${ev.day}일${ev.time ? ' ' + e(ev.time) : ''}</time><span>${e(ev.title)}</span></li>`).join('')}</ul>` : ''}</section>`;
  };
  R.card = (n, d, id) => {
    const v = n.variant ?? 'basic';
    const flag = n.visual && n.badge ? `<span class="kit-card-flag">${e(n.badge)}</span>` : '';
    const art = n.visual ? `<div class="kit-card-media" style="aspect-ratio:${ratioCss(n.ratio ?? '16:9')}">${mediaArt(n.visual, n.ratio ?? '16:9', o, '', ctx.art++, {motif: n.motif, id: gid()}).replace(' role="img" aria-label=""', ' aria-hidden="true"')}${flag}</div>` : '';
    const link = v === 'link' ? `<a class="kit-stretch" href="${href(n.action.href)}"${n.action.href.startsWith('https:') ? ' rel="noreferrer noopener"' : ''}>${heading(d, n.title, id)}</a>` : heading(d, n.title, id);
    const off = n.price && n.listPrice && digits(n.listPrice) > digits(n.price) ? Math.round((1 - digits(n.price) / digits(n.listPrice)) * 100) : 0;
    const price = n.price ? `<p class="kit-card-price"><strong>${e(n.price)}</strong>${n.listPrice ? `<s>${e(n.listPrice)}</s>` : ''}${off ? `<span class="kit-discount">${off}%<span class="kit-sr"> 할인</span></span>` : ''}</p>` : '';
    const rating = n.rating ? `<p class="kit-rating"><span aria-hidden="true">★</span><span class="kit-sr">평점 </span>${e(n.rating)}${n.reviews ? ` <span class="kit-muted">(${e(n.reviews)})</span>` : ''}</p>` : '';
    const foot = n.author ? `<footer class="kit-card-foot"><span class="kit-avatar" aria-hidden="true">${e(initials(n.author))}</span><span>${e(n.author)}</span>${n.meta ? `<span class="kit-meta">${e(n.meta)}</span>` : ''}</footer>` : '';
    return `<article class="kit-card" data-variant="${v}"${n.price ? ' data-product="yes"' : ''}${x25 && n.featured ? ' data-featured="yes"' : ''}>${art}<div class="kit-card-body">${n.icon ? `<span class="kit-card-icon">${icon(n.icon)}</span>` : ''}${n.meta && !n.author ? `<span class="kit-meta">${e(n.meta)}</span>` : ''}${n.badge && !n.visual ? `<span class="kit-badge" data-tone="brand">${e(n.badge)}</span>` : ''}${link}<p>${e(n.body)}</p>${price}${rating}${n.action ? (v === 'link' ? `<span class="kit-link-label" aria-hidden="true">${e(n.action.label)} ${icon('arrow-right')}</span>` : button(n.action)) : ''}${foot}</div></article>`;
  };
  R.metric = n => `<dl class="kit-metric"${n.trend ? ' data-spark="yes"' : ''}>${n.trend ? spark(n) : ''}<dt>${e(n.label)}</dt><dd data-vl="${vlOf(n.value)}">${e(n.value)}</dd>${n.trend || n.detail ? `<dd class="kit-metric-foot">${n.trend ? `<span class="kit-trend" data-trend="${n.trend}">${icon(TREND[n.trend][0])}<span class="kit-sr">${TREND[n.trend][1]}</span>${e(n.delta)}</span>` : ''}${n.detail ? `<span class="kit-muted">${e(n.detail)}</span>` : ''}</dd>` : ''}</dl>`;
  R.table = (n, d, id) => { const tableDesign = design?.byNode.get(n)?.table; const cellAttrs = i => { const c = tableDesign?.columns[i]; return c ? ` data-column-min="${c.minWidth}" data-column-align="${c.align}" data-column-wrap="${c.wrap}"` : ''; }; const s = n.state ?? (n.rows.length ? 'ready' : 'empty'); return `<section class="kit-table-wrap" data-variant="${n.variant ?? 'plain'}" aria-labelledby="${id}-title">${heading(d, n.title, id)}${stateMarkup(s)}${['ready', 'partial'].includes(s) ? `<div class="kit-table-scroll" tabindex="0" role="region" aria-label="${e(n.caption)}"><table${tableDesign ? ` data-table-min="${tableDesign.minimumWidth}"` : ''}><caption>${e(n.caption)}</caption><thead><tr>${n.columns.map((c, i) => `<th scope="col"${cellAttrs(i)}>${e(c)}</th>`).join('')}</tr></thead><tbody>${n.rows.map(r => `<tr>${r.map((c, i) => i === 0 ? `<th scope="row"${cellAttrs(i)}>${e(c)}</th>` : STATUS_HEADER.test(n.columns[i] ?? '') ? `<td${cellAttrs(i)}><span class="kit-badge"${statusDot(c) ? ` data-dot="${statusDot(c)}"` : ''}>${e(c)}</span></td>` : YES.test(c.trim()) ? `<td${cellAttrs(i)}><span class="kit-yes">${icon('check')}<span class="kit-sr">${e(c)}</span></span></td>` : NO.test(c.trim()) ? `<td${cellAttrs(i)}><span class="kit-no"><span aria-hidden="true">—</span><span class="kit-sr">${e(c)}</span></span></td>` : PERSON.test((n.columns[i] ?? '').trim()) ? `<td${cellAttrs(i)}><span class="kit-person"><span class="kit-avatar" aria-hidden="true">${e(initials(c))}</span>${e(c)}</span></td>` : `<td${cellAttrs(i)}>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}</section>`; };
  // 2.6.0 select-control·data-table: Blueprint 값을 재료 렌더러 인자로 옮길 뿐 마크업은 재료가 만든다. DOM id는 "select-"·"table-" 접두를 붙여 생성 id(block-N, field-*)와 겹치지 않게 한다.
  R['select-control'] = n => renderSelect({
    id: 'select-' + n.id, label: n.label,
    options: n.options.map(o => ({value: o.value, label: o.label, ...(o.group ? {group: o.group} : {}), ...(o.disabled === 'yes' ? {disabled: true} : {})})),
    mode: n.mode, search: n.search, size: n.size, shape: n.shape, maxMenuHeight: n.maxMenuHeight,
    ...(n.mode === 'multiple' ? {values: n.values ?? []} : {value: n.value ?? null}),
    state: n.state === 'disabled' ? 'ready' : n.state, disabled: n.state === 'disabled',
    required: n.requirement === 'required', placeholder: n.placeholder, message: n.message,
  });
  R['data-table'] = (n, d, id) => `<section class="kit-data-block" aria-labelledby="${id}-title">${heading(d, n.title, id)}${renderDataTable({
    id: 'table-' + n.id,
    columns: n.columns.map(c => ({id: c.id, label: c.label, ...(c.sortable ? {sortable: c.sortable === 'yes'} : {}), ...(c.hideBelow ? {hideBelow: c.hideBelow} : {})})),
    rows: n.rows.map(row => ({...row})),
    density: n.density, responsive: n.responsive, state: n.state, sortable: n.sortable === 'yes', selectable: n.selectable === 'yes', message: n.message,
  })}</section>`;

  const ctlId = (n, id) => n.id ? `ctl-id-${n.id}` : `ctl-generated-${id}`;
  const controlInput = n => { const {type, ...input} = n; return input; };
  const refIds = value => typeof value === 'string' ? value.trim().split(/\s+/).filter(Boolean).map(x => `ctl-id-${x}`).join(' ') : '';
  R['button-control'] = (n, d, id) => { const v = controlInput(n); return renderButton({...v, id: ctlId(n, id), ...(n.describedBy ? {describedBy: refIds(n.describedBy)} : {}), ...(n.labelledBy ? {labelledBy: refIds(n.labelledBy)} : {})}); };
  R['input-control'] = (n, d, id) => { const v = controlInput(n); return renderInput({...v, id: ctlId(n, id), name: n.name ?? ctlId(n, id)}); };
  R['card-surface'] = (n, d, id) => renderCard({...controlInput(n), id: ctlId(n, id), href: n.href ?? '#main'});
  R['navigation-menu'] = (n, d, id) => renderNavigation({...controlInput(n), id: ctlId(n, id)});
  R['modal-dialog'] = (n, d, id) => renderModal({...controlInput(n), id: ctlId(n, id), body: (n.body ?? []).map((item, i) => item.slot === 'input' ? {...item, id: `${ctlId(n, id)}-${item.id ?? `field-${i + 1}`}`} : item)});
  R['tabs-control'] = (n, d, id) => renderTabs({...controlInput(n), id: ctlId(n, id)});
  R.tooltip = (n, d, id) => renderTooltip({...controlInput(n), id: ctlId(n, id)});
  R['feedback-message'] = (n, d, id) => renderFeedback({...controlInput(n), id: ctlId(n, id)});
  R.list = (n, d, id) => { const s = n.state ?? (n.items.length ? 'ready' : 'empty'), v = n.variant ?? 'divided'; return `<section class="kit-list" data-variant="${v}" aria-labelledby="${id}-title">${heading(d, n.title, id)}${stateMarkup(s)}${['ready', 'partial'].includes(s) ? `<ul>${n.items.map(x => `<li>${v === 'check' ? `<span class="kit-check" aria-hidden="true">${icon('check')}</span>` : x.icon ? `<span class="kit-li-icon">${icon(x.icon)}</span>` : ''}<div><strong>${e(x.title)}</strong>${x.description ? `<p>${e(x.description)}</p>` : ''}${x.meta ? `<span class="kit-muted">${e(x.meta)}</span>` : ''}</div>${x.status ? `<span class="kit-badge" data-status="${x.status}"${statusDot(x.status) ? ` data-dot="${statusDot(x.status)}"` : ''}>${e(x.status)}</span>` : ''}</li>`).join('')}</ul>` : ''}</section>`; };
  R.form = (n, d, id) => {
    const fieldHTML = f => {
      const fid = 'field-' + f.id, req = (f.requirement ?? (['checkbox', 'switch'].includes(f.type) ? 'optional' : 'required')) === 'required', helpId = f.help ? ` aria-describedby="${fid}-help"` : '';
      const tag = req ? '<span class="kit-muted">(필수)</span>' : '<span class="kit-muted">(선택)</span>', R_ = req ? ' required' : '', help = f.help ? `<p class="kit-help" id="${fid}-help">${e(f.help)}</p>` : '';
      if (f.type === 'textarea') return `<div class="kit-field"><label for="${fid}">${e(f.label)} ${tag}</label><textarea id="${fid}" name="${e(f.id)}"${R_} maxlength="2000" placeholder="${e(f.placeholder ?? '')}"${helpId}></textarea>${help}</div>`;
      if (f.type === 'select') return `<div class="kit-field"><label for="${fid}">${e(f.label)} ${tag}</label><select id="${fid}" name="${e(f.id)}"${R_}${helpId}><option value="">선택해 주세요</option>${f.options.map(x => `<option>${e(x)}</option>`).join('')}</select>${help}</div>`;
      if (f.type === 'radio') return `<fieldset class="kit-field kit-choice"${rev2 ? budgetFlow(f.options.length, 3, 'choice', 'near') : ''}><legend>${e(f.label)} ${tag}</legend>${f.options.map((x, i) => `<label class="kit-check-row"><input type="radio" name="${e(f.id)}" value="${e(x)}"${R_ && i === 0 ? ' required' : ''}><span>${e(x)}</span></label>`).join('')}${help}</fieldset>`;
      if (f.type === 'checkbox') return `<div class="kit-field kit-choice"><label class="kit-check-row" for="${fid}"><input type="checkbox" id="${fid}" name="${e(f.id)}"${R_}${helpId}><span>${e(f.label)} ${tag}</span></label>${help}</div>`;
      if (f.type === 'switch') return `<div class="kit-field kit-choice"><label class="kit-switch" for="${fid}"><input type="checkbox" role="switch" id="${fid}" name="${e(f.id)}"${R_}${helpId}><i aria-hidden="true"></i><span>${e(f.label)} ${tag}</span></label>${help}</div>`;
      const ac = f.type === 'password' ? ' autocomplete="current-password"' : f.type === 'email' ? ' autocomplete="email"' : '';
      return `<div class="kit-field"><label for="${fid}">${e(f.label)} ${tag}</label><input id="${fid}" name="${e(f.id)}" type="${f.type}"${R_} maxlength="200" placeholder="${e(f.placeholder ?? '')}"${ac}${helpId}>${help}</div>`;
    };
    // 리비전 2: 2열 폼에서 짝 없는 반폭 필드는 전폭이다(layout.mjs loneFields).
    const pairing = rev2 && n.variant === 'two-column' ? loneFields(n.fields) : new Set();
    return `<form class="kit-form" data-variant="${n.variant ?? 'stacked'}" aria-labelledby="${id}-title" novalidate>${heading(d, n.title, id)}<p class="kit-muted">${e(n.intro ?? '데모 · 입력 형식을 확인합니다. 서버에 저장하지 않습니다.')}</p><div class="kit-form-fields">${n.fields.map((f, i) => { const html = fieldHTML(f); return pairing.has(i) ? html.replace(/^<(div|fieldset) /, '<$1 data-span="full" ') : html; }).join('')}</div><button class="kit-button" data-variant="primary" type="submit">${e(n.submitLabel)}</button><p class="kit-form-status" role="status" aria-live="polite"></p><noscript>데모 입력 확인은 JavaScript가 필요합니다.</noscript></form>`;
  };
  R.prose = (n, d, id) => `<section class="kit-prose" data-variant="${n.variant ?? 'body'}" aria-labelledby="${id}-title">${heading(d, n.title, id)}<div>${n.body.split(/\n\n+/).map(p => `<p>${e(p)}</p>`).join('')}</div></section>`;
  R.notice = n => { const v = n.variant ?? 'inline'; return `<aside class="kit-notice" data-tone="${n.tone}" data-variant="${v}"${n.tone === 'danger' ? ' role="alert"' : v === 'toast' ? ' role="status"' : ''} aria-label="${e(n.title)}"><span class="kit-notice-icon">${icon(PRIMARY_ICON[n.tone])}</span><div><strong>${e(n.title)}</strong><p>${e(n.body)}</p></div></aside>`; };
  R.actions = n => `<div class="kit-actions" data-align="${n.align ?? 'start'}">${n.items.map(button).join('')}</div>`;
  R.faq = (n, d, id) => `<section class="kit-faq" data-layout="${n.layout ?? 'stack'}" aria-labelledby="${id}-title">${heading(d, n.title, id)}<div>${n.items.map(x => `<details><summary>${e(x.question)}${icon('chevron-down')}</summary><p>${e(x.answer)}</p></details>`).join('')}</div></section>`;
  R.quote = n => `<figure class="kit-quote"${x25 && n.variant === 'pull' ? ' data-variant="pull"' : ''}><blockquote><p>${e(n.quote)}</p></blockquote><figcaption><span class="kit-avatar" data-art="portrait" aria-hidden="true">${portrait(n.author)}</span><span><strong>${e(n.author)}</strong>${n.role ? ` <span class="kit-muted">${e(n.role)}</span>` : ''}</span></figcaption></figure>`;
  R['feature-list'] = (n, d, id) => `<section class="kit-features" data-layout="${n.layout ?? 'grid'}"${n.title ? ` aria-labelledby="${id}-title"` : ' aria-label="기능 목록"'}>${n.title ? heading(d, n.title, id) : ''}<ul${n.layout === 'list' ? '' : contentFlow(n, n.items.length, 3, 'span')}>${n.items.map(x => `<li><span class="kit-card-icon">${icon(x.icon)}</span><div><strong>${e(x.title)}</strong>${x.description ? `<p>${e(x.description)}</p>` : ''}</div></li>`).join('')}</ul></section>`;
  R['logo-cloud'] = (n, d, id) => `<section class="kit-logos" aria-labelledby="${id}-title">${heading(d, n.title, id, 'kit-quiet')}<ul>${n.names.map(x => `<li data-t="${hashOf(x) % 4}">${logoMark(x)}<span>${e(x)}</span></li>`).join('')}</ul></section>`;
  R.cta = (n, d, id) => `<section class="kit-cta" data-tone="${n.tone ?? 'plain'}" aria-labelledby="${id}-title"><div>${heading(d, n.title, id)}${n.body ? `<p>${e(n.body)}</p>` : ''}</div>${actionsRow([n.action, n.secondaryAction].filter(Boolean))}</section>`;
  R.tags = (n, d, id) => `<section class="kit-tags" data-variant="${n.variant ?? 'chips'}"${n.title ? ` aria-labelledby="${id}-title"` : ' aria-label="태그"'}>${n.title ? heading(d, n.title, id, 'kit-quiet') : ''}<ul>${n.items.map(x => `<li>${e(x)}</li>`).join('')}</ul></section>`;
  R.team = (n, d, id) => `<section class="kit-team" aria-labelledby="${id}-title">${heading(d, n.title, id)}<ul${contentFlow(n, n.members.length, 4, 'dense')}>${n.members.map(m => `<li><span class="kit-avatar" data-art="portrait" aria-hidden="true">${portrait(m.name)}</span><div><strong>${e(m.name)}</strong><span class="kit-muted">${e(m.role)}</span>${m.bio ? `<p>${e(m.bio)}</p>` : ''}</div></li>`).join('')}</ul></section>`;
  R.code = n => `<figure class="kit-code"><figcaption><span>${e(n.label)} <span class="kit-muted">${n.language}</span></span><button class="kit-copy" type="button" data-copy aria-label="${e(n.label)} 코드 복사"><span class="kit-copy-idle">${icon('copy')}복사</span><span class="kit-copy-done">${icon('check')}복사됨</span></button><span class="kit-sr" role="status" aria-live="polite" data-copy-status></span></figcaption><pre tabindex="0"><code>${highlight(n.code, n.language)}</code></pre></figure>`;
  R.properties = (n, d, id) => `<section class="kit-props" data-layout="${n.layout ?? 'stacked'}" aria-labelledby="${id}-title">${heading(d, n.title, id)}<dl>${n.items.map(x => `<div><dt>${e(x.label)}</dt><dd>${e(x.value)}</dd></div>`).join('')}</dl></section>`;
  R.chart = (n, d, id) => CHART_PLATFORM_KINDS.includes(n.kind) ? renderExtendedChart(n, id) : renderChart(n, id, {fillAssignedWidth: Boolean(design)});
  R.progress = n => `<div class="kit-progress"><div class="kit-progress-head"><span id="pr-${ctx.seq}">${e(n.label)}</span><strong>${n.value}%</strong></div><div class="kit-track" role="progressbar" aria-labelledby="pr-${ctx.seq}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${n.value}"${n.detail ? ` aria-valuetext="${e(n.detail)}"` : ''}>${bar(n.value, n.tone)}</div>${n.detail ? `<p class="kit-muted">${e(n.detail)}</p>` : ''}</div>`;
  R['empty-state'] = (n, d, id) => `<section class="kit-empty" data-kind="${n.kind}"${['error', 'forbidden', 'offline', 'maintenance'].includes(n.kind) ? ' role="alert"' : ' role="status"'} aria-labelledby="${id}-title">${CODE[n.kind] ? `<p class="kit-empty-code" aria-hidden="true">${CODE[n.kind]}</p>` : `<div class="kit-empty-art">${ornamentArt(o, 240, 160) || ''}<span class="kit-empty-icon">${icon(n.icon ?? EMPTY_ICON[n.kind])}</span></div>`}${heading(d, n.title, id)}<p>${e(n.body)}</p>${n.action ? button(n.action) : ''}</section>`;
  R.skeleton = n => `<div class="kit-skeleton" data-variant="${n.variant}" role="status" aria-busy="true" aria-label="${e(n.label)}">${n.variant === 'card' ? '<i class="sk-img"></i><i></i><i class="sk-short"></i>' : n.variant === 'table' ? '<i></i><i></i><i></i><i></i>' : n.variant === 'list' ? '<i></i><i class="sk-short"></i><i></i><i class="sk-short"></i>' : '<i></i><i></i><i class="sk-short"></i>'}</div>`;
  R.media = n => `<figure class="kit-media"${x25 && n.bleed === 'yes' ? ' data-bleed="yes"' : ''}><div class="kit-art-box"${x25 && n.kind === 'device' ? ` data-art="device" data-ratio="${n.ratio}"` : ''} style="aspect-ratio:${ratioCss(n.ratio)}">${mediaArt(n.kind, n.ratio, o, e(n.alt), ctx.art++, {motif: n.motif, id: gid(), fit: x25})}${n.overlay ? `<span class="kit-overlay">${e(n.overlay)}</span>` : ''}</div>${n.caption ? `<figcaption>${e(n.caption)}</figcaption>` : ''}</figure>`;
  R.gallery = (n, d, id) => {
    // R4(2.5.0): showcase의 큰 사진은 1:1로 전폭을 채워 높이가 폭만큼 커졌다. 큰 사진만 16:9로 그린다.
    const ratioAt = i => n.layout === 'masonry' ? ['4:3', '3:4', '1:1', '16:9'][i % 4] : n.layout === 'showcase' ? (x25 && i === 0 ? '16:9' : '1:1') : '4:3';
    return `<section class="kit-gallery" data-layout="${n.layout ?? 'grid'}" data-count="${n.items.length}"${n.title ? ` aria-labelledby="${id}-title"` : ' aria-label="갤러리"'}>${n.title ? heading(d, n.title, id) : ''}<ul${(n.layout ?? 'grid') === 'grid' ? contentFlow(n, n.items.length, 4) : ''}>${n.items.map((x, i) => `<li><figure class="kit-media"><div class="kit-art-box" style="aspect-ratio:${ratioCss(ratioAt(i))}">${mediaArt(x.kind, ratioAt(i), o, e(x.alt), ctx.art++, {motif: x.motif, id: gid(), fit: x25})}</div>${x.caption ? `<figcaption>${e(x.caption)}</figcaption>` : ''}</figure></li>`).join('')}</ul></section>`;
  };
  R.breadcrumb = n => `<nav class="kit-breadcrumb" aria-label="현재 위치"><ol>${n.items.map((x, i) => i === n.items.length - 1 ? `<li><span aria-current="page">${e(x.label)}</span></li>` : `<li><a href="${href(x.href ?? '#main')}">${e(x.label)}</a>${icon('chevron-right')}</li>`).join('')}</ol></nav>`;
  R.pagination = n => {
    const pages = []; for (let i = 1; i <= n.pages; i++) if (i === 1 || i === n.pages || Math.abs(i - n.current) <= 1) pages.push(i); else if (pages.at(-1) !== '…') pages.push('…');
    return `<nav class="kit-pagination" aria-label="페이지 이동"><ul><li><a href="#main" aria-label="이전 페이지"${n.current === 1 ? ' aria-disabled="true"' : ''}>${icon('chevron-right', 'kit-flip')}</a></li>${pages.map(p => p === '…' ? '<li><span aria-hidden="true">…</span></li>' : `<li><a href="#main"${p === n.current ? ' aria-current="page"' : ''}>${p}<span class="kit-sr"> 페이지</span></a></li>`).join('')}<li><a href="#main" aria-label="다음 페이지"${n.current === n.pages ? ' aria-disabled="true"' : ''}>${icon('chevron-right')}</a></li></ul></nav>`;
  };
  R['filter-bar'] = n => `<div class="kit-filterbar" role="search"><label class="kit-search">${icon('search')}<span class="kit-sr">검색</span><input type="search" placeholder="${e(n.placeholder)}" maxlength="100"></label><div class="kit-chips" role="group" aria-label="필터">${n.filters.map((f, i) => `<button type="button" aria-pressed="${i === n.selected}">${e(f)}</button>`).join('')}</div></div>`;
  R.stepper = n => `<nav class="kit-stepper" aria-label="진행 단계"><ol>${n.steps.map((s, i) => `<li${i + 1 === n.current ? ' aria-current="step"' : ''} data-done="${i + 1 < n.current}"><span class="kit-step-n" aria-hidden="true">${i + 1 < n.current ? icon('check') : i + 1}</span><span class="kit-step-label">${e(s)}</span>${i + 1 < n.current ? '<span class="kit-sr"> 완료</span>' : ''}</li>`).join('')}</ol></nav>`;
  R.summary = (n, d, id) => `<section class="kit-summary" aria-labelledby="${id}-title">${heading(d, n.title, id)}${n.thumb ? `<div class="kit-summary-line"><div class="kit-thumb">${mediaArt('photo', '1:1', o, '', ctx.art++, {motif: n.thumb.motif, id: gid()}).replace(' role="img" aria-label=""', ' aria-hidden="true"')}</div><div><strong>${e(n.thumb.name)}</strong>${n.thumb.detail ? `<span class="kit-muted">${e(n.thumb.detail)}</span>` : ''}</div></div>` : ''}<dl>${n.items.map(x => `<div><dt>${e(x.label)}</dt><dd>${e(x.value)}</dd></div>`).join('')}<div class="kit-total"><dt>${e(n.total.label)}</dt><dd>${e(n.total.value)}</dd></div></dl>${n.action ? button(n.action) : ''}</section>`;
  R['buy-box'] = (n, d, id) => `<section class="kit-buybox" aria-labelledby="${id}-title">${n.badge ? `<span class="kit-badge" data-tone="brand">${e(n.badge)}</span>` : ''}${heading(d, n.title, id)}<p class="kit-price" data-vl="${vlOf(n.price)}">${e(n.price)}</p>${n.note ? `<p class="kit-muted">${e(n.note)}</p>` : ''}${(n.options ?? []).map((opt, oi) => `<fieldset class="kit-options"><legend>${e(opt.label)}</legend>${opt.choices.map((c, ci) => `<label><input type="radio" name="${id}-opt-${oi}" value="${e(c)}"${ci === 0 ? ' checked' : ''}><span>${e(c)}</span></label>`).join('')}</fieldset>`).join('')}${actionsRow([n.action, n.secondaryAction].filter(Boolean))}</section>`;
  R.reviews = (n, d, id) => `<section class="kit-reviews" aria-labelledby="${id}-title">${heading(d, n.title, id)}<p class="kit-score"><strong>${e(n.score)}</strong> <span aria-hidden="true">${STAR(Math.round(Number.parseFloat(n.score)) || 0)}</span> <span class="kit-muted">${e(n.count)}</span></p><ul>${n.items.map(x => `<li><p class="kit-stars" role="img" aria-label="5점 만점에 ${x.rating}점">${STAR(x.rating)}</p><p>${e(x.text)}</p><p class="kit-muted">${e(x.author)}${x.date ? ` · ${e(x.date)}` : ''}</p></li>`).join('')}</ul></section>`;
  R.menu = (n, d, id) => `<section class="kit-menu" data-layout="${n.layout}" aria-labelledby="${id}-title">${heading(d, n.title, id)}<ul${n.layout === 'grid' ? contentFlow(n, n.items.length, 3, 'span') : rev2 && n.layout === 'photo' ? budgetFlow(n.items.length, 3, 'photo', 'gap') : ''}>${n.items.map(x => `<li${x.motif ? ' data-thumb="yes"' : ''}>${x.motif ? `<div class="kit-menu-thumb">${mediaArt('photo', n.layout === 'photo' ? '4:3' : '1:1', o, '', ctx.art++, {motif: x.motif, id: gid()}).replace(' role="img" aria-label=""', ' aria-hidden="true"')}</div>` : ''}<div class="kit-menu-text"><div class="kit-menu-row"><strong>${e(x.name)}</strong>${n.layout === 'leader' ? '<i class="kit-leader" aria-hidden="true"></i>' : ''}<span class="kit-menu-price">${e(x.price)}</span></div>${x.tag ? `<span class="kit-badge" data-tone="brand">${e(x.tag)}</span>` : ''}${x.description ? `<p class="kit-muted">${e(x.description)}</p>` : ''}</div></li>`).join('')}</ul></section>`;
  R.links = (n, d, id) => `<section class="kit-links" aria-labelledby="${id}-title">${heading(d, n.title, id)}<ul>${n.items.map(x => `<li><a href="${href(x.href)}"${x.href.startsWith('https:') ? ' rel="noreferrer noopener"' : ''}>${e(x.label)}${icon('arrow-right')}</a>${x.description ? `<p class="kit-muted">${e(x.description)}</p>` : ''}</li>`).join('')}</ul></section>`;
  R.divider = n => n.label ? `<div class="kit-divider" role="separator"><span>${e(n.label)}</span></div>` : '<hr class="kit-hr">';
  R.pricing = (n, d, id) => `<section class="kit-pricing"${n.title ? ` aria-labelledby="${id}-title"` : ' aria-label="요금제"'}>${n.title ? heading(d, n.title, id) : ''}<div class="kit-plans" data-count="${n.children.length}"${contentFlow(n, n.children.length, 3)}>${n.children.map(x => render(x, n.title ? d + 1 : d)).join('')}</div></section>`;
  R.plan = (n, d, id) => `<article class="kit-plan"${n.featured ? ' data-featured="yes"' : ''}>${n.featured ? '<span class="kit-badge" data-tone="brand">추천</span>' : ''}${heading(d, n.name, id)}<p class="kit-price" data-vl="${vlOf(n.price)}">${e(n.price)}${n.period ? ` <span class="kit-muted">/ ${e(n.period)}</span>` : ''}</p>${n.description ? `<p class="kit-plan-desc">${e(n.description)}</p>` : ''}<ul>${n.features.map(f => `<li>${icon('check')}${e(f)}</li>`).join('')}</ul>${button(n.action)}</article>`;
  R.toc = n => `<nav class="kit-toc" aria-label="${e(n.title ?? '목차')}"><strong>${e(n.title ?? '목차')}</strong><ol>${ctx.anchors.map(a => `<li><a href="#s-${a.anchor}">${e(a.title)}</a></li>`).join('')}</ol></nav>`;

  function render(n, depth = 2) {
    const id = 'block-' + (++ctx.seq);
    const fn = R[n.type];
    if (!fn) throw new Error('Unreachable renderer: ' + n.type);
    const outer = ctx.place; ctx.place = n.type;
    const html = fn(n, depth, id), attrs = compositionAttrs(design?.byNode.get(n));
    ctx.place = outer;
    const decorated = attrs ? html.replace(/^(<[a-z][a-z-]*)(?=[\s>])/, '$1' + attrs) : html;
    // A parent's container can include full-bleed tracks. Query the exact allocated region instead.
    return design && ['grid', 'split', 'aside'].includes(n.type) ? `<div class="kit-layout-region">${decorated}</div>` : decorated;
  }
  return {render, ctx, num};
}
