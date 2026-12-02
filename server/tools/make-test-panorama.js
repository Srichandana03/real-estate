// Generates a genuine 2:1 equirectangular calibration panorama for testing the 360° viewer:
//   client/public/img/test/equirect-test.png  (2048 x 1024)
// Every pixel is computed from its longitude/latitude, so the image is a true equirectangular
// projection of a synthetic scene:
//   - sky (top) blue gradient with a white cap above 75°, ground (bottom) checkerboard, black cap below -75°
//   - grid lines every 30° of longitude and 15° of latitude
//   - colour markers on the horizon: red at 0° (straight ahead), green at +90° (right),
//     blue at 180° (behind), yellow at -90° (left), each spanning ±12°
// It is a test image only. It is not attached to any listing.
//   node server/tools/make-test-panorama.js
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const W = 2048, H = 1024;
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'client', 'public', 'img', 'test', 'equirect-test.png');
const px = Buffer.alloc(W * H * 3);
const MARK = [[0, [220, 30, 30]], [90, [30, 170, 60]], [180, [40, 70, 220]], [-90, [240, 200, 20]]];
for (let y = 0; y < H; y++) {
  const lat = 90 - ((y + 0.5) / H) * 180;
  for (let x = 0; x < W; x++) {
    const lon = ((x + 0.5) / W) * 360 - 180;
    let c;
    if (lat > 75) c = [255, 255, 255];
    else if (lat < -75) c = [10, 10, 10];
    else if (lat >= 0) { const t = lat / 75; c = [Math.round(150 - 90 * t), Math.round(200 - 80 * t), 245]; }
    else c = (Math.floor((lon + 180) / 10) + Math.floor((lat + 90) / 10)) % 2 ? [120, 140, 100] : [170, 185, 150];
    for (const [mlon, col] of MARK) { let d = Math.abs(lon - mlon); d = Math.min(d, 360 - d); if (d <= 12 && Math.abs(lat) <= 12) c = col; }
    const gl = Math.abs(((lon + 180) % 30 + 30) % 30) < 0.35 || Math.abs((((lat + 90) % 15) + 15) % 15) < 0.35;
    if (gl && Math.abs(lat) < 75) c = c.map((v) => Math.round(v * 0.45));
    const i = (y * W + x) * 3; px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
  }
}
const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3);
const chunk = (type, body) => { const len = Buffer.alloc(4); len.writeUInt32BE(body.length); const tb = Buffer.concat([Buffer.from(type, 'ascii'), body]); const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(tb)); return Buffer.concat([len, tb, crc]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
console.log(`wrote ${out} (${W}x${H}, ${fs.statSync(out).size} bytes)`);
