import { getState, updateCard } from './state';

// Card drag via native DOM events for cards inside group tables.
// (Free-floating cards are React Flow nodes — handled by App.tsx onNodeDragStop.)
let dragInfo: {
  cardId: string; el: HTMLElement; clone: HTMLElement;
  startX: number; startY: number; offsetX: number; offsetY: number;
} | null = null;

export function initCardDrag() {
  document.addEventListener('mousedown', (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const cardEl = target.closest('.rf-card') as HTMLElement | null;
    if (!cardEl || e.button !== 0) return;
    // Free-floating cards (CardNode) are dragged by React Flow — skip native handling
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

    const clone = cardEl.cloneNode(true) as HTMLElement;
    clone.style.position = 'fixed';
    clone.style.zIndex = '9999';
    clone.style.pointerEvents = 'none';
    clone.style.opacity = '0.85';
    clone.style.left = rect.left + 'px';
    clone.style.top = rect.top + 'px';
    document.body.appendChild(clone);

    cardEl.style.opacity = '0.4';
    dragInfo = { cardId, el: cardEl, clone, startX: e.clientX, startY: e.clientY, offsetX, offsetY };
  }, true);

  window.addEventListener('mousemove', (e) => {
    if (!dragInfo) return;
    dragInfo.clone.style.left = (e.clientX - dragInfo.offsetX) + 'px';
    dragInfo.clone.style.top = (e.clientY - dragInfo.offsetY) + 'px';
  }, true);

  window.addEventListener('mouseup', (e) => {
    if (!dragInfo) return;
    dragInfo.el.style.opacity = '';
    dragInfo.clone.remove();
    const { cardId, startX, startY, offsetX, offsetY } = dragInfo;
    dragInfo = null;

    // Click without drag — select the card
    if (Math.abs(e.clientX - startX) < 3 && Math.abs(e.clientY - startY) < 3) {
      window.dispatchEvent(new CustomEvent('workflow:select-card', { detail: { cardId } }));
      return;
    }

    // Use card center (not mouse) for drop target detection
    const cx = e.clientX - offsetX + getState().globalCardSize.width / 2;
    const cy = e.clientY - offsetY + getState().globalCardSize.height / 2;

    // Check if dropped on a group table cell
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
      updateCard(cardId, { groupId: gid, row, col, x: null, y: null });
    } else {
      // Dropped outside any group — become free-floating card
      // Convert screen coords to flow coords via global ReactFlow instance
      const rf = (window as any).__reactFlow;
      const pos = rf
        ? rf.screenToFlowPosition({ x: e.clientX - offsetX, y: e.clientY - offsetY })
        : { x: e.clientX - offsetX, y: e.clientY - offsetY };
      updateCard(cardId, { groupId: null, row: null, col: null, x: pos.x, y: pos.y });
    }
    // Let React re-render — no direct DOM manipulation
    window.dispatchEvent(new CustomEvent('workflow:drag'));
  }, true);
}

initCardDrag();
