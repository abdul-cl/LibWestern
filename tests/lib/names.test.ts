import { describe, expect, it } from 'vitest';
import { displayName, nameWithin } from '@/lib/names';

describe('displayName', () => {
  it('prefers the short name', () => {
    expect(displayName({ name: 'D.B. Weldon Library', shortName: 'Weldon' })).toBe('Weldon');
  });
  it('falls back to the official name', () => {
    expect(displayName({ name: 'Middlesex College' })).toBe('Middlesex College');
  });
});

describe('nameWithin', () => {
  const weldon = { name: 'D.B. Weldon Library', shortName: 'Weldon' };
  it("drops the building's own name from the start of a spot's name", () => {
    expect(nameWithin('Weldon Study Room 245C', weldon)).toBe('Study Room 245C');
  });
  it('matches whatever the capitals, and keeps those of the rest', () => {
    expect(nameWithin('WELDON Study Room 17A', weldon)).toBe('Study Room 17A');
  });
  it('leaves names that only start with similar letters', () => {
    expect(nameWithin('Weldonia Room 1', weldon)).toBe('Weldonia Room 1');
  });
  it('leaves names of buildings without a short name', () => {
    expect(nameWithin('Middlesex Study Lounge', { name: 'Middlesex College' })).toBe('Middlesex Study Lounge');
  });
  it('never returns an empty name', () => {
    expect(nameWithin('Weldon', weldon)).toBe('Weldon');
    expect(nameWithin('Weldon ', weldon)).toBe('Weldon ');
  });
});
