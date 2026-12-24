/** A selected registered foundation specimen, not a page Blueprint or an arbitrary CSS editor.
 * Reuses the exact Core spacing and icon renderers used by platform style assembly.
 * A fixed palette/mode resolves all surface and type-color values; no user-provided HTML, labels,
 * custom tokens, network resources or executable input cross this boundary.
 */
import {SPACING_MATERIALS, SPACING_ROLES, spacingCSS, renderSpacingSample, validateSpacing} from '../platform/data/spacing.mjs';
import {ICON_MATERIALS, iconCSS, renderAreaIcon, validateIconMaterial} from '../platform/data/icons.mjs';
import {resolveColorTokens} from '../color-tokens.mjs';
import {ok, fail, guard, isPlain, checkKeys, badRequest, pretty} from './envelope.mjs';

export const FOUNDATION_SPECIMEN_SCHEMA = 'dsk-foundation-specimen/1';
const choices = new Map([...SPACING_MATERIALS, ...ICON_MATERIALS].map(m => [m.id, m]));
const escape = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const colorKeys = ['canvas','surface','text','muted','soft','rule','border','action'];
const csp = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
const frameCSS = ':root{font-family:system-ui,-apple-system,sans-serif;color:var(--kit-text);background:var(--kit-canvas)}*{box-sizing:border-box}body{margin:0;padding:clamp(12px,4vw,32px)}main{max-width:60rem;margin:auto;min-width:0;background:var(--kit-surface);padding:clamp(12px,4vw,24px);border:1px solid var(--kit-border);border-radius:12px}h1{font-size:clamp(20px,4vw,30px);margin:0 0 8px;overflow-wrap:anywhere}p{margin:0 0 20px;color:var(--kit-muted);line-height:1.55}.kit-spacing-role{min-width:0;overflow-wrap:anywhere}.kit-spacing-role>span{min-width:0;max-width:100%;white-space:normal;overflow-wrap:anywhere}.foundation-icons{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:12px;padding:0;list-style:none}.foundation-icons li{padding:12px;min-width:0;border:1px solid var(--kit-border);border-radius:8px;display:grid;gap:8px;overflow-wrap:anywhere}.foundation-icons .symbolPair{display:flex;align-items:center;gap:12px}.foundation-icons code{font-size:12px}.foundation-icons .icon-caption{font-size:12px;color:var(--kit-muted)}';

export function assembleFoundationSpecimen(request) {
  return guard(() => {
    if (!isPlain(request)) return fail([badRequest('$args', '기초 재료 견본 요청은 객체여야 합니다.')]);
    const bad = checkKeys(request, ['schema', 'material', 'mode'], '$args');
    if (bad) return fail([bad]);
    if (request.schema !== FOUNDATION_SPECIMEN_SCHEMA) return fail([badRequest('$args.schema', '지원하는 기초 재료 견본 schema가 아닙니다.')]);
    if (!['light','dark'].includes(request.mode)) return fail([badRequest('$args.mode', '표시 모드는 light 또는 dark여야 합니다.')]);
    if (typeof request.material !== 'string' || !choices.has(request.material)) return fail([badRequest('$args.material', '등록된 간격 또는 아이콘 영역 재료만 선택할 수 있습니다.')]);
    const material = choices.get(request.material);
    const spacing = material.kind === 'spacing';
    const errors = spacing ? validateSpacing(material) : validateIconMaterial(material);
    if (errors.length) return fail(errors.map(e => badRequest(e.path, e.message)));
    const normalized = {schema: FOUNDATION_SPECIMEN_SCHEMA, material: material.id, mode: request.mode};
    const color = resolveColorTokens({palette: 'static-kit', mode: normalized.mode});
    const colors = Object.fromEntries(colorKeys.map(name => [name, color.tokens[name]]));
    if (Object.values(colors).some(v => typeof v !== 'string' || !/^#[A-Fa-f0-9]{6}$/.test(v))) return fail([badRequest('$args.mode', '견본의 Core 색 토큰이 완전하지 않습니다.')]);
    const tokens = spacing ? {colors, density: material.density, spacing: material.tokens, roles: material.roles} :
      {colors, area: material.area, symbols: material.symbols, viewBox: material.viewBox, size: material.size, minSize: material.minSize, strokeWidth: material.strokeWidth, alignment: material.alignment};
    const css = ':root{color-scheme:' + normalized.mode + ';' + colorKeys.map(k => '--kit-'+k+':'+colors[k]).join(';') + '}\n' + frameCSS + '\n' + (spacing ? spacingCSS(material) : iconCSS(material)) + '\n';
    const body = spacing ? renderSpacingSample(material) :
      '<ul class="foundation-icons" data-icon-area="' + escape(material.area) + '">' + material.symbols.map(symbol =>
        '<li data-foundation-symbol="'+escape(symbol)+'"><div class="symbolPair">'+renderAreaIcon(material,{symbol,label:symbol})+renderAreaIcon(material,{symbol,size:'sm'})+'</div><code>'+escape(symbol)+'</code><span class="icon-caption">'+material.size+'px · '+material.minSize+'px</span></li>'
      ).join('') + '</ul>';
    const explanation = spacing ? 'Core의 각 간격 역할이 실제 gap 또는 padding으로 적용됩니다.' : '선택한 영역의 원본 심볼·최소 크기·접근 가능한 이름과 장식용 대안을 비교합니다.';
    const html = '<!doctype html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="'+escape(csp)+'"><title>'+escape(material.label)+'</title><style>'+css+'</style></head><body><main data-foundation-material="'+escape(material.id)+'"><h1>'+escape(material.label)+'</h1><p>'+explanation+'</p>'+body+'</main></body></html>\n';
    const manifest = {schema: FOUNDATION_SPECIMEN_SCHEMA, scope: 'standalone-foundation-specimen', material: material.id, kind: material.kind, palette: 'static-kit', mode: normalized.mode, source: material.source, materialVersion: material.version, ...(spacing ? {roles: SPACING_ROLES.map(r=>r.id)} : {symbols: material.symbols})};
    return ok({request: normalized, files: {'index.html': html, 'tokens.css': css, 'tokens.json': pretty(tokens), 'request.json': pretty(normalized), 'manifest.json': pretty(manifest)}});
  });
}
