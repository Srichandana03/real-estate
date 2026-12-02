// Server-side CAPTCHA: a small sum drawn as a noisy raster picture.
// - The answer never leaves the server. The browser only gets a random challenge id and a PNG.
// - Each challenge expires (10 minutes by default) and is single-use: it is deleted on the first
//   verification attempt, right or wrong.
// - Challenges are kept in memory, so a restart simply invalidates outstanding ones. If you run
//   several server processes behind a load balancer, switch to a hosted CAPTCHA (e.g. Cloudflare
//   Turnstile) or a shared store.
import crypto from 'crypto';
import zlib from 'zlib';

// 5×7 bitmap glyphs.
const FONT = {
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '?': ['01110', '10001', '00001', '00010', '00100', '00000', '00100'],
};
const rnd = (n) => crypto.randomInt(n);
const rf = (a, b) => a + (crypto.randomInt(1_000_000) / 1_000_000) * (b - a);

function drawPng(text, W = 300, H = 96) {
  const px = Buffer.alloc(W * H * 3);
  const bg = [224 + rnd(16), 232 + rnd(12), 213 + rnd(16)];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3, n = rnd(18) - 9;
    px[i] = bg[0] + n; px[i + 1] = bg[1] + n; px[i + 2] = bg[2] + n;
  }
  const blend = (x, y, c, a) => {
    x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    for (let k = 0; k < 3; k++) px[i + k] = px[i + k] * (1 - a) + c[k] * a;
  };
  const disc = (cx, cy, r, c, a = 1) => {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= r) blend(x, y, c, a * Math.min(1, r - d + 0.5));
    }
  };
  const inks = [[15, 46, 34], [27, 85, 64], [140, 59, 42], [120, 80, 0], [40, 40, 90]];
  // background clutter: curves that cross the characters
  for (let k = 0; k < 5; k++) {
    const c = inks[rnd(inks.length)], x0 = rnd(W), y0 = rnd(H), x1 = rnd(W), y1 = rnd(H), cx = rnd(W), cy = rnd(H), w = rf(0.8, 1.8);
    for (let t = 0; t <= 1; t += 0.004) { const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1; disc(x, y, w, c, 0.35); }
  }
  // characters: each lit cell becomes a jittered disc; the whole glyph is rotated and sheared
  const chars = [...text];
  const step = (W - 24) / chars.length;
  chars.forEach((ch, n) => {
    const g = FONT[ch]; if (!g) return;
    const c = inks[rnd(inks.length)];
    const cell = rf(7.6, 8.8), ang = rf(-0.28, 0.28), shear = rf(-0.25, 0.25);
    const ox = 12 + n * step + rf(0, Math.max(1, step - 5 * cell)), oy = rf(6, Math.max(7, H - 7 * cell - 6));
    const cos = Math.cos(ang), sin = Math.sin(ang);
    for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
      if (g[r][col] !== '1') continue;
      const lx = (col - 2) * cell + shear * (r - 3) * cell, ly = (r - 3) * cell;
      const x = ox + 2.5 * cell + lx * cos - ly * sin + rf(-0.7, 0.7), y = oy + 3.5 * cell + lx * sin + ly * cos + rf(-0.7, 0.7);
      disc(x, y, cell * rf(0.66, 0.78), c, 0.95);
    }
  });
  // speckle
  for (let k = 0; k < 220; k++) disc(rnd(W), rnd(H), rf(0.6, 1.4), inks[rnd(inks.length)], rf(0.2, 0.5));

  // PNG encode (8-bit RGB, no filtering)
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); }
  const chunk = (type, body) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(body.length);
    const tb = Buffer.concat([Buffer.from(type, 'ascii'), body]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(tb));
    return Buffer.concat([len, tb, crc]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

export function createCaptcha({ ttlMs = 10 * 60 * 1000, max = 20000, now = () => Date.now() } = {}) {
  const store = new Map(); // id -> { answer, exp }
  const prune = () => {
    const t = now();
    for (const [k, v] of store) if (v.exp < t) store.delete(k);
    while (store.size >= max) store.delete(store.keys().next().value); // oldest first
  };
  return {
    size: () => store.size,
    issue() {
      if (store.size >= max / 2) prune();
      let a = 2 + rnd(8), b = 1 + rnd(8);
      const minus = rnd(3) === 0;
      if (minus && b > a) [a, b] = [b, a];
      const answer = minus ? a - b : a + b;
      const id = crypto.randomBytes(18).toString('base64url');
      store.set(id, { answer: String(answer), exp: now() + ttlMs });
      return { token: id, image: `data:image/png;base64,${drawPng(`${a}${minus ? '-' : '+'}${b}=?`).toString('base64')}` };
    },
    // Returns '' when correct, otherwise a message. Any attempt uses the challenge up.
    verify(token, answer) {
      const wrong = 'The answer to the sum is not right. Please try the new one.';
      const c = typeof token === 'string' ? store.get(token) : undefined;
      if (!c) return 'That check has expired or was already used. Please answer the new one.';
      store.delete(token);
      if (c.exp < now()) return 'That check has expired. Please answer the new one.';
      const a = String(answer ?? '').trim();
      if (!/^-?\d{1,3}$/.test(a)) return wrong;
      return crypto.timingSafeEqual(Buffer.from(a.padStart(4)), Buffer.from(c.answer.padStart(4))) ? '' : wrong;
    },
  };
}
