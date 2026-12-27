// @vitest-environment jsdom
import '../../setup-dom';
import { renderHook } from '@testing-library/react';
import type { ComponentProps, RefObject } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { useFreeArea } from '@/components/floor/useFreeArea';
import type PhoneSheet from '@/components/mobile/PhoneSheet';
import type { SheetState } from '@/lib/mobile/layout';

type Sheet = NonNullable<ComponentProps<typeof PhoneSheet>['ref']> extends infer R ? (R extends RefObject<infer T> ? T : never) : never;

const ref = <T>(current: T): RefObject<T> => ({ current });
const box = (left: number, top: number, width: number, height: number) => ({ getBoundingClientRect: () => ({ left, top, width, height, right: left + width, bottom: top + height }) }) as HTMLElement;
const map = (width: number, height: number) => ref(box(0, 53, width, height));
const sheet = (state: SheetState) => ref({ state: () => state, stops: () => ({ peek: 90, half: 420, full: 740 }) } as unknown as Sheet);

const measure = (options: Parameters<typeof useFreeArea>[0]) => renderHook(() => useFreeArea(options)).result.current();

afterEach(() => void (document.body.innerHTML = ''));

describe('the part of the map a floor can use', () => {
  test('on the desktop is what the panel beside it leaves, with some air round it', () => {
    const free = measure({ mapArea: map(1000, 600), panel: ref(box(12, 65, 348, 400)), sheet: ref(null), phone: false });
    expect(free.left * 1000).toBeCloseTo(360 + 28);
    expect(free.right * 1000).toBeCloseTo(1000 - 28);
    expect(free.top * 600).toBeCloseTo(28);
    expect(free.bottom * 600).toBeLessThan(600 - 28);
  });

  test('begins under the note of the top bar, while there is one', () => {
    const options = { mapArea: map(1000, 600), panel: ref(null), sheet: ref(null), phone: false };
    document.body.innerHTML = '<p class="topbar-note"></p>';
    expect(measure(options).top * 600).toBeCloseTo(28);
    document.body.innerHTML = '<p class="topbar-note">Nothing looks open at this time.</p>';
    expect(measure(options).top * 600).toBeCloseTo(40);
  });

  test('on a phone ends above the sheet: where it is lowered to, or at half, also while it is raised to the top', () => {
    const at = (state: SheetState) => measure({ mapArea: map(390, 760), panel: ref(null), sheet: sheet(state), phone: true }).bottom * 760;
    expect(at('peek')).toBeCloseTo(760 - 90 - 40);
    expect(at('half')).toBeCloseTo(760 - 420 - 40);
    expect(at('full')).toBeCloseTo(at('half'));
  });

  test('is all of it before there is a map to measure', () => {
    expect(measure({ mapArea: ref(null), panel: ref(null), sheet: ref(null), phone: false })).toEqual({ left: 0, top: 0, right: 1, bottom: 1 });
  });
});
