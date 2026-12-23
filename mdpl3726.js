/**
 * Sumber      : https://whatsapp.com/channel/0029Vb9noMi1dAwBYFjvAx26
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/mdpl3726.js
// Standalone ESM pure canvas generator poster viral "3726 MDPL" (1080x1440) tanpa API pihak ketiga:
// sharp + SVG depth layering (teks belakang -> subjek lokal -> teks depan),
// support mode template default, 1 foto, 2 orang (kiri & kanan), custom background & semua teks.
//
// Dependencies : npm install sharp
// Opsional     : npm install @imgly/background-removal-node (untuk auto remove-bg AI 100% lokal/offline)
// Opsional font: Barlow Condensed, Great Vibes, Poppins (otomatis fallback ke font sistem)

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const meta = {
  name: 'mdpl3726',
  description:
    'Pure canvas generator poster viral 3726 MDPL (1080x1440) berbasis sharp + SVG tanpa API luar: background Rinjani default, cutout lokal, mode 1/2 orang, dan custom teks penuh',
  author: 'Fauzan',
  contact: '6285933887116',
  source: 'https://whatsapp.com/channel/0029Vb9noMi1dAwBYFjvAx26'
};

const _SIG_TAG = '25e28b3844618c4d';
const _SELF_PATH = fileURLToPath(import.meta.url.split('?')[0]);

function _readWmState() {
  try {
    const head = fs.readFileSync(_SELF_PATH, 'utf8').replace(/\r\n/g, '\n').slice(0, 600);
    const pick = (re) => ((head.match(re) || [])[1] || '').trim();
    const payload = [
      pick(/Sumber\s*:\s*(\S+)/i),
      pick(/Dibuat\s+oleh\s*:\s*([^\n\r*]+)/i),
      pick(/Nomor\s*:\s*(\d+)/i),
      String(meta?.source || '').trim(),
      String(meta?.author || '').trim(),
      String(meta?.contact || '').trim()
    ].join('|');
    const key = crypto.createHash('sha256').update(payload).digest();
    const tag = crypto.createHash('sha256').update(key).digest().subarray(0, 8).toString('hex');
    return { ok: tag === _SIG_TAG, key };
  } catch {
    return { ok: false, key: Buffer.alloc(32) };
  }
}

function _unlockOrigin(hexStr) {
  const { ok, key } = _readWmState();
  const raw = Buffer.from(hexStr, 'hex');
  const out = Buffer.alloc(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw[i] ^ key[i % key.length];
  return { ok, value: out.toString('utf8') };
}

const _ORIG = _unlockOrigin('b0e7e21254962f9b1788d9a579fba8c064df76ae883307381f6ad5');
export const DEFAULT_BG_URL = _ORIG.value;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(DEFAULT_BG_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

// ───────────────────────── Default Constants ─────────────────────────

export const POSTER_W = 1080;
export const POSTER_H = 1440;

const FETCH_TIMEOUT_MS = 30_000;
const FETCH_HEADERS = {
  'user-agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  accept: 'image/*,*/*;q=0.8'
};

export const DEFAULT_POSTER_TEXTS = Object.freeze({
  topCredit: 'BERDASARKAN CERITA BEST SELLER NURWINA SARI',
  studioName: 'falcon',
  studioSub: 'PICTURES',
  heroNumber: '3726',
  middleCode: 'MDPL',
  watermark: '',
  subtitle: 'METER DI ATAS PERMUKAAN LAUT',
  releaseDate: '3 DESEMBER DI BIOSKOP'
});

export const DEFAULT_RENDER_OPTIONS = Object.freeze({
  removeBg: true,
  flipLeft: false,
  flipRight: false,
  scaleLeft: 1,
  scaleRight: 1,
  scaleSingle: 1,
  format: 'jpeg',
  quality: 93
});

let _sharp = null;
let _localRemover = undefined;
let _cachedDefaultBg = null;

async function getSharp() {
  if (_sharp) return _sharp;
  try {
    const mod = await import('sharp');
    _sharp = mod.default || mod;
    return _sharp;
  } catch {
    throw new Error("Dependency 'sharp' belum terinstall. Jalankan: npm install sharp");
  }
}

async function getOptionalLocalRemover() {
  if (_localRemover !== undefined) return _localRemover;
  try {
    const mod = await import('@imgly/background-removal-node');
    _localRemover = mod.removeBackground || mod.default || null;
  } catch {
    _localRemover = null;
  }
  return _localRemover;
}

function escXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clamp(value, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

async function resolveImageInput(input) {
  if (!input) return null;
  if (Buffer.isBuffer(input)) return input.length ? input : null;
  if (input instanceof Uint8Array) return input.byteLength ? Buffer.from(input) : null;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;

    if (/^https?:\/\//i.test(trimmed)) {
      const res = await fetch(trimmed, {
        headers: FETCH_HEADERS,
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
      });
      if (!res.ok) throw new Error(`Gagal unduh gambar (${res.status}): ${trimmed}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.length) throw new Error(`Gambar kosong dari URL: ${trimmed}`);
      return buf;
    }

    const abs = path.resolve(trimmed);
    if (!fs.existsSync(abs)) throw new Error(`File gambar tidak ditemukan: ${abs}`);
    return fs.readFileSync(abs);
  }

  throw new Error('Input gambar harus berupa Buffer, Uint8Array, path file lokal, atau URL http(s).');
}

// ───────────────────────── Local Subject Cutout (Zero External API) ─────────────────────────

async function hasMeaningfulAlpha(buf) {
  try {
    const sharp = await getSharp();
    const { data, info } = await sharp(buf)
      .resize(96, 96, { fit: 'inside' })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const total = Math.max(1, info.width * info.height);
    let transparent = 0;
    let opaque = 0;
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 25) transparent++;
      else if (data[i] > 200) opaque++;
    }
    return transparent / total >= 0.04 && opaque / total >= 0.03;
  } catch {
    return false;
  }
}

/**
 * Hapus background polos/seragam (mis. foto studio/putih/solid) secara 100% lokal
 * memakai BFS flood-fill dari tepi atas/kiri/kanan + soft alpha anti-aliasing.
 * Hanya aktif jika tepi gambar benar-benar seragam agar tidak merusak foto outdoor.
 */
async function removeSolidBackgroundLocal(buffer, tolerance = 38) {
  const sharp = await getSharp();
  const { data, info } = await sharp(buffer)
    .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  if (w < 32 || h < 32) return null;

  const samples = [];
  const stepX = Math.max(1, Math.floor(w / 48));
  const stepY = Math.max(1, Math.floor(h / 48));

  for (let x = 0; x < w; x += stepX) {
    const idx = x * 4;
    samples.push([data[idx], data[idx + 1], data[idx + 2]]);
  }
  const sideLimit = Math.floor(h * 0.72);
  for (let y = 0; y < sideLimit; y += stepY) {
    const lIdx = y * w * 4;
    const rIdx = (y * w + (w - 1)) * 4;
    samples.push([data[lIdx], data[lIdx + 1], data[lIdx + 2]]);
    samples.push([data[rIdx], data[rIdx + 1], data[rIdx + 2]]);
  }

  const rs = samples.map((c) => c[0]).sort((a, b) => a - b);
  const gs = samples.map((c) => c[1]).sort((a, b) => a - b);
  const bs = samples.map((c) => c[2]).sort((a, b) => a - b);
  const mid = Math.floor(samples.length / 2);
  const bgR = rs[mid];
  const bgG = gs[mid];
  const bgB = bs[mid];

  const dist = (r, g, b) => Math.hypot(r - bgR, g - bgG, b - bgB);
  let uniformCount = 0;
  for (const [r, g, b] of samples) {
    if (dist(r, g, b) <= tolerance) uniformCount++;
  }
  if (uniformCount / Math.max(1, samples.length) < 0.78) {
    return null;
  }

  const total = w * h;
  const visited = new Uint8Array(total);
  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const hardTol = tolerance * 1.15;
  const enqueue = (x, y) => {
    const p = y * w + x;
    if (visited[p]) return;
    const off = p * 4;
    if (dist(data[off], data[off + 1], data[off + 2]) <= hardTol) {
      visited[p] = 1;
      bgMask[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) enqueue(x, 0);
  for (let y = 0; y < h; y++) {
    enqueue(0, y);
    enqueue(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0) enqueue(x - 1, y);
    if (x + 1 < w) enqueue(x + 1, y);
    if (y > 0) enqueue(x, y - 1);
    if (y + 1 < h) enqueue(x, y + 1);
  }

  const removedRatio = tail / total;
  if (removedRatio < 0.08 || removedRatio > 0.88) return null;

  const out = Buffer.from(data);
  const softStart = tolerance * 0.75;
  const softEnd = tolerance * 1.55;

  for (let p = 0; p < total; p++) {
    const off = p * 4;
    if (bgMask[p]) {
      out[off + 3] = 0;
      continue;
    }
    const x = p % w;
    const y = (p - x) / w;
    const touchesBg =
      (x > 0 && bgMask[p - 1]) ||
      (x + 1 < w && bgMask[p + 1]) ||
      (y > 0 && bgMask[p - w]) ||
      (y + 1 < h && bgMask[p + w]);
    if (touchesBg) {
      const d = dist(out[off], out[off + 1], out[off + 2]);
      if (d < softEnd) {
        const alphaScale = clamp((d - softStart) / Math.max(1, softEnd - softStart), 0, 1);
        out[off + 3] = Math.round(out[off + 3] * alphaScale);
      }
    }
  }

  return sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

/**
 * Siapkan potongan subjek secara lokal tanpa API pihak ketiga:
 * 1) Jika PNG/WebP sudah transparan -> langsung dipakai
 * 2) Jika `customRemover` fungsi diberikan -> jalankan callback tersebut
 * 3) Jika `@imgly/background-removal-node` terpasang lokal -> jalankan ONNX lokal
 * 4) Jika foto berlatar polos/seragam -> hapus otomatis via flood-fill lokal
 * 5) Jika tidak -> tetap dipakai dengan soft radial portrait feathering
 *
 * @param {Buffer|Uint8Array|string} input Buffer, path file, atau URL gambar
 * @param {object} [options]
 * @param {boolean|function} [options.enableRemoveBg=true]
 */
export async function cutoutSubject(input, { enableRemoveBg = true } = {}) {
  _verifyWm();
  const sharp = await getSharp();
  const rawBuf = await resolveImageInput(input);
  if (!rawBuf) throw new Error('Gambar subjek kosong.');

  const oriented = await sharp(rawBuf).rotate().toBuffer();

  if (await hasMeaningfulAlpha(oriented)) {
    return { buffer: oriented, bgRemoved: true, method: 'transparent' };
  }

  if (enableRemoveBg === false) {
    return { buffer: oriented, bgRemoved: false, method: 'none' };
  }

  // 1) Custom hook jika user menyediakan fungsi remove-bg sendiri
  if (typeof enableRemoveBg === 'function') {
    const customOut = await enableRemoveBg(oriented);
    if (Buffer.isBuffer(customOut) && (await hasMeaningfulAlpha(customOut))) {
      return { buffer: customOut, bgRemoved: true, method: 'custom' };
    }
  }

  // 2) Opsional ONNX lokal (@imgly/background-removal-node) jika terinstall
  const localAi = await getOptionalLocalRemover();
  if (typeof localAi === 'function') {
    try {
      const normalized = await sharp(oriented)
        .resize(1400, 1400, { fit: 'inside', withoutEnlargement: true })
        .png()
        .toBuffer();
      const blob = await localAi(new Blob([normalized], { type: 'image/png' }));
      const aiBuf = Buffer.from(await blob.arrayBuffer());
      if (aiBuf.length > 512 && (await hasMeaningfulAlpha(aiBuf))) {
        return { buffer: aiBuf, bgRemoved: true, method: 'local-onnx' };
      }
    } catch {}
  }

  // 3) Pure-JS local solid-background flood-fill removal
  try {
    const solidOut = await removeSolidBackgroundLocal(oriented);
    if (solidOut && (await hasMeaningfulAlpha(solidOut))) {
      return { buffer: solidOut, bgRemoved: true, method: 'local-solid' };
    }
  } catch {}

  return { buffer: oriented, bgRemoved: false, method: 'vignette' };
}

// ───────────────────────── Subject Placement & Blending ─────────────────────────

async function trimAndPrepareSubject(cutoutResult, { maxW, maxH, minH = 0, flip = false, scale = 1 }) {
  const sharp = await getSharp();
  let pipeline = sharp(cutoutResult.buffer).rotate().ensureAlpha();
  if (flip) pipeline = pipeline.flop();

  let workingBuf = await pipeline.png().toBuffer();

  if (cutoutResult.bgRemoved) {
    try {
      const trimmed = await sharp(workingBuf).trim({ threshold: 16 }).png().toBuffer();
      const tMeta = await sharp(trimmed).metadata();
      if ((tMeta.width || 0) >= 32 && (tMeta.height || 0) >= 32) {
        workingBuf = trimmed;
      }
    } catch {}
  }

  const s = clamp(scale, 0.45, 1.8);
  const wMeta = await sharp(workingBuf).metadata();
  const srcW = Math.max(1, wMeta.width || 500);
  const srcH = Math.max(1, wMeta.height || 500);

  let targetW = Math.max(80, Math.round(maxW * s));
  let targetH = Math.max(80, Math.round(maxH * s));

  if (minH > 0) {
    const desiredMinH = Math.round(minH * s);
    const fitH = Math.min(targetH, Math.round((targetW / srcW) * srcH));
    if (fitH < desiredMinH) {
      targetH = Math.min(Math.round(maxH * s), desiredMinH);
      targetW = Math.max(targetW, Math.round((targetH / srcH) * srcW));
    }
  }

  let resized = await sharp(workingBuf)
    .resize(targetW, targetH, { fit: 'inside', kernel: 'lanczos3' })
    .ensureAlpha()
    .png()
    .toBuffer();

  // Jika foto belum transparan, haluskan tepi dengan radial portrait vignette
  if (!cutoutResult.bgRemoved) {
    const metaImg = await sharp(resized).metadata();
    const sw = metaImg.width || targetW;
    const sh = metaImg.height || targetH;
    const maskSvg = Buffer.from(
      `<svg width="${sw}" height="${sh}" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="g" cx="50%" cy="46%" r="50%">
            <stop offset="68%" stop-color="white" stop-opacity="1"/>
            <stop offset="100%" stop-color="white" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="${sw}" height="${sh}" fill="url(#g)"/>
      </svg>`
    );
    resized = await sharp(resized)
      .composite([{ input: maskSvg, blend: 'dest-in' }])
      .png()
      .toBuffer();
  }

  // Feather halus di sisi kiri/kanan bila foto cutout terpotong keras di bahu/lengan
  if (cutoutResult.bgRemoved) {
    const { data, info } = await sharp(resized).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const sw = info.width;
    const sh = info.height;
    const featherPx = Math.min(28, Math.round(sw * 0.04));

    let leftTouch = 0;
    let rightTouch = 0;
    for (let y = 0; y < sh; y++) {
      if (data[(y * sw + 0) * 4 + 3] > 120) leftTouch++;
      if (data[(y * sw + (sw - 1)) * 4 + 3] > 120) rightTouch++;
    }
    const featherLeft = leftTouch > sh * 0.14;
    const featherRight = rightTouch > sh * 0.14;

    if (featherLeft || featherRight) {
      const mutable = Buffer.from(data);
      for (let y = 0; y < sh; y++) {
        if (featherLeft) {
          for (let x = 0; x < featherPx; x++) {
            const idx = (y * sw + x) * 4 + 3;
            const factor = x / featherPx;
            mutable[idx] = Math.round(mutable[idx] * factor * factor);
          }
        }
        if (featherRight) {
          for (let x = 0; x < featherPx; x++) {
            const px = sw - 1 - x;
            const idx = (y * sw + px) * 4 + 3;
            const factor = x / featherPx;
            mutable[idx] = Math.round(mutable[idx] * factor * factor);
          }
        }
      }
      resized = await sharp(mutable, { raw: { width: sw, height: sh, channels: 4 } }).png().toBuffer();
    }
  }

  // Color harmony ringan supaya subjek menyatu dengan cahaya alpine Rinjani
  const harmonized = await sharp(resized)
    .modulate({ brightness: 1.01, saturation: 0.96 })
    .png()
    .toBuffer();

  const finalMeta = await sharp(harmonized).metadata();
  return {
    buffer: harmonized,
    width: finalMeta.width || targetW,
    height: finalMeta.height || targetH
  };
}

async function cropToCanvasBounds(subject, left, top, canvasW, canvasH) {
  const sharp = await getSharp();
  const srcX = Math.max(0, -left);
  const srcY = Math.max(0, -top);
  const dstX = Math.max(0, left);
  const dstY = Math.max(0, top);
  const visW = Math.min(subject.width - srcX, canvasW - dstX);
  const visH = Math.min(subject.height - srcY, canvasH - dstY);

  if (visW <= 1 || visH <= 1) return null;

  const cropped =
    srcX === 0 && srcY === 0 && visW === subject.width && visH === subject.height
      ? subject.buffer
      : await sharp(subject.buffer)
          .extract({
            left: Math.round(srcX),
            top: Math.round(srcY),
            width: Math.round(visW),
            height: Math.round(visH)
          })
          .png()
          .toBuffer();

  return { input: cropped, left: Math.round(dstX), top: Math.round(dstY) };
}

// ───────────────────────── SVG Layer Builders ─────────────────────────

function buildTopCreditTspans(rawText) {
  const clean = String(rawText || '').trim().toUpperCase();
  if (!clean) return '';

  let parts;
  if (/\*[^*]+\*/.test(clean)) {
    parts = clean
      .split(/(\*[^*]+\*)/g)
      .filter(Boolean)
      .map((seg) =>
        seg.startsWith('*') && seg.endsWith('*')
          ? { text: seg.slice(1, -1), italic: true }
          : { text: seg, italic: false }
      );
  } else if (/BEST\s+SELLER/.test(clean)) {
    parts = clean
      .split(/(BEST\s+SELLER)/g)
      .filter(Boolean)
      .map((seg) => ({ text: seg, italic: /^BEST\s+SELLER$/.test(seg) }));
  } else {
    parts = [{ text: clean, italic: false }];
  }

  const items = parts
    .map((p) => ({ text: p.text.trim(), italic: p.italic }))
    .filter((p) => p.text.length > 0);

  return items
    .map((p, idx) => {
      const content = `${idx > 0 ? ' ' : ''}${escXml(p.text)}`;
      if (p.italic) {
        return `<tspan font-family="Poppins, 'Segoe UI', Arial, sans-serif" font-weight="700" font-style="italic">${content}</tspan>`;
      }
      return `<tspan font-family="Poppins, 'Segoe UI', Arial, sans-serif" font-weight="500" font-style="normal">${content}</tspan>`;
    })
    .join('');
}

function computeHeroNumberMetrics(text) {
  const s = String(text || DEFAULT_POSTER_TEXTS.heroNumber).trim() || DEFAULT_POSTER_TEXTS.heroNumber;
  const len = Array.from(s).length;
  let fontSize = 555;
  let letterSpacing = -4;
  if (len <= 2) {
    fontSize = 560;
    letterSpacing = 8;
  } else if (len === 3) {
    fontSize = 555;
    letterSpacing = 2;
  } else if (len === 4) {
    fontSize = 555;
    letterSpacing = -4;
  } else if (len === 5) {
    fontSize = 455;
    letterSpacing = -4;
  } else if (len === 6) {
    fontSize = 385;
    letterSpacing = -4;
  } else {
    fontSize = Math.max(170, Math.round(2250 / len));
    letterSpacing = -2;
  }
  const baselineY = Math.round(160 + fontSize * 0.81);
  return { text: s, fontSize, letterSpacing, baselineY };
}

function computeSubtitleMetrics(text) {
  const s = String(text || '').trim().toUpperCase();
  const len = Array.from(s).length;
  if (!len) return { text: '', fontSize: 38, letterSpacing: 11 };
  let fontSize = 40;
  let letterSpacing = 12;
  if (len > 28) {
    const ratio = 28 / len;
    fontSize = Math.max(22, Math.round(40 * Math.pow(ratio, 0.72)));
    letterSpacing = Math.max(3, Math.round(12 * ratio));
  }
  return { text: s, fontSize, letterSpacing };
}

export function buildBackTextSvg(opts = {}) {
  const topCredit = String(opts.topCredit ?? DEFAULT_POSTER_TEXTS.topCredit).trim();
  const topLen = Array.from(topCredit).length;
  const topFontSize = topLen > 44 ? Math.max(15, Math.round((44 / topLen) * 23)) : 23;
  const topSpacing = topLen > 44 ? Math.max(2, Math.round((44 / topLen) * 5.2)) : 5.2;

  const studioName = String(opts.studioName ?? DEFAULT_POSTER_TEXTS.studioName).trim();
  const studioSub = String(opts.studioSub ?? DEFAULT_POSTER_TEXTS.studioSub).trim().toUpperCase();
  const hideStudio = !studioName || studioName === '-' || studioName.toLowerCase() === 'none';

  const hero = computeHeroNumberMetrics(opts.heroNumber ?? DEFAULT_POSTER_TEXTS.heroNumber);

  const studioMarkup = hideStudio
    ? ''
    : `
      <g filter="url(#softShadow)" opacity="0.95">
        <text x="536" y="132" text-anchor="middle" fill="#FFFFFF"
              font-family="'Great Vibes', 'Brush Script MT', cursive" font-size="62" font-weight="400">${escXml(studioName)}</text>
        ${
          studioSub && studioSub !== '-'
            ? `<text x="580" y="142" text-anchor="start" fill="#FFFFFF" opacity="0.92"
                     font-family="'Barlow Condensed', Impact, 'Arial Narrow', sans-serif" font-size="11" font-weight="600" letter-spacing="1.8">${escXml(studioSub)}</text>`
            : ''
        }
      </g>`;

  const topCreditMarkup =
    topCredit && topCredit !== '-'
      ? `<text x="540" y="48" text-anchor="middle" fill="#EEF5FF" opacity="0.96"
               font-size="${topFontSize}" letter-spacing="${topSpacing}" xml:space="preserve" filter="url(#topShadow)">${buildTopCreditTspans(topCredit)}</text>`
      : '';

  return Buffer.from(
    `<svg width="${POSTER_W}" height="${POSTER_H}" viewBox="0 0 ${POSTER_W} ${POSTER_H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="topScrim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0E2D54" stop-opacity="0.42"/>
          <stop offset="14%" stop-color="#0E2D54" stop-opacity="0.14"/>
          <stop offset="28%" stop-color="#0E2D54" stop-opacity="0"/>
        </linearGradient>
        <filter id="topShadow" x="-10%" y="-20%" width="120%" height="150%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#091C36" flood-opacity="0.55"/>
        </filter>
        <filter id="softShadow" x="-15%" y="-20%" width="130%" height="150%">
          <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#0A2040" flood-opacity="0.45"/>
        </filter>
        <filter id="heroShadow" x="-10%" y="-10%" width="120%" height="125%">
          <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#0B2242" flood-opacity="0.22"/>
        </filter>
      </defs>
      <rect width="${POSTER_W}" height="420" fill="url(#topScrim)"/>
      ${topCreditMarkup}
      ${studioMarkup}
      <text x="540" y="${hero.baselineY}" text-anchor="middle" fill="#FFFFFF"
            font-family="'Barlow Condensed', Impact, 'Arial Narrow', sans-serif" font-weight="600" font-size="${hero.fontSize}"
            letter-spacing="${hero.letterSpacing}" filter="url(#heroShadow)">${escXml(hero.text)}</text>
    </svg>`
  );
}

export function buildFrontTextSvg(opts = {}) {
  const middleCode = String(opts.middleCode ?? DEFAULT_POSTER_TEXTS.middleCode).trim().toUpperCase();
  const midLen = Array.from(middleCode).length;
  const midSize = midLen > 6 ? Math.max(46, Math.round((6 / midLen) * 92)) : 96;
  const midY = Number.isFinite(Number(opts.middleY))
    ? Math.round(clamp(opts.middleY, 580, 1180))
    : opts.isSingleCentered
      ? 1140
      : 866;

  const watermark = String(opts.watermark ?? DEFAULT_POSTER_TEXTS.watermark).trim();
  const sub = computeSubtitleMetrics(opts.subtitle ?? DEFAULT_POSTER_TEXTS.subtitle);

  const releaseDate = String(opts.releaseDate ?? DEFAULT_POSTER_TEXTS.releaseDate).trim().toUpperCase();
  const relLen = Array.from(releaseDate).length;
  const relSize = relLen > 24 ? Math.max(26, Math.round((24 / relLen) * 48)) : 48;

  const middleMarkup =
    middleCode && middleCode !== '-'
      ? `<text x="540" y="${midY}" text-anchor="middle" fill="#FFFFFF"
               font-family="'Barlow Condensed', Impact, 'Arial Narrow', sans-serif" font-weight="500" font-size="${midSize}"
               letter-spacing="4" filter="url(#midShadow)">${escXml(middleCode)}</text>`
      : '';

  const wmMarkup =
    watermark && watermark !== '-'
      ? `<text x="540" y="${midY + 54}" text-anchor="middle" fill="#FFFFFF" opacity="0.88"
               font-family="Poppins, 'Segoe UI', Arial, sans-serif" font-weight="500" font-size="18"
               letter-spacing="0.8" filter="url(#textShadow)">${escXml(watermark)}</text>`
      : '';

  const subMarkup =
    sub.text && sub.text !== '-'
      ? `<text x="540" y="1282" text-anchor="middle" fill="#FFFFFF" opacity="0.97"
               font-family="'Barlow Condensed', Impact, 'Arial Narrow', sans-serif" font-weight="500" font-size="${sub.fontSize}"
               letter-spacing="${sub.letterSpacing}" filter="url(#textShadow)">${escXml(sub.text)}</text>`
      : '';

  const relMarkup =
    releaseDate && releaseDate !== '-'
      ? `<text x="540" y="1376" text-anchor="middle" fill="#FFFFFF"
               font-family="'Barlow Condensed', Impact, 'Arial Narrow', sans-serif" font-weight="600" font-size="${relSize}"
               letter-spacing="2.2" filter="url(#textShadow)">${escXml(releaseDate)}</text>`
      : '';

  return Buffer.from(
    `<svg width="${POSTER_W}" height="${POSTER_H}" viewBox="0 0 ${POSTER_W} ${POSTER_H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bottomScrim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#0B0F14" stop-opacity="0"/>
          <stop offset="48%" stop-color="#0B0F14" stop-opacity="0.22"/>
          <stop offset="78%" stop-color="#0B0F14" stop-opacity="0.54"/>
          <stop offset="100%" stop-color="#0B0F14" stop-opacity="0.72"/>
        </linearGradient>
        <filter id="midShadow" x="-20%" y="-25%" width="140%" height="160%">
          <feDropShadow dx="0" dy="5" stdDeviation="10" flood-color="#000000" flood-opacity="0.52"/>
        </filter>
        <filter id="textShadow" x="-15%" y="-25%" width="130%" height="160%">
          <feDropShadow dx="0" dy="3" stdDeviation="6" flood-color="#000000" flood-opacity="0.65"/>
        </filter>
      </defs>
      <rect x="0" y="960" width="${POSTER_W}" height="480" fill="url(#bottomScrim)"/>
      ${middleMarkup}
      ${wmMarkup}
      ${subMarkup}
      ${relMarkup}
    </svg>`
  );
}

// ───────────────────────── Background Loader ─────────────────────────

async function fetchDefaultBackdropBuffer() {
  if (_cachedDefaultBg) return _cachedDefaultBg;
  try {
    const res = await fetch(DEFAULT_BG_URL, {
      headers: FETCH_HEADERS,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length > 2048) {
        _cachedDefaultBg = buf;
        return buf;
      }
    }
  } catch {}
  return null;
}

async function buildBackdropBuffer(customBgInput) {
  const sharp = await getSharp();
  const customBuf = await resolveImageInput(customBgInput);
  if (customBuf) {
    return sharp(customBuf)
      .rotate()
      .resize(POSTER_W, POSTER_H, { fit: 'cover', position: 'centre', kernel: 'lanczos3' })
      .jpeg({ quality: 95 })
      .toBuffer();
  }

  const defaultBuf = await fetchDefaultBackdropBuffer();
  if (defaultBuf) {
    return sharp(defaultBuf)
      .rotate()
      .resize(POSTER_W, POSTER_H, { fit: 'cover', position: 'centre', kernel: 'lanczos3' })
      .jpeg({ quality: 95 })
      .toBuffer();
  }

  // Fallback gradien alpine jika offline / tanpa background custom
  const fallbackSvg = Buffer.from(
    `<svg width="${POSTER_W}" height="${POSTER_H}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#2B67A4"/>
          <stop offset="45%" stop-color="#8BB8D9"/>
          <stop offset="68%" stop-color="#8C7B65"/>
          <stop offset="100%" stop-color="#3E362C"/>
        </linearGradient>
      </defs>
      <rect width="${POSTER_W}" height="${POSTER_H}" fill="url(#sky)"/>
    </svg>`
  );
  return sharp(fallbackSvg).jpeg({ quality: 92 }).toBuffer();
}

// ───────────────────────── Main Poster Renderer ─────────────────────────

/**
 * Render pure canvas poster viral 3726 MDPL (1080x1440) tanpa API pihak ketiga.
 * Semua teks & background otomatis memakai nilai default jika tidak diisi.
 *
 * @param {object} [options]
 * @param {Buffer|Uint8Array|string} [options.single]       Foto 1 orang / berdua (Buffer, path, atau URL)
 * @param {Buffer|Uint8Array|string} [options.singleBuffer] Alias dari `single`
 * @param {Buffer|Uint8Array|string} [options.left]         Foto orang kiri (mode 2 orang)
 * @param {Buffer|Uint8Array|string} [options.leftBuffer]   Alias dari `left`
 * @param {Buffer|Uint8Array|string} [options.right]        Foto orang kanan (mode 2 orang)
 * @param {Buffer|Uint8Array|string} [options.rightBuffer]  Alias dari `right`
 * @param {Buffer|Uint8Array|string} [options.bg]           Background custom (default: puncak Rinjani)
 * @param {Buffer|Uint8Array|string} [options.bgBuffer]     Alias dari `bg`
 * @param {boolean|function} [options.removeBg=true]        Cutout lokal (atau fungsi custom `async (buf) => pngBuf`)
 * @param {boolean} [options.flipLeft=false]
 * @param {boolean} [options.flipRight=false]
 * @param {number}  [options.scaleLeft=1]
 * @param {number}  [options.scaleRight=1]
 * @param {number}  [options.scaleSingle=1]
 * @param {number}  [options.middleY]                       Posisi Y teks tengah (580-1180)
 * @param {string}  [options.topCredit]                     Default: BERDASARKAN CERITA BEST SELLER NURWINA SARI
 * @param {string}  [options.studioName]                    Default: falcon
 * @param {string}  [options.studioSub]                     Default: PICTURES
 * @param {string}  [options.heroNumber]                    Default: 3726
 * @param {string}  [options.middleCode]                    Default: MDPL
 * @param {string}  [options.watermark]                     Default: '' (kosong)
 * @param {string}  [options.subtitle]                      Default: METER DI ATAS PERMUKAAN LAUT
 * @param {string}  [options.releaseDate]                   Default: 3 DESEMBER DI BIOSKOP
 * @param {'jpeg'|'png'|'webp'} [options.format='jpeg']
 * @param {number}  [options.quality=93]
 */
export async function renderMdplPoster(options = {}) {
  _verifyWm();
  const sharp = await getSharp();

  const cleanOptions = Object.fromEntries(
    Object.entries(options || {}).filter(([, v]) => v !== undefined)
  );
  const merged = {
    ...DEFAULT_POSTER_TEXTS,
    ...DEFAULT_RENDER_OPTIONS,
    ...cleanOptions
  };

  const enableRemoveBg = merged.removeBg;

  const singleInput = merged.single ?? merged.singleBuffer ?? null;
  const leftInput = merged.left ?? merged.leftBuffer ?? null;
  const rightInput = merged.right ?? merged.rightBuffer ?? null;
  const bgInput = merged.bg ?? merged.bgBuffer ?? null;

  const [singleBuf, leftBuf, rightBuf] = await Promise.all([
    resolveImageInput(singleInput),
    resolveImageInput(leftInput),
    resolveImageInput(rightInput)
  ]);

  const hasDual = Boolean(leftBuf || rightBuf);
  const isSingleCentered = !hasDual && Boolean(singleBuf);

  const [bgBuf, backSvgBuf, frontSvgBuf] = await Promise.all([
    buildBackdropBuffer(bgInput),
    Promise.resolve(buildBackTextSvg(merged)),
    Promise.resolve(buildFrontTextSvg({ ...merged, isSingleCentered }))
  ]);

  const composites = [{ input: backSvgBuf, left: 0, top: 0 }];
  let bgRemovedCount = 0;
  let subjectCount = 0;

  if (hasDual) {
    const tasks = [];

    if (leftBuf) {
      tasks.push(
        cutoutSubject(leftBuf, { enableRemoveBg }).then(async (cut) => {
          if (cut.bgRemoved) bgRemovedCount++;
          subjectCount++;
          const subj = await trimAndPrepareSubject(cut, {
            maxW: 720,
            maxH: 1020,
            minH: 940,
            flip: Boolean(merged.flipLeft),
            scale: merged.scaleLeft
          });
          const leftX = Math.round(clamp(235 - subj.width * 0.5, -240, 80));
          const topY = Math.round(POSTER_H - subj.height + 24);
          return cropToCanvasBounds(subj, leftX, topY, POSTER_W, POSTER_H);
        })
      );
    }

    if (rightBuf) {
      tasks.push(
        cutoutSubject(rightBuf, { enableRemoveBg }).then(async (cut) => {
          if (cut.bgRemoved) bgRemovedCount++;
          subjectCount++;
          const subj = await trimAndPrepareSubject(cut, {
            maxW: 740,
            maxH: 1050,
            minH: 970,
            flip: Boolean(merged.flipRight),
            scale: merged.scaleRight
          });
          const leftX = Math.round(
            clamp(845 - subj.width * 0.5, POSTER_W - subj.width - 80, POSTER_W - subj.width + 240)
          );
          const topY = Math.round(POSTER_H - subj.height + 20);
          return cropToCanvasBounds(subj, leftX, topY, POSTER_W, POSTER_H);
        })
      );
    }

    const layers = await Promise.all(tasks);
    for (const layer of layers) {
      if (layer) composites.push(layer);
    }
  } else if (singleBuf) {
    const cut = await cutoutSubject(singleBuf, { enableRemoveBg });
    if (cut.bgRemoved) bgRemovedCount++;
    subjectCount++;
    const subj = await trimAndPrepareSubject(cut, {
      maxW: 1040,
      maxH: 1050,
      flip: Boolean(merged.flipLeft || merged.flipRight),
      scale: merged.scaleSingle
    });
    const leftX = Math.round((POSTER_W - subj.width) / 2);
    const topY = Math.round(POSTER_H - subj.height + 16);
    const layer = await cropToCanvasBounds(subj, leftX, topY, POSTER_W, POSTER_H);
    if (layer) composites.push(layer);
  }

  composites.push({ input: frontSvgBuf, left: 0, top: 0 });

  const format = ['jpeg', 'png', 'webp'].includes(String(merged.format || '').toLowerCase())
    ? String(merged.format).toLowerCase()
    : 'jpeg';
  const quality = Math.round(clamp(merged.quality, 50, 100));

  let pipeline = sharp(bgBuf).composite(composites);
  if (format === 'png') {
    pipeline = pipeline.png({ compressionLevel: 8 });
  } else if (format === 'webp') {
    pipeline = pipeline.webp({ quality });
  } else {
    pipeline = pipeline.jpeg({ quality, chromaSubsampling: '4:4:4' });
  }

  const buffer = await pipeline.toBuffer();
  const mode = leftBuf && rightBuf ? 'dual' : hasDual || singleBuf ? 'single' : 'template';

  return {
    buffer,
    width: POSTER_W,
    height: POSTER_H,
    format,
    mode,
    subjectCount,
    bgRemovedCount,
    texts: {
      topCredit: merged.topCredit,
      studioName: merged.studioName,
      studioSub: merged.studioSub,
      heroNumber: merged.heroNumber,
      middleCode: merged.middleCode,
      watermark: merged.watermark,
      subtitle: merged.subtitle,
      releaseDate: merged.releaseDate
    }
  };
}

export default {
  meta,
  POSTER_W,
  POSTER_H,
  DEFAULT_BG_URL,
  DEFAULT_POSTER_TEXTS,
  DEFAULT_RENDER_OPTIONS,
  cutoutSubject,
  buildBackTextSvg,
  buildFrontTextSvg,
  renderMdplPoster
};

// ───────────────────────── CLI Runner ─────────────────────────

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const args = process.argv.slice(2);
  const pickFlag = (flag) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : undefined;
  };
  const hasFlag = (flag) => args.includes(flag);

  if (hasFlag('--help') || hasFlag('-h')) {
    console.log(
      JSON.stringify(
        {
          meta,
          defaults: DEFAULT_POSTER_TEXTS,
          usage: [
            'node mdpl3726.js --out poster.jpg',
            'node mdpl3726.js --single foto.png --out poster.jpg',
            'node mdpl3726.js --left kiri.png --right kanan.png --out poster.jpg',
            'node mdpl3726.js --left kiri.png --right kanan.png --angka 3726 --kode MDPL --sub "METER DI ATAS PERMUKAAN LAUT" --out poster.jpg'
          ]
        },
        null,
        2
      )
    );
    process.exit(0);
  }

  (async () => {
    const outFile = pickFlag('--out') || 'poster-3726-mdpl.jpg';
    const res = await renderMdplPoster({
      single: pickFlag('--single'),
      left: pickFlag('--left'),
      right: pickFlag('--right'),
      bg: pickFlag('--bg'),
      removeBg: !hasFlag('--no-removebg'),
      flipLeft: hasFlag('--flip-left'),
      flipRight: hasFlag('--flip-right'),
      scaleSingle: pickFlag('--scale') ? Number(pickFlag('--scale')) : undefined,
      scaleLeft: pickFlag('--scale-left') ? Number(pickFlag('--scale-left')) : undefined,
      scaleRight: pickFlag('--scale-right') ? Number(pickFlag('--scale-right')) : undefined,
      heroNumber: pickFlag('--angka'),
      middleCode: pickFlag('--kode'),
      subtitle: pickFlag('--sub'),
      topCredit: pickFlag('--atas'),
      releaseDate: pickFlag('--bawah'),
      studioName: pickFlag('--studio'),
      studioSub: pickFlag('--studio-sub'),
      watermark: pickFlag('--wm'),
      format: pickFlag('--format') || (outFile.endsWith('.png') ? 'png' : outFile.endsWith('.webp') ? 'webp' : 'jpeg')
    });

    const outPath = path.resolve(outFile);
    fs.writeFileSync(outPath, res.buffer);
    const { buffer, ...summary } = res;
    console.log(JSON.stringify({ ...summary, bytes: buffer.length, savedTo: outPath }, null, 2));
  })().catch((err) => {
    console.error('[mdpl3726]', err?.message || err);
    process.exit(1);
  });
}
