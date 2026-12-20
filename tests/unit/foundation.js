import { assertSafeJSON, newRequirements, normalizeRequirements, validateRequirements, isDate } from '../../js/core/validate.js';
import { evaluateRules, resolveDependencies } from '../../js/core/rules.js';
import { validateCatalog, validateManifest, validatePriceSlice } from '../../js/core/catalog.js';

export function foundationCases(test, { equal, throws, loadData }) {
  test('A11 rejects blank, negative, NaN, infinity, and fractional counts', () => {
    for (const pageviews of ['', -1, NaN, Infinity, 0.5, null]) {
      equal(validateRequirements({ ...newRequirements(), pageviews }).ok, false);
    }
    equal(validateRequirements({ ...newRequirements(), pageviews: 0 }).ok, true);
    equal(normalizeRequirements({ ...newRequirements(), apiRequests: null }).requirements.apiRequests, null);
    equal(isDate('2026-02-30'), false);
  });
  test('A17 rejects unsafe JSON keys, cycles and oversized strings', () => {
    const cyclic = { child: {} };
    cyclic.child.parent = cyclic;
    throws(() => assertSafeJSON(cyclic));
    throws(() => assertSafeJSON(JSON.parse('{"__proto__":{"invalid":true}}')));
    throws(() => assertSafeJSON({ title: 'a'.repeat(2049) }));
  });
  test('Rules are deterministic and preserve deny conflicts', () => {
    const template = { coreCapabilities: ['runtime'] };
    const rules = [{ ruleId: 'R002', priority: 100, when: { field: 'projectType', op: 'eq', value: 'static' },
      effects: [{ capabilityId: 'runtime', action: 'deny' }], reason: 'fixture' }];
    const result = evaluateRules(newRequirements(), rules, template);
    equal(result.effects[0].action, 'deny');
    equal(result.conflicts.length, 1);
    throws(() => evaluateRules(newRequirements(), [{ ...rules[0], when: { field: 'constructor', op: 'exists' } }], template));
    throws(() => resolveDependencies([{ capabilityId: 'compute', action: 'require', ruleIds: [] }], [
      { capabilityId: 'compute', dependencies: ['disk'] }, { capabilityId: 'disk', dependencies: ['compute'] },
    ]));
  });
  test('A12 data manifest version, SHA-256 and three demo slices', async () => {
    const { value: raw } = await loadData('manifest.json');
    const manifest = validateManifest(raw);
    throws(() => validateManifest({ ...raw, engineCompatibility: '9.0.0' }));
    throws(() => validateManifest({ ...raw, files: [] }));
    const catalog = { ...manifest };
    const slices = [];
    for (const file of manifest.files) {
      const { value, sha256 } = await loadData(file.path);
      equal(sha256, file.sha256, file.path);
      equal(value.catalogVersion, raw.catalogVersion);
      if (file.kind === 'base') catalog[file.path.slice(0, -5)] = value.items;
      else slices.push([value, file]);
    }
    validateCatalog(catalog);
    equal(slices.length, 3);
    for (const [slice, file] of slices) {
      validatePriceSlice(slice, catalog, file.providerId, file.regionId);
      equal(slice.prices.every(({ status }) => status === 'demo'), true);
      throws(() => validatePriceSlice(slice, catalog, file.providerId, 'wrong-region'));
    }
  });
}
