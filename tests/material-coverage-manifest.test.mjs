import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {VISUALS} from '../apps/web/features/platform/purpose-handoff.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT = resolve(__dirname, '..');
const MANIFEST_PATH = resolve(ROOT, 'docs/dev/catalog-platform-upgrade/MATERIAL-COVERAGE.json');

/**
 * REQUEST §2.2 17개 정보 그룹 필드 매핑
 */
export const REQUIRED_INFO_GROUP_FIELDS = [
  'id',                          // 고유 ID
  'kind',                        // 재료 유형 및 카테고리 (category 필드도 존재)
  'supportedVersions',           // 지원 버전
  'definitionPath',              // 실제 정의 경로
  'rendererConnected',           // 렌더러 연결 여부
  'usesTokensAndCss',            // 실제 CSS 및 토큰 사용 여부
  'supportedVariantsAndStates',  // 지원 변형 및 상태
  'catalogVisible',              // 웹 카탈로그 노출 여부
  'detailPageExists',            // 상세 페이지 존재 여부
  'studioAssemblable',           // Studio 조립 가능 여부
  'restAndMcpAvailable',         // REST 및 MCP 사용 가능 여부
  'blueprintExpressible',        // Blueprint 표현 가능 여부
  'exportReflected',             // 내보내기 반영 여부
  'a11yAndResponsiveTested',     // 접근성 및 반응형 테스트 여부
  'qualityVerdict',              // 품질 검증 결과
  'rightsAndLicense',            // 권리 및 라이선스 상태
  'legacyDuplicateRelation',     // 기존 시스템과 신규 시스템의 중복 여부
];

/**
 * REQUEST §2.2 및 CONTRACTS §8.2 7개 재료 상태 사다리
 */
export const ALLOWED_STATUSES = new Set([
  'missing',
  'metadata-only',
  'defined',
  'renderable',
  'catalog-visible',
  'assemblable',
  'verified',
]);

/**
 * CONTRACTS §8.3 요구 항목 커버리지 분류
 */
export const ALLOWED_COVERAGE_TYPES = new Set([
  'direct',
  'variant',
  'schema',
  'part-of',
  'missing',
]);

/**
 * 파일 라인 캐시
 */
const lineCountCache = new Map();
function getLineCount(filePath, rootDir = ROOT) {
  const fullPath = resolve(rootDir, filePath);
  if (!lineCountCache.has(fullPath)) {
    if (!existsSync(fullPath)) return -1;
    const content = readFileSync(fullPath, 'utf8');
    lineCountCache.set(fullPath, content.split('\n').length);
  }
  return lineCountCache.get(fullPath);
}

