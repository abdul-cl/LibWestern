import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { LABEL_DOT_PX, LABEL_STEM_PX } from '@/lib/map/anchors';
import { CHIP_HEIGHT_PX } from '@/lib/map/edges';

const css = readFileSync(new URL('../../../app/styles/labels.css', import.meta.url), 'utf8');

/** A size named in labels.css, in px. */
const size = (name: string): number => Number(new RegExp(`\\s--${name}: (\\d+)px;`).exec(css)?.[1] ?? NaN);

// The layout keeps labels apart by the sizes it assumes; if the drawing changed alone, they would overlap again.
describe('labels are drawn at the sizes their layout counts on', () => {
  test('the stem', () => expect(size('stem')).toBe(LABEL_STEM_PX));
  test('the dot, ring included', () => expect(size('dot') + 2 * size('ring')).toBe(LABEL_DOT_PX));
  test("the plate and so an edge pointer's height", () => expect(size('plate-height')).toBe(CHIP_HEIGHT_PX));
});
