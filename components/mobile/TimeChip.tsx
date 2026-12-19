'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { atBounds } from '@/lib/map/time';
import { timeChipLabel, timePresets } from '@/lib/mobile/time';

interface Props {
  at: string | null;
  onAt: (at: string | null) => void;
}

/** The phone top bar's time control: a chip showing the viewed time, opening a small panel of quick picks. */
export default function TimeChip({ at, onAt }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const chip = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    chip.current?.focus({ preventScroll: true });
  };

  // Esc closes the panel and nothing else: this runs first (capture) and stops the key reaching the place-closing listener.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
      chip.current?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open]);

  useEffect(() => {
    if (open) first.current?.focus({ preventScroll: true });
  }, [open]);

  const now = new Date();
  const bounds = atBounds(now);
  const pick = (value: string | null) => {
    onAt(value);
    close();
  };

  return (
    <>
      <button
        ref={chip}
        type="button"
        className={`time-chip${at !== null ? ' time-chip--set' : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span>{timeChipLabel(at)}</span>
        <svg className="time-chip__chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? <div className="time-backdrop" onClick={close} aria-hidden="true" /> : null}
      <div id={panelId} className="time-panel" role="dialog" aria-label="Show seats for" hidden={!open}>
        {open ? (
          <>
            <h2 className="time-panel__title">Show seats for</h2>
            <div className="time-panel__picks">
              <button ref={first} type="button" className="time-pick" aria-pressed={at === null} onClick={() => pick(null)}>
                Now
              </button>
              {timePresets(now, bounds).map(p => (
                <button key={p.label} type="button" className="time-pick" aria-pressed={at === p.at} onClick={() => pick(p.at)}>
                  {p.label}
                </button>
              ))}
            </div>
            <label className="time-panel__field">
              <span>Pick a date and time</span>
              <input
                type="datetime-local"
                className="time-input"
                value={at ?? ''}
                min={bounds.min}
                max={bounds.max}
                onChange={e => onAt(e.target.value || null)}
              />
            </label>
          </>
        ) : null}
      </div>
    </>
  );
}
