import { educationalAlternatives } from '../core/candidates.js';
import { COUNTRIES } from '../core/validate.js';
import { button, external, field, h, heading, link, money, notice, panel, rows, select, table, tag } from './dom.js';

export function education(state) {
  if (!state.catalog) return null;
  const alternatives = educationalAlternatives(state.draft, state.catalog);
  if (!alternatives.length) return null;
  return panel('靜態託管的教育用途選項',
    notice('請核對商用資格、流量／請求配額、超量、續期與信用卡要求。GitHub Pages 的用途限制涵蓋電商交易與商業 SaaS。', 'warning'),
    table(['平台', '資格與限制', '官方來源'], alternatives.map((provider) => [
      provider.name, h('div', { class: 'stack-tight' }, tag('pending'), h('p', {}, provider.reason)),
      h('div', { class: 'stack-tight' }, external('服務文件', provider.docsUrl), h('br'), external('服務條款', provider.termsUrl)),
    ])));
}

function loadNotice(state, actions) {
  return state.catalogStatus === 'error' ? panel('資料目錄載入失敗', notice(state.catalogError, 'error'),
    button('重新載入', actions.refresh, 'primary')) : panel('載入資料目錄中', h('p', {}, '載入地區與服務資料。'));
}

export function renderRegions(state, actions) {
  const title = heading('雲端區域', '以地域尋找規劃候選，檢視服務可用性、資料駐留和價格覆蓋。');
  if (!state.catalog) return [title, loadNotice(state, actions)];
  const { catalog } = state;
  const regionList = h('div', { class: 'stack' });
  const names = Object.fromEntries(catalog.providers.map(({ providerId, name }) => [providerId, name]));
  const regions = [...catalog.regions].sort((a, b) => Number(b.countryCode === 'TW') - Number(a.countryCode === 'TW'));
  function filter() {
    const normalized = query.value.trim().toLowerCase();
    const provider = providerField.querySelector('select').value;
    const country = countryField.querySelector('select').value;
    const items = regions.filter((item) => (!provider || provider === item.providerId) && (!country || country === item.countryCode) &&
      `${names[item.providerId]} ${item.regionId} ${item.location} ${COUNTRIES[item.countryCode]}`.toLowerCase().includes(normalized));
    regionList.replaceChildren(items.length ? table(['供應商', '位置／區域 ID', '可用狀態', '已知每月小計', '延遲／來源'], items.map((item) => {
      const candidate = state.candidates.find(({ architecture }) => architecture.providerId === item.providerId &&
        architecture.regionId === item.regionId && architecture.mode === state.active?.architecture.mode &&
        architecture.nodes.find(({ capabilityId }) => capabilityId === 'virtual-machine')?.specs?.vcpu ===
          state.active?.architecture.nodes.find(({ capabilityId }) => capabilityId === 'virtual-machine')?.specs?.vcpu);
      return [
        names[item.providerId],
        h('div', {}, h('strong', {}, item.location), h('div', { class: 'mono small muted' }, item.regionId)),
        tag(item.availabilityStatus === 'restricted' ? 'blocked' : 'pending', item.availabilityStatus === 'restricted' ? '區域受限' : '服務／SKU 待查'),
        candidate ? h('div', {}, money(candidate.cost.knownRecurringSubtotal, state.options), h('br'), tag(candidate.cost.trust)) : '未建立同規格估算',
        h('div', {}, h('span', { class: 'muted' }, 'RTT 未量測'), h('br'), external('官方區域文件', item.source)),
      ];
    }), true, '雲端區域比較') : notice('找不到符合查詢與篩選條件的區域。'));
  }
  const query = h('input', { type: 'search', placeholder: '例如 ap-east-2 或台灣', on: { input: filter } });
  const providerField = field('公有雲', select({ '': '全部供應商', ...Object.fromEntries(catalog.providers
    .filter(({ type }) => type === 'public-cloud').map(({ providerId, name }) => [providerId, name])) }, '', filter));
  const countryField = field('地域', select({ '': '所有地域', ...COUNTRIES }, '', filter));
  filter();
  return [title, h('div', { class: 'stack' }, notice('此目錄的區域、個別 SKU、可用區數、帳號限制與延遲須向供應商確認。', 'warning'),
    panel('篩選區域', h('div', { class: 'form-grid' }, field('區域名稱或 ID', query), providerField, countryField),
      h('div', { class: 'actions' }, button('清除篩選', () => {
        query.value = ''; providerField.querySelector('select').value = ''; countryField.querySelector('select').value = ''; filter();
      }, 'compact'), link('設定需求地域', '/planner/step/4', 'compact'))),
    regionList)];
}