/**
 * Material Coverage Manifest 계약 검증 함수
 *
 * @param {object} manifest - 파싱된 Material Coverage Manifest 객체
 * @param {object} options - 옵션 { rootDir, checkFileSystem }
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateMaterialCoverageManifest(manifest, options = {}) {
  const {rootDir = ROOT, checkFileSystem = true} = options;
  const errors = [];

  if (!manifest || typeof manifest !== 'object') {
    return {valid: false, errors: ['Manifest must be a non-null object']};
  }

  // 1. Top-level 계약 확인
  if (manifest.manifestVersion !== '2.0.0') {
    errors.push(`Invalid manifestVersion: expected "2.0.0", got "${manifest.manifestVersion}"`);
  }
  if (!manifest.summary || typeof manifest.summary !== 'object') {
    errors.push('Manifest missing required top-level summary object');
  }
  if (!Array.isArray(manifest.requirements)) {
    errors.push('Manifest missing required requirements array');
  }
  if (!Array.isArray(manifest.materials)) {
    errors.push('Manifest missing required materials array');
  }
  if (errors.length > 0) {
    return {valid: false, errors};
  }

  const materials = manifest.materials;
  const requirements = manifest.requirements;

  if (materials.length === 0) errors.push('materials array must not be empty');
  if (requirements.length === 0) errors.push('requirements array must not be empty');
  if (!manifest.summary.requirements || typeof manifest.summary.requirements !== 'object') {
    errors.push('Manifest missing required summary.requirements object');
  } else if (!Number.isInteger(manifest.summary.requirements.total) || manifest.summary.requirements.total !== requirements.length) {
    errors.push(`summary.requirements.total does not match requirements.length (${manifest.summary.requirements.total} !== ${requirements.length})`);
  }

  const materialIdMap = new Map();
  const reqIdMap = new Map();

  // 2. 재료(materials[]) 검사: 17개 필드, 7개 상태, ID 고유성, 정의/증거 위치
  for (let i = 0; i < materials.length; i++) {
    const mat = materials[i];
    const prefix = `materials[${i}] (${mat?.id ?? 'no-id'})`;

    if (!mat || typeof mat !== 'object') {
      errors.push(`${prefix}: material record must be an object`);
      continue;
    }

    if (typeof mat.id !== 'string' || mat.id.trim() === '') {
      errors.push(`${prefix}: missing or empty id`);
      continue;
    }

    if (materialIdMap.has(mat.id)) {
      errors.push(`Duplicate material id detected: "${mat.id}" (first at index ${materialIdMap.get(mat.id)})`);
    } else {
      materialIdMap.set(mat.id, i);
    }

    // 17개 정보 그룹 필수 필드 존재 여부 검사. kind/category는 한 그룹에 함께 필요하다.
    for (const field of REQUIRED_INFO_GROUP_FIELDS) {
      if (!(field in mat)) {
        errors.push(`${prefix}: missing required field "${field}"`);
      }
    }
    if (!('category' in mat)) errors.push(`${prefix}: missing required field "category"`);

    // 7개 상태 검사
    if (!ALLOWED_STATUSES.has(mat.status)) {
      errors.push(`${prefix}: invalid material status "${mat.status}". Must be one of: ${[...ALLOWED_STATUSES].join(', ')}`);
    }

    // 필드별 세부 타입 검증
    if (typeof mat.kind !== 'string' || mat.kind.trim() === '') {
      errors.push(`${prefix}: kind must be a non-empty string`);
    }
    if (!mat.supportedVersions || typeof mat.supportedVersions !== 'object' || Array.isArray(mat.supportedVersions)) {
      errors.push(`${prefix}: supportedVersions must be an object`);
    } else {
      if (!Array.isArray(mat.supportedVersions.supported) || mat.supportedVersions.supported.some(version => typeof version !== 'string' || version.trim() === '')) {
        errors.push(`${prefix}: supportedVersions.supported must be an array of non-empty strings`);
      }
      if (mat.supportedVersions.introducedIn !== null && typeof mat.supportedVersions.introducedIn !== 'string') {
        errors.push(`${prefix}: supportedVersions.introducedIn must be a string or null`);
      }
      if (typeof mat.supportedVersions.materialVersion !== 'string' || mat.supportedVersions.materialVersion.trim() === '') {
        errors.push(`${prefix}: supportedVersions.materialVersion must be a non-empty string`);
      }
    }
    if (mat.category !== null && (typeof mat.category !== 'string' || mat.category.trim() === '')) {
      errors.push(`${prefix}: category must be a non-empty string or null`);
    }
    if (!Array.isArray(mat.requirementIds)) {
      errors.push(`${prefix}: requirementIds must be an array`);
    } else if (mat.requirementIds.some(id => typeof id !== 'string' || id.trim() === '')) {
      errors.push(`${prefix}: requirementIds must contain non-empty strings`);
    }
    if (typeof mat.rendererConnected !== 'boolean') {
      errors.push(`${prefix}: rendererConnected must be a boolean`);
    }
    if (typeof mat.usesTokensAndCss !== 'boolean') {
      errors.push(`${prefix}: usesTokensAndCss must be a boolean`);
    }
    if (typeof mat.catalogVisible !== 'boolean') {
      errors.push(`${prefix}: catalogVisible must be a boolean`);
    }
    if (typeof mat.detailPageExists !== 'boolean') {
      errors.push(`${prefix}: detailPageExists must be a boolean`);
    }
    if (typeof mat.studioAssemblable !== 'boolean') {
      errors.push(`${prefix}: studioAssemblable must be a boolean`);
    }
    if (typeof mat.restAndMcpAvailable !== 'boolean') {
      errors.push(`${prefix}: restAndMcpAvailable must be a boolean`);
    }
    if (typeof mat.blueprintExpressible !== 'boolean') {
      errors.push(`${prefix}: blueprintExpressible must be a boolean`);
    }
    if (typeof mat.exportReflected !== 'boolean') {
      errors.push(`${prefix}: exportReflected must be a boolean`);
    }
    if (typeof mat.a11yAndResponsiveTested !== 'boolean') {
      errors.push(`${prefix}: a11yAndResponsiveTested must be a boolean`);
    }
    if (typeof mat.rightsAndLicense !== 'string') {
      errors.push(`${prefix}: rightsAndLicense must be a string`);
    }
    if (!Array.isArray(mat.legacyDuplicateRelation) && mat.legacyDuplicateRelation !== null) {
      errors.push(`${prefix}: legacyDuplicateRelation must be an array or null`);
    }
    if (!mat.supportedVariantsAndStates || typeof mat.supportedVariantsAndStates !== 'object' || Array.isArray(mat.supportedVariantsAndStates)) {
      errors.push(`${prefix}: supportedVariantsAndStates must be an object`);
    } else {
      if (!mat.supportedVariantsAndStates.variants || typeof mat.supportedVariantsAndStates.variants !== 'object' || Array.isArray(mat.supportedVariantsAndStates.variants)) {
        errors.push(`${prefix}: supportedVariantsAndStates.variants must be an object`);
      }
      if (!Array.isArray(mat.supportedVariantsAndStates.states)) {
        errors.push(`${prefix}: supportedVariantsAndStates.states must be an array`);
      }
    }
    if (!mat.qualityVerdict || typeof mat.qualityVerdict !== 'object' || Array.isArray(mat.qualityVerdict)) {
      errors.push(`${prefix}: qualityVerdict must be an object`);
    } else {
      if (mat.qualityVerdict.status !== null && typeof mat.qualityVerdict.status !== 'string') {
        errors.push(`${prefix}: qualityVerdict.status must be a string or null`);
      }
      if (!Array.isArray(mat.qualityVerdict.evidenceRefs)) {
        errors.push(`${prefix}: qualityVerdict.evidenceRefs must be an array`);
      }
      if (!Array.isArray(mat.qualityVerdict.invalidEvidenceRefs)) {
        errors.push(`${prefix}: qualityVerdict.invalidEvidenceRefs must be an array`);
      }
    }

    if (mat.definitionPath !== null && typeof mat.definitionPath !== 'string') {
      errors.push(`${prefix}: definitionPath must be a string or null`);
    }
    // 파일과 # 뒤에 붙은 정의 심볼 모두 실제 생성기 정의 계약과 같은 방식으로 확인한다.
    if (checkFileSystem && typeof mat.definitionPath === 'string') {
      const [filePath, anchor] = mat.definitionPath.split('#');
      const fullPath = resolve(rootDir, filePath);
      if (!existsSync(fullPath)) {
        errors.push(`${prefix}: definitionPath references non-existent file "${filePath}"`);
      } else if (anchor && !new RegExp(`\\b${anchor.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\\b`).test(readFileSync(fullPath, 'utf8'))) {
        errors.push(`${prefix}: definitionPath anchor "${anchor}" not found in "${filePath}"`);
      }
    }

    // 파일시스템 기반 유효 시험 위치(evidenceRefs) 검증
    if (checkFileSystem && Array.isArray(mat.qualityVerdict?.evidenceRefs)) {
      for (const ref of mat.qualityVerdict.evidenceRefs) {
        const m = String(ref).match(/^([\w./-]+):(\d+)$/);
        if (!m) {
          errors.push(`${prefix}: evidenceRef "${ref}" must match "path:line" format`);
          continue;
        }
        const [, filePath, lineStr] = m;
        const lineNo = Number(lineStr);
        const totalLines = getLineCount(filePath, rootDir);
        if (totalLines === -1) {
          errors.push(`${prefix}: evidenceRef references non-existent file "${filePath}"`);
        } else if (lineNo < 1 || lineNo > totalLines) {
          errors.push(`${prefix}: evidenceRef line ${lineNo} out of range (1..${totalLines}) in "${filePath}"`);
        }
      }
    }
    // 주의: qualityVerdict.invalidEvidenceRefs 는 generator가 의도적으로 기록한 무효 증거 보고 목록이므로
    // 검사기에서는 에러로 처리하지 않고 정상 수용한다.
  }

  // 3. 요구사항(requirements[]) 검사: 7개 상태, 커버리지 유형, ID 고유성
  for (let i = 0; i < requirements.length; i++) {
    const req = requirements[i];
    const prefix = `requirements[${i}] (${req?.id ?? 'no-id'})`;

    if (!req || typeof req !== 'object') {
      errors.push(`${prefix}: requirement record must be an object`);
      continue;
    }

    if (typeof req.id !== 'string' || req.id.trim() === '') {
      errors.push(`${prefix}: missing or empty id`);
      continue;
    }

    if (reqIdMap.has(req.id)) {
      errors.push(`Duplicate requirement id detected: "${req.id}" (first at index ${reqIdMap.get(req.id)})`);
    } else {
      reqIdMap.set(req.id, i);
    }

    if (!ALLOWED_STATUSES.has(req.status)) {
      errors.push(`${prefix}: invalid requirement status "${req.status}". Must be one of: ${[...ALLOWED_STATUSES].join(', ')}`);
    }

    if (!ALLOWED_COVERAGE_TYPES.has(req.coverage)) {
      errors.push(`${prefix}: invalid requirement coverage "${req.coverage}". Must be one of: ${[...ALLOWED_COVERAGE_TYPES].join(', ')}`);
    }

    if (!Array.isArray(req.materialIds)) {
      errors.push(`${prefix}: materialIds must be an array`);
    } else if (req.materialIds.some(id => typeof id !== 'string' || id.trim() === '')) {
      errors.push(`${prefix}: materialIds must contain non-empty strings`);
    }
  }

  // 4. 요구-재료 상호 참조 정합성 검사
  // 4a. requirements -> materials 참조 검사
  for (const req of requirements) {
    if (!Array.isArray(req.materialIds)) continue;
    for (const matId of req.materialIds) {
      if (!materialIdMap.has(matId)) {
        errors.push(`Requirement "${req.id}" references unknown material "${matId}"`);
      } else {
        const mat = materials[materialIdMap.get(matId)];
        if (!Array.isArray(mat.requirementIds) || !mat.requirementIds.includes(req.id)) {
          errors.push(`Material "${matId}" missing reciprocal reference to requirement "${req.id}"`);
        }
      }
    }
  }

  // 4b. materials -> requirements 참조 검사
  for (const mat of materials) {
    if (!Array.isArray(mat.requirementIds)) continue;
    for (const reqId of mat.requirementIds) {
      if (!reqIdMap.has(reqId)) {
        errors.push(`Material "${mat.id}" references unknown requirement "${reqId}"`);
      } else {
        const req = requirements[reqIdMap.get(reqId)];
        if (Array.isArray(req.materialIds) && !req.materialIds.includes(mat.id)) {
          errors.push(`Requirement "${reqId}" missing reciprocal reference to material "${mat.id}"`);
        }
      }
    }
  }

  // 상태는 링크된 재료의 최고 단계와 맞아야 한다. 생성기의 명시적 라이브 조립 probe(N/M)는
  // 결과 객체의 성공 근거가 있을 때만 verified 예외를 허용한다.
  const statusRank = status => [...ALLOWED_STATUSES].indexOf(status);
  for (const req of requirements) {
    if (!req || typeof req !== 'object' || !Array.isArray(req.materialIds)) continue;
    const prefix = `Requirement "${req.id}"`;
    if (req.coverage === 'missing') {
      if (req.materialIds.length !== 0) errors.push(`${prefix}: missing coverage must have no materialIds`);
      if (req.status !== 'missing') errors.push(`${prefix}: missing coverage must have status missing`);
      continue;
    }
    if (req.materialIds.length === 0) {
      errors.push(`${prefix}: non-missing coverage must reference at least one material`);
      continue;
    }
    const linked = req.materialIds.map(id => materialIdMap.get(id)).filter(index => index !== undefined).map(index => materials[index]);
    if (linked.length !== req.materialIds.length || !ALLOWED_STATUSES.has(req.status)) continue;
    const highest = linked.reduce((rank, mat) => Math.max(rank, statusRank(mat.status)), -1);
    const liveProbeVerified = req.status === 'verified' && (req.commerceProbe?.ok === true || req.workPatternProbe?.ok === true);
    if (statusRank(req.status) !== highest && !(liveProbeVerified && statusRank(req.status) > highest)) {
      errors.push(`${prefix}: status must match highest linked material status "${[...ALLOWED_STATUSES][highest]}"`);
    }
  }

  for (const mat of materials) {
    if (!mat || typeof mat !== 'object' || !ALLOWED_STATUSES.has(mat.status)) continue;
    const prefix = `Material "${mat.id}"`;
    if (mat.status === 'catalog-visible' || mat.status === 'assemblable' || mat.status === 'verified') {
      if (mat.catalogVisible !== true) errors.push(`${prefix}: ${mat.status} status requires catalogVisible true`);
    }
    if (mat.status === 'assemblable' || mat.status === 'verified') {
      if (mat.studioAssemblable !== true) errors.push(`${prefix}: ${mat.status} status requires studioAssemblable true`);
    }
    if (mat.status === 'verified') {
      if (mat.rendererConnected !== true) errors.push(`${prefix}: verified material must have rendererConnected true`);
      const refs = mat.qualityVerdict?.evidenceRefs;
      const invalidRefs = mat.qualityVerdict?.invalidEvidenceRefs;
      const verifiedByTest = mat.qualityVerdict?.status === 'verified' && Array.isArray(refs) && refs.length > 0 && Array.isArray(invalidRefs) && invalidRefs.length === 0;
      const probe = mat.evidence?.probe;
      const verifiedByAssembly = probe?.qualityOk === true && /^assemble(Design|Components)/.test(probe?.method ?? '');
      if (!verifiedByTest && !verifiedByAssembly) errors.push(`${prefix}: verified status requires valid test evidence or a passing assembly quality probe`);
    }
  }

  return {valid: errors.length === 0, errors};
}

/**
 * 저장본 신선도 검사 함수 (바이트 일치 확인)
 *
 * @param {string} savedText - 디스크에 저장된 manifest JSON 문자열
 * @param {string} currentText - 새로 생성된 manifest JSON 문자열
 * @returns {{ match: boolean, message: string }}
 */
