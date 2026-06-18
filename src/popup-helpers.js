import { sanitizeRuleInput } from './rules.js';

export function getQuickEditPayload(formValues = {}) {
  const sanitized = sanitizeRuleInput({
    title: formValues.title,
    key: formValues.key,
    value: formValues.value,
  });

  return {
    title: sanitized.title,
    key: sanitized.key,
    value: sanitized.value,
  };
}

export function hasQuickEditChanges(rule, formValues = {}) {
  if (!rule) {
    return false;
  }

  const current = getQuickEditPayload({
    title: rule.title,
    key: rule.key,
    value: rule.value,
  });
  const next = getQuickEditPayload(formValues);

  return current.title !== next.title
    || current.key !== next.key
    || current.value !== next.value;
}
