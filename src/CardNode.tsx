import { memo } from 'react';
import { getState } from './state';
import type { CardData } from './state';

function CardNode({ data }: { data: { card: CardData } }) {
  const c = data.card;
  const s = getState();
  return (
    <div className="rf-card rf-card-buffer" data-card-id={c.id} title={c.title}
      style={{ width: s.globalCardSize.width, height: s.globalCardSize.height, borderColor: c.color, background: c.bgColor }}>
      <span className="rf-card-text">{c.title}</span>
    </div>
  );
}

export default memo(CardNode);
