/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/sfile.js
// Standalone scraper Sfile (sfile.co / sfile.mobi): search, latest, trending, detail metadata (JSON-LD + SHA-256), dan direct download resolver

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'sfile',
  description: 'Scraper Sfile (sfile.co / sfile.mobi): pencarian file, rilisan terbaru, trending, detail metadata + SHA-256, dan resolver link download langsung',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c79c88c37af0becf');
const BASE_URL = _ORIG.value;
const HTTP_TIMEOUT = 25000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': UA,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function decodeHtml(str = '') {
  return String(str)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch { return ''; }
    })
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function mergeCookies(prev = '', setCookies = []) {
  const jar = new Map();
  for (const part of String(prev || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) jar.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
  }
  for (const sc of setCookies || []) {
    const kv = String(sc).split(';')[0];
    const idx = kv.indexOf('=');
    if (idx > 0) jar.set(kv.slice(0, idx).trim(), kv.slice(idx + 1).trim());
  }
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

export function normalizeSfileUrl(urlOrId = '') {
  _verifyWm();
  const raw = String(urlOrId || '').trim();
  if (!raw) throw new Error('URL atau ID file Sfile wajib diisi.');
  if (/^https?:\/\//i.test(raw)) {
    const m = raw.match(/sfile\.(?:mobi|co)\/(?:download\/)?([A-Za-z0-9_-]{5,24})/i);
    if (!m) throw new Error('URL Sfile tidak valid.');
    return { id: m[1], url: `${BASE_URL}/${m[1]}` };
  }
  if (/^[A-Za-z0-9_-]{5,24}$/.test(raw)) {
    return { id: raw, url: `${BASE_URL}/${raw}` };
  }
  throw new Error('Format URL atau ID Sfile tidak valid.');
}

function parseListCards(html = '', limit = 25) {
  const items = [];
  const seen = new Set();
  const re = /<!--\s*File Info\s*-->\s*<div[^>]*>\s*<a[^>]+href="(https:\/\/sfile\.(?:co|mobi)\/([A-Za-z0-9_-]{5,24}))"[^>]*>([\s\S]*?)<\/a>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const url = m[1];
    const id = m[2];
    if (seen.has(id)) continue;
    seen.add(id);

    const title = decodeHtml(m[3].replace(/<[^>]+>/g, ' '));
    const metaLine = decodeHtml(m[4].replace(/<[^>]+>/g, ' '));
    const parts = metaLine.split(/[•|·]/).map((s) => s.trim()).filter(Boolean);

    let size = null;
    let uploadDate = null;
    let downloads = null;

    for (const p of parts) {
      if (/\b(?:B|KB|MB|GB|TB)\b/i.test(p) && !size) size = p;
      else if (/download\s*:/i.test(p)) {
        const n = Number(p.replace(/[^\d]/g, ''));
        if (Number.isFinite(n)) downloads = n;
      } else if (!uploadDate) {
        uploadDate = p;
      }
    }

    items.push({ id, title, size, uploadDate, downloads, url });
    if (items.length >= limit) break;
  }
  return items;
}

export async function searchSfile(query, page = 1, limit = 25) {
  _verifyWm();
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian wajib diisi.');
  const pg = Math.max(1, Number(page) || 1);

  const res = await http.get(`${BASE_URL}/search`, {
    params: { q, page: pg }
  });

  const items = parseListCards(String(res.data || ''), limit);
  return {
    query: q,
    page: pg,
    count: items.length,
    results: items
  };
}

export async function getLatest(page = 1, limit = 25) {
  _verifyWm();
  const pg = Math.max(1, Number(page) || 1);
  const res = await http.get(`${BASE_URL}/latest`, {
    params: pg > 1 ? { page: pg } : undefined
  });
  const items = parseListCards(String(res.data || ''), limit);
  return {
    page: pg,
    count: items.length,
    results: items
  };
}

export async function getTrending(limit = 25) {
  _verifyWm();
  const res = await http.get(`${BASE_URL}/trends`);
  const items = parseListCards(String(res.data || ''), limit);
  return {
    count: items.length,
    results: items
  };
}

function parseJsonLd(html = '') {
  const blocks = [...String(html).matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of blocks) {
    try {
      const parsed = JSON.parse(b[1].trim());
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      const media = arr.find((o) => o && o['@type'] === 'MediaObject');
      const bread = arr.find((o) => o && o['@type'] === 'BreadcrumbList');
      if (media) {
        const category = bread?.itemListElement?.[1]?.name || null;
        return { media, category };
      }
    } catch {
      // ignore invalid JSON-LD
    }
  }
  return { media: null, category: null };
}

