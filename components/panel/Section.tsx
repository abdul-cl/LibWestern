'use client';

import { type ReactNode, useId, useState } from 'react';

interface Props {
  title: string;
  /** The section's answer in short, shown beside its title (e.g. "3 of 12 free"). */
  hint?: string;
  defaultOpen?: boolean;
  /** Given `open`, so a section can fetch only once opened. They stay mounted, so the body closes with its content in it. */
  children: (open: boolean) => ReactNode;
}

/** An accessible dropdown: a button with aria-expanded controlling a body that eases open and closed. */
export default function Section({ title, hint, defaultOpen = false, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className={`psec${open ? ' is-open' : ''}`}>
      <h3 className="psec__title">
        <button type="button" className="psec__btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen(o => !o)}>
          <span>{title}</span>
          {hint ? <span className="psec__hint">{hint}</span> : null}
          <svg className="psec__chev" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </h3>
      <div id={id} className="psec__body" inert={!open}>
        <div className="psec__inner">{children(open)}</div>
      </div>
    </section>
  );
}
