// יוצר את אייקוני התוסף מתוך קוד, כדי שבמאגר לא יהיו קבצים בינאריים.
// שימוש: node scripts/icons.mjs <תיקיית יעד>
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

export const SIZES = [16, 32, 48, 128];

const CRC = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
export function encodePng(size, rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8 ביט, RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))
  ]);
}

// הצורות: ריבוע מעוגל כחול ועיפרון אלכסוני
const inPoly = (x, y, pts) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const R = 0.2;
const inRounded = (x, y) => {
  if (x < 0 || x > 1 || y < 0 || y > 1) return false;
  const dx = Math.max(R - x, 0, x - (1 - R)), dy = Math.max(R - y, 0, y - (1 - R));
  return dx * dx + dy * dy <= R * R;
};
const d = [Math.SQRT1_2, -Math.SQRT1_2], p = [Math.SQRT1_2, Math.SQRT1_2], L = 0.62, W = 0.16;
const at = (t, s) => [0.5 + d[0] * t + p[0] * s, 0.5 + d[1] * t + p[1] * s];
const BODY = [at(-L / 2, W / 2), at(L * 0.35, W / 2), at(L * 0.35, -W / 2), at(-L / 2, -W / 2)];
const TIP = [at(L * 0.35, W / 2), at(L / 2, 0), at(L * 0.35, -W / 2)];

function colorAt(x, y) {
  if (inPoly(x, y, TIP)) return [255, 210, 90, 255];
  if (inPoly(x, y, BODY)) return [255, 255, 255, 255];
  if (inRounded(x, y)) return [30, 90, 160, 255];
  return [0, 0, 0, 0];
}

export function renderIcon(size, ss = 4) {
  const out = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (let sy = 0; sy < ss; sy++) for (let sx = 0; sx < ss; sx++) {
      const c = colorAt((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size);
      r += c[0] * c[3]; g += c[1] * c[3]; b += c[2] * c[3]; a += c[3];
    }
    const i = (py * size + px) * 4;
    out[i] = a ? Math.round(r / a) : 0; out[i + 1] = a ? Math.round(g / a) : 0;
    out[i + 2] = a ? Math.round(b / a) : 0; out[i + 3] = Math.round(a / (ss * ss));
  }
  return encodePng(size, out);
}

export function writeIcons(dir) {
  fs.mkdirSync(dir, { recursive: true });
  for (const s of SIZES) fs.writeFileSync(path.join(dir, `${s}.png`), renderIcon(s));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || 'dist/icons';
  writeIcons(dir);
  console.log(`אייקונים נוצרו ב-${dir}`);
}
