import { comparePlans } from '../core/compare.js';
import { education } from './resources.js';
import { dispatch } from '../state.js';
import { downloadText, makeCSV } from '../infra/export.js';
import { AVAILABILITY, isDecimal, isNumber, PROJECT_TYPES, STACKS, WORKLOAD } from '../core/validate.js';
import { makeSVG, renderDiagram } from './diagram.js';
import { button, empty, external, field, h, heading, link, money, notice, number, panel, rows, select, table, tag } from './dom.js';
import { noArchitecture } from './wizard.js';
import { intlLocale } from '../i18n.js';

const PERIODS = { monthly: '每月', annual: '每年', 'one-time': '一次性' };
const PROVIDERS = { aws: 'AWS', gcp: 'Google Cloud', azure: 'Microsoft Azure', manual: '自訂試算' };
const dateLabel = (value) => value ? new Intl.DateTimeFormat(intlLocale(), { timeZone: 'Asia/Taipei', dateStyle: 'medium' })
  .format(new Date(value)) : '未驗證';
let comparisonScope = 'monthly-recurring';
let comparisonMode = 'all';

function labelCandidate(candidate) {
  const { architecture } = candidate;
  const specs = architecture.nodes.find(({ capabilityId }) => capabilityId === 'virtual-machine')?.specs;
  return `${PROVIDERS[architecture.providerId] ?? architecture.providerId} · ${architecture.name} · ${architecture.location}${
    specs?.vcpu ? ` · ${specs.vcpu} vCPU / ${specs.ramGiB} GiB` : ''}`;
}

export function costTags(cost) {
  return h('div', { class: 'tags' }, tag(cost.trust), cost.manual && cost.trust !== 'user' && tag('user'),
    cost.stale && cost.trust !== 'stale' && tag('stale'), tag(cost.costStatus), tag(cost.architectureStatus));
}

export function costSummary(cost, options) {
  if (cost.lineItems.length === 0) return notice('請先加入至少一筆計價項目。');
  const count = cost.requiredMissingCount + cost.optionalMissingCount;
  return h('div', { class: 'stack' }, costTags(cost),
    h('div', { class: 'metrics' },
      h('div', { class: 'metric' }, h('span', {}, '每月經常費'), h('strong', {}, money(cost.totalMonthlyUSD, options))),
      h('div', { class: 'metric' }, h('span', {}, '每月已知小計'), h('strong', {}, money(cost.knownRecurringSubtotal, options))),
      h('div', { class: 'metric' }, h('span', {}, '未計費用'), h('strong', {}, `${count} 項`))),
    rows([['年度費・已知', money(cost.knownAnnualSubtotal, options)], ['月均・含年費', money(cost.averageMonthlyUSD, options)],
      ['一次性費・已知', money(cost.knownOneTimeSubtotal, options)], ['第一年・未稅', money(cost.totalYear1USD, options)],
      ['每月含稅估算', cost.taxedMonthlyUSD === null ? '稅額未計' : money(cost.taxedMonthlyUSD, options)],
      ['必要費率驗證覆蓋', cost.coverage === null ? '不適用' : `${number(cost.coverage * 100)}%`]]),
    h('p', { class: 'small muted' }, `USD → TWD ${cost.fx.usdToTwd} · ${dateLabel(cost.fx.asOf)} · ${cost.fx.source === 'demo' ? '示範匯率' : '自填匯率'} · 估價日 ${dateLabel(cost.asOf)}`),
    count > 0 && notice(`缺少 ${cost.requiredMissingCount} 個必要費項與 ${cost.optionalMissingCount} 個已選費項。已知小計為部分估算。`, 'warning'));
}

function candidatePicker(state, actions) {
  if (state.candidates.length < 2) return null;
  return field('目前架構候選', select(Object.fromEntries(state.candidates.map((candidate) =>
    [candidate.architecture.candidateId, labelCandidate(candidate)])), state.active.architecture.candidateId, actions.selectCandidate));
}

