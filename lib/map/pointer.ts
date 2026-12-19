interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Normalized device coordinates (-1..1, y up) of a client-space pointer position over `rect`. */
export function pointerNdc(clientX: number, clientY: number, rect: Rect): { x: number; y: number } {
  return { x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 };
}

/**
 * The pointer type behind a click: the click's own (a click is a PointerEvent in current browsers), else that of the
 * press it ended (`pressType`, from the pointerdown before it: older Safari sends clicks as plain MouseEvents, and a
 * finger tap must not fall back to the mouse's rules), else 'mouse'.
 */
export function clickPointerType(click: object, pressType: string | null): string {
  if ('pointerType' in click && typeof click.pointerType === 'string' && click.pointerType !== '') return click.pointerType;
  return pressType || 'mouse';
}
