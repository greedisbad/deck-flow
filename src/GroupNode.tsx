import { memo, useCallback, useRef, useLayoutEffect } from 'react';
import { Handle, Position, useReactFlow } from '@xyflow/react';
import { getState, updateGroup, getGroup, updateCard } from './state';
import type { GroupData } from './state';

const GAP = 2;
const DEFAULT_COL_W = 100;

interface Props {
  data: { group: GroupData; onUpdate: () => void };
}

function GroupNode({ data }: Props) {
  const g = data.group;
  const cols = g.colWidths.length;
  const totalW = g.colWidths.reduce((s: number, w: number) => s + w, 0) + GAP * (cols - 1);
  const rf = useReactFlow();

  // Dynamic row height based on card size
  const cardH = getState().globalCardSize.height;
  const rowH = cardH + 10; // card height + padding/border/margin overhead (box-sizing:border-box)

  const adjustRows = useCallback((d: number) => {
    const nr = Math.max(1, Math.min(20, g.rows + d));
    updateGroup(g.id, { rows: nr });
    data.onUpdate();
  }, [g.id, g.rows]);

  const adjustCols = useCallback((d: number) => {
    const cw = [...g.colWidths];
    if (d > 0) cw.push(DEFAULT_COL_W);
    else if (cw.length > 1) cw.pop();
    updateGroup(g.id, { colWidths: cw });
    data.onUpdate();
  }, [g.id, g.colWidths]);

  // Sync React Flow node dimensions to actual content — useLayoutEffect runs before paint
  const rootRef = useRef<HTMLDivElement>(null);
  const resizingRef = useRef(false);
  const prevDim = useRef({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (resizingRef.current) return;
    const el = rootRef.current;
    if (!el) return;
    const h = el.getBoundingClientRect().height;
    const w = totalW + 16;
    if (prevDim.current.w === w && prevDim.current.h === h) return;
    prevDim.current = { w, h };
    rf.updateNode(g.id, { style: { width: w, height: h } });
  });

  // Card drag from this group (set up in drag.ts via document delegation)
  const cards = getState().cards.filter(c => c.groupId === g.id);

  return (
    <div className="rf-group" ref={rootRef} data-group-id={g.id} style={{ borderColor: g.color, background: g.bgColor }}>
      <div className="rf-group-header">
        <div className="rf-group-controls">
          <button onClick={() => adjustRows(-1)}>−</button>
          <span>{g.rows}R</span>
          <button onClick={() => adjustRows(1)}>+</button>
          <button onClick={() => adjustCols(-1)}>−</button>
          <span>{cols}C</span>
          <button onClick={() => adjustCols(1)}>+</button>
        </div>
        <span className="rf-group-title">{g.title}</span>
      </div>
      <table className="rf-table" data-group-id={g.id} style={{ width: totalW }}>
        <colgroup>
          {g.colWidths.map((w, i) => <col key={i} style={{ width: w }} />)}
        </colgroup>
        <tbody>
          {Array.from({ length: g.rows }, (_, r) => (
            <tr key={r}>
              {Array.from({ length: cols }, (_, c) => (
                <td key={c} data-group={g.id} data-row={r + 1} data-col={c + 1}
                  style={{ height: rowH }}>
                  {cards.filter(card => card.row === r + 1 && card.col === c + 1).map(card => (
                    <div key={card.id}
                      className={`rf-card nodrag${getState().selectedId === card.id ? ' rf-card-selected' : ''}`}
                      data-card-id={card.id} title={card.title}
                      style={{ width: getState().globalCardSize.width, height: cardH, borderColor: card.color, background: card.bgColor }}>
                      <span className="rf-card-text">{card.title}</span>
                    </div>
                  ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {/* Resize handle */}
      <div className="rf-group-resize nodrag" onMouseDown={(e) => {
        e.preventDefault(); e.stopPropagation();
        resizingRef.current = true;
        const startX = e.clientX;
        const origW = [...g.colWidths];
        const origTotal = origW.reduce((s, w) => s + w, 0);
        const onMove = (ev: MouseEvent) => {
          const dx = ev.clientX - startX;
          const nt = Math.max(origW.length * 40, origTotal + dx);
          const ratio = nt / origTotal;
          const nw = origW.map(w => Math.max(40, Math.round(w * ratio)));
          const newTotalW = nw.reduce((s, w) => s + w, 0) + GAP * (nw.length - 1);
          const tbl = document.querySelector(`table[data-group-id="${g.id}"]`) as HTMLElement;
          if (tbl) tbl.style.width = newTotalW + 'px';
          nw.forEach((w, i) => {
            const col = tbl?.querySelector(`col:nth-child(${i + 1})`) as HTMLElement;
            if (col) col.style.width = w + 'px';
          });
          // Direct DOM update on React Flow wrapper to avoid re-render flicker
          const wrapper = document.querySelector(`.react-flow__node[data-id="${g.id}"]`) as HTMLElement;
          if (wrapper) wrapper.style.width = newTotalW + 16 + 'px';
        };
        const onUp = () => {
          resizingRef.current = false;
          const tbl = document.querySelector(`table[data-group-id="${g.id}"]`) as HTMLElement;
          if (tbl) {
            updateGroup(g.id, { colWidths: [...tbl.querySelectorAll('col')].map(c => parseInt((c as HTMLElement).style.width, 10) || DEFAULT_COL_W) });
            data.onUpdate();
          }
          window.removeEventListener('mousemove', onMove);
          window.removeEventListener('mouseup', onUp);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
      }} />
    </div>
  );
}

export default memo(GroupNode);
