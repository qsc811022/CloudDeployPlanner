import { comparePlans } from '../core/compare.js';
import { estimateCost, validatePrice } from '../core/pricing.js';
import { deriveUsage } from '../core/usage.js';
import { assertSafeJSON, ENGINE_VERSION, hasKeys, isDate, isDecimal, isId, isNumber, isRecord,
  normalizeRequirements, SCHEMA_VERSION, validateOptions } from '../core/validate.js';

const MAX_BYTES = 5 * 1024 * 1024;
const isInstant = (value) => typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d\d\dZ$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const isText = (value) => typeof value === 'string' && value.length > 0 && value.length <= 2048;
const PERIODS = ['monthly', 'annual', 'one-time'];

export function validateAdjustments(overrides, custom) {
  if (!Array.isArray(overrides) || !Array.isArray(custom) || overrides.length + custom.length > 500) throw new Error('計價項目超過上限或格式錯誤。');
  const ids = new Set();
  for (const item of overrides) {
    if (!hasKeys(item, ['lineId', 'quantity', 'rate', 'previousQuantity', 'previousRate', 'reason', 'changedAt']) ||
        !isId(item.lineId) || ids.has(item.lineId) ||
        !['quantity', 'previousQuantity'].every((key) => item[key] === null || isNumber(item[key])) ||
        !['rate', 'previousRate'].every((key) => item[key] === null || isDecimal(item[key])) || !isText(item.reason) ||
        !isInstant(item.changedAt) || (item.quantity === null && item.rate === null)) throw new Error('手動覆寫無效。');
    ids.add(item.lineId);
  }
  for (const item of custom) {
    if (!hasKeys(item, ['lineId', 'title', 'unit', 'unitQuantity', 'quantity', 'rate', 'period', 'createdAt']) ||
        !isId(item.lineId) || !item.lineId.startsWith('custom-') || ids.has(item.lineId) || !isText(item.title) ||
        !isId(item.unit) || !isNumber(item.unitQuantity, 0.000001) || !(item.quantity === null || isNumber(item.quantity)) ||
        !(item.rate === null || isDecimal(item.rate)) || !PERIODS.includes(item.period) || !isInstant(item.createdAt)) {
      throw new Error('自訂計價項目無效。');
    }
    ids.add(item.lineId);
  }
}

export function costFor(architecture, requirements, catalog, options, overrides = [], custom = []) {
  validateAdjustments(overrides, custom);
  const usage = architecture.mode === 'manual' ? { usageLines: [], flows: [], assumptions: [] } :
    deriveUsage(architecture, requirements, options);
  const customLines = custom.map((item) => ({
    lineId: item.lineId, nodeId: 'custom', title: item.title, unit: item.unit, unitQuantity: item.unitQuantity, quantity: item.quantity,
    period: item.period, providerId: architecture.providerId, regionId: architecture.regionId, serviceId: 'custom',
    skuKey: 'custom-usage', meterId: item.lineId, flowId: null, necessity: 'optional',
  }));
  usage.usageLines.push(...customLines);
  if (usage.usageLines.length > 500) throw new Error('每個方案最多計算 500 個費用項目。');
  usage.overrides = [...overrides, ...custom.filter(({ rate }) => rate !== null).map(({ lineId, rate }) => ({ lineId, rate }))];
  return { usage, cost: estimateCost(architecture, usage, catalog, options) };
}

export function manualArchitecture() {
  return {
    candidateId: 'manual', templateId: 'manual', mode: 'manual', name: '自訂試算', management: 'manual',
    providerId: 'manual', regionId: 'manual', countryCode: null, location: '手動輸入', status: 'pending',
    warnings: ['自訂項目採使用者輸入的計價與用量。'], blockers: [], traces: [], nodes: [], edges: [], availability: 'single-zone',
  };
}

export function snapshotPlan(state, title, now, planId = crypto.randomUUID()) {
  const { architecture, cost, usage } = state.active;
  const skuKeys = new Set(usage.usageLines.map(({ skuKey }) => skuKey));
  return {
    schemaVersion: SCHEMA_VERSION, engineVersion: ENGINE_VERSION,
    catalogVersion: state.pricingCatalog.catalogVersion, mode: state.pricingCatalog.mode, planId,
    title, createdAt: state.createdAt ?? now, updatedAt: now,
    requirements: state.draft, provenance: state.provenance, options: state.options, architecture,
    overrides: state.overrides, custom: state.custom,
    priceSnapshot: state.pricingCatalog.prices.filter(({ skuKey }) => skuKeys.has(skuKey)),
    result: cost,
  };
}

