/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/njav.js
// Standalone scraper njav.com: latest, kategori, search, detail (info + stream embed + preview), random

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'njav',
  description: 'Scraper video terbaru, kategori, pencarian, detail (stream & preview), dan random dari njav.com',
  author: 'Fauzan',
  contact: '6285933887116',
  source: 'https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m'
};

const _SIG_TAG = '76c0fa028ed4f646';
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

const _ORIGIN = _unlockOrigin('50984eb91baad2d5c38d968171b4bcd6eec5df3a');
const BASE_ORIGIN = _ORIGIN.value;
const BASE_EN = `${BASE_ORIGIN}/en`;
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIGIN.ok || !st.ok || !/^https:\/\//.test(BASE_ORIGIN)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

export const CATEGORY_MAP = {
  latest: { path: 'recent-update', label: 'TERBARU' },
  recent: { path: 'recent-update', label: 'TERBARU' },
  'recent-update': { path: 'recent-update', label: 'TERBARU' },
  terbaru: { path: 'recent-update', label: 'TERBARU' },
  home: { path: 'recent-update', label: 'TERBARU' },
  new: { path: 'new-release', label: 'RILIS BARU' },
  'new-release': { path: 'new-release', label: 'RILIS BARU' },
  censored: { path: 'censored', label: 'CENSORED' },
  uncensored: { path: 'uncensored', label: 'UNCENSORED' },
  uncen: { path: 'uncensored', label: 'UNCENSORED' },
  leaked: { path: 'uncensored-leaked', label: 'UNCENSORED LEAKED' },
  leak: { path: 'uncensored-leaked', label: 'UNCENSORED LEAKED' },
  'uncensored-leaked': { path: 'uncensored-leaked', label: 'UNCENSORED LEAKED' },
  engsub: { path: 'english-subtitle', label: 'ENGLISH SUBTITLE' },
  sub: { path: 'english-subtitle', label: 'ENGLISH SUBTITLE' },
  'english-subtitle': { path: 'english-subtitle', label: 'ENGLISH SUBTITLE' },
  amateur: { path: 'amateur', label: 'AMATEUR' },
  chinese: { path: 'chinese-av', label: 'CHINESE AV' },
  'chinese-av': { path: 'chinese-av', label: 'CHINESE AV' }
};

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
    'Referer': `${BASE_EN}/`
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

// ============ HTML & URL HELPERS ============

function decodeHtml(str = '') {
  return String(str)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch { return ''; }
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '...');
}

function stripTags(html = '') {
  return decodeHtml(
    String(html)
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|h[1-6])>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
}

function cleanInline(html = '') {
  return stripTags(html).replace(/\s+/g, ' ').trim();
}

function resolveNjavUrl(rawHref = '', base = `${BASE_EN}/`) {
  const href = decodeHtml(rawHref).trim();
  if (!href) return '';
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
}

export function isNjavUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    return (u.protocol === 'https:' || u.protocol === 'http:') && /(^|\.)njav\.com$/i.test(u.hostname);
  } catch {
    return false;
  }
}

