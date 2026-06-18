import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_TITLE_LENGTH,
  buildCopiedRuleTitle,
  normalizeDomainInput,
  normalizeRuleTitle,
  buildDynamicRules,
  sanitizeRuleInput,
  validateDomainInput,
} from '../src/rules.js';

test('normalizeDomainInput converts bare domain to DNR host-style urlFilter', () => {
  assert.equal(normalizeDomainInput('example.com'), '||example.com');
  assert.equal(normalizeDomainInput('  api.example.com  '), '||api.example.com');
});

test('normalizeDomainInput keeps full URL prefix match when protocol exists', () => {
  assert.equal(
    normalizeDomainInput('https://api.example.com/v1'),
    'https://api.example.com/v1'
  );
});

test('validateDomainInput accepts bare domains and full URLs', () => {
  assert.deepEqual(validateDomainInput('example.com'), {
    valid: true,
    message: '',
  });

  assert.deepEqual(validateDomainInput('https://api.example.com/v1'), {
    valid: true,
    message: '',
  });
});

test('validateDomainInput accepts empty domain as global match', () => {
  assert.deepEqual(validateDomainInput('   '), {
    valid: true,
    message: '留空表示匹配所有请求',
  });
});

test('validateDomainInput rejects malformed non-empty domain inputs', () => {
  assert.deepEqual(validateDomainInput('http://'), {
    valid: false,
    message: '请输入有效的 URL 前缀，例如 https://api.example.com/v1',
  });

  assert.deepEqual(validateDomainInput('bad value'), {
    valid: false,
    message: '请输入有效域名，例如 example.com',
  });
});

test('createRuleDraft keeps fields empty when no explicit values are provided', async () => {
  const { createRuleDraft } = await import('../src/storage.js');
  const draft = createRuleDraft({ enabled: false, updatedAt: 123 });

  assert.equal(draft.title, '');
  assert.equal(draft.key, '');
  assert.equal(draft.value, '');
  assert.equal(draft.domain, '');
});

test('createRuleDraft preserves explicit empty domain instead of auto-filling default domain', async () => {
  const { createRuleDraft } = await import('../src/storage.js');
  const draft = createRuleDraft({
    title: 'Global',
    key: 'X-Global',
    value: '1',
    domain: '',
    enabled: true,
    updatedAt: 123,
  });

  assert.equal(draft.domain, '');
});

test('sanitizeRuleInput trims title key domain and preserves empty value', () => {
  assert.deepEqual(
    sanitizeRuleInput({
      title: '  Demo  ',
      key: '  X-Test  ',
      value: '',
      domain: '  example.com  ',
      enabled: true,
    }),
    {
      title: 'Demo',
      key: 'X-Test',
      value: '',
      domain: 'example.com',
      enabled: true,
    }
  );
});

test('normalizeRuleTitle trims and limits title length to 15 characters', () => {
  assert.equal(MAX_TITLE_LENGTH, 15);
  assert.equal(normalizeRuleTitle('  规则标题1234567890  '), '规则标题1234567890');
  assert.equal(normalizeRuleTitle('12345678901234567890'), '123456789012345');
});

test('buildCopiedRuleTitle appends copy suffix while keeping 15-character limit', () => {
  assert.equal(buildCopiedRuleTitle('规则A'), '规则A copy');
  assert.equal(buildCopiedRuleTitle('123456789012345'), '1234567890 copy');
  assert.equal(buildCopiedRuleTitle('   '), 'copy');
});

test('buildDynamicRules includes enabled valid rules only and gives newer rules higher priority', () => {
  const dynamicRules = buildDynamicRules([
    {
      id: 'rule-1',
      title: 'Older',
      key: 'X-Demo',
      value: 'one',
      domain: 'example.com',
      enabled: true,
      updatedAt: 100,
    },
    {
      id: 'rule-2',
      title: 'Global',
      key: 'X-Global',
      value: 'all',
      domain: '',
      enabled: true,
      updatedAt: 200,
    },
    {
      id: 'rule-3',
      title: 'Newer',
      key: 'X-Demo',
      value: 'three',
      domain: 'https://api.example.com/v2',
      enabled: true,
      updatedAt: 300,
    },
    {
      id: 'rule-4',
      title: 'Invalid',
      key: '   ',
      value: 'ignored',
      domain: 'example.org',
      enabled: true,
      updatedAt: 400,
    },
    {
      id: 'rule-5',
      title: 'Bad Domain',
      key: 'X-Bad',
      value: 'ignored',
      domain: 'bad value',
      enabled: true,
      updatedAt: 500,
    },
  ]);

  assert.equal(dynamicRules.length, 3);
  assert.equal(dynamicRules[0].id, 1);
  assert.equal(dynamicRules[0].priority, 1);
  assert.equal(dynamicRules[0].condition.urlFilter, '||example.com');
  assert.equal(dynamicRules[0].action.requestHeaders[0].header, 'X-Demo');
  assert.equal(dynamicRules[1].id, 2);
  assert.equal(dynamicRules[1].priority, 2);
  assert.equal(dynamicRules[1].condition.urlFilter, undefined);
  assert.equal(dynamicRules[1].action.requestHeaders[0].header, 'X-Global');
  assert.equal(dynamicRules[2].id, 3);
  assert.equal(dynamicRules[2].priority, 3);
  assert.equal(dynamicRules[2].condition.urlFilter, 'https://api.example.com/v2');
  assert.equal(dynamicRules[2].action.requestHeaders[0].value, 'three');
});
