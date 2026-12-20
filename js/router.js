export const NAVIGATION = [
  { title: '架站規劃', items: [['/', '總覽', 'home'], ['/planner', '需求精靈', 'compass'], ['/architecture', '架構設計', 'layers']] },
  { title: '成本管理', items: [['/calculator', '成本試算', 'calculator'], ['/compare', '方案比較', 'compare']] },
  { title: '技術資源', items: [['/regions', '雲端區域', 'map'], ['/services', '服務百科', 'book']] },
  { title: '我的方案', items: [['/plans', '本機方案', 'folder'], ['/report', '方案報告', 'report'], ['/settings', '設定', 'settings']] },
];

const routes = new Set(NAVIGATION.flatMap(({ items }) => items.map(([path]) => path)));

export function parseRoute(hash) {
  if (hash === '' || hash === '#') return { page: '/', step: 1, valid: true };
  const path = hash.slice(1);
  const wizard = /^\/planner\/step\/([1-7])$/.exec(path);
  if (wizard) return { page: '/planner', step: Number(wizard[1]), valid: true };
  return routes.has(path) ? { page: path, step: 1, valid: true } : { page: '/', step: 1, valid: false };
}

export function navigate(path) {
  const hash = `#${path}`;
  if (location.hash !== hash) location.hash = hash;
}
