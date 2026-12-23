import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import Legend, { LEGEND_ORDER } from '@/components/Legend';
import MapUnavailable from '@/components/map/MapUnavailable';
import ResetViewButton from '@/components/map/ResetViewButton';

describe('Legend', () => {
  test('names each status once for a screen reader', () => {
    // The end captions repeat two names for sighted readers only.
    const read = renderToStaticMarkup(createElement(Legend)).replace(/<div class="legend__ends" aria-hidden="true">.*?<\/div>/, '');
    for (const label of LEGEND_ORDER) expect(read.split(`>${label}<`)).toHaveLength(2);
  });
});

describe('MapUnavailable', () => {
  test('announces itself and links to every estimate', () => {
    const html = renderToStaticMarkup(createElement(MapUnavailable));
    expect(html).toContain('role="alert"');
    expect(html).toContain('href="/spots"');
    expect(html).toContain('>All spots</a>');
  });
});

describe('ResetViewButton', () => {
  test('has one accessible name and no native tooltip on top of its own', () => {
    const html = renderToStaticMarkup(createElement(ResetViewButton, { onClick: () => {} }));
    expect(html).toContain('aria-label="Reset view"');
    expect(html).not.toContain('title=');
  });
});
