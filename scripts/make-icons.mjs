// Regenerates the browser-tab and home-screen icons and the link-preview image from components/brand/markPaths.ts.
// Run: npx tsx scripts/make-icons.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MARK, MARK_SMALL } from '../components/brand/markPaths.ts';
import { centroid, polygonArea } from '../lib/map/geo.ts';
import { THEME } from '../lib/map/theme.ts';

/** @typedef {import('../components/brand/markPaths.ts').MarkDrawing} MarkDrawing */
/** @typedef {import('../lib/map/types.ts').XZ} XZ */
/** @typedef {import('../lib/map/types.ts').CampusData} CampusData */

/**
 * CSS color-mix(in srgb, a share, b) for two #rrggbb colours.
 * @param {string} a
 * @param {string} b
 * @param {number} share
 */
export function mix(a, b, share) {
  const channel = (i) => Math.round(parseInt(a.slice(i, i + 2), 16) * share + parseInt(b.slice(i, i + 2), 16) * (1 - share));
  return `#${[1, 3, 5].map((i) => channel(i).toString(16).padStart(2, '0')).join('')}`;
}

// The same colours as app/styles/brand.css.
const INK = {
  pages: THEME.text,
  pagesShade: mix(THEME.text, THEME.spot, 0.45),
  ribbon: THEME.accent,
  ribbonShade: mix(THEME.accent, THEME.panel, 0.45),
};

/** @param {MarkDrawing} drawing */
function markShapes({ ribbon, ribbonShade, pages, pagesShade, step }) {
  const book = [`<path fill="${INK.pages}" d="${pages}"/>`, `<path fill="${INK.pagesShade}" d="${pagesShade}"/>`];
  return [
    `<path fill="${INK.ribbon}" d="${ribbon}"/>`,
    `<path fill="${INK.ribbonShade}" d="${ribbonShade}"/>`,
    ...book,
    `<g transform="translate(${step})">`,
    ...book,
    '</g>',
  ].join('\n');
}

/**
 * The mark on its dark tile. Phones cut home-screen icons to their own shape, so those get a full square (`bleed`) with
 * the mark drawn smaller, inside the central circle that every mask keeps.
 * @param {MarkDrawing} drawing
 * @param {{ size?: number, bleed?: boolean }} [options]
 */
export function iconSvg(drawing, { size, bleed = false } = {}) {
  const pixels = size ? ` width="${size}" height="${size}"` : '';
  const mark = markShapes(drawing);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg"${pixels} viewBox="0 0 64 64">`,
    `<rect width="64" height="64"${bleed ? '' : ' rx="14"'} fill="${THEME.panel}"/>`,
    bleed ? `<g transform="translate(5.12 4.7) scale(0.84)">\n${mark}\n</g>` : mark,
    '</svg>\n',
  ].join('\n');
}

/**
 * Packs PNGs into one .ico file.
 * @param {{ size: number, png: Buffer }[]} images
 */
export function buildIco(images) {
  const directory = Buffer.alloc(6 + 16 * images.length);
  directory.writeUInt16LE(1, 2); // an icon, not a cursor
  directory.writeUInt16LE(images.length, 4);
  let start = directory.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    directory.writeUInt8(size, at);
    directory.writeUInt8(size, at + 1);
    directory.writeUInt16LE(1, at + 4); // colour planes
    directory.writeUInt16LE(32, at + 6); // bits per pixel
    directory.writeUInt32LE(png.length, at + 8);
    directory.writeUInt32LE(start, at + 12);
    start += png.length;
  });
  return Buffer.concat([directory, ...images.map((image) => image.png)]);
}

/**
 * Douglas-Peucker: the line's ends, plus every point that strays more than `tolerance` from the line without it.
 * @param {XZ[]} line
 * @param {number} tolerance
 * @returns {XZ[]}
 */
function simplifyLine(line, tolerance) {
  const [x0, z0] = line[0];
  const last = line[line.length - 1];
  const [dx, dz] = [last[0] - x0, last[1] - z0];
  const length = Math.hypot(dx, dz);
  let split = 0;
  let furthest = tolerance;
  for (let i = 1; i < line.length - 1; i++) {
    const [x, z] = line[i];
    const stray = Math.abs(dz * (x - x0) - dx * (z - z0)) / length;
    if (stray > furthest) {
      furthest = stray;
      split = i;
    }
  }
  if (split === 0) return [line[0], last];
  return [...simplifyLine(line.slice(0, split + 1), tolerance).slice(0, -1), ...simplifyLine(line.slice(split), tolerance)];
}

/**
 * A building outline without its small jogs, for drawing with thick lines.
 * @param {XZ[]} ring
 * @param {number} tolerance in metres
 * @returns {XZ[]}
 */
