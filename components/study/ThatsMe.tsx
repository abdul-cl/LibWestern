'use client';

import { type KeptFor, oneOf } from '@/lib/access';
import { moveFocus } from '@/lib/moveFocus';
import { setMe, useMe } from '@/lib/useMe';

/** Where to read on once the button has done its work and is gone: its row in a list, or the title of what it is about. */
function readOn(button: HTMLElement): HTMLElement | null {
  for (let el = button.parentElement; el; el = el.parentElement) {
    const next = el.querySelector<HTMLElement>('.fline__pick, h2[tabindex]');
    if (next) return next;
  }
  return null;
}

/** One press to say that a place kept for some students is for you, which opens all their places. Nothing where it doesn't go by what people study. */
export default function ThatsMe({ who, access }: KeptFor) {
  const me = useMe();
  if (!access) return null;
  return (
    <button
      type="button"
      className="thatsme"
      aria-label={`That's me, I'm one of the ${who}`}
      onClick={e => {
        moveFocus(readOn(e.currentTarget));
        setMe(oneOf(access, me));
      }}
    >
      That&apos;s me
    </button>
  );
}