export function checkCoverageManifestFreshness(savedText, currentText) {
  if (savedText === currentText) {
    return {match: true, message: 'MANIFEST MATCH'};
  }
  return {
    match: false,
    message: 'MANIFEST DRIFT: MATERIAL-COVERAGE.json 이 현재 코드와 다릅니다. npm run coverage:materials 로 다시 만드세요.',
  };
}

// -----------------------------------------------------------------------------
// 테스트 본문
// -----------------------------------------------------------------------------

test('checked-in MATERIAL-COVERAGE.json passes all contract invariants', () => {
  const content = readFileSync(MANIFEST_PATH, 'utf8');
  const manifest = JSON.parse(content);

  const result = validateMaterialCoverageManifest(manifest, {rootDir: ROOT, checkFileSystem: true});
  assert.equal(result.errors.length, 0, `Manifest contract violations:\n${result.errors.slice(0, 10).join('\n')}`);
  assert.equal(result.valid, true);

  // 기본 규모 단언
  assert.ok(manifest.materials.length >= 1700, `Expected >= 1700 materials, got ${manifest.materials.length}`);
  assert.ok(manifest.requirements.length >= 400, `Expected >= 400 requirements, got ${manifest.requirements.length}`);
});

test('manifest accepts valid status and evidence distributions without hardcoded nonzero counts', () => {
  const content = readFileSync(MANIFEST_PATH, 'utf8');
  const manifest = JSON.parse(content);

  assert.equal(REQUIRED_INFO_GROUP_FIELDS.length, 17);
  const result = validateMaterialCoverageManifest(manifest, {rootDir: ROOT, checkFileSystem: true});
  assert.equal(result.valid, true, result.errors.join('\n'));
  assert.ok(manifest.materials.every(m => Array.isArray(m.qualityVerdict?.invalidEvidenceRefs)));
  assert.ok(manifest.requirements.every(r => ALLOWED_STATUSES.has(r.status)));
});