function budgetNote(state) {
  const { budget } = state.draft;
  if (budget.amount === null) return null;
  const { cost } = state.active;
  const amount = budget.scope === 'annualized-monthly' ? cost.averageMonthlyUSD :
    budget.scope === 'monthly-recurring' ? (budget.includeTax ? cost.taxedMonthlyUSD : cost.totalMonthlyUSD) : null;
  const eligible = cost.architectureStatus === 'feasible' && cost.costStatus === 'complete' && cost.trust === 'verified' &&
    !budget.includeOps && !(budget.includeTax && budget.scope !== 'monthly-recurring') && amount !== null;
  const target = budget.currency === 'USD' ? amount : amount * Number(state.options.fx.usdToTwd);
  const prefix = `${budget.hardLimit ? '硬性預算' : '預算'} ${budget.currency} ${number(budget.amount)}`;
  return notice(eligible ? `${prefix} · ${target <= budget.amount ? '符合預算' : '超出預算'}` :
    `${prefix} · 目前無法判定是否符合，請確認費用範圍、價格及可用性。`, eligible ? '' : 'warning');
}

function serviceCards(architecture, catalog, cost) {
  return h('div', { class: 'resource-grid' }, architecture.nodes.map((node) => {
    const entry = catalog?.services.find(({ serviceId }) => serviceId === node.serviceId);
    const itemCost = cost.lineItems.filter(({ nodeId }) => nodeId === node.nodeId);
    const alternatives = node.alternatives.map((id) => catalog?.capabilities.find(({ capabilityId }) => capabilityId === id)?.name ?? id);
    return h('article', { class: 'card service-card stack-tight', id: `node-${node.nodeId}`, tabIndex: -1 },
      h('div', { class: 'tags' }, tag(node.necessity, node.necessity === 'required' ? '必要' : '已選'),
        itemCost.some((item) => item.status === 'missing') && tag('missing')),
      h('h3', {}, node.serviceName), h('p', { class: 'small' }, node.description), h('p', { class: 'small' }, node.reason),
      h('details', {}, h('summary', {}, '計價與替代'),
        rows([['功能', node.name], ['相依', node.dependencies.map((id) =>
          architecture.nodes.find(({ nodeId }) => nodeId === id)?.name ?? id).join('、') || '無'],
        ['費項', node.meters.map(({ name, unit }) => `${name} · ${unit}`).join('、')],
        ['替代', alternatives.join('、') || '須依需求確認'], ['常見額外費用', node.hiddenCosts.join('、')],
        ['規則', node.ruleIds.join('、') || '範本核心'], ['地區', node.regionId], ['SKU', node.skuKey ?? '未對應']]),
        entry && h('p', {}, external('官方文件', entry.docsUrl))));
  }));
}

export function renderArchitecture(state, actions) {
  if (!state.active || state.active.architecture.mode === 'manual') return [heading('架構設計'), noArchitecture(state)];
  const { architecture, cost } = state.active;
  return [
    heading('架構設計', labelCandidate(state.active),
      h('div', { class: 'actions no-print' }, link('修改需求', '/planner/step/7'), link('查看成本', '/calculator', 'primary', 'arrow'))),
    h('div', { class: 'stack' },
      candidatePicker(state, actions),
      state.pinned && notice('目前以存檔快照重新計算。若要使用目前目錄，請回到需求精靈重新生成。'),
      h('div', { class: 'wizard-layout' },
        panel('架構與資料流', renderDiagram(architecture, (id) => {
          const node = document.getElementById(`node-${id}`);
          node?.focus({ preventScroll: true });
          node?.scrollIntoView({ block: 'nearest' });
        }), h('div', { class: 'actions' }, button('下載 SVG', () =>
          downloadText('architecture.svg', makeSVG(architecture), 'image/svg+xml'), 'compact', 'layers'))),
        panel('成本摘要', costSummary(cost, state.options), budgetNote(state))),
      panel('待確認條件', h('ul', {}, [...architecture.blockers, ...architecture.warnings].map((warning) => h('li', {}, warning)))),
      h('section', { class: 'stack' }, h('h2', {}, '服務清單'), serviceCards(architecture, state.catalog, cost)),
      education(state),
      h('div', { class: 'actions' }, link('比較方案', '/compare'), link('建立報告', '/report', 'primary', 'report'))),
  ];
}

