import { ENGINE_VERSION, SCHEMA_VERSION, hasKeys, isDate, isDecimal, isHttps, isId, isNumber, validateOptions } from './validate.js';
import { calculateTierCharge, validateTiers } from './tiers.js';

const PERIODS = ['monthly', 'annual', 'one-time'];
const SCOPES = ['resource', 'account', 'region', 'service'];
const STATUSES = ['verified', 'user', 'demo', 'missing'];
const MILLISECONDS_PER_DAY = 86_400_000;

export function validatePrice(price) {
  const required = [
    'schemaVersion', 'priceId', 'providerId', 'serviceId', 'skuKey', 'providerSkuId', 'meterId', 'regionId',
    'currency', 'unit', 'unitQuantity', 'purchaseModel', 'period', 'rateModel', 'rate', 'tiers',
    'aggregationKey', 'aggregationScope', 'fixedFee', 'minimumFee', 'allowanceIds',
    'effectiveFrom', 'effectiveTo', 'verifiedAt', 'source', 'status', 'taxable',
  ];
  if (!hasKeys(price, required, ['bundle', 'quantum']) || price.schemaVersion !== SCHEMA_VERSION ||
      !['priceId', 'providerId', 'serviceId', 'skuKey', 'meterId', 'regionId', 'unit', 'aggregationKey'].every((key) => isId(price[key])) ||
      typeof price.providerSkuId !== 'string' || !price.providerSkuId.trim() ||
      !/^[A-Z]{3}$/.test(price.currency) || !isNumber(price.unitQuantity, 0.000001) ||
      price.purchaseModel !== 'on-demand' || !PERIODS.includes(price.period) || !SCOPES.includes(price.aggregationScope) ||
      !STATUSES.includes(price.status) || ![null, true, false].includes(price.taxable) ||
      !Array.isArray(price.tiers) || !Array.isArray(price.allowanceIds) || !price.allowanceIds.every(isId) ||
      new Set(price.allowanceIds).size !== price.allowanceIds.length ||
      !['effectiveFrom', 'effectiveTo', 'verifiedAt'].every((key) => price[key] === null || isDate(price[key])) ||
      (price.effectiveFrom && price.effectiveTo && price.effectiveTo <= price.effectiveFrom)) {
    throw new Error('價格欄位、日期、計價範圍或單位無效。');
  }
  if (!hasKeys(price.source, ['kind', 'url', 'rawSku', 'retrievedAt', 'notes'], ['billingTerms']) ||
      !['official', 'demo', 'manual', 'missing'].includes(price.source.kind) ||
      (price.source.url !== null && !isHttps(price.source.url)) ||
      (price.source.rawSku !== null && typeof price.source.rawSku !== 'string') ||
      (price.source.retrievedAt !== null && !isDate(price.source.retrievedAt)) ||
      typeof price.source.notes !== 'string') throw new Error('價格來源無效。');
  if (price.status === 'verified' && (price.source.kind !== 'official' || !price.source.url ||
      !price.source.rawSku?.trim() || !price.source.retrievedAt || !price.verifiedAt || !price.effectiveFrom ||
      typeof price.source.billingTerms !== 'string' || !price.source.billingTerms.trim() || price.rateModel === 'unsupported')) {
    throw new Error('已驗證價格缺少官方來源、日期或計價條件。');
  }
  if ((price.status === 'demo' && price.source.kind !== 'demo') ||
      (price.status === 'user' && price.source.kind !== 'manual') ||
      (price.status === 'missing' && (price.rate !== null || price.tiers.length || price.fixedFee || price.minimumFee || price.bundle))) {
    throw new Error('價格狀態和費率來源不一致。');
  }
  if (!['linear', 'graduated', 'volume', 'bundle', 'fixed', 'unsupported'].includes(price.rateModel)) throw new Error('費率模型無效。');
  if (price.status === 'missing') return price;

  const tiered = ['graduated', 'volume'].includes(price.rateModel);
  if (tiered) validateTiers(price.tiers);
  if ((!tiered && price.tiers.length) || (price.rateModel === 'linear' ? !isDecimal(price.rate) : price.rate !== null)) {
    throw new Error('基礎費率與費率模型不一致。');
  }
  for (const fee of [price.fixedFee, price.minimumFee]) {
    if (fee !== null && (!hasKeys(fee, ['amount', 'basis', 'period', 'appliesTo']) || !isDecimal(fee.amount) ||
        ![price.aggregationScope, 'meter'].includes(fee.basis) || fee.period !== price.period ||
        !['usage', 'total'].includes(fee.appliesTo))) throw new Error('固定或最低費用的期間、範圍或金額無效。');
  }
  if (price.rateModel === 'fixed' && !price.fixedFee) throw new Error('固定費用模式缺少費率。');
  if (price.rateModel === 'bundle') {
    if (!hasKeys(price.bundle, ['baseFee', 'includedQuantity', 'overageTiers']) ||
        !isDecimal(price.bundle.baseFee) || !isNumber(price.bundle.includedQuantity)) throw new Error('套餐價格無效。');
    validateTiers(price.bundle.overageTiers);
  } else if (price.bundle != null) {
    throw new Error('套餐僅適用於套餐費率。');
  }
  if (price.quantum != null && (!hasKeys(price.quantum, ['unit', 'increment', 'minDuration', 'aggregation']) ||
      price.quantum.unit !== price.unit || !isNumber(price.quantum.increment, 0.000001) ||
      !isNumber(price.quantum.minDuration) || !['period', 'perResource', 'perInvocation'].includes(price.quantum.aggregation))) {
    throw new Error('計費時間取整規則無效。');
  }
  return price;
}

