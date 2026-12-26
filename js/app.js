import { NAVIGATION, navigate, parseRoute } from './router.js';
import { dispatch, getState, refreshCatalog, subscribe } from './state.js';
import { downloadText, makeJSON } from './infra/export.js';
import { restorePlan, snapshotPlan } from './infra/plan.js';
import { h, icon, notice } from './ui/dom.js';
import { getLocale, observe, onLocaleChange, restoreTree, setLocale, t, translateTree } from './i18n.js';
import { renderHome, renderWizard } from './ui/wizard.js';
import { renderArchitecture, renderCalculator, renderCompare, renderReport } from './ui/results.js';
import { renderRegions, renderServices } from './ui/resources.js';
import { renderPlans, renderSettings, savedPlans } from './ui/plans.js';

const byId = (id) => document.getElementById(id);
const main = byId('main-content');
const sidebar = byId('sidebar');
const menu = byId('menu');
const toastNode = byId('toast');
let toastTimer;
let saved = savedPlans();

const views = { '/': renderHome, '/planner': renderWizard, '/architecture': renderArchitecture, '/calculator': renderCalculator,
  '/compare': renderCompare, '/regions': renderRegions, '/services': renderServices, '/report': renderReport,
  '/plans': renderPlans, '/settings': renderSettings };

function toast(message) {
  clearTimeout(toastTimer);
  toastNode.textContent = message;
  toastNode.hidden = false;
  toastTimer = setTimeout(() => { toastNode.hidden = true; }, 7000);
}

function guard(action) {
  try { return action(); } catch (error) { toast(error.message); return false; }
}

function showMenu(visible) {
  sidebar.classList.toggle('open', visible);
  menu.setAttribute('aria-expanded', String(visible));
  menu.setAttribute('aria-label', t(visible ? '關閉導覽' : '開啟導覽'));
}

function open(raw, isSaved = true) {
  if (getState().dirty && !confirm(t('目前草稿尚未儲存，確定開啟其他方案？'))) return;
  guard(() => {
    const restored = restorePlan(raw);
    dispatch({ type: 'RESTORE', restored, saved: isSaved });
    navigate(raw.architecture.mode === 'manual' ? '/calculator' : '/architecture');
    toast(t(isSaved ? '已開啟本機方案，並以快照重算。' : '已開啟匯入的方案，尚可另存到本機。'));
  });
}

const actions = {
  toast, guard, icon, open,
  async refresh() {
    const catalog = await refreshCatalog();
    if (catalog) toast(`已載入資料目錄 ${catalog.catalogVersion}。`);
    else if (getState().catalogStatus === 'error') toast(getState().catalogError);
  },
  applyPreset(preset) {
    if (getState().dirty && !confirm(t('套用範本會替換目前草稿。確定套用？'))) return;
    dispatch({ type: 'PRESET', preset });
    navigate('/planner/step/1');
  },
  newPlan() {
    if (getState().dirty && !confirm(t('目前草稿尚未儲存，確定建立新方案？'))) return;
    dispatch({ type: 'NEW' });
    navigate('/planner/step/1');
  },
  selectCandidate(id) {
    const state = getState();
    if (id === state.active?.architecture.candidateId) return true;
    if ((state.overrides.length || state.custom.length) &&
      !confirm(t('此架構有自訂用量或費項。切換候選會移除本次試算中的自訂內容，確定切換？'))) {
      render(state);
      return false;
    }
    return guard(() => { dispatch({ type: 'SELECT', id }); return true; });
  },
  exportActive() {
    const state = getState();
    if (!state.active) return;
    guard(() => {
      const raw = snapshotPlan(state, state.title, new Date().toISOString(), state.activePlanId ?? undefined);
      restorePlan(raw);
      downloadText('clouddeploy-plan.json', makeJSON(raw), 'application/json');
    });
  },
  update(message) {
    saved = savedPlans();
    render(getState());
    toast(message);
  },
};

function render(state, reason) {
  if (reason === 'SAVED' || reason === 'UNLINK') saved = savedPlans();
  if (reason === 'CATALOG' && state.route.page === '/planner' && main.querySelector('form')?.contains(document.activeElement)) {
    renderShell(state);
    return;
  }
  renderShell(state);
  const pageOptions = { ...actions, saved, latest: saved.ok ? saved.value[0] : null };
  try {
    main.replaceChildren(...views[state.route.page](state, pageOptions).flat(Infinity).filter(Boolean));
  } catch (error) {
    main.replaceChildren(h('h1', {}, '頁面無法顯示'), notice(error.message, 'error'));
    console.error(error);
  }
  if (reason === 'ROUTE') {
    main.focus({ preventScroll: true });
    scrollTo(0, 0);
  }
}

function renderShell(state) {
  const page = state.route.page;
  const label = NAVIGATION.flatMap(({ items }) => items).find(([path]) => path === page)?.[1];
  byId('toolbar-context').textContent = page === '/' ? '架站規劃工作區' : label;
  byId('toolbar-currency').value = state.options.currency;
  byId('navigation').replaceChildren(...NAVIGATION.map(({ title, items }) => h('div', { class: 'nav-group' },
    h('p', { class: 'nav-title' }, title),
    items.map(([path, label, glyph]) => h('a', { href: `#${path}`, class: 'nav-link', 'aria-current': page === path ? 'page' : null,
      on: { click: () => showMenu(false) } }, icon(glyph, 17), label)))));
  byId('sidebar-status').replaceChildren(h('strong', {}, icon('flask', 15), '教育示範資料'),
    state.catalog?.publishedAt ? h('div', {}, `快照日期 ${state.catalog.publishedAt}`) : h('div', {}, '價格與可用性待核對'));
  byId('footer').replaceChildren(h('div', { class: 'footer-inner' },
    h('span', {}, 'CloudDeploy Planner · 瀏覽器內計算'),
    h('span', {}, '教育示範資料 · 實際費率依供應商與用量')));
  document.title = page === '/' ? 'CloudDeploy Planner' : `${t(label)} · CloudDeploy Planner`;
}

function setRoute() {
  const route = parseRoute(location.hash);
  if (!route.valid) history.replaceState(null, '', '#/');
  showMenu(false);
  dispatch({ type: 'ROUTE', route });
}

menu.append(icon('menu'));
menu.addEventListener('click', () => showMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.querySelector('.skip').addEventListener('click', (event) => {
  event.preventDefault();
  main.focus();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && sidebar.classList.contains('open')) {
    showMenu(false);
    menu.focus();
  }
});
function applyLocale(locale) {
  document.documentElement.lang = locale;
  byId('toolbar-locale').value = locale;
  for (const root of [document.head, document.body]) {
    if (locale === 'en') translateTree(root);
    else restoreTree(root);
  }
}

byId('toolbar-locale').addEventListener('change', (event) => setLocale(event.target.value));
onLocaleChange((locale) => {
  applyLocale(locale);
  render(getState());
});
applyLocale(getLocale());
observe(document.body);
byId('toolbar-currency').addEventListener('change', (event) => guard(() =>
  dispatch({ type: 'OPTIONS', options: { ...getState().options, currency: event.target.value } })));
window.addEventListener('hashchange', setRoute);
subscribe(render);
setRoute();
refreshCatalog();
