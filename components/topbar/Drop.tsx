'use client';

import { catchBack } from '@/lib/mobile/back';
import { createContext, type FocusEvent, type ReactNode, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';

const Close = createContext<() => void>(() => {});

/** For what is in the panel: closes it. */
export const useClose = () => useContext(Close);

interface Props {
  /** What the chip says, and how that is read out. */
  label: string;
  spoken: string;
  /** Something was chosen here, so the chip stands out. */
  chosen: boolean;
  /** The panel's title. */
  title: string;
  /** In the phone's sheet: the panel lies at the foot of the screen instead of hanging from the bar. */
  low?: boolean;
  /** What is in the panel, made anew each time it opens. */
  children: ReactNode;
}

/** A chip that shows what was chosen, and opens a small panel to choose something else. */
export default function Drop({ label, spoken, chosen, title, low = false, children }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const titleId = useId();
  const chip = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    chip.current?.focus({ preventScroll: true });
  }, []);
  // Tabbing away closes the panel and leaves focus where it went. A press on nothing focusable has no target; the
  // backdrop handles that.
  const onBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  };

  // Esc closes the panel and nothing else: this runs first (capture) and stops the key reaching the place-closing listener.
  // So does the device's Back.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      e.preventDefault(); // or the browser takes it for Back as well
      close();
    };
    window.addEventListener('keydown', onKey, true);
    const letGo = catchBack(close);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      letGo();
    };
  }, [open, close]);

  useEffect(() => {
    if (open) panel.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [open]);

  return (
    <div className={low ? 'drop drop--low' : 'drop'} onBlur={onBlur}>
      <button
        ref={chip}
        type="button"
        className={chosen ? 'drop__chip drop__chip--chosen' : 'drop__chip'}
        aria-label={spoken}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className="drop__label">{label}</span>
        <svg className="drop__chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open ? <div className="drop__backdrop" onClick={close} aria-hidden="true" /> : null}
      <div ref={panel} id={panelId} className="drop__panel" role="dialog" aria-labelledby={titleId} hidden={!open}>
        {open ? (
          <Close value={close}>
            <p id={titleId} className="drop__title">
              {title}
            </p>
            {children}
          </Close>
        ) : null}
      </div>
    </div>
  );
}
