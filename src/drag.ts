import { getState, updateCard, getGroup } from './state';

// Card drag via native DOM events for cards inside group tables.
// (Free-floating cards are React Flow nodes — handled by App.tsx onNodeDragStop.)
let dragInfo: {
  cardId: string; el: HTMLElement; clone: HTMLElement | null;
  startX: number; startY: number; offsetX: number; offsetY: number;
} | null = null;

const DRAG_THRESHOLD = 3;

export function initCardDrag() {
  document.addEventListener('mousedown', (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const cardEl = target.closest('.rf-card') as HTMLElement | null;
    if (!cardEl || e.button !== 0) return;
    if (cardEl.classList.contains('rf-card-buffer')) return;
    if (target.closest('input') || target.closest('button')) return;
    const cardId = cardEl.dataset.cardId;
    if (!cardId) return;
    const card = getState().cards.find(c => c.id === cardId);
    if (!card) return;

    e.preventDefault();
    e.stopPropagation();

    const rect = cardEl.getBoundingClientRect();
    const offsetX = e.clientX - rect.left;
    const offsetY = e.clientY - rect.top;

    // Dim original, but don't create clone until drag actually starts
    cardEl.style.opacity = '0.4';
    dragInfo = { cardId, el: cardEl, clone: null, startX: e.clientX, startY: e.clientY, offsetX, offsetY };
  }, true);

  window.addEventListener('mousemove', (e) => {
    if (!dragInfo) return;
    // Check if drag threshold exceeded
    if (!dragInfo.clone) {
      if (Math.abs(e.clientX - dragInfo.startX) < DRAG_THRESHOLD && Math.abs(e.clientY - dragInfo.startY) < DRAG_THRESHOLD) return;
      // Start visual drag — create clone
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
  }, true);

  window.addEventListener('mouseup', (e) => {
    if (!dragInfo) return;
    dragInfo.el.style.opacity = '';

    const { cardId, clone, startX, startY, offsetX, offsetY } = dragInfo;
    dragInfo = null;

    if (clone) {
      clone.remove();
    } else {
      // Click without drag — select the card
      window.dispatchEvent(new CustomEvent('workflow:select-card', { detail: { cardId } }));
      return;
    }

    // Use card center for drop target detection
    const cx = e.clientX - offsetX + getState().globalCardSize.width / 2;
    const cy = e.clientY - offsetY + getState().globalCardSize.height / 2;

    const tds = document.querySelectorAll('td[data-group]');
    let foundTd: HTMLElement | null = null;
    for (const td of tds) {
      const r = td.getBoundingClientRect();
      if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) {
        foundTd = td as HTMLElement; break;
      }
    }

    if (foundTd) {
      const gid = foundTd.dataset.group!, row = parseInt(foundTd.dataset.row!, 10), col = parseInt(foundTd.dataset.col!, 10);
      const g = getGroup(gid);
      const bgColor = g?.rowColors?.[row - 1];
      updateCard(cardId, { groupId: gid, row, col, x: null, y: null, ...(bgColor ? { bgColor } : {}) });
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
