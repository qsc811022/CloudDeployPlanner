import { h, svg } from './dom.js';
import { translateTree } from '../i18n.js';

const WIDTH = 736;
const BOX = { width: 162, height: 62, gap: 17 };
const EDGE_STYLE = {
  request: { stroke: '#5548d1', dash: '' },
  dependency: { stroke: '#506b9c', dash: '5 4' },
  network: { stroke: '#506b9c', dash: '5 4' },
  management: { stroke: '#137c68', dash: '2 4' },
  backup: { stroke: '#137c68', dash: '2 4' },
};

export function buildLayout(nodes, edges) {
  const client = { nodeId: 'client', name: '訪客', serviceName: '瀏覽器', regionId: null };
  const order = [client];
  let last = client.nodeId;
  while (true) {
    const edge = edges.find(({ from, type, to }) => from === last && type === 'request' && !order.some(({ nodeId }) => nodeId === to));
    const next = edge && nodes.find(({ nodeId }) => nodeId === edge.to);
    if (!next) break;
    order.push(next);
    last = next.nodeId;
  }
  order.push(...nodes.filter((node) => !order.includes(node)));
  const positioned = order.map((node, index) => ({
    ...node, x: 18 + (index % 4) * (BOX.width + BOX.gap),
    y: 26 + Math.floor(index / 4) * (BOX.height + 39),
  }));
  return { nodes: positioned, edges, width: WIDTH, height: 47 + Math.ceil(positioned.length / 4) * (BOX.height + 39) };
}

function edgePath(from, to) {
  if (from.y === to.y) {
    return from.x < to.x ? `M${from.x + BOX.width} ${from.y + 31}H${to.x - 3}` :
      `M${from.x} ${from.y + 31}H${to.x + BOX.width + 3}`;
  }
  const below = from.y < to.y;
  const startY = below ? from.y + BOX.height : from.y;
  const endY = below ? to.y - 3 : to.y + BOX.height + 3;
  const track = below ? startY + 14 : startY - 14;
  return `M${from.x + 81} ${startY}V${track}H${to.x + 81}V${endY}`;
}

function makeDiagram(layout, region, onSelect) {
  const element = svg('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: `0 0 ${layout.width} ${layout.height}`,
    role: onSelect ? 'group' : 'img', 'aria-label': `架構圖，${region}`, 'font-family': 'system-ui, sans-serif' });
  element.append(svg('title', {}, `架構圖 · ${region}`), svg('rect', { width: layout.width, height: layout.height, rx: 10, fill: '#f8faff' }));
  const nodeMap = new Map(layout.nodes.map((node) => [node.nodeId, node]));
  for (const edge of layout.edges) {
    const from = nodeMap.get(edge.from);
    const to = nodeMap.get(edge.to);
    const style = EDGE_STYLE[edge.type];
    if (from && to && style) {
      const path = svg('path', { d: edgePath(from, to), fill: 'none', stroke: style.stroke, 'stroke-width': 2, 'stroke-dasharray': style.dash });
      path.append(svg('title', {}, `${from.name} → ${to.name}`));
      element.append(path);
    }
  }
  for (const node of layout.nodes) {
    const interactive = onSelect && node.nodeId !== 'client';
    const group = svg('g', interactive ? { class: 'diagram-node', tabindex: 0, role: 'button', 'aria-label': `顯示${node.name}詳情` } : {});
    group.append(svg('rect', { x: node.x, y: node.y, width: BOX.width, height: BOX.height, rx: 9,
      fill: node.nodeId === 'client' ? '#eeedff' : '#fff', stroke: '#b8c2e1', 'stroke-width': 1.3 }),
    svg('text', { x: node.x + 10, y: node.y + 25, fill: '#222e51', 'font-size': 14, 'font-weight': 700 }, node.name),
    svg('text', { x: node.x + 10, y: node.y + 44, fill: '#52617e', 'font-size': 10.5 },
      node.serviceName.length > 24 ? `${node.serviceName.slice(0, 23)}…` : node.serviceName));
    if (interactive) {
      group.addEventListener('click', () => onSelect(node.nodeId));
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(node.nodeId);
        }
      });
    }
    element.append(group);
  }
  return element;
}

export function renderDiagram(architecture, onSelect) {
  const layout = buildLayout(architecture.nodes, architecture.edges);
  return h('div', { class: 'stack-tight' },
    h('div', { class: 'diagram-scroll', tabIndex: 0, 'aria-label': '可水平捲動的架構圖' },
      makeDiagram(layout, architecture.regionId, onSelect)),
    h('div', { class: 'inline legend' }, h('span', {}, '訪客路徑'), h('span', {}, '服務相依／網路'), h('span', {}, '維運／備份')),
    h('details', { open: !onSelect }, h('summary', {}, '架構文字備案'),
      h('ul', {}, architecture.edges.map(({ from, to, type }) => {
        const name = (id) => architecture.nodes.find(({ nodeId }) => nodeId === id)?.name ?? '訪客';
        return h('li', {}, `${name(from)} → ${name(to)}（${{
          request: '訪客請求', dependency: '服務相依', network: '網路', management: '維運', backup: '備份',
        }[type]}）`);
      }))));
}

export function makeSVG(architecture) {
  return new XMLSerializer().serializeToString(translateTree(makeDiagram(buildLayout(architecture.nodes, architecture.edges), architecture.regionId)));
}
