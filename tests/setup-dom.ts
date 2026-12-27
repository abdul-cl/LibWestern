// For test files under `// @vitest-environment jsdom`: import this first. It adds what jsdom lacks and the app needs
// (matchMedia, ResizeObserver, element scrolling, CSS.escape, document.fonts) and unmounts after each test. No layout is faked.
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { ANYONE } from '@/lib/access';
import { rememberPicked } from '@/lib/map/pickedTime';
import { PHONE_QUERY } from '@/lib/mobile/layout';
import type { SpotView } from '@/lib/service';
import type { Estimate, Label, Spot } from '@/lib/types';
import { setMe } from '@/lib/useMe';

/** What kind of screen the media queries describe. Reset after each test. */
export const screenIs = { phone: false, coarse: false };

window.matchMedia = (query: string) =>
  ({
    media: query,
    get matches() {
      return (query === PHONE_QUERY && screenIs.phone) || (query === '(pointer: coarse)' && screenIs.coarse);
    },
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList;

window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

Element.prototype.scrollTo = () => {};
Element.prototype.scrollIntoView = () => {};
globalThis.CSS ??= {} as typeof CSS;
CSS.escape ??= (s: string) => s.replace(/["\\]/g, '\\$&');
if (!document.fonts) Object.defineProperty(document, 'fonts', { value: new EventTarget() });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  rememberPicked(null);
  setMe(ANYONE);
  screenIs.phone = false;
  screenIs.coarse = false;
});

const LABELS: [number, Label][] = [[70, 'Lots of space'], [40, 'Filling up'], [15, 'Tight'], [0, 'Very unlikely']];

/** An open estimate with this chance; null: closed. */
export const estimate = (percent: number | null): Estimate => ({
  status: percent === null ? 'closed' : 'open',
  percent,
  label: percent === null ? 'Closed' : LABELS.find(([min]) => percent >= min)![1],
  confidence: 'medium',
  why: [],
});

/** One spot in a building of its own (or a second spot of it). */
export function spotView(
  building: { id: string; name: string; shortName?: string },
  percent: number | null,
  over: { spot?: Partial<Spot>; alternatives?: SpotView['alternatives'] } = {},
): SpotView {
  return {
    spot: {
      id: `${building.id}-main`, name: `${building.shortName ?? building.name} main floor`, buildingId: building.id, floor: 'Main', kind: 'library-floor',
      seats: 100, seatsSource: 'estimated', noise: 'quiet', amenities: [], profile: 'big-library', confidence: 'medium', coords: { lat: 43, lng: -81 },
      ...over.spot,
    },
    building,
    estimate: estimate(percent),
    hoursConfidence: 'high',
    alternatives: over.alternatives,
  };
}

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
