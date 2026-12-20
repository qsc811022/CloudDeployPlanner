import { calculateTierCharge } from '../../js/core/tiers.js';
import { chargeRate, estimateCost, validatePrice } from '../../js/core/pricing.js';
import { pageDataGB, cdnFlows } from '../../js/core/usage.js';
import { options, price, line, tiers, fee, allowance, official } from '../fixtures/prices.js';

const run = (lines = [line()], prices = [price()], changes = {}, allowances = []) => estimateCost(
  { status: 'feasible' }, { usageLines: lines }, { catalogVersion: 'fixture', prices, allowances }, options(changes));
const fixed = (amount, changes = {}) => price({ rate: null, rateModel: 'fixed', fixedFee: fee(amount), ...changes });

export function pricingCases(test, { equal, near, throws }) {
  test('P01 VM', () => near(run().totalMonthlyUSD, 29.20));
  test('P02 graduated and volume tiers', () => {
    near(calculateTierCharge(150, tiers, 'graduated').amount, 12.50);
    near(calculateTierCharge(150, tiers, 'volume').amount, 7.50);
  });
  test('P03 request denomination', () => near(chargeRate(2_000_000, price({ rate: '0.4', unitQuantity: 1_000_000 })).amount, 0.80));
  test('P04 storage + GET', () => near(chargeRate(100, price()).amount +
    chargeRate(10_000, price({ rate: '0.004', unitQuantity: 1000 })).amount, 2.04));
  test('P05 decimal transfer units', () => equal(pageDataGB(100_000, 1), 100));
  test('P06 CDN flow ledger', () => {
    const flow = cdnFlows(100, 0.8);
    equal(flow.endUserGB, 100);
    near(flow.originGB, 20);
  });
  test('P07 distinct NAT processing and hourly meters', () => near(chargeRate(100, price({ rate: '0.05' })).amount +
    chargeRate(730, price({ rate: '0.04' })).amount, 34.20));
  test('P08 serverless units', () => near(chargeRate(1_000_000 * 0.2, price({ rate: '0.00001' })).amount +
    chargeRate(1_000_000, price({ rate: '0.20', unitQuantity: 1_000_000 })).amount, 2.20));
  test('P11 confirmed allowance, enabled only', () => {
    const rates = [price({ rate: '0.10', aggregationScope: 'account', allowanceIds: ['test-free'] })];
    const usage = [line({ quantity: 150 })];
    equal(run(usage, rates, { freeAllowanceEnabled: true }, [allowance()]).totalMonthlyUSD, 5);
    equal(run(usage, rates, {}, [allowance()]).totalMonthlyUSD, 15);
    equal(run(usage, rates, { freeAllowanceEnabled: true }, [allowance({ eligibility: 'unknown' })]).totalMonthlyUSD, 15);
  });
  test('P12 allowance aggregate once per scope', () => {
    const rates = [price({ rate: '0.10', aggregationScope: 'account', allowanceIds: ['test-free'] })];
    const usage = [line({ quantity: 80 }), line({ lineId: 'vm-2', quantity: 80 })];
    const result = run(usage, rates, { freeAllowanceEnabled: true }, [allowance()]);
    equal(result.totalMonthlyUSD, 6);
    equal(result.lineItems.length, 1);
  });
  test('P13 minimum fee on usage or total', () => {
    equal(chargeRate(50, price({ fixedFee: fee('2'), minimumFee: fee('5', 'usage') })).amount, 7);
    equal(chargeRate(50, price({ fixedFee: fee('2'), minimumFee: fee('5') })).amount, 5);
  });
  test('P14 missing preserves subtotal', () => {
    const result = run([line({ quantity: 500 }), line({ lineId: 'egress-1', meterId: 'egress', quantity: null })]);
    equal(result.knownRecurringSubtotal, 10);
    equal(result.totalMonthlyUSD, null);
    equal(result.requiredMissingCount, 1);
  });
  test('P15 explicit verified zero, synthetic source', () => {
    const result = run([line()], [official({ rate: '0' })]);
    equal(result.totalMonthlyUSD, 0);
    equal(result.lineItems[0].status, 'verified');
  });
  test('P16 inactive line does not count as missing', () => {
    equal(run([line({ necessity: 'inapplicable', quantity: null })], []).requiredMissingCount, 0);
  });
  test('P17 fixed charge at zero usage', () => equal(run([line({ quantity: 0 })], [fixed('8')]).totalMonthlyUSD, 8));
  test('P18 payment periods', () => {
    const lines = [line({ quantity: 1000 }), line({ lineId: 'annual', period: 'annual', quantity: 1 }),
      line({ lineId: 'setup', period: 'one-time', quantity: 1 })];
    const prices = [price(), price({ priceId: 'annual', period: 'annual', rate: '12' }),
      price({ priceId: 'setup', period: 'one-time', rate: '100' })];
    const result = run(lines, prices);
    equal(result.averageMonthlyUSD, 21);
    equal(result.totalYear1USD, 352);
  });
  test('P19 currency and known tax', () => {
    const result = run([line({ quantity: 500 })], [price({ taxable: true })], { taxRate: 0.05 });
    equal(result.taxedMonthlyUSD, 10.50);
    equal(result.taxedMonthlyUSD * Number(result.fx.usdToTwd), 336);
    equal(run().taxedMonthlyUSD, null);
  });
  test('P23 overlapping/negative tiers and mismatched units', () => {
    throws(() => calculateTierCharge(150, [{ ...tiers[0], upper: 110 }, tiers[1]], 'graduated'));
    throws(() => validatePrice(price({ rate: '-0.01' })));
    equal(run([line({ unit: 'gb' })]).totalMonthlyUSD, null);
  });
  test('P24 stale historical synthetic price', () => {
    equal(run([line()], [official({ verifiedAt: '2026-10-01' })]).trust, 'stale');
  });
  test('P25 expired and future prices', () => {
    equal(run([line()], [price({ effectiveTo: '2026-12-20' })]).totalMonthlyUSD, null);
    equal(run([line()], [price({ effectiveFrom: '2026-12-21' })]).totalMonthlyUSD, null);
  });
  test('P27 enabled optional meter without price', () => {
    const result = run([line(), line({ lineId: 'waf', meterId: 'waf', necessity: 'optional', quantity: 1 })]);
    equal(result.optionalMissingCount, 1);
    equal(result.totalMonthlyUSD, null);
  });
  test('P28 duplicate flow meter', () => throws(() => run([
    line({ flowId: 'visitor' }), line({ flowId: 'visitor', lineId: 'vm-2' }),
  ])));
  test('P29 hard quota', () => {
    const result = run([line({ quantity: 150 })], [price({ aggregationScope: 'account', allowanceIds: ['test-free'] })],
      {}, [allowance({ overage: 'block' })]);
    equal(result.architectureStatus, 'blocked');
    equal(result.totalMonthlyUSD, null);
  });
  test('Fixed bundle plus excess usage', () => {
    const result = chargeRate(150, price({ rateModel: 'bundle', rate: null, bundle: {
      baseFee: '5', includedQuantity: 100, overageTiers: [{ lower: 0, upper: null, rate: '0.1', unitQuantity: 1 }],
    } }));
    equal(result.amount, 10);
  });
  test('A32 reversible override', () => {
    const rates = [price()];
    const result = estimateCost({ status: 'feasible' }, { usageLines: [line()],
      overrides: [{ lineId: 'vm-1', rate: '0.03' }] }, { catalogVersion: 'fixture', prices: rates }, options());
    near(result.totalMonthlyUSD, 43.8);
    equal(result.lineItems[0].status, 'user');
    equal(rates[0].rate, '0.02');
  });
}
