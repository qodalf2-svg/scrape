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
  description: 'Scraper rilisan terbaru, pencarian, detail (stream & download), dan random dari nekopoi.care',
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

export default {
  meta,
  isNekopoiUrl,
  getLatest,
  search: searchNekopoi,
  searchNekopoi,
  parseDetailHtml,
  getDetail,
  getRandom
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node nekopoi.js latest 1
//   node nekopoi.js search genshin
//   node nekopoi.js detail https://nekopoi.care/...
//   node nekopoi.js random
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'latest', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'search') data = await searchNekopoi(input);
    else if (cmd === 'detail') data = await getDetail(input);
    else if (cmd === 'random') data = await getRandom();
    else data = await getLatest(input || 1);
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[nekopoi]', err?.message || err);
    process.exit(1);
  });
}
