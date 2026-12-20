import { comparePlans } from './core/compare.js';
import { recommendArchitectures, selectRegions } from './core/candidates.js';
import { applyPreset, loadCatalog, loadPricing } from './core/catalog.js';
import { newOptions, newRequirements, normalizeRequirements, validateOptions } from './core/validate.js';
import { costFor, dateInTaipei, manualArchitecture } from './infra/plan.js';
import { storage } from './infra/storage.js';

const manifestURL = new URL('../data/manifest.json', import.meta.url);
const listeners = new Set();
let catalogController;
let calculationController;
let catalogRequest = 0;
let calculationRequest = 0;
const date = dateInTaipei();
let options = newOptions(date);
const settings = storage.readSettings();
try {
  if (settings.ok && settings.value) options = validateOptions(settings.value);
} catch {
  // Corrupt local preferences leave the defaults available.
}

let state = {
  route: { page: '/', step: 1 }, draft: newRequirements(), provenance: {}, settings: options, options, revision: 0,
  catalogStatus: 'idle', catalog: null, catalogVersion: null, catalogError: null,
  pricingCatalog: null, calculationStatus: 'idle', active: null, costResult: null, normalized: null,
  candidates: [], rejected: [], comparisons: null, activePlanId: null, createdAt: null, title: '未命名方案',
  dirty: false, pinned: false, lastComputedRevision: null, error: null, overrides: [], custom: [], selectionId: null,
};

function update(properties, action, notify = true) {
  state = { ...state, ...properties };
  if (notify) for (const listener of listeners) listener(state, action);
}

export const getState = () => state;
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function invalidate(properties, action, notify = true) {
  calculationRequest += 1;
  calculationController?.abort();
  update({ ...properties, active: null, costResult: null, comparisons: null, candidates: [], rejected: [],
    pricingCatalog: null, revision: state.revision + 1, dirty: true, lastComputedRevision: null,
    calculationStatus: 'dirty', pinned: false, error: null }, action, notify);
}

function calculateEntries(architectures, normalized, pricingCatalog, options, activeId, overrides, custom) {
  const candidates = architectures.map((architecture) => {
    const selected = architecture.candidateId === activeId;
    const calculated = costFor(architecture, normalized.requirements, pricingCatalog, options,
      selected ? overrides : [], selected ? custom : []);
    return { architecture, ...calculated };
  });
  const active = candidates.find(({ architecture }) => architecture.candidateId === activeId) ?? null;
  const comparisons = comparePlans(candidates.map((entry) => ({ ...entry, options, workloadKey: JSON.stringify(normalized.requirements) })));
  return { candidates, active, costResult: active?.cost ?? null, comparisons };
}

export function dispatch(action) {
  switch (action.type) {
    case 'ROUTE':
      update({ route: action.route }, action.type);
      return;
    case 'SET_FIELD': {
      if (!Object.hasOwn(state.draft, action.field)) throw new Error('需求欄位無效。');
      const original = state.draft[action.field];
      const value = action.subfield ? { ...original, [action.subfield]: action.value } : action.value;
      if (JSON.stringify(value) === JSON.stringify(original)) return;
      invalidate({ draft: { ...state.draft, [action.field]: value },
        provenance: { ...state.provenance, [action.field]: 'user' } }, action.type, action.notify ?? false);
      return;
    }
    case 'PRESET':
      invalidate({ draft: applyPreset(action.preset), provenance: {}, overrides: [], custom: [], selectionId: null }, action.type);
      return;
    case 'NEW':
      invalidate({ draft: newRequirements(), provenance: {}, activePlanId: null, createdAt: null, title: '未命名方案',
        options: state.settings, overrides: [], custom: [], selectionId: null }, action.type);
      update({ dirty: false }, action.type);
      return;
    case 'RESTORE': {
      calculationRequest += 1;
      calculationController?.abort();
      const { raw, normalized, pricingCatalog, active, comparisons } = action.restored;
      const revision = state.revision + 1;
      update({ draft: normalized.requirements, provenance: raw.provenance, normalized, options: raw.options,
        pricingCatalog, active, costResult: active.cost, comparisons, candidates: [active], rejected: [], revision,
        calculationStatus: 'ready', lastComputedRevision: revision, activePlanId: action.saved ? raw.planId : null,
        createdAt: raw.createdAt, title: raw.title, overrides: raw.overrides, custom: raw.custom, pinned: true,
        selectionId: active.architecture.candidateId,
        dirty: !action.saved, error: null }, action.type);
      return;
    }
    case 'SAVED':
      update({ activePlanId: action.plan.planId, createdAt: action.plan.createdAt, title: action.plan.title, dirty: false }, action.type);
      return;
    case 'UNLINK':
      update({ activePlanId: null, dirty: Boolean(state.active) }, action.type);
      return;
    case 'RESET_SETTINGS':
      update({ settings: newOptions(date), activePlanId: null, dirty: Boolean(state.active) }, 'UNLINK');
      return;
    case 'MANUAL': {
      if (state.active) return;
      const normalized = normalizeRequirements(state.draft, undefined, state.provenance);
      if (!normalized.ok) throw new Error(normalized.errors[0].message);
      calculationRequest += 1;
      calculationController?.abort();
      const architecture = manualArchitecture();
      const pricingCatalog = { catalogVersion: 'manual', mode: 'manual', prices: [], allowances: [] };
      const result = calculateEntries([architecture], normalized, pricingCatalog, state.options, 'manual', [], state.custom);
      update({ ...result, pricingCatalog, normalized, overrides: [], calculationStatus: 'ready', lastComputedRevision: state.revision,
        dirty: true, error: null, selectionId: 'manual' }, action.type);
      return;
    }
    case 'SELECT':
    case 'ADJUST':
    case 'OPTIONS': {
      const optionUpdate = action.type === 'OPTIONS';
      const options = optionUpdate ? validateOptions(action.options) : state.options;
      const target = action.type === 'SELECT' ? action.id : state.active?.architecture.candidateId;
      const switching = state.active?.architecture.candidateId !== target;
      const overrides = switching ? [] : (action.overrides ?? state.overrides);
      const custom = switching ? [] : (action.custom ?? state.custom);
      const result = state.active ? calculateEntries(state.candidates.map(({ architecture }) => architecture), state.normalized,
        state.pricingCatalog, options, target, overrides, custom) : {};
      const revision = state.revision + 1;
      if (state.calculationStatus === 'loading') calculationController?.abort();
      update({ ...result, revision, overrides, custom, options, dirty: true, error: null,
        selectionId: result.active?.architecture.candidateId ?? state.selectionId,
        lastComputedRevision: result.active ? revision : null,
        calculationStatus: result.active ? 'ready' : 'dirty',
        settings: optionUpdate && action.saveSettings ? options : state.settings }, action.type);
      return;
    }
    default:
      throw new Error('未知的應用程式操作。');
  }
}

