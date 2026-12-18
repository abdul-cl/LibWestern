import type { BuildingSummary } from '@/lib/map/buildings';
import { statusColor } from '@/lib/map/theme';
import Section from './Section';

/** One row per floor, top floor first, with a bar in the floor's seat-chance colour. */
export default function FloorsSection({ summary, defaultOpen = false }: { summary: BuildingSummary; defaultOpen?: boolean }) {
  const floors = [...summary.floors].reverse();
  return (
    <Section title="Floors" hint={`${floors.length} floors`} defaultOpen={defaultOpen}>
      {() => (
        <ul className="floors">
          {floors.map(f => (
            <li key={f.floor} className="floor-row">
              <span className="floor-row__name">{f.floor}</span>
              <span className="bar" aria-hidden="true">
                <span className="bar__fill" style={{ width: `${f.estimate.percent ?? 0}%`, background: statusColor(f.estimate.label) }} />
              </span>
              <span className="floor-row__pct">{f.estimate.percent === null ? '—' : `${f.estimate.percent}%`}</span>
              <span className="floor-row__label" style={{ color: statusColor(f.estimate.label) }}>
                {f.estimate.label}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
