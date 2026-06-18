import test from 'node:test';
import assert from 'node:assert/strict';
import { getRuleApplyStatus, getCollapsedRuleTitle, getRuleDisplayName } from '../src/options-helpers.js';

test('getRuleApplyStatus marks enabled valid rules as applied', () => {
  assert.deepEqual(
    getRuleApplyStatus({
      title: '全局规则',
      key: 'X-Test',
      value: '1',
      domain: '',
      enabled: true,
    }),
    {
      text: '已应用',
      applied: true,
    }
  );
});

test('getRuleApplyStatus marks disabled or invalid rules as not applied', () => {
  assert.deepEqual(
    getRuleApplyStatus({
      title: '未启用',
      key: 'X-Test',
      value: '1',
      domain: 'example.com',
      enabled: false,
    }),
    {
      text: '未应用',
      applied: false,
    }
  );

  assert.deepEqual(
    getRuleApplyStatus({
      title: '域名非法',
      key: 'X-Test',
      value: '1',
      domain: 'bad value',
      enabled: true,
    }),
    {
      text: '未应用',
      applied: false,
    }
  );
});

test('getCollapsedRuleTitle uses value when title is empty', () => {
  assert.equal(getCollapsedRuleTitle({ title: '自定义标题', value: 'header-value' }), '自定义标题');
  assert.equal(getCollapsedRuleTitle({ title: '   ', value: 'header-value' }), 'header-value');
  assert.equal(getCollapsedRuleTitle({ title: '   ', value: '   ' }), '未命名规则');
});

test('getRuleDisplayName uses title first, then value, then fallback text', () => {
  assert.equal(getRuleDisplayName({ title: '规则A', value: 'value-a' }), '规则A');
  assert.equal(getRuleDisplayName({ title: '', value: 'value-a' }), 'value-a');
  assert.equal(getRuleDisplayName({ title: '', value: '' }), '未命名规则');
});
