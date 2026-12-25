/** The page's address for a picked time, or for now. */
export function spotsHref(at: string | null): string {
  return at === null ? '/spots' : `/spots?at=${encodeURIComponent(at)}`;
}
