import { describe, expect, test } from 'vitest';
import type { RoomStatus } from '@/lib/libcal/grid';
import { roomsHint, roomStatusAt } from '@/lib/map/rooms';

const room = (blocks: [string, string][]): RoomStatus =>
  ({ eid: 1, lid: 1, name: 'R', capacity: 4, freeNow: false, freeUntil: null, nextFreeAt: null, bookUrl: '', freeBlocks: blocks.map(([start, end]) => ({ start, end })) }) as RoomStatus;

const r = room([
  ['2026-12-17T15:00:00.000Z', '2026-12-17T17:00:00.000Z'],
  ['2026-12-17T19:00:00.000Z', '2026-12-17T20:00:00.000Z'],
]);

describe('roomStatusAt', () => {
  test('free inside a block, until its end', () =>
    expect(roomStatusAt(r, new Date('2026-12-17T16:00:00Z'))).toEqual({ free: true, until: '2026-12-17T17:00:00.000Z', next: null }));
  test('block start is inclusive', () => expect(roomStatusAt(r, new Date('2026-12-17T15:00:00Z')).free).toBe(true));
  test('block end is exclusive: booked, next block follows', () =>
    expect(roomStatusAt(r, new Date('2026-12-17T17:00:00Z'))).toEqual({ free: false, until: null, next: '2026-12-17T19:00:00.000Z' }));
  test('booked before the first block', () =>
    expect(roomStatusAt(r, new Date('2026-12-17T10:00:00Z'))).toEqual({ free: false, until: null, next: '2026-12-17T15:00:00.000Z' }));
  test('booked for the rest of the day', () =>
    expect(roomStatusAt(r, new Date('2026-12-17T21:00:00Z'))).toEqual({ free: false, until: null, next: null }));
  test('no blocks at all', () => expect(roomStatusAt(room([]), new Date('2026-12-17T10:00:00Z'))).toEqual({ free: false, until: null, next: null }));
});

describe('roomsHint', () => {
  const rooms = [r, room([['2026-12-17T10:00:00.000Z', '2026-12-17T12:00:00.000Z']])];
  test('now', () => expect(roomsHint(rooms, new Date('2026-12-17T16:00:00Z'), false)).toBe('1 of 2 free'));
  test('at a picked time', () => expect(roomsHint(rooms, new Date('2026-12-17T16:00:00Z'), true)).toBe('1 of 2 free at 11:00 AM'));
});
