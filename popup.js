import { addRule, deleteRule, duplicateRule, getState, setSelectedRuleId, updateRule } from './src/storage.js';
import { MAX_TITLE_LENGTH, validateDomainInput } from './src/rules.js';
import { getCollapsedRuleTitle } from './src/options-helpers.js';

const statusElement = document.querySelector('#status');
const rulesContainer = document.querySelector('#rulesContainer');
const addRuleButton = document.querySelector('#addRuleButton');

let currentState = { rules: [], selectedRuleId: null };
let expandedRuleId = null;

function setStatus(message, isError = false) {
  statusElement.textContent = message;
  statusElement.style.color = isError ? '#fca5a5' : '#93c5fd';
}

function clearStatus() {
  setStatus('');
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function getApplyState(rule) {
  const validation = validateDomainInput(rule?.domain ?? '');
  return {
    checked: Boolean(rule?.enabled) && validation.valid,
    validation,
  };
}

function cardTemplate(rule) {
  const isExpanded = expandedRuleId === rule.id;
  const domainValidation = validateDomainInput(rule.domain);
  const applyState = getApplyState(rule);

  return `
    <article class="card ${isExpanded ? 'expanded' : ''}" data-rule-id="${rule.id}">
      <div class="card-top">
        <button class="card-summary" data-action="toggle-expand" data-rule-id="${rule.id}" type="button">
          <span class="summary-left">
            <span class="summary-title">${escapeHtml(getCollapsedRuleTitle(rule))}</span>
          </span>
          <span class="summary-meta">
            <span class="chevron">${isExpanded ? '▾' : '▸'}</span>
          </span>
        </button>
        <span class="summary-actions">
          <label class="summary-switch" title="快速启用或停用">
            <input data-action="toggle-enabled" data-rule-id="${rule.id}" type="checkbox" ${applyState.checked ? 'checked' : ''} />
            <span class="summary-switch-track"></span>
            <span class="summary-switch-thumb"></span>
          </label>
          <button class="summary-copy" data-action="duplicate" data-rule-id="${rule.id}" type="button" aria-label="复制规则" title="复制规则">Copy</button>
          <button class="summary-delete" data-action="delete" data-rule-id="${rule.id}" type="button" aria-label="双击删除规则" title="双击删除规则">DD</button>
        </span>
      </div>
      ${isExpanded ? `
        <div class="card-body">
          <div class="grid">
            <label class="field-full">
              标题
              <input data-field="title" data-rule-id="${rule.id}" type="text" value="${escapeHtml(rule.title)}" placeholder="规则标题" maxlength="${MAX_TITLE_LENGTH}" />
            </label>
            <label>
              Header Key
              <input data-field="key" data-rule-id="${rule.id}" type="text" value="${escapeHtml(rule.key)}" placeholder="例如 X-Trace-Id" />
            </label>
            <label>
              Header Value
              <input data-field="value" data-rule-id="${rule.id}" type="text" value="${escapeHtml(rule.value)}" placeholder="允许空字符串" />
            </label>
            <label class="field-full">
              Domain / URL 前缀
              <input data-field="domain" data-rule-id="${rule.id}" type="text" value="${escapeHtml(rule.domain)}" placeholder="留空、example.com 或 https://api.example.com/v1" class="${domainValidation.valid ? '' : 'invalid'}" />
              <span class="field-error">${escapeHtml(domainValidation.message || '支持留空、example.com 或 https://api.example.com/v1')}</span>
            </label>
          </div>
          <div class="form-status" data-role="form-status" data-has-message="false"></div>
          <div class="hint">最后更新时间：${new Date(rule.updatedAt).toLocaleString()}</div>
          <div class="card-actions">
            <label class="switch-line">
              <span>启用规则</span>
              <input data-field="enabled" data-rule-id="${rule.id}" type="checkbox" ${Boolean(rule.enabled) ? 'checked' : ''} />
            </label>
            <button class="save-button" data-action="save" data-rule-id="${rule.id}" type="button">保存</button>
          </div>
        </div>
      ` : ''}
    </article>
  `;
}

function render() {
  rulesContainer.innerHTML = currentState.rules.map(cardTemplate).join('');
}

function isSummaryActionTarget(target) {
  return target.closest('.summary-switch, .summary-copy, .summary-delete') instanceof HTMLElement;
}

function isSummaryButtonTarget(target) {
  return target.closest('.summary-copy, .summary-delete') instanceof HTMLElement;
}

function enforceTitleLimit(target) {
  if (target.dataset.field !== 'title') {
    return;
  }

  const nextValue = Array.from(target.value).slice(0, MAX_TITLE_LENGTH).join('');
  if (nextValue !== target.value) {
    target.value = nextValue;
  }
}

async function reload(message) {
  currentState = await getState();
  if (expandedRuleId && !currentState.rules.some((rule) => rule.id === expandedRuleId)) {
    expandedRuleId = null;
  }
  render();
  if (message) {
    setStatus(message);
  }
}

function updateDomainHint(target) {
  const validation = validateDomainInput(target.value);
  target.classList.toggle('invalid', !validation.valid);
  const messageElement = target.parentElement?.querySelector('.field-error');
  if (messageElement) {
    messageElement.textContent = validation.message || '支持留空、example.com 或 https://api.example.com/v1';
  }
  return validation;
}

function getFormStatusElement(ruleId) {
  const card = rulesContainer.querySelector(`[data-rule-id="${CSS.escape(ruleId)}"]`);
  return card?.querySelector('[data-role="form-status"]') ?? null;
}

function setFormStatus(ruleId, message = '') {
  const status = getFormStatusElement(ruleId);
  if (!status) {
    return;
  }

  status.textContent = message;
  status.dataset.hasMessage = message ? 'true' : 'false';
}

function collectRuleFormData(ruleId) {
  const card = rulesContainer.querySelector(`[data-rule-id="${CSS.escape(ruleId)}"]`);
  if (!card) {
    return null;
  }

  const title = card.querySelector('[data-field="title"]')?.value ?? '';
  const key = card.querySelector('[data-field="key"]')?.value ?? '';
  const value = card.querySelector('[data-field="value"]')?.value ?? '';
  const domainInput = card.querySelector('[data-field="domain"]');
  const domain = domainInput?.value ?? '';
  const enabled = card.querySelector('[data-field="enabled"]')?.checked ?? false;

  return {
    title,
    key,
    value,
    domain,
    enabled,
    domainValidation: domainInput ? updateDomainHint(domainInput) : validateDomainInput(domain),
  };
}

async function saveRule(ruleId) {
  const formData = collectRuleFormData(ruleId);
  if (!formData) {
    return;
  }

  setFormStatus(ruleId, '');

  if (!String(formData.key).trim()) {
    setFormStatus(ruleId, 'Header Key 不能为空');
    return;
  }

  if (!formData.domainValidation.valid) {
    setFormStatus(ruleId, formData.domainValidation.message);
    return;
  }

  await updateRule(ruleId, {
    title: formData.title,
    key: formData.key,
    value: formData.value,
    domain: formData.domain,
    enabled: formData.enabled,
  });
  await setSelectedRuleId(ruleId);

  expandedRuleId = null;
  await reload();
  clearStatus();
}

async function deleteRuleDirectly(ruleId) {
  const rule = currentState.rules.find((item) => item.id === ruleId);
  if (!rule) {
    return;
  }

  expandedRuleId = expandedRuleId === ruleId ? null : expandedRuleId;
  await deleteRule(ruleId);
  await reload();
  clearStatus();
}

async function toggleRuleEnabled(ruleId, checked) {
  const rule = currentState.rules.find((item) => item.id === ruleId);
  if (!rule) {
    return;
  }

  const validation = validateDomainInput(rule.domain);
  if (checked && !validation.valid) {
    await reload();
    setStatus(`启用失败：${validation.message}`, true);
    return;
  }

  await updateRule(ruleId, { enabled: checked });
  await reload();
  clearStatus();
}

rulesContainer.addEventListener('input', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) {
    return;
  }

  const ruleId = target.dataset.ruleId;
  if (ruleId) {
    setFormStatus(ruleId, '');
  }

  if (target.dataset.field === 'domain') {
    updateDomainHint(target);
  }

  if (target.dataset.field === 'title') {
    enforceTitleLimit(target);
  }
});

