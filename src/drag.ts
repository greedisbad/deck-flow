import { getState, updateCard, getGroup } from './state';

let dragInfo: {
  cardId: string; el: HTMLElement; clone: HTMLElement | null;
  startX: number; startY: number; offsetX: number; offsetY: number;
} | null = null;

const DRAG_THRESHOLD = 3;

// --- Drop indicator (vertical blue line) ---
let lineEl: HTMLElement | null = null;
function getLine(): HTMLElement {
  if (!lineEl) {
    lineEl = document.createElement('div');
    lineEl.className = 'rf-drop-line';
    document.body.appendChild(lineEl);
  }
  return lineEl;
}
function hideLine() { if (lineEl) lineEl.style.display = 'none'; }

function showLineInTd(td: HTMLElement, cx: number, cy: number) {
  // Exclude the card being dragged (opacity 0.4) from layout calculation
  const cards = Array.from(td.querySelectorAll('.rf-card')).filter(c =>
    c !== dragInfo?.el
  ) as HTMLElement[];
  const r = td.getBoundingClientRect();
  const cardH = getState().globalCardSize.height;
  const line = getLine();

  if (cards.length === 0) {
    line.style.display = 'none';
    return;
  }

  // Group cards by visual row (rounded Y)
  const rows = new Map<number, HTMLElement[]>();
  for (const c of cards) {
    const y = Math.round(c.getBoundingClientRect().top);
    if (!rows.has(y)) rows.set(y, []);
    rows.get(y)!.push(c);
  }

  // Find the row closest to cursor Y
  let bestRow: HTMLElement[] = [];
  let bestY = r.top;
  let bestDist = Infinity;
  for (const [y, cds] of rows) {
    const dist = Math.abs(y + cardH / 2 - cy);
    if (dist < bestDist) { bestDist = dist; bestY = y; bestRow = cds; }
  }

  // Sort row cards by X and find insertion point
  bestRow.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
  let x = r.left + 3;
  for (const c of bestRow) {
    const cr = c.getBoundingClientRect();
    if (cx < cr.left + cr.width / 2) { x = cr.left - 1; break; }
    x = cr.right + 3;
  }

  line.style.left = x + 'px';
  line.style.top = bestY + 'px';
  line.style.height = cardH + 'px';
  line.style.display = 'block';
}

function findTargetTd(cx: number, cy: number): HTMLElement | null {
  const tds = document.querySelectorAll('td[data-group]');
  for (const td of tds) {
    const r = td.getBoundingClientRect();
    if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) {
      return td as HTMLElement;
    }
  }
  return null;
}

// --- Drag handlers ---
export function initCardDrag() {
  document.addEventListener('mousedown', (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const cardEl = target.closest('.rf-card') as HTMLElement | null;
    if (!cardEl || e.button !== 0) return;
    if (cardEl.classList.contains('rf-card-buffer')) return;
    if (target.closest('input') || target.closest('button')) return;
    const cardId = cardEl.dataset.cardId;
    if (!cardId) return;
    if (!getState().cards.find(c => c.id === cardId)) return;

    e.preventDefault();
    e.stopPropagation();

    const rect = cardEl.getBoundingClientRect();
    dragInfo = {
      cardId, el: cardEl, clone: null,
      startX: e.clientX, startY: e.clientY,
      offsetX: e.clientX - rect.left, offsetY: e.clientY - rect.top,
    };
    cardEl.style.opacity = '0.4';
  }, true);

  window.addEventListener('mousemove', (e) => {
    if (!dragInfo) return;

    if (!dragInfo.clone) {
      if (Math.abs(e.clientX - dragInfo.startX) < DRAG_THRESHOLD && Math.abs(e.clientY - dragInfo.startY) < DRAG_THRESHOLD) return;
      const rect = dragInfo.el.getBoundingClientRect();
      const clone = dragInfo.el.cloneNode(true) as HTMLElement;
      clone.style.position = 'fixed';
      clone.style.zIndex = '9999';
      clone.style.pointerEvents = 'none';
      clone.style.opacity = '0.85';
      clone.style.left = rect.left + 'px';
      clone.style.top = rect.top + 'px';
      document.body.appendChild(clone);
      dragInfo.clone = clone;
    }

    dragInfo.clone.style.left = (e.clientX - dragInfo.offsetX) + 'px';
    dragInfo.clone.style.top = (e.clientY - dragInfo.offsetY) + 'px';

    // Show insertion line
    const cw = getState().globalCardSize.width;
    const ch = getState().globalCardSize.height;
    const cx = e.clientX - dragInfo.offsetX + cw / 2;
    const cy = e.clientY - dragInfo.offsetY + ch / 2;
    const td = findTargetTd(cx, cy);
    if (td) showLineInTd(td, cx, cy);
    else hideLine();
  }, true);

  window.addEventListener('mouseup', (e) => {
    if (!dragInfo) return;
    dragInfo.el.style.opacity = '';
    hideLine();

    const { cardId, clone, offsetX, offsetY } = dragInfo;
    dragInfo = null;
    if (clone) clone.remove();

    if (!clone) {
      window.dispatchEvent(new CustomEvent('workflow:select-card', { detail: { cardId } }));
      return;
    }

    const cw = getState().globalCardSize.width;
    const ch = getState().globalCardSize.height;
    const cx = e.clientX - offsetX + cw / 2;
    const cy = e.clientY - offsetY + ch / 2;
    const td = findTargetTd(cx, cy);

    if (td) {
      const gid = td.dataset.group!, row = parseInt(td.dataset.row!, 10), col = parseInt(td.dataset.col!, 10);
      const g = getGroup(gid);
      const bgColor = g?.rowColors?.[row - 1];
      updateCard(cardId, { groupId: gid, row, col, x: null, y: null, ...(bgColor ? { bgColor } : {}) });

      // Reorder cards array to match drop position
      const s = getState();
      const idx = s.cards.findIndex(c => c.id === cardId);
      if (idx !== -1) {
        const [moved] = s.cards.splice(idx, 1);
        // Insert before the first same-cell card that's visually after the cursor
        let insertAt = s.cards.length;
        for (let i = 0; i < s.cards.length; i++) {
          const c = s.cards[i];
          if (c.groupId !== gid || c.row !== row || c.col !== col) continue;
          const el = document.querySelector(`[data-card-id="${c.id}"]`) as HTMLElement;
          if (!el) continue;
          const cr = el.getBoundingClientRect();
          const cMidY = cr.top + cr.height / 2;
          if (cy < cMidY || (Math.abs(cy - cMidY) < cr.height / 2 && cx < cr.left + cr.width / 2)) {
            insertAt = i; break;
          }
        }
        s.cards.splice(insertAt, 0, moved);
      }
    } else {
      const rf = (window as any).__reactFlow;
      const pos = rf
        ? rf.screenToFlowPosition({ x: e.clientX - offsetX, y: e.clientY - offsetY })
        : { x: e.clientX - offsetX, y: e.clientY - offsetY };
      updateCard(cardId, { groupId: null, row: null, col: null, x: pos.x, y: pos.y });
    }
    window.dispatchEvent(new CustomEvent('workflow:drag'));
  }, true);
}

initCardDrag();
