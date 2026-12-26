import { AVAILABILITY, COUNTRIES, FEATURES, MANAGEMENT, PROJECT_TYPES, STACKS, WORKLOAD, validateRequirements } from '../core/validate.js';
import { dispatch, generate, getState } from '../state.js';
import { navigate } from '../router.js';
import { isEnglish } from '../i18n.js';
import { button, check, empty, field, h, heading, link, money, notice, number, panel, rows, select, tag } from './dom.js';

const STEPS = [
  ['用途', '專案用途與技術', '選擇最接近的用途和技術堆疊，後續仍可調整。'],
  ['功能', '功能需求', '不確定的項目會保留為待確認。'],
  ['用量', '工作負載', '示範預設可調整。用量未知時請留空，已確認為零時填 0。'],
  ['地區', '區域與資料駐留', '選擇部署地區和供應商，區域內個別服務及 SKU 仍須確認。'],
  ['可靠性', '可靠性與安全', '用於描述目標與必要條件，供實際部署前核對。'],
  ['預算', '預算與維運', '可先略過預算。硬上限需要金額，未計費用保留為未知。'],
  ['確認', '確認需求', '確認限制與示範假設，接著生成方案候選。'],
];
const WORKLOAD_PRIMARY = ['pageviews', 'pageSizeMB', 'apiRequests', 'apiResponseKB', 'peakRps', 'avgDurationMs', 'storageGB'];
const WORKLOAD_MORE = ['storageReads', 'storageWrites', 'staticRequestCount', 'originTransferGB', 'vmCount', 'vmHours', 'diskGiB', 'dbGiB', 'dbHours', 'backupGB',
  'loggingGB', 'containerVcpu', 'containerRamGiB', 'containerHours'];
const SECURITY_FEATURES = ['waf', 'monitoring', 'audit', 'privateNetwork', 'backup'];
const CHOICES = { true: '需要', false: '不需要', null: '我不知道' };
const tri = (value) => value === 'null' ? null : value === 'true';
const PROVIDER_NAMES = { aws: 'AWS', gcp: 'Google Cloud', azure: 'Microsoft Azure' };
const STEP_FIELDS = [
  ['projectType', 'stack', 'purpose'],
  ['features', 'databaseEngine'],
  [...WORKLOAD_PRIMARY, ...WORKLOAD_MORE, 'apiIncludedInPages'],
  ['regionPreference', 'providers'],
  ['availability', 'downtimeAllowed', 'privateDatabase', 'rpoHours', 'rtoHours'],
  ['budget', 'management', 'familiarity', 'opsHours'],
];

function set(fieldName, value, subfield) {
  dispatch({ type: 'SET_FIELD', field: fieldName, value, subfield });
}

function numberField(key, value, onChange = (input) => set(key, input)) {
  const meta = WORKLOAD[key];
  return field(meta.label, h('input', { name: key, type: 'number', min: meta.min ?? 0, max: meta.max,
    step: meta.integer ? 1 : 'any', value: value ?? '', inputMode: meta.integer ? 'numeric' : 'decimal',
    placeholder: meta.nullable ? '未知' : '', required: !meta.nullable,
    on: { input: (event) => onChange(event.target.validity.badInput ? NaN : event.target.value === '' ? null : event.target.valueAsNumber) },
  }), meta.nullable ? '選填' : null);
}

function featureField(key, requirements) {
  return field(FEATURES[key], select(CHOICES, requirements.features[key], (value) => set('features', tri(value), key), { name: key }));
}

function checkboxGroup(label, choices, selected, onChange, name, exclusive) {
  const inputGroup = h('div', { class: 'form-grid' });
  for (const [key, title] of Object.entries(choices)) {
    inputGroup.append(h('label', { class: 'check' }, h('input', { type: 'checkbox', name, value: key,
      checked: selected.includes(key),
      on: { change: (event) => {
        const value = event.target.checked;
        if (value && exclusive === key) {
          inputGroup.querySelectorAll('input').forEach((input) => { input.checked = input === event.target; });
        } else if (value && exclusive) {
          inputGroup.querySelector(`input[value="${exclusive}"]`).checked = false;
        }
        onChange([...inputGroup.querySelectorAll('input:checked')].map((input) => input.value));
      } },
    }), title));
  }
  return h('fieldset', {}, h('legend', {}, label), inputGroup);
}

