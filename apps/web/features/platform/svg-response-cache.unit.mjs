import test from 'node:test';
import assert from 'node:assert/strict';
import {createSvgResponseCache} from '../../lib/api/svg-response-cache.mjs';

test('SVG response cache reuses exact output only for identical full request keys', () => {
  const cache = createSvgResponseCache();
  let calls = 0;
  const render = () => '<svg>' + ++calls + '</svg>';
  assert.equal(cache.render('req-svg-0-1280x800', render), '<svg>1</svg>');
  assert.equal(cache.render('req-svg-0-1280x800', render), '<svg>1</svg>');
  assert.equal(cache.render('req-svg-0-390x844', render), '<svg>2</svg>');
  assert.equal(cache.render('req-svg-1-1280x800', render), '<svg>3</svg>');
  assert.equal(cache.render('other-svg-0-1280x800', render), '<svg>4</svg>');
  assert.equal(calls, 4);
});

test('SVG response cache is bounded and never caches a failed render', () => {
  const cache = createSvgResponseCache({maxEntries: 1, maxBytes: 128});
  assert.throws(() => cache.render('a', () => {throw Error('failed');}), /failed/);
  assert.equal(cache.render('a', () => 'a'), 'a');
  cache.render('b', () => 'b');
  assert.equal(cache.render('a', () => 'new'), 'new');
  cache.render('large', () => 'x'.repeat(100));
  assert.equal(cache.render('large', () => 'y'), 'y');
});