test('purpose-family probes stay connected to all shared visual family IDs', () => {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const purposes = manifest.materials.filter(material => material.kind === 'purpose-family');
  const visualFamilies = manifest.materials.filter(material => material.kind === 'family');
  const expectedVisualIds = VISUALS.map(visual => `family:${visual}`).sort();

  assert.equal(purposes.length, 126, 'all purpose-family records must be checked');
  assert.deepEqual(visualFamilies.map(material => material.id).sort(), expectedVisualIds);
  for (const material of visualFamilies) {
    assert.ok(material.catalogSurfaces.includes('web:/components/purpose/[group]/[name]#visual-families'), `${material.id} must appear in the purpose detail visual catalog`);
  }
  for (const material of purposes) {
    const probe = material.evidence?.probe;
    assert.equal(probe?.ran, true, `${material.id} probe must run`);
    assert.equal(probe?.ok, true, `${material.id} probe must render`);
    assert.ok(expectedVisualIds.includes(probe?.visual), `${material.id} probe must name a shared visual family ID`);
    assert.match(material.evidence?.outputHash ?? '', /^[0-9a-f]{16}$/, `${material.id} must retain its output hash`);
    assert.equal(material.blueprintExpressible, true, `${material.id} must remain Blueprint expressible`);
    assert.equal(material.exportReflected, true, `${material.id} must remain export reflected`);
  }
});

