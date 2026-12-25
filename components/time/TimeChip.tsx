'use client';

import { type FocusEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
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

/** The top bar's time control: a chip showing the viewed time, opening a small panel of quick picks and a date field. */
export default function TimeChip({ at, onAt }: Props) {
  // Captured when the panel opens, so the picks (and which one is marked) do not drift while it is open.
  const [choices, setChoices] = useState<Choices | null>(null);
  const [outside, setOutside] = useState(false);
  const open = choices !== null;
  const panelId = useId();
  const hintId = useId();
  const titleId = useId();
  const chip = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);
  const label = timeChipLabel(at);
  const value = wallValue(at);

  const show = () => {
    const now = new Date();
    const bounds = atBounds(now);
    setOutside(false);
    setChoices({ now: wallText(now), bounds, picks: timePresets(now, bounds) });
  };
  const close = useCallback(() => {
    setChoices(null);
    chip.current?.focus({ preventScroll: true });
  }, []);
  const pick = (next: string | null) => {
    onAt(next);
    close();
  };
  // Tabbing away closes the panel and leaves focus where it went. A press on nothing focusable has no target; the
  // backdrop handles that.
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setChoices(null);
  };

  // Esc closes the panel and nothing else: this runs first (capture) and stops the key reaching the place-closing listener.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, close]);

  useEffect(() => {
    if (open) first.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    <div className="time" onBlur={onBlur}>
      <button
        ref={chip}
        type="button"
        className={`time-chip${at !== null ? ' time-chip--set' : ''}`}
        aria-label={`Show seats for ${label}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? close() : show())}
      >
        <span>{label}</span>
        <svg className="time-chip__chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? <div className="time-backdrop" onClick={close} aria-hidden="true" /> : null}
      <div id={panelId} className="time-panel" role="dialog" aria-labelledby={titleId} hidden={!open}>
        {choices ? (
          <>
            <p id={titleId} className="time-panel__title">
              Show seats for
            </p>
            <div className="time-panel__picks">
              <button ref={first} type="button" className="time-pick" aria-pressed={at === null} onClick={() => pick(null)}>
                Now
              </button>
              {choices.picks.map(p => (
                <button key={p.label} type="button" className="time-pick" aria-pressed={value === p.at} onClick={() => pick(p.at)}>
                  {p.label}
                </button>
              ))}
            </div>
            <label className="time-panel__field">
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
            <p id={hintId} className="time-panel__hint" role="status">
              {outside ? 'Pick a time from yesterday to 30 days ahead.' : ''}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}
