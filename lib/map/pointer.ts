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
