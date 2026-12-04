import test from 'node:test';
import assert from 'node:assert/strict';

const display = await import('./color-workbench-display.mjs').catch(() => ({}));

test('color layer display preserves Core ramps, role aliases, nested component values, and mode-specific adjustments', () => {
  assert.equal(typeof display.buildColorWorkbenchDisplay, 'function');
  const output = display.buildColorWorkbenchDisplay({
    paletteSeeds: {brand: '#123456'},
    mode: 'dark',
    core: {
      ramps: {brand: {'50': '#F2F5F8', '950': '#07111B'}},
      roles: {action: '#123456'},
      roleVariables: {action: '--kit-action'},
      vars: {'--kit-action': '#123456', '--kit-action-hover': '#234567', '--kit-actionHover': '#234567'},
      states: {actionHover: '#234567'},
      components: {'button.primary.hover': {bg: '#234567', fg: '#FFFFFF'}},
      charts: {categorical: ['#111111'], categoricalSources: ['brand']},
    },
    compiledTokens: {'--kit-action-hover': '#234567', '--kit-actionHover': '#234567'},
    adjustments: [
      {role: 'action', mode: 'dark', from: 'brand', originalStep: '300', initial: '#345678', adjusted: '#123456'},
      {role: 'action', mode: 'light', from: 'brand', originalStep: '700', initial: '#456789', adjusted: '#345678'},
    ],
  });
  assert.deepEqual(output.layers.map(layer => layer.id), ['primitive', 'semantic', 'state', 'component', 'chart']);
  assert.deepEqual(output.layers[0].rows[0].ramp, {'50': '#F2F5F8', '950': '#07111B'});
  assert.equal(output.layers[1].rows[0].variable, '--kit-action');
  assert.deepEqual(output.resolvedTokens, [['--kit-action-hover', '#234567'], ['--kit-actionHover', '#234567']]);
  assert.deepEqual(output.adjustments.map(row => [row.role, row.adjusted]), [['action', '#123456']]);
});
