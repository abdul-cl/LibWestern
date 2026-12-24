import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { MARK_SMALL } from '@/components/brand/markPaths';
import { buildIco, iconSvg, mix, simplifyRing } from '@/scripts/make-icons.mjs';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

const RGBA = 6;
/** The fields we care about from a PNG's IHDR chunk. */
function pngHeader(png: Buffer) {
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20), depth: png.readUInt8(24), colorType: png.readUInt8(25) };
}

/** The images listed in an .ico file, cut out by the offsets in its directory. */
function icoImages(ico: Buffer) {
  return Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
    const at = 6 + 16 * i;
    const start = ico.readUInt32LE(at + 12);
    return {
      width: ico.readUInt8(at),
      height: ico.readUInt8(at + 1),
      bits: ico.readUInt16LE(at + 6),
      data: ico.subarray(start, start + ico.readUInt32LE(at + 8)),
    };
  });
}

describe('mix', () => {
  test('mixes in sRGB, like CSS color-mix', () => {
    expect(mix('#ffffff', '#000000', 0.5)).toBe('#808080');
    expect(mix('#efe6d8', '#cbb49a', 1)).toBe('#efe6d8');
    expect(mix('#efe6d8', '#cbb49a', 0)).toBe('#cbb49a');
  });

  test('keeps the leading zero of a dark channel', () => {
    expect(mix('#000000', '#0a0b0c', 0)).toBe('#0a0b0c');
  });
});

describe('buildIco', () => {
  const images = [
    { size: 16, png: Buffer.from('first') },
    { size: 32, png: Buffer.from('second one') },
  ];
  const ico = buildIco(images);

  test('starts with an icon header', () => {
    expect([ico.readUInt16LE(0), ico.readUInt16LE(2), ico.readUInt16LE(4)]).toEqual([0, 1, 2]);
  });

  test('points at each image, whole and in order', () => {
    expect(icoImages(ico)).toEqual([
      { width: 16, height: 16, bits: 32, data: Buffer.from('first') },
      { width: 32, height: 32, bits: 32, data: Buffer.from('second one') },
    ]);
    expect(ico.length).toBe(6 + 2 * 16 + 'first'.length + 'second one'.length);
  });
});

describe('simplifyRing', () => {
  test('keeps corners and drops points along straight walls', () => {
    const ring: [number, number][] = [[0, 0], [5, 0], [10, 0], [10, 10], [4, 10], [0, 10], [0, 3]];
    expect(simplifyRing(ring, 1)).toEqual([[0, 0], [10, 0], [10, 10], [0, 10]]);
  });

  test('drops a notch smaller than the tolerance and keeps a bigger one', () => {
    const notched = (depth: number): [number, number][] => [[0, 0], [20, 0], [20, 20], [12, 20], [10, 20 - depth], [8, 20], [0, 20]];
    expect(simplifyRing(notched(1), 2)).toEqual([[0, 0], [20, 0], [20, 20], [0, 20]]);
    expect(simplifyRing(notched(6), 2)).toContainEqual([10, 14]);
  });

  test('leaves a building smaller than the tolerance alone', () => {
    const shed: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    expect(simplifyRing(shed, 5)).toEqual(shed);
  });
});

describe('committed icon files', () => {
  test('icon.svg is drawn from the current mark', () => {
    expect(read('app/icon.svg').toString('utf8').replaceAll('\r\n', '\n')).toBe(iconSvg(MARK_SMALL));
  });

  test('favicon.ico holds 16, 32 and 48 px images as 8-bit RGBA, the only PNG kind an .ico may contain', () => {
    const images = icoImages(read('app/favicon.ico'));
    expect(images.map((i) => [i.width, i.height])).toEqual([[16, 16], [32, 32], [48, 48]]);
    for (const { width, height, data } of images) expect(pngHeader(data)).toEqual({ width, height, depth: 8, colorType: RGBA });
  });

  test.each([
    ['app/apple-icon.png', 180, 180],
    ['public/icon-192.png', 192, 192],
    ['public/icon-512.png', 512, 512],
    ['app/opengraph-image.png', 1200, 630],
  ])('%s is %i x %i', (path, width, height) => {
    expect(pngHeader(read(path))).toMatchObject({ width, height });
  });
});