function meterSource(item, expanded) {
  const price = item.price;
  if (!price) return item.missingReason ?? '沒有費率';
  const rate = price.rateModel === 'linear' ? `USD ${price.rate} / ${number(price.unitQuantity)} ${price.unit}` :
    price.tiers.length ? price.tiers.map((tier) =>
      `${number(tier.lower)}–${tier.upper === null ? '以上' : number(tier.upper)} · USD ${tier.rate} / ${tier.unitQuantity} ${price.unit}`).join('；') :
      price.rateModel === 'fixed' ? `固定 USD ${price.fixedFee?.amount}` : price.rateModel;
  return h('details', { open: expanded }, h('summary', {}, `${rate}`),
    rows([['供應商／地區', `${price.providerId} · ${price.regionId}`], ['SKU', price.providerSkuId],
      ['計費用量', item.billableUsage == null ? '未知' : `${number(item.billableUsage)} ${item.unit}`],
      ['價格起日', price.effectiveFrom ?? '未指定'], ['費率核對日', dateLabel(price.verifiedAt)],
      ['來源', price.source.url ? external('官方價格', price.source.url) : price.source.notes],
      ['缺項', item.missingReason ?? '無']]));
}

function costTable(cost, options, edit, wide = true, expanded = false) {
  return table(['費用項目', '用量', '費率與來源', '週期', '估計費用', '狀態', ...(edit ? ['操作'] : [])],
    cost.lineItems.map((item) => [
      h('div', {}, h('strong', {}, item.title), h('div', { class: 'small muted' }, `${item.meterId} · ${item.necessity === 'required' ? '必要' : '選配'}`)),
      `${number(item.quantity)} ${item.unit}`, meterSource(item, expanded), PERIODS[item.period],
      money(item.amountUSD, options),
      h('div', { class: 'tags' }, tag(item.status), item.modified && item.status !== 'user' && tag('user'), item.stale && tag('stale')),
      ...(edit ? [edit(item)] : []),
    ]), wide, '成本逐項明細');
}

function manualForm(state, item, actions) {
  const custom = !item || item.lineId.startsWith('custom-');
  const previous = state.overrides.find(({ lineId }) => lineId === item?.lineId);
  const oldCustom = state.custom.find(({ lineId }) => lineId === item?.lineId);
  const errors = h('div', { role: 'alert' });
  return h('form', { class: 'stack', on: { submit: (event) => {
    event.preventDefault();
    try {
      const data = new FormData(event.target);
      const quantity = data.get('quantity') === '' ? null : Number(data.get('quantity'));
      const rate = data.get('rate') === '' ? null : data.get('rate');
      if ((quantity !== null && !isNumber(quantity)) || (rate !== null && !isDecimal(rate))) {
        throw new Error('請輸入非負有限用量及美元費率，費率使用一般十進位數字。');
      }
      const now = new Date().toISOString();
      if (custom) {
        const next = { lineId: oldCustom?.lineId ?? `custom-${crypto.randomUUID()}`, title: data.get('title').trim(),
          unit: data.get('unit'), unitQuantity: Number(data.get('unitQuantity')), quantity, rate, period: data.get('period'),
          createdAt: oldCustom?.createdAt ?? now };
        dispatch({ type: 'ADJUST', custom: [...state.custom.filter(({ lineId }) => lineId !== next.lineId), next] });
      } else {
        if (quantity === null && rate === null) throw new Error('請提供覆寫值，或使用還原。');
        const original = state.active.usage.usageLines.find(({ lineId }) => lineId === item.lineId);
        const baseline = state.pricingCatalog.prices.find((price) => price.skuKey === item.skuKey &&
          price.meterId === item.meterId && price.regionId === item.regionId && price.period === item.period);
        const next = { lineId: item.lineId, quantity, rate, previousQuantity: original?.quantity ?? null,
          previousRate: baseline?.rate ?? null, reason: data.get('reason').trim(), changedAt: now };
        dispatch({ type: 'ADJUST', overrides: [...state.overrides.filter(({ lineId }) => lineId !== next.lineId), next] });
      }
      actions.toast('費用已重新計算。');
    } catch (error) {
      errors.replaceChildren(notice(error.message, 'error'));
    }
  } } },
  h('div', { class: 'form-grid' },
    custom && field('費項名稱', h('input', { name: 'title', required: true, maxLength: 80, value: oldCustom?.title ?? '' })),
    custom && field('單位', select({ gb: 'GB', 'gib-month': 'GiB-month', 'gb-month': 'GB-month', 'instance-hour': 'instance-hour',
      request: 'request', month: '月', year: '年', item: '次' }, oldCustom?.unit ?? 'item', null, { name: 'unit' })),
    custom && field('計價單位量', h('input', { name: 'unitQuantity', type: 'number', required: true, min: .000001,
      max: 1e12, step: 'any', value: oldCustom?.unitQuantity ?? 1 })),
    custom && field('計價週期', select(PERIODS, oldCustom?.period ?? 'monthly', null, { name: 'period' })),
    field(custom ? '用量' : '覆寫用量', h('input', { name: 'quantity', type: 'number', min: 0, step: 'any',
      value: oldCustom?.quantity ?? previous?.quantity ?? '', placeholder: custom ? '未知' : '使用推導用量' })),
    field(custom ? '單位費率（USD）' : '覆寫費率（USD，線性）',
      h('input', { name: 'rate', inputMode: 'decimal', value: oldCustom?.rate ?? previous?.rate ?? '', maxLength: 32,
        placeholder: custom ? '未知' : '使用目錄費率' })),
    !custom && field('修改理由', h('input', { name: 'reason', required: true, maxLength: 160, value: previous?.reason ?? '' }))),
  errors, h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'button primary compact' }, item ? '儲存變更' : '加入費項'),
    item && custom && button('移除費項', () => dispatch({ type: 'ADJUST',
      custom: state.custom.filter(({ lineId }) => lineId !== item.lineId) }), 'compact danger'),
    previous && button('還原目錄值', () => dispatch({ type: 'ADJUST',
      overrides: state.overrides.filter(({ lineId }) => lineId !== item.lineId) }), 'compact')));
}