function stepBody(step, state) {
  const r = state.draft;
  switch (step) {
    case 1:
      return [
        h('div', { class: 'form-grid' },
          field('網站用途', select(PROJECT_TYPES, r.projectType, (value) => set('projectType', value), { name: 'projectType' })),
          field('使用情境', select({ personal: '個人／教育', commercial: '商業用途', unknown: '尚未決定' },
            r.purpose, (value) => set('purpose', value), { name: 'purpose' }))),
        checkboxGroup('技術堆疊', STACKS, r.stack, (value) => set('stack', value), 'stack', 'unknown'),
      ];
    case 2:
      return [h('div', { class: 'form-grid' }, Object.keys(FEATURES).filter((key) => !SECURITY_FEATURES.includes(key)).map((key) => featureField(key, r))),
        field('SQL 引擎偏好', select({ postgresql: 'PostgreSQL', mysql: 'MySQL', 'sql-server': 'SQL Server', unknown: '未知' },
          r.databaseEngine, (value) => set('databaseEngine', value), { name: 'databaseEngine' }))];
    case 3:
      return [
        h('div', { class: 'form-grid' }, WORKLOAD_PRIMARY.map((key) => numberField(key, r[key])),
          field('API 流量是否已含在頁面傳輸？', select({ true: '已包含', false: '獨立計算', null: '未知' }, r.apiIncludedInPages,
            (value) => set('apiIncludedInPages', tri(value))))),
        h('details', {}, h('summary', {}, '進階用量與執行規格'), h('div', { class: 'form-grid' },
          WORKLOAD_MORE.map((key) => numberField(key, r[key])))),
      ];
    case 4:
      return [
        checkboxGroup('優先地域（留空為全球）', COUNTRIES, r.regionPreference.countries,
          (countries) => set('regionPreference', countries, 'countries'), 'regionPreference'),
        checkboxGroup('比較供應商', PROVIDER_NAMES, r.providers, (value) => set('providers', value), 'providers'),
        h('div', { class: 'stack-tight' }, [
          ['hardResidency', '資料不可離開所選地域'],
          ['allowAlternatives', '優先地域無目錄時，允許亞洲替代'],
          ['sameRegionCopies', '備份與日誌要求同區'],
        ].map(([key, label]) => check(label, r.regionPreference[key], (value) => set('regionPreference', value, key)))),
      ];
    case 5:
      return [
        h('div', { class: 'form-grid' },
          field('可用性層級', select(AVAILABILITY, r.availability, (value) => set('availability', value), { name: 'availability' })),
          field('是否可接受停機？', select({ true: '可接受', false: '不可接受', null: '未知' }, r.downtimeAllowed,
            (value) => set('downtimeAllowed', tri(value)), { name: 'downtimeAllowed' })),
          field('資料庫使用私網', select(CHOICES, r.privateDatabase, (value) => set('privateDatabase', tri(value)), { name: 'privateDatabase' })),
          numberField('rpoHours', r.rpoHours), numberField('rtoHours', r.rtoHours),
          SECURITY_FEATURES.map((key) => featureField(key, r))),
      ];
    case 6:
      return [
        h('div', { class: 'form-grid' },
          field('月預算金額', h('input', { type: 'number', name: 'budget', step: 'any', min: 0, value: r.budget.amount ?? '', placeholder: '未設定',
            on: { input: (event) => set('budget', event.target.validity.badInput ? NaN : event.target.value === '' ? null : event.target.valueAsNumber, 'amount') } })),
          field('預算幣別', select({ TWD: 'TWD', USD: 'USD' }, r.budget.currency, (value) => set('budget', value, 'currency'))),
          field('費用範圍', select({ 'monthly-recurring': '每月經常費', 'annualized-monthly': '月均含年度費', tco: 'TCO（待後續階段）' },
            r.budget.scope, (value) => set('budget', value, 'scope'))),
          field('維運偏好', select(MANAGEMENT, r.management, (value) => set('management', value))),
          field('技術熟悉度', select({ beginner: '入門', intermediate: '有經驗', advanced: '熟悉' }, r.familiarity, (value) => set('familiarity', value))),
          numberField('opsHours', r.opsHours)),
        h('div', { class: 'inline' }, check('硬性預算上限', r.budget.hardLimit, (value) => set('budget', value, 'hardLimit')),
          check('含稅', r.budget.includeTax, (value) => set('budget', value, 'includeTax')),
          check('含人力', r.budget.includeOps, (value) => set('budget', value, 'includeOps'))),
      ];
    case 7: {
      const unknown = [...WORKLOAD_PRIMARY, ...WORKLOAD_MORE].filter((key) => r[key] == null).map((key) => WORKLOAD[key].label);
      const validation = validateRequirements(r);
      return [
        rows([['專案用途', PROJECT_TYPES[r.projectType]], ['技術', r.stack.map((key) => STACKS[key]).join('、') || '未知'],
          ['每月流量', `${number(r.pageviews)} 次瀏覽 × ${number(r.pageSizeMB)} MB`],
          ['區域', r.regionPreference.countries.map((key) => COUNTRIES[key]).join('、') || '全球'],
          ['可用性', AVAILABILITY[r.availability]], ['計價', `隨需 · ${state.options.currency} · ${state.catalogVersion ?? '資料載入中'}`],
          ['預算', r.budget.amount == null ? '未設定' : `${r.budget.currency} ${number(r.budget.amount)}`]]),
        h('details', {}, h('summary', {}, `用量未知項目（${unknown.length}）`), h('p', {}, unknown.join('、') || '無')),
        validation.warnings.length > 0 && notice(validation.warnings.map(({ message }) => message).join(' '), 'warning'),
        notice('生成結果使用教育示範資料，仍須獨立查核地區、帳號資格及部署條件。', 'warning'),
      ];
    }
    default:
      return [];
  }
}