rulesContainer.addEventListener('pointerdown', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  if (isSummaryActionTarget(target)) {
    event.stopPropagation();
  }
});

rulesContainer.addEventListener('click', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  if (isSummaryButtonTarget(target)) {
    event.preventDefault();
    event.stopPropagation();
  }

  const actionTarget = target.closest('[data-action]');
  if (!(actionTarget instanceof HTMLElement)) {
    return;
  }

  const action = actionTarget.dataset.action;
  const ruleId = actionTarget.dataset.ruleId;
  if (!action || !ruleId) {
    return;
  }

  try {
    if (action === 'delete') {
      event.stopPropagation();
      setStatus('双击 DD 才会删除规则');
      return;
    }

    if (action === 'duplicate') {
      event.stopPropagation();
      currentState = await duplicateRule(ruleId);
      await reload();
      clearStatus();
      return;
    }

    if (action === 'toggle-expand') {
      expandedRuleId = expandedRuleId === ruleId ? null : ruleId;
      if (expandedRuleId) {
        await setSelectedRuleId(ruleId);
      }
      await reload();
      return;
    }

    if (action === 'save') {
      await saveRule(ruleId);
      return;
    }
  } catch (error) {
    if (action === 'save') {
      setFormStatus(ruleId, error.message || '保存失败');
      return;
    }

    setStatus(error.message || '操作失败', true);
  }
});

rulesContainer.addEventListener('dblclick', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return;
  }

  const actionTarget = target.closest('[data-action="delete"]');
  if (!(actionTarget instanceof HTMLElement)) {
    return;
  }

  const ruleId = actionTarget.dataset.ruleId;
  if (!ruleId) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  try {
    await deleteRuleDirectly(ruleId);
  } catch (error) {
    setStatus(error.message || '操作失败', true);
  }
});

rulesContainer.addEventListener('change', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLInputElement)) {
    return;
  }

  const ruleId = target.dataset.ruleId;
  if (!ruleId) {
    return;
  }

  try {
    if (target.dataset.action === 'toggle-enabled') {
      event.stopPropagation();
      await toggleRuleEnabled(ruleId, target.checked);
      return;
    }
  } catch (error) {
    setStatus(error.message || '操作失败', true);
  }
});

addRuleButton.addEventListener('click', async () => {
  try {
    const nextState = await addRule({
      title: '',
      key: '',
      value: '',
      domain: '',
      enabled: false,
    });
    currentState = nextState;
    expandedRuleId = nextState.selectedRuleId;
    render();
    clearStatus();
  } catch (error) {
    setStatus(error.message || '新增失败', true);
  }
});

clearStatus();
reload();
