import { t } from '../i18n.js';

export const makeJSON = (plan) => JSON.stringify(plan, null, 2);

function csvCell(value) {
  if (value == null) return '';
  if (typeof value === 'number') return String(value);
  const original = t(String(value));
  const checked = original.trimStart();
  const safe = /^[=+\-@\x00-\x1f\x7f]/.test(checked) || /^[\t\r\n]/.test(original) ? `'${original}` : original;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function makeCSV(result) {
  const rows = [
    ['資料信任', '成本狀態', '架構狀態', '目錄版本', '估價日期', 'USD→TWD', '匯率日期', '稅'],
    [result.trust, result.costStatus, result.architectureStatus, result.priceCatalogVersion, result.asOf,
      Number(result.fx.usdToTwd), result.fx.asOf, '費率與週期金額未稅'],
    ['費項', '供應商', '地區', 'SKU', 'Meter', '週期', '必要性', '用量', '單位', '計價單位量', '費率 USD',
      '費率類型', '階梯', '固定費', '最低費', '計費用量', '用量費 USD', '狀態', '已過期', '來源', '費率驗證日', '缺項理由'],
    ...result.lineItems.map((item) => [
      item.title, item.providerId, item.regionId, item.skuKey, item.meterId, item.period, item.necessity,
      item.quantity, item.unit, item.unitQuantity, item.price?.rate != null ? Number(item.price.rate) : null,
      item.price?.rateModel, item.price?.tiers?.length ? JSON.stringify(item.price.tiers) : null, item.price?.fixedFee?.amount,
      item.price?.minimumFee?.amount, item.billableUsage, item.amountUSD, item.status, item.stale ? '是' : '否',
      item.price?.source.url ?? item.price?.source.notes, item.price?.verifiedAt, item.missingReason,
    ]),
    ['已知每月小計 USD', result.knownRecurringSubtotal],
    ['年度費 USD', result.knownAnnualSubtotal],
    ['一次性費 USD', result.knownOneTimeSubtotal],
    ['完整每月 USD', result.totalMonthlyUSD],
    ['完整第一年 USD', result.totalYear1USD],
  ];
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function downloadText(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name.replace(/[^\p{L}\p{N}._-]/gu, '-').replace(/^\.+/, '').slice(0, 100) || 'clouddeploy-export';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
