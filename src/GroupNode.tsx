import { memo, useCallback, useRef, useLayoutEffect, useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useReactFlow } from '@xyflow/react';
import { getState, updateGroup, insertRowAt, deleteRowAt, insertColAt, deleteColAt } from './state';
import type { GroupData } from './state';

const COL_PAD = 6;

interface Props {
  data: { group: GroupData; onUpdate: () => void };
}

interface CtxMenu {
  rowIdx: number;
  colIdx: number;
  x: number;
  y: number;
}

function GroupNode({ data }: Props) {
  const g = data.group;
  const cols = g.colMults.length;
  const cardW = getState().globalCardSize.width;
  const cardH = getState().globalCardSize.height;
  const rowH = cardH + 10;
  const rf = useReactFlow();

  const colWidths = g.colMults.map(n => n * (cardW + 4) + COL_PAD);
  const totalW = colWidths.reduce((s, w) => s + w, 0);

  // --- Context menu ---
  const [ctxMenu, setCtxMenu] = useState<CtxMenu | null>(null);
  const closeMenu = useCallback(() => setCtxMenu(null), []);

  useEffect(() => {
    if (!ctxMenu) return;
    const close = () => setCtxMenu(null);
    window.addEventListener('click', close);
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('keydown', close);
    };
  }, [ctxMenu]);

  // --- Row/Col mutations (called from context menu) ---
  const doInsertRow = useCallback((above: boolean) => {
    if (!ctxMenu) return;
    const atRow = above ? ctxMenu.rowIdx : ctxMenu.rowIdx + 1;
    insertRowAt(g.id, atRow);
    setCtxMenu(null);
    data.onUpdate();
  }, [ctxMenu, g.id]);

  const doDeleteRow = useCallback(() => {
    if (!ctxMenu) return;
    deleteRowAt(g.id, ctxMenu.rowIdx);
    setCtxMenu(null);
    data.onUpdate();
  }, [ctxMenu, g.id]);

  const doInsertCol = useCallback((left: boolean) => {
    if (!ctxMenu) return;
    const atCol = left ? ctxMenu.colIdx : ctxMenu.colIdx + 1;
    insertColAt(g.id, atCol);
    setCtxMenu(null);
    data.onUpdate();
  }, [ctxMenu, g.id]);

  const doDeleteCol = useCallback(() => {
    if (!ctxMenu) return;
    deleteColAt(g.id, ctxMenu.colIdx);
    setCtxMenu(null);
    data.onUpdate();
  }, [ctxMenu, g.id]);

  const adjustColMult = useCallback((colIdx: number, d: number) => {
    const cm = [...g.colMults];
    cm[colIdx] = Math.max(1, Math.min(10, cm[colIdx] + d));
    updateGroup(g.id, { colMults: cm });
    data.onUpdate();
  }, [g.id, g.colMults]);

  // --- Sync React Flow node dimensions ---
  const rootRef = useRef<HTMLDivElement>(null);
  const prevDim = useRef({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const h = el.getBoundingClientRect().height;
    const w = totalW + 16;
    if (prevDim.current.w === w && prevDim.current.h === h) return;
    prevDim.current = { w, h };
    rf.updateNode(g.id, { style: { width: w, height: h } });
  });

  const cards = getState().cards.filter(c => c.groupId === g.id);

  const onTableCtx = (e: React.MouseEvent) => {
    e.preventDefault();
    const td = (e.target as HTMLElement).closest('td[data-row]') as HTMLElement;
    if (!td) return;
    const rowIdx = parseInt(td.dataset.row!, 10) - 1;
    const colIdx = parseInt(td.dataset.col!, 10) - 1;
    setCtxMenu({ rowIdx, colIdx, x: e.clientX, y: e.clientY });
  };

  return (
    <div className="rf-group" ref={rootRef} data-group-id={g.id} style={{ borderColor: g.color, background: g.bgColor }}>
      {/* Header: title only */}
      <div className="rf-group-header">
        <div className="rf-group-controls">
          <span>{g.rows}R × {cols}C</span>
        </div>
        <span className="rf-group-title">{g.title}</span>
      </div>

      {/* Table */}
      <table className="rf-table" data-group-id={g.id} style={{ width: totalW }}>
        <colgroup>
          {colWidths.map((w, i) => <col key={i} style={{ width: w }} />)}
        </colgroup>
        <tbody>
          {Array.from({ length: g.rows }, (_, r) => (
            <tr key={r} className="rf-row">
              {Array.from({ length: cols }, (_, c) => (
                <td key={c} data-group={g.id} data-row={r + 1} data-col={c + 1}
                  onContextMenu={onTableCtx}
                  style={{ height: rowH }}>
                  {cards.filter(card => card.row === r + 1 && card.col === c + 1).map(card => (
                    <div key={card.id}
                      className={`rf-card nodrag${getState().selectedId === card.id ? ' rf-card-selected' : ''}`}
                      data-card-id={card.id} title={card.title}
                      style={{ width: cardW, height: cardH, borderColor: card.color, background: card.bgColor }}>
                      <span className="rf-card-text">{card.title}</span>
                    </div>
                  ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {/* Column multiplier controls — float below group */}
      <div className="rf-col-mults">
        {g.colMults.map((n, i) => (
          <div key={i} className="rf-col-mult-item" style={{ width: colWidths[i] }}>
            <div className="rf-col-mult-ctrl">
              <button onClick={() => adjustColMult(i, -1)} disabled={n <= 1}>−</button>
              <span>{n}</span>
              <button onClick={() => adjustColMult(i, 1)} disabled={n >= 10}>+</button>
            </div>
          </div>
        ))}
      </div>

      {/* Context menu popup — portal to body to escape React Flow transforms */}
      {ctxMenu && createPortal(
        <div className="rf-ctx-menu" style={{ left: ctxMenu.x, top: ctxMenu.y }}>
          <div className="rf-ctx-group-label">Row {ctxMenu.rowIdx + 1}</div>
          <button onClick={() => doInsertRow(true)}>Insert Row Above</button>
          <button onClick={() => doInsertRow(false)}>Insert Row Below</button>
          <button onClick={doDeleteRow} disabled={g.rows <= 1}>Delete This Row</button>
          <div className="rf-ctx-sep" />
          <div className="rf-ctx-group-label">Col {ctxMenu.colIdx + 1}</div>
          <button onClick={() => doInsertCol(true)}>Insert Column Left</button>
          <button onClick={() => doInsertCol(false)}>Insert Column Right</button>
          <button onClick={doDeleteCol} disabled={g.colMults.length <= 1}>Delete This Column</button>
        </div>,
        document.body
      )}
    </div>
  );
}

export default memo(GroupNode);
