import { intlLocale } from '../i18n.js';

const PATHS = {
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zm6 11v-7h6v7',
  compass: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0zM16 8l-2 6-6 2 2-6 6-2z',
  layers: 'm12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5',
  calculator: 'M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 5h8m-8 5h.01m4 0h.01m4 0h.01m-8 4h.01m4 0h.01m4 0h.01',
  compare: 'M3 6h14m-4-4 4 4-4 4M21 18H7m4-4-4 4 4 4',
  map: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 0 1 16 0zm-5 0a3 3 0 1 0-6 0 3 3 0 0 0 6 0z',
  book: 'M12 6a7 7 0 0 0-9-1v14a7 7 0 0 1 9 1m0-14a7 7 0 0 1 9-1v14a7 7 0 0 0-9 1zm0 0v14',
  folder: 'M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  report: 'M6 3h8l4 4v13H6zm8 0v5h4m-9 4h6m-6 4h6',
  settings: 'M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6',
  arrow: 'M3 12h17m-6-6 6 6-6 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  info: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0zm-10 4v-4m0-4h.01',
  flask: 'M9 3h6m-5 0v7l-5 8a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-8V3m-6 12h8',
  site: 'M4 5h16a1 1 0 0 1 1 1v13H3V6a1 1 0 0 1 1-1zm-1 5h18M6 7.5h.01m3 0h.01',
  people: 'M15 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm3 12H6v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4zM4 19H2v-1a4 4 0 0 1 4-4m14 5h2v-1a4 4 0 0 0-4-4',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6m-2-15-4 18',
  cloud: 'M7 18a5 5 0 0 1-.4-10 6 6 0 0 1 11.5 1 4.5 4.5 0 0 1-.6 9z',
  shield: 'm12 3 8 3v5c0 5-5 9-8 10-3-1-8-5-8-10V6zm-3 9 2 2 4-4',
};

export function svg(tag, attributes = {}, text) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text !== undefined) element.textContent = text;
  return element;
}

export function icon(name, size = 18) {
  const element = svg('svg', { class: 'icon', width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true',
    fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  element.append(svg('path', { d: PATHS[name] ?? PATHS.info }));
  return element;
}

export function h(tag, attrs = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') element.className = value;
    else if (key === 'on') {
      for (const [event, handler] of Object.entries(value)) element.addEventListener(event, handler);
    } else if (key in element && !key.startsWith('aria-')) element[key] = value;
    else element.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child !== null && child !== undefined && child !== false) element.append(child instanceof Node ? child : String(child));
  }
  if (tag === 'select' && attrs.value !== undefined) element.value = attrs.value;
  return element;
}

export const button = (label, action, kind = '', iconName, attrs = {}) => h('button', {
  type: 'button', class: `button ${kind}`.trim(), ...attrs, on: { click: action },
}, iconName && icon(iconName, 16), label);

export const link = (label, path, kind = '', iconName) => h('a', {
  href: `#${path}`, class: `button ${kind}`.trim(),
}, iconName && icon(iconName, 16), label);

export const external = (title, url) => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' },
  title, ' ', h('small', {}, new URL(url).hostname));

const STATUS = {
  demo: '教育示範', user: '手動估算', verified: '已核對', missing: '未計', inapplicable: '不適用',
  complete: '費用齊全', partial: '部分估算', pending: '待確認可用性', blocked: '不符合', feasible: '可行',
  stale: '歷史估算', manual: '自訂',
};
export const tag = (status, label = STATUS[status] ?? status) => h('span', { class: `tag ${status}` }, label);
export const notice = (message, type = '', attrs = {}) => h('div', { class: `notice ${type}`.trim(), ...attrs },
  icon('info', 16), h('p', {}, message));
export const heading = (title, description, actions) => h('div', { class: 'page-head' },
  h('div', {}, h('h1', {}, title), description && h('p', {}, description)), actions);
export const panel = (title, ...items) => h('section', { class: 'panel stack' }, title && h('h2', {}, title), items);
export const empty = (title, description) => panel(title, h('p', {}, description), h('div', { class: 'actions' },
  link('開始規劃', '/planner', 'primary', 'compass'), link('自訂試算', '/calculator', '', 'calculator')));
export const money = (amount, options) => amount === null || amount === undefined ? '待補資料' :
  new Intl.NumberFormat(intlLocale(), { style: 'currency', currency: options.currency, currencyDisplay: 'code',
    maximumFractionDigits: options.currency === 'TWD' ? 0 : 2,
  }).format(options.currency === 'TWD' ? amount * Number(options.fx.usdToTwd) : amount);
export const number = (value) => value == null ? '未知' : new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 6 }).format(value);
export const rows = (entries) => h('dl', { class: 'data-list' },
  entries.map(([key, value]) => [h('dt', {}, key), h('dd', {}, value)]));
export function table(headers, entries, wide = false, label = '資料明細') {
  return h('div', { class: 'table-scroll', tabIndex: 0, role: 'region', 'aria-label': label },
    h('table', { class: wide ? 'wide-table' : '' }, h('thead', {}, h('tr', {}, headers.map((label) => h('th', { scope: 'col' }, label)))),
      h('tbody', {}, entries.map((entry) => h('tr', {}, entry.map((cell) => h('td', {}, cell)))))));
}

export function field(label, control, hint) {
  return h('label', { class: 'field' }, h('span', {}, label), control, hint && h('small', {}, hint));
}
export function select(choices, value, change, attrs = {}) {
  return h('select', { value: String(value), ...attrs, on: change ? { change: (event) => change(event.target.value) } : null },
    Object.entries(choices).map(([key, label]) => h('option', { value: key }, label)));
}
export function check(label, checked, change) {
  return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked, on: {
    change: (event) => change(event.target.checked),
  } }), label);
}
