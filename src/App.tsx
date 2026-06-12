import { useCallback, useMemo, useState, useRef, useEffect } from 'react';
import {
  ReactFlow, Background, Controls, MiniMap,
  useNodesState, useEdgesState, useReactFlow,
  type Node, type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './style.css';
import GroupNode from './GroupNode';
import CardNode from './CardNode';
import { getState, nextGroupId, addGroup, removeGroup, nextCardId, addCard, removeCard, updateCard, getCard, getGroup, updateGroup, selectItem } from './state';
import type { GroupData, CardData } from './state';
import { exportJSON, importJSON, exportMarkdown } from './export';
import DetailPanel from './DetailPanel';

const DEFAULT_ROWS = 3;
const DEFAULT_COLS = 4;

const nodeTypes = { groupNode: GroupNode, cardNode: CardNode };

export default function App() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [nodes, setNodes, onNodesChange] = useNodesState([] as any);
  const [edges] = useEdgesState([]);
  const rf = useReactFlow();

  // 暴露 ReactFlow 实例供 drag.ts 做屏幕→画布坐标转换
  useEffect(() => {
    (window as any).__reactFlow = rf;
    return () => { delete (window as any).__reactFlow; };
  }, [rf]);

  const buildNodes = useCallback(() => {
    const s = getState();
    const ns: Node[] = [];
    try {
      s.groups.forEach(g => {
        const cardW = s.globalCardSize.width;
        const colWidths = (g.colMults || [1]).map(n => n * (cardW + 4) + 6);
        const totalW = colWidths.reduce((a, w) => a + w, 0);
        const rowH = s.globalCardSize.height + 10;
        ns.push({
          id: g.id, type: 'groupNode', position: { x: g.x, y: g.y },
          data: { group: g, onUpdate: () => setRefreshKey(k => k + 1) },
          style: { width: totalW + 16, height: rowH * g.rows + 42 },
        });
      });
      s.cards.filter(c => !c.groupId && c.x != null).forEach(c => {
        ns.push({
          id: c.id, type: 'cardNode', position: { x: c.x!, y: c.y! },
          data: { card: c },
          style: { width: s.globalCardSize.width + 4, height: s.globalCardSize.height + 4 },
        });
      });
    } catch (err) {
      console.error('构建节点失败，重置状态', err);
      // 重置状态以恢复
      s.groups = [];
      s.cards = [];
    }
    return ns;
  }, [refreshKey]);

  useEffect(() => { setNodes(buildNodes()); }, [buildNodes]);

  // 监听导入事件
  useEffect(() => {
    const handler = () => setRefreshKey(k => k + 1);
    window.addEventListener('workflow:import', handler);
    return () => window.removeEventListener('workflow:import', handler);
  }, []);

  // 监听原生卡片拖拽完成
  useEffect(() => {
    const handler = () => setRefreshKey(k => k + 1);
    window.addEventListener('workflow:drag', handler);
    return () => window.removeEventListener('workflow:drag', handler);
  }, []);

  // 监听表格内卡片点击（来自 drag.ts）
  useEffect(() => {
    const handler = (e: Event) => {
      const cardId = (e as CustomEvent).detail?.cardId;
      if (cardId) { selectItem(cardId); setRefreshKey(k => k + 1); }
    };
    window.addEventListener('workflow:select-card', handler);
    return () => window.removeEventListener('workflow:select-card', handler);
  }, []);

  // 创建演示内容
  useEffect(() => {
    if (getState().groups.length > 0) return; // 已初始化
    const g1: GroupData = { id: nextGroupId(), title: '迭代 1', rows: DEFAULT_ROWS, colMults: Array(DEFAULT_COLS).fill(1), color: '#94a3b8', bgColor: 'rgba(248,250,252,0.95)', rowColors: Array(DEFAULT_ROWS).fill(''), x: 200, y: 150 };
    const g2: GroupData = { id: nextGroupId(), title: '迭代 2', rows: DEFAULT_ROWS, colMults: Array(DEFAULT_COLS).fill(1), color: '#94a3b8', bgColor: 'rgba(248,250,252,0.95)', rowColors: Array(DEFAULT_ROWS).fill(''), x: 700, y: 150 };
    addGroup(g1); addGroup(g2);
    const cards = [
      ['调研', g1.id, 1, 1], ['设计', g1.id, 1, 2], ['开发', g1.id, 2, 1], ['测试', g1.id, 2, 2],
      ['部署', g2.id, 1, 1], ['监控', g2.id, 1, 2],
    ] as const;
    cards.forEach(([t, gid, r, c]) => addCard({ id: nextCardId(), title: t, color: '#3182ce', bgColor: '#eff6ff', groupId: gid, row: r, col: c, x: null, y: null }));
    addCard({ id: nextCardId(), title: '想法', color: '#3182ce', bgColor: '#eff6ff', groupId: null, row: null, col: null, x: 250, y: 400 });
    setRefreshKey(k => k + 1);
  }, []);

  // 同步节点位置到状态
  const onNodeDragStop = useCallback((_evt: any, node: any) => {
    if (node.id.startsWith('group-')) {
      const g = getGroup(node.id);
      if (g) { g.x = node.position.x; g.y = node.position.y; }
    } else if (node.id.startsWith('card-')) {
      // 检测游离卡片是否拖到了板块格子上
      const cx = _evt.clientX ?? _evt.nativeEvent?.clientX ?? 0;
      const cy = _evt.clientY ?? _evt.nativeEvent?.clientY ?? 0;
      const els = document.elementsFromPoint(cx, cy);
      const td = els.find((el: Element) => el.tagName === 'TD' && (el as HTMLElement).dataset.group) as HTMLElement | undefined;
      if (td) {
        const g = getGroup(td.dataset.group!);
        const bgColor = g?.rowColors?.[parseInt(td.dataset.row!, 10) - 1];
        updateCard(node.id, {
          groupId: td.dataset.group!,
          row: parseInt(td.dataset.row!, 10),
          col: parseInt(td.dataset.col!, 10),
          x: null, y: null,
          ...(bgColor ? { bgColor } : {}),
        });
        setRefreshKey(k => k + 1);
      } else {
        updateCard(node.id, { x: node.position.x, y: node.position.y });
      }
    }
  }, []);

  // Sidebar drop
  const onDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }, []);
  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const type = e.dataTransfer.getData('text/plain');
    const pos = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    if (type === 'group') {
      const g: GroupData = { id: nextGroupId(), title: '新板块', rows: DEFAULT_ROWS, colMults: Array(DEFAULT_COLS).fill(1), color: '#94a3b8', bgColor: 'rgba(248,250,252,0.95)', rowColors: Array(DEFAULT_ROWS).fill(''), x: pos.x, y: pos.y };
      addGroup(g);
    } else if (type === 'card') {
      // Find td under cursor
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      const td = els.find(el => el.tagName === 'TD' && (el as HTMLElement).dataset.group) as HTMLElement | undefined;
      if (td) {
        const g = getGroup(td.dataset.group!);
        const rowBg = g?.rowColors?.[parseInt(td.dataset.row!, 10) - 1] || '#eff6ff';
        addCard({ id: nextCardId(), title: '新卡片', color: '#3182ce', bgColor: rowBg, groupId: td.dataset.group!, row: parseInt(td.dataset.row!, 10), col: parseInt(td.dataset.col!, 10), x: null, y: null });
      } else {
        addCard({ id: nextCardId(), title: '新卡片', color: '#3182ce', bgColor: '#eff6ff', groupId: null, row: null, col: null, x: pos.x, y: pos.y });
      }
    }
    setRefreshKey(k => k + 1);
  }, [rf]);

  // Keyboard delete
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      const sel = document.querySelectorAll('.react-flow__node.selected');
      sel.forEach(el => {
        const id = (el as HTMLElement).dataset.id;
        if (!id) return;
        if (id.startsWith('group-')) { removeGroup(id); }
        else if (id.startsWith('card-')) { removeCard(id); }
      });
      setRefreshKey(k => k + 1);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <div style={{ width: '100%', height: '100%' }}>
      {/* Toolbar */}
      <div className="rf-toolbar">
        <button onClick={exportJSON}>💾 导出</button>
        <button onClick={() => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json'; inp.onchange = () => { if (inp.files?.[0]) importJSON(inp.files[0]); }; inp.click(); }}>📂 导入</button>
        <button onClick={exportMarkdown}>📝 MD</button>
        <span className="rf-sep" />
        <span className="rf-toolbar-label">卡片尺寸:</span>
        <span style={{ fontSize: '0.7rem' }}>W</span>
        <input type="range" min={40} max={200} value={getState().globalCardSize.width}
          onInput={e => {
            const t = e.target as HTMLInputElement;
            const w = parseInt(t.value);
            getState().globalCardSize.width = w;
            document.querySelectorAll('.rf-card').forEach(el => { (el as HTMLElement).style.width = w + 'px'; });
            (t.nextElementSibling as HTMLElement).textContent = String(w);
            // Update column widths, table widths, group wrapper widths
            document.querySelectorAll('[data-group-id]').forEach(el => {
              const gid = (el as HTMLElement).dataset.groupId;
              if (!gid) return;
              const grp = getState().groups.find(g => g.id === gid);
              if (!grp) return;
              const colWidths = grp.colMults.map(n => n * (w + 4) + 6);
              const tw = colWidths.reduce((s, cw) => s + cw, 0);
              const tbl = el.querySelector('table') as HTMLElement;
              if (tbl) { tbl.style.width = tw + 'px'; }
              const cols = el.querySelectorAll('col');
              colWidths.forEach((cw, i) => { if (cols[i]) (cols[i] as HTMLElement).style.width = cw + 'px'; });
              const wrapper = document.querySelector(`.react-flow__node[data-id="${gid}"]`) as HTMLElement;
              if (wrapper) wrapper.style.width = tw + 16 + 'px';
            });
          }}
          onChange={e => {
            getState().globalCardSize.width = parseInt((e.target as HTMLInputElement).value);
            setRefreshKey(k => k + 1);
          }}
          style={{ width: 64 }} title="卡片宽度" />
        <span style={{ fontSize: '0.7rem', minWidth: 24 }}>{getState().globalCardSize.width}</span>
        <span style={{ fontSize: '0.7rem' }}>H</span>
        <input type="range" min={20} max={120} value={getState().globalCardSize.height}
          onInput={e => {
            const t = e.target as HTMLInputElement;
            const h = parseInt(t.value);
            getState().globalCardSize.height = h;
            const rowH = h + 10;
            document.querySelectorAll('.rf-card').forEach(el => { (el as HTMLElement).style.height = h + 'px'; });
            document.querySelectorAll('td[data-group]').forEach(el => { (el as HTMLElement).style.height = rowH + 'px'; });
            (t.nextElementSibling as HTMLElement).textContent = String(h);
            // 更新板块节点高度
            document.querySelectorAll('[data-group-id]').forEach(el => {
              const gid = (el as HTMLElement).dataset.groupId;
              if (!gid) return;
              const grp = getState().groups.find(g => g.id === gid);
              if (!grp) return;
              const wrapper = document.querySelector(`.react-flow__node[data-id="${gid}"]`) as HTMLElement;
              if (wrapper) wrapper.style.height = rowH * grp.rows + 42 + 'px';
            });
          }}
          onChange={e => {
            getState().globalCardSize.height = parseInt((e.target as HTMLInputElement).value);
            setRefreshKey(k => k + 1);
          }}
          style={{ width: 64 }} title="卡片高度" />
        <span style={{ fontSize: '0.7rem', minWidth: 24 }}>{getState().globalCardSize.height}</span>
      </div>
      {/* Sidebar */}
      <div className="rf-sidebar">
        <div className="rf-sidebar-item" draggable onDragStart={e => e.dataTransfer.setData('text/plain', 'group')}>🗂️ 板块</div>
        <div className="rf-sidebar-item" draggable onDragStart={e => e.dataTransfer.setData('text/plain', 'card')}>📋 卡片</div>
      </div>
      {/* Canvas */}
      <div className={`rf-canvas${getState().selectedId ? ' rf-canvas--has-detail' : ''}`} onDragOver={onDragOver} onDrop={onDrop}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onNodeDragStop={onNodeDragStop}
          onNodeClick={(evt, node) => {
            // Cards inside group tables are handled by drag.ts → workflow:select-card
            const target = evt.target as HTMLElement;
            if (target?.closest('.rf-card:not(.rf-card-buffer)')) return;
            selectItem(node.id); setRefreshKey(k => k + 1);
          }}
          onPaneClick={() => { selectItem(null); setRefreshKey(k => k + 1); }}
          nodeTypes={nodeTypes}
          fitView={false}
          defaultViewport={{ x: 0, y: 0, zoom: 1 }}
          minZoom={0.1} maxZoom={5}
          deleteKeyCode={null}
        >
          <Background color="#cbd5e1" gap={20} />
          <Controls />
        </ReactFlow>
      </div>
      <DetailPanel />
    </div>
  );
}
