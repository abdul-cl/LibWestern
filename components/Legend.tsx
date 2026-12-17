import { STATUS_COLORS } from '@/lib/map/theme';
import type { Label } from '@/lib/types';

const ORDER: Label[] = ['Lots of space', 'Filling up', 'Tight', 'Very unlikely', 'Closed', 'Unknown'];

export default function Legend() {
  return (
    <ul className="legend" aria-label="Seat chance colours">
      {ORDER.map(l => (
        <li key={l}>
          <span className="dot" style={{ background: STATUS_COLORS[l] }} />
          {l}
        </li>
      ))}
    </ul>
  );
}
