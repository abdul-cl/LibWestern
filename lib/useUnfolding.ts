import { type RefObject, useEffect } from 'react';
import { scrollToShow } from '@/lib/mobile/layout';
import { watchUnfolding } from '@/lib/unfold';

/** Scrolls a box so that what a button in it opens can be seen while it comes in, or at least its start, with the button. */
export function useUnfolding(box: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    return watchUnfolding(el, (button, content) => {
      // What stays in place at the top of the box covers some of it.
      const head = parseFloat(getComputedStyle(el).scrollPaddingTop) || 0;
      const edge = el.getBoundingClientRect().top + el.clientTop + head;
      el.scrollTop += scrollToShow(button.getBoundingClientRect().top - edge, content.getBoundingClientRect().bottom - edge, el.clientHeight - head);
    });
  }, [box]);
}
