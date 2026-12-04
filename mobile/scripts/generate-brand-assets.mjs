// Draws the app icons and splash image from the website's logo (frontend/src/components/LabLogo.tsx):
// a rounded tile with an emerald-500 → indigo-600 gradient and the lucide "Activity" pulse line in slate-950.
// Uses only Node.js built-ins, so it needs no image tools. Run with: npm run brand-assets
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const SIZE = 1024;

// Website colours (Tailwind v4, OKLCH): emerald-500, indigo-600, slate-950
const EMERALD_500 = [69.6, 0.17, 162.48];
const INDIGO_600 = [51.1, 0.262, 276.966];
const SLATE_950 = [2, 6, 23];

// The lucide "Activity" icon on its 24 × 24 grid, with its tiny corner arcs replaced by straight joins
const PULSE = [[22, 12], [19.52, 12], [17.59, 13.46], [15.24, 21.82], [14.76, 21.82], [9.24, 2.18], [8.76, 2.18], [6.41, 10.54], [4.49, 12], [2, 12]];

const oklchToOklab = ([L, C, H]) => [L / 100, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)];

const oklabToSrgb = ([L, a, b]) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(c => {
    const g = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(Math.max(c, 0), 1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, g)) * 255);
  });
};

// Tailwind v4 gradients blend in OKLab, so this does too
const from = oklchToOklab(EMERALD_500);
const to = oklchToOklab(INDIGO_600);
const gradientAt = t => oklabToSrgb(from.map((v, i) => v + (to[i] - v) * t));

const clamp01 = v => Math.min(1, Math.max(0, v));

// Signed distance to a rounded square centred on the canvas (negative inside)
const roundedSquareDistance = (x, y, half, radius) => {
  const qx = Math.abs(x - SIZE / 2) - (half - radius);
  const qy = Math.abs(y - SIZE / 2) - (half - radius);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
};

const segmentDistance = (px, py, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay;
  const t = clamp01(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

// How much of a pixel the pulse line covers. glyphWidth is the width of the 24-unit icon box in pixels.
const pulseCoverage = (x, y, glyphWidth, strokeUnits) => {
  const scale = glyphWidth / 24;
  const offset = (SIZE - glyphWidth) / 2;
  const points = PULSE.map(([px, py]) => [offset + px * scale, offset + py * scale]);
  let nearest = Infinity;
  for (let i = 1; i < points.length; i++) nearest = Math.min(nearest, segmentDistance(x, y, points[i - 1], points[i]));
  return clamp01((strokeUnits * scale) / 2 - nearest + 0.5);
};

const blend = (under, over, alpha) => under.map((u, i) => u + (over[i] - u) * alpha);

function draw(pixel) {
  const data = Buffer.alloc(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b, a] = pixel(x + 0.5, y + 0.5);
      data.set([r, g, b, a].map(v => Math.round(Math.min(255, Math.max(0, v)))), (y * SIZE + x) * 4);
    }
  }
  return data;
}

// Minimal PNG writer: 8-bit RGBA, no filtering
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = buf => {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, body) => {
  const out = Buffer.alloc(12 + body.length);
  out.writeUInt32BE(body.length, 0);
  out.write(type, 4, 'ascii');
  body.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
  return out;
};
function writePng(name, rgba) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0);
  header.writeUInt32BE(SIZE, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1));
  for (let y = 0; y < SIZE; y++) rgba.copy(raw, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(path.join(ASSETS, name), png);
  console.log(`wrote assets/${name} (${Math.round(png.length / 1024)} KB)`);
}

// The website tile: rounded-xl corners on a 34 px tile, about 35% of its size
const TILE_RADIUS = 0.35;
const STROKE = 3; // stroke-[3] in LabLogo.tsx

// Full logo tile with transparent corners: legacy launcher icon and splash image
const tile = (x, y) => {
  const half = SIZE / 2;
  const edge = clamp01(0.5 - roundedSquareDistance(x, y, half, half * TILE_RADIUS));
  const colour = blend(gradientAt(x / SIZE), SLATE_950, pulseCoverage(x, y, SIZE * 0.56, STROKE));
  return [...colour, edge * 255];
};

// Adaptive icon layers. Android crops these, so the pulse stays inside the central safe zone (about 61%).
const adaptiveBackground = x => [...gradientAt(x / SIZE), 255];
const adaptiveForeground = (x, y) => [...SLATE_950, pulseCoverage(x, y, SIZE * 0.42, STROKE) * 255];
const monochrome = (x, y) => [255, 255, 255, pulseCoverage(x, y, SIZE * 0.42, STROKE) * 255];

writePng('icon.png', draw(tile));
writePng('splash-icon.png', draw(tile));
writePng('android-icon-background.png', draw(adaptiveBackground));
writePng('android-icon-foreground.png', draw(adaptiveForeground));
writePng('android-icon-monochrome.png', draw(monochrome));