function extractSlugFromUrl(url = '') {
  const m = String(url).match(/\/xvideos\/([^/?#]+)/i);
  return m ? decodeURIComponent(m[1]).trim() : '';
}

export function looksLikeJavCode(text = '') {
  const t = String(text || '').trim();
  if (!t || /\s/.test(t)) return false;
  return /^[a-z0-9]{2,12}-[a-z0-9-]{2,40}$/i.test(t) && /\d/.test(t);
}

// ============ PARSERS ============

function parseBoxItems(html = '', base = `${BASE_EN}/`) {
  const src = String(html || '');
  const parts = src.split('<div class="box-item">');
  const results = [];
  const seen = new Set();

  for (let i = 1; i < parts.length; i++) {
    const chunk = parts[i].slice(0, 2200);
    const detailLink = chunk.match(/<div[^>]*class=["'][^"']*detail[^"']*["'][^>]*>[\s\S]*?<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!detailLink) continue;

    const itemUrl = resolveNjavUrl(detailLink[1], base);
    if (!itemUrl || seen.has(itemUrl)) continue;
    seen.add(itemUrl);

    const title = cleanInline(detailLink[2]);
    const slug = extractSlugFromUrl(itemUrl);
    const thumbMatch =
      chunk.match(/data-src=["']([^"']+)["']/i) ||
      chunk.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
    const thumbnail = thumbMatch ? decodeHtml(thumbMatch[1]).trim() : null;

    const altMatch = chunk.match(/<img[^>]+alt=["']([^"']*)["']/i);
    const code = altMatch && altMatch[1].trim()
      ? cleanInline(altMatch[1])
      : slug.toUpperCase();

    const durationMatch = chunk.match(/<div[^>]*class=["'][^"']*duration[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    const duration = durationMatch ? cleanInline(durationMatch[1]) : '';

    const previewMatch = chunk.match(/Preview\(\s*['"]([^'"]+)['"]\s*\)/i);
    const preview = previewMatch ? decodeHtml(previewMatch[1]).trim() : null;

    const favMatch = chunk.match(/Favourite\(\s*['"]movie['"]\s*,\s*(\d+)/i);
    const id = favMatch ? favMatch[1] : '';

    if (title && itemUrl) {
      results.push({ id, slug, code, title, url: itemUrl, duration, thumbnail, preview });
    }
  }

  return results;
}

function parseTotalPages(html = '') {
  const matches = [...String(html || '').matchAll(/[?&]page=(\d+)/gi)];
  let maxPage = 1;
  for (const m of matches) {
    const n = parseInt(m[1], 10);
    if (n > maxPage) maxPage = n;
  }
  return maxPage;
}

function stripSlugSuffixes(raw = '') {
  let s = String(raw || '').trim().toLowerCase();
  let prev = '';
  while (s && s !== prev) {
    prev = s;
    s = s.replace(/-(?:uncensored-leaked|uncensored-leak|uncensored|english-subtitle|chinese-subtitle|indonesian-subtitle|leaked|leak|engsub|sub|hd|4k|vr)$/i, '');
  }
  return s;
}

function buildPreviewCandidates(slug = '', code = '', streams = []) {
  const keys = [];
  const addKey = (k) => {
    const clean = String(k || '').trim().toLowerCase();
    if (!clean) return;
    if (!keys.includes(clean)) keys.push(clean);
    const stripped = stripSlugSuffixes(clean);
    if (stripped && !keys.includes(stripped)) keys.push(stripped);
  };

  addKey(slug);
  for (const st of streams || []) {
    const m = String(st?.embedUrl || '').match(/\/play\/index\/([^/?#]+)/i);
    if (m && m[1]) addKey(decodeURIComponent(m[1]));
  }
  if (code) addKey(code);

  return keys.map(k => `https://static.javcdn.vip/preview/${encodeURIComponent(k)}/preview.mp4`);
}

async function resolvePreviewUrl(slug = '', code = '', streams = []) {
  const candidates = buildPreviewCandidates(slug, code, streams);
  if (!candidates.length) return null;

  const checks = await Promise.all(
    candidates.map(async (url) => {
      try {
        const res = await http.head(url, {
          timeout: 5000,
          validateStatus: () => true
        });
        return res.status >= 200 && res.status < 300 ? url : null;
      } catch {
        return null;
      }
    })
  );

  return checks.find(Boolean) || null;
}

async function resolvePlayerStreams(slug, videoId, refererUrl) {
  const streams = [];
  const candidateUrls = [];

  if (slug) {
    candidateUrls.push({ name: 'Server 1', path: `/vv/${encodeURIComponent(slug)}` });
  }

  if (!candidateUrls.length && videoId) {
    try {
      const apiRes = await http.get(`${BASE_ORIGIN}/api/v/${encodeURIComponent(videoId)}/videos`, {
        params: { r: Math.random() },
        headers: { Referer: refererUrl || `${BASE_EN}/` },
        timeout: 10000
      });
      const list = Array.isArray(apiRes.data?.data) ? apiRes.data.data : [];
      list.forEach((item, idx) => {
        if (item?.url) {
          candidateUrls.push({
            name: `Server ${item.name || idx + 1}`,
            path: item.url
          });
        }
      });
    } catch {
      // abaikan jika API tidak tersedia
    }
  }

  for (const cand of candidateUrls) {
    const playerUrl = resolveNjavUrl(cand.path, `${BASE_ORIGIN}/`);
    let embedUrl = null;

    try {
      const vvRes = await http.get(playerUrl, {
        headers: { Referer: refererUrl || `${BASE_EN}/` },
        timeout: 10000
      });
      const jmMatch = String(vvRes.data || '').match(/videoFrame\.src\s*=\s*["']([^"']+)["']/i);
      if (jmMatch && jmMatch[1]) {
        const jmUrl = resolveNjavUrl(jmMatch[1], `${BASE_ORIGIN}/`);
        const redirRes = await http.get(jmUrl, {
          headers: { Referer: playerUrl },
          maxRedirects: 0,
          validateStatus: () => true,
          timeout: 10000
        });
        if (redirRes.status >= 300 && redirRes.status < 400 && redirRes.headers?.location) {
          embedUrl = resolveNjavUrl(redirRes.headers.location, `${BASE_ORIGIN}/`);
        }
      }
    } catch {
      // tetap kembalikan playerUrl kalau resolve embed gagal
    }

    streams.push({
      name: cand.name,
      playerUrl,
      embedUrl
    });
  }

  return streams;
}

// ============ SCRAPER FUNCTIONS ============

export async function getList(category = 'recent-update', page = 1) {
  _verifyWm();
  const key = String(category || 'recent-update').toLowerCase().trim();
  const cat = CATEGORY_MAP[key] || CATEGORY_MAP['recent-update'];
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const url = pageNum === 1
    ? `${BASE_EN}/${cat.path}/`
    : `${BASE_EN}/${cat.path}/?page=${pageNum}`;

  const { data: html } = await http.get(url);
  const results = parseBoxItems(html, `${BASE_EN}/`);
  const totalPages = parseTotalPages(html);

  return {
    category: cat.path,
    label: cat.label,
    page: pageNum,
    totalPages,
    url,
    results
  };
}

export async function getLatest(page = 1) {
  return getList('recent-update', page);
}

export async function searchNjav(query, page = 1) {
  _verifyWm();
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian tidak boleh kosong');

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const url = pageNum === 1
    ? `${BASE_EN}/search?q=${encodeURIComponent(q)}`
    : `${BASE_EN}/search?q=${encodeURIComponent(q)}&page=${pageNum}`;

  const { data: html } = await http.get(url);
  const results = parseBoxItems(html, `${BASE_EN}/`);
  const totalPages = parseTotalPages(html);

  return {
    query: q,
    page: pageNum,
    totalPages,
    url,
    results
  };
}

export async function getRandomList() {
  _verifyWm();
  const rand = Math.floor(Math.random() * 100) + 1;
  const url = `${BASE_EN}/section/random?rand=${rand}`;
  const { data: html } = await http.get(url);
  const results = parseBoxItems(html, `${BASE_EN}/`);
  return { rand, url, results };
}

export async function parseDetailHtml(html, finalUrl = '', { resolveStreams = true } = {}) {
  _verifyWm();
  const src = String(html || '');

  const idMatch =
    src.match(/Video\(\{\s*id\s*:\s*['"](\d+)['"]\s*\}\)/i) ||
    src.match(/let\s+id\s*=\s*["'](\d+)["']/i);
  const id = idMatch ? idMatch[1] : '';

  const vodMatch = src.match(/let\s+vod_url\s*=\s*["']([^"']+)["']/i);
  const slug = (vodMatch ? vodMatch[1].trim() : '') || extractSlugFromUrl(finalUrl);

  const titleMatch =
    src.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
    src.match(/let\s+title\s*=\s*["']([^"']+)["']/i) ||
    src.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch
    ? cleanInline(titleMatch[1]).replace(/\s*[-|:]\s*nJAV\.com.*$/i, '')
    : 'Tanpa Judul';

  const posterMatch =
    src.match(/id=["']player["'][^>]*data-poster=["']([^"']+)["']/i) ||
    src.match(/let\s+image\s*=\s*["']([^"']+)["']/i) ||
    src.match(/property=["']og:image["'][^>]*content=["']([^"']+)["']/i);
  const thumbnail = posterMatch ? decodeHtml(posterMatch[1]).trim() : null;
  const hdThumbnail = thumbnail ? thumbnail.replace('/resize/', '/images/') : null;

  const infoMeta = {};
  const detailIdx = src.indexOf('<div class="detail-item">');
  if (detailIdx !== -1) {
    const sectionEnd = src.indexOf('<section', detailIdx);
    let detailBlock = src.slice(detailIdx, sectionEnd !== -1 ? sectionEnd : detailIdx + 6000);
    detailBlock = detailBlock.replace(/<div[^>]*class=["'][^"']*splide__toggle__pause[^"']*["'][^>]*>[\s\S]*?<\/div>/gi, '');

    const rowRegex = /<div>\s*<span>([^<]+)<\/span>\s*<span[^>]*>([\s\S]*?)<\/span>\s*<\/div>/gi;
    let rm;
    while ((rm = rowRegex.exec(detailBlock)) !== null) {
      const key = cleanInline(rm[1]).replace(/:$/, '');
      const valHtml = rm[2];
      const links = [...valHtml.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/gi)]
        .map(a => cleanInline(a[1]))
        .filter(Boolean);
      const val = links.length ? links.join(', ') : cleanInline(valHtml);
      if (key && val && !infoMeta[key]) {
        infoMeta[key] = val;
      }
    }
  }

  const lenMatch = src.match(/let\s+length\s*=\s*["']([^"']+)["']/i);
  if (!infoMeta.Runtime && lenMatch && lenMatch[1].trim()) {
    infoMeta.Runtime = lenMatch[1].trim();
  }

  const streams = resolveStreams
    ? await resolvePlayerStreams(slug, id, finalUrl)
    : [];

  const code = infoMeta.Code || slug.toUpperCase();
  const preview = resolveStreams
    ? await resolvePreviewUrl(slug, code, streams)
    : (slug ? `https://static.javcdn.vip/preview/${encodeURIComponent(slug)}/preview.mp4` : null);

  let related = [];
  const relatedIdx = src.indexOf('You may like');
  if (relatedIdx !== -1) {
    related = parseBoxItems(src.slice(relatedIdx), `${BASE_EN}/`).slice(0, 5);
  }

  return {
    id,
    slug,
    code,
    url: finalUrl,
    title,
    thumbnail,
    hdThumbnail,
    preview,
    meta: infoMeta,
    streams,
    related
  };
}

export async function getDetail(urlOrSlug) {
  _verifyWm();
  let target = String(urlOrSlug || '').trim();
  if (!target) throw new Error('Link atau kode video tidak boleh kosong');

  if (!isNjavUrl(target)) {
    if (looksLikeJavCode(target)) {
      target = `${BASE_EN}/xvideos/${encodeURIComponent(target.toLowerCase())}`;
    } else {
      throw new Error('Link harus dari domain njav.com atau berupa kode video (misal: hnd-971)');
    }
  }

  const res = await http.get(target);
  const finalUrl = res.request?.res?.responseUrl || target;
  if (!String(res.data || '').includes('page-video')) {
    throw new Error('Halaman video tidak ditemukan di njav.com');
  }
  return parseDetailHtml(res.data, finalUrl, { resolveStreams: true });
}

export async function getRandom() {
  _verifyWm();
  const { results } = await getRandomList();
  if (!results.length) throw new Error('Gagal mengambil daftar video random');
  const picked = results[Math.floor(Math.random() * results.length)];
  return getDetail(picked.url);
}

export async function downloadPreview(urlOrSlug, { outputPath = '' } = {}) {
  _verifyWm();
  const detail = await getDetail(urlOrSlug);
  if (!detail.preview) {
    throw new Error('Preview MP4 tidak tersedia untuk video ini');
  }
  const safeName = String(detail.code || detail.slug || 'njav').replace(/[^a-z0-9_-]+/gi, '_');
  const dest = path.resolve(outputPath || `${safeName}_preview.mp4`);

  const res = await http.get(detail.preview, {
    responseType: 'stream',
    timeout: 60000,
    headers: { Referer: detail.url || `${BASE_EN}/` }
  });

  try {
    await new Promise((resolve, reject) => {
      const writer = fs.createWriteStream(dest);
      res.data.pipe(writer);
      writer.on('finish', resolve);
      writer.on('error', reject);
      res.data.on('error', reject);
    });
  } catch (err) {
    try { fs.unlinkSync(dest); } catch {}
    throw err;
  }

  const stat = fs.statSync(dest);
  return {
    filePath: dest,
    sizeBytes: stat.size,
    sizeMb: Number((stat.size / 1048576).toFixed(2)),
    videoUrl: detail.preview,
    detail
  };
}

export default {
  meta,
  CATEGORY_MAP,
  isNjavUrl,
  looksLikeJavCode,
  getList,
  getLatest,
  search: searchNjav,
  searchNjav,
  getRandomList,
  parseDetailHtml,
  getDetail,
  getRandom,
  download: downloadPreview,
  downloadPreview
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node njav.js latest 1
//   node njav.js uncensored 1
//   node njav.js search yua
//   node njav.js detail hnd-971
//   node njav.js download hnd-971 [outputPath]
//   node njav.js random
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'latest', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'search') data = await searchNjav(input);
    else if (cmd === 'detail') data = await getDetail(input);
    else if (cmd === 'download' || cmd === 'dl') data = await downloadPreview(args[0], { outputPath: args[1] || '' });
    else if (cmd === 'random') data = await getRandom();
    else data = await getList(cmd, input || 1);
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[njav]', err?.message || err);
    process.exit(1);
  });
}
