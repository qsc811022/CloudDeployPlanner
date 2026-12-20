import { lookupSku } from './catalog.js';
import { evaluateRules, resolveDependencies } from './rules.js';
import { validateRequirements } from './validate.js';

const RUNTIME_STACKS = ['ssr', 'php', 'node', 'python', 'dotnet', 'java', 'docker', 'kubernetes'];
const DYNAMIC_TYPES = ['cms', 'commerce', 'membership', 'api', 'internal', 'ai'];
const DYNAMIC_FEATURES = ['serverRuntime', 'auth', 'database', 'uploads', 'transactions', 'email', 'jobs', 'realtime', 'cache', 'audit', 'privateNetwork'];
const FIRST = ['static-host', 'virtual-machine', 'managed-container', 'paas'];
const ASYNC = ['backup', 'monitoring', 'audit', 'worker'];

export function selectRegions(requirements, catalog) {
  const { countries, hardResidency, allowAlternatives } = requirements.regionPreference;
  return requirements.providers.flatMap((providerId) => {
    const regions = catalog.regions.filter((region) => region.providerId === providerId);
    const regular = regions.filter(({ availabilityStatus }) => availabilityStatus !== 'restricted');
    const chosen = countries.length
      ? countries.map((country) => regular.find(({ countryCode }) => countryCode === country)).find(Boolean)
      : regular.find(({ countryCode }) => countryCode === 'TW') ?? regular[0];
    const alternative = !hardResidency && allowAlternatives ? (regular.find(({ countryCode }) => countryCode === 'JP') ?? regular[0]) : null;
    return [{ providerId, region: chosen ?? alternative ?? null, alternative: !chosen && Boolean(alternative) }];
  });
}

function derivedRequirements(requirements) {
  const r = requirements;
  const hasStack = (...choices) => r.stack.some((stack) => choices.includes(stack));
  return {
    ...r,
    derived: {
      runtime: hasStack(...RUNTIME_STACKS) || DYNAMIC_TYPES.includes(r.projectType) ||
        DYNAMIC_FEATURES.some((feature) => r.features[feature] === true) || r.apiRequests > 0,
      uploads: r.features.uploads === true || r.projectType === 'cms',
      auth: r.features.auth === true || r.projectType === 'membership',
      transactions: r.features.transactions === true || r.projectType === 'commerce',
      sql: r.features.database === true || r.features.auth === true || r.features.transactions === true ||
        ['cms', 'commerce', 'membership'].includes(r.projectType),
      kubernetes: hasStack('kubernetes'),
      baas: hasStack('baas'),
    },
  };
}

function pickTemplates(r, catalog) {
  const runtimeModes = r.stack.includes('docker') ? ['container-managed', 'vm-single'] :
    r.stack.includes('php') ? ['vm-single'] :
    ['container-managed', 'paas', 'vm-single'];
  let modes = r.derived.runtime ? runtimeModes : ['static'];
  if (r.derived.runtime && r.management !== 'any') {
    const preferred = modes.filter((id) => catalog.templates.find((template) => template.templateId === id)?.management === r.management);
    modes = [...preferred, ...modes.filter((id) => !preferred.includes(id))];
  }
  return modes.map((id) => catalog.templates.find(({ templateId }) => templateId === id)).filter(Boolean);
}

function architectureGraph(nodes, mode) {
  const root = nodes.find(({ capabilityId }) => FIRST.includes(capabilityId));
  const tls = nodes.find(({ capabilityId }) => capabilityId === 'tls');
  const ingress = nodes.find(({ capabilityId }) => capabilityId === 'ingress');
  const edges = [];
  function connect(from, to, type) {
    if (!from || !to || from === to || edges.some((edge) => edge.from === from && edge.to === to)) return;
    edges.push({ edgeId: `e-${from}-${to}`, from, to, type });
  }
  const primary = ['client', tls?.nodeId, ingress?.nodeId, root?.nodeId].filter(Boolean);
  for (let index = 1; index < primary.length; index += 1) connect(primary[index - 1], primary[index], 'request');
  for (const node of nodes) {
    if (primary.includes(node.nodeId)) continue;
    if (node.capabilityId === 'backup') {
      for (const source of nodes.filter(({ dependencies }) => dependencies.includes('backup'))) connect(source.nodeId, node.nodeId, 'backup');
      if (!edges.some(({ to }) => to === node.nodeId)) connect(root?.nodeId, node.nodeId, 'backup');
    } else {
      const type = ASYNC.includes(node.capabilityId) ? 'management' : ['dns', 'waf', 'load-balancer'].includes(node.capabilityId) ? 'network' : 'dependency';
      connect(root?.nodeId ?? (mode === 'static' ? tls?.nodeId : 'client'), node.nodeId, type);
    }
  }
  return edges;
}

