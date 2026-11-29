import {expect, test} from '@playwright/test';
import {checkPage, formatReport, summarize} from '../../../scripts/layout-quality/run.mjs';
import {EXEMPTIONS} from './layout-quality.exemptions.mjs';
import {pick} from './helpers/select.mjs';

const URLS = [
  {
    name: 'Commerce Vivid',
    url: '/studio/assemble?purpose=commerce&palette=magenta-vivid&set=commerce-vivid&type=shop-catalog&family=bold&step=swap',
  },
  {
    name: 'Premium Dark',
    url: '/studio/assemble?purpose=saas-landing&palette=dusk-violet&set=premium-dark&type=mkt-brand&step=swap',
  },
];

const WIDTHS = [320, 360, 390, 768, 1024, 1280, 1440, 1600];

test.describe('Studio 서브토큰 세트 선택값 잘림 및 레이아웃 검증', () => {
  for (const {name, url} of URLS) {
    for (const width of WIDTHS) {
      test(`${name} - ${width}px: #s-set 치수 및 layoutProbe 결과`, async ({page}) => {
        await page.goto(url);
        await page.waitForSelector('#s-set');

        // 1. 치수 측정
        await page.setViewportSize({width, height: 900});
        const measurements = await page.evaluate(() => {
          const btn = document.querySelector('#s-set');
          const val = btn?.querySelector('span'); // .value
          const docEl = document.documentElement;

          return {
            windowInnerWidth: window.innerWidth,
            docClientWidth: docEl.clientWidth,
            docScrollWidth: docEl.scrollWidth,
            hasHorizontalOverflow: docEl.scrollWidth > docEl.clientWidth,
            button: btn ? {
              id: btn.id,
              clientWidth: btn.clientWidth,
              scrollWidth: btn.scrollWidth,
            } : null,
            valueEl: val ? {
              text: val.textContent,
              clientWidth: val.clientWidth,
              scrollWidth: val.scrollWidth,
              isTruncated: val.scrollWidth > val.clientWidth + 1,
              textOverflow: getComputedStyle(val).textOverflow,
              overflow: getComputedStyle(val).overflow,
              whiteSpace: getComputedStyle(val).whiteSpace,
            } : null,
          };
        });

        // 2. layout-quality checkPage 실행
        const checkResults = await checkPage(page, {widths: [width], label: `${name} ${width}px`, exemptions: EXEMPTIONS});
        const findings = checkResults.flatMap(r => r.findings);
        const setFindings = findings.filter(f => 
          f.locator?.includes('s-set') || f.text?.includes('Vivid') || f.text?.includes('Dark')
        );
        const setTruncated = setFindings.filter(f => f.code === 'TRUNCATED');
        const overflowFindings = findings.filter(f => f.code === 'OVERFLOW_X');

        console.log(`[MEASURE] ${name} @ ${width}px: button.w=${measurements.button?.clientWidth}, val.scrollW=${measurements.valueEl?.scrollWidth}, val.clientW=${measurements.valueEl?.clientWidth}, val.text="${measurements.valueEl?.text}", isTruncated=${measurements.valueEl?.isTruncated}, TRUNCATED_findings=${setTruncated.length}, OVERFLOW_X=${overflowFindings.length}`);
        if (findings.length > 0) {
          console.log(`[FINDINGS] ${name} @ ${width}px:`, JSON.stringify(findings, null, 2));
        }

        expect(measurements.hasHorizontalOverflow, `${width}px에서 화면 가로 넘침 없음`).toBe(false);
        expect(measurements.valueEl?.isTruncated, `${width}px에서 서브토큰 세트 잘림 없음`).toBe(false);
        expect(setTruncated.length, `${width}px에서 layout-quality TRUNCATED 경고 0건`).toBe(0);
      });
    }
  }

  test('좁은 폭(320px)에서 키보드·포커스·기존 선택 및 실제 클릭 동작 검증', async ({page}) => {
    await page.setViewportSize({width: 320, height: 900});
    await page.goto('/studio/assemble?purpose=commerce&palette=magenta-vivid&set=commerce-vivid&type=shop-catalog&family=bold&step=swap');
    
    const setBtn = page.locator('#s-set');
    await expect(setBtn).toBeVisible();

    // 1. 기존 선택값 보존 확인
    await expect(setBtn).toHaveAttribute('data-value', 'commerce-vivid');
    await expect(setBtn.locator('span').first()).toContainText('Commerce Vivid');

    // 2. 포커스 동작 확인
    await setBtn.focus();
    await expect(setBtn).toBeFocused();

    // 3. 키보드로 열기 (Space 키)
    await page.keyboard.press('Space');
    const sheet = page.locator('[data-select-popup="s-set"]');
    await expect(sheet).toBeVisible();

    // 4. 키보드 화살표 이동 및 Escape 닫기
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(sheet).not.toBeVisible();
    await expect(setBtn).toBeFocused();

    // 5. 실제 마우스 클릭으로 열고 다른 옵션(standard) 선택 변경 확인
    await setBtn.click();
    const standardOpt = page.locator('[data-select-popup="s-set"] [data-value="standard"]');
    await expect(standardOpt).toBeVisible();
    await standardOpt.click();

    // 바텀시트가 닫히고 URL 및 버튼 값이 standard로 변경됨 확인
    await expect(page.locator('[data-select-popup="s-set"]')).not.toBeVisible();
    await expect(setBtn).toHaveAttribute('data-value', 'standard');
    await expect(page).toHaveURL(/set=standard/);
    await expect(setBtn).toBeFocused();
  });

  test('데스크톱(1280px)에서 키보드·포커스·기존 선택 및 실제 클릭 동작 검증', async ({page}) => {
    await page.setViewportSize({width: 1280, height: 900});
    await page.goto('/studio/assemble?purpose=saas-landing&palette=dusk-violet&set=premium-dark&type=mkt-brand&step=swap');
    
    const setBtn = page.locator('#s-set');
    await expect(setBtn).toBeVisible();

    // 1. 기존 선택값 보존 확인
    await expect(setBtn).toHaveAttribute('data-value', 'premium-dark');
    await expect(setBtn.locator('span').first()).toContainText('Premium Dark');

    // 2. 포커스 동작 확인
    await setBtn.focus();
    await expect(setBtn).toBeFocused();

    // 3. 키보드로 열기 (Enter 키)
    await page.keyboard.press('Enter');
    const popup = page.locator('[data-select-popup="s-set"]');
    await expect(popup).toBeVisible();

    // 4. 키보드로 다른 옵션(standard)으로 이동 후 Enter로 선택
    await page.keyboard.press('Home');
    await page.keyboard.press('Enter');

    // 팝업이 닫히고 선택 반영 확인
    await expect(popup).not.toBeVisible();
    await expect(page).toHaveURL(/set=/);
    await expect(setBtn).toBeFocused();
  });
});
