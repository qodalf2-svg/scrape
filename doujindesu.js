/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/doujindesu.js
// Standalone scraper doujin.desu.xxx: latest, popular, search, genres, genre, detail, chapter

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'doujindesu',
  description: 'Scraper rilisan terbaru, populer, pencarian, genre, detail, dan baca chapter dari doujin.desu.xxx',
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

const _ORIGIN = _unlockOrigin('50984eb91baad2d5d09594c576b0f3c4a5d5c57985256f');
const BASE_URL = _ORIGIN.value;
const API_BASE = `${BASE_URL}/api`;
const HTTP_TIMEOUT = 20000;
const PAYLOAD_SALT = 'doujindesu-scrapers-cannot-read-this-super-secret-salt-2026-v2';
const PAYLOAD_STEP = 36e5;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIGIN.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  baseURL: API_BASE,
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'application/json, text/plain, */*',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    'Referer': `${BASE_URL}/`
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

// ============ PAYLOAD DECODER ============

function deriveSlotKey(slot) {
  const seed = `${PAYLOAD_SALT}_${slot}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  let out = '';
  let state = Math.abs(hash) || 123456789;
  for (let i = 0; i < 32; i++) {
    state = (state * 1664525 + 1013904223) % 4294967296;
    out += String.fromCharCode(33 + (state % 93));
  }
  return out;
}

function decodeEncodedHex(hexStr, key) {
  const bytes = [];
  for (let i = 0; i < hexStr.length; i += 2) {
    const chunk = hexStr.substring(i, i + 2);
    if (!chunk) break;
    bytes.push(parseInt(chunk, 16));
  }
  const chars = [];
  const klen = key.length;
  let acc = 42;
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    const k = key.charCodeAt(i % klen);
    const val = b ^ k ^ (i * 13) ^ acc;
    chars.push(String.fromCharCode(val & 255));
    acc = (acc + b) % 256;
  }
  return JSON.parse(decodeURIComponent(chars.join('')));
}

function unwrapResponse(res) {
  const data = res?.data;
  if (!data || typeof data !== 'object' || !data._enc_resp_) {
    return data;
  }
  const headerMs = res?.headers?.date ? Date.parse(res.headers.date) : NaN;
  const nowMs = Number.isFinite(headerMs) ? headerMs : Date.now();
  const slot = Math.floor(nowMs / PAYLOAD_STEP);
  for (const candidate of [slot, slot - 1, slot + 1, slot - 2, slot + 2]) {
    try {
      return decodeEncodedHex(data._enc_resp_, deriveSlotKey(candidate));
    } catch {}
  }
  throw new Error('Gagal mendekode payload API Doujindesu');
}

async function apiGet(endpoint, params = {}) {
  _verifyWm();
  const cleanParams = {};
  for (const [k, v] of Object.entries(params || {})) {
    if (v !== undefined && v !== null && v !== '') {
      cleanParams[k] = v;
    }
  }
  const res = await http.get(endpoint, { params: cleanParams });
  return unwrapResponse(res);
}

// ============ NORMALIZERS ============

export function isDoujindesuUrl(input = '') {
  try {
    const u = new URL(String(input).trim());
    return /(^|\.)doujin\.desu\.xxx$/i.test(u.hostname);
  } catch {
    return false;
  }
}

function extractSlug(slugOrUrl = '') {
  const raw = String(slugOrUrl || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) {
    if (!isDoujindesuUrl(raw)) {
      throw new Error('Link harus dari domain doujin.desu.xxx');
    }
    const u = new URL(raw);
    const parts = u.pathname.split('/').filter(Boolean);
    const mangaIdx = parts.findIndex((p) => p.toLowerCase() === 'manga');
    if (mangaIdx !== -1 && parts[mangaIdx + 1]) {
      return decodeURIComponent(parts[mangaIdx + 1]);
    }
    return decodeURIComponent(parts[parts.length - 1] || '');
  }
  return raw.replace(/^\/+|\/+$/g, '').replace(/^manga\//i, '');
}

function extractChapterId(idOrUrl = '') {
  const raw = String(idOrUrl || '').trim();
  if (!raw) return '';
  if (/^https?:\/\//i.test(raw)) {
    if (!isDoujindesuUrl(raw)) {
      throw new Error('Link harus dari domain doujin.desu.xxx');
    }
    const u = new URL(raw);
    const parts = u.pathname.split('/').filter(Boolean);
    const idx = parts.findIndex((p) => /^(reader|chapter|chapters|download)$/i.test(p));
    if (idx !== -1 && parts[idx + 1]) {
      return decodeURIComponent(parts[idx + 1]);
    }
    return decodeURIComponent(parts[parts.length - 1] || '');
  }
  return raw.replace(/^\/+|\/+$/g, '').replace(/^(reader|chapter|chapters|download)\//i, '');
}

function normalizeGenres(mangaGenres = []) {
  if (!Array.isArray(mangaGenres)) return [];
  return mangaGenres
    .map((entry) => entry?.genres || entry)
    .filter((g) => g && (g.name || g.slug))
    .map((g) => ({
      id: g.id ?? null,
      name: String(g.name || '').trim(),
      slug: String(g.slug || '').trim(),
      url: g.slug ? `${BASE_URL}/genres/${g.slug}` : ''
    }));
}

function normalizeMangaItem(item = {}) {
  const slug = String(item.slug || '').trim();
  const latestCh = Array.isArray(item.chapters) && item.chapters.length ? item.chapters[0] : null;
  return {
    id: item.id || '',
    title: String(item.title || '').trim(),
    slug,
    url: slug ? `${BASE_URL}/manga/${slug}` : '',
    cover: item.cover_url || '',
    type: item.type || '',
    status: item.status || '',
    rating: typeof item.rating === 'number' ? item.rating : Number(item.rating || 0),
    views: typeof item.views === 'number' ? item.views : Number(item.views || 0),
    chapterCount: item.chapter_count ?? item._count?.chapters ?? (Array.isArray(item.chapters) ? item.chapters.length : 0),
    latestChapter: latestCh
      ? {
          id: latestCh.id || '',
          chapterNumber: latestCh.chapter_number ?? null,
          url: latestCh.id ? `${BASE_URL}/reader/${latestCh.id}` : '',
          createdAt: latestCh.created_at || ''
        }
      : null,
    genres: normalizeGenres(item.manga_genres),
    createdAt: item.created_at || '',
    updatedAt: item.updated_at || ''
  };
}

function normalizeChapterSummary(ch = {}) {
  const id = String(ch.id || '').trim();
  return {
    id,
    chapterNumber: ch.chapter_number ?? null,
    title: String(ch.title || '').trim(),
    url: id ? `${BASE_URL}/reader/${id}` : '',
    downloadPageUrl: id ? `${BASE_URL}/download/${id}` : '',
    downloadLink: ch.download_link || '',
    batchLink: ch.batch_link || '',
    views: typeof ch.views === 'number' ? ch.views : Number(ch.views || 0),
    createdAt: ch.created_at || ''
  };
}

// ============ CORE SCRAPERS ============

export async function getLatest(pageOrOpts = 1, extraOpts = {}) {
  const opts = typeof pageOrOpts === 'object' && pageOrOpts !== null
    ? pageOrOpts
    : { page: pageOrOpts, ...extraOpts };

  const page = Math.max(1, parseInt(opts.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(opts.limit, 10) || 20));
  const offset = (page - 1) * limit;
  const sort = opts.sort || 'latest_chapter';

  const data = await apiGet('/manga', {
    limit,
    offset,
    sort,
    type: opts.type || '',
    status: opts.status || '',
    genre: opts.genre || ''
  });

  const rows = Array.isArray(data) ? data : (data?.data || data?.manga || []);
  return {
    page,
    limit,
    sort,
    type: opts.type || 'all',
    items: rows.map(normalizeMangaItem)
  };
}

export async function getPopular(pageOrOpts = 1, extraOpts = {}) {
  const opts = typeof pageOrOpts === 'object' && pageOrOpts !== null
    ? pageOrOpts
    : { page: pageOrOpts, ...extraOpts };

  return getLatest({
    ...opts,
    sort: opts.sort || 'views'
  });
}

export async function searchDoujindesu(query, opts = {}) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Query pencarian tidak boleh kosong');

  const page = Math.max(1, parseInt(opts.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(opts.limit, 10) || 20));
  const offset = (page - 1) * limit;

  const data = await apiGet('/manga', {
    search: q,
    limit,
    offset,
    type: opts.type || '',
    genre: opts.genre || '',
    status: opts.status || '',
    sort: opts.sort || 'latest_chapter'
  });

  const rows = Array.isArray(data) ? data : (data?.data || data?.manga || []);
  return {
    query: q,
    page,
    limit,
    items: rows.map(normalizeMangaItem)
  };
}

export async function getGenres() {
  const data = await apiGet('/genres');
  const rows = Array.isArray(data) ? data : (data?.data || []);
  return rows.map((g) => ({
    id: g.id ?? null,
    name: String(g.name || '').trim(),
    slug: String(g.slug || '').trim(),
    count: g.manga_count ?? g._count?.manga_genres ?? 0,
    url: g.slug ? `${BASE_URL}/genres/${g.slug}` : ''
  }));
}

export async function getByGenre(genreSlug, opts = {}) {
  const slug = String(genreSlug || '').trim().toLowerCase();
  if (!slug) throw new Error('Slug genre tidak boleh kosong');

  const res = await getLatest({
    ...opts,
    genre: slug
  });
  return {
    genre: slug,
    ...res
  };
}

export async function getDetail(slugOrUrl) {
  const slug = extractSlug(slugOrUrl);
  if (!slug) throw new Error('Slug atau link manga tidak boleh kosong');

  const d = await apiGet(`/manga/${encodeURIComponent(slug)}`);
  if (!d || typeof d !== 'object' || d.error) {
    throw new Error(d?.error || 'Manga tidak ditemukan');
  }

  const realSlug = String(d.slug || slug).trim();
  const chapters = Array.isArray(d.chapters) ? d.chapters.map(normalizeChapterSummary) : [];

  return {
    id: d.id || '',
    title: String(d.title || '').trim(),
    altTitles: String(d.alt_titles || '').trim(),
    slug: realSlug,
    url: `${BASE_URL}/manga/${realSlug}`,
    description: String(d.description || '').trim(),
    cover: d.cover_url || '',
    banner: d.banner_url || '',
    author: d.author || '',
    artist: d.artist || '',
    serialization: d.serialization || '',
    type: d.type || '',
    status: d.status || '',
    rating: typeof d.rating === 'number' ? d.rating : Number(d.rating || 0),
    views: typeof d.views === 'number' ? d.views : Number(d.views || 0),
    postedBy: d.posted_by || d.users?.username || '',
    genres: normalizeGenres(d.manga_genres),
    totalChapters: chapters.length,
    chapters,
    createdAt: d.created_at || '',
    updatedAt: d.updated_at || ''
  };
}

export async function getChapter(chapterIdOrUrl) {
  const id = extractChapterId(chapterIdOrUrl);
  if (!id) throw new Error('ID atau link chapter tidak boleh kosong');

  const d = await apiGet(`/chapters/${encodeURIComponent(id)}`);
  if (!d || typeof d !== 'object' || d.error) {
    throw new Error(d?.error || 'Chapter tidak ditemukan');
  }

  const images = Array.isArray(d.content_urls)
    ? d.content_urls.map((u) => String(u || '').trim()).filter(Boolean)
    : [];

  return {
    id: d.id || id,
    chapterNumber: d.chapter_number ?? null,
    title: String(d.title || '').trim(),
    mangaId: d.manga_id || '',
    mangaTitle: String(d.manga_title || '').trim(),
    mangaSlug: String(d.manga_slug || '').trim(),
    mangaUrl: d.manga_slug ? `${BASE_URL}/manga/${d.manga_slug}` : '',
    url: `${BASE_URL}/reader/${d.id || id}`,
    nextId: d.next_id || null,
    prevId: d.prev_id || null,
    nextUrl: d.next_id ? `${BASE_URL}/reader/${d.next_id}` : null,
    prevUrl: d.prev_id ? `${BASE_URL}/reader/${d.prev_id}` : null,
    views: typeof d.views === 'number' ? d.views : Number(d.views || 0),
    downloadLink: d.download_link || '',
    batchLink: d.batch_link || '',
    createdAt: d.created_at || '',
    totalPages: images.length,
    images
  };
}

export default {
  meta,
  isDoujindesuUrl,
  getLatest,
  getPopular,
  search: searchDoujindesu,
  searchDoujindesu,
  getGenres,
  getByGenre,
  getDetail,
  getChapter
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node scrape/doujindesu.js latest 1
//   node scrape/doujindesu.js popular 1
//   node scrape/doujindesu.js search naruto
//   node scrape/doujindesu.js genres
//   node scrape/doujindesu.js genre milf 1
//   node scrape/doujindesu.js detail <slug-atau-url>
//   node scrape/doujindesu.js chapter <id-atau-url>
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'latest', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'popular') data = await getPopular(args[0] || 1);
    else if (cmd === 'search') data = await searchDoujindesu(input);
    else if (cmd === 'genres') data = await getGenres();
    else if (cmd === 'genre') data = await getByGenre(args[0], { page: args[1] || 1 });
    else if (cmd === 'detail') data = await getDetail(input);
    else if (cmd === 'chapter') data = await getChapter(input);
    else data = await getLatest(args[0] || 1, { type: args[1] || '' });
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[doujindesu]', err?.message || err);
    process.exit(1);
  });
}