function validateArchitecture(plan) {
  if (!hasKeys(plan, ['candidateId', 'templateId', 'mode', 'name', 'management', 'providerId', 'regionId', 'countryCode',
    'location', 'status', 'warnings', 'blockers', 'traces', 'nodes', 'edges', 'availability']) ||
    !['static', 'vm-single', 'container-managed', 'paas', 'manual'].includes(plan.mode) || plan.templateId !== plan.mode ||
    !['pending', 'blocked'].includes(plan.status) || !['single-zone', 'multi-zone', 'multi-region'].includes(plan.availability) ||
    !['candidateId', 'providerId', 'regionId', 'management'].every((key) => isId(plan[key])) ||
    !['name', 'location'].every((key) => isText(plan[key])) ||
    !(plan.countryCode === null || (typeof plan.countryCode === 'string' && /^[A-Z]{2}$/.test(plan.countryCode))) ||
    !['warnings', 'blockers'].every((key) => Array.isArray(plan[key]) && plan[key].length <= 100 && plan[key].every(isText)) ||
    !Array.isArray(plan.nodes) || plan.nodes.length > 100 || !Array.isArray(plan.edges) || plan.edges.length > 300 ||
    !Array.isArray(plan.traces) || plan.traces.length > 100 ||
    !plan.traces.every((trace) => hasKeys(trace, ['ruleId', 'reason']) && /^R\d{3}$/.test(trace.ruleId) && isText(trace.reason))) {
    throw new Error('方案架構欄位、圖形或狀態無效。');
  }
  const nodes = new Set(['client']);
  let meterCount = 0;
  for (const node of plan.nodes) {
    if (!hasKeys(node, ['nodeId', 'regionId', 'serviceId', 'serviceName', 'skuKey', 'specs', 'reason', 'capabilityId', 'name',
      'description', 'requiredWhen', 'omitWhen', 'dependencies', 'meters', 'alternatives', 'hiddenCosts', 'ruleIds', 'necessity']) ||
        !isId(node.nodeId) || nodes.has(node.nodeId) || node.nodeId !== node.capabilityId || node.regionId !== plan.regionId ||
        !['serviceId', 'skuKey'].every((key) => node[key] === null || isId(node[key])) ||
        !['required', 'optional'].includes(node.necessity) ||
        !['serviceName', 'reason', 'name', 'description', 'requiredWhen', 'omitWhen'].every((key) => isText(node[key])) ||
        !['dependencies', 'alternatives'].every((key) => Array.isArray(node[key]) && node[key].every(isId)) ||
        !Array.isArray(node.hiddenCosts) || !node.hiddenCosts.every(isText) ||
        !Array.isArray(node.ruleIds) || !node.ruleIds.every((id) => /^R\d{3}$/.test(id)) ||
        (node.specs !== null && (!hasKeys(node.specs, ['vcpu', 'ramGiB', 'os', 'arch']) ||
          !['vcpu', 'ramGiB'].every((key) => node.specs[key] === null || isNumber(node.specs[key], 0.01, 1024)) ||
          ![null, 'linux'].includes(node.specs.os) || ![null, 'x86-64'].includes(node.specs.arch))) ||
        !Array.isArray(node.meters) || !node.meters.length ||
        new Set(node.meters.map((meter) => meter?.id)).size !== node.meters.length ||
        !node.meters.every((meter) => hasKeys(meter, ['id', 'name', 'unit', 'unitQuantity', 'period']) &&
          isId(meter.id) && isText(meter.name) && isId(meter.unit) && isNumber(meter.unitQuantity, 0.000001) && PERIODS.includes(meter.period))) {
      throw new Error('方案含無效或重複的架構節點。');
    }
    meterCount += node.meters.length;
    nodes.add(node.nodeId);
  }
  if (meterCount > 500) throw new Error('方案含超過 500 個計價項目。');
  const edges = new Set();
  const outgoing = new Map([...nodes].map((node) => [node, []]));
  for (const edge of plan.edges) {
    if (!hasKeys(edge, ['edgeId', 'from', 'to', 'type']) || !isId(edge.edgeId) || edges.has(edge.edgeId) ||
      !nodes.has(edge.from) || !nodes.has(edge.to) || !['request', 'dependency', 'network', 'management', 'backup'].includes(edge.type)) {
      throw new Error('方案含無效的連線或參照。');
    }
    outgoing.get(edge.from).push(edge.to);
    edges.add(edge.edgeId);
  }
  for (const node of plan.nodes) {
    if (!node.dependencies.every((id) => nodes.has(id) && id !== 'client')) throw new Error('方案的服務相依性缺漏。');
  }
  function assertAcyclic(graph) {
    const visited = new Set();
    const active = new Set();
    function visit(node) {
      if (active.has(node)) throw new Error('方案架構含循環。');
      if (visited.has(node)) return;
      active.add(node);
      graph.get(node).forEach(visit);
      active.delete(node);
      visited.add(node);
    }
    nodes.forEach(visit);
  }
  assertAcyclic(outgoing);
  assertAcyclic(new Map([['client', []], ...plan.nodes.map(({ nodeId, dependencies }) => [nodeId, dependencies])]));
}

