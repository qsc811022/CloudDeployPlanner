import { FEATURES, hasKeys, isNumber } from './validate.js';

const FIELDS = new Set([
  'projectType', 'availability', 'downtimeAllowed', 'peakRps', 'management', 'purpose',
  ...Object.keys(FEATURES).map((field) => `features.${field}`),
  ...['runtime', 'sql', 'uploads', 'auth', 'transactions', 'kubernetes', 'baas'].map((field) => `derived.${field}`),
]);
const ACTIONS = ['deny', 'require', 'conditional', 'optional', 'excludeDefault'];
const ORDER = new Map(ACTIONS.map((action, index) => [action, index]));

export function validateCondition(condition, depth = 0) {
  if (depth > 12) throw new Error('規則條件過深。');
  for (const operator of ['all', 'any', 'not']) {
    if (hasKeys(condition, [operator])) {
      const children = operator === 'not' ? [condition.not] : condition[operator];
      if (!Array.isArray(children) || !children.length || children.length > 30) throw new Error('規則條件陣列無效。');
      children.forEach((child) => validateCondition(child, depth + 1));
      return;
    }
  }
  if (!hasKeys(condition, ['field', 'op'], ['value']) || !FIELDS.has(condition.field) ||
      !['eq', 'in', 'gt', 'gte', 'lt', 'exists'].includes(condition.op)) throw new Error('規則欄位或運算子不受支援。');
  const primitive = (value) => value === null || ['string', 'boolean'].includes(typeof value) || isNumber(value);
  if (condition.op === 'exists') {
    if (Object.hasOwn(condition, 'value')) throw new Error('exists 規則不能包含比較值。');
  } else if (condition.op === 'in') {
    if (!Array.isArray(condition.value) || !condition.value.length || !condition.value.every(primitive)) {
      throw new Error('in 規則須提供可比較的值。');
    }
  } else if (!(condition.op === 'eq' ? primitive(condition.value) : isNumber(condition.value))) {
    throw new Error('規則的比較值無效。');
  }
}

function matches(condition, input) {
  if (condition.all) return condition.all.every((child) => matches(child, input));
  if (condition.any) return condition.any.some((child) => matches(child, input));
  if (condition.not) return !matches(condition.not, input);
  const value = condition.field.split('.').reduce((current, field) =>
    current != null && Object.hasOwn(current, field) ? current[field] : undefined, input);
  switch (condition.op) {
    case 'eq': return value === condition.value;
    case 'in': return condition.value.includes(value);
    case 'exists': return value != null;
    case 'gt': return isNumber(value) && value > condition.value;
    case 'gte': return isNumber(value) && value >= condition.value;
    case 'lt': return isNumber(value) && value < condition.value;
    default: return false;
  }
}

export function evaluateRules(requirements, rules, template) {
  const effects = new Map(template.coreCapabilities.map((id) => [id, { action: 'require', capabilityId: id, ruleIds: [] }]));
  const traces = [];
  const conflicts = [];
  const seen = new Set();
  for (const rule of [...rules].sort((a, b) => a.priority - b.priority || a.ruleId.localeCompare(b.ruleId, 'en'))) {
    if (!hasKeys(rule, ['ruleId', 'priority', 'when', 'effects', 'reason']) || !/^R\d{3}$/.test(rule.ruleId) ||
        !isNumber(rule.priority) || seen.has(rule.ruleId) || typeof rule.reason !== 'string' ||
        !Array.isArray(rule.effects) || !rule.effects.length ||
        rule.effects.some((effect) => !hasKeys(effect, ['action', 'capabilityId']) || !ACTIONS.includes(effect.action))) {
      throw new Error('規則定義無效或 ID 重複。');
    }
    seen.add(rule.ruleId);
    validateCondition(rule.when);
    if (!matches(rule.when, requirements)) continue;
    traces.push({ ruleId: rule.ruleId, reason: rule.reason });
    for (const effect of rule.effects) {
      const current = effects.get(effect.capabilityId);
      const ruleIds = [...new Set([...(current?.ruleIds ?? []), rule.ruleId])];
      if (current && [current.action, effect.action].includes('deny') && [current.action, effect.action].includes('require')) {
        conflicts.push({ capabilityId: effect.capabilityId, ruleIds });
      }
      const chosen = !current || ORDER.get(effect.action) < ORDER.get(current.action) ? effect : current;
      effects.set(effect.capabilityId, { ...chosen, ruleIds });
    }
  }
  return { effects: [...effects.values()], traces, conflicts };
}

export function resolveDependencies(selected, capabilities) {
  const index = new Map(capabilities.map((item) => [item.capabilityId, item]));
  const visiting = new Set();
  const resolved = new Map();
  const denied = new Set(selected.filter(({ action }) => action === 'deny').map(({ capabilityId }) => capabilityId));
  const conflicts = [];
  function visit(id, ruleIds, necessity, parent) {
    if (visiting.has(id)) throw new Error(`服務相依性存在循環：${id}`);
    if (!index.has(id)) throw new Error(`缺少相依功能定義：${id}`);
    if (denied.has(id)) {
      conflicts.push({ capabilityId: id, ruleIds, parent });
      return;
    }
    const prior = resolved.get(id);
    const merged = [...new Set([...(prior?.ruleIds ?? []), ...ruleIds])];
    if (prior && prior.ruleIds.length === merged.length && (prior.necessity === 'required' || prior.necessity === necessity)) return;
    const capability = index.get(id);
    const node = { ...capability, ruleIds: merged, necessity: prior?.necessity === 'required' ? 'required' : necessity };
    resolved.set(id, node);
    visiting.add(id);
    for (const dependency of capability.dependencies) visit(dependency, merged, node.necessity, id);
    visiting.delete(id);
  }
  for (const { action, capabilityId, ruleIds } of selected) {
    if (action !== 'deny' && action !== 'excludeDefault') visit(capabilityId, ruleIds, action === 'optional' ? 'optional' : 'required', null);
  }
  return { nodes: [...resolved.values()], conflicts };
}