export function recommendArchitectures(requirements, catalog, constraints = {}) {
  const validation = validateRequirements(requirements);
  const result = { plans: [], rejected: [], pending: [], truncated: false };
  if (!validation.ok) return { ...result, errors: validation.errors };
  const r = derivedRequirements(requirements);
  const templates = pickTemplates(r, catalog);
  const limit = Math.min(constraints.limit ?? 500, 500);
  for (const { providerId, region, alternative } of selectRegions(r, catalog)) {
    if (!region) {
      result.rejected.push({ providerId, status: 'blocked', reason: '目前目錄沒有符合地域條件的區域。' });
      continue;
    }
    for (const template of templates) {
      const mode = template.templateId;
      const ruleResult = evaluateRules(r, catalog.rules, template);
      const dependencies = resolveDependencies(ruleResult.effects, catalog.capabilities);
      const warnings = validation.warnings.map(({ message }) => message);
      const blockers = [];
      if ([...ruleResult.conflicts, ...dependencies.conflicts].length) blockers.push('規則限制與必需服務衝突。');
      if (r.derived.sql && r.privateDatabase === false) blockers.push('目前受管 SQL 範本需要私網，請重新檢視資料庫公開需求。');
      if (r.derived.sql && r.databaseEngine === 'sql-server') blockers.push('目前 SQL 範本涵蓋 PostgreSQL 與 MySQL 的功能對照。');
      if (r.derived.sql && r.databaseEngine === 'mysql' && providerId === 'azure') warnings.push('Azure MySQL 需另核對所選區域、版本與實際 SKU。');
      if (r.derived.sql && r.databaseEngine === 'unknown') warnings.push('資料庫引擎與版本待確認。');
      if (r.derived.sql && r.privateDatabase === null) warnings.push('資料庫私網需求待確認。');
      if (r.availability === 'multi-region' && r.regionPreference.hardResidency) {
        warnings.push('須驗證所有區域、副本、備份及日誌是否符合資料駐留。');
      }
      if (r.availability !== 'single-zone' || r.downtimeAllowed === false) warnings.push('可用區、副本、故障切換及復原能力待驗證。');
      if (r.regionPreference.hardResidency) warnings.push('資料駐留需逐一查核資料、備份、日誌及內容分發地區。');
      if (r.derived.kubernetes || r.derived.baas || r.projectType === 'ai') warnings.push('進階模式仍缺專用可用性及成本資料。');
      if (r.features.realtime || r.features.jobs) warnings.push('需要確認平台連線時限、連線數與背景執行限制。');
      if (r.stack.includes('unknown')) warnings.push('技術堆疊待確認。');
      if (mode === 'vm-single' && r.vmCount === 0) blockers.push('動態 VM 方案至少需要一台執行個體。');
      if (mode === 'vm-single' && r.vmCount !== null && r.vmCount < 2 &&
          (r.availability !== 'single-zone' || r.downtimeAllowed === false)) blockers.push('此 VM 數量無法提供多可用區或故障容錯。');
      if (alternative) warnings.push('只在允許替代地域時選用此區域，請核對資料駐留。');
      warnings.push('此教育目錄的服務、SKU 及帳號可用性皆待官方確認。');
      const variants = mode === 'vm-single'
        ? lookupSku({ providerId, regionId: region.regionId, capabilityId: 'virtual-machine' }, catalog).matches
        : [];
      for (const vmSku of variants.length ? variants : [null]) {
        if (result.plans.length + result.rejected.length >= limit) return { ...result, truncated: true };
        const nodes = dependencies.nodes.map((node) => {
          const service = catalog.services.find((item) => item.providerId === providerId && item.capabilityId === node.capabilityId);
          const sku = (node.capabilityId === 'virtual-machine' ? vmSku : null) ??
            lookupSku({ providerId, regionId: region.regionId, capabilityId: node.capabilityId }, catalog).matches[0];
          const reasons = ruleResult.traces.filter(({ ruleId }) => node.ruleIds.includes(ruleId)).map(({ reason }) => reason);
          return {
            ...node, nodeId: node.capabilityId, regionId: region.regionId, serviceId: service?.serviceId ?? null,
            serviceName: service?.name ?? node.name, skuKey: sku?.skuKey ?? null, specs: sku?.specs ?? null,
            reason: reasons.length ? reasons.join(' ') : `${template.name}的核心元件或相依服務。`,
          };
        });
        const candidate = {
          candidateId: [providerId, region.regionId, mode, vmSku?.specs.vcpu].filter(Boolean).join('-'),
          templateId: mode, mode, name: template.name, management: template.management,
          providerId, regionId: region.regionId, countryCode: region.countryCode, location: region.location,
          status: blockers.length ? 'blocked' : 'pending',
          warnings, blockers, traces: ruleResult.traces, nodes, edges: architectureGraph(nodes, mode), availability: r.availability,
        };
        if (blockers.length) result.rejected.push(candidate);
        else {
          result.plans.push(candidate);
          result.pending.push(candidate.candidateId);
        }
      }
    }
  }
  return result;
}

export function educationalAlternatives(requirements, catalog) {
  const { derived } = derivedRequirements(requirements);
  if (derived.runtime || derived.baas || requirements.availability !== 'single-zone' ||
      requirements.regionPreference.hardResidency || requirements.downtimeAllowed === false) return [];
  return catalog.providers.filter(({ type }) => type === 'educational-alternative').map((provider) => ({
    ...provider, status: 'pending',
    reason: requirements.purpose === 'commercial' ? '商業用途及方案資格待查，需核對官方條款。' :
      '適合評估靜態檔案託管。帳號資格、用量限制、超量與續期條件須依官方條款確認。',
  }));
}
