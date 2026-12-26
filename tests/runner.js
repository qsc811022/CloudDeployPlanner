import { foundationCases } from './unit/foundation.js';
import { pricingCases } from './golden/pricing.js';
import { plannerCases } from './unit/planner.js';
import { i18nCases } from './unit/i18n.js';

const cases = [];
function test(name, run) { cases.push({ name, run }); }
function equal(actual, expected, context = '') {
  if (!Object.is(actual, expected)) throw new Error(`${context} expected ${String(expected)}, received ${String(actual)}`);
}
function near(actual, expected) {
  if (typeof actual !== 'number' || Math.abs(actual - expected) > 1e-6) {
    throw new Error(`expected ${expected} ± 0.000001, received ${actual}`);
  }
}
function throws(run) {
  try { run(); } catch { return; }
  throw new Error('expected an exception');
}
const browser = typeof document !== 'undefined';
async function loadData(path) {
  const url = new URL(`../data/${path}`, import.meta.url);
  let bytes;
  if (browser) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
    bytes = await response.arrayBuffer();
  } else {
    const { readFile } = await import('node:fs/promises');
    bytes = await readFile(url);
  }
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return {
    value: JSON.parse(new TextDecoder().decode(bytes)),
    sha256: [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, '0')).join(''),
  };
}
const assert = { equal, near, throws, loadData };
foundationCases(test, assert);
pricingCases(test, assert);
plannerCases(test, assert);
i18nCases(test, assert);

let passed = 0;
for (const { name, run } of cases) {
  let message;
  try {
    await run();
    passed += 1;
    message = `PASS ${name}`;
  } catch (error) {
    message = `FAIL ${name} — ${error.message}`;
  }
  if (browser) {
    const row = document.createElement('li');
    row.textContent = message;
    document.querySelector('#results').append(row);
  } else {
    console.log(message);
  }
}
const summary = `${passed}/${cases.length} PASS`;
if (browser) document.querySelector('#summary').textContent = summary;
else {
  console.log(summary);
  process.exitCode = passed === cases.length ? 0 : 1;
}
