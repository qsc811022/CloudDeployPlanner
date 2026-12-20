export const pageDataGB = (pageviews, pageSizeMB) => pageviews === null || pageSizeMB === null ? null : pageviews * pageSizeMB / 1000;
export const apiDataGB = (requests, responseKB) => requests === 0 ? 0 :
  requests === null || responseKB === null ? null : requests * responseKB / 1_000_000;

export function cdnFlows(cacheableGB, hitRatio, nonCacheableGB = 0, refreshGB = 0) {
  return {
    endUserGB: cacheableGB === null || nonCacheableGB === null ? null : cacheableGB + nonCacheableGB,
    originGB: [cacheableGB, hitRatio, nonCacheableGB, refreshGB].includes(null)
      ? null : cacheableGB * (1 - hitRatio) + nonCacheableGB + refreshGB,
  };
}

const multiply = (...values) => values.includes(null) ? null : values.reduce((result, value) => result * value, 1);

export function deriveUsage(plan, requirements, options) {
  const r = requirements;
  const dynamic = plan.mode !== 'static';
  const pageGB = pageDataGB(r.pageviews, r.pageSizeMB);
  const apiGB = dynamic ? apiDataGB(r.apiRequests, r.apiResponseKB) : 0;
  const apiTransfer = apiGB === 0 || r.apiIncludedInPages === true ? 0 :
    r.apiIncludedInPages === false || r.pageviews === 0 || pageGB === 0 ? apiGB : null;
  const visitorGB = pageGB === null || apiTransfer === null ? null : pageGB + apiTransfer;
  const hours = r.vmCount === 0 ? 0 : multiply(r.vmCount, r.vmHours);
  const quantities = {
    'storage-capacity': r.storageGB, 'storage-read': r.storageReads, 'storage-write': r.storageWrites,
    'static-requests': r.staticRequestCount, 'edge-requests': null, 'visitor-egress': visitorGB, 'origin-egress': r.originTransferGB,
    'tls': 1, 'vm-hours': hours, 'disk-capacity': multiply(r.vmCount, r.diskGiB), 'ip-hours': hours,
    'container-cpu': multiply(r.containerVcpu, r.containerHours), 'container-ram': multiply(r.containerRamGiB, r.containerHours),
    'app-requests': r.apiRequests, 'app-hours': r.containerHours, 'sql-hours': r.dbHours, 'sql-capacity': r.dbGiB,
    'backup-capacity': r.backupGB, 'object-capacity': r.storageGB, 'object-read': r.storageReads,
    'object-write': r.storageWrites, 'dns-zone': 1, 'domain-renewal': 1, 'log-ingest': r.loggingGB,
  };
  const flows = [{ flowId: 'visitor-egress', source: 'app-edge', target: 'client', direction: 'egress',
    sourceRegion: plan.regionId, destRegion: null, bytesGB: visitorGB, provenance: 'derived',
    components: { pageGB, apiGB, apiTransfer } }];
  if (!dynamic) flows.push({ flowId: 'origin-egress', source: 'static-origin', target: 'app-edge',
    direction: 'egress', sourceRegion: plan.regionId, destRegion: null, bytesGB: r.originTransferGB, provenance: 'direct' });
  const usageLines = plan.nodes.flatMap((node) => node.meters.map((meter) => ({
    lineId: `${node.nodeId}-${meter.id}`, nodeId: node.nodeId, meterId: meter.id, title: meter.name,
    providerId: plan.providerId, regionId: node.regionId ?? plan.regionId, serviceId: node.serviceId ?? node.capabilityId,
    skuKey: node.skuKey ?? `unmapped-${node.capabilityId}`, necessity: node.necessity, period: meter.period,
    unit: meter.unit, unitQuantity: meter.unitQuantity, quantity: quantities[meter.id] ?? null,
    flowId: ['visitor-egress', 'origin-egress'].includes(meter.id) ? meter.id : null,
  })));
  return { usageLines, flows, missingUsage: usageLines.filter(({ quantity }) => quantity === null),
    assumptions: [{ field: 'visitor-egress', source: 'derived', value: visitorGB }, { field: 'monthHours', source: 'user', value: options.monthHours }] };
}
