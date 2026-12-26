import { getLocale, setLocale, t, translateText } from '../../js/i18n.js';

const CJK = /[　-〿一-鿿＀-￯]/;
const SOURCES = ['app.js', 'router.js', 'state.js', 'core/candidates.js', 'core/catalog.js', 'core/compare.js', 'core/pricing.js',
  'core/rules.js', 'core/tiers.js', 'core/validate.js', 'infra/export.js', 'infra/plan.js', 'infra/storage.js', 'ui/diagram.js',
  'ui/dom.js', 'ui/plans.js', 'ui/resources.js', 'ui/results.js', 'ui/wizard.js'];
// Language names in the language switcher stay in their own language.
const UNTRANSLATED = new Set(['繁體中文', '語言']);

async function readSource(path) {
  const url = new URL(`../../js/${path}`, import.meta.url);
  if (typeof document !== 'undefined') return (await fetch(url)).text();
  const { readFile } = await import('node:fs/promises');
  return readFile(url, 'utf8');
}

function strings(value, found = []) {
  if (typeof value === 'string') found.push(value);
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => strings(item, found));
  return found;
}

const untranslated = (texts) => [...new Set(texts)].filter((text) => CJK.test(text) && CJK.test(translateText(text)));

export function i18nCases(test, { equal, loadData }) {
  test('I01 English overlay translates exact phrases, patterns and composed text', () => {
    equal(translateText('需求精靈'), 'Requirements wizard');
    equal(translateText('第 3 步 / 7'), 'Step 3 of 7');
    equal(translateText('AWS · 靜態網站 · 台北 · 2 vCPU / 4 GiB'), 'AWS · Static website · Taipei · 2 vCPU / 4 GiB');
    equal(translateText('硬性預算 TWD 5,000 · 符合預算'), 'Hard budget TWD 5,000 · Within budget');
    equal(translateText('每月瀏覽量須為 0–1000000 的整數。'), 'Monthly page views must be an integer from 0 to 1000000.');
    equal(translateText('技術堆疊待確認。 資料庫引擎與版本待確認。'), 'Tech stack to be confirmed. Database engine and version to be confirmed.');
    equal(translateText('台灣、日本'), 'Taiwan, Japan');
    equal(translateText('ap-east-2'), 'ap-east-2');
  });
  test('I02 locale switch keeps Traditional Chinese as the unchanged source', () => {
    const initial = getLocale();
    try {
      setLocale('zh-Hant', false);
      equal(t('總覽'), '總覽');
      setLocale('en', false);
      equal(t('總覽'), 'Overview');
      equal(setLocale('fr', false), false);
    } finally {
      setLocale(initial, false);
    }
  });
  test('I03 every fixed interface string in the source has an English translation', async () => {
    const texts = [];
    for (const path of SOURCES) {
      const source = await readSource(path);
      for (const [, , text] of source.matchAll(/(['"])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) texts.push(text);
    }
    const missing = untranslated(texts).filter((text) => !UNTRANSLATED.has(text));
    equal(missing.length, 0, `untranslated: ${missing.slice(0, 5).join(' | ')}`);
  });
  test('I04 every catalog and price shard string has an English translation', async () => {
    const manifest = (await loadData('manifest.json')).value;
    const texts = [];
    for (const { path } of manifest.files) texts.push(...strings((await loadData(path)).value));
    const missing = untranslated(texts);
    equal(missing.length, 0, `untranslated: ${missing.slice(0, 5).join(' | ')}`);
  });
}
