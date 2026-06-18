import { isRuleValid } from './rules.js';

export function getRuleApplyStatus(rule) {
  const applied = Boolean(rule?.enabled) && isRuleValid(rule);
  return {
    text: applied ? '已应用' : '未应用',
    applied,
  };
}

export function getRuleDisplayName(rule) {
  const title = String(rule?.title ?? '').trim();
  if (title) {
    return title;
  }

  const value = String(rule?.value ?? '').trim();
  if (value) {
    return value;
  }

  return '未命名规则';
}

export function getCollapsedRuleTitle(rule) {
  return getRuleDisplayName(rule);
}
