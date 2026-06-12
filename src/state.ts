export interface GroupData {
  id: string;
  title: string;
  x: number;
  y: number;
  rows: number;
  colWidths: number[];
  color: string;
  bgColor: string;
  rowColors: string[];
}

export interface CardData {
  id: string;
  title: string;
  color: string;
  bgColor: string;
  groupId: string | null;
  row: number | null;
  col: number | null;
  x: number | null;
  y: number | null;
}

export interface WorkflowData {
  version: 2;
  groups: GroupData[];
  cards: CardData[];
}

export interface AppState {
  groups: GroupData[];
  cards: CardData[];
  globalCardSize: { width: number; height: number };
  selectedId: string | null;
}

const state: AppState = {
  groups: [],
  cards: [],
  globalCardSize: { width: 80, height: 40 },
  selectedId: null,
};

type Listener = () => void;
const listeners = new Set<Listener>();
function notify() { listeners.forEach(fn => fn()); }

export function getState() { return state; }
export function subscribe(fn: Listener) { listeners.add(fn); return () => listeners.delete(fn); }

let gid = 0;
export function nextGroupId() { return `group-${++gid}`; }
export function addGroup(g: GroupData) { state.groups.push(g); notify(); }
export function removeGroup(id: string) { const i = state.groups.findIndex(g => g.id === id); if (i !== -1) state.groups.splice(i, 1); notify(); }
export function getGroup(id: string) { return state.groups.find(g => g.id === id); }
export function updateGroup(id: string, p: Partial<GroupData>) {
  const g = getGroup(id); if (!g) return;
  const prevRows = g.rows;
  Object.assign(g, p);
  // Auto-pad/trim rowColors when rows change
  if (p.rows !== undefined && p.rows !== prevRows) {
    while (g.rowColors.length < g.rows) g.rowColors.push('#eff6ff');
    g.rowColors.length = g.rows;
  }
  notify();
}

let cid = 0;
export function nextCardId() { return `card-${++cid}`; }
export function addCard(c: CardData) { state.cards.push(c); notify(); }
export function removeCard(id: string) { const i = state.cards.findIndex(c => c.id === id); if (i !== -1) state.cards.splice(i, 1); notify(); }
export function getCard(id: string) { return state.cards.find(c => c.id === id); }
export function updateCard(id: string, p: Partial<CardData>) { const c = getCard(id); if (c) Object.assign(c, p); notify(); }
export function selectItem(id: string | null) { state.selectedId = id; notify(); }
export function getSelected() {
  if (!state.selectedId) return null;
  if (state.selectedId.startsWith('group-')) {
    const g = state.groups.find(g => g.id === state.selectedId);
    return g ? { type: 'group' as const, data: g } : null;
  }
  if (state.selectedId.startsWith('card-')) {
    const c = state.cards.find(c => c.id === state.selectedId);
    return c ? { type: 'card' as const, data: c } : null;
  }
  return null;
}
