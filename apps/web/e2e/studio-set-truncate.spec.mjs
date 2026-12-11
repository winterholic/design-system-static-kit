import {expect, test} from '@playwright/test';
import {checkPage} from '../../../scripts/layout-quality/run.mjs';
import {layoutProbe, LAYOUT_OPTIONS} from '../../../scripts/layout-quality/probe.mjs';
import {EXEMPTIONS} from './layout-quality.exemptions.mjs';

const URLS = [
  {
    name: 'Commerce Vivid',
    url: '/studio/assemble?purpose=commerce&palette=magenta-vivid&set=commerce-vivid&type=shop-catalog&family=bold&step=swap',
    set: 'commerce-vivid',
    label: '강조색이 선명한 커머스(Commerce Vivid)',
    clickBackTo: 'commerce-vivid',
  },
  {
    name: 'Premium Dark',
    url: '/studio/assemble?purpose=saas-landing&palette=dusk-violet&set=premium-dark&type=mkt-brand&step=swap',
    set: 'premium-dark',
    label: '어두운 배경의 프리미엄(Premium Dark)',
    clickBackTo: 'premium-dark',
  },
];

const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1440, 1600];
const byName = name => URLS.find(item => item.name === name);

test.describe('Studio 서브토큰 세트 값 표시와 레이아웃', () => {
  test('320px Editorial Paper: editorial-warm 전체 표시와 layoutProbe 통과', async ({page}) => {
    await page.setViewportSize({width: 320, height: 900});
    await page.goto('/studio/assemble?purpose=editorial-docs&palette=clay-earth&set=editorial-warm&type=doc-essay&step=swap');
    const button = page.locator('#s-set');
    const value = button.locator('span').first();
    await expect(button).toHaveAttribute('data-value', 'editorial-warm');
    await expect(value).toHaveText('따뜻한 에디토리얼(Editorial Paper)');
    await expect.poll(async () => page.evaluate(() => document.fonts.ready.then(() => true))).toBe(true);

    const measurements = await page.evaluate(() => {
      const button = document.querySelector('#s-set');
      const value = button?.querySelector('span');
      const doc = document.documentElement;
      if (!button || !value) throw new Error('Editorial Paper 서브토큰 컨트롤을 찾지 못함');
      const style = getComputedStyle(value);
      return {
        viewportWidth: innerWidth,
        docClientWidth: doc.clientWidth,
        docScrollWidth: doc.scrollWidth,
        button: {clientWidth: button.clientWidth, scrollWidth: button.scrollWidth},
        value: {
          text: value.textContent,
          clientWidth: value.clientWidth,
          scrollWidth: value.scrollWidth,
          clientHeight: value.clientHeight,
          scrollHeight: value.scrollHeight,
          whiteSpace: style.whiteSpace,
          overflowWrap: style.overflowWrap,
          textOverflow: style.textOverflow,
        },
      };
    });
    const layout = await page.evaluate(layoutProbe, LAYOUT_OPTIONS);
    const findings = layout.findings.filter(f => ['TRUNCATED', 'OVERFLOW_X'].includes(f.code));
    const receipt = {
      product: 'Editorial Paper',
      width: 320,
      selectedValue: await button.getAttribute('data-value'),
      expectedText: '따뜻한 에디토리얼(Editorial Paper)',
      measurements,
      layoutProbe: {findings, scanned: layout.scanned, counts: layout.counts},
    };
    console.log(`[STUDIO_EDITORIAL_PAPER_RECEIPT] ${JSON.stringify(receipt)}`);

    expect(measurements.docScrollWidth, '320px 문서 가로 넘침 없음').toBeLessThanOrEqual(measurements.docClientWidth);
    expect(measurements.button.scrollWidth, '#s-set이 가로로 잘리지 않음').toBeLessThanOrEqual(measurements.button.clientWidth);
    expect(measurements.value.scrollWidth, '#s-set 문구가 가로로 잘리지 않음').toBeLessThanOrEqual(measurements.value.clientWidth);
    expect(measurements.value.scrollHeight, '#s-set 문구가 세로로 잘리지 않음').toBeLessThanOrEqual(measurements.value.clientHeight);
    expect(findings.filter(f => f.code === 'TRUNCATED'), 'layoutProbe TRUNCATED 없음').toEqual([]);
    expect(findings.filter(f => f.code === 'OVERFLOW_X'), 'layoutProbe OVERFLOW_X 없음').toEqual([]);
  });

  for (const scenario of URLS) {
    for (const width of WIDTHS) {
      test(`${scenario.name} - ${width}px: 정확한 선택값과 가로 넘침 검사`, async ({page}) => {
        await page.setViewportSize({width, height: 900});
        await page.goto(scenario.url);
        await expect(page.getByTestId('swap-controls')).toHaveAttribute('data-style-scope', 'studio-swap');
        const setButton = page.locator('#s-set');
        const value = setButton.locator('span').first();
        await expect(setButton).toHaveAttribute('data-value', scenario.set);
        await expect(value).toHaveText(scenario.label);

        const measurements = await page.evaluate(() => {
          const button = document.querySelector('#s-set');
          const valueEl = button?.querySelector('span');
          const docEl = document.documentElement;
          return {
            viewportWidth: window.innerWidth,
            docClientWidth: docEl.clientWidth,
            docScrollWidth: docEl.scrollWidth,
            hasHorizontalOverflow: docEl.scrollWidth > docEl.clientWidth,
            button: button ? {value: button.getAttribute('data-value'), clientWidth: button.clientWidth} : null,
            value: valueEl ? {
              text: valueEl.textContent,
              clientWidth: valueEl.clientWidth,
              scrollWidth: valueEl.scrollWidth,
              clientHeight: valueEl.clientHeight,
              scrollHeight: valueEl.scrollHeight,
              isTruncated: valueEl.scrollWidth > valueEl.clientWidth + 1 || valueEl.scrollHeight > valueEl.clientHeight + 1,
              whiteSpace: getComputedStyle(valueEl).whiteSpace,
              textOverflow: getComputedStyle(valueEl).textOverflow,
              overflow: getComputedStyle(valueEl).overflow,
            } : null,
          };
        });

        const checked = await checkPage(page, {widths: [width], label: scenario.name, exemptions: EXEMPTIONS});
        const findings = checked.flatMap(result => result.findings);
        const setFindings = findings.filter(f => f.locator?.includes('s-set') || f.text?.includes(scenario.label));
        const setTruncated = setFindings.filter(f => f.code === 'TRUNCATED' && !f.exempt);
        const overflowFindings = findings.filter(f => f.code === 'OVERFLOW_X' && !f.exempt);
        const receipt = {
          scenario: scenario.name,
          width,
          selected: {value: measurements.button?.value, text: measurements.value?.text},
          measurements,
          layoutQuality: {setTruncated: setTruncated.length, overflowX: overflowFindings.length, findings},
        };
        console.log(`[STUDIO_SET_RECEIPT] ${JSON.stringify(receipt)}`);

        expect(measurements.hasHorizontalOverflow, `${width}px 문서 가로 넘침 없음`).toBe(false);
        expect(measurements.value?.isTruncated, `${width}px 선택 문구가 잘리지 않음`).toBe(false);
        expect(measurements.value?.whiteSpace, `${width}px 실제 선택값 줄바꿈 규칙 적용`).toBe('normal');
        expect(measurements.value?.textOverflow).toBe('clip');
        expect(setTruncated, `${width}px layout checker 대상 TRUNCATED 없음`).toEqual([]);
        expect(overflowFindings, `${width}px layout checker 대상 OVERFLOW_X 없음`).toEqual([]);
      });
    }
  }

  for (const width of [320, 1280]) {
    test(`${width}px 목적별 상세의 공용 controls 치수·문구 스타일 기준 유지`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await page.goto('/components/purpose/card/product?palette=magenta-vivid&set=commerce-vivid');
      const button = page.locator('#q-set');
      const value = button.locator('span').first();
      await expect(button).toHaveAttribute('data-value', 'commerce-vivid');
      await expect(value).toHaveText('강조색이 선명한 커머스(Commerce Vivid)');
      const baseline = await page.evaluate(() => {
        const button = document.querySelector('#q-set');
        const value = button?.querySelector('span');
        if (!button || !value) throw new Error('목적별 상세 서브토큰 컨트롤을 찾지 못함');
        const controlStyle = getComputedStyle(button);
        const valueStyle = getComputedStyle(value);
        return {
          buttonWidth: button.clientWidth,
          buttonHeight: button.clientHeight,
          valueWidth: value.clientWidth,
          valueHeight: value.clientHeight,
          valueScrollWidth: value.scrollWidth,
          valueText: value.textContent,
          fontSize: controlStyle.fontSize,
          paddingInline: [controlStyle.paddingLeft, controlStyle.paddingRight],
          letterSpacing: controlStyle.letterSpacing,
          gap: controlStyle.gap,
          whiteSpace: valueStyle.whiteSpace,
          textOverflow: valueStyle.textOverflow,
        };
      });
      // 360px 이하에서는 페이지 좌우 여백이 8px라 컨트롤과 문구가 16px 넓어진다.
      const expected = width === 320
        ? {buttonWidth: 302, buttonHeight: 42, valueWidth: 274, valueHeight: 21, fontSize: '13px', paddingInline: ['8px', '8px'], letterSpacing: '-0.13px', gap: '4px'}
        : {buttonWidth: 358, buttonHeight: 42, valueWidth: 322, valueHeight: 22, fontSize: '14px', paddingInline: ['12px', '12px'], letterSpacing: 'normal', gap: '4px'};
      console.log(`[PURPOSE_DETAIL_BASELINE] ${JSON.stringify({width, baseline})}`);
      expect(baseline).toMatchObject(expected);
      expect(baseline.valueScrollWidth).toBe(baseline.valueWidth);
      expect(baseline.whiteSpace).toBe('nowrap');
      expect(baseline.textOverflow).toBe('ellipsis');
      await expect(page.getByTestId('controls')).toHaveAttribute('data-style-scope', 'purpose-detail');
    });
  }

  for (const [width, scenarioName] of [[320, 'Commerce Vivid'], [1280, 'Premium Dark']]) {
    const scenario = byName(scenarioName);
    test(`${width}px 키보드 선택·실제 클릭·쿼리 보존 (${scenario.name})`, async ({page}) => {
      await page.setViewportSize({width, height: 900});
      await page.goto(scenario.url);
      const initialUrl = new URL(page.url());
      const setButton = page.locator('#s-set');
      const popup = page.locator('[data-select-popup="s-set"]');
      await expect(setButton).toHaveAttribute('data-value', scenario.set);

      // /set=/ 는 변경 전 URL에도 참이다. 새 값의 명시 검사가 아니면 오통과한다.
      const broadPredicate = /set=/.test(page.url());
      expect(broadPredicate).toBe(true);
      expect(initialUrl.searchParams.get('set')).toBe(scenario.set);
      expect(initialUrl.searchParams.get('set')).not.toBe('standard');
      console.log(`[INITIAL_URL_COUNTEREXAMPLE] ${JSON.stringify({url: initialUrl.href, broadSetPredicate: broadPredicate, setBefore: initialUrl.searchParams.get('set'), requiredChangedValue: 'standard', broadPredicateIsInsufficient: true})}`);

      await setButton.focus();
      await expect(setButton).toBeFocused();
      await page.keyboard.press(width < 720 ? 'Space' : 'Enter');
      await expect(popup).toBeVisible();
      const standard = popup.locator('[role="option"][data-value="standard"]');
      await expect(standard).toBeVisible();
      await expect(standard).not.toHaveAttribute('aria-disabled', 'true', {timeout: 60_000});
      const standardId = await standard.getAttribute('id');
      await page.keyboard.press('Home');
      for (let i = 0; i < 100 && await setButton.getAttribute('aria-activedescendant') !== standardId; i++) {
        await page.keyboard.press('ArrowDown');
      }
      await expect(setButton).toHaveAttribute('aria-activedescendant', standardId);
      await expect(setButton).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(popup).not.toBeVisible();
      await expect(setButton).toHaveAttribute('data-value', 'standard');
      await expect.poll(() => new URL(page.url()).searchParams.get('set')).toBe('standard');
      await expect(setButton).toBeFocused();

      const afterKeyboard = new URL(page.url());
      const beforeRest = [...initialUrl.searchParams.entries()].filter(([key]) => key !== 'set').sort();
      const afterRest = [...afterKeyboard.searchParams.entries()].filter(([key]) => key !== 'set').sort();
      expect(afterRest).toEqual(beforeRest);
      expect(afterKeyboard.searchParams.get('purpose')).toBe(initialUrl.searchParams.get('purpose'));
      expect(afterKeyboard.searchParams.get('palette')).toBe(initialUrl.searchParams.get('palette'));
      expect(afterKeyboard.searchParams.get('type')).toBe(initialUrl.searchParams.get('type'));
      expect(afterKeyboard.searchParams.get('step')).toBe('swap');

      await setButton.click();
      await expect(popup).toBeVisible();
      const clickedOption = popup.locator(`[role="option"][data-value="${scenario.clickBackTo}"]`);
      await expect(clickedOption).toBeVisible();
      await clickedOption.click();
      await expect(popup).not.toBeVisible();
      await expect(setButton).toHaveAttribute('data-value', scenario.clickBackTo);
      await expect.poll(() => new URL(page.url()).searchParams.get('set')).toBe(scenario.clickBackTo);
      await expect(setButton).toBeFocused();
      const afterClick = new URL(page.url());
      expect([...afterClick.searchParams.entries()].filter(([key]) => key !== 'set').sort()).toEqual(beforeRest);
      console.log(`[STUDIO_SET_INTERACTION] ${JSON.stringify({width, clickedSet: afterClick.searchParams.get('set'), url: afterClick.href, focused: true, preservedQuery: afterRest})}`);
    });
  }
});