test('five domain-context-only typography systems retain real Core assembly evidence', () => {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const expected = {
    'type-system:doc-edu-friendly': ['education', 'editorial-docs'],
    'type-system:mobile-friendly': ['mobile-app', 'work-dashboard'],
    'type-system:work-exp-brutalist': ['admin', 'work-dashboard'],
    'type-system:work-product-humanist': ['editorial', 'editorial-docs'],
    'type-system:work-product-soft': ['erp', 'work-dashboard'],
  };
  for (const [id, [domainContext, purpose]] of Object.entries(expected)) {
    const material = manifest.materials.find(row => row.id === id);
    assert.equal(material?.status, 'verified', `${id} should be assembly verified`);
    assert.equal(material?.studioAssemblable, true, `${id} should have a Studio entry`);
    assert.equal(material?.blueprintExpressible, true, `${id} should be represented in a Blueprint`);
    assert.equal(material?.exportReflected, true, `${id} should affect exported output`);
    assert.deepEqual(
      {method: material?.evidence?.probe?.method, ok: material?.evidence?.probe?.ok, domainContext: material?.evidence?.probe?.domainContext, purpose: material?.evidence?.probe?.purpose},
      {method: 'assembleDesign', ok: true, domainContext, purpose},
      `${id} should record its domain-aware Core request`,
    );
    assert.match(material?.evidence?.outputHash ?? '', /^[0-9a-f]{16}$/, `${id} should keep an output hash`);
  }
});