export function renderServices(state, actions) {
  const title = heading('服務百科', '依功能查閱三雲服務對照、計價單位、用途與相關官方文件。');
  if (!state.catalog) return [title, loadNotice(state, actions)];
  const { catalog } = state;
  const results = h('div', { class: 'resource-grid' });
  function filter() {
    const text = query.value.trim().toLowerCase();
    const provider = providerField.querySelector('select').value;
    const capabilityId = categoryField.querySelector('select').value;
    const items = catalog.services.filter((item) => {
      const capability = catalog.capabilities.find(({ capabilityId }) => capabilityId === item.capabilityId);
      return (!provider || item.providerId === provider) && (!capabilityId || item.capabilityId === capabilityId) &&
        `${item.name} ${capability.name} ${capability.description} ${item.serviceId}`.toLowerCase().includes(text);
    });
    results.replaceChildren(...items.map((item) => {
      const capability = catalog.capabilities.find(({ capabilityId }) => capabilityId === item.capabilityId);
      const provider = catalog.providers.find(({ providerId }) => providerId === item.providerId);
      return h('article', { class: 'card stack-tight' }, h('div', { class: 'tags' }, tag(provider.providerId, provider.name),
        tag('pending', '驗證待補')), h('h3', {}, item.name), h('p', { class: 'small' }, capability.description),
        h('details', {}, h('summary', {}, '用途與計價資料'), rows([
          ['功能', capability.name], ['何時需要', capability.requiredWhen], ['何時省略', capability.omitWhen],
          ['計價單位', capability.meters.map(({ name, unit, unitQuantity }) => `${name} / ${unitQuantity} ${unit}`).join('、')],
          ['額外費用', capability.hiddenCosts.join('、')], ['替代功能', capability.alternatives.map((id) =>
            catalog.capabilities.find(({ capabilityId }) => capabilityId === id)?.name ?? id).join('、') || '依需求核對'],
          ['價格與資格', '百科功能對照。個別區域、SKU、費率與免費資格須核對。'],
        ]), h('p', {}, external('供應商價目', item.pricingUrl))),
        h('p', {}, external('官方文件', item.docsUrl)));
    }));
    if (!items.length) results.append(notice('沒有符合條件的服務。'));
  }
  const query = h('input', { type: 'search', placeholder: '例如 RDS、容器、物件儲存', on: { input: filter } });
  const providerField = field('供應商', select({ '': '全部供應商', ...Object.fromEntries(catalog.providers
    .map(({ providerId, name }) => [providerId, name])) }, '', filter));
  const categoryField = field('功能類別', select({ '': '所有功能', ...Object.fromEntries(catalog.capabilities
    .map(({ capabilityId, name }) => [capabilityId, name])) }, '', filter));
  filter();
  return [title, h('div', { class: 'stack' }, panel('篩選服務', h('div', { class: 'form-grid' },
    field('搜尋服務', query), providerField, categoryField),
  button('清除篩選', () => {
    query.value = ''; providerField.querySelector('select').value = ''; categoryField.querySelector('select').value = ''; filter();
  }, 'compact')), results)];
}
