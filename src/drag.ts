import { getState, updateCard, getCard } from './state';

// Card drag via native DOM events (same as X6 version but no coordinate conversion needed)
let dragInfo: {
  cardId: string; el: HTMLElement; clone: HTMLElement; startX: number; startY: number;
} | null = null;

export function initCardDrag() {
  document.addEventListener('mousedown', (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    const cardEl = target.closest('.rf-card') as HTMLElement | null;
    if (!cardEl || e.button !== 0) return;
    if (target.closest('input') || target.closest('button')) return;
    const cardId = cardEl.dataset.cardId;
    if (!cardId) return;
    const card = getState().cards.find(c => c.id === cardId);
    if (!card) return;

    e.preventDefault();
    e.stopPropagation();

    const clone = cardEl.cloneNode(true) as HTMLElement;
    clone.style.position = 'fixed';
    clone.style.zIndex = '9999';
    clone.style.pointerEvents = 'none';
    clone.style.opacity = '0.85';
    clone.style.left = e.clientX + 'px';
    clone.style.top = e.clientY + 'px';
    document.body.appendChild(clone);

    cardEl.style.opacity = '0.4';
    dragInfo = { cardId, el: cardEl, clone, startX: e.clientX, startY: e.clientY };
  }, true);

  window.addEventListener('mousemove', (e) => {
    if (!dragInfo) return;
    dragInfo.clone.style.left = e.clientX + 'px';
    dragInfo.clone.style.top = e.clientY + 'px';
  }, true);

  window.addEventListener('mouseup', (e) => {
    if (!dragInfo) return;
    dragInfo.el.style.opacity = '';
    dragInfo.clone.remove();
    const { cardId, el } = dragInfo;
    dragInfo = null;

    const tds = document.querySelectorAll('td[data-group]');
    let foundTd: HTMLElement | null = null;
    for (const td of tds) {
      const r = td.getBoundingClientRect();
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        foundTd = td as HTMLElement; break;
      }
    }

    if (foundTd) {
      const gid = foundTd.dataset.group!, row = parseInt(foundTd.dataset.row!, 10), col = parseInt(foundTd.dataset.col!, 10);
      updateCard(cardId, { groupId: gid, row, col, x: null, y: null });
      foundTd.appendChild(el);
    } else {
      // Buffer card — just track position in state, React re-renders
      const card = getCard(cardId);
      if (card) {
        if (el.parentElement) el.remove();
        updateCard(cardId, { groupId: null, row: null, col: null, x: e.clientX, y: e.clientY });
      }
    }
  }, true);
}

initCardDrag();