export async function refreshCatalog() {
  catalogController?.abort();
  catalogController = new AbortController();
  const request = ++catalogRequest;
  update({ catalogStatus: 'loading', catalogError: null }, 'CATALOG');
  try {
    const catalog = await loadCatalog(manifestURL, { signal: catalogController.signal });
    if (request === catalogRequest) update({ catalog, catalogVersion: catalog.catalogVersion, catalogStatus: 'ready' }, 'CATALOG');
    return catalog;
  } catch (error) {
    if (request === catalogRequest) update({ catalogStatus: 'error', catalogError: error.message }, 'CATALOG');
    return null;
  }
}

export async function generate() {
  const normalized = normalizeRequirements(state.draft, undefined, state.provenance);
  if (!normalized.ok) {
    update({ error: normalized.errors[0].message, calculationStatus: 'error' }, 'GENERATE');
    return false;
  }
  if ([state.draft.vmHours, state.draft.dbHours, state.draft.containerHours].some((hours) => hours > state.options.monthHours)) {
    update({ error: 'VM、容器或資料庫的運行時數超過此計價月份設定。', calculationStatus: 'error' }, 'GENERATE');
    return false;
  }
  calculationController?.abort();
  calculationController = new AbortController();
  const signal = calculationController.signal;
  const request = ++calculationRequest;
  const revision = state.revision;
  const oldId = state.active?.architecture.candidateId ?? state.selectionId;
  const current = () => state.revision === revision && request === calculationRequest && !signal.aborted;
  update({ calculationStatus: 'loading', error: null }, 'GENERATE');
  try {
    const catalog = state.catalogStatus === 'ready' ? state.catalog : await refreshCatalog();
    if (!current()) return false;
    if (!catalog) throw new Error(state.catalogError ?? '資料目錄無法載入。');
    const regions = selectRegions(normalized.requirements, catalog).filter(({ region }) => region).map(({ region }) => region);
    const pricingCatalog = await loadPricing(catalog, regions, { signal });
    if (!current()) return false;
    const recommendation = recommendArchitectures(normalized.requirements, pricingCatalog);
    const id = recommendation.plans.some(({ candidateId }) => candidateId === oldId)
      ? oldId : recommendation.plans[0]?.candidateId;
    const overrides = oldId === id ? state.overrides : [];
    const custom = oldId === id ? state.custom : [];
    const result = calculateEntries(recommendation.plans, normalized, pricingCatalog, state.options, id, overrides, custom);
    update({ ...result, pricingCatalog, normalized, rejected: recommendation.rejected, pinned: false,
      overrides, custom, selectionId: id ?? null, calculationStatus: 'ready', lastComputedRevision: revision, dirty: true }, 'GENERATE');
    return true;
  } catch (error) {
    if (current()) update({ calculationStatus: 'error', error: error.message }, 'GENERATE');
    return false;
  }
}
