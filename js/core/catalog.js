import { assertSafeJSON, hasKeys, isDate, isHttps, isId, isNumber, newRequirements, SCHEMA_VERSION, ENGINE_VERSION, validateRequirements } from './validate.js';
import { validatePrice } from './pricing.js';
import { evaluateRules, resolveDependencies } from './rules.js';

const BASE_FILES = ['providers', 'regions', 'capabilities', 'services', 'templates', 'rules', 'presets'];
const hex = (buffer) => [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('');

function uniqueRecords(records, identity, check) {
  if (!Array.isArray(records) || !records.length) throw new Error('資料表必須包含項目。');
  const keys = new Set();
  for (const record of records) {
    if (!check(record)) throw new Error('資料表的項目欄位不合法。');
    const key = identity(record);
    if (keys.has(key)) throw new Error(`資料 ID 重複：${key}`);
    keys.add(key);
  }
  return keys;
}

export function validateManifest(manifest) {
  assertSafeJSON(manifest);
  if (!hasKeys(manifest, ['schemaVersion', 'catalogVersion', 'engineCompatibility', 'publishedAt', 'mode', 'files', 'coverageByRegion', 'lastAttempt']) ||
      manifest.schemaVersion !== SCHEMA_VERSION || manifest.engineCompatibility !== ENGINE_VERSION ||
      !isId(manifest.catalogVersion) || !isDate(manifest.publishedAt) || manifest.mode !== 'demo' ||
      !Array.isArray(manifest.coverageByRegion) || manifest.lastAttempt !== null) throw new Error('資料目錄版本或格式不相容。');
  const names = uniqueRecords(manifest.files, (file) => file.path, (file) => {
    if (!file || !/^[a-f0-9]{64}$/.test(file.sha256)) return false;
    if (file.kind === 'base') return hasKeys(file, ['path', 'sha256', 'kind']) && BASE_FILES.some((name) => file.path === `${name}.json`);
    return hasKeys(file, ['path', 'sha256', 'kind', 'providerId', 'regionId']) && file.kind === 'prices' &&
      isId(file.providerId) && isId(file.regionId) && file.path === `prices/${file.providerId}-${file.regionId}.json`;
  });
  if (!BASE_FILES.every((name) => names.has(`${name}.json`))) throw new Error('資料目錄缺少必要目錄檔。');
  return manifest;
}

function verifyVersion(document, manifest) {
  assertSafeJSON(document);
  if (document?.schemaVersion !== SCHEMA_VERSION || document.catalogVersion !== manifest.catalogVersion) {
    throw new Error('資料檔版本不符，請重新載入。');
  }
}

export function applyPreset(preset) {
  const base = newRequirements();
  return { ...base, ...preset.defaults, features: { ...base.features, ...preset.defaults.features } };
}

export function validateCatalog(catalog) {
  const providers = uniqueRecords(catalog.providers, (item) => item.providerId, (item) =>
    hasKeys(item, ['providerId', 'name', 'homepage', 'docsUrl', 'pricingUrl', 'termsUrl', 'type', 'verification']) &&
    isId(item.providerId) && typeof item.name === 'string' && ['public-cloud', 'educational-alternative'].includes(item.type) &&
    ['homepage', 'docsUrl', 'pricingUrl', 'termsUrl'].every((key) => isHttps(item[key])) && item.verification === 'reference-only');
  uniqueRecords(catalog.regions, (item) => `${item.providerId}/${item.regionId}`, (item) =>
    hasKeys(item, ['providerId', 'regionId', 'countryCode', 'location', 'availabilityStatus', 'zoneCount', 'source', 'verifiedAt']) &&
    providers.has(item.providerId) && isId(item.regionId) && /^[A-Z]{2}$/.test(item.countryCode) && typeof item.location === 'string' &&
    ['unknown', 'restricted'].includes(item.availabilityStatus) && item.zoneCount === null && item.verifiedAt === null && isHttps(item.source));
  const caps = uniqueRecords(catalog.capabilities, (item) => item.capabilityId, (item) =>
    hasKeys(item, ['capabilityId', 'name', 'description', 'requiredWhen', 'omitWhen', 'dependencies', 'meters', 'alternatives', 'hiddenCosts']) &&
    isId(item.capabilityId) && ['name', 'description', 'requiredWhen', 'omitWhen'].every((key) => typeof item[key] === 'string') &&
    ['dependencies', 'alternatives'].every((key) => Array.isArray(item[key]) && item[key].every(isId)) &&
    Array.isArray(item.hiddenCosts) && item.hiddenCosts.every((cost) => typeof cost === 'string') &&
    uniqueRecords(item.meters, (meter) => meter.id, (meter) => hasKeys(meter, ['id', 'name', 'unit', 'unitQuantity', 'period']) &&
      isId(meter.id) && isId(meter.unit) && typeof meter.name === 'string' && isNumber(meter.unitQuantity, 0.000001) &&
      ['monthly', 'annual', 'one-time'].includes(meter.period)));
  resolveDependencies(catalog.capabilities.map(({ capabilityId }) => ({ capabilityId, action: 'require', ruleIds: [] })), catalog.capabilities);
  if (catalog.capabilities.some(({ alternatives }) => alternatives.some((id) => !caps.has(id)))) throw new Error('替代服務參照不存在。');
  uniqueRecords(catalog.services, (item) => item.serviceId, (item) =>
    hasKeys(item, ['serviceId', 'providerId', 'capabilityId', 'name', 'docsUrl', 'pricingUrl', 'verifiedAt', 'lifecycle']) &&
    isId(item.serviceId) && providers.has(item.providerId) && caps.has(item.capabilityId) && typeof item.name === 'string' &&
    isHttps(item.docsUrl) && isHttps(item.pricingUrl) && item.verifiedAt === null && item.lifecycle === 'unknown');
  uniqueRecords(catalog.templates, (item) => item.templateId, (item) =>
    hasKeys(item, ['templateId', 'name', 'management', 'coreCapabilities']) &&
    isId(item.templateId) && typeof item.name === 'string' && ['managed', 'self-managed'].includes(item.management) &&
    Array.isArray(item.coreCapabilities) && item.coreCapabilities.length > 0 && item.coreCapabilities.every((id) => caps.has(id)));
  evaluateRules(newRequirements(), catalog.rules, { coreCapabilities: [] });
  if (catalog.rules.some(({ effects }) => effects.some(({ capabilityId }) => !caps.has(capabilityId)))) throw new Error('規則引用未定義的功能。');
  uniqueRecords(catalog.presets, (item) => item.presetId, (item) =>
    hasKeys(item, ['presetId', 'name', 'category', 'description', 'defaults']) && isId(item.presetId) &&
    ['name', 'category', 'description'].every((key) => typeof item[key] === 'string') &&
    item.defaults != null && typeof item.defaults === 'object' && !Array.isArray(item.defaults) &&
    validateRequirements(applyPreset(item)).ok);
  return catalog;
}

export function validatePriceSlice(slice, catalog, providerId, regionId) {
  verifyVersion(slice, catalog);
  if (!hasKeys(slice, ['schemaVersion', 'catalogVersion', 'providerId', 'regionId', 'skus', 'prices', 'allowances']) ||
      slice.providerId !== providerId || slice.regionId !== regionId || !catalog.regions.some((region) =>
        region.providerId === providerId && region.regionId === regionId) ||
      !Array.isArray(slice.allowances) || slice.allowances.length !== 0) throw new Error('區域價目表格式不符。');
  const services = new Map(catalog.services.map((item) => [item.serviceId, item]));
  const capabilities = new Map(catalog.capabilities.map((item) => [item.capabilityId, item]));
  uniqueRecords(slice.skus, (item) => item.skuKey, (item) =>
    hasKeys(item, ['skuKey', 'providerId', 'regionId', 'serviceId', 'capabilityId', 'providerSkuId', 'purchaseModel', 'availability', 'specs', 'meterIds']) &&
    isId(item.skuKey) && item.providerId === providerId && item.regionId === regionId &&
    services.get(item.serviceId)?.providerId === providerId && services.get(item.serviceId)?.capabilityId === item.capabilityId &&
    typeof item.providerSkuId === 'string' && item.providerSkuId.length > 0 && item.purchaseModel === 'on-demand' &&
    item.availability === 'unknown' && hasKeys(item.specs, ['vcpu', 'ramGiB', 'os', 'arch']) &&
    ['vcpu', 'ramGiB'].every((key) => item.specs[key] === null || isNumber(item.specs[key], 0.01, 1024)) &&
    [null, 'linux'].includes(item.specs.os) && [null, 'x86-64'].includes(item.specs.arch) &&
    Array.isArray(item.meterIds) && item.meterIds.every((meterId) =>
      capabilities.get(item.capabilityId)?.meters.some((meter) => meter.id === meterId)));
  const skus = new Map(slice.skus.map((item) => [item.skuKey, item]));
  uniqueRecords(slice.prices, (item) => item.priceId, (item) => {
    const price = validatePrice(item);
    const sku = skus.get(price.skuKey);
    const meter = capabilities.get(sku?.capabilityId)?.meters.find(({ id }) => id === price.meterId);
    return price.providerId === providerId && price.regionId === regionId && price.serviceId === sku?.serviceId &&
      price.providerSkuId === sku?.providerSkuId && sku.meterIds.includes(price.meterId) && meter?.unit === price.unit &&
      meter.period === price.period && meter.unitQuantity === price.unitQuantity && ['demo', 'missing'].includes(price.status);
  });
  const previous = new Map();
  for (const price of [...slice.prices].sort((a, b) => (a.effectiveFrom ?? '').localeCompare(b.effectiveFrom ?? '', 'en'))) {
    const key = [price.skuKey, price.meterId, price.purchaseModel, price.currency, price.period].join('/');
    const prior = previous.get(key);
    if (prior && (!prior.effectiveTo || !price.effectiveFrom || price.effectiveFrom < prior.effectiveTo)) {
      throw new Error('價目表存在重疊生效期間。');
    }
    previous.set(key, price);
  }
  return slice;
}

async function fetchJSON(url, signal, checksum) {
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, { once: true });
  const timeout = setTimeout(() => controller.abort(new Error('資料目錄請求逾時。')), 8000);
  try {
    const response = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
    if (!response.ok) throw new Error(`資料載入失敗（HTTP ${response.status}）。`);
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength > 5 * 1024 * 1024) throw new Error('單一資料檔超過 5 MiB。');
    if (checksum && (!globalThis.crypto?.subtle || hex(await crypto.subtle.digest('SHA-256', bytes)) !== checksum)) {
      throw new Error('資料校驗失敗，請在 HTTPS 或 localhost 重新載入。');
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export async function loadCatalog(manifestURL, { signal } = {}) {
  const root = new URL(manifestURL);
  const manifest = validateManifest(await fetchJSON(root, signal));
  const tables = await Promise.all(manifest.files.filter(({ kind }) => kind === 'base').map(async (file) => {
    const document = await fetchJSON(new URL(file.path, root), signal, file.sha256);
    verifyVersion(document, manifest);
    if (!hasKeys(document, ['schemaVersion', 'catalogVersion', 'items'])) throw new Error('資料表的根物件欄位無效。');
    return [file.path.slice(0, -5), document.items];
  }));
  return validateCatalog({ ...manifest, ...Object.fromEntries(tables), manifestURL: root.href, skus: [], prices: [], allowances: [] });
}

export async function loadPricing(catalog, queries, { signal } = {}) {
  const matching = catalog.files.filter((file) => file.kind === 'prices' &&
    queries.some(({ providerId, regionId }) => file.providerId === providerId && file.regionId === regionId));
  const slices = await Promise.all(matching.map(async (file) => validatePriceSlice(
    await fetchJSON(new URL(file.path, catalog.manifestURL), signal, file.sha256), catalog, file.providerId, file.regionId)));
  return { ...catalog, skus: slices.flatMap(({ skus }) => skus), prices: slices.flatMap(({ prices }) => prices),
    allowances: slices.flatMap(({ allowances }) => allowances) };
}

export function lookupSku(query, catalog) {
  const matches = catalog.skus.filter((sku) => sku.providerId === query.providerId && sku.regionId === query.regionId &&
    (query.capabilityId === undefined || sku.capabilityId === query.capabilityId) &&
    (query.skuKey === undefined || sku.skuKey === query.skuKey) && sku.purchaseModel === 'on-demand');
  return { matches, status: matches.length ? 'pending' : 'missing' };
}
