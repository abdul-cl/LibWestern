import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { PlaceDetailHeader } from '@/components/mobile/PlaceDetail';
import type { BuildingSummary } from '@/lib/map/buildings';
import type { Estimate } from '@/lib/types';

/** The header's words for a place with this estimate. */
function words(best: Estimate): string {
  const summary = { buildingId: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon', best, hours: best, views: [] } as unknown as BuildingSummary;
  const html = renderToStaticMarkup(
    createElement(PlaceDetailHeader, { buildingId: 'weldon', summary, viewsAt: '2026-12-17T10:00', error: null, onBack: () => {} }),
  );
  return html.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
}

describe('the header of an open place', () => {
  test('its name, hours, chance, status and how sure that is', () => {
    const open: Estimate = { status: 'open', percent: 62.4, label: 'Filling up', confidence: 'medium', why: [], closesAt: '2026-12-18T02:00:00Z' };
    expect(words(open)).toBe('|D.B. Weldon Library|Open until 9 PM|62%|Filling up|Fair estimate|');
  });

  test('closed only once, in the hours', () => {
    const closed: Estimate = { status: 'closed', percent: null, label: 'Closed', confidence: 'high', why: [], opensAt: '2026-12-18T13:00:00Z' };
    expect(words(closed)).toBe('|D.B. Weldon Library|Closed, opens tomorrow 8 AM|');
  });

  test('that there is no estimate, rather than just "Unknown"', () => {
    const unknown: Estimate = { status: 'unknown-hours', percent: null, label: 'Unknown', confidence: 'low', why: [] };
    expect(words(unknown)).toBe('|D.B. Weldon Library|Hours unknown|No seat estimate|');
  });
});