export function renderCalculator(state, actions) {
  if (!state.active) return [
    heading('成本試算', '逐項輸入用量與費率，或使用需求精靈帶入架構。'),
    panel(state.calculationStatus === 'dirty' ? '草稿待重算' : '開始自訂試算',
      h('p', {}, '試算支援每月、年度與一次性費用。留空的費率或用量會保留為未計。'),
      h('div', { class: 'actions' }, button('建立自訂試算', () => actions.guard(() => dispatch({ type: 'MANUAL' })), 'primary', 'calculator'),
        link('開啟需求精靈', '/planner', '', 'compass'))),
  ];
  const { cost } = state.active;
  const editing = h('div', {});
  const edit = (item) => button('編輯', () => {
    editing.replaceChildren(panel(item.title, manualForm(state, item, actions)));
    editing.querySelector('input')?.focus();
    editing.scrollIntoView({ block: 'nearest' });
  }, 'compact');
  return [
    heading('成本試算', '逐項核對用量、美元費率、費用週期及來源。',
      h('div', { class: 'actions' }, button('下載 CSV', () => downloadText('cost-report.csv', makeCSV(cost), 'text/csv;charset=utf-8'), '', 'report'),
        link('開啟報告', '/report', 'primary', 'arrow'))),
    h('div', { class: 'stack' }, candidatePicker(state, actions), panel('費用摘要', costSummary(cost, state.options), budgetNote(state)),
      panel('費用明細', cost.lineItems.length ? costTable(cost, state.options, edit) : h('p', {}, '此方案還沒有自訂費項。')),
      editing, h('details', { open: cost.lineItems.length === 0 }, h('summary', {}, '加入自訂費項'), manualForm(state, null, actions))),
  ];
}

