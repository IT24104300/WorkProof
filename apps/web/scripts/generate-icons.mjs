/**
 * Draws the PWA icons (public/icons/*.png) from the same shapes as icon.svg:
 * a brand-colour rounded square with a white check mark.
 *
 * Uses only Node built-ins so it runs anywhere: `pnpm --filter @workproof/web icons`.
 * The PNGs are committed; rerun this only when the design changes.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const BRAND = [0x0a, 0x6a, 0x8f];
const WHITE = [0xff, 0xff, 0xff];
const SS = 4; // supersampling per axis, for smooth edges

// Shapes in the 512x512 design space of icon.svg.
const RADIUS = 96;
const CHECK = [
  [148, 268],
  [220, 340],
  [364, 172],
];
const STROKE = 48;

function distToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function insideRoundedSquare(x, y) {
  const cx = Math.min(Math.max(x, RADIUS), 512 - RADIUS);
  const cy = Math.min(Math.max(y, RADIUS), 512 - RADIUS);
  return Math.hypot(x - cx, y - cy) <= RADIUS;
}

function onCheck(x, y) {
  return (
    distToSegment(x, y, CHECK[0], CHECK[1]) <= STROKE / 2 ||
    distToSegment(x, y, CHECK[1], CHECK[2]) <= STROKE / 2
  );
}

/**
 * @param size output pixels
 * @param fullBleed fill the whole square (maskable / apple-touch) instead of a rounded square
 * @param scale shrink the check mark around the centre (maskable safe zone is the inner 80%)
 */
function render(size, { fullBleed = false, scale = 1 } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const u = ((x + (sx + 0.5) / SS) / size) * 512;
          const v = ((y + (sy + 0.5) / SS) / size) * 512;
          if (!fullBleed && !insideRoundedSquare(u, v)) continue;
          bg++;
          if (onCheck(256 + (u - 256) / scale, 256 + (v - 256) / scale)) fg++;
        }
      }
      const n = SS * SS;
      const i = (y * size + x) * 4;
      const f = bg === 0 ? 0 : fg / bg;
      for (let c = 0; c < 3; c++) rgba[i + c] = Math.round(BRAND[c] * (1 - f) + WHITE[c] * f);
      rgba[i + 3] = Math.round((bg / n) * 255);
    }
  }
  return encodePng(size, rgba);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const rows = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    rows[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const ICONS = [
  ['icon-192.png', render(192)],
  ['icon-512.png', render(512)],
  ['icon-maskable-512.png', render(512, { fullBleed: true, scale: 0.8 })],
  ['apple-touch-icon.png', render(180, { fullBleed: true, scale: 0.85 })],
];

for (const [name, png] of ICONS) {
  writeFileSync(join(OUT, name), png);
  process.stdout.write(`wrote public/icons/${name} (${png.length} bytes)\n`);
}
