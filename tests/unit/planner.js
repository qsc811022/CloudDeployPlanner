import { applyPreset, validateCatalog, validatePriceSlice } from '../../js/core/catalog.js';
import { educationalAlternatives, recommendArchitectures } from '../../js/core/candidates.js';
import { comparePlans, difference } from '../../js/core/compare.js';
import { newRequirements } from '../../js/core/validate.js';
import { makeCSV } from '../../js/infra/export.js';
import { costFor, readPlanJSON, restorePlan, snapshotPlan } from '../../js/infra/plan.js';
import { createStorage } from '../../js/infra/storage.js';
import { parseRoute } from '../../js/router.js';
import { options } from '../fixtures/prices.js';

const time = '2026-12-20T02:00:00.000Z';

export function plannerCases(test, { equal, near, throws, loadData }) {
  let loaded;
  async function catalogFixture() {
    loaded ??= (async () => {
      const catalog = (await loadData('manifest.json')).value;
      catalog.skus = [];
      catalog.prices = [];
      catalog.allowances = [];
      for (const file of catalog.files.filter(({ kind }) => kind === 'base')) {
        catalog[file.path.slice(0, -5)] = (await loadData(file.path)).value.items;
      }
      for (const file of catalog.files.filter(({ kind }) => kind === 'prices')) {
        const slice = (await loadData(file.path)).value;
        validatePriceSlice(slice, catalog, file.providerId, file.regionId);
        catalog.skus.push(...slice.skus);
        catalog.prices.push(...slice.prices);
      }
      return validateCatalog(catalog);
    })();
    return loaded;
  }
  const change = (base, changes) => ({ ...base, ...changes, features: { ...base.features, ...changes.features } });

  test('A01 static three-provider demo is complete with stated usage', async () => {
    const catalog = await catalogFixture();
    const requirements = applyPreset(catalog.presets.find(({ presetId }) => presetId === 'showcase'));
    const { plans } = recommendArchitectures(requirements, catalog);
    equal(plans.length, 3);
    for (const plan of plans) {
      equal(plan.nodes.map(({ capabilityId }) => capabilityId).join(' '), 'static-host tls');
      const { cost } = costFor(plan, requirements, catalog, options());
      near(cost.totalMonthlyUSD, 5.245);
      equal(cost.trust, 'demo');
      equal(cost.architectureStatus, 'pending');
    }
  });

  test('A02 and A03 SSR membership keeps runtime, auth, database and backup', async () => {
    const catalog = await catalogFixture();
    const requirements = change(newRequirements(), { projectType: 'membership', stack: ['ssr', 'docker'] });
    const { plans } = recommendArchitectures(requirements, catalog);
    const container = plans.find(({ mode }) => mode === 'container-managed');
    const capabilities = new Set(container.nodes.map(({ capabilityId }) => capabilityId));
    for (const id of ['managed-container', 'sql', 'auth', 'backup', 'private-network', 'tls']) equal(capabilities.has(id), true, id);
    equal(plans.some(({ mode }) => mode === 'static'), false);
    equal(educationalAlternatives(requirements, catalog).length, 0);
    equal(costFor(container, requirements, catalog, options()).cost.totalMonthlyUSD, null);
  });

  test('A04 strict residency keeps Taiwan, marks HA and blocks unavailable geography', async () => {
    const catalog = await catalogFixture();
    const base = change(newRequirements(), { projectType: 'api', availability: 'multi-zone',
      regionPreference: { countries: ['TW'], hardResidency: true, allowAlternatives: true, sameRegionCopies: true } });
    const recommendation = recommendArchitectures(base, catalog);
    equal(recommendation.plans.length > 0, true);
    equal(recommendation.plans.every(({ countryCode, status, nodes }) => countryCode === 'TW' && status === 'pending' &&
      nodes.some(({ capabilityId, meters }) => capabilityId === 'high-availability' && meters.length > 0)), true);
    const unknown = { ...base, regionPreference: { ...base.regionPreference, countries: ['DE'] } };
    equal(recommendArchitectures(unknown, catalog).plans.length, 0);
  });

  test('A06/A07 demo and partial costs never rank, and a 0 base has no percent', async () => {
    const catalog = await catalogFixture();
    const requirements = change(newRequirements(), { projectType: 'commerce', budget: {
      amount: 0, currency: 'TWD', hardLimit: true, scope: 'monthly-recurring', includeTax: false, includeOps: false,
    } });
    const { plans } = recommendArchitectures(requirements, catalog);
    const results = plans.map((architecture) => ({ architecture, workloadKey: 'same', options: options(),
      ...costFor(architecture, requirements, catalog, options()) }));
    equal(results.every(({ cost }) => cost.totalMonthlyUSD === null), true);
    equal(comparePlans(results).groups.every(({ rankable }) => !rankable), true);
    equal(difference(0, 10).percent, null);
    equal(difference(0, 10).amountUSD, 10);
  });

  test('A15 inventory failure leaves existing plan and namespaced clear preserves other values', () => {
    const memory = new Map([['other:settings', 'keep']]);
    const storage = createStorage(() => ({
      get length() { return memory.size; },
      key: (index) => [...memory.keys()][index],
      getItem: (key) => memory.get(key) ?? null,
      setItem(key, value) {
        if (key === 'clouddeploy:v2:plans:index' && value.includes('blocked')) throw new Error('quota');
        memory.set(key, value);
      },
      removeItem: (key) => memory.delete(key),
    }));
    equal(storage.savePlan({ planId: 'original', title: 'Original' }).ok, true);
    equal(storage.savePlan({ planId: 'blocked', title: 'Blocked' }).ok, false);
    equal(storage.listPlans().value[0].title, 'Original');
    equal(memory.has('clouddeploy:v2:plan:blocked'), false);
    equal(createStorage(() => { throw new Error('disabled'); }).listPlans().ok, false);
    equal(storage.clearProjectData().ok, true);
    equal(memory.get('other:settings'), 'keep');
    equal(memory.size, 1);
  });

  test('A16 container snapshot re-derives usage, rates and active cost', async () => {
    const catalog = await catalogFixture();
    const draft = change(newRequirements(), { projectType: 'membership', stack: ['docker'], vmCount: 1, vmHours: 730 });
    const architecture = recommendArchitectures(draft, catalog).plans[0];
    equal(architecture.mode, 'container-managed');
    const active = { architecture, ...costFor(architecture, draft, catalog, options()) };
    const raw = snapshotPlan({ draft, provenance: {}, pricingCatalog: catalog,
      options: options(), active, overrides: [], custom: [] }, 'Test plan', time, 'plan-test');
    const restored = readPlanJSON(JSON.stringify(raw))[0];
    equal(JSON.stringify(restored.active.cost), JSON.stringify(active.cost));
    equal(restorePlan({ ...raw, result: { ...raw.result, totalMonthlyUSD: 1 } }).active.cost.totalMonthlyUSD, null);
    throws(() => restorePlan({ ...raw, schemaVersion: '9.0' }));
    throws(() => restorePlan({ ...raw, priceSnapshot: [] }));
    const edges = [...architecture.edges, { edgeId: 'test-cycle', from: 'tls', to: 'client', type: 'request' }];
    throws(() => restorePlan({ ...raw, architecture: { ...architecture, edges } }));
  });

  test('A18 CSV encodes controlled formulas and uses numeric values as numbers', async () => {
    const catalog = await catalogFixture();
    const draft = newRequirements();
    const architecture = recommendArchitectures(draft, catalog).plans[0];
    const { cost } = costFor(architecture, draft, catalog, options(), [], [{
      lineId: 'custom-test', title: '  =fixture",value\ncontinued', unit: 'gb', unitQuantity: 1,
      quantity: 2, rate: '3', period: 'monthly', createdAt: time,
    }]);
    const exported = makeCSV(cost);
    equal(exported.includes('"\'  =fixture"",value\ncontinued"'), true);
    equal(exported.includes(',6,"user"'), true);
  });

  test('A24 deep hash routing and invalid-route fallback', () => {
    equal(parseRoute('#/planner/step/7').step, 7);
    equal(parseRoute('#/planner/step/8').valid, false);
    equal(parseRoute('#/tco').page, '/');
  });

  test('A29 educational platform eligibility remains pending', async () => {
    const catalog = await catalogFixture();
    const alternatives = educationalAlternatives(change(newRequirements(), { purpose: 'commercial' }), catalog);
    equal(alternatives.length, 4);
    equal(alternatives.every(({ status }) => status === 'pending'), true);
  });
}