export function chargeRate(quantity, price) {
  if (!isNumber(quantity)) throw new Error('用量必須為非負有限數字。');
  const { rateModel, rate, unitQuantity, tiers, bundle, fixedFee, minimumFee } = price;
  let usage = 0;
  let breakdown = [];
  let fixed = Number(fixedFee?.amount ?? 0);
  switch (rateModel) {
    case 'linear':
      usage = quantity / unitQuantity * Number(rate);
      break;
    case 'graduated':
    case 'volume':
      ({ amount: usage, breakdown } = calculateTierCharge(quantity, tiers, rateModel));
      break;
    case 'bundle':
      fixed += Number(bundle.baseFee);
      ({ amount: usage, breakdown } = calculateTierCharge(Math.max(0, quantity - bundle.includedQuantity), bundle.overageTiers, 'graduated'));
      break;
    case 'fixed':
      break;
    default:
      throw new Error('尚未支援此計價模式。');
  }
  const minimum = Number(minimumFee?.amount ?? 0);
  const amount = minimumFee?.appliesTo === 'total' ? Math.max(minimum, fixed + usage) : fixed + Math.max(minimum, usage);
  return { amount, breakdown };
}

function priceIssue(price, line, options) {
  if (!price || price.status === 'missing') return '缺少對應費率';
  if (price.unit !== line.unit) return '用量與價格單位不符';
  if (price.period !== line.period) return '用量與價格週期不符';
  if (price.providerId !== line.providerId || price.regionId !== line.regionId ||
      price.skuKey !== line.skuKey || price.meterId !== line.meterId) return '供應商、地區或 SKU 不符';
  if (price.currency !== 'USD') return '缺少原幣別對 USD 的有效換算';
  if (price.purchaseModel !== options.pricingMode || price.rateModel === 'unsupported') return '不支援此計價模式';
  if ((price.effectiveFrom && options.asOf < price.effectiveFrom) || (price.effectiveTo && options.asOf >= price.effectiveTo)) {
    return '費率尚未生效或已到期';
  }
  if (line.quantity === null && price.rateModel !== 'fixed') return '用量待確認';
  if (price.quantum && price.quantum.aggregation !== 'period') return '缺少逐資源或執行時間分布';
  return null;
}

function manualPrice(line, rate, options) {
  return {
    schemaVersion: SCHEMA_VERSION, priceId: `user-${line.lineId}`, providerId: line.providerId, serviceId: line.serviceId,
    skuKey: line.skuKey, providerSkuId: line.skuKey, meterId: line.meterId, regionId: line.regionId,
    currency: 'USD', unit: line.unit, unitQuantity: line.unitQuantity, purchaseModel: 'on-demand',
    period: line.period, rateModel: 'linear', rate, tiers: [], aggregationKey: line.lineId, aggregationScope: 'resource',
    fixedFee: null, minimumFee: null, allowanceIds: [], effectiveFrom: null, effectiveTo: null, verifiedAt: null,
    source: { kind: 'manual', url: null, rawSku: null, retrievedAt: options.asOf, notes: '使用者輸入 USD 線性費率' },
    status: 'user', taxable: null,
  };
}