test('Studio assembly distinguishes the six page layouts from the other eighteen layouts', () => {
  const manifest = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const layouts = manifest.materials.filter(material => material.kind === 'layout');
  const supported = {
    'layout:commerce-grid': ['commerce-listing', 'commerce'],
    'layout:dashboard-grid': ['dashboard-grid', 'work-dashboard'],
    'layout:documentation-layout': ['docs-reference', 'editorial-docs'],
    'layout:editorial-layout': ['editorial-article', 'editorial-docs'],
    'layout:product-detail-layout': ['commerce-detail', 'commerce'],
    'layout:settings-layout': ['admin-settings', 'work-dashboard'],
  };

  assert.equal(layouts.length, 24);
  // The page-Blueprint swap route still admits exactly the same six reused patterns.
  // A separately selected standalone layout specimen is not a page-swap compatibility claim.
  const pageSwap = 'web:/studio/assemble#swap-layout', specimenRoute = 'web:/studio/layouts';
  assert.deepEqual(
    layouts.filter(layout => layout.studioSurfaces.includes(pageSwap)).map(layout => layout.id).sort(),
    Object.keys(supported).sort(),
  );
  assert.equal(layouts.filter(layout => layout.studioSurfaces.includes(specimenRoute)).length, 24);
  assert.equal(layouts.filter(layout => !layout.studioSurfaces.includes(pageSwap)).length, 18);
  for (const layout of layouts) {
    const expected = supported[layout.id];
    assert.equal(layout.evidence.probe.method, 'assembleLayout(specimen)', layout.id);
    assert.equal(layout.studioAssemblable, true, layout.id);
    // Existing underlying layout manifest is expressible; the standalone route does not add page-swap capability.
    assert.equal(layout.blueprintExpressible, true, layout.id);
    const specimen = layout.evidence.layoutSpecimen;
    assert.equal(specimen?.scope, 'standalone-layout-specimen', layout.id);
    assert.equal(specimen?.ok, true, layout.id);
    assert.equal(specimen?.pageBlueprint, false, layout.id);
    const accepted = specimen.modes.filter(mode => mode.accepted);
    assert.deepEqual(accepted.map(mode => mode.mode).sort(), ['dark', 'light'], layout.id);
    for (const mode of accepted) {
      for (const key of ['ok', 'exactRequest', 'completeSlots', 'rendered', 'replayed', 'invalidRejected', 'widthRoundtrip']) assert.equal(mode[key], true, layout.id + ':' + mode.mode + ':' + key);
      assert.match(mode.outputHash, /^[0-9a-f]{16}$/, layout.id);
    }
    if (!expected) {
      assert.deepEqual(layout.studioSurfaces, [specimenRoute], layout.id);
      assert.equal(layout.evidence.studioProbe, undefined, layout.id);
      continue;
    }
    const [pattern, purpose] = expected;
    const proof = layout.evidence.studioProbe;
    assert.deepEqual(layout.studioSurfaces, [pageSwap, specimenRoute], layout.id);
    assert.deepEqual(
      {method: proof?.method, ok: proof?.ok, pattern: proof?.pattern, purpose: proof?.purpose},
      {method: 'assembleDesign', ok: true, pattern, purpose},
      layout.id,
    );
    assert.ok(proof.htmlBytes > 0, layout.id);
    assert.match(proof.outputHash, /^[0-9a-f]{16}$/, layout.id);
  }
});

