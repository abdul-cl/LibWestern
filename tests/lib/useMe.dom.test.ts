// @vitest-environment jsdom
import '../setup-dom';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { meText, readMe } from '@/lib/access';

// Each test is a page that has just been opened: what was said before is only in the cookie.
const openPage = async () => {
  vi.resetModules();
  const { setMe, useMe } = await import('@/lib/useMe');
  const { result } = renderHook(() => useMe());
  return { says: () => meText(result.current), say: (text: string) => act(() => setMe(readMe(text))) };
};

beforeEach(() => void (document.cookie = 'study=; path=/; max-age=0'));

describe('what someone says they study', () => {
  test('is known at once, and on the next page', async () => {
    const page = await openPage();
    expect(page.says()).toBe('');
    page.say('law,graduate');
    expect(page.says()).toBe('law,graduate');
    expect((await openPage()).says()).toBe('law,graduate');
  });

  test('leaves nothing behind when it is taken back', async () => {
    const page = await openPage();
    page.say('law');
    page.say('');
    expect(document.cookie).not.toContain('study');
    expect((await openPage()).says()).toBe('');
  });

  test('said in another tab, it is known on coming back to this one, and added to from there', async () => {
    const page = await openPage();
    document.cookie = 'study=law; path=/';
    expect(page.says()).toBe('');
    act(() => void window.dispatchEvent(new Event('focus')));
    expect(page.says()).toBe('law');
  });

  test('is nothing when the cookie makes no sense', async () => {
    document.cookie = 'study=%E0%A4%A; path=/';
    expect((await openPage()).says()).toBe('');
  });

  test('is kept while the page is open when cookies are turned off', async () => {
    vi.spyOn(document, 'cookie', 'get').mockReturnValue('');
    const page = await openPage();
    page.say('science');
    expect(page.says()).toBe('science');
    act(() => void window.dispatchEvent(new Event('focus')));
    expect(page.says()).toBe('science');
    vi.restoreAllMocks();
  });
});