export function restorePlan(raw) {
  assertSafeJSON(raw);
  if (raw?.schemaVersion === '1.0') throw new Error('目前沒有可驗證的 v1 存檔契約。請保留原始檔案。');
  if (!hasKeys(raw, ['schemaVersion', 'engineVersion', 'catalogVersion', 'mode', 'planId', 'title', 'createdAt', 'updatedAt',
    'requirements', 'provenance', 'options', 'architecture', 'overrides', 'custom', 'priceSnapshot', 'result']) ||
      raw.schemaVersion !== SCHEMA_VERSION || raw.engineVersion !== ENGINE_VERSION || !isId(raw.catalogVersion) ||
      !['demo', 'manual'].includes(raw.mode) || !isId(raw.planId) || !isText(raw.title) || raw.title.length > 80 ||
      !isInstant(raw.createdAt) || !isInstant(raw.updatedAt) || !isRecord(raw.provenance) ||
      !Array.isArray(raw.priceSnapshot) || raw.priceSnapshot.length > 500 ||
      !(raw.result === null || (isRecord(raw.result) && Array.isArray(raw.result.lineItems) && raw.result.lineItems.length <= 500))) {
    throw new Error('方案檔案或版本無效。');
  }
  validateOptions(raw.options);
  if (Object.entries(raw.provenance).some(([field, source]) =>
    !Object.hasOwn(raw.requirements ?? {}, field) || !['user', 'default', 'derived', 'measured'].includes(source))) {
    throw new Error('需求假設來源無效。');
  }
  const normalized = normalizeRequirements(raw.requirements, undefined, raw.provenance);
  if (!normalized.ok) throw new Error(normalized.errors[0].message);
  validateArchitecture(raw.architecture);
  const priceIds = new Set();
  for (const price of raw.priceSnapshot) {
    validatePrice(price);
    if (!['demo', 'missing'].includes(price.status) || priceIds.has(price.priceId) ||
      price.providerId !== raw.architecture.providerId || price.regionId !== raw.architecture.regionId ||
      !raw.architecture.nodes.some((node) => node.skuKey === price.skuKey && node.serviceId === price.serviceId &&
        node.meters.some((meter) => meter.id === price.meterId && meter.unit === price.unit && meter.period === price.period))) {
      throw new Error('檔案的費率來源、地區、SKU 或 meter 無效。');
    }
    priceIds.add(price.priceId);
  }
  const pricingCatalog = { catalogVersion: raw.catalogVersion, mode: raw.mode, prices: raw.priceSnapshot, allowances: [] };
  const { cost, usage } = costFor(raw.architecture, normalized.requirements, pricingCatalog, raw.options, raw.overrides, raw.custom);
  if (raw.result?.lineItems?.some((item) => ['demo', 'verified'].includes(item?.price?.status) &&
      !priceIds.has(item.price.priceId))) throw new Error('價格快照不完整，無法重算此存檔。');
  const active = { architecture: raw.architecture, cost, usage };
  const comparisons = comparePlans([{ ...active, options: raw.options, workloadKey: JSON.stringify(normalized.requirements) }]);
  return { raw, normalized, pricingCatalog, active, comparisons };
}

export function readPlanJSON(content) {
  if (typeof content !== 'string' || new TextEncoder().encode(content).byteLength > MAX_BYTES) {
    throw new Error('匯入檔案不得超過 5 MiB。');
  }
  const parsed = JSON.parse(content);
  const batch = Array.isArray(parsed) ? parsed : [parsed];
  if (batch.length < 1 || batch.length > 20) throw new Error('每個檔案最多匯入 20 個方案。');
  const plans = batch.map(restorePlan);
  if (new Set(plans.map(({ raw }) => raw.planId)).size !== plans.length) throw new Error('匯入檔案含重複的方案 ID。');
  return plans;
}

export function dateInTaipei() {
  const date = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Taipei', dateStyle: 'short' }).format(new Date());
  if (!isDate(date)) throw new Error('無法讀取本地估價日期。');
  return date;
}
