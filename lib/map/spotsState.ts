import type { SpotView } from '@/lib/service';

/** The `at` of a request: null means now. */
export type At = string | null;

export interface SpotsState {
  /** The `at` the hook currently wants (undefined before the first request). */
  want: At | undefined;
  /** The `at` the held views belong to; undefined when there are none. */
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

export const GENERIC_ERROR = 'Live data unavailable';

/**
 * Views are only ever shown for the `at` they were fetched for. A new `at` clears them until its answer arrives; a failed
 * refresh of the same `at` keeps the last good views; answers for an `at` that is no longer wanted are ignored.
 */
export function spotsReducer(prev: SpotsState, event: SpotsEvent): SpotsState {
  switch (event.type) {
    case 'request':
      if (event.at === prev.want) return prev;
      return { want: event.at, viewsAt: undefined, views: [], error: null, settled: false };
    case 'success':
      if (event.at !== prev.want) return prev;
      return { ...prev, viewsAt: event.at, views: event.views, error: null, settled: true };
    case 'failure':
      if (event.at !== prev.want) return prev;
      return { ...prev, error: event.message, settled: true };
  }
}

export interface PresentedSpots {
  views: SpotView[];
  loading: boolean;
  error: string | null;
}

/** What to show for `at`; before the request effect has run for a changed `at`, that is "loading, nothing yet". */
export function presentSpots(state: SpotsState, at: At): PresentedSpots {
  if (state.want !== at) return { views: [], loading: true, error: null };
  const views = state.viewsAt === at ? state.views : [];
  return { views, loading: !state.settled, error: state.error };
}

/** The message for a non-OK response: the API's own text for a 400 (an out-of-range time), else the generic one. */
export function httpErrorMessage(status: number, body: unknown): string {
  if (status === 400 && typeof body === 'object' && body !== null) {
    const error = (body as { error?: unknown }).error;
    if (typeof error === 'string' && error !== '') return error;
  }
  return GENERIC_ERROR;
}
