import { describe, expect, it } from 'vitest';
import { historyAction, PLACE_STATE_KEY } from '@/lib/mobile/history';

describe('historyAction', () => {
  it('pushes when a place opens', () => {
    expect(historyAction(null, 'a', false)).toBe('push');
    expect(historyAction(null, 'a', true)).toBe('push');
  });
  it('replaces when switching places on our own entry, else pushes', () => {
    expect(historyAction('a', 'b', true)).toBe('replace');
    expect(historyAction('a', 'b', false)).toBe('push');
  });
  it('goes back when closing on our own entry, else does nothing', () => {
    expect(historyAction('a', null, true)).toBe('back');
    expect(historyAction('a', null, false)).toBe('none');
  });
  it('does nothing when nothing changed', () => {
    expect(historyAction('a', 'a', true)).toBe('none');
    expect(historyAction(null, null, false)).toBe('none');
  });
  it('keys its state under lwPlace', () => {
    expect(PLACE_STATE_KEY).toBe('lwPlace');
  });
});
