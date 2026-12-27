/** The last thing the reader pressed was a key, not the mouse or the screen. */
let atKeyboard = false;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', () => (atKeyboard = true), { capture: true, passive: true });
  window.addEventListener('pointerdown', () => (atKeyboard = false), { capture: true, passive: true });
}

/**
 * Moves focus along with what the reader opened or closed, without scrolling anything. Only at the keyboard does it get a
 * ring: browsers also draw one after a click on the map, which takes no focus itself. Those that don't know
 * `focusVisible` yet go on doing that.
 */
export function moveFocus(el: HTMLElement | null | undefined): void {
  const options: FocusOptions & { focusVisible: boolean } = { preventScroll: true, focusVisible: atKeyboard };
  el?.focus(options);
}
