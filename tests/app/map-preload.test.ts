import { preload } from 'react-dom';
import { expect, test, vi } from 'vitest';
import Page from '@/app/page';
import { CAMPUS_URL } from '@/lib/map/loadCampus';

vi.mock('react-dom', () => ({ preload: vi.fn() }));
vi.mock('@/components/MapLoader', () => ({ default: () => null }));

// `as` and `crossOrigin` must match what fetch() does, or the browser downloads the file a second time.
test('the map page asks for the campus data up front, behind the app code', () => {
  Page();
  expect(preload).toHaveBeenCalledWith(CAMPUS_URL, { as: 'fetch', crossOrigin: 'anonymous', fetchPriority: 'low' });
});
