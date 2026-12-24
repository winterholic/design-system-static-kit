import {test, expect} from '@playwright/test';
import {CLUSTER_ACTION_LABELS, CLUSTER_TAG_LABELS, renderClusterPrimitive} from '../apps/web/features/platform/cluster-primitive-studio.mjs';

const widths = [320,390,768,1280];
for (const kind of ['actions','tags']) for (const mode of ['light','dark']) {
  test(`selected ERP Cluster ${kind}/${mode} wraps real compiled children at narrow widths without clipping`, async ({page}, testInfo) => {
    const rendered = renderClusterPrimitive({kind,mode});
    expect(rendered.ok).toBe(true);
    const labels = kind === 'actions' ? CLUSTER_ACTION_LABELS : CLUSTER_TAG_LABELS;
    // A uniquely selected toolbar, not the pre-existing page header's actions.
    const selector = kind === 'actions' ? '.kit-actions[data-align=start]' : '.kit-tags[data-variant=chips] ul';
    const measurements = [];
    for (const width of widths) {
      await page.setViewportSize({width,height:900});
      // Real standalone Core output includes its production CSS; no fixture CSS override.
      await page.setContent(rendered.files['index.html'], {waitUntil:'load'});
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator('html')).toHaveAttribute('data-theme',mode);
      const group = page.locator(selector);
      await expect(group).toHaveCount(1);
      const children = group.locator(':scope > *');
      await expect(children).toHaveCount(labels.length);
      await expect(children).toHaveText([...labels]);
      const measured = await group.evaluate(el => {
        const style = getComputedStyle(el), r = el.getBoundingClientRect();
        const items = Array.from(el.children, child => {
          const b = child.getBoundingClientRect();
          return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height};
        });
        const rowTops = [];
        for (const item of items) if (!rowTops.some(top => Math.abs(top-item.top) < 1)) rowTops.push(item.top);
        return {display:style.display,wrap:style.flexWrap,direction:style.flexDirection,rowGap:parseFloat(style.rowGap),columnGap:parseFloat(style.columnGap),left:r.left,right:r.right,top:r.top,bottom:r.bottom,clientWidth:el.clientWidth,scrollWidth:el.scrollWidth,items,rows:rowTops.length};
      });
      measurements.push({width,...measured});
      expect(measured.display).toBe('flex');
      expect(measured.wrap).toBe('wrap');
      expect(measured.direction).toBe('row');
      expect(measured.rowGap).toBeGreaterThan(0);
      expect(measured.columnGap).toBeGreaterThan(0);
      expect(measured.scrollWidth).toBeLessThanOrEqual(measured.clientWidth+1);
      expect(measured.left).toBeGreaterThanOrEqual(-1);
      expect(measured.right).toBeLessThanOrEqual(width+1);
      for (const r of measured.items) {
        expect(r.width).toBeGreaterThan(0);
        expect(r.height).toBeGreaterThan(0);
        expect(r.left).toBeGreaterThanOrEqual(measured.left-1);
        expect(r.right).toBeLessThanOrEqual(measured.right+1);
        expect(r.top).toBeGreaterThanOrEqual(measured.top-1);
        expect(r.bottom).toBeLessThanOrEqual(measured.bottom+1);
      }
      // No overlapping boxes within a row or across the wrap boundary.
      for (let i=0;i<measured.items.length;i++) for (let j=i+1;j<measured.items.length;j++) {
        const a=measured.items[i], b=measured.items[j];
        const overlapX=Math.min(a.right,b.right)-Math.max(a.left,b.left);
        const overlapY=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
        expect(overlapX>1 && overlapY>1).toBe(false);
      }
      if (width===320) expect(measured.rows,'actual wrapping at smallest viewport').toBeGreaterThan(1);
      if (width===1280) expect(measured.rows,'single row when there is sufficient space').toBe(1);
      if (kind==='actions') {
        await expect(group.getByRole('link')).toHaveCount(labels.length);
        const first=group.getByRole('link',{name:labels[0]});
        await first.focus(); await expect(first).toBeFocused();
        await page.keyboard.press('Tab'); await expect(group.getByRole('link',{name:labels[1]})).toBeFocused();
        await page.keyboard.press('Tab'); await expect(group.getByRole('link',{name:labels[2]})).toBeFocused();
      } else {
        await expect(group).toHaveRole('list');
        await expect(group.getByRole('listitem')).toHaveCount(labels.length);
      }
    }
    await testInfo.attach('cluster-wrap-measurements.json',{body:JSON.stringify(measurements,null,2),contentType:'application/json'});
  });
}
