import type { CSSProperties } from 'react';
import type { BuildingSummary } from '@/lib/map/buildings';
import { statusColor } from '@/lib/map/theme';
import Section from './Section';

/** One line per floor, top floor first: its name, the seat chance as a bar and a figure, and what that means. */
export default function FloorsSection({ summary, defaultOpen = false }: { summary: BuildingSummary; defaultOpen?: boolean }) {
  const floors = [...summary.floors].reverse();
  const closed = floors.every(f => f.estimate.status === 'closed');
  return (
    <Section title="Floors" defaultOpen={defaultOpen}>
      {() =>
        closed ? (
          <p className="pnote">All {floors.length} floors are closed.</p>
        ) : (
          <ul className="floors">
            {floors.map(({ floor, estimate: { percent, label } }) => (
              <li key={floor} className="floor" data-status={label} style={{ '--status': statusColor(label) } as CSSProperties}>
                <span>{floor}</span>
                <span className="floor__bar" aria-hidden="true">
                  {percent === null ? null : <span style={{ width: `${percent}%` }} />}
                </span>
                <span className="floor__pct">{percent === null ? null : `${percent}%`}</span>
                <span className="floor__label">{label}</span>
              </li>
            ))}
          </ul>
        )
      }
    </Section>
  );
}
