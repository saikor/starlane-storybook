// Original geometric placeholder drawings and a synthesized API-test chime.
// No external assets, network requests or third-party packages are used.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const root = path.resolve(__dirname, '..', 'miniprogram', 'assets');
const SIZE = 192;
let pixels;
const ink = '#6b5146';

function color(hex) { return hex.slice(1).match(/../g).map((value) => parseInt(value, 16)); }
function shape(test, hex) {
  const rgb = color(hex);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (test(x / SIZE * 100, y / SIZE * 100)) {
        const index = (y * SIZE + x) * 4;
        pixels[index] = rgb[0]; pixels[index + 1] = rgb[1]; pixels[index + 2] = rgb[2]; pixels[index + 3] = 255;
      }
    }
  }
}
function ellipse(x, y, rx, ry, fill) { shape((px, py) => ((px - x) / rx) ** 2 + ((py - y) / ry) ** 2 <= 1, fill); }
function rect(x, y, w, h, fill) { shape((px, py) => px >= x && px <= x + w && py >= y && py <= y + h, fill); }
function outlinedEllipse(x, y, rx, ry, fill) { ellipse(x, y, rx + 1.5, ry + 1.5, ink); ellipse(x, y, rx, ry, fill); }
function triangle(x, y, width, height, fill) { shape((px, py) => py >= y && py <= y + height && Math.abs(px - x) <= (py - y) / height * width / 2, fill); }
function eyes() { ellipse(39, 56, 2.1, 2.8, ink); ellipse(61, 56, 2.1, 2.8, ink); ellipse(29, 65, 5, 3, '#f3b3a9'); ellipse(71, 65, 5, 3, '#f3b3a9'); }

