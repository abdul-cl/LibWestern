'use client';

import { useId, useState } from 'react';
import Drop, { useClose } from '@/components/topbar/Drop';
import { atBounds, typedTime, wallText, wallValue } from '@/lib/map/time';
import { type TimePreset, timeChipLabel, timePresets } from '@/lib/mobile/time';

interface Props {
  at: string | null;
  onAt: (at: string | null) => void;
}

interface Choices {
  /** When the panel opened, as the date field writes it. */
  now: string;
  bounds: { min: string; max: string };
  picks: TimePreset[];
}

function choicesAt(now: Date): Choices {
  const bounds = atBounds(now);
  return { now: wallText(now), bounds, picks: timePresets(now, bounds) };
}

/** What the time panel holds. It is made anew each time the panel opens, so its picks do not drift while it is open. */
function Panel({ at, onAt }: Props) {
  const close = useClose();
  const [choices] = useState(() => choicesAt(new Date()));
  const [outside, setOutside] = useState(false);
  const hintId = useId();
  const value = wallValue(at);
  const pick = (next: string | null) => {
    onAt(next);
    close();
  };
  return (
    <>
      <div className="drop__picks">
        <button type="button" className="drop__pick" aria-pressed={at === null} onClick={() => pick(null)}>
          Now
        </button>
        {choices.picks.map(p => (
          <button key={p.label} type="button" className="drop__pick" aria-pressed={value === p.at} onClick={() => pick(p.at)}>
            {p.label}
          </button>
        ))}
      </div>
      <label className="time-field">
        <span>Pick a date and time</span>
        {/* Uncontrolled: writing state back into a half-typed field would wipe it. On Now it starts from the current
            time, so that picking just another day is enough. */}
        <input
          type="datetime-local"
          className="time-input"
          defaultValue={value || choices.now}
          min={choices.bounds.min}
          max={choices.bounds.max}
          aria-invalid={outside}
          aria-describedby={hintId}
          onChange={e => {
            const typed = typedTime(e.target.value, choices.bounds);
            setOutside(typed === 'outside');
            if (typed === 'ok') onAt(e.target.value);
          }}
          onBlur={e => {
            // A cleared, unfinished or out-of-range field goes back to the time still being shown.
            if (typedTime(e.target.value, choices.bounds) !== 'ok') e.target.value = value || choices.now;
          }}
        />
      </label>
      <p id={hintId} className="drop__hint" role="status">
        {outside ? 'Pick a time from yesterday to 30 days ahead.' : ''}
      </p>
    </>
  );
}

/** The top bar's time control: a chip showing the viewed time, opening a small panel of quick picks and a date field. */
export default function TimeChip({ at, onAt }: Props) {
  const label = timeChipLabel(at);
  return (
    <Drop label={label} spoken={`Show seats for ${label}`} chosen={at !== null} title="Show seats for">
      <Panel at={at} onAt={onAt} />
    </Drop>
  );
}
