import { describe, expect, test } from 'vitest';
import type { RoomStatus } from '@/lib/libcal/grid';
import { arrangeRooms, roomsHint, roomStatusAt, roomTimesAt } from '@/lib/map/rooms';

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
  test('at a picked time', () => expect(roomsHint(rooms, new Date('2026-12-17T16:00:00Z'), true)).toBe('1 of 2 free at 11 AM'));
  test('a room the booking site does not list that day is not counted', () =>
    expect(roomsHint([...rooms, { ...room([]), unlisted: true }], new Date('2026-12-17T16:00:00Z'), false)).toBe('1 of 2 free'));
});

describe('arrangeRooms', () => {
  const at = new Date('2026-12-17T16:00:00Z');
  const named = (name: string, blocks: [string, string][]): RoomStatus => ({ ...room(blocks), name });
  const rooms = [
    named('packed', [['2026-12-17T10:00:00.000Z', '2026-12-17T12:00:00.000Z']]),
    named('evening', [['2026-12-17T23:00:00.000Z', '2026-12-18T01:00:00.000Z']]),
    named('an hour', [['2026-12-17T15:00:00.000Z', '2026-12-17T17:00:00.000Z']]),
    named('soon', [['2026-12-17T16:30:00.000Z', '2026-12-17T17:00:00.000Z']]),
    named('all day', [['2026-12-17T13:00:00.000Z', '2026-12-18T04:00:00.000Z']]),
    named('none', []),
  ];

  test('free rooms by how long they stay free, then rooms by how soon they come free, then a count', () => {
    const { free, later, booked } = arrangeRooms(rooms, at);
    expect(free.map(l => [l.room.name, l.time])).toEqual([
      ['all day', '2026-12-18T04:00:00.000Z'],
      ['an hour', '2026-12-17T17:00:00.000Z'],
    ]);
    expect(later.map(l => [l.room.name, l.time])).toEqual([
      ['soon', '2026-12-17T16:30:00.000Z'],
      ['evening', '2026-12-17T23:00:00.000Z'],
    ]);
    expect(booked).toBe(2);
  });

  test('a room the booking site does not list that day is not called booked', () =>
    expect(arrangeRooms([...rooms, { ...named('unlisted', []), unlisted: true }], at).booked).toBe(2));

  test('follows the time asked about, not the freeNow the answer came with', () => {
    const later = new Date('2026-12-17T23:30:00Z');
    expect(arrangeRooms(rooms.map(r => ({ ...r, freeNow: false })), later).free.map(l => l.room.name)).toEqual(['all day', 'evening']);
  });

  test('a room moves the minute its block starts or ends', () => {
    const names = (iso: string) => arrangeRooms(rooms, new Date(iso)).free.map(l => l.room.name);
    expect(names('2026-12-17T16:29:00Z')).toEqual(['all day', 'an hour']);
    expect(names('2026-12-17T16:30:00Z')).toEqual(['all day', 'an hour', 'soon']);
    expect(names('2026-12-17T17:00:00Z')).toEqual(['all day']);
  });

  test('equal times keep the library order', () => {
    const twins = ['B', 'A'].map(n => named(n, [['2026-12-17T15:00:00.000Z', '2026-12-17T17:00:00.000Z']]));
    expect(arrangeRooms(twins, at).free.map(l => l.room.name)).toEqual(['B', 'A']);
  });
});

describe('roomTimesAt', () => {
  const now = new Date('2026-12-18T20:30:00Z'); // Fri 3:30 PM Toronto
  const at = (iso: string) => roomTimesAt(new Date(iso), now);
  test('now, later today and the next two weeks are known', () => {
    expect(at('2026-12-18T20:30:00Z')).toBe('known');
    expect(at('2026-12-18T23:00:00Z')).toBe('known');
    expect(at('2027-01-02T04:59:00Z')).toBe('known'); // Fri Jan 1, 11:59 PM Toronto
  });
  test('beyond fourteen Toronto days is too far', () => expect(at('2027-01-02T05:00:00Z')).toBe('far'));
  test('slots go as they pass, with five minutes of grace', () => {
    expect(at('2026-12-18T20:25:00Z')).toBe('known');
    expect(at('2026-12-18T20:24:59.999Z')).toBe('past');
    expect(at('2026-12-17T20:30:00Z')).toBe('past');
  });
});
