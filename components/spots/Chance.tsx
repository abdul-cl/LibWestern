import type { CSSProperties } from 'react';
import { statusColor } from '@/lib/map/theme';
import type { Estimate } from '@/lib/types';

/** A seat chance as a figure, with its status in words beside it. */
export default function Chance({ percent, label }: Pick<Estimate, 'percent' | 'label'>) {
  return (
    <span className="spots-chance" data-status={label} style={{ '--status': statusColor(label) } as CSSProperties}>
      {percent === null ? null : <span className="spots-chance__figure">{`${percent}%`}</span>}{' '}
      <span className="spots-chance__word">{label}</span>
    </span>
  );
}
