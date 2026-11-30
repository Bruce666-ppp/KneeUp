import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import jsQR from 'jsqr';
import opentype from 'opentype.js';
import QRCode from 'qrcode';

const fromRoot = path => new URL(`../${path}`, import.meta.url);
const require = createRequire(import.meta.url);
const check = process.argv.includes('--check');
const { url } = JSON.parse(await readFile(fromRoot('site.config.json'), 'utf8'));
const canonical = new URL(url);
assert.ok(canonical.protocol === 'https:' && canonical.href === url && url.endsWith('/') &&
  !canonical.search && !canonical.hash && !canonical.username && !canonical.password,
  'site.config.json must define the complete HTTPS site URL with a trailing slash');

const quietZone = 4;
const qrOptions = { errorCorrectionLevel: 'M', margin: quietZone, color: { dark: '#000000', light: '#FFFFFF' } };
const sourceQr = (await QRCode.toString(url, { ...qrOptions, type: 'svg' })).trim();
const version = content => createHash('sha256').update(content).digest('hex').slice(0, 12);
const qrPath = `assets/qr/site-access-${version(sourceQr)}.svg`;
const escaped = input => input.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function decodeGeneratedMatrix() {
  const matrix = QRCode.create(url, qrOptions).modules;
  const scale = 6;
  const side = (matrix.size + 2 * quietZone) * scale;
  const rgba = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let row = 0; row < matrix.size; row++) {
    for (let column = 0; column < matrix.size; column++) {
      if (!matrix.get(row, column)) continue;
      const left = (column + quietZone) * scale;
      const top = (row + quietZone) * scale;
      for (let y = top; y < top + scale; y++) {
        for (let x = left; x < left + scale; x++) rgba.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
      }
    }
  }
  return jsQR(rgba, side, side, { inversionAttempts: 'dontInvert' })?.data;
}

const decoded = decodeGeneratedMatrix();
assert.equal(decoded, url, 'The generated QR matrix must decode to the configured URL');

