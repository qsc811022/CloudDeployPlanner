import { dispatch } from '../state.js';
import { downloadText, makeJSON } from '../infra/export.js';
import { readPlanJSON, restorePlan, snapshotPlan } from '../infra/plan.js';
import { storage } from '../infra/storage.js';
import { isDecimal, validateOptions } from '../core/validate.js';
import { button, field, h, heading, link, notice, panel, rows, select, tag } from './dom.js';
import { getLocale, intlLocale, LOCALES, setLocale, t } from '../i18n.js';

const formatDate = (value) => new Intl.DateTimeFormat(intlLocale(), { timeZone: 'Asia/Taipei', dateStyle: 'medium', timeStyle: 'short' })
  .format(new Date(value));

export function savedPlans() {
  const read = storage.listPlans();
  if (!read.ok) return read;
  const plans = [];
  let invalid = 0;
  for (const raw of read.value) {
    try { plans.push(restorePlan(raw).raw); }
    catch { invalid += 1; }
  }
  return { ok: true, value: plans.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), invalid };
}

function saveFailure(result, raw, errors) {
  errors.replaceChildren(notice(`本機保存失敗。可下載 JSON 保留方案。${result.error ? ` ${result.error}` : ''}`, 'error'),
    button('下載 JSON', () => downloadText('clouddeploy-plan.json', makeJSON(raw), 'application/json'), 'compact'));
}

export function renderPlans(state, actions) {
  const list = actions.saved;
  const feedback = h('div', { class: 'stack-tight', role: 'status' });
  const imported = h('div', { class: 'stack' });
  const updateTime = () => new Date().toISOString();
  const saveForm = state.active ? h('form', { class: 'stack', on: {
    submit: (event) => {
      event.preventDefault();
      actions.guard(() => {
        const title = new FormData(event.target).get('title').trim();
        if (!title) throw new Error('請輸入方案名稱。');
        const now = updateTime();
        const raw = snapshotPlan(state, title, now, state.activePlanId ?? undefined);
        restorePlan(raw);
        const result = storage.savePlan(raw);
        if (!result.ok) return saveFailure(result, raw, feedback);
        dispatch({ type: 'SAVED', plan: raw });
        actions.toast('本機方案已保存。');
      });
    },
  } },
  field('方案名稱', h('input', { name: 'title', maxLength: 80, required: true, value: t(state.title) })),
  h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'button primary' }, state.activePlanId ? '更新本機方案' : '保存目前方案'),
    button('下載目前 JSON', actions.exportActive, '', 'report'))) : h('p', {}, '生成架構或建立一份自訂試算後，即可保存目前結果。');

  const importInput = h('input', { type: 'file', accept: '.json,application/json', on: {
    change: async (event) => {
      feedback.replaceChildren();
      imported.replaceChildren();
      const file = event.target.files[0];
      if (!file) return;
      try {
        if (file.size > 5 * 1024 * 1024) throw new Error('檔案超過 5 MiB。');
        const restored = readPlanJSON(await file.text());
        imported.replaceChildren(...restored.map((entry) => h('div', { class: 'inline spread' },
          h('strong', {}, entry.raw.title), button('開啟匯入結果', () => actions.open(entry.raw, false), 'compact'))));
        feedback.replaceChildren(notice(`已驗證 ${restored.length} 個方案及價格快照。可挑選開啟，再手動保存在此裝置。`));
      } catch (error) {
        feedback.replaceChildren(notice(`匯入失敗。 ${error.message}`, 'error'));
      } finally {
        event.target.value = '';
      }
    },
  } });

  return [
    heading('我的方案', '在此瀏覽器保存、重開或分享可重算的方案。', button('新增方案', actions.newPlan, 'primary', 'folder')),
    h('div', { class: 'stack' },
      notice('方案只在您手動保存時寫入本機。請避免輸入憑證、私人主機資料或個資。'),
      panel('目前方案', saveForm),
      panel('已保存的方案',
        !list.ok && notice('此瀏覽器目前無法讀取本機儲存，可用 JSON 匯出與匯入。', 'warning'),
        list.ok && list.invalid > 0 && notice(`${list.invalid} 個本機檔案未通過完整性驗證。`, 'warning'),
        list.ok && list.value.length === 0 && h('p', {}, '目前沒有保存的方案。'),
        list.ok && list.value.length > 0 && list.value.map((plan) => h('article', { class: 'card stack-tight' },
          h('div', { class: 'inline spread' }, h('h3', {}, plan.title), tag(plan.mode === 'demo' ? 'demo' : 'user')),
          h('p', { class: 'small' }, `${plan.architecture.name} · ${formatDate(plan.updatedAt)} · ${plan.catalogVersion}`),
          h('div', { class: 'actions' },
            button('開啟', () => actions.open(plan), 'compact primary'),
            button('複製', () => {
              const now = updateTime();
              const copy = { ...plan, planId: crypto.randomUUID(), title: `${plan.title.slice(0, 72)}（副本）`, createdAt: now, updatedAt: now };
              const result = storage.savePlan(copy);
              if (!result.ok) saveFailure(result, copy, feedback);
              else actions.update('已建立方案副本。');
            }, 'compact'),
            button('下載', () => downloadText(`${plan.title.slice(0, 70)}.json`, makeJSON(plan), 'application/json'), 'compact'),
            button('刪除', () => {
              if (!confirm(t(`刪除本機方案「${plan.title}」？`))) return;
              const result = storage.removePlan(plan.planId);
              if (!result.ok) feedback.replaceChildren(notice(result.error, 'error'));
              else {
                if (state.activePlanId === plan.planId) dispatch({ type: 'UNLINK' });
                actions.update('已刪除本機方案。');
              }
            }, 'compact danger')))),
        list.ok && list.value.length > 0 && button('下載全部 JSON', () =>
          downloadText('clouddeploy-plans.json', makeJSON(list.value), 'application/json'), 'compact', 'report')),
      panel('匯入 JSON', h('p', { class: 'small' }, '單檔最多 5 MiB、20 個方案。匯入時會以快照重新計算。'),
        field('選擇方案檔案', importInput), imported), feedback,
    ),
  ];
}

