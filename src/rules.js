const REQUEST_RESOURCE_TYPES = [
  'main_frame',
  'sub_frame',
  'xmlhttprequest',
  'script',
  'image',
  'font',
  'stylesheet',
  'media',
  'ping',
  'csp_report',
  'other',
];

export const MAX_TITLE_LENGTH = 15;

function clampTextLength(value, maxLength) {
  return Array.from(String(value ?? '')).slice(0, maxLength).join('');
}

export function normalizeRuleTitle(title) {
  return clampTextLength(String(title ?? '').trim(), MAX_TITLE_LENGTH);
}

export function buildCopiedRuleTitle(title) {
  const baseTitle = normalizeRuleTitle(title);
  const suffix = ' copy';

  if (!baseTitle) {
    return suffix.trim();
  }

  const remainingLength = MAX_TITLE_LENGTH - Array.from(suffix).length;
  if (remainingLength <= 0) {
    return clampTextLength(suffix.trim(), MAX_TITLE_LENGTH);
  }

  const nextBase = clampTextLength(baseTitle, remainingLength);
  return `${nextBase}${suffix}`;
}

export function normalizeDomainInput(domain) {
  const value = String(domain ?? '').trim();
  if (!value) {
    return undefined;
  }

  if (/^https?:\/\//i.test(value)) {
    return value;
  }

  const cleaned = value
    .replace(/^\|\|/, '')
    .replace(/^\*\./, '')
    .replace(/^\./, '')
    .replace(/\/$/, '');

  return cleaned ? `||${cleaned}` : '';
}

export function validateDomainInput(domain) {
  const value = String(domain ?? '').trim();

  if (!value) {
    return {
      valid: true,
      message: '留空表示匹配所有请求',
    };
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (!parsed.hostname) {
        throw new Error('missing hostname');
      }

      return {
        valid: true,
        message: '',
      };
    } catch {
      return {
        valid: false,
        message: '请输入有效的 URL 前缀，例如 https://api.example.com/v1',
      };
    }
  }

  const normalized = value
    .replace(/^\|\|/, '')
    .replace(/^\*\./, '')
    .replace(/^\./, '')
    .replace(/\/$/, '');

  const domainPattern = /^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$/;

  if (!domainPattern.test(normalized)) {
    return {
      valid: false,
      message: '请输入有效域名，例如 example.com',
    };
  }

  return {
    valid: true,
    message: '',
  };
}

export function sanitizeRuleInput(rule) {
  return {
    title: normalizeRuleTitle(rule?.title),
    key: String(rule?.key ?? '').trim(),
    value: String(rule?.value ?? ''),
    domain: String(rule?.domain ?? '').trim(),
    enabled: Boolean(rule?.enabled),
  };
}

export function isRuleValid(rule) {
  const normalized = sanitizeRuleInput(rule);
  return Boolean(normalized.key) && validateDomainInput(normalized.domain).valid;
}

function toTimestamp(value) {
  return Number.isFinite(Number(value)) ? Number(value) : 0;
}

export function buildDynamicRules(rules) {
  const sourceRules = Array.isArray(rules) ? rules : [];

  return sourceRules
    .map((rule, index) => ({
      rule,
      dynamicId: index + 1,
    }))
    .filter(({ rule }) => rule?.enabled && isRuleValid(rule))
    .sort((left, right) => {
      const timestampDiff = toTimestamp(left.rule.updatedAt) - toTimestamp(right.rule.updatedAt);
      if (timestampDiff !== 0) {
        return timestampDiff;
      }
      return left.dynamicId - right.dynamicId;
    })
    .map(({ rule, dynamicId }, index) => {
      const normalized = sanitizeRuleInput(rule);
      const urlFilter = normalizeDomainInput(normalized.domain);
      return {
        id: dynamicId,
        priority: index + 1,
        action: {
          type: 'modifyHeaders',
          requestHeaders: [
            {
              header: normalized.key,
              operation: 'set',
              value: normalized.value,
            },
          ],
        },
        condition: {
          ...(urlFilter ? { urlFilter } : {}),
          resourceTypes: REQUEST_RESOURCE_TYPES,
        },
      };
    });
}

export async function syncDynamicRules(rules) {
  if (!globalThis.chrome?.declarativeNetRequest) {
    return [];
  }

  const nextRules = buildDynamicRules(rules);
  const existingRules = await chrome.declarativeNetRequest.getDynamicRules();

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: existingRules.map((rule) => rule.id),
    addRules: nextRules,
  });

  return nextRules;
}
