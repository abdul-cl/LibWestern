/** The pointer type behind a click (a click event is a PointerEvent in current browsers), else 'mouse'. */
export function pointerTypeOf(e: MouseEvent): string {
  return 'pointerType' in e && typeof e.pointerType === 'string' && e.pointerType !== '' ? e.pointerType : 'mouse';
}
