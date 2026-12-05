// 실제 CSS가 읽는 플랫폼 색 변수와 기존 카탈로그의 토큰 ID를 연결한다.
import {ELEVATION, MOTION} from '../styles/base.mjs';
import {COLOR_ROLES} from './contract.mjs';
import {surfaceCSS} from './data/surfaces.mjs';
import {surfaceScopeCSS} from './style-materials.mjs';
import {familyShapeVars} from './family.mjs';
import {visualOf} from './families/visual.mjs';

const stateRoles = new Set(['cardHover', 'cardActive', 'dangerSoft', 'disabledBg', 'disabledFg']);
const tokenIds = new Map(Object.entries(COLOR_ROLES).map(([role, cssName]) => {
  const layer = stateRoles.has(role) ? 'state' : 'semantic';
  const slug = role.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase());
  return [cssName, `color-token:${layer}.${slug}`];
}));

function collect(from, sources) {
  const references = new Map();
  for (const [source, css] of sources) {
    for (const [, cssName] of css.matchAll(/var\(\s*(--[\w-]+)\s*[,)]/g)) {
      if (!tokenIds.has(cssName)) continue;
      if (!references.has(cssName)) references.set(cssName, new Set());
      references.get(cssName).add(source);
    }
  }
  return [...references.keys()].sort().map(cssName => ({
    from, to: tokenIds.get(cssName), type: 'consumes-token', priority: 0,
    reason: `${from}의 CSS가 ${cssName}을 읽는다`,
    evidence: [...references.get(cssName)].join(', '),
  }));
}

export function colorTokenUses(registry) {
  const surfaces = registry.list('surface').flatMap(material => collect(material.id, [
    ['src/platform/style-materials.mjs#surfaceScopeCSS', surfaceScopeCSS(material)],
    ['src/platform/data/surfaces.mjs#surfaceCSS', surfaceCSS(material)],
  ]));
  const families = registry.list('family').flatMap(material => {
    const {elevation, motion = 'subtle'} = material.shape;
    if (!Object.hasOwn(ELEVATION, elevation) || !Object.hasOwn(MOTION, motion)) return [];
    return collect(material.id, [
      ['src/platform/family.mjs#familyShapeVars', Object.values(familyShapeVars(material)).join(';')],
      ['src/platform/families/visual.mjs#scopeCss', visualOf(material.id)?.scopeCss ?? ''],
    ]);
  });
  return [...surfaces, ...families];
}
