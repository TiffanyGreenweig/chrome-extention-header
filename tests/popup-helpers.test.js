import test from 'node:test';
import assert from 'node:assert/strict';
import { getQuickEditPayload, hasQuickEditChanges } from '../src/popup-helpers.js';

test('getQuickEditPayload trims title and key but preserves value', () => {
  assert.deepEqual(getQuickEditPayload({
    title: '  Demo Rule  ',
    key: '  X-Test  ',
    value: '  keep me  ',
  }), {
    title: 'Demo Rule',
    key: 'X-Test',
    value: '  keep me  ',
  });
});

test('hasQuickEditChanges returns false when normalized quick-edit fields are unchanged', () => {
  assert.equal(hasQuickEditChanges({
    title: 'Demo Rule',
    key: 'X-Test',
    value: '1',
  }, {
    title: '  Demo Rule  ',
    key: ' X-Test ',
    value: '1',
  }), false);
});

test('hasQuickEditChanges returns true when quick-edit value changes', () => {
  assert.equal(hasQuickEditChanges({
    title: 'Demo Rule',
    key: 'X-Test',
    value: '1',
  }, {
    title: 'Demo Rule',
    key: 'X-Test',
    value: '2',
  }), true);
});
