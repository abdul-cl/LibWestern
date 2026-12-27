import type { CSSProperties } from 'react';
import Lock from '@/components/study/Lock';
import { statusColor } from '@/lib/map/theme';
import type { Estimate } from '@/lib/types';

/** In place of the chance, where the seats are kept for others. */
export const Kept = ({ who }: { who: string }) => (
  <span className="spots-kept">
    <Lock />
    Only for {who}
  </span>
);

/** A seat chance as a figure, with its status in words beside it. */
export default function Chance({ percent, label }: Pick<Estimate, 'percent' | 'label'>) {
  return (
    <span className="spots-chance" data-status={label} style={{ '--status': statusColor(label) } as CSSProperties}>
      {percent === null ? null : <span className="spots-chance__figure">{`${percent}%`}</span>}{' '}
      <span className="spots-chance__word">{label}</span>
    </span>
  );
}
