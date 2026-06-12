import { memo, useCallback, useRef, useLayoutEffect } from 'react';
import { useReactFlow } from '@xyflow/react';
import { getState, updateGroup } from './state';
import type { GroupData } from './state';

const COL_PAD = 6; // td padding + border overhead per column

interface Props {
  data: { group: GroupData; onUpdate: () => void };
}

function GroupNode({ data }: Props) {
  const g = data.group;
  const cols = g.colMults.length;
  const cardW = getState().globalCardSize.width;
  const cardH = getState().globalCardSize.height;
  const rowH = cardH + 10;
  const rf = useReactFlow();

  // Column widths: n × (cardW + 4) + COL_PAD
  const colWidths = g.colMults.map(n => n * (cardW + 4) + COL_PAD);
  const totalW = colWidths.reduce((s, w) => s + w, 0);

  const adjustRows = useCallback((d: number) => {
    const nr = Math.max(1, Math.min(20, g.rows + d));
    updateGroup(g.id, { rows: nr });
    data.onUpdate();
  }, [g.id, g.rows]);

  const adjustCols = useCallback((d: number) => {
    const cm = [...g.colMults];
    if (d > 0) cm.push(1);
    else if (cm.length > 1) cm.pop();
    updateGroup(g.id, { colMults: cm });
    data.onUpdate();
  }, [g.id, g.colMults]);

  const adjustColMult = useCallback((colIdx: number, d: number) => {
    const cm = [...g.colMults];
    cm[colIdx] = Math.max(1, Math.min(10, cm[colIdx] + d));
    updateGroup(g.id, { colMults: cm });
    data.onUpdate();
  }, [g.id, g.colMults]);

  // Sync React Flow node height to content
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

  return (
    <div className="rf-group" ref={rootRef} data-group-id={g.id} style={{ borderColor: g.color, background: g.bgColor }}>
      {/* Header: row/col controls + title */}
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

      {/* Table */}
      <table className="rf-table" data-group-id={g.id} style={{ width: totalW }}>
        <colgroup>
          {colWidths.map((w, i) => <col key={i} style={{ width: w }} />)}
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

      {/* Column multiplier controls — float below group, left-aligned per column */}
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
    </div>
  );
}

export default memo(GroupNode);