const pending = new Map();
async function update(path, build) {
  let original = pending.get(path)?.original;
  if (original === undefined) {
    try { original = await readFile(fromRoot(path), 'utf8'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  pending.set(path, { original, next: build(pending.get(path)?.next ?? original) });
}

function replaceBlock(document, key, lines) {
  const first = `<!-- site-address:${key}:start -->`;
  const last = `<!-- site-address:${key}:end -->`;
  const start = document.indexOf(first);
  const end = document.indexOf(last);
  assert.ok(start >= 0 && end > start && start === document.lastIndexOf(first) && end === document.lastIndexOf(last),
    `Expected one site-address block for ${key}`);
  const nl = document.includes('\r\n') ? '\r\n' : '\n';
  const indent = document.slice(document.lastIndexOf('\n', end - 1) + 1, end);
  return document.slice(0, start + first.length) + nl +
    lines.map(line => indent + line).join(nl) + nl + indent + document.slice(end);
}

await update(qrPath, svg => sourceQr + (svg?.includes('\r\n') ? '\r\n' : '\n'));
await update('index.html', html => replaceBlock(html, 'meta', [
  `<link rel="canonical" href="${escaped(url)}">`,
  `<meta property="og:url" content="${escaped(url)}">`,
]));
await update('index.html', html => replaceBlock(html, 'qr-image', [
  `<img src="${qrPath}" alt="Scan to visit the KneeUp showcase" width="280" height="280" data-site-qr>`,
]));
await update('index.html', html => replaceBlock(html, 'visit-link', [
  `<a class="url-line" data-site-address href="${escaped(url)}">${escaped(url)}</a>`,
]));
await update('demo.html', html => replaceBlock(html, 'meta', [`<meta property="og:url" content="${escaped(url)}">`]));
await update('README.md', markdown => replaceBlock(markdown, 'launch', [`## [**🚀 Launch KneeUp Interactive Website**](${url})`]));

// The SVG slides retain their original artwork as an embedded image. Only the
// website links and QR are drawn over the cleared areas. Outlines keep the URL
// lettering consistent when the SVG is used as an image in the lightbox.
const woff = await readFile(require.resolve('@fontsource/poppins/files/poppins-latin-400-normal.woff'));
const font = opentype.parse(new Uint8Array(woff).buffer);
const coordinatesByCommand = { M: ['x', 'y'], L: ['x', 'y'], Q: ['x1', 'y1', 'x', 'y'],
  C: ['x1', 'y1', 'x2', 'y2', 'x', 'y'], Z: [] };

function linkLine(text, { x, baseline, size, color, underline }) {
  const scale = size / font.unitsPerEm;
  let left = x;
  let outline = '';
  let previous;
  for (const character of text) {
    const glyph = font.charToGlyph(character);
    if (previous) left += font.getKerningValue(previous, glyph) * scale;
    for (const command of glyph.getPath(left, baseline, size).commands) {
      const coordinates = coordinatesByCommand[command.type]?.map(key => command[key]);
      assert.ok(coordinates?.every(Number.isFinite), `Invalid presentation URL outline for ${character}`);
      outline += command.type + coordinates.map(value => value.toFixed(3)).join(' ');
    }
    left += glyph.advanceWidth * scale;
    previous = glyph;
  }
  assert.ok(left < 1870, 'The site address exceeds the space on a presentation slide');
  if (underline) outline += `M${x} ${baseline + 2}H${left.toFixed(3)}v1.35H${x}z`;
  return `<path fill="${color}" d="${outline}"/>`;
}

const slides = [
  { id: 19, path: '', x: 107, baseline: 1004, size: 24, color: '#6CB9EA', underline: true, qr: true },
  { id: 20, path: '3d.html', x: 107, baseline: 983, size: 26.9, color: '#6CB9EA' },
  { id: 21, path: 'meniscus/index.html', x: 107, baseline: 949, size: 24.8, color: '#235D89', twoLines: true },
  { id: 23, path: '#design', x: 942, baseline: 1009, size: 28, color: '#FFFFFF', underline: true },
];
const cards = new Map();
for (const slide of slides) {
  const file = `assets/deck/canva-page-${slide.id}.svg`;
  const href = new URL(slide.path, canonical).href;
  const lines = [`<a href="${escaped(href)}" aria-label="${escaped(href)}"><title>${escaped(href)}</title>`];
  if (slide.twoLines) {
    const hostLine = `${canonical.origin}/`;
    lines.push(linkLine(hostLine, slide), linkLine(href.slice(hostLine.length), { ...slide, baseline: slide.baseline + 34 }));
  } else {
    lines.push(linkLine(href, slide));
  }
  lines.push('</a>');
  if (slide.qr) lines.push(sourceQr.replace('<svg ', '<svg x="1512" y="125" width="229" height="229" '));
  await update(file, svg => replaceBlock(svg, 'slide', lines));
  const src = `${file}?v=${version(pending.get(file).next.replaceAll('\r\n', '\n'))}`;
  cards.set(slide.id, `<figure class="slide-card" data-cap="${slide.id} · KneeUp project presentation"><span class="no">${slide.id}</span><img src="${src}" alt="Presentation slide ${slide.id}" loading="lazy"></figure>`);
}
await update('index.html', html => replaceBlock(html, 'slides-19-21', [19, 20, 21].map(id => cards.get(id))));
await update('index.html', html => replaceBlock(html, 'slide-23', [cards.get(23)]));

const staleFiles = (await readdir(fromRoot('assets/qr/'))).map(file => `assets/qr/${file}`)
  .filter(file => /^assets\/qr\/site-access-[0-9a-f]{12}\.svg$/.test(file) && file !== qrPath);
if (check) {
  const stale = [...pending].filter(([, { original, next }]) => original !== next).map(([path]) => path).concat(staleFiles);
  assert.deepEqual(stale, [], 'Site address outputs are stale. Run npm run build and commit the generated files.');
} else {
  for (const [path, { original, next }] of pending) if (original !== next) await writeFile(fromRoot(path), next);
  for (const path of staleFiles) await unlink(fromRoot(path));
}
console.log(`Site address ${check ? 'checked' : 'generated'}. QR decoded to ${decoded}`);