const drawings = {
  rabbit() {
    outlinedEllipse(35, 24, 9, 20, '#fff7ed'); outlinedEllipse(65, 24, 9, 20, '#fff7ed');
    ellipse(35, 23, 4, 12, '#edb8b2'); ellipse(65, 23, 4, 12, '#edb8b2');
    outlinedEllipse(50, 60, 32, 29, '#fff7ed'); eyes();
  },
  bear() {
    outlinedEllipse(24, 30, 13, 13, '#cb9b70'); outlinedEllipse(76, 30, 13, 13, '#cb9b70');
    ellipse(24, 30, 6, 6, '#f0c6a1'); ellipse(76, 30, 6, 6, '#f0c6a1');
    outlinedEllipse(50, 59, 33, 31, '#d8ab7e'); ellipse(50, 68, 16, 12, '#f2d8b8'); eyes();
  },
  cake() {
    outlinedEllipse(50, 83, 39, 7, '#badbd6');
    rect(18, 39, 64, 39, ink); rect(20, 40, 60, 36, '#f1bd8e'); rect(20, 54, 60, 8, '#f6f0db');
    outlinedEllipse(50, 39, 30, 9, '#ffdfd8'); ellipse(31, 43, 7, 8, '#ffdfd8'); ellipse(54, 43, 7, 10, '#ffdfd8');
    outlinedEllipse(51, 24, 9, 11, '#e7938c'); ellipse(47, 17, 6, 3, '#8dbca0');
  },
  cookie() {
    outlinedEllipse(50, 50, 34, 34, '#e8bc7a'); ellipse(50, 50, 29, 29, '#f0cf97');
    [[35, 35], [59, 31], [49, 50], [30, 60], [66, 59], [49, 72]].forEach(([x, y]) => ellipse(x, y, 4, 4, '#90654b'));
  },
  plate() { outlinedEllipse(50, 56, 41, 27, '#b9dcd9'); outlinedEllipse(50, 53, 33, 20, '#edf9f1'); ellipse(50, 53, 26, 14, '#d8eeea'); },
  plant() {
    rect(48, 35, 4, 35, '#81a88b'); ellipse(39, 48, 12, 5, '#a0b996'); ellipse(62, 42, 12, 5, '#a0b996');
    [[50, 19], [38, 27], [42, 40], [59, 40], [64, 27]].forEach(([x, y]) => outlinedEllipse(x, y, 9, 9, '#edb3be'));
    ellipse(50, 30, 8, 8, '#f4d48d'); rect(31, 65, 38, 24, '#b98868'); rect(28, 62, 44, 7, '#d0a389');
  },
  triangle() { triangle(50, 12, 80, 73, ink); triangle(50, 16, 72, 65, '#b4d0bc'); },
  circle() { outlinedEllipse(50, 50, 33, 33, '#edbac5'); ellipse(40, 39, 8, 6, '#f9d7df'); },
  table() {
    rect(23, 49, 7, 37, ink); rect(70, 49, 7, 37, ink); rect(25, 49, 3, 34, '#c4936b'); rect(72, 49, 3, 34, '#c4936b');
    rect(13, 40, 74, 13, ink); rect(15, 41, 70, 8, '#ddb48b'); outlinedEllipse(50, 38, 36, 12, '#ebc9a5');
  },
  chair() {
    rect(29, 20, 42, 38, ink); rect(32, 23, 36, 32, '#b9d4c7');
    rect(27, 60, 6, 27, ink); rect(67, 60, 6, 27, ink); rect(24, 54, 52, 12, ink); rect(26, 56, 48, 7, '#c9e1d1');
  },
  juice() {
    rect(58, 10, 4, 42, ink); rect(59, 10, 2, 42, '#ce8b96');
    rect(27, 31, 46, 53, ink); rect(29, 34, 42, 47, '#ffdc9d'); rect(29, 49, 42, 32, '#eeb47e');
    outlinedEllipse(50, 32, 22, 5, '#fff0cd'); ellipse(42, 57, 5, 6, '#fff0cd'); outlinedEllipse(72, 37, 12, 12, '#f4c47c');
  },
  strawberry() {
    outlinedEllipse(50, 51, 26, 30, '#dc8d93'); triangle(50, 38, 39, 37, '#dc8d93');
    ellipse(50, 25, 6, 13, '#8bb395'); ellipse(39, 28, 12, 5, '#8bb395'); ellipse(61, 28, 12, 5, '#8bb395');
    [[38,45],[55,42],[47,57],[62,56],[39,64],[52,71]].forEach(([x,y])=>ellipse(x,y,1.8,2.5,'#ffe7bd'));
  },
  rectangle() { rect(12, 25, 76, 50, ink); rect(14, 27, 72, 46, '#c0c7e2'); rect(21, 34, 17, 5, '#e0e2f1'); },
  star() {
    const points = Array.from({length:10},(_,i)=>{const angle=-Math.PI/2+i*Math.PI/5;const radius=i%2?16:37;return [50+Math.cos(angle)*radius,50+Math.sin(angle)*radius];});
    shape((x,y)=>{let inside=false;for(let i=0,j=9;i<10;j=i++){const [xi,yi]=points[i];const [xj,yj]=points[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)inside=!inside;}return inside;},'#e9c577');
  }
};

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const name = Buffer.from(type);
  const output = Buffer.alloc(12 + data.length);
  output.writeUInt32BE(data.length); name.copy(output, 4); data.copy(output, 8);
  output.writeUInt32BE(crc32(Buffer.concat([name, data])), 8 + data.length);
  return output;
}
function png() {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(SIZE, 0); header.writeUInt32BE(SIZE, 4); header[8] = 8; header[9] = 6;
  const rows = Buffer.alloc((SIZE * 4 + 1) * SIZE);
  for (let y = 0; y < SIZE; y += 1) pixels.copy(rows, y * (SIZE * 4 + 1) + 1, y * SIZE * 4, (y + 1) * SIZE * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

fs.mkdirSync(path.join(root, 'stickers'), { recursive: true });
for (const [name, draw] of Object.entries(drawings)) {
  pixels = Buffer.alloc(SIZE * SIZE * 4); draw();
  fs.writeFileSync(path.join(root, 'stickers', `${name}.png`), png());
}

fs.mkdirSync(path.join(root, 'audio'), { recursive: true });
const rate = 16000;
const sampleCount = rate * .72;
const wav = Buffer.alloc(44 + sampleCount * 2);
wav.write('RIFF'); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
wav.write('data', 36); wav.writeUInt32LE(sampleCount * 2, 40);
for (let index = 0; index < sampleCount; index += 1) {
  const t = index / rate;
  const note = Math.floor(t / .24);
  const local = t % .24;
  const frequency = [523.25, 659.25, 783.99][note];
  const envelope = Math.min(1, local / .01) * Math.max(0, 1 - local / .24) ** 2;
  wav.writeInt16LE(Math.round(Math.sin(2 * Math.PI * frequency * t) * envelope * 4500), 44 + index * 2);
}
fs.writeFileSync(path.join(root, 'audio', 'chime.wav'), wav);
console.log(`Generated ${Object.keys(drawings).length} original placeholder PNGs and one audio-test WAV.`);