export function renderWizard(state, actions) {
  const step = state.route.step;
  const [, title, description] = STEPS[step - 1];
  const errors = h('div', { role: 'alert' });
  const contents = h('form', { class: 'panel wizard-main stack', noValidate: true, on: {
    submit: async (event) => {
      event.preventDefault();
      const current = getState();
      const validation = validateRequirements(current.draft);
      const matching = validation.errors.filter(({ field }) => step === 7 || STEP_FIELDS[step - 1].includes(field));
      const fields = [...event.target.elements];
      fields.forEach((element) => element.removeAttribute('aria-invalid'));
      if (matching.length) {
        errors.replaceChildren(notice(matching.map(({ message }) => message).join(' '), 'error'));
        const invalid = fields.filter((element) => matching.some(({ field }) => field === element.name));
        invalid.forEach((element) => element.setAttribute('aria-invalid', 'true'));
        if (invalid[0]) {
          const details = invalid[0].closest('details');
          if (details) details.open = true;
          invalid[0].focus();
        }
        return;
      }
      if (step < 7) {
        navigate(`/planner/step/${step + 1}`);
        return;
      }
      if (await generate()) navigate('/architecture');
    },
  } },
  h('div', { class: 'inline spread' }, h('h2', {}, title), h('span', { class: 'muted small' }, `第 ${step} 步 / 7`)),
  h('p', {}, description), stepBody(step, state), errors,
  state.error && state.calculationStatus === 'error' && notice(state.error, 'error'),
  h('div', { class: 'actions spread' }, step > 1 ? link('上一步', `/planner/step/${step - 1}`) : link('返回總覽', '/'),
    h('button', { type: 'submit', class: 'button primary', disabled: state.calculationStatus === 'loading' },
      step === 7 ? (state.calculationStatus === 'loading' ? '載入與計算中…' : '生成方案') : '下一步')));
  const presets = state.catalog?.presets ?? [];
  const summary = h('aside', { class: 'summary-stick stack' },
    panel('目前草稿', rows([['方案', state.title], ['幣別', state.options.currency], ['價格來源', state.catalogVersion ?? '載入中']]),
      h('p', { class: 'small muted' }, state.active
        ? `上一次計算已知月費 ${money(state.active.cost.knownRecurringSubtotal, state.options)}。修改需求後請重新生成。`
        : '完成需求後即可查看架構、已知費用與未計項目。')),
    presets.length > 0 && panel('示範需求範本', field('套用範本', select(Object.fromEntries([['', '選擇範本'],
      ...presets.map((preset) => [preset.presetId, preset.name])]), '', (id) => {
      const preset = presets.find(({ presetId }) => presetId === id);
      if (preset) actions.applyPreset(preset);
    }))));
  return [
    heading('需求精靈', '從網站用途、用量與地區建立一份可比較的架站方案。'),
    h('ol', { class: 'steps', 'aria-label': '規劃步驟' }, STEPS.map(([label], index) => h('li', {},
      h('a', { href: `#/planner/step/${index + 1}`, class: 'step', 'aria-current': step === index + 1 ? 'step' : null,
        'aria-label': `第 ${index + 1} 步 ${label}` }, index + 1, h('span', { class: 'step-label' }, label))))),
    h('div', { class: 'wizard-layout' }, contents, summary),
  ];
}

