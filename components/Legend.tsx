'use client';

import { useState } from 'react';
import { STATUS_COLORS } from '@/lib/map/theme';
import type { Label } from '@/lib/types';

export const LEGEND_ORDER: Label[] = ['Lots of space', 'Filling up', 'Tight', 'Very unlikely', 'Closed', 'Unknown'];

/** The colour key. On phones (see globals.css) it collapses into a "Key" chip that toggles the list. */
export default function Legend() {
  const [open, setOpen] = useState(false);
  return (
    <div className={open ? 'legend is-open' : 'legend'}>
      <button type="button" className="legend__toggle" aria-expanded={open} aria-controls="legend-list" onClick={() => setOpen(o => !o)}>
        Key
      </button>
      <ul id="legend-list" className="legend__list" aria-label="Seat chance colours">
        {LEGEND_ORDER.map(l => (
          <li key={l}>
            <span className="dot" style={{ background: STATUS_COLORS[l] }} />
            {l}
          </li>
        ))}
      </ul>
    </div>
  );
}
