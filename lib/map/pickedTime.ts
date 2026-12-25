/**
 * The time picked last on this visit (campus wall time; null is now). The map and All spots are pages of their own: each
 * shows the time that was picked on the other. Only set it from an effect: a visitor's time must never reach the server's copy.
 */
let picked: string | null = null;

export const lastPicked = (): string | null => picked;

export function rememberPicked(at: string | null): void {
  picked = at;
}
