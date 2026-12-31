import { describe, expect, it } from 'vitest';
import { closedRoom, roomNow, roomWords } from '@/lib/floors/rooms';
import type { RoomStatus } from '@/lib/libcal/grid';

const at = new Date('2027-01-20T18:10:00Z'); // 1:10 PM in Toronto
const room = (...free: [string, string][]): RoomStatus =>
  ({ eid: 1, name: 'Room 1', capacity: 4, freeBlocks: free.map(([start, end]) => ({ start: `2027-01-20T${start}:00Z`, end: `2027-01-20T${end}:00Z` })) }) as unknown as RoomStatus;
const words = (r: RoomStatus | undefined) => [roomNow(r, at).state, roomWords(roomNow(r, at))];

describe('a room on the plan', () => {
  it('is free while a free block runs', () => {
    expect(words(room(['18:00', '20:30']))).toEqual(['free', 'Free until 3:30 PM']);
  });

  it('is free soon when that is within the hour, the hour included', () => {
    expect(words(room(['18:30', '20:00']))).toEqual(['soon', 'Free from 1:30 PM']);
    expect(words(room(['19:10', '20:00']))[0]).toBe('soon');
    expect(words(room(['19:11', '20:00']))[0]).toBe('busy');
  });

  it('is busy when it is taken for longer, or for the rest of the day', () => {
    expect(words(room(['22:00', '23:00']))).toEqual(['busy', 'Booked until 5 PM']);
    expect(words(room(['15:00', '16:00']))).toEqual(['busy', 'Booked for the rest of the day']);
    expect(words(room())).toEqual(['busy', 'Booked for the rest of the day']);
  });

  it('says nothing about a room without live times', () => {
    expect(words(undefined)).toEqual(['unknown', null]);
    expect(words({ ...room(), unlisted: true })).toEqual(['unknown', null]);
  });

  it('is not called booked while its library is closed, and says when it can be had', () => {
    expect(roomWords(closedRoom(room(), at))).toBe('Closed');
    expect(roomWords(closedRoom(undefined, at))).toBe('Closed');
    expect(roomWords(closedRoom(room(['22:00', '23:00']), at))).toBe('Free from 5 PM');
  });
});
