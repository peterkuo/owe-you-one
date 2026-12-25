// Custom procedural icon generator for Owe You One (vintage IOU slip + vermilion seal).
// Zero external dependencies; 4x4 supersampling for clean letterpress edges.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function mix(a, b, t) {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const bl = Math.round(a[2] + (b[2] - a[2]) * t);
  return [r, g, bl];
}

function roundedRect(x, y, cx, cy, hw, hh, r) {
  const qx = Math.max(Math.abs(x - cx) - hw + r, 0);
  const qy = Math.max(Math.abs(y - cy) - hh + r, 0);
  return Math.hypot(qx, qy) - r;
}

const BG = [0x31, 0x4b, 0x42];       // deep slate-pine
const SHADOW = [0x22, 0x36, 0x2f];   // soft drop shadow
const PAPER = [0xfb, 0xf8, 0xf1];    // warm letterpress cream
const STUB = [0xf4, 0xee, 0xe1];     // slightly darker stub tint
const BORDER = [0xc9, 0xbf, 0xad];   // inner frame hairline
const INK = [0x38, 0x34, 0x2e];      // warm charcoal ink lines
const SEAL = [0xa8, 0x48, 0x3c];     // muted vermilion seal

function sample(u, v) {
  // Subtle rounded slip slightly tilted (-3.5 deg) for handmade warmth
  const angle = -0.062;
  const ca = Math.cos(angle), sa = Math.sin(angle);
  const dx = u - 0.5, dy = v - 0.5;
  const px = dx * ca + dy * sa + 0.5;
  const py = -dx * sa + dy * ca + 0.5;

  // Drop shadow
  const sx = px - 0.014, sy = py - 0.022;
  const sdShadow = roundedRect(sx, sy, 0.5, 0.5, 0.31, 0.36, 0.042);

  // Main slip
  const sdCard = roundedRect(px, py, 0.5, 0.5, 0.31, 0.36, 0.042);

  // Perforation side notches at y = 0.61
  const notchY = 0.615;
  const notchL = Math.hypot(px - 0.19, py - notchY) - 0.032;
  const notchR = Math.hypot(px - 0.81, py - notchY) - 0.032;
  const inSlip = sdCard <= 0 && notchL > 0 && notchR > 0;

  if (!inSlip) {
    const inSh = sdShadow <= 0 &&
      Math.hypot(sx - 0.19, sy - notchY) - 0.032 > 0 &&
      Math.hypot(sx - 0.81, sy - notchY) - 0.032 > 0;
    return inSh ? SHADOW : BG;
  }

  let color = py > notchY ? STUB : PAPER;

  // Outer subtle paper rim shading
  if (sdCard > -0.008) color = mix(color, BORDER, 0.55);

  // Inner double-rule frame above perforation
  const inTopFrame = Math.abs(px - 0.5) < 0.258 && py > 0.19 && py < 0.575;
  const onTopFrameEdge = inTopFrame && (
    Math.abs(Math.abs(px - 0.5) - 0.252) < 0.008 ||
    Math.abs(py - 0.196) < 0.008 ||
    Math.abs(py - 0.569) < 0.008
  );
  if (onTopFrameEdge) color = BORDER;

  // Perforation dashed line
  if (Math.abs(py - notchY) < 0.0075 && px > 0.23 && px < 0.77) {
    const seg = Math.floor((px - 0.23) / 0.052);
    const frac = ((px - 0.23) % 0.052) / 0.052;
    if (frac < 0.54 && seg >= 0) color = [0xa9, 0x9e, 0x8b];
  }

  // Stylized voucher lines (header + 2 note lines)
  if (py > 0.255 && py < 0.292 && px > 0.31 && px < 0.54) color = mix(color, INK, 0.88);
  if (py > 0.352 && py < 0.378 && px > 0.31 && px < 0.69) color = mix(color, INK, 0.62);
  if (py > 0.415 && py < 0.440 && px > 0.31 && px < 0.60) color = mix(color, INK, 0.52);

  // Stub horizontal mini line
  if (py > 0.715 && py < 0.742 && px > 0.31 && px < 0.56) color = mix(color, INK, 0.42);

  // Muted vermilion personal square seal tilted gently (+5 deg) in bottom-right of upper slip
  const scx = 0.635, scy = 0.495;
  const sa2 = 0.09, c2 = Math.cos(sa2), s2 = Math.sin(sa2);
  const lx = (px - scx) * c2 + (py - scy) * s2;
  const ly = -(px - scx) * s2 + (py - scy) * c2;
  const sealOuter = Math.max(Math.abs(lx), Math.abs(ly));
  if (sealOuter < 0.078) {
    // Frame border & carved inner stroke motif
    const onRim = sealOuter > 0.057;
    const crossH = Math.abs(ly) < 0.011 && Math.abs(lx) < 0.043;
    const crossV = Math.abs(lx) < 0.011 && Math.abs(ly) < 0.043;
    const dotTop = Math.abs(lx + 0.022) < 0.011 && Math.abs(ly + 0.022) < 0.011;
    const dotBot = Math.abs(lx - 0.022) < 0.011 && Math.abs(ly - 0.022) < 0.011;
    if (onRim || crossH || crossV || dotTop || dotBot) {
      color = mix(color, SEAL, 0.90);
    } else {
      color = mix(color, SEAL, 0.14);
    }
  }

  // Faint vermilion mark on stub back peek
  const stSeal = Math.hypot(px - 0.655, py - 0.73);
  if (stSeal < 0.042 && stSeal > 0.028) color = mix(color, SEAL, 0.42);

  return color;
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const ss = n >= 512 ? 3 : 4;
  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1);
    data[rowStart] = 0; // filter none
    for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / n;
          const v = (y + (sy + 0.5) / ss) / n;
          const p = sample(u, v);
          r += p[0]; g += p[1]; b += p[2];
        }
      }
      const inv = ss * ss;
      const off = rowStart + 1 + x * 3;
      data[off] = Math.round(r / inv);
      data[off + 1] = Math.round(g / inv);
      data[off + 2] = Math.round(b / inv);
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${n}.png`, png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