function getAllowance(price, total, allowances, options) {
  let included = 0;
  for (const id of price.allowanceIds) {
    const allowance = allowances.find((entry) => entry.allowanceId === id);
    if (!allowance || allowance.aggregationKey !== price.aggregationKey || allowance.aggregationScope !== price.aggregationScope ||
        allowance.unit !== price.unit || allowance.regionId !== price.regionId ||
        !['bill', 'block', 'throttle'].includes(allowance.overage) || !isNumber(allowance.includedQuantity)) continue;
    if (!isDate(allowance.effectiveFrom) || options.asOf < allowance.effectiveFrom ||
        (allowance.effectiveTo !== null && (!isDate(allowance.effectiveTo) || options.asOf >= allowance.effectiveTo))) continue;
    if (allowance.overage === 'block' && total > allowance.includedQuantity) {
      return { included: 0, blocked: true, reason: '超過方案的硬性用量限制' };
    }
    if (options.freeAllowanceEnabled && allowance.eligibility === 'confirmed' &&
        isNumber(allowance.otherUsage) && (allowance.overage === 'bill' || total <= allowance.includedQuantity)) {
      included = Math.max(included, Math.max(0, allowance.includedQuantity - allowance.otherUsage));
    }
  }
  return { included, blocked: false, reason: null };
}

function calculateGroup(group, allowances, options) {
  const { price, lines } = group;
  const quantityKnown = lines.every(({ quantity }) => quantity !== null);
  const quantity = quantityKnown ? lines.reduce((sum, line) => sum + line.quantity, 0) : null;
  const allowance = quantityKnown ? getAllowance(price, quantity, allowances, options) : { included: 0, blocked: false };
  const rounded = price.quantum && quantity > 0
    ? Math.ceil(Math.max(quantity, price.quantum.minDuration) / price.quantum.increment) * price.quantum.increment
    : quantity ?? 0;
  const billableUsage = Math.max(0, rounded - allowance.included);
  let charge = null;
  let missingReason = allowance.reason ?? null;
  if (!allowance.blocked) {
    try {
      charge = chargeRate(billableUsage, price);
      if (!Number.isFinite(charge.amount)) throw new Error('費用超過可計算範圍。');
    } catch (error) {
      charge = null;
      missingReason = error.message;
    }
  }
  const stale = price.verifiedAt !== null && Date.parse(options.asOf) - Date.parse(price.verifiedAt) >
    options.freshnessDays * MILLISECONDS_PER_DAY;
  return {
    ...lines[0], lineIds: lines.map(({ lineId }) => lineId), nodeIds: lines.map(({ nodeId }) => nodeId),
    necessity: lines.some(({ necessity }) => necessity === 'required') ? 'required' : 'optional',
    requiredMeterCount: lines.filter(({ necessity }) => necessity === 'required').length,
    title: lines[0].title, quantity, billableUsage: charge && quantity !== null ? billableUsage : null,
    includedQuantity: allowance.included, amountUSD: charge?.amount ?? null, breakdown: charge?.breakdown ?? [],
    unitQuantity: price.unitQuantity, price, status: charge ? price.status : 'missing', stale, blocked: allowance.blocked, missingReason,
    modified: lines.some(({ modified }) => modified),
  };
}

