import { describe, expect, it } from 'vitest';
import { closeAction, historyAction, PLACE_STATE_KEY, syncHistory } from '@/lib/mobile/history';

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

describe('closeAction', () => {
  it('goes back when a place is open on our own entry', () => {
    expect(closeAction(false, true, true)).toBe('back');
  });
  it('closes directly when the top entry is not ours, or nothing is open', () => {
    expect(closeAction(false, true, false)).toBe('close');
    expect(closeAction(false, false, true)).toBe('close');
    expect(closeAction(false, false, false)).toBe('close');
  });
  it('waits while an earlier Back is still on its way (a second Back could leave the site)', () => {
    expect(closeAction(true, true, true)).toBe('wait');
    expect(closeAction(true, true, false)).toBe('wait');
    expect(closeAction(true, false, false)).toBe('wait');
  });
});

describe('syncHistory', () => {
  const at = (phone: boolean, crossed: boolean, prevOpen: string | null, open: string | null, top: string | null) =>
    syncHistory({ phone, crossed, prevOpen, open, top });

  it('never touches the history on desktop', () => {
    expect(at(false, false, null, 'a', null)).toBe('none');
    expect(at(false, false, 'a', 'b', 'a')).toBe('none');
    expect(at(false, true, 'a', 'a', null)).toBe('none');
  });
  it('pushes when a place opens on a phone, and replaces when it switches', () => {
    expect(at(true, false, null, 'a', null)).toBe('push');
    expect(at(true, false, 'a', 'b', 'a')).toBe('replace');
  });
  it('does nothing when the top entry already names the place (popstate brought it)', () => {
    expect(at(true, false, null, 'a', 'a')).toBe('none');
    expect(at(true, false, 'a', null, null)).toBe('none');
  });
  it('goes back when a place closes on a phone without Back', () => {
    expect(at(true, false, 'a', null, 'a')).toBe('back');
  });
  it('pushes for a place pinned on desktop when the window crosses to a phone', () => {
    expect(at(true, true, 'a', 'a', null)).toBe('push');
  });
  it('pushes nothing for a phone place that goes to desktop and back', () => {
    // opened on a phone: our entry names it
    expect(at(false, true, 'a', 'a', 'a')).toBe('none');
    expect(at(true, true, 'a', 'a', 'a')).toBe('none');
  });
  it('replaces when another place is pinned on desktop, then the window crosses back', () => {
    expect(at(false, false, 'a', 'b', 'a')).toBe('none');
    expect(at(true, true, 'b', 'b', 'a')).toBe('replace');
  });
});
