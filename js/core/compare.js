export function comparePlans(plans, scope = 'monthly-recurring') {
  const groups = new Map();
  const exclusions = [];
  const scopeKey = { 'monthly-recurring': 'totalMonthlyUSD', 'annualized-monthly': 'averageMonthlyUSD', year1: 'totalYear1USD' }[scope];
  if (!scopeKey) throw new Error('比較週期無效。');
  for (const { architecture, cost, workloadKey, options } of plans) {
    const hardware = architecture.nodes.find(({ capabilityId }) => capabilityId === 'virtual-machine')?.specs;
    const key = JSON.stringify([
      workloadKey, architecture.countryCode, architecture.mode, architecture.availability, architecture.management,
      hardware?.arch ?? null, hardware?.vcpu ?? null, hardware?.ramGiB ?? null, cost.pricingMode, cost.trust, cost.manual, cost.stale, scope,
      options.taxRate, options.currency, options.currency === 'TWD' ? options.fx : null,
    ]);
    if (!groups.has(key)) groups.set(key, []);
    const reasons = [];
    if (cost.architectureStatus !== 'feasible') reasons.push('地區、服務或容量尚待確認');
    if (architecture.mode === 'vm-single') reasons.push('VM 尚無效能等效實測');
    if (cost.costStatus !== 'complete') reasons.push('有未計費用');
    if (cost.trust !== 'verified') reasons.push('資料信任等級不得進入正式排名');
    if (reasons.length) exclusions.push({ candidateId: architecture.candidateId, reasons });
    groups.get(key).push({ architecture, cost, amountUSD: cost[scopeKey], reasons });
  }
  return {
    groups: [...groups.values()].map((entries) => {
      const eligible = entries.every(({ reasons }) => reasons.length === 0);
      return { entries: eligible ? [...entries].sort((a, b) => a.amountUSD - b.amountUSD ||
        a.architecture.candidateId.localeCompare(b.architecture.candidateId, 'en')) : entries, rankable: eligible };
    }),
    exclusions,
  };
}

export function difference(base, other) {
  return { amountUSD: other - base, percent: base === 0 ? null : (other - base) / base * 100 };
}
