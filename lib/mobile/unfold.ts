/** How long (ms) something that was opened is followed while its contents come in. */
export const FOLLOW_MS = 5000;

/** The reader is doing something else now. */
const MOVES_ON = ['pointerdown', 'wheel', 'keydown'] as const;

/**
 * Follows what a button in `root` opens (its aria-controls): calls `show` with the button and that element as it grows, so that it
 * can be kept in sight. Returns the undo.
 */
export function watchUnfolding(root: HTMLElement, show: (button: Element, content: Element) => void): () => void {
  let button: Element | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const observer = new ResizeObserver(([{ target }]) => {
    if (button) show(button, target);
  });
  const stop = () => {
    clearTimeout(timer);
    observer.disconnect();
    button = null;
  };
  const onClick = (e: MouseEvent) => {
    stop();
    // The click has not reached React yet, so a button that is about to open still says it is closed.
    const pressed = (e.target as Element).closest('[aria-expanded="false"][aria-controls]');
    const content = pressed && document.getElementById(pressed.getAttribute('aria-controls')!);
    if (!content) return;
    button = pressed;
    observer.observe(content);
    timer = setTimeout(stop, FOLLOW_MS);
  };

  root.addEventListener('click', onClick);
  for (const type of MOVES_ON) window.addEventListener(type, stop, { capture: true, passive: true });
  return () => {
    stop();
    root.removeEventListener('click', onClick);
    for (const type of MOVES_ON) window.removeEventListener(type, stop, { capture: true });
  };
}
