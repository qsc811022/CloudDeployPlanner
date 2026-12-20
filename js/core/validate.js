export const SCHEMA_VERSION = '2.0';
export const ENGINE_VERSION = '2.0.0';

export const PROJECT_TYPES = {
  static: '靜態網站', cms: '內容管理', commerce: '電商', membership: '會員／預約',
  api: 'API', internal: '企業內部系統', media: '影音／檔案', ai: 'AI／LLM',
};

export const STACKS = {
  'html-js': 'HTML / CSS / JavaScript', spa: 'React / Vue / Angular SPA',
  ssr: 'Next.js / Nuxt SSR', php: 'PHP / WordPress', node: 'Node.js / Express',
  python: 'Python / FastAPI / Django', dotnet: 'ASP.NET Core', java: 'Java / Spring Boot',
  docker: 'Docker', kubernetes: 'Kubernetes', baas: 'JavaScript + BaaS', unknown: '尚未決定',
};

export const FEATURES = {
  serverRuntime: '伺服器端邏輯', auth: '登入與會員', database: '資料庫', uploads: '持久檔案',
  transactions: '交易／金流', email: '寄信', cache: '快取', jobs: '背景任務',
  domain: '自訂網域', realtime: '即時連線', waf: 'WAF',
  monitoring: '額外監控／日誌', audit: '稽核', privateNetwork: '網路隔離',
  backup: '額外備份',
};

export const WORKLOAD = {
  pageviews: { label: '每月瀏覽量', max: 1e12, integer: true },
  pageSizeMB: { label: '平均頁面傳輸（MB）', max: 1e5 },
  apiRequests: { label: '每月 API 請求', max: 1e12, integer: true, nullable: true },
  apiResponseKB: { label: '平均 API 回應（KB）', max: 1e8, nullable: true },
  peakRps: { label: '尖峰請求數（req/s）', max: 1e9, nullable: true },
  avgDurationMs: { label: '平均執行時間（ms）', max: 1e9, nullable: true },
  storageGB: { label: '平均儲存（GB-month）', max: 1e12, nullable: true },
  storageReads: { label: '每月儲存讀取次數', max: 1e12, integer: true, nullable: true },
  storageWrites: { label: '每月儲存寫入次數', max: 1e12, integer: true, nullable: true },
  staticRequestCount: { label: '每月靜態資產請求', max: 1e12, integer: true, nullable: true },
  originTransferGB: { label: '每月原站至入口傳輸（GB）', max: 1e12, nullable: true },
  vmCount: { label: 'VM 數量', max: 100, integer: true, nullable: true },
  vmHours: { label: '每台 VM 運行時數', max: 744, nullable: true },
  diskGiB: { label: '每台 VM 磁碟（GiB）', max: 1e12, nullable: true },
  dbGiB: { label: '資料庫容量（GiB）', max: 1e12, nullable: true },
  dbHours: { label: '資料庫運行時數', max: 744, nullable: true },
  backupGB: { label: '平均備份儲存（GB-month）', max: 1e12, nullable: true },
  loggingGB: { label: '每月日誌擷取（GB）', max: 1e12, nullable: true },
  containerVcpu: { label: '每個容器 vCPU', min: 0.01, max: 128, nullable: true },
  containerRamGiB: { label: '每個容器記憶體（GiB）', min: 0.01, max: 1024, nullable: true },
  containerHours: { label: '容器運行時數（每月）', max: 744, nullable: true },
  rpoHours: { label: 'RPO 目標（小時）', max: 1e6, nullable: true },
  rtoHours: { label: 'RTO 目標（小時）', max: 1e6, nullable: true },
  opsHours: { label: '每月維運時數', max: 1e5, nullable: true },
};

export const PROVIDERS = ['aws', 'gcp', 'azure'];
export const COUNTRIES = { TW: '台灣', JP: '日本', SG: '新加坡', HK: '香港', KR: '韓國', US: '美國' };
export const AVAILABILITY = { 'single-zone': '單一可用區', 'multi-zone': '多可用區', 'multi-region': '多區域' };
export const MANAGEMENT = { any: '兩者皆可', managed: '受管服務優先', 'self-managed': '自管 VM 優先' };