export function renderCompare(state, actions) {
  if (!state.active) return [heading('方案比較', '在相同需求下，檢視地區、託管責任與各項費用。'), noArchitecture(state)];
  const results = h('div', { class: 'stack' });
  const scopeChoice = { 'monthly-recurring': '每月經常費', 'annualized-monthly': '含年度費的月均', year1: '第一年（含一次性）' };
  const modeChoice = { all: '全部架構', ...Object.fromEntries(state.candidates.map(({ architecture }) => [architecture.mode, architecture.name])) };
  function renderGroups() {
    const scope = scopeField.querySelector('select').value;
    const mode = modeField.querySelector('select').value;
    comparisonScope = scope;
    comparisonMode = mode;
    const selected = state.candidates.filter(({ architecture }) => mode === 'all' || architecture.mode === mode);
    const { groups } = comparePlans(selected.map((entry) => ({ ...entry, options: state.options, workloadKey: JSON.stringify(state.draft) })), scope);
    results.replaceChildren(...groups.map(({ entries, rankable }) =>
      panel(entries[0].architecture.name, notice(rankable ? '同等群組，依所選費用週期排序。' :
        '依架構、地域與資料等級並列。可用性、價格或效能待核對的方案不進入排名。', rankable ? '' : 'warning'),
      h('div', { class: 'card-grid' }, entries.map(({ architecture, cost, amountUSD, reasons }) =>
        h('article', { class: 'card stack-tight' }, h('h3', {}, PROVIDERS[architecture.providerId] ?? architecture.providerId),
          h('p', { class: 'small' }, `${architecture.location} · ${architecture.regionId}`), costTags(cost),
          h('strong', {}, money(amountUSD, state.options)),
          h('p', { class: 'small' }, `已知月費 ${money(cost.knownRecurringSubtotal, state.options)} · ${cost.priceCatalogVersion}`),
          reasons.length > 0 && h('p', { class: 'small' }, reasons.join('、')),
          h('details', {}, h('summary', {}, '逐項費用'), costTable(cost, state.options, null)),
          button('檢視架構', () => {
            if (actions.selectCandidate(architecture.candidateId)) {
              location.hash = architecture.mode === 'manual' ? '#/calculator' : '#/architecture';
            }
          }, 'ghost compact', 'arrow')))))));
  }
  const scopeField = field('比較期間', select(scopeChoice, comparisonScope, renderGroups));
  const modeField = field('架構模式', select(modeChoice, Object.hasOwn(modeChoice, comparisonMode) ? comparisonMode : 'all', renderGroups));
  renderGroups();
  return [heading('方案比較', '按相同需求、地區條件、託管模式與資料信任等級比較。'),
    h('div', { class: 'stack' }, panel('比較條件', h('div', { class: 'form-grid' }, scopeField, modeField)),
      results, state.rejected.length > 0 && panel('不符合條件的候選', h('ul', {}, state.rejected.map((item) =>
        h('li', {}, `${item.providerId} · ${item.reason ?? item.blockers.join(' ')}`)))), education(state))];
}

export function renderReport(state, actions) {
  if (!state.active) return [heading('方案報告'), empty('尚無可列印結果', '先生成一份架構或自訂試算。')];
  const { architecture, cost } = state.active;
  const r = state.draft;
  return [
    heading(state.title === '未命名方案' ? '方案報告' : state.title, labelCandidate(state.active),
      h('div', { class: 'actions no-print' }, button('下載 JSON', actions.exportActive, '', 'report'),
        button('列印 / PDF', () => window.print(), 'primary', 'report'))),
    h('div', { class: 'stack' }, notice('費用僅供規劃，實際帳單取決於地區、帳號、用量、匯率、稅及服務條款。教育示範費率為測試假設。', 'warning'),
      panel('需求與假設', rows([['專案用途', PROJECT_TYPES[r.projectType]], ['技術', r.stack.map((item) => STACKS[item]).join('、')],
        ['可用性目標', AVAILABILITY[r.availability]], ['引擎版本', cost.engineVersion], ['目錄版本', cost.priceCatalogVersion],
        ['資料日期', state.pricingCatalog?.publishedAt ? dateLabel(state.pricingCatalog.publishedAt) : '見方案價格快照'],
        ['計價模式', '隨需 · 未稅']]),
      h('details', { open: true }, h('summary', {}, '用量與來源'), table(['用量項目', '數值', '來源'],
        Object.entries(WORKLOAD).map(([key, { label }]) => [label, number(r[key]), r[key] === null ? '未知' :
          ({ user: '使用者', measured: '量測', derived: '推導', default: '預設／示範' })[state.provenance[key] ?? 'default']])))),
      architecture.mode !== 'manual' && panel('架構與資料流', renderDiagram(architecture), h('ul', {}, architecture.nodes.map((node) =>
        h('li', {}, `${node.serviceName} · ${node.reason}`)))),
      panel('成本與費用明細', costSummary(cost, state.options), budgetNote(state), costTable(cost, state.options, null, false, true)),
      panel('風險與待確認項目', h('ul', {}, [...architecture.blockers, ...architecture.warnings,
        ...cost.exclusions.map(({ lineId, missingReason }) => `${lineId} · ${missingReason}`)].map((warning) => h('li', {}, warning)))),
      h('div', { class: 'actions no-print' }, link('管理本機方案', '/plans', 'primary', 'folder'))),
  ];
}