export async function getDetail(urlOrId, { resolveDirect = true } = {}) {
  _verifyWm();
  const { id, url } = normalizeSfileUrl(urlOrId);

  const res1 = await http.get(url);
  const html1 = String(res1.data || '');
  let cookies = mergeCookies('', res1.headers['set-cookie']);

  const { media, category: ldCategory } = parseJsonLd(html1);
  const titleFallback = decodeHtml((html1.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '').replace(/<[^>]+>/g, ' '));
  const dwPageRaw = html1.match(/data-dw-url="([^"]+)"/i)?.[1];
  const downloadPageUrl = dwPageRaw ? decodeHtml(dwPageRaw) : null;
  const waitSeconds = Number(html1.match(/data-wait-seconds="(\d+)"/i)?.[1] || 0);

  const categoryHref = html1.match(/href="https:\/\/sfile\.(?:co|mobi)\/category\/([^"]+)"[^>]*>([^<]+)</i);
  const category = ldCategory || (categoryHref ? decodeHtml(categoryHref[2]) : null);

  const dlCountMatch = html1.match(/<!--\s*Downloads\s*-->[\s\S]{0,250}?(\d[\d,.]*)\s*(?:Downloads|Unduhan)?/i);
  const downloads = dlCountMatch ? Number(dlCountMatch[1].replace(/[^\d]/g, '')) : null;

  let directDownloadUrl = null;
  let referer = url;

  if (resolveDirect && downloadPageUrl) {
    const res2 = await http.get(downloadPageUrl, {
      headers: { Referer: url, Cookie: cookies }
    });
    cookies = mergeCookies(cookies, res2.headers['set-cookie']);
    const html2 = String(res2.data || '');
    const directRaw = html2.match(/data-direct-download="([^"]+)"/i)?.[1];
    if (directRaw) {
      directDownloadUrl = decodeHtml(directRaw);
      referer = downloadPageUrl;
    }
  }

  return {
    id,
    url,
    name: media?.name || titleFallback || id,
    size: media?.contentSize || null,
    mimeType: media?.encodingFormat || 'application/octet-stream',
    sha256: media?.sha256 || null,
    uploadDate: media?.uploadDate || null,
    author: media?.author?.name || null,
    category,
    downloads,
    waitSeconds,
    downloadPageUrl,
    directDownloadUrl,
    session: {
      referer,
      cookie: cookies,
      userAgent: UA
    }
  };
}

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n;
  let i = -1;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(2)} ${units[i]}`;
}

export async function downloadFile(urlOrId, { maxBytes = 100 * 1024 * 1024, saveTo = null, cookie = '' } = {}) {
  _verifyWm();
  const info = await getDetail(urlOrId, { resolveDirect: true });
  if (!info.directDownloadUrl) {
    throw new Error('Link download Sfile tidak ditemukan di halaman file.');
  }

  const finalCookie = mergeCookies(info.session?.cookie || '', cookie ? [cookie] : []);
  const res = await http.get(info.directDownloadUrl, {
    responseType: 'arraybuffer',
    maxRedirects: 0,
    maxContentLength: maxBytes || Infinity,
    validateStatus: () => true,
    headers: {
      Referer: info.session?.referer || info.downloadPageUrl || info.url,
      Cookie: finalCookie
    }
  });

  const contentType = String(res.headers['content-type'] || info.mimeType || 'application/octet-stream');
  const buffer = Buffer.from(res.data || []);

  if (res.status >= 300 || contentType.includes('text/html') || !buffer.length) {
    throw new Error(
      `Sfile mengarahkan ulang download (HTTP ${res.status}, butuh sesi browser/safelink). Buka manual: ${info.downloadPageUrl || info.url}`
    );
  }

  const filename = info.name || `${info.id}.bin`;
  let savedTo = null;
  if (saveTo) {
    const outPath = fs.existsSync(saveTo) && fs.statSync(saveTo).isDirectory()
      ? path.join(saveTo, filename)
      : path.resolve(saveTo);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, buffer);
    savedTo = outPath;
  }

  return {
    info,
    filename,
    contentType,
    size: buffer.length,
    sizeFormatted: formatBytes(buffer.length),
    buffer,
    savedTo
  };
}

export default {
  meta,
  normalizeSfileUrl,
  searchSfile,
  getLatest,
  getTrending,
  getDetail,
  downloadFile
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(_SELF_PATH);

if (isDirectRun) {
  const [cmd = 'latest', ...rest] = process.argv.slice(2);
  const arg = rest.join(' ').trim();

  (async () => {
    if (cmd === 'dl' || cmd === 'download') {
      const r = await downloadFile(rest[0] || '', { saveTo: rest[1] || '.' });
      console.log(JSON.stringify({ filename: r.filename, size: r.sizeFormatted, contentType: r.contentType, savedTo: r.savedTo }, null, 2));
      return;
    }
    let result;
    if (cmd === 'search') result = await searchSfile(arg || 'config');
    else if (cmd === 'trending' || cmd === 'trends') result = await getTrending();
    else if (cmd === 'detail' || /^https?:\/\//i.test(cmd)) {
      result = await getDetail(cmd === 'detail' ? arg : cmd);
    } else {
      result = await getLatest(Number(arg) || 1);
    }
    console.log(JSON.stringify(result, null, 2));
  })().catch((err) => {
    console.error('[sfile]', err?.message || err);
    process.exit(1);
  });
}
