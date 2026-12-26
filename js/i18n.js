// Traditional Chinese is the source language: the code and the hash-checked data catalogs keep their
// original text, and the English locale is applied as an overlay by exact phrase, by pattern, and by
// splitting composed text (sentences, " · ", "；", "、") into phrases the dictionary knows.
import { messages, patterns } from './locales/en.js';

export const LOCALES = { 'zh-Hant': '繁體中文', en: 'English' };
const STORAGE_KEY = 'clouddeploy:v2:locale';
const CJK = /[　-〿一-鿿＀-￯]/;
const CJK_RUN = /[　-〿一-鿿＀-￯]+/g;
const ATTRIBUTES = ['aria-label', 'title', 'placeholder', 'alt', 'content'];
const SKIP = '[data-i18n-skip]';
const LEVELS = [
  { split: /(?<=[。？！])\s*/, glue: '', join: ' ' },
  { split: / · /, glue: ' · ', join: ' · ' },
  { split: /；/, glue: '；', join: '; ' },
  { split: / → /, glue: ' → ', join: ' → ' },
  { split: /、/, glue: '、', join: ', ' },
  { split: / \/ /, glue: ' / ', join: ' / ' },
];

// A placeholder that opens a pattern never spans a sentence end, so joined sentences are split first.
const compiled = patterns.map(([source, target]) => {
  const escaped = source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    .replace(/^\\\{(\d)\\\}/, '(?<g$1>[^。？！]*?)').replace(/\\\{(\d)\\\}/g, '(?<g$1>.*?)');
  return { regex: new RegExp(`^${escaped}$`, 's'), target };
});
const cache = new Map();
const listeners = new Set();
const originalText = new WeakMap();
const originalAttributes = new WeakMap();
export const missing = new Set();

function readSaved() {
  try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
}

function detect() {
  if (typeof document === 'undefined') return 'zh-Hant';
  const fromQuery = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('lang');
  const candidate = fromQuery ?? (typeof localStorage === 'undefined' ? null : readSaved());
  if (candidate && Object.hasOwn(LOCALES, candidate)) return candidate;
  const preferred = typeof navigator === 'undefined' ? 'zh-Hant' : navigator.language ?? 'zh-Hant';
  return /^zh\b/i.test(preferred) ? 'zh-Hant' : 'en';
}

let locale = detect();

export const getLocale = () => locale;
export const intlLocale = () => (locale === 'en' ? 'en-US' : 'zh-TW');
export const isEnglish = () => locale === 'en';
export function onLocaleChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setLocale(next, persist = true) {
  if (!Object.hasOwn(LOCALES, next) || next === locale) return false;
  locale = next;
  if (persist) {
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* Locale still applies for this visit. */ }
  }
  for (const listener of listeners) listener(next);
  return true;
}

function byPattern(text) {
  for (const { regex, target } of compiled) {
    const match = regex.exec(text);
    if (match) return target.replace(/\{(\d)\}/g, (_, index) => translateText(match.groups[`g${index}`] ?? ''));
  }
  return null;
}

const known = (text) => messages[text] ?? byPattern(text);

function byParts(text) {
  for (const { split, glue, join } of LEVELS) {
    const parts = text.split(split).filter((part, index, all) => part !== '' || index < all.length - 1);
    if (parts.length < 2) continue;
    // Keep the longest run of parts that is itself a known phrase, e.g. "地區、服務或容量尚待確認".
    const out = [];
    for (let start = 0; start < parts.length;) {
      let end = parts.length;
      while (end > start + 1 && known(parts.slice(start, end).join(glue)) == null) end -= 1;
      const run = parts.slice(start, end).join(glue);
      out.push(end > start + 1 ? known(run) : translateText(run));
      start = end;
    }
    return out.join(join);
  }
  return text.replace(CJK_RUN, (run) => messages[run] ?? messages[run.replace(/[。，：、]$/, '')] ?? run);
}

/** Translates one source-language string for the active locale; other text passes through. */
export function translateText(text) {
  if (typeof text !== 'string' || !CJK.test(text)) return text;
  const lead = text.match(/^\s*/)[0];
  const tail = text.slice(lead.length).match(/\s*$/)[0];
  const core = text.slice(lead.length, text.length - tail.length);
  if (cache.has(core)) return lead + cache.get(core) + tail;
  const result = messages[core] ?? byPattern(core) ?? byParts(core);
  cache.set(core, result);
  if (CJK.test(result)) missing.add(core);
  return lead + result + tail;
}

/** Translation for the active locale. In Traditional Chinese the source text is returned unchanged. */
export const t = (text) => (locale === 'en' ? translateText(text) : text);

function skipped(node) {
  const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  return Boolean(element?.closest(SKIP) || element?.closest('script, style, textarea'));
}

// What this module last wrote, so its own writes (and text it cannot fully translate) never loop
// back through the observer.
const writtenText = new WeakMap();
const writtenAttributes = new WeakMap();

function translateNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const value = node.nodeValue;
    if (writtenText.get(node) === value || !CJK.test(value) || skipped(node)) return;
    originalText.set(node, value);
    const next = translateText(value);
    writtenText.set(node, next);
    if (next !== value) node.nodeValue = next;
  } else if (node.nodeType === Node.ELEMENT_NODE) {
    for (const name of ATTRIBUTES) translateAttribute(node, name);
  }
}

function translateAttribute(element, name) {
  const value = element.getAttribute(name);
  const written = writtenAttributes.get(element) ?? {};
  if (value === null || written[name] === value || !CJK.test(value) || skipped(element)) return;
  const saved = originalAttributes.get(element) ?? {};
  saved[name] = value;
  originalAttributes.set(element, saved);
  const next = translateText(value);
  written[name] = next;
  writtenAttributes.set(element, written);
  if (next !== value) element.setAttribute(name, next);
}

function walk(root, visit) {
  visit(root);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) visit(node);
}

/** Translates the text and accessible attributes in a DOM subtree, keeping originals for restoring. */
export function translateTree(root) {
  if (locale === 'en' && root) walk(root, translateNode);
  return root;
}

/** Puts back the source-language text that translateTree replaced. */
export function restoreTree(root) {
  walk(root, (node) => {
    if (originalText.has(node)) {
      node.nodeValue = originalText.get(node);
      originalText.delete(node);
      writtenText.delete(node);
    }
    const saved = originalAttributes.get(node);
    if (saved) {
      for (const [name, value] of Object.entries(saved)) node.setAttribute(name, value);
      originalAttributes.delete(node);
      writtenAttributes.delete(node);
    }
  });
}

/** Keeps a live DOM region translated as the app renders into it. */
export function observe(root) {
  const observer = new MutationObserver((records) => {
    if (locale !== 'en') return;
    for (const record of records) {
      if (record.type === 'childList') record.addedNodes.forEach((node) => translateTree(node));
      else if (record.type === 'characterData') translateNode(record.target);
      else if (record.type === 'attributes') translateAttribute(record.target, record.attributeName);
    }
  });
  observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
  return observer;
}
