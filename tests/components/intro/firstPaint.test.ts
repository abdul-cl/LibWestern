import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import FirstPaint from '@/components/intro/FirstPaint';
import MapLoader from '@/components/MapLoader';
import TopBar, { PhoneTopBar } from '@/components/TopBar';

const html = renderToStaticMarkup(createElement(FirstPaint));
const props = { at: null, onAt: () => {} };

/**
 * The top bar as the layout sees it: elements by class and drawn size, and their words. Whether one is a link, a button or
 * a span takes up no room, and neither do the closed time panel and the empty message line.
 */
function boxes(markup: string): string {
  return (/<header.*<\/header>/.exec(markup)?.[0] ?? '')
    .replace(/<div [^>]*hidden=""><\/div>|<p class="topbar-note"[^>]*><\/p>/g, '')
    .replace(/<(\/?)(?:a|button|span)\b/g, '<$1i')
    .replace(/ (?!(?:class|width|height|viewBox|d)=)[\w-]+="[^"]*"/g, '');
}

describe('the first paint', () => {
  test('its bar takes up exactly the room of the desktop bar', () => {
    expect(boxes(html)).toContain('All spots');
    expect(boxes(html)).toBe(boxes(renderToStaticMarkup(createElement(TopBar, props))));
  });

  test('without the link and the program chip, which phones hide, it takes up exactly the room of the phone bar', () => {
    const phone = boxes(html)
      .replace('<i class="link">All spots</i>', '')
      .replace(/<div class="topbar-study">.*?<\/div><\/div>/, '')
      .replace(/<div class="topbar-right">(.*)<\/div>/, '$1');
    expect(phone).toBe(boxes(renderToStaticMarkup(createElement(PhoneTopBar, props))));
  });

  test('holds nothing to press or focus: it is about to be replaced', () => {
    expect(html).not.toMatch(/<(?:a|button|input)\b/);
    expect(html).toContain('<div class="topbar-right" inert="">');
  });

  test('is the page the app will fill, with one line for a slow load', () => {
    expect(html).toMatch(/^<div class="app"><header class="topbar">/);
    expect(html).toContain('<main class="map-wrap"><h1 class="sr-only">Study seats on a map of Western</h1><div class="map-area">');
    expect(html).toContain('>Loading the campus map</p>');
  });

  test('is what the server sends, in the wrapper that times a slow load (.map-page, intro.css)', () => {
    expect(renderToStaticMarkup(createElement(MapLoader))).toBe(`<div class="map-page">${html}</div>`);
  });
});
