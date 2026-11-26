// Vẽ icon PNG (192, 512) giống icon.svg, không cần thư viện ngoài.
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (~c) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function inRR(x, y, rx, ry, w, h, r) {
  if (x < rx || y < ry || x > rx + w || y > ry + h) return false;
  const cx = Math.min(Math.max(x, rx + r), rx + w - r), cy = Math.min(Math.max(y, ry + r), ry + h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
function make(S, file, full) {
  const s = S / 512, px = Buffer.alloc(S * S * 4);
  const shapes = [
    [0, 0, 512, 512, full ? 0 : 112, '#5b4bdb', 1],
    [160, 120, 240, 160, 28, '#ffffff', .45],
    [112, 200, 288, 200, 32, '#ffffff', 1],
    [152, 262, 150, 22, 11, '#5b4bdb', 1],
    [152, 306, 208, 22, 11, '#c9c2ff', 1],
  ];
  const SS = 3;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let acc = [0, 0, 0, 0];
    for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
      const X = (x + (sx + .5) / SS) / s, Y = (y + (sy + .5) / SS) / s;
      let c = [0, 0, 0], a = 0;
      for (const [rx, ry, w, h, r, col, op] of shapes) if (inRR(X, Y, rx, ry, w, h, r)) {
        const k = hex(col); c = c.map((v, i) => v * (1 - op) + k[i] * op); a = a + (1 - a) * op;
      }
      acc[0] += c[0]; acc[1] += c[1]; acc[2] += c[2]; acc[3] += a * 255;
    }
    const o = (y * S + x) * 4, n = SS * SS;
    px[o] = acc[0] / n; px[o + 1] = acc[1] / n; px[o + 2] = acc[2] / n; px[o + 3] = acc[3] / n;
  }
  const raw = Buffer.alloc(S * (S * 4 + 1));
  for (let y = 0; y < S; y++) px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
const root = path.join(__dirname, '..');
make(192, path.join(root, 'icon-192.png'), false);
make(512, path.join(root, 'icon-512.png'), true);
make(180, path.join(root, 'apple-touch-icon.png'), true); // iOS tự bo góc
console.log('Đã tạo icon-192.png, icon-512.png, apple-touch-icon.png');
