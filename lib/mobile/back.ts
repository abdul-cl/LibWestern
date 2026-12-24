/** The browser's own close watcher, which TypeScript's DOM types do not have yet. */
interface CloseWatcher {
  onclose: (() => void) | null;
  destroy(): void;
}

/**
 * Has the next press of the device's Back (Escape, on a keyboard) call `onBack` instead of leaving the page. Returns the
 * undo. No history entry is involved, so there is none to take back when what it closes is closed another way. Where the
 * browser has no such watcher, Back does what it always does.
 */
export function catchBack(onBack: () => void): () => void {
  const Watcher = (window as { CloseWatcher?: new () => CloseWatcher }).CloseWatcher;
  if (!Watcher) return () => {};
  const watcher = new Watcher();
  watcher.onclose = onBack;
  return () => watcher.destroy();
}