export function simplifyRing(ring, tolerance) {
  const reach = ring.map(([x, z]) => Math.hypot(x - ring[0][0], z - ring[0][1]));
  const far = reach.indexOf(Math.max(...reach));
  const there = simplifyLine(ring.slice(0, far + 1), tolerance);
  const back = simplifyLine([...ring.slice(far), ring[0]], tolerance);
  const out = [...there.slice(0, -1), ...back.slice(0, -1)];
  return out.length < 3 ? ring : out;
}

const PREVIEW = { width: 1200, height: 630 };
// The middle of campus from the south-west, with Weldon Library just right of the mark. x and z are the map's metres.
const VIEW = { x: -125, z: -80, turn: (-30 * Math.PI) / 180, pixelsPerMetre: 2, tilt: 0.6, rise: 1.1 };

/**
 * The larger campus buildings as line work. Every face is filled with the background and painted back to front, so near
 * walls hide what stands behind them.
 * @param {CampusData} campus
 */
function campusLines(campus) {
  const [cos, sin] = [Math.cos(VIEW.turn), Math.sin(VIEW.turn)];
  const project = ([x, z], up = 0) => {
    const [dx, dz] = [x - VIEW.x, z - VIEW.z];
    return [
      PREVIEW.width / 2 + (dx * cos - dz * sin) * VIEW.pixelsPerMetre,
      PREVIEW.height / 2 + ((dx * sin + dz * cos) * VIEW.tilt - up * VIEW.rise) * VIEW.pixelsPerMetre,
    ];
  };
  const inFrame = (point) => {
    const [x, y] = project(point);
    return x > -60 && x < PREVIEW.width + 60 && y > -60 && y < PREVIEW.height + 120;
  };
  const studyLine = mix(THEME.muted, THEME.border, 0.22);

  return campus.buildings
    .filter((b) => b.campus && polygonArea(b.ring) >= 250 && b.ring.some(inFrame))
    .map((b) => ({ ...b, ring: simplifyRing(b.ring, 2.5), depth: project(centroid(b.ring))[1] }))
    .sort((a, b) => a.depth - b.depth)
    .flatMap(({ ring, height, buildingId }) => {
      const stroke = buildingId ? studyLine : THEME.border;
      const face = (points) =>
        `<path stroke="${stroke}" d="M${points.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}Z"/>`;
      const walls = ring.map((from, i) => {
        const to = ring[(i + 1) % ring.length];
        return face([project(from), project(to), project(to, height), project(from, height)]);
      });
      return [...walls, face(ring.map((point) => project(point, height)))];
    })
    .join('\n');
}

/**
 * The link-preview image: the mark on the left third, and the campus around it fading out before it touches the mark.
 * @param {CampusData} campus
 */
function previewSvg(campus) {
  const { width, height } = PREVIEW;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
<defs>
<filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="26"/></filter>
<mask id="around-mark" maskUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}">
<rect width="${width}" height="${height}" fill="#fff"/>
<rect x="84" y="90" width="612" height="456" rx="40" fill="#000" filter="url(#soft)"/>
</mask>
</defs>
<rect width="${width}" height="${height}" fill="${THEME.bg}"/>
<g mask="url(#around-mark)" fill="${THEME.bg}" stroke-width="2" stroke-linejoin="round">
${campusLines(campus)}
</g>
<g transform="translate(57.2 -30.4) scale(10.4)">
${markShapes(MARK)}
</g>
</svg>`;
}

async function main() {
  // The copy Next.js installs. Loaded here so that importing the helpers above doesn't need it.
  const { default: sharp } = await import('sharp');
  const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
  const png = (svg) => sharp(Buffer.from(svg)).png({ compressionLevel: 9 });

  writeFileSync(path('app/icon.svg'), iconSvg(MARK_SMALL));

  const favicons = [];
  for (const size of [16, 32, 48]) {
    favicons.push({ size, png: await png(iconSvg(size < 48 ? MARK_SMALL : MARK, { size })).toBuffer() });
  }
  writeFileSync(path('app/favicon.ico'), buildIco(favicons));

  const homeScreen = { 'app/apple-icon.png': 180, 'public/icon-192.png': 192, 'public/icon-512.png': 512 };
  for (const [name, size] of Object.entries(homeScreen)) {
    await png(iconSvg(MARK, { size, bleed: true })).removeAlpha().toFile(path(name));
  }

  const campus = JSON.parse(readFileSync(path('public/campus.json'), 'utf8'));
  await png(previewSvg(campus)).removeAlpha().toFile(path('app/opengraph-image.png'));
  console.log('Wrote the icons in app/ and public/, and app/opengraph-image.png');
}

// Run the CLI only when executed directly, never when imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