export function renderHome(state, actions) {
  const presets = state.catalog?.presets ?? [];
  const chosen = ['portfolio', 'membership', 'fastapi'].map((id) => presets.find((item) => item.presetId === id));
  const shortcuts = [
    ['/compare', '比較雲端方案', 'compare'],
    ['/regions', '瀏覽台灣與亞洲區域', 'map'],
    ['/services', '查詢服務百科', 'book'],
  ];
  return [
    h('section', { class: 'hero' },
      h('div', { class: 'hero-copy' }, h('h1', {}, '從網站想法到', h('br'), '可估算的雲端架構'),
        h('p', {}, '規劃 AWS、Google Cloud 和 Azure 架構，檢視每項服務的用途、成本與待確認條件。'),
        h('div', { class: 'actions' }, link('開始規劃', '/planner', 'primary', 'arrow'),
          link('快速試算', '/calculator', 'secondary', 'calculator')),
        tag('demo', '教育示範 · 費率為測試假設')),
      h('img', { class: 'hero-visual', src: isEnglish() ? './assets/icons/architecture-preview.en.svg' : './assets/icons/architecture-preview.svg', width: 426, height: 242,
        alt: '靜態架構範例：訪客經由 HTTPS 連至靜態主機，可選用 DNS。' })),
    h('section', { class: 'section' },
      h('div', { class: 'section-head' },
        h('div', {}, h('h2', {}, '依網站類型開始'), h('p', { class: 'small' }, '從可編輯的示範需求開始，逐步確認實際用量。')),
        link('瀏覽需求精靈', '/planner', 'ghost compact', 'arrow')),
      state.catalogStatus === 'error' ? panel('資料目錄未載入', notice(state.catalogError, 'error'),
        h('div', { class: 'actions' }, button('重試載入', actions.refresh, 'primary'), link('前往自訂試算', '/calculator'))) :
        state.catalogStatus !== 'ready' ? notice('載入示範範本與資料目錄中。') :
          h('div', { class: 'card-grid' }, chosen.filter(Boolean).map((preset, index) =>
            h('article', { class: 'card preset' }, h('span', { class: `card-icon ${['', 'teal', 'blue'][index]}` },
              actions.icon(['site', 'people', 'code'][index], 20)),
            h('h3', {}, preset.name), h('p', {}, preset.description),
            button('使用範本', () => actions.applyPreset(preset), 'ghost compact', 'arrow'))))),
    h('section', { class: 'section' }, h('div', { class: 'section-head' }, h('h2', {}, '規劃工具')),
      h('div', { class: 'tools-row' }, shortcuts.map(([path, title, glyph]) => h('a', { class: 'tool-link', href: `#${path}` },
        actions.icon(glyph), title, h('span', { class: 'tail' }, actions.icon('arrow', 15)))))),
    actions.latest && h('section', { class: 'section' }, panel('上次保存的方案', h('p', {}, actions.latest.title),
      h('div', { class: 'actions' }, button('開啟方案', () => actions.open(actions.latest), 'primary', 'folder')))),
  ];
}

export const noArchitecture = (state) => state.calculationStatus === 'ready' && state.rejected.length
  ? panel('目前條件沒有可用的候選', h('ul', {}, state.rejected.map((item) =>
    h('li', {}, `${item.providerId.toUpperCase()} · ${item.reason ?? item.blockers?.join(' ')}`))),
  h('div', { class: 'actions' }, link('回到需求精靈', '/planner/step/4', 'primary')))
  : empty('尚無架構結果', state.calculationStatus === 'dirty' ? '需求已有變更，請重新生成以使用最新草稿。' :
    '先從需求精靈生成候選方案，或由本機方案開啟保存的結果。');