test('isolated negative input: validates object shapes in the version, variant/state, and quality information groups', () => {
  const source = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const cases = [
    ['supportedVersions', null, 'supportedVersions must be an object'],
    ['supportedVariantsAndStates', [], 'supportedVariantsAndStates must be an object'],
    ['qualityVerdict', [], 'qualityVerdict must be an object'],
  ];

  for (const [field, invalidValue, expectedError] of cases) {
    const copy = JSON.parse(JSON.stringify(source));
    copy.materials[0][field] = invalidValue;
    const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
    assert.equal(result.valid, false, `${field} should reject malformed shape`);
    assert.ok(result.errors.some(error => error.includes(expectedError)), `${field}: ${result.errors.join('\n')}`);
  }
});

test('isolated negative input: validates nested generated shapes in version, variant/state, and quality groups', () => {
  const source = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const cases = [
    ['supportedVersions', versions => ({...versions, supported: '2.7.0'}), 'supportedVersions.supported must be an array'],
    ['supportedVariantsAndStates', value => ({...value, variants: []}), 'supportedVariantsAndStates.variants must be an object'],
    ['supportedVariantsAndStates', value => ({...value, states: null}), 'supportedVariantsAndStates.states must be an array'],
    ['qualityVerdict', value => ({...value, status: 17}), 'qualityVerdict.status must be a string or null'],
  ];

  for (const [field, corrupt, expectedError] of cases) {
    const copy = JSON.parse(JSON.stringify(source));
    copy.materials[0][field] = corrupt(copy.materials[0][field]);
    const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
    assert.equal(result.valid, false, `${field} should reject malformed nested shape`);
    assert.ok(result.errors.some(error => error.includes(expectedError)), `${field}: ${result.errors.join('\n')}`);
  }
});

test('isolated negative input: detects missing category in the kind-and-category information group', () => {
  const copy = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  delete copy.materials[0].category;

  const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('missing required field "category"')));
});

test('isolated negative input: detects missing and wrongly typed reciprocal requirementIds', () => {
  const source = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const linkedId = source.requirements.find(r => r.materialIds.length > 0).materialIds[0];
  const linkedIndex = source.materials.findIndex(m => m.id === linkedId);

  const missing = JSON.parse(JSON.stringify(source));
  delete missing.materials[linkedIndex].requirementIds;
  const missingResult = validateMaterialCoverageManifest(missing, {checkFileSystem: false});
  assert.equal(missingResult.valid, false);
  assert.ok(missingResult.errors.some(e => e.includes('requirementIds must be an array')));

  const wrongType = JSON.parse(JSON.stringify(source));
  wrongType.materials[linkedIndex].requirementIds = 'not-an-array';
  const wrongTypeResult = validateMaterialCoverageManifest(wrongType, {checkFileSystem: false});
  assert.equal(wrongTypeResult.valid, false);
  assert.ok(wrongTypeResult.errors.some(e => e.includes('requirementIds must be an array')));
});

test('isolated negative input: rejects verified material with rendererConnected false', () => {
  const copy = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  const material = copy.materials.find(m => m.status === 'verified');
  material.rendererConnected = false;

  const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('verified material must have rendererConnected true')));
});

test('isolated negative input: requires verification evidence and requirement status to match their proofs', () => {
  const source = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));

  const noProof = JSON.parse(JSON.stringify(source));
  const verifiedMaterial = noProof.materials.find(m => m.status === 'verified');
  verifiedMaterial.qualityVerdict.status = 'implemented';
  verifiedMaterial.qualityVerdict.evidenceRefs = [];
  verifiedMaterial.qualityVerdict.invalidEvidenceRefs = [];
  verifiedMaterial.evidence.probe.qualityOk = false;
  const noProofResult = validateMaterialCoverageManifest(noProof, {checkFileSystem: false});
  assert.equal(noProofResult.valid, false);
  assert.ok(noProofResult.errors.some(e => e.includes('verified status requires valid test evidence or a passing assembly quality probe')));

  const wrongStatus = JSON.parse(JSON.stringify(source));
  const coveredRequirement = wrongStatus.requirements.find(r => r.coverage !== 'missing' && r.materialIds.length > 0);
  coveredRequirement.status = 'missing';
  const wrongStatusResult = validateMaterialCoverageManifest(wrongStatus, {checkFileSystem: false});
  assert.equal(wrongStatusResult.valid, false);
  assert.ok(wrongStatusResult.errors.some(e => e.includes('status must match highest linked material status')));
});

