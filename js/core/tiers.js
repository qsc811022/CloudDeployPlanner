import { hasKeys, isDecimal, isNumber } from './validate.js';

export function validateTiers(tiers) {
  if (!Array.isArray(tiers) || tiers.length === 0 || tiers.length > 100) throw new Error('須提供 1–100 段費率。');
  let previous = 0;
  for (const [index, tier] of tiers.entries()) {
    if (!hasKeys(tier, ['lower', 'upper', 'rate', 'unitQuantity']) || !isNumber(tier.lower) ||
        tier.lower !== previous || !isDecimal(tier.rate) || !isNumber(tier.unitQuantity, 0.000001) ||
        (tier.upper === null ? index !== tiers.length - 1 : !isNumber(tier.upper) || tier.upper <= tier.lower)) {
      throw new Error('階梯必須從 0 起、連續且不重疊，並具有效費率及單位。');
    }
    previous = tier.upper;
  }
  if (previous !== null) throw new Error('最後一段階梯必須涵蓋超量用量。');
}

export function calculateTierCharge(quantity, tiers, mode) {
  if (!isNumber(quantity) || !['graduated', 'volume'].includes(mode)) throw new Error('階梯用量或模式無效。');
  validateTiers(tiers);
  const charge = (tier, units) => ({ lower: tier.lower, upper: tier.upper, quantity: units,
    amount: units / tier.unitQuantity * Number(tier.rate) });
  const breakdown = mode === 'volume'
    ? [charge(tiers.find(({ upper }) => upper === null || quantity <= upper), quantity)]
    : tiers.map((tier) => charge(tier, Math.max(0, Math.min(quantity, tier.upper ?? quantity) - tier.lower)))
      .filter((tier) => tier.quantity > 0);
  return { amount: breakdown.reduce((sum, tier) => sum + tier.amount, 0), breakdown };
}
