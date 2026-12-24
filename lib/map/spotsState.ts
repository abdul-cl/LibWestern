import type { SpotView } from '@/lib/service';

/** The `at` of a request: null means now. */
export type At = string | null;

export interface SpotsState {
  /** The `at` the hook currently wants (undefined before the first request). */
  want: At | undefined;
  /** The `at` the held views belong to; undefined when there are none. May lag behind `want`. */
  viewsAt: At | undefined;
  views: SpotView[];
  error: string | null;
  /** The latest request for `want` has answered (well or not). */
  settled: boolean;
}

export type SpotsEvent =
  | { type: 'request'; at: At }
  | { type: 'success'; at: At; views: SpotView[] }
  | { type: 'failure'; at: At; message: string };

export const initialSpotsState: SpotsState = { want: undefined, viewsAt: undefined, views: [], error: null, settled: false };

export const GENERIC_ERROR = "Couldn't load seat estimates";

const NONE: SpotView[] = [];

// Both come from the same serializer, so equal data has equal text.
const unchanged = (a: SpotView[], b: SpotView[]) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Views remember the `at` they were fetched for. A new `at` keeps them, marked stale, until its own answer: a success
 * replaces them and a failure clears them. A failed refresh of the same `at` keeps the last good views. Answers for an
 * `at` that is no longer wanted are ignored, and an event that changes nothing returns the same state.
 */
export function spotsReducer(prev: SpotsState, event: SpotsEvent): SpotsState {
  switch (event.type) {
    case 'request':
      if (event.at === prev.want) return prev;
      return { ...prev, want: event.at, error: null, settled: prev.viewsAt === event.at };
    case 'success': {
      if (event.at !== prev.want) return prev;
      const views = unchanged(prev.views, event.views) ? prev.views : event.views;
      if (prev.settled && prev.error === null && prev.viewsAt === event.at && views === prev.views) return prev;
      return { ...prev, viewsAt: event.at, views, error: null, settled: true };
    }
    case 'failure': {
      if (event.at !== prev.want) return prev;
      const ours = prev.viewsAt === event.at;
      if (prev.settled && prev.error === event.message && (ours || prev.viewsAt === undefined)) return prev;
      return { ...prev, viewsAt: ours ? prev.viewsAt : undefined, views: ours ? prev.views : NONE, error: event.message, settled: true };
    }
  }
}

export interface PresentedSpots {
  views: SpotView[];
  /** The `at` the views are for: still the last one while `stale`. */
  viewsAt: At;
  loading: boolean;
  error: string | null;
  /** The views belong to another time than `at`: show them as still loading. */
  stale: boolean;
}

/** What to show for `at`, including before the request effect has run for a changed `at`. */
export function presentSpots(state: SpotsState, at: At): PresentedSpots {
  const viewsAt = state.viewsAt === undefined ? at : state.viewsAt;
  const shown = { views: state.views, viewsAt, stale: viewsAt !== at };
  if (state.want !== at) return { ...shown, loading: true, error: null };
  return { ...shown, loading: !state.settled, error: state.error };
}

/** The message for a non-OK response: what to do about an out-of-range time, else the plain load failure. */
export function httpErrorMessage(status: number, body: unknown): string {
  const error = status === 400 && typeof body === 'object' && body !== null ? (body as { error?: unknown }).error : undefined;
  return error === 'at must be from yesterday to 30 days ahead' ? 'Pick a time from yesterday to 30 days ahead' : GENERIC_ERROR;
}