test('isolated negative input: detects a definitionPath anchor absent from its existing file', () => {
  const copy = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  copy.materials[0].definitionPath = 'src/platform/data/palettes.mjs#missingCoverageSymbol';

  const result = validateMaterialCoverageManifest(copy, {rootDir: ROOT, checkFileSystem: true});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('definitionPath anchor "missingCoverageSymbol" not found')));
});

test('isolated negative input: rejects a manifest with both inventory lists empty', () => {
  const copy = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  copy.materials = [];
  copy.requirements = [];
  copy.summary.requirements.total = 0;

  const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('materials array must not be empty')));
  assert.ok(result.errors.some(e => e.includes('requirements array must not be empty')));
});

test('isolated negative input: detects summary.requirements.total mismatch', () => {
  const copy = JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'));
  copy.summary.requirements.total += 1;

  const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('summary.requirements.total does not match requirements.length')));
});

test('isolated negative input: detects missing required info group field', () => {
  const content = readFileSync(MANIFEST_PATH, 'utf8');
  const manifest = JSON.parse(content);

  // 복제 후 하나의 재료에서 17개 필드 중 qualityVerdict 제거
  const copy = JSON.parse(JSON.stringify(manifest));
  delete copy.materials[0].qualityVerdict;

  const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('missing required field "qualityVerdict"')));
});

test('isolated negative input: detects unknown material status', () => {
  const content = readFileSync(MANIFEST_PATH, 'utf8');
  const manifest = JSON.parse(content);

  const copy = JSON.parse(JSON.stringify(manifest));
  copy.materials[0].status = 'pseudo-completed';

  const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('invalid material status "pseudo-completed"')));
});

test('isolated negative input: detects duplicate material and requirement IDs', () => {
  const content = readFileSync(MANIFEST_PATH, 'utf8');
  const manifest = JSON.parse(content);

  const copy = JSON.parse(JSON.stringify(manifest));
  copy.materials[1].id = copy.materials[0].id;
  copy.requirements[1].id = copy.requirements[0].id;

  const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('Duplicate material id detected')));
  assert.ok(result.errors.some(e => e.includes('Duplicate requirement id detected')));
});

test('isolated negative input: detects invalid requirement and material references', () => {
  const content = readFileSync(MANIFEST_PATH, 'utf8');
  const manifest = JSON.parse(content);

  const copy = JSON.parse(JSON.stringify(manifest));
  // 알 수 없는 재료 id 참조
  copy.requirements[0].materialIds = ['non-existent:material-xyz'];

  const result = validateMaterialCoverageManifest(copy, {checkFileSystem: false});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('references unknown material "non-existent:material-xyz"')));
});

test('isolated negative input: detects non-existent definitionPath and out-of-range evidenceRefs', () => {
  const content = readFileSync(MANIFEST_PATH, 'utf8');
  const manifest = JSON.parse(content);

  const copy = JSON.parse(JSON.stringify(manifest));
  // 존재하지 않는 파일 정의 경로
  copy.materials[0].definitionPath = 'src/platform/non-existent-module-xyz.mjs#foo';
  // 범위를 벗어난 라인 번호
  copy.materials[0].qualityVerdict.evidenceRefs = ['tests/material-coverage.test.mjs:9999999'];

  const result = validateMaterialCoverageManifest(copy, {rootDir: ROOT, checkFileSystem: true});
  assert.equal(result.valid, false);
  assert.ok(result.errors.some(e => e.includes('references non-existent file "src/platform/non-existent-module-xyz.mjs"')));
  assert.ok(result.errors.some(e => e.includes('evidenceRef line 9999999 out of range')));
});

test('isolated negative input: detects stale stored manifest (drift check)', () => {
  const saved = '{"manifestVersion":"2.0.0","summary":{}}\n';
  const modified = '{"manifestVersion":"2.0.0","summary":{"drift":true}}\n';

  const matchResult = checkCoverageManifestFreshness(saved, saved);
  assert.equal(matchResult.match, true);
  assert.equal(matchResult.message, 'MANIFEST MATCH');

  const driftResult = checkCoverageManifestFreshness(saved, modified);
  assert.equal(driftResult.match, false);
  assert.ok(driftResult.message.includes('MANIFEST DRIFT'));
});
