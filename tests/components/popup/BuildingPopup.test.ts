import { type ComponentProps, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import BuildingPopup from '@/components/popup/BuildingPopup';
import { createAnchorStore } from '@/lib/map/anchors';
import type { BuildingSummary } from '@/lib/map/buildings';
import type { Estimate } from '@/lib/types';

// The sections have their own tests: here they only show what they were given.
const sections = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
vi.mock('@/components/place/PlaceSections', () => ({
  default: (props: Record<string, unknown>) => {
    sections.props = props;
    return 'the sections';
  },
}));

const open: Estimate = { status: 'open', percent: 62, label: 'Filling up', confidence: 'medium', why: [], closesAt: '2026-12-18T02:00:00Z' };
const closed: Estimate = { status: 'closed', percent: null, label: 'Closed', confidence: 'high', why: [], opensAt: '2026-12-18T13:00:00Z' };

/** Weldon, whose main floor says `main` while its best floor says `best`. */
function weldon(best: Estimate, main: Estimate = best): BuildingSummary {
  const view = {
    spot: { id: 'weldon-1', name: 'Main floor', kind: 'library-floor', floor: '1st' },
    building: { id: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon' },
    estimate: main,
  };
  return { buildingId: 'weldon', name: 'D.B. Weldon Library', shortName: 'Weldon', multiFloor: false, floors: [], best, hours: best, views: [view] } as unknown as BuildingSummary;
}

function render(over: Partial<ComponentProps<typeof BuildingPopup>> = {}): string {
  const noop = () => {};
  return renderToStaticMarkup(
    createElement(BuildingPopup, {
      buildingId: 'weldon',
      summary: weldon(open),
      viewsAt: '2026-12-17T10:00',
      at: '2026-12-17T10:00',
      loading: false,
      error: null,
      pinned: true,
      coarse: false,
      glideTo: null,
      away: false,
      doors: null,
      anchors: createAnchorStore(),
      onClose: noop,
      onPointerEnter: noop,
      onPointerLeave: noop,
      onPress: noop,
      ...over,
    }),
  );
}

/** The header's words, in reading order. */
function headText(html: string): string {
  const head = /<header[^>]*>([\s\S]*?)<\/header>/.exec(html)![1];
  return head
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('the dialog', () => {
  test('is named by its heading, the full official name, which can take focus', () => {
    const html = render();
    const id = /role="dialog"[^>]*aria-labelledby="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toMatch(new RegExp(`<h2[^>]*id="${id}"[^>]*>D\\.B\\. Weldon Library</h2>`));
    expect(html).toMatch(/<h2[^>]*tabindex="-1"/i);
    expect(html).not.toContain('aria-modal');
  });
});

describe('the header', () => {
  test('name, hours, then the chance, its word and how sure it is', () => {
    expect(headText(render())).toBe('D.B. Weldon Library Open until 9 PM 62% seat chance, Filling up Fair estimate');
  });

  test('takes the figure and the word from the same estimate, the best one', () => {
    const text = headText(render({ summary: weldon(open, closed) }));
    expect(text).toContain('Open until 9 PM');
    expect(text).not.toContain('Closed');
  });

  test('a closed building says so once, with no estimate to rate', () => {
    expect(headText(render({ summary: weldon(closed) }))).toBe('D.B. Weldon Library Closed, opens tomorrow 8 AM');
  });

  test('while another day loads, the hours still read as on the day they are for; the sections move on', () => {
    expect(headText(render({ at: '2026-12-19T10:00' }))).toContain('Open until 9 PM');
    expect(sections.props).toMatchObject({ at: '2026-12-19T10:00' });
  });

  test('open, but with no chance to give', () => {
    const none: Estimate = { ...open, percent: null, label: 'Unknown', confidence: 'low' };
    expect(headText(render({ summary: weldon(none) }))).toBe('D.B. Weldon Library Open until 9 PM No seat estimate');
  });

  test('has none of the old template chrome', () => {
    for (const summary of [weldon(open), weldon(closed)]) {
      const html = render({ summary });
      expect(html).not.toContain('·');
      expect(html).not.toContain('badge');
      expect(html).not.toMatch(/confidence/i);
    }
  });

  test('with no data yet: the name from the catalogue, and why there is no more', () => {
    const html = render({ summary: undefined, loading: true });
    expect(headText(html)).toBe('D.B. Weldon Library');
    expect(html).toMatch(/role="status"[^>]*>Loading/);
    expect(html).not.toContain('the sections');
  });
});

describe('the sections', () => {
  test('floors start open with a mouse, closed on a touch screen, where the popup has less room', () => {
    render();
    expect(sections.props).toMatchObject({ at: '2026-12-17T10:00', floorsOpen: true });
    render({ coarse: true });
    expect(sections.props).toMatchObject({ floorsOpen: false });
  });

  test('can open another place when the page says how, and only then', () => {
    render();
    expect(sections.props.onPick).toBeUndefined();
    const onPick = vi.fn();
    const canPick = vi.fn();
    render({ onPick, canPick });
    expect(sections.props).toMatchObject({ onPick, canPick });
  });
});

describe('the close button', () => {
  const hidden = (html: string) => /<button[^>]*class="([^"]*)"[^>]*aria-label="Close"/.exec(html)![1].includes('is-hidden');

  test('shows once pinned, and always on a touch screen, where a preview has no pointer to leave with', () => {
    expect(hidden(render({ pinned: false }))).toBe(true);
    expect(hidden(render({ pinned: true }))).toBe(false);
    expect(hidden(render({ pinned: false, coarse: true }))).toBe(false);
  });
});

describe('a camera glide', () => {
  const waiting = (html: string) => /class="popup is-waiting"/.test(html);

  test('keeps the popup hidden from the first render; without one it shows at once', () => {
    expect(waiting(render({ glideTo: 0.68 }))).toBe(true);
    expect(waiting(render({ glideTo: null }))).toBe(false);
  });
});
