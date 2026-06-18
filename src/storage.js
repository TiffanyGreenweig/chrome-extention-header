import { buildCopiedRuleTitle, sanitizeRuleInput } from './rules.js';

const STORAGE_KEYS = {
  rules: 'rules',
  selectedRuleId: 'selectedRuleId',
};

function generateId() {
  return globalThis.crypto?.randomUUID?.() ?? `rule-${Date.now()}`;
}

export function createRuleDraft(overrides = {}) {
  const now = Date.now();
  const sanitized = sanitizeRuleInput(overrides);

  return {
    id: overrides.id ?? generateId(),
    title: sanitized.title,
    key: sanitized.key,
    value: sanitized.value ?? '',
    domain: sanitized.domain,
    enabled: overrides.enabled ?? false,
    updatedAt: overrides.updatedAt ?? now,
  };
}

function normalizeStoredRule(rule) {
  return createRuleDraft(rule);
}

export async function getState() {
  const stored = await chrome.storage.local.get([STORAGE_KEYS.rules, STORAGE_KEYS.selectedRuleId]);
  const rules = Array.isArray(stored[STORAGE_KEYS.rules])
    ? stored[STORAGE_KEYS.rules].map(normalizeStoredRule)
    : [];

  const selectedRuleId = typeof stored[STORAGE_KEYS.selectedRuleId] === 'string'
    ? stored[STORAGE_KEYS.selectedRuleId]
    : null;

  return {
    rules,
    selectedRuleId: rules.some((rule) => rule.id === selectedRuleId)
      ? selectedRuleId
      : rules[0]?.id ?? null,
  };
}

export async function saveState(state) {
  const rules = Array.isArray(state?.rules) ? state.rules.map(normalizeStoredRule) : [];
  const selectedRuleId = rules.some((rule) => rule.id === state?.selectedRuleId)
    ? state.selectedRuleId
    : rules[0]?.id ?? null;

  await chrome.storage.local.set({
    [STORAGE_KEYS.rules]: rules,
    [STORAGE_KEYS.selectedRuleId]: selectedRuleId,
  });

  return { rules, selectedRuleId };
}

export async function initializeStorage() {
  const current = await getState();
  if (current.rules.length > 0) {
    return current;
  }

  const initialRule = createRuleDraft({
    enabled: false,
  });

  return saveState({
    rules: [initialRule],
    selectedRuleId: initialRule.id,
  });
}

export async function updateRule(ruleId, updates) {
  const state = await getState();
  const nextRules = state.rules.map((rule) => {
    if (rule.id !== ruleId) {
      return rule;
    }

    const merged = {
      ...rule,
      ...updates,
      updatedAt: Date.now(),
    };

    return normalizeStoredRule(merged);
  });

  return saveState({
    rules: nextRules,
    selectedRuleId: state.selectedRuleId ?? ruleId,
  });
}

export async function addRule(overrides = {}) {
  const state = await getState();
  const newRule = createRuleDraft(overrides);

  return saveState({
    rules: [...state.rules, newRule],
    selectedRuleId: newRule.id,
  });
}

export async function duplicateRule(ruleId) {
  const state = await getState();
  const sourceRule = state.rules.find((rule) => rule.id === ruleId);
  if (!sourceRule) {
    return state;
  }

  const { id: _sourceId, updatedAt: _sourceUpdatedAt, ...copySource } = sourceRule;
  const copiedRule = createRuleDraft({
    ...copySource,
    title: buildCopiedRuleTitle(sourceRule.title),
  });

  return saveState({
    rules: [...state.rules, copiedRule],
    selectedRuleId: copiedRule.id,
  });
}

export async function deleteRule(ruleId) {
  const state = await getState();
  const nextRules = state.rules.filter((rule) => rule.id !== ruleId);

  if (nextRules.length === 0) {
    const fallbackRule = createRuleDraft();
    return saveState({
      rules: [fallbackRule],
      selectedRuleId: fallbackRule.id,
    });
  }

  const selectedRuleId = state.selectedRuleId === ruleId ? nextRules[0].id : state.selectedRuleId;
  return saveState({ rules: nextRules, selectedRuleId });
}

export async function setSelectedRuleId(ruleId) {
  const state = await getState();
  return saveState({
    rules: state.rules,
    selectedRuleId: ruleId,
  });
}