export const isRecord = (value) => value !== null && typeof value === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));
export const isNumber = (value, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
export const isId = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,127}$/.test(value);
export const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
export const isDecimal = (value) => typeof value === 'string' &&
  /^(?:0|[1-9]\d{0,14})(?:\.\d{1,15})?$/.test(value) && isNumber(Number(value));
export const isHttps = (value) => {
  try {
    const url = new URL(value);
    return typeof value === 'string' && url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
};

export function assertSafeJSON(value) {
  const seen = new Set();
  let entries = 0;
  function visit(item, depth) {
    if (++entries > 200_000 || depth > 40) throw new Error('JSON 結構過大或過深。');
    if (typeof item === 'string' && item.length > 2048) throw new Error('JSON 字串超過長度上限。');
    if (typeof item === 'number' && !Number.isFinite(item)) throw new Error('JSON 數字必須有限。');
    if (item === null || ['string', 'number', 'boolean'].includes(typeof item)) return;
    if ((!Array.isArray(item) && !isRecord(item)) || seen.has(item)) throw new Error('JSON 結構無效或含循環。');
    seen.add(item);
    for (const key of Object.keys(item)) {
      if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('JSON 含不允許的欄位。');
      visit(item[key], depth + 1);
    }
    seen.delete(item);
  }
  visit(value, 0);
}

export function hasKeys(value, required, optional = []) {
  return isRecord(value) && required.every((key) => Object.hasOwn(value, key)) &&
    Object.keys(value).every((key) => required.includes(key) || optional.includes(key));
}

function uniqueChoices(value, choices, minimum = 1) {
  return Array.isArray(value) && value.length >= minimum && new Set(value).size === value.length &&
    value.every((entry) => choices.includes(entry));
}

export function newRequirements() {
  return {
    projectType: 'static',
    stack: ['html-js'],
    features: Object.fromEntries(Object.keys(FEATURES).map((key) => [key, false])),
    ...Object.fromEntries(Object.keys(WORKLOAD).map((key) => [key, null])),
    pageviews: 10_000,
    pageSizeMB: 1,
    storageGB: 5,
    apiIncludedInPages: null,
    regionPreference: { countries: ['TW'], hardResidency: false, allowAlternatives: false, sameRegionCopies: true },
    providers: [...PROVIDERS],
    availability: 'single-zone',
    downtimeAllowed: null,
    budget: { amount: null, currency: 'TWD', hardLimit: false, scope: 'monthly-recurring', includeTax: false, includeOps: false },
    management: 'any',
    familiarity: 'beginner',
    databaseEngine: 'postgresql',
    privateDatabase: true,
    purpose: 'personal',
  };
}

export function validateRequirements(input) {
  const errors = [];
  const warnings = [];
  function expect(test, field, message) {
    if (!test) errors.push({ field, message });
  }
  if (!hasKeys(input, Object.keys(newRequirements()))) {
    return { ok: false, errors: [{ field: 'requirements', message: '需求表欄位缺漏或無法識別。' }], warnings };
  }
  expect(Object.hasOwn(PROJECT_TYPES, input.projectType), 'projectType', '請選擇有效的專案用途。');
  expect(uniqueChoices(input.stack, Object.keys(STACKS)) && (!input.stack.includes('unknown') || input.stack.length === 1),
    'stack', '請選擇技術堆疊，或單獨選擇尚未決定。');
  expect(hasKeys(input.features, Object.keys(FEATURES)) &&
    Object.values(input.features).every((value) => [true, false, null].includes(value)), 'features', '功能需求格式無效。');
  for (const [field, { label, min = 0, max, integer, nullable }] of Object.entries(WORKLOAD)) {
    const value = input[field];
    expect((nullable && value === null) || (isNumber(value, min, max) && (!integer || Number.isInteger(value))),
      field, `${label}須為 ${min}–${max} 的${integer ? '整數' : '數字'}。`);
  }
  const region = input.regionPreference;
  expect(hasKeys(region, ['countries', 'hardResidency', 'allowAlternatives', 'sameRegionCopies']) &&
    uniqueChoices(region.countries, Object.keys(COUNTRIES), region.hardResidency ? 1 : 0) &&
    ['hardResidency', 'allowAlternatives', 'sameRegionCopies'].every((field) => typeof region[field] === 'boolean'),
  'regionPreference', '請提供有效的地區及資料駐留條件。');
  expect(uniqueChoices(input.providers, PROVIDERS), 'providers', '至少選擇一家公有雲。');
  expect(Object.hasOwn(AVAILABILITY, input.availability), 'availability', '請選擇可用性需求。');
  for (const field of ['apiIncludedInPages', 'downtimeAllowed', 'privateDatabase']) {
    expect([true, false, null].includes(input[field]), field, '請選擇是、否或未知。');
  }
  const budget = input.budget;
  expect(hasKeys(budget, ['amount', 'currency', 'hardLimit', 'scope', 'includeTax', 'includeOps']) &&
    (isNumber(budget.amount) || (budget.amount === null && !budget.hardLimit)) &&
    ['TWD', 'USD'].includes(budget.currency) && ['monthly-recurring', 'annualized-monthly', 'tco'].includes(budget.scope) &&
    ['hardLimit', 'includeTax', 'includeOps'].every((field) => typeof budget[field] === 'boolean'),
  'budget', '請提供有效的預算範圍及非負金額。硬上限必須填寫金額。');
  expect(Object.hasOwn(MANAGEMENT, input.management), 'management', '管理偏好無效。');
  expect(['beginner', 'intermediate', 'advanced'].includes(input.familiarity), 'familiarity', '技術熟悉度無效。');
  expect(['postgresql', 'mysql', 'sql-server', 'unknown'].includes(input.databaseEngine), 'databaseEngine', '資料庫引擎無效。');
  expect(['personal', 'commercial', 'unknown'].includes(input.purpose), 'purpose', '網站使用情境無效。');
  if (isRecord(input.features)) {
    for (const field of Object.keys(FEATURES)) {
      if (input.features[field] === null) warnings.push({ field: `features.${field}`, message: `${FEATURES[field]}待確認。` });
    }
  }
  return { ok: errors.length === 0, errors, warnings };
}

export function validateOptions(options) {
  if (!hasKeys(options, ['currency', 'fx', 'asOf', 'monthHours', 'taxRate', 'pricingMode', 'freshnessDays', 'freeAllowanceEnabled']) ||
      !['USD', 'TWD'].includes(options.currency) || !isDate(options.asOf) ||
      !isNumber(options.monthHours, 1, 744) || (options.taxRate !== null && !isNumber(options.taxRate, 0, 1)) ||
      options.pricingMode !== 'on-demand' || !Number.isInteger(options.freshnessDays) ||
      !isNumber(options.freshnessDays, 1, 3650) || typeof options.freeAllowanceEnabled !== 'boolean' ||
      !hasKeys(options.fx, ['usdToTwd', 'asOf', 'source']) || !isDecimal(options.fx.usdToTwd) ||
      Number(options.fx.usdToTwd) === 0 || !isDate(options.fx.asOf) || !['demo', 'manual'].includes(options.fx.source)) {
    throw new Error('計價設定無效，請檢查匯率、日期、時數與稅率。');
  }
  return options;
}

export function newOptions(asOf) {
  return {
    currency: 'TWD', fx: { usdToTwd: '32', asOf: '2026-12-20', source: 'demo' },
    asOf, monthHours: 730, taxRate: null, pricingMode: 'on-demand', freshnessDays: 30, freeAllowanceEnabled: false,
  };
}

export function normalizeRequirements(input, defaults = newRequirements(), provenance = {}) {
  const validation = validateRequirements(input);
  if (!validation.ok) return { requirements: null, assumptions: [], ...validation };
  const requirements = structuredClone(input);
  const assumptions = Object.entries(requirements).flatMap(([field, value]) => {
    if (value === null) return [];
    const changed = JSON.stringify(value) !== JSON.stringify(defaults[field]);
    const source = provenance[field] ?? (changed ? 'user' : 'default');
    return [{ field, value, source }];
  });
  return { requirements, assumptions, ...validation };
}
