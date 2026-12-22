import { STATUS_COLORS } from '@/lib/map/theme';
import type { Label } from '@/lib/types';

export const LEGEND_ORDER: Label[] = ['Lots of space', 'Filling up', 'Tight', 'Very unlikely', 'Closed', 'Unknown'];

/** The four seat chances, best first: they read as a scale. The rest are not a chance, so they stand apart. */
const SCALE = LEGEND_ORDER.slice(0, 4);
const APART = LEGEND_ORDER.slice(4);

/** The map's colour key. Desktop only: the phone list has its own. */
export default function Legend() {
  return (
    <div className="legend" role="group" aria-label="Seat chance colours">
      <div className="legend__scale">
        <ul className="legend__steps">
          {SCALE.map(l => (
            <li key={l} title={l} style={{ background: STATUS_COLORS[l] }}>
              <span className="legend__name">{l}</span>
            </li>
          ))}
        </ul>
        <div className="legend__ends" aria-hidden="true">
          <span>{SCALE[0]}</span>
          <span>{SCALE[SCALE.length - 1]}</span>
        </div>
      </div>
      <ul className="legend__apart">
        {APART.map(l => (
          <li key={l}>
            <span className="legend__swatch" style={{ background: STATUS_COLORS[l] }} />
            {l}
          </li>
        ))}
      </ul>
    </div>
  );
}
