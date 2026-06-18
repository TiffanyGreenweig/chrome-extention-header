import test from 'node:test';
import assert from 'node:assert/strict';

function createChromeMock(initialState = {}) {
  const store = structuredClone(initialState);

  return {
    storage: {
      local: {
        async get(keys) {
          if (Array.isArray(keys)) {
            return Object.fromEntries(keys.map((key) => [key, store[key]]));
          }

          if (typeof keys === 'string') {
            return { [keys]: store[keys] };
          }

          return { ...store };
        },
        async set(values) {
          Object.assign(store, structuredClone(values));
        },
      },
    },
  };
}

async function loadStorageModule() {
  return import(`../src/storage.js?test=${Date.now()}-${Math.random()}`);
}

test('duplicateRule creates a new unique id and copied title', async () => {
  globalThis.chrome = createChromeMock();

  const { saveState, duplicateRule } = await loadStorageModule();

  await saveState({
    rules: [{
      id: 'rule-1',
      title: '规则A',
      key: 'X-Test',
      value: '1',
      domain: 'example.com',
      enabled: false,
      updatedAt: 1,
    }],
    selectedRuleId: 'rule-1',
  });

  const nextState = await duplicateRule('rule-1');

  assert.equal(nextState.rules.length, 2);
  assert.notEqual(nextState.rules[0].id, nextState.rules[1].id);
  assert.equal(nextState.rules[0].title, '规则A');
  assert.equal(nextState.rules[1].title, '规则A copy');
  assert.equal(nextState.selectedRuleId, nextState.rules[1].id);
});

test('updateRule and deleteRule only affect the targeted duplicated rule', async () => {
  globalThis.chrome = createChromeMock();

  const { saveState, duplicateRule, updateRule, deleteRule, getState } = await loadStorageModule();

  await saveState({
    rules: [{
      id: 'rule-1',
      title: '规则A',
      key: 'X-Test',
      value: '1',
      domain: 'example.com',
      enabled: false,
      updatedAt: 1,
    }],
    selectedRuleId: 'rule-1',
  });

  const duplicatedState = await duplicateRule('rule-1');
  const sourceRule = duplicatedState.rules[0];
  const copiedRule = duplicatedState.rules[1];

  await updateRule(copiedRule.id, { enabled: true, value: '2' });
  let currentState = await getState();

  const currentSource = currentState.rules.find((rule) => rule.id === sourceRule.id);
  const currentCopy = currentState.rules.find((rule) => rule.id === copiedRule.id);

  assert.equal(currentSource.enabled, false);
  assert.equal(currentSource.value, '1');
  assert.equal(currentCopy.enabled, true);
  assert.equal(currentCopy.value, '2');

  await deleteRule(sourceRule.id);
  currentState = await getState();

  assert.equal(currentState.rules.length, 1);
  assert.equal(currentState.rules[0].id, copiedRule.id);
  assert.equal(currentState.rules[0].title, '规则A copy');
});
