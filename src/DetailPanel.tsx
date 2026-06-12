import { useState, useEffect } from 'react';
import { getState, subscribe, selectItem, updateGroup, updateCard, removeGroup, removeCard, getSelected } from './state';

const PRESET_COLORS = [
  '#ffffff', '#f8f9fa', '#e9ecef', '#dee2e6', '#ced4da', '#adb5bd', '#6c757d', '#495057', '#343a40', '#212529',
  '#ffcdd2', '#ef9a9a', '#e57373', '#f44336', '#d32f2f', '#b71c1c', '#c62828', '#e53935', '#ff8a80', '#ff5252',
  '#bbdefb', '#90caf9', '#64b5f6', '#42a5f5', '#2196f3', '#1976d2', '#1565c0', '#0d47a1', '#82b1ff', '#448aff',
  '#c8e6c9', '#a5d6a7', '#81c784', '#66bb6a', '#4caf50', '#388e3c', '#2e7d32', '#1b5e20', '#b9f6ca', '#69f0ae',
  '#fff9c4', '#fff176', '#ffee58', '#ffca28', '#ffc107', '#ff8f00', '#ff6f00', '#e65100', '#ffe57f', '#ffd740',
  '#e1bee7', '#ce93d8', '#ba68c8', '#ab47bc', '#9c27b0', '#7b1fa2', '#6a1b9a', '#4a148c', '#ea80fc', '#e040fb',
  '#b2dfdb', '#80cbc4', '#4db6ac', '#26a69a', '#009688', '#00796b', '#00695c', '#004d40', '#a7ffeb', '#64ffda',
];

function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rf-color-picker">
      <label className="rf-detail-label">{label}</label>
      <div className="rf-color-current" onClick={() => setOpen(o => !o)}>
        <span className="rf-color-swatch" style={{ background: value }} />
        <span className="rf-color-val">{value}</span>
      </div>
      {open && (
        <div className="rf-color-popup">
          <div className="rf-color-grid">
            {PRESET_COLORS.map(c => (
              <div
                key={c}
                className={`rf-color-cell${value === c ? ' rf-color-cell--active' : ''}`}
                style={{ background: c }}
                onClick={() => { onChange(c); setOpen(false); }}
                title={c}
              />
            ))}
          </div>
          <div className="rf-color-custom">
            <input type="color" value={value} onChange={e => onChange(e.target.value)} />
            <span>Custom</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DetailPanel() {
  const [, setTick] = useState(0);
  const sel = getSelected();

  useEffect(() => {
    const unsub = subscribe(() => setTick(t => t + 1));
    return () => { unsub(); };
  }, []);

  if (!sel) return null;

  const { type, data } = sel;

  const handleTitleChange = (title: string) => {
    if (type === 'group') updateGroup(data.id, { title });
    else updateCard(data.id, { title });
    window.dispatchEvent(new CustomEvent('workflow:drag'));
  };

  const handleBorderColorChange = (color: string) => {
    if (type === 'group') updateGroup(data.id, { color });
    else updateCard(data.id, { color });
    window.dispatchEvent(new CustomEvent('workflow:drag'));
  };

  const handleBgColorChange = (bgColor: string) => {
    if (type === 'group') updateGroup(data.id, { bgColor });
    else updateCard(data.id, { bgColor });
    window.dispatchEvent(new CustomEvent('workflow:drag'));
  };

  const handleRowColorChange = (rowIdx: number, color: string) => {
    if (type !== 'group') return;
    const rc = [...(data as any).rowColors];
    rc[rowIdx] = color;
    updateGroup(data.id, { rowColors: rc });
    // Apply to all existing cards in this row
    const s = getState();
    s.cards.filter(c => c.groupId === data.id && c.row === rowIdx + 1).forEach(c => {
      updateCard(c.id, { bgColor: color || '#eff6ff' });
    });
    window.dispatchEvent(new CustomEvent('workflow:drag'));
  };

  const handleDelete = () => {
    if (type === 'group') removeGroup(data.id);
    else removeCard(data.id);
    selectItem(null);
    window.dispatchEvent(new CustomEvent('workflow:drag'));
  };

  const handleDeselect = () => {
    selectItem(null);
    window.dispatchEvent(new CustomEvent('workflow:drag'));
  };

  return (
    <div className="rf-detail-panel">
      <div className="rf-detail-header">
        <span className="rf-detail-type">{type === 'group' ? '📁 Group' : '📋 Card'}</span>
        <button className="rf-detail-close" onClick={handleDeselect}>✕</button>
      </div>

      <label className="rf-detail-label">Title</label>
      <textarea
        className="rf-detail-input"
        value={data.title}
        onChange={e => handleTitleChange(e.target.value)}
        rows={3}
      />

      <ColorPicker label="Border Color" value={data.color} onChange={handleBorderColorChange} />
      <ColorPicker label="Background" value={data.bgColor} onChange={handleBgColorChange} />

      {type === 'group' && (
        <div className="rf-detail-rows">
          <label className="rf-detail-label">Row Colors</label>
          {(data as any).rowColors?.map((rc: string, i: number) => (
            <div key={i} className="rf-detail-row-item">
              <span className="rf-detail-row-num">Row {i + 1}</span>
              <span className="rf-detail-row-swatch" style={{ background: rc || 'transparent' }} />
              <input type="color" value={rc || '#eff6ff'}
                onChange={e => handleRowColorChange(i, e.target.value)} />
              {rc && <button className="rf-detail-row-clear" onClick={() => handleRowColorChange(i, '')}>✕</button>}
            </div>
          ))}
        </div>
      )}

      <button className="rf-detail-delete" onClick={handleDelete}>
        🗑 Delete
      </button>
    </div>
  );
}
