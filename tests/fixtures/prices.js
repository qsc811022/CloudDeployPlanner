import { newOptions } from '../../js/core/validate.js';

export const options = (changes = {}) => ({ ...newOptions('2026-12-20'), ...changes });

export const price = (changes = {}) => ({
  schemaVersion: '2.0', priceId: 'demo-linear', providerId: 'demo', serviceId: 'compute',
  skuKey: 'demo-vm', providerSkuId: 'DEMO-1', meterId: 'vm-hours', regionId: 'demo-tw',
  currency: 'USD', unit: 'instance-hour', unitQuantity: 1, purchaseModel: 'on-demand',
  period: 'monthly', rateModel: 'linear', rate: '0.02', tiers: [], aggregationKey: 'vm-test',
  aggregationScope: 'resource', fixedFee: null, minimumFee: null, allowanceIds: [],
  effectiveFrom: null, effectiveTo: null, verifiedAt: null,
  source: { kind: 'demo', url: null, rawSku: null, retrievedAt: null, notes: 'Synthetic test fixture' },
  status: 'demo', taxable: null, ...changes,
});

export const line = (changes = {}) => ({
  lineId: 'vm-1', nodeId: 'compute', meterId: 'vm-hours', title: 'VM hours', providerId: 'demo',
  regionId: 'demo-tw', serviceId: 'compute', skuKey: 'demo-vm', necessity: 'required',
  period: 'monthly', unit: 'instance-hour', unitQuantity: 1, quantity: 1460, flowId: null, ...changes,
});

export const tiers = [
  { lower: 0, upper: 100, rate: '0.10', unitQuantity: 1 },
  { lower: 100, upper: null, rate: '0.05', unitQuantity: 1 },
];

export const fee = (amount, appliesTo = 'total') => ({ amount, appliesTo, basis: 'resource', period: 'monthly' });

export const allowance = (changes = {}) => ({
  allowanceId: 'test-free', aggregationKey: 'vm-test', aggregationScope: 'account', unit: 'instance-hour',
  regionId: 'demo-tw', effectiveFrom: '2026-01-01', effectiveTo: null,
  includedQuantity: 100, otherUsage: 0, eligibility: 'confirmed', overage: 'bill', ...changes,
});

export const official = (changes = {}) => price({
  status: 'verified', effectiveFrom: '2026-10-01', verifiedAt: '2026-12-01',
  source: { kind: 'official', url: 'https://example.com/fixture', rawSku: 'SYNTHETIC',
    retrievedAt: '2026-12-01', notes: 'Synthetic test fixture', billingTerms: 'Synthetic fixture conditions' },
  ...changes,
});
