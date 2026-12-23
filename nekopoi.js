/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/nekopoi.js
// Standalone scraper nekopoi.care: latest, search, detail (episode & series), random

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'nekopoi',
  description: 'Scraper nekopoi.care (latest, search, detail, random) + resolver host download (Mirrored.to, VOE, GoFile, Mp4Upload)',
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

const _ORIGIN = _unlockOrigin('50984eb91baad2d5da9f8ac06fb1b48ea3c7c232');
const BASE_URL = _ORIGIN.value;
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIGIN.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    'Referer': `${BASE_URL}/`
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

// ============ HTML HELPERS ============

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

function extractBgUrl(block = '') {
  const m = String(block).match(/background-image:\s*url\(['"]?([^'")]+)['"]?\)/i);
  return m ? decodeHtml(m[1]).trim() : null;
}

export function isNekopoiUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    return (u.protocol === 'https:' || u.protocol === 'http:') && /(^|\.)nekopoi\.care$/i.test(u.hostname);
  } catch {
    return false;
  }
}

// ============ SCRAPER FUNCTIONS ============

export async function getLatest(page = 1) {
  _verifyWm();
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const url = pageNum === 1 ? `${BASE_URL}/` : `${BASE_URL}/page/${pageNum}/`;
  const { data: html } = await http.get(url);

  const results = [];
  const parts = String(html).split('<div class="nk-post-card">');
  for (let i = 1; i < parts.length; i++) {
    const chunk = parts[i].slice(0, 2500);
    const linkMatch = chunk.match(/<h2[^>]*>\s*<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;

    const itemUrl = decodeHtml(linkMatch[1]).trim();
    const title = cleanInline(linkMatch[2]);
    const thumbnail = extractBgUrl(chunk);
    const dateMatch = chunk.match(/dashicons-calendar-alt"><\/span>([^<]+)</i);
    const date = dateMatch ? cleanInline(dateMatch[1]) : '';

    if (title && itemUrl) {
      results.push({ title, url: itemUrl, date, thumbnail });
    }
  }

  return { page: pageNum, url, results };
}

export async function searchNekopoi(query, page = 1) {
  _verifyWm();
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian tidak boleh kosong');

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const url = pageNum === 1
    ? `${BASE_URL}/?s=${encodeURIComponent(q)}`
    : `${BASE_URL}/page/${pageNum}/?s=${encodeURIComponent(q)}`;

  const { data: html } = await http.get(url);
  const results = [];

  const itemRegex = /<a[^>]+href=["']([^"']+)["'][^>]*class=["'][^"']*nk-search-item[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = itemRegex.exec(html)) !== null) {
    const itemUrl = decodeHtml(m[1]).trim();
    const inner = m[2];
    const titleMatch = inner.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
    const descMatch = inner.match(/<p[^>]*class=["'][^"']*nk-search-desc[^"']*["'][^>]*>([\s\S]*?)<\/p>/i);
    const genreMatch = inner.match(/<span[^>]*class=["'][^"']*nk-search-genres[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);

    const title = titleMatch ? cleanInline(titleMatch[1]) : '';
    const description = descMatch ? cleanInline(descMatch[1]) : '';
    const genres = genreMatch ? cleanInline(genreMatch[1]) : '';
    const thumbnail = extractBgUrl(inner);

    if (title && itemUrl) {
      results.push({ title, url: itemUrl, thumbnail, genres, description });
    }
  }

  return { query: q, page: pageNum, url, results };
}

export function parseDetailHtml(html, finalUrl = '') {
  _verifyWm();
  const src = String(html || '');

  // 1. Halaman series (/hentai/...)
  if (src.includes('nk-series-detail') || src.includes('nk-episode-grid')) {
    const titleMatch =
      src.match(/<span[^>]*class=["'][^"']*nk-series-synopsis[^"']*["'][^>]*>\s*<b[^>]*>([\s\S]*?)<\/b>/i) ||
      src.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
      src.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? cleanInline(titleMatch[1]).replace(/\s*[–-]\s*NekoPoi.*$/i, '') : 'Tanpa Judul';

    const detailIdx = src.indexOf('nk-series-detail');
    const detailChunk = detailIdx !== -1 ? src.slice(detailIdx, detailIdx + 4000) : '';
    const thumbnail = extractBgUrl(detailChunk);

    let synopsis = '';
    const synMatch = detailChunk.match(/Sinopsis\s*:?\s*<\/b><\/p>\s*<div[^>]*>([\s\S]*?)<\/div>/i);
    if (synMatch) synopsis = stripTags(synMatch[1]);

    const infoMeta = {};
    const metaBoxMatch = src.match(/<div[^>]*class=["'][^"']*nk-series-meta-list[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    if (metaBoxMatch) {
      const liRegex = /<li[^>]*>\s*<b[^>]*>([\s\S]*?)<\/b>\s*:?\s*([\s\S]*?)<\/li>/gi;
      let lm;
      while ((lm = liRegex.exec(metaBoxMatch[1])) !== null) {
        const key = cleanInline(lm[1]).replace(/:$/, '');
        const val = cleanInline(lm[2]);
        if (key && val) infoMeta[key] = val;
      }
    }

    const episodes = [];
    const epRegex = /<a[^>]+href=["']([^"']+)["'][^>]*class=["'][^"']*nk-episode-card[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
    let em;
    while ((em = epRegex.exec(src)) !== null) {
      const epUrl = decodeHtml(em[1]).trim();
      const inner = em[2];
      const epTitleM = inner.match(/nk-episode-card-title[^>]*>([\s\S]*?)<\/span>/i);
      const epBadgeM = inner.match(/nk-episode-badge[^>]*>([\s\S]*?)<\/span>/i);
      const epDateM = inner.match(/dashicons-calendar-alt"><\/span>([\s\S]*?)<\/span>/i);
      episodes.push({
        title: epTitleM ? cleanInline(epTitleM[1]) : epUrl,
        badge: epBadgeM ? cleanInline(epBadgeM[1]) : '',
        date: epDateM ? cleanInline(epDateM[1]) : '',
        url: epUrl
      });
    }

    return {
      type: 'series',
      url: finalUrl,
      title,
      thumbnail,
      synopsis,
      meta: infoMeta,
      episodes
    };
  }

  // 2. Halaman episode / post reguler
  const headerIdx = src.indexOf('nk-post-header');
  const headerChunk = headerIdx !== -1 ? src.slice(headerIdx, headerIdx + 1500) : src.slice(0, 3000);

  const titleMatch =
    headerChunk.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) ||
    src.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? cleanInline(titleMatch[1]).replace(/\s*[–-]\s*NekoPoi.*$/i, '') : 'Tanpa Judul';

  const viewsMatch = headerChunk.match(/dashicons-visibility"><\/span>([^<]+)</i);
  const dateMatch = headerChunk.match(/dashicons-calendar-alt"><\/span>([^<]+)</i);
  const views = viewsMatch ? cleanInline(viewsMatch[1]) : '';
  const date = dateMatch ? cleanInline(dateMatch[1]) : '';

  const imgMatch = src.match(/nk-featured-img[^>]*>\s*<img[^>]+src=["']([^"']+)["']/i);
  const thumbnail = imgMatch ? decodeHtml(imgMatch[1]).trim() : null;

  let info = '';
  const kontenIdx = src.indexOf('<div class="konten">');
  if (kontenIdx !== -1) {
    const endIdx = src.indexOf('<div class="nk-section-header">', kontenIdx);
    const kontenHtml = src.slice(kontenIdx, endIdx !== -1 ? endIdx : kontenIdx + 4000);
    info = stripTags(
      kontenHtml.replace(/<h3[^>]*>[\s\S]*?Catatan[\s\S]*?<\/h3>/gi, '')
    );
  }

  const streams = [];
  const streamRegex = /<div[^>]+id=["'](nk-stream-\d+)["'][^>]*class=["'][^"']*nk-player-frame[^"']*["'][^>]*>[\s\S]*?<iframe[^>]+src=["']([^"']+)["']/gi;
  let sm;
  while ((sm = streamRegex.exec(src)) !== null) {
    const label = sm[1].replace('nk-stream-', 'Server ');
    const streamUrl = decodeHtml(sm[2]).trim();
    if (streamUrl) streams.push({ name: label, url: streamUrl });
  }

  const downloads = [];
  const dlRowRegex = /<div[^>]*class=["'][^"']*nk-download-name[^"']*["'][^>]*>([\s\S]*?)<\/div>\s*<div[^>]*class=["'][^"']*nk-download-links[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi;
  let dm;
  while ((dm = dlRowRegex.exec(src)) !== null) {
    const label = cleanInline(dm[1]);
    const linksBlock = dm[2];
    const links = [];
    const aRegex = /<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let am;
    while ((am = aRegex.exec(linksBlock)) !== null) {
      const href = decodeHtml(am[1]).trim();
      const host = cleanInline(am[2]);
      if (href && host) links.push({ host, url: href });
    }
    if (label || links.length) {
      downloads.push({ label, links });
    }
  }

  return {
    type: 'post',
    url: finalUrl,
    title,
    views,
    date,
    thumbnail,
    info,
    streams,
    downloads
  };
}

export async function getDetail(url) {
  _verifyWm();
  const cleanUrl = String(url || '').trim();
  if (!isNekopoiUrl(cleanUrl)) {
    throw new Error('Link harus dari domain nekopoi.care');
  }
  const res = await http.get(cleanUrl);
  const finalUrl = res.request?.res?.responseUrl || cleanUrl;
  return parseDetailHtml(res.data, finalUrl);
}

export async function getRandom() {
  _verifyWm();
  const res = await http.get(`${BASE_URL}/random`);
  const finalUrl = res.request?.res?.responseUrl || `${BASE_URL}/random`;
  return parseDetailHtml(res.data, finalUrl);
}

// ============ STANDALONE HOST RESOLVERS (MIRRORED, VOE, GOFILE, MP4UPLOAD) ============

const HOST_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const VOE_HOST_RE = /(^|\.)(voe\.sx|voe\.vx|voe\.la|voe\.bar|voe\.vin|voe-unblock\.|voeunblock\.|voeunbl0ck\.|voeunblck\.|voeunblk\.|voe-network\.|reputationsheriffkennethsand\.|fittingcentermondaysunday\.|housecardsnearest\.|yodelswartlike\.|cigarlessdescend\.|kristiesoundsimply\.|lancewhosedifficult\.|markstyleall\.|jilliandescribecompany\.|mikaylaarealike\.|dianaavoidthey\.|bradleyviewdoctor\.|shannonpersonalcost\.|graceaddressbook\.|robertplacespace\.|maxfinishseveral\.|alejandrocenturyoil\.|nathanfromsubject\.|richardsignfish\.|johnalwayssame\.|lauradaydo\.|jamiesamewalk\.|margaretfindbefore\.|kathleenmemberhistory\.|heatherdiscussionwhen\.|sandratableother\.|donaldlineelse\.|katherinepredict\.|jonathansociallike\.|mariatheserepublican\.)/i;
const MIRRORED_HOST_RE = /(^|\.)(mirrored\.to|mir\.cr|mirrorcreator\.com)$/i;
const GOFILE_HOST_RE = /(^|\.)gofile\.io$/i;
const MP4UPLOAD_HOST_RE = /(^|\.)mp4upload\.com$/i;
const MIRROR_HOST_PRIORITY = ['pixeldrain', 'gofile', 'mediafire', 'krakenfiles', 'mp4upload', 'voe'];

function createHostHttp(extraHeaders = {}) {
  const client = axios.create({
    timeout: HTTP_TIMEOUT,
    maxRedirects: 5,
    validateStatus: () => true,
    headers: {
      'User-Agent': HOST_UA,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9,id;q=0.8',
      ...extraHeaders
    }
  });
  client.interceptors.request.use((req) => {
    _verifyWm();
    return req;
  });
  return client;
}

function detectBotGate(html = '', status = 200) {
  const s = String(html || '');
  if (
    (status === 403 || status === 503) &&
    (/just a moment\.\.\./i.test(s) || /cf-browser-verification/i.test(s) || /challenges\.cloudflare\.com/i.test(s))
  ) {
    return 'Cloudflare challenge';
  }
  if (/challenges\.cloudflare\.com\/turnstile/i.test(s) && !/application\/json/i.test(s)) {
    return 'Cloudflare Turnstile';
  }
  if (/g-recaptcha|h-captcha|recaptcha\/api\.js|hcaptcha\.com\/1\/api\.js/i.test(s) && /captcha/i.test(s)) {
    return 'CAPTCHA verification';
  }
  return null;
}

function mergeCookies(jar, setCookieHeaders = []) {
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : (setCookieHeaders ? [setCookieHeaders] : []);
  for (const raw of list) {
    const firstPart = String(raw || '').split(';')[0].trim();
    const eq = firstPart.indexOf('=');
    if (eq > 0) {
      const k = firstPart.slice(0, eq).trim();
      const v = firstPart.slice(eq + 1).trim();
      if (k) jar.set(k, v);
    }
  }
}

function formatCookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

export function isVoeUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    return /^https?:$/i.test(u.protocol) && VOE_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

export function isMirroredUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    return /^https?:$/i.test(u.protocol) && MIRRORED_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

export function isGoFileUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    return /^https?:$/i.test(u.protocol) && GOFILE_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

export function isMp4UploadUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    return /^https?:$/i.test(u.protocol) && MP4UPLOAD_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

function rot13(str = '') {
  return String(str).replace(/[A-Za-z]/g, (ch) => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + 13) % 26) + base);
  });
}

function shiftChars(str = '', delta = -3) {
  let out = '';
  for (let i = 0; i < str.length; i++) out += String.fromCharCode(str.charCodeAt(i) + delta);
  return out;
}

function reverseStr(str = '') {
  return String(str).split('').reverse().join('');
}

function safeB64Decode(str = '', encoding = 'utf8') {
  const cleaned = String(str).replace(/\s+/g, '');
  if (!cleaned || /[^A-Za-z0-9+/=_-]/.test(cleaned)) return null;
  const normalized = cleaned.replace(/-/g, '+').replace(/_/g, '/');
  try {
    return Buffer.from(normalized, 'base64').toString(encoding);
  } catch {
    return null;
  }
}

export function decodeVoePayload(encoded = '') {
  _verifyWm();
  const raw = String(encoded || '').trim();
  if (!raw) return null;

  const stripDecoys = (s) => s.replace(/@\$|\^\^|~@|%\?|\*~|!!|#&/g, '_').replace(/_/g, '');

  const candidates = [
    () => {
      const step3 = safeB64Decode(stripDecoys(rot13(raw)), 'latin1');
      if (!step3) return null;
      const step6 = safeB64Decode(reverseStr(shiftChars(step3, -3)), 'utf8');
      return step6 ? JSON.parse(step6) : null;
    },
    () => {
      const step3 = safeB64Decode(stripDecoys(rot13(raw)), 'utf8');
      return step3 ? JSON.parse(reverseStr(shiftChars(step3, -3))) : null;
    },
    () => {
      const s = safeB64Decode(reverseStr(raw), 'utf8');
      return s ? JSON.parse(s) : null;
    },
    () => {
      const s = safeB64Decode(raw, 'utf8');
      return s ? JSON.parse(s) : null;
    }
  ];

  for (const fn of candidates) {
    try {
      const parsed = fn();
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {}
  }
  return null;
}

function maybeDecodeUrl(val = '') {
  const s = decodeHtml(String(val || '').trim());
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  const b64 = safeB64Decode(s, 'utf8');
  return b64 && /^https?:\/\//i.test(b64.trim()) ? b64.trim() : '';
}

function extractVoeSourcesFromHtml(html = '') {
  const src = String(html || '');
  let mp4Url = '';
  let hlsUrl = '';
  let quality = '';

  const jsonScriptRe = /<script[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let jm;
  while ((jm = jsonScriptRe.exec(src)) !== null) {
    const body = jm[1].trim();
    if (!body) continue;
    let payloadStr = '';
    try {
      const parsed = JSON.parse(body);
      if (Array.isArray(parsed) && typeof parsed[0] === 'string') payloadStr = parsed[0];
      else if (typeof parsed === 'string') payloadStr = parsed;
      else if (parsed && typeof parsed === 'object') {
        if (!mp4Url && parsed.direct_access_url) mp4Url = maybeDecodeUrl(parsed.direct_access_url);
        if (!hlsUrl && parsed.source) hlsUrl = maybeDecodeUrl(parsed.source);
      }
    } catch {
      payloadStr = body;
    }

    if (payloadStr) {
      const decoded = decodeVoePayload(payloadStr);
      if (decoded) {
        if (!mp4Url) {
          const directCand = decoded.direct_access_url || decoded.mp4 ||
            (Array.isArray(decoded.fallback) ? decoded.fallback.find(x => /\.mp4/i.test(String(x?.file || x))) : null);
          mp4Url = maybeDecodeUrl(typeof directCand === 'object' ? directCand?.file : directCand);
        }
        if (!hlsUrl) {
          const u = maybeDecodeUrl(decoded.source || decoded.hls || decoded.file);
          if (u) {
            if (/\.mp4(?:$|[?#])/i.test(u) && !mp4Url) mp4Url = u;
            else hlsUrl = u;
          }
        }
        if (!quality && decoded.video_height) quality = `${decoded.video_height}p`;
      }
    }
  }

  if (!mp4Url) {
    const mp4M =
      src.match(/['"]mp4['"]\s*:\s*(?:atob\(\s*)?['"]([^'"]+)['"]/i) ||
      src.match(/direct_access_url['"]?\s*[:=]\s*['"]([^'"]+)['"]/i);
    if (mp4M) mp4Url = maybeDecodeUrl(mp4M[1]);
  }
  if (!hlsUrl) {
    const hlsM =
      src.match(/['"]hls['"]\s*:\s*(?:atob\(\s*)?['"]([^'"]+)['"]/i) ||
      src.match(/['"]file['"]\s*:\s*(?:atob\(\s*)?['"]([^'"]+\.m3u8[^'"]*)['"]/i);
    if (hlsM) hlsUrl = maybeDecodeUrl(hlsM[1]);
  }
  if (!mp4Url) {
    const m = src.match(/https?:\/\/[^"'\\\s<>]+\.mp4(?:\?[^"'\\\s<>]*)?/i);
    if (m) mp4Url = decodeHtml(m[0]);
  }
  if (!hlsUrl) {
    const m = src.match(/https?:\/\/[^"'\\\s<>]+(?:master|index|playlist)?[^"'\\\s<>]*\.m3u8(?:\?[^"'\\\s<>]*)?/i);
    if (m) hlsUrl = decodeHtml(m[0]);
  }

  return { mp4Url, hlsUrl, quality };
}

export async function resolveVoe(rawUrl) {
  _verifyWm();
  const inputUrl = String(rawUrl || '').trim();
  if (!inputUrl) throw new Error('URL VOE kosong');

  let parsedUrl;
  try {
    parsedUrl = new URL(inputUrl);
  } catch {
    throw new Error('Format URL VOE tidak valid');
  }

  if (/^voe\.vx$/i.test(parsedUrl.hostname)) parsedUrl.hostname = 'voe.sx';

  const idMatch = parsedUrl.pathname.match(/^\/(?:e\/|d\/)?([A-Za-z0-9]{8,20})\/?$/);
  const startUrl = idMatch ? `${parsedUrl.origin}/e/${idMatch[1]}` : parsedUrl.toString();

  const client = createHostHttp({ Referer: `${parsedUrl.origin}/` });
  let currentUrl = startUrl;
  let html = '';
  let finalUrl = startUrl;

  for (let hop = 0; hop < 4; hop++) {
    const res = await client.get(currentUrl, {
      headers: { Referer: hop === 0 ? `${parsedUrl.origin}/` : currentUrl }
    });
    finalUrl = res.request?.res?.responseUrl || currentUrl;
    html = String(res.data || '');

    const gate = detectBotGate(html, res.status);
    if (gate) throw new Error(`VOE diblokir ${gate}`);
    if (res.status >= 400) throw new Error(`VOE mengembalikan HTTP ${res.status}`);

    const found = extractVoeSourcesFromHtml(html);
    if (found.mp4Url || found.hlsUrl) break;

    const jsRedir =
      html.match(/window\.location\.href\s*=\s*['"](https?:\/\/[^'"]+)['"]/i) ||
      html.match(/window\.location\.replace\(\s*['"](https?:\/\/[^'"]+)['"]\s*\)/i) ||
      html.match(/location\.href\s*=\s*['"](https?:\/\/[^'"]+)['"]/i);
    if (jsRedir && jsRedir[1] && jsRedir[1] !== currentUrl) {
      currentUrl = decodeHtml(jsRedir[1]);
      continue;
    }
    break;
  }

  const { mp4Url, hlsUrl, quality } = extractVoeSourcesFromHtml(html);
  if (!mp4Url && !hlsUrl) throw new Error('Tidak menemukan stream MP4/HLS pada halaman VOE');

  const titleMatch =
    html.match(/<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch
    ? decodeHtml(titleMatch[1]).replace(/\s*[-|]\s*VOE.*$/i, '').replace(/^Watch\s+/i, '').trim()
    : '';

  let finalOrigin = parsedUrl.origin;
  try { finalOrigin = new URL(finalUrl).origin; } catch {}

  return {
    host: 'VOE',
    url: inputUrl,
    finalUrl,
    filename: rawTitle || (idMatch ? `voe_${idMatch[1]}` : 'voe_video'),
    quality,
    mp4Url: mp4Url || '',
    hlsUrl: hlsUrl || '',
    directUrl: mp4Url || hlsUrl,
    isHls: !mp4Url && Boolean(hlsUrl),
    referer: `${finalOrigin}/`
  };
}

function guessHostFromRow(rowHtml = '') {
  const altM = rowHtml.match(/<img[^>]+alt=["']([^"']+)["']/i);
  if (altM && altM[1].trim()) return decodeHtml(altM[1]).trim();
  const srcM = rowHtml.match(/<img[^>]+src=["'][^"']*\/([a-z0-9_-]+)\.(?:png|jpg|jpeg|svg|webp)/i);
  if (srcM && srcM[1]) return srcM[1];
  const text = cleanInline(rowHtml);
  return text.split(/\s+/)[0] || 'Unknown';
}

function mirrorHostRank(name = '') {
  const lower = String(name || '').toLowerCase();
  const idx = MIRROR_HOST_PRIORITY.findIndex(k => lower.includes(k));
  return idx === -1 ? 99 : idx;
}

function parseMirroredTable(html = '', baseOrigin = 'https://www.mirrored.to') {
  const src = String(html || '');
  const mirrors = [];
  const seen = new Set();

  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rm;
  while ((rm = rowRe.exec(src)) !== null) {
    const row = rm[1];
    const linkM =
      row.match(/href=["']([^"']*(?:\/get_link\/|\/out_url\/|\/downlink\/)[^"']*)["']/i) ||
      row.match(/href=["'](https?:\/\/(?!www\.mirrored\.to|mirrored\.to|mir\.cr)[^"']+)["']/i);
    if (!linkM) continue;

    let href = decodeHtml(linkM[1]);
    if (href.startsWith('/')) href = `${baseOrigin}${href}`;
    if (!/^https?:\/\//i.test(href) || seen.has(href)) continue;
    seen.add(href);

    const isOffline = /\b(offline|dead|deleted|not found|removed|error)\b/i.test(row);
    mirrors.push({
      host: guessHostFromRow(row),
      status: isOffline ? 'offline' : 'online',
      internalUrl: href,
      url: isMirroredUrl(href) ? '' : href
    });
  }

  if (!mirrors.length) {
    const aRe = /<a[^>]+href=["']([^"']*(?:\/get_link\/|\/out_url\/)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let am;
    while ((am = aRe.exec(src)) !== null) {
      let href = decodeHtml(am[1]);
      if (href.startsWith('/')) href = `${baseOrigin}${href}`;
      if (seen.has(href)) continue;
      seen.add(href);
      mirrors.push({
        host: cleanInline(am[2]) || 'Mirror',
        status: 'online',
        internalUrl: href,
        url: ''
      });
    }
  }

  return mirrors;
}

export async function unwrapMirrorLink(internalUrl, { referer = 'https://www.mirrored.to/', cookieJar = new Map() } = {}) {
  _verifyWm();
  const target = String(internalUrl || '').trim();
  if (!target) return '';
  if (!isMirroredUrl(target)) return target;

  const client = createHostHttp();
  let current = target;

  for (let hop = 0; hop < 4; hop++) {
    const cookieHeader = formatCookieHeader(cookieJar);
    const res = await client.get(current, {
      maxRedirects: 0,
      headers: {
        Referer: hop === 0 ? referer : current,
        ...(cookieHeader ? { Cookie: cookieHeader } : {})
      }
    });
    mergeCookies(cookieJar, res.headers['set-cookie']);

    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      let next = String(res.headers.location).trim();
      if (next.startsWith('/')) next = `${new URL(current).origin}${next}`;
      if (!isMirroredUrl(next) && /^https?:\/\//i.test(next)) return next;
      current = next;
      continue;
    }

    const html = String(res.data || '');
    if (detectBotGate(html, res.status)) return '';

    const directM =
      html.match(/class=["'][^"']*\b(?:highlight|code_wrap|centered)\b[^"']*["'][^>]*>[\s\S]{0,600}?<a[^>]+href=["'](https?:\/\/[^"']+)["']/i) ||
      html.match(/<a[^>]+class=["'][^"']*\bget-link\b[^"']*["'][^>]+href=["'](https?:\/\/[^"']+)["']/i) ||
      html.match(/<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"'\s>]+)/i) ||
      html.match(/window\.location(?:\.href)?\s*=\s*['"](https?:\/\/[^'"]+)['"]/i);

    if (directM && directM[1]) {
      const found = decodeHtml(directM[1]);
      if (!isMirroredUrl(found)) return found;
      if (found !== current) {
        current = found;
        continue;
      }
    }

    const extRe = /href=["'](https?:\/\/[^"']+)["']/gi;
    let em;
    while ((em = extRe.exec(html)) !== null) {
      const u = decodeHtml(em[1]);
      if (isMirroredUrl(u)) continue;
      if (/(pixeldrain|gofile|mediafire|krakenfiles|mp4upload|voe\.|dood|streamtape|filemoon|mega\.nz|1fichier|qiwi\.gg|buzzheavier)/i.test(u)) {
        return u;
      }
    }
    break;
  }

  return '';
}

export async function resolveMirrored(rawUrl, { maxResolve = 6 } = {}) {
  _verifyWm();
  const inputUrl = String(rawUrl || '').trim();
  if (!isMirroredUrl(inputUrl)) throw new Error('URL bukan domain mirrored.to / mir.cr');

  const cookieJar = new Map();
  const client = createHostHttp();

  const res1 = await client.get(inputUrl);
  mergeCookies(cookieJar, res1.headers['set-cookie']);
  let pageUrl = res1.request?.res?.responseUrl || inputUrl;
  let html = String(res1.data || '');

  const gate1 = detectBotGate(html, res1.status);
  if (gate1) throw new Error(`Mirrored.to meminta ${gate1}`);
  if (res1.status >= 400) throw new Error(`Mirrored.to mengembalikan HTTP ${res1.status}`);

  const baseOrigin = new URL(pageUrl).origin;

  const downlinkM = html.match(/href=["']([^"']*\/downlink\/[A-Za-z0-9]+[^"']*)["']/i);
  if (downlinkM && !/get_link_ajax|\/status\//i.test(html)) {
    let dlUrl = decodeHtml(downlinkM[1]);
    if (dlUrl.startsWith('/')) dlUrl = `${baseOrigin}${dlUrl}`;
    const cookieHeader = formatCookieHeader(cookieJar);
    const res2 = await client.get(dlUrl, {
      headers: {
        Referer: pageUrl,
        ...(cookieHeader ? { Cookie: cookieHeader } : {})
      }
    });
    mergeCookies(cookieJar, res2.headers['set-cookie']);
    const gate2 = detectBotGate(res2.data, res2.status);
    if (gate2) throw new Error(`Mirrored.to meminta ${gate2}`);
    if (res2.status < 400 && String(res2.data || '').length > 200) {
      pageUrl = res2.request?.res?.responseUrl || dlUrl;
      html = String(res2.data || '');
    }
  }

  const titleMatch =
    html.match(/<h3[^>]*class=["'][^"']*centered[^"']*["'][^>]*>([\s\S]*?)<\/h3>/i) ||
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const filename = titleMatch
    ? cleanInline(titleMatch[1]).replace(/\s*[-|]\s*Mirrored\.to.*$/i, '').replace(/^Download\s+/i, '').trim()
    : '';

  let tableHtml = html;
  const ajaxMatch =
    html.match(/ajaxRequest\.open\(\s*["']GET["']\s*,\s*["']([^"']+)["']/i) ||
    html.match(/\$\.(?:get|ajax)\(\s*["']([^"']*(?:status|get_link|ajax)[^"']*)["']/i) ||
    html.match(/["'](\/status\/[A-Za-z0-9/?=&_-]+)["']/i) ||
    html.match(/["'](\/get_link_ajax[^"']*)["']/i);

  if (ajaxMatch && ajaxMatch[1]) {
    let ajaxUrl = decodeHtml(ajaxMatch[1]);
    if (ajaxUrl.startsWith('/')) ajaxUrl = `${baseOrigin}${ajaxUrl}`;
    const cookieHeader = formatCookieHeader(cookieJar);
    const ajaxRes = await client.get(ajaxUrl, {
      headers: {
        Referer: pageUrl,
        'X-Requested-With': 'XMLHttpRequest',
        ...(cookieHeader ? { Cookie: cookieHeader } : {})
      }
    });
    mergeCookies(cookieJar, ajaxRes.headers['set-cookie']);
    if (ajaxRes.status < 400 && String(ajaxRes.data || '').trim()) {
      tableHtml = `${html}\n${String(ajaxRes.data)}`;
    }
  }

  const parsedMirrors = parseMirroredTable(tableHtml, baseOrigin)
    .filter(m => m.status !== 'offline')
    .sort((a, b) => mirrorHostRank(a.host) - mirrorHostRank(b.host));

  if (!parsedMirrors.length) {
    throw new Error('Tidak menemukan daftar mirror aktif di halaman Mirrored.to');
  }

  const resolved = [];
  let unwrappedCount = 0;
  for (const m of parsedMirrors) {
    if (m.url) {
      resolved.push(m);
      continue;
    }
    if (unwrappedCount < maxResolve) {
      unwrappedCount++;
      try {
        const finalExt = await unwrapMirrorLink(m.internalUrl, { referer: pageUrl, cookieJar });
        resolved.push({ ...m, url: finalExt });
      } catch {
        resolved.push(m);
      }
    } else {
      resolved.push(m);
    }
  }

  return { host: 'Mirrored', url: pageUrl, filename, mirrors: resolved };
}

let gofileTokenCache = { token: '', expiresAt: 0 };

async function getGoFileGuestToken() {
  if (gofileTokenCache.token && Date.now() < gofileTokenCache.expiresAt) return gofileTokenCache.token;
  const client = createHostHttp({ Accept: 'application/json' });
  const res = await client.post('https://api.gofile.io/accounts', {});
  const token = res.data?.data?.token;
  if (res.status !== 200 || !token) throw new Error('Gagal membuat guest token GoFile');
  gofileTokenCache = { token, expiresAt: Date.now() + 15 * 60 * 1000 };
  return token;
}

export async function resolveGoFile(rawUrl) {
  _verifyWm();
  const m = String(rawUrl || '').match(/gofile\.io\/d\/([A-Za-z0-9]+)/i);
  if (!m) throw new Error('Format link GoFile tidak valid');
  const contentId = m[1];
  const token = await getGoFileGuestToken();

  const client = createHostHttp({
    Accept: 'application/json',
    Authorization: `Bearer ${token}`,
    Referer: 'https://gofile.io/'
  });
  const res = await client.get(`https://api.gofile.io/contents/${encodeURIComponent(contentId)}?wt=4fd6sg89d7s6`);
  if (res.status !== 200 || res.data?.status !== 'ok') {
    throw new Error(`GoFile error: ${res.data?.status || `HTTP ${res.status}`}`);
  }

  const files = Object.values(res.data?.data?.children || {}).filter(c => c && c.type === 'file' && c.link);
  if (!files.length) throw new Error('Folder GoFile kosong atau diproteksi password');

  files.sort((a, b) => {
    const aVid = /\.(mp4|mkv|webm|mov)$/i.test(a.name || '') ? 1 : 0;
    const bVid = /\.(mp4|mkv|webm|mov)$/i.test(b.name || '') ? 1 : 0;
    if (aVid !== bVid) return bVid - aVid;
    return (Number(b.size) || 0) - (Number(a.size) || 0);
  });

  const best = files[0];
  return {
    host: 'GoFile',
    directUrl: best.link,
    filename: best.name || `gofile_${contentId}.mp4`,
    sizeBytes: Number(best.size) || 0,
    referer: 'https://gofile.io/',
    headers: { Cookie: `accountToken=${token}` },
    isHls: false
  };
}

export async function resolveMp4Upload(rawUrl) {
  _verifyWm();
  const u = String(rawUrl || '').trim();
  const idMatch =
    u.match(/mp4upload\.com\/embed-([A-Za-z0-9]+)\.html/i) ||
    u.match(/mp4upload\.com\/([A-Za-z0-9]{8,20})(?:[/?#]|$)/i);
  if (!idMatch) throw new Error('Format link Mp4Upload tidak valid');

  const embedUrl = `https://www.mp4upload.com/embed-${idMatch[1]}.html`;
  const client = createHostHttp({ Referer: 'https://www.mp4upload.com/' });
  const res = await client.get(embedUrl);
  const html = String(res.data || '');

  const gate = detectBotGate(html, res.status);
  if (gate) throw new Error(`Mp4Upload diblokir ${gate}`);
  if (res.status >= 400) throw new Error(`Mp4Upload HTTP ${res.status}`);

  const srcMatch =
    html.match(/src\s*:\s*["'](https?:\/\/[^"']+\.mp4[^"']*)["']/i) ||
    html.match(/<source[^>]+src=["'](https?:\/\/[^"']+\.mp4[^"']*)["']/i) ||
    html.match(/https?:\/\/[^"'\\\s<>]+?\/d\/[^"'\\\s<>]+\.mp4/i);
  if (!srcMatch) throw new Error('Direct MP4 tidak ditemukan di Mp4Upload');

  const titleM = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleM ? decodeHtml(titleM[1]).replace(/\s*[-|]\s*Mp4Upload.*$/i, '').trim() : `mp4upload_${idMatch[1]}`;

  return {
    host: 'Mp4Upload',
    directUrl: decodeHtml(srcMatch[1] || srcMatch[0]),
    filename: title || `mp4upload_${idMatch[1]}.mp4`,
    referer: 'https://www.mp4upload.com/',
    isHls: false
  };
}

export async function resolveHost(rawUrl, depth = 0) {
  _verifyWm();
  const u = String(rawUrl || '').trim();
  if (!u || depth > 2) return null;

  if (/\.(?:mp4|mkv|webm)(?:$|[?#])/i.test(u)) {
    return { host: 'Direct MP4', directUrl: u, filename: '', referer: '', headers: {}, isHls: false };
  }
  if (/\.m3u8(?:$|[?#])/i.test(u)) {
    return { host: 'Direct HLS', directUrl: u, filename: '', referer: '', headers: {}, isHls: true };
  }
  if (isGoFileUrl(u)) return resolveGoFile(u);
  if (isMp4UploadUrl(u)) return resolveMp4Upload(u);
  if (isVoeUrl(u)) return resolveVoe(u);

  if (isMirroredUrl(u) && depth === 0) {
    const mir = await resolveMirrored(u);
    const unwrapped = (mir.mirrors || []).filter(m => m.url && !isMirroredUrl(m.url));
    for (const m of unwrapped) {
      try {
        let sub = await resolveHost(m.url, depth + 1);
        if (!sub && /voe/i.test(m.host)) sub = await resolveVoe(m.url);
        if (sub?.directUrl) {
          return {
            ...sub,
            host: `Mirrored -> ${sub.host}`,
            filename: sub.filename || mir.filename || '',
            mirrors: unwrapped
          };
        }
      } catch {}
    }
    return mir;
  }

  return null;
}

export default {
  meta,
  isNekopoiUrl,
  isVoeUrl,
  isMirroredUrl,
  isGoFileUrl,
  isMp4UploadUrl,
  getLatest,
  search: searchNekopoi,
  searchNekopoi,
  parseDetailHtml,
  getDetail,
  getRandom,
  decodeVoePayload,
  resolveVoe,
  unwrapMirrorLink,
  resolveMirrored,
  resolveGoFile,
  resolveMp4Upload,
  resolveHost
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node nekopoi.js latest 1
//   node nekopoi.js search genshin
//   node nekopoi.js detail https://nekopoi.care/...
//   node nekopoi.js mirror https://www.mirrored.to/files/...
//   node nekopoi.js voe https://voe.sx/e/...
//   node nekopoi.js resolve <url>
//   node nekopoi.js random
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'latest', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'search') data = await searchNekopoi(input);
    else if (cmd === 'detail') data = await getDetail(input);
    else if (cmd === 'random') data = await getRandom();
    else if (cmd === 'mirror' || cmd === 'mirrored') data = await resolveMirrored(input);
    else if (cmd === 'voe') data = await resolveVoe(input);
    else if (cmd === 'gofile') data = await resolveGoFile(input);
    else if (cmd === 'mp4upload') data = await resolveMp4Upload(input);
    else if (cmd === 'resolve') data = await resolveHost(input);
    else data = await getLatest(input || 1);
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[nekopoi]', err?.message || err);
    process.exit(1);
  });
}