export function renderSettings(state, actions) {
  const errors = h('div', { role: 'alert' });
  const o = state.options;
  const form = h('form', { class: 'stack', on: {
    submit: (event) => {
      event.preventDefault();
      try {
        const data = new FormData(event.target);
        const amount = data.get('fx');
        const fxAsOf = data.get('fxAsOf');
        if (!isDecimal(amount) || Number(amount) === 0) throw new Error('匯率必須是正數。');
        const options = validateOptions({
          ...o, currency: data.get('currency'), asOf: data.get('asOf'), monthHours: Number(data.get('hours')),
          taxRate: data.get('tax') === '' ? null : Number(data.get('tax')) / 100,
          freshnessDays: Number(data.get('freshnessDays')),
          fx: { usdToTwd: amount, asOf: fxAsOf, source: amount === o.fx.usdToTwd && fxAsOf === o.fx.asOf ? o.fx.source : 'manual' },
        });
        if ([state.draft.vmHours, state.draft.dbHours, state.draft.containerHours].some((hours) => hours > options.monthHours)) {
          throw new Error('月份時數不能低於目前草稿的執行時數。');
        }
        dispatch({ type: 'OPTIONS', options, saveSettings: true });
        const result = storage.saveSettings(options);
        actions.toast(result.ok ? '設定已更新，並已保存於此瀏覽器。' : '已套用設定，瀏覽器未能保存設定。');
      } catch (error) {
        errors.replaceChildren(notice(error.message, 'error'));
      }
    },
  } }, h('div', { class: 'form-grid' },
    field('顯示幣別', select({ TWD: 'TWD', USD: 'USD' }, o.currency, null, { name: 'currency' })),
    field('USD → TWD 手動匯率', h('input', { name: 'fx', inputMode: 'decimal', required: true, value: o.fx.usdToTwd })),
    field('匯率日期', h('input', { name: 'fxAsOf', type: 'date', required: true, value: o.fx.asOf })),
    field('估價日期', h('input', { name: 'asOf', type: 'date', required: true, value: o.asOf })),
    field('月份計價時數', h('input', { name: 'hours', type: 'number', min: 1, max: 744, required: true, value: o.monthHours })),
    field('資料新鮮度（天）', h('input', { name: 'freshnessDays', type: 'number', min: 1, max: 3650, required: true, value: o.freshnessDays })),
    field('試算稅率 (%)', h('input', { name: 'tax', type: 'number', min: 0, max: 100, step: 'any', value: o.taxRate === null ? '' : o.taxRate * 100 }),
      '只對已知應稅的費項計算。')),
  errors, h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'button primary' }, '套用並儲存')));
  return [
    heading('設定', '調整顯示幣別、估價日期及本機偏好。'),
    h('div', { class: 'stack' }, panel('幣別、稅率與計價期間', form),
      panel('語言與資料目錄', rows([
        ['介面語言', h('span', { 'data-i18n-skip': '' }, select(LOCALES, getLocale(), setLocale, { 'aria-label': 'Language / 語言' }))],
        ['計價模式', '隨需 · USD 基準'],
        ['資料目錄版本', state.catalogVersion ?? '尚未載入'], ['示範資料日期', state.catalog?.publishedAt ?? '未知'],
        ['目前價格快照', state.pricingCatalog?.catalogVersion ?? '尚未計價'],
      ]), h('div', { class: 'actions' }, button('重新載入目錄', actions.refresh, 'compact'), link('檢視或覆寫費用', '/calculator', 'compact'))),
      panel('本機資料', h('p', {}, '可下載保存的方案，再移除此瀏覽器中的 CloudDeploy 資料。'),
        button('清除本機方案及設定', () => {
          if (!confirm(t('清除此瀏覽器中的所有 CloudDeploy 方案與偏好？'))) return;
          const result = storage.clearProjectData();
          if (result.ok) {
            dispatch({ type: 'RESET_SETTINGS' });
            actions.update('已清除本機方案及偏好。');
          } else actions.toast(result.error);
        }, 'danger'))),
  ];
}