export function estimateCost(plan, usage, catalog, options) {
  validateOptions(options);
  const supplied = catalog.prices ?? [];
  const overrides = new Map((usage.overrides ?? []).map((override) => [override.lineId, override]));
  const groups = new Map();
  const flows = new Set();
  const lineIds = new Set();
  const lineItems = [];
  const effective = (price) => (!price.effectiveFrom || options.asOf >= price.effectiveFrom) &&
    (!price.effectiveTo || options.asOf < price.effectiveTo);
  for (const raw of usage.usageLines) {
    if (lineIds.has(raw.lineId)) throw new Error('計價項目 ID 重複。');
    lineIds.add(raw.lineId);
    if (raw.flowId != null) {
      const flowKey = JSON.stringify([raw.providerId, raw.regionId, raw.meterId, raw.flowId]);
      if (flows.has(flowKey)) throw new Error('同一資料流與 meter 重複計價。');
      flows.add(flowKey);
    }
    const override = overrides.get(raw.lineId);
    const line = { ...raw, quantity: override?.quantity ?? raw.quantity, modified: Boolean(override) };
    if (!PERIODS.includes(line.period) || !['required', 'optional', 'inapplicable'].includes(line.necessity) ||
        (line.quantity !== null && !isNumber(line.quantity))) throw new Error('計價項目週期、必要性或用量無效。');
    if (line.necessity === 'inapplicable') {
      lineItems.push({ ...line, price: null, status: 'inapplicable', amountUSD: null, missingReason: null });
      continue;
    }
    const matching = supplied.filter((price) => price.providerId === line.providerId && price.regionId === line.regionId &&
      price.skuKey === line.skuKey && price.meterId === line.meterId && price.period === line.period);
    const active = matching.filter(effective);
    if (active.length > 1) throw new Error('同一 SKU 與 meter 存在重疊費率。');
    const price = override?.rate != null ? manualPrice(line, override.rate, options) : (active[0] ?? matching[0] ?? null);
    if (price) validatePrice(price);
    const issue = priceIssue(price, line, options);
    if (issue) {
      lineItems.push({ ...line, price, status: 'missing', amountUSD: null, billableUsage: null, missingReason: issue,
        requiredMeterCount: line.necessity === 'required' ? 1 : 0 });
      continue;
    }
    const key = JSON.stringify([price.providerId, price.regionId, price.period, price.currency, price.aggregationKey,
      price.aggregationScope === 'resource' ? line.lineId : price.aggregationScope]);
    const group = groups.get(key);
    if (group && group.price.priceId !== price.priceId) throw new Error('計價範圍內含不同費率規則。');
    if (group) group.lines.push(line);
    else groups.set(key, { price, lines: [line] });
  }

  lineItems.push(...[...groups.values()].map((group) => calculateGroup(group, catalog.allowances ?? [], options)));
  lineItems.sort((a, b) => a.lineId.localeCompare(b.lineId, 'en'));
  const eligible = lineItems.filter(({ status }) => status !== 'inapplicable');
  const missing = eligible.filter(({ amountUSD }) => amountUSD === null);
  const known = eligible.filter(({ amountUSD }) => amountUSD !== null);
  const subtotal = (period) => known.filter((item) => item.period === period).reduce((sum, item) => sum + item.amountUSD, 0);
  const complete = (...periods) => !missing.some(({ period }) => periods.includes(period));
  const recurring = subtotal('monthly');
  const annual = subtotal('annual');
  const oneTime = subtotal('one-time');
  const totalMonthlyUSD = complete('monthly') ? recurring : null;
  const averageMonthlyUSD = complete('monthly', 'annual') ? recurring + annual / 12 : null;
  const totalYear1USD = complete(...PERIODS) ? recurring * 12 + annual + oneTime : null;
  const taxComplete = options.taxRate !== null && known.every(({ price }) => price.taxable !== null);
  const taxedMonthlyUSD = complete('monthly') && taxComplete
    ? recurring + known.filter(({ period, price }) => period === 'monthly' && price.taxable)
      .reduce((sum, { amountUSD }) => sum + amountUSD * options.taxRate, 0)
    : null;
  const demo = catalog.mode === 'demo' || known.some(({ status }) => status === 'demo');
  const manual = known.some(({ status, modified }) => status === 'user' || modified);
  const stale = known.some((item) => item.stale);
  const blocked = eligible.some((item) => item.blocked);
  const trust = demo ? 'demo' : manual ? 'user' : stale ? 'stale' : 'verified';
  const requiredCount = eligible.reduce((sum, item) => sum + item.requiredMeterCount, 0);
  const verifiedRequiredCount = known.filter((item) => item.status === 'verified' && !item.stale && !item.modified)
    .reduce((sum, item) => sum + item.requiredMeterCount, 0);
  return {
    engineVersion: ENGINE_VERSION, priceCatalogVersion: catalog.catalogVersion, asOf: options.asOf, fx: options.fx,
    pricingMode: options.pricingMode, assumptions: usage.assumptions ?? [], usageLedger: usage.flows ?? [],
    architectureStatus: blocked ? 'blocked' : (plan.status ?? 'pending'),
    lineItems, knownRecurringSubtotal: recurring, knownAnnualSubtotal: annual, knownOneTimeSubtotal: oneTime,
    requiredMissingCount: missing.reduce((sum, item) => sum + item.requiredMeterCount, 0),
    optionalMissingCount: missing.reduce((sum, item) => sum + (item.lineIds?.length ?? 1) - item.requiredMeterCount, 0),
    totalMonthlyUSD, averageMonthlyUSD, totalYear1USD, taxedMonthlyUSD,
    totalTWD: totalMonthlyUSD === null ? null : totalMonthlyUSD * Number(options.fx.usdToTwd),
    trust, demo, manual, stale, costStatus: blocked ? 'blocked' : missing.length ? 'partial' : 'complete',
    exclusions: eligible.filter(({ missingReason }) => missingReason).map(({ lineId, missingReason }) => ({ lineId, missingReason })),
    coverage: requiredCount ? verifiedRequiredCount / requiredCount : null,
  };
}
