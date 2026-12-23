/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/xhamster.js
// Standalone scraper xhamster.com: trending, newest, best, most-viewed, search, categories, detail (MP4/HLS), random

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'xhamster',
  description: 'Scraper video trending, terbaru, best, kategori, pencarian, detail (MP4/HLS), dan random dari xhamster.com',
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

const _ORIGIN = _unlockOrigin('50984eb91baad2d5cc9280c26caab8d2eec5df3a');
const BASE_URL = _ORIGIN.value;
const HTTP_TIMEOUT = 25000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIGIN.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

export const SORT_MAP = {
  trending: { path: '', label: 'TRENDING' },
  hot: { path: '', label: 'TRENDING' },
  home: { path: '', label: 'TRENDING' },
  featured: { path: '', label: 'TRENDING' },
  newest: { path: '/newest', label: 'TERBARU' },
  latest: { path: '/newest', label: 'TERBARU' },
  new: { path: '/newest', label: 'TERBARU' },
  terbaru: { path: '/newest', label: 'TERBARU' },
  best: { path: '/best/weekly', label: 'BEST WEEKLY' },
  top: { path: '/best/weekly', label: 'BEST WEEKLY' },
  toprated: { path: '/best/weekly', label: 'BEST WEEKLY' },
  daily: { path: '/best/daily', label: 'BEST DAILY' },
  monthly: { path: '/best/monthly', label: 'BEST MONTHLY' },
  mv: { path: '/most-viewed/weekly', label: 'MOST VIEWED' },
  views: { path: '/most-viewed/weekly', label: 'MOST VIEWED' },
  mostviewed: { path: '/most-viewed/weekly', label: 'MOST VIEWED' },
  popular: { path: '/most-viewed/weekly', label: 'MOST VIEWED' }
};

export const SEARCH_SORT_MAP = {
  relevance: '',
  default: '',
  best: 'best',
  top: 'best',
  newest: 'newest',
  latest: 'newest',
  views: 'views',
  popular: 'views'
};

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

// ============ HELPERS ============

function formatSeconds(totalSec) {
  const s = parseInt(totalSec, 10);
  if (!Number.isFinite(s) || s <= 0) return '';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

function formatCount(n) {
  const num = Number(n);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

function toAbsoluteUrl(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('/')) return `${BASE_URL}${s}`;
  return `${BASE_URL}/${s}`;
}

export function isXhamsterUrl(rawUrl = '') {
  try {
    const u = new URL(String(rawUrl).trim());
    return /(^|\.)xhamster\d*\.(com|desi|uno|one|xxx)$/i.test(u.hostname);
  } catch {
    return false;
  }
}

export function extractVideoId(urlOrId = '') {
  const raw = String(urlOrId || '').trim();
  if (!raw) return '';
  const mSlug = raw.match(/\/videos\/[^/?#]*-([a-zA-Z0-9]+)(?:[/?#]|$)/);
  if (mSlug) return mSlug[1];
  const mEmbed = raw.match(/\/embed\/([a-zA-Z0-9]+)/);
  if (mEmbed) return mEmbed[1];
  if (/^(?:xh[a-zA-Z0-9]{4,12}|\d{5,12})$/.test(raw)) return raw;
  return '';
}

function parseWindowInitials(html = '') {
  const m = String(html).match(/window\.initials\s*=\s*(\{[\s\S]*?\});\s*<\/script>/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

function decodeXhUrl(input = '') {
  const hex = String(input || '').trim();
  if (!hex) return '';
  if (/^https?:\/\//i.test(hex)) return hex;
  if (hex.length < 12 || (hex.length & 1) !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    return hex;
  }

  const buf = Buffer.from(hex, 'hex');
  if (buf.length < 5) return hex;

  const algo = buf[0];
  let st = (buf[1] | (buf[2] << 8) | (buf[3] << 16) | (buf[4] << 24)) | 0;
  let nextByte;

  if (algo === 1) {
    nextByte = () => 255 & (st = (Math.imul(st, 1664525) + 0x3c6ef35f) | 0);
  } else if (algo === 2) {
    nextByte = () => {
      st |= 0;
      st ^= st << 13;
      st ^= st >>> 17;
      st ^= st << 5;
      return 255 & (st |= 0);
    };
  } else if (algo === 3) {
    nextByte = () => {
      let e = (st = (st + 0x9e3779b9) | 0);
      e ^= e >>> 16;
      e = Math.imul(e, 0x85ebca77) | 0;
      e ^= e >>> 13;
      e = Math.imul(e, 0xc2b2ae3d) | 0;
      return 255 & (e ^= e >>> 16);
    };
  } else if (algo === 4) {
    nextByte = () => {
      let e = ((st = (st + 0x6d2b79f5) | 0) << 7) | (st >>> 25);
      e = (e + 0x9e3779b9) | 0;
      e ^= e >>> 11;
      return 255 & (e = Math.imul(e, 0x27d4eb2d) | 0);
    };
  } else if (algo === 5) {
    nextByte = () => {
      st |= 0;
      st ^= st << 7;
      st ^= st >>> 9;
      st ^= st << 8;
      return 255 & (st = (st + 0xa5a5a5a5) | 0);
    };
  } else if (algo === 6) {
    nextByte = () =>
      255 & (((st = (Math.imul(st, 0x2c9277b5) + 0xac564b05) | 0) ^ (st >>> 18)) >>> ((st >>> 27) & 31));
  } else if (algo === 7) {
    nextByte = () => {
      let e = (st = (st + 0x9e3779b9) | 0) ^ (st << 5);
      e = Math.imul(e, 0x7feb352d) | 0;
      e ^= e >>> 15;
      return 255 & (e = Math.imul(e, 0x846ca68b) | 0);
    };
  } else {
    return hex;
  }

  const out = Buffer.alloc(buf.length - 5);
  for (let i = 5; i < buf.length; i++) {
    out[i - 5] = (buf[i] ^ nextByte()) & 255;
  }
  const decoded = out.toString('utf8');
  return /^[\x20-\x7E]+$/.test(decoded) ? decoded : hex;
}

function qualityScore(q = '') {
  const m = String(q).match(/(\d{3,4})/);
  return m ? parseInt(m[1], 10) : 0;
}

function mapVideoThumb(v = {}) {
  if (!v || !v.pageURL) return null;
  const viewsCount = Number(v.views) || 0;
  const durationSeconds = Number(v.duration) || 0;
  const ratingVal = typeof v.rating === 'object' ? v.rating?.value : v.rating;
  const quality = v.isUHD ? '4K' : v.isFHD ? '1080p' : v.isHD ? 'HD' : '';

  return {
    id: v.id || null,
    hashSlug: extractVideoId(v.pageURL) || '',
    title: String(v.title || '').trim(),
    url: toAbsoluteUrl(v.pageURL),
    thumbnail: toAbsoluteUrl(v.imageURL || v.thumbURL || ''),
    preview: toAbsoluteUrl(v.trailerFallbackUrl || v.trailerURL || ''),
    duration: formatSeconds(durationSeconds),
    durationSeconds,
    quality,
    views: formatCount(viewsCount),
    viewsCount,
    rating: Number.isFinite(Number(ratingVal)) && Number(ratingVal) > 0 ? `${ratingVal}%` : '',
    uploader: String(v.landing?.name || v.author?.name || '').trim(),
    uploaderUrl: toAbsoluteUrl(v.landing?.link || v.author?.pageURL || ''),
    created: Number(v.created) || null
  };
}

function extractVideoThumbsFromInitials(init) {
  if (!init || typeof init !== 'object') return [];
  const candidates = [
    init?.layoutPage?.videoListProps?.videoThumbProps,
    init?.searchResult?.videoThumbProps,
    init?.pagesCategoryComponent?.trendingVideoListProps?.videoThumbProps,
    init?.pagesCategoryComponent?.videoListProps?.videoThumbProps,
    init?.trendingVideoListComponent?.videoThumbProps,
    init?.videoListProps?.videoThumbProps
  ];
  for (const arr of candidates) {
    if (Array.isArray(arr) && arr.length) {
      return arr.map(mapVideoThumb).filter(Boolean);
    }
  }
  return [];
}

function extractMaxPages(init) {
  return Number(
    init?.maxPages
    || init?.layoutPage?.paginationProps?.maxPages
    || init?.pagesCategoryComponent?.paginationProps?.maxPages
    || init?.pagination?.maxPages
    || 1
  ) || 1;
}

// ============ DETAIL PARSER ============

function extractStreams(init, html = '') {
  const src = init?.xplayerSettings?.sources || {};
  const mp4 = [];
  const seenMp4 = new Set();

  for (const codec of ['h264', 'av1']) {
    const list = src?.standard?.[codec];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const url = decodeXhUrl(item?.url || '');
      const fallback = decodeXhUrl(item?.fallback || '');
      const quality = String(item?.quality || item?.label || '').trim();
      if (!url || !/^https?:\/\//i.test(url)) continue;
      if (quality.toLowerCase() === 'auto' || /\.m3u8(\?|$)/i.test(url)) continue;
      const key = `${codec}:${quality}:${url}`;
      if (seenMp4.has(key)) continue;
      seenMp4.add(key);
      mp4.push({
        quality,
        label: String(item?.label || quality).trim(),
        codec,
        url,
        fallback: /^https?:\/\//i.test(fallback) ? fallback : ''
      });
    }
  }

  mp4.sort((a, b) => {
    const codecDiff = (a.codec === 'h264' ? 0 : 1) - (b.codec === 'h264' ? 0 : 1);
    if (codecDiff !== 0) return codecDiff;
    return qualityScore(b.quality) - qualityScore(a.quality);
  });

  const hls = { h264: '', av1: '' };
  for (const codec of ['h264', 'av1']) {
    const raw = src?.hls?.[codec]?.url || src?.hls?.[codec]?.fallback || '';
    const dec = decodeXhUrl(raw);
    if (/^https?:\/\//i.test(dec)) hls[codec] = dec;
  }

  if (!hls.h264 && !hls.av1) {
    const preload = (String(html).match(/<link[^>]+rel="preload"[^>]+href="([^"]+\.m3u8[^"]*)"/i) || [])[1] || '';
    if (preload) {
      if (/av1/i.test(preload)) hls.av1 = preload;
      else hls.h264 = preload;
    }
  }

  const streams = mp4.map((m) => ({
    quality: m.quality,
    format: 'mp4',
    codec: m.codec,
    url: m.url
  }));
  if (hls.h264) streams.push({ quality: 'hls', format: 'hls', codec: 'h264', url: hls.h264 });
  if (hls.av1) streams.push({ quality: 'hls', format: 'hls', codec: 'av1', url: hls.av1 });

  return { files: { mp4, hls }, streams };
}

function parseDetailResponse(res, fallbackUrl) {
  const html = String(res?.data || '');
  const finalUrl = res?.request?.res?.responseUrl || fallbackUrl;
  const init = parseWindowInitials(html);

  if (!init || !init.videoModel) {
    throw new Error('Gagal mem-parsing detail video xHamster (video mungkin dihapus atau tidak ditemukan)');
  }

  const vm = init.videoModel;
  const durationSeconds = Number(vm.duration) || 0;
  const viewsCount = Number(vm.views) || 0;
  const ratingVal = typeof vm.rating === 'object' ? vm.rating?.value : vm.rating;
  const resHeight = Array.isArray(vm.resolution) && Number(vm.resolution[1]) ? Number(vm.resolution[1]) : 0;
  const quality = vm.isUHD
    ? '4K'
    : vm.isFHD
      ? '1080p'
      : resHeight
        ? `${resHeight}p`
        : vm.isHD
          ? 'HD'
          : (typeof vm.resolution === 'string' ? vm.resolution : '');

  const rawTags = Array.isArray(init?.videoTagsComponent?.tags) ? init.videoTagsComponent.tags : [];
  const categories = rawTags
    .filter((t) => t && t.isCategory && t.name)
    .map((t) => ({ name: t.name, slug: t.slug || '', url: toAbsoluteUrl(t.url || '') }));
  const tags = rawTags
    .filter((t) => t && !t.isUploader && !t.isChannel && t.name)
    .map((t) => t.name);

  const uploaderObj = vm.landing || vm.channelModel || vm.author || {};
  const uploader = String(uploaderObj.name || '').trim();
  const uploaderUrl = toAbsoluteUrl(uploaderObj.link || uploaderObj.pageURL || '');

  const { files, streams } = extractStreams(init, html);

  const relatedRaw = init?.relatedVideosComponent?.videoTabInitialData?.videoListProps?.videoThumbProps || [];
  const related = relatedRaw.map(mapVideoThumb).filter(Boolean).slice(0, 20);

  return {
    id: vm.id || null,
    hashSlug: vm.idHashSlug || extractVideoId(vm.pageURL || finalUrl),
    title: String(vm.title || '').trim(),
    url: toAbsoluteUrl(vm.pageURL || finalUrl),
    description: String(vm.description || '').trim(),
    uploader,
    uploaderUrl,
    duration: formatSeconds(durationSeconds),
    durationSeconds,
    quality,
    views: formatCount(viewsCount),
    viewsCount,
    rating: Number.isFinite(Number(ratingVal)) ? `${ratingVal}%` : '',
    comments: Number(vm.comments) || 0,
    created: Number(vm.created) || null,
    uploadDate: vm.created ? new Date(vm.created * 1000).toISOString() : '',
    thumbnail: toAbsoluteUrl(vm.thumbURL || vm.previewThumbURL || ''),
    preview: toAbsoluteUrl(vm.trailerURL || ''),
    sprite: toAbsoluteUrl(vm.spriteURL || ''),
    categories,
    tags,
    files,
    streams,
    related
  };
}

// ============ PUBLIC API ============

export async function getVideos(sort = 'trending', page = 1) {
  _verifyWm();
  const key = String(sort || 'trending').toLowerCase().trim();
  const cfg = SORT_MAP[key] || SORT_MAP.trending;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  let targetPath = cfg.path || '';
  if (pageNum > 1) {
    targetPath = targetPath ? `${targetPath}/${pageNum}` : `/${pageNum}`;
  }
  const url = `${BASE_URL}${targetPath || '/'}`;
  const res = await http.get(url);
  const init = parseWindowInitials(res.data);
  const results = extractVideoThumbsFromInitials(init);

  return {
    sort: key,
    label: cfg.label,
    page: pageNum,
    maxPage: extractMaxPages(init),
    url: res?.request?.res?.responseUrl || url,
    results
  };
}

export async function getTrending(page = 1) {
  return getVideos('trending', page);
}

export async function getLatest(page = 1) {
  return getVideos('newest', page);
}

export async function getBest(page = 1) {
  return getVideos('best', page);
}

export async function getMostViewed(page = 1) {
  return getVideos('mv', page);
}

export async function searchXhamster(query, page = 1, sort = 'relevance') {
  _verifyWm();
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian tidak boleh kosong');

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const sortKey = String(sort || 'relevance').toLowerCase().trim();
  const sortVal = SEARCH_SORT_MAP[sortKey] || '';

  const params = new URLSearchParams();
  if (sortVal) params.set('sort', sortVal);
  if (pageNum > 1) params.set('page', String(pageNum));
  const qs = params.toString();

  const url = `${BASE_URL}/search/${encodeURIComponent(q)}${qs ? `?${qs}` : ''}`;
  const res = await http.get(url);
  const init = parseWindowInitials(res.data);
  const results = extractVideoThumbsFromInitials(init);

  return {
    query: q,
    sort: sortVal || 'relevance',
    page: pageNum,
    maxPage: extractMaxPages(init),
    url: res?.request?.res?.responseUrl || url,
    results
  };
}

export async function getCategories(limit = 100) {
  _verifyWm();
  const maxItems = Math.max(1, Math.min(2000, parseInt(limit, 10) || 100));
  const url = `${BASE_URL}/categories`;
  const res = await http.get(url);
  const init = parseWindowInitials(res.data);

  const trending = (init?.layoutPage?.popular?.trending?.items || []).map((c) => ({
    id: c.id || null,
    name: String(c.name || '').trim(),
    slug: String(c.url || '').split('/').filter(Boolean).pop() || '',
    thumbnail: toAbsoluteUrl(c.thumb || ''),
    url: toAbsoluteUrl(c.url || '')
  }));

  const results = [];
  const seen = new Set();
  const listObj = init?.layoutPage?.body?.list || {};
  for (const group of Object.values(listObj)) {
    if (!Array.isArray(group)) continue;
    for (const item of group) {
      if (!item?.name || !item?.url || seen.has(item.url)) continue;
      seen.add(item.url);
      results.push({
        id: item.id || null,
        name: String(item.name).trim(),
        slug: String(item.url).split('/').filter(Boolean).pop() || '',
        url: toAbsoluteUrl(item.url)
      });
      if (results.length >= maxItems) break;
    }
    if (results.length >= maxItems) break;
  }

  return {
    url,
    trending,
    total: results.length,
    results
  };
}

export async function getByCategory(slug, page = 1) {
  _verifyWm();
  const cleanSlug = String(slug || '').trim().replace(/^\/+|\/+$/g, '').replace(/^categories\//i, '');
  if (!cleanSlug) throw new Error('Slug kategori tidak boleh kosong');

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const url = pageNum > 1
    ? `${BASE_URL}/categories/${encodeURIComponent(cleanSlug)}/${pageNum}`
    : `${BASE_URL}/categories/${encodeURIComponent(cleanSlug)}`;

  const res = await http.get(url);
  const init = parseWindowInitials(res.data);
  const results = extractVideoThumbsFromInitials(init);

  return {
    category: cleanSlug,
    page: pageNum,
    maxPage: extractMaxPages(init),
    url: res?.request?.res?.responseUrl || url,
    results
  };
}

export async function getDetail(urlOrId) {
  _verifyWm();
  const raw = String(urlOrId || '').trim();
  if (!raw) throw new Error('URL atau ID video xHamster tidak boleh kosong');

  let targetUrl = '';
  if (isXhamsterUrl(raw)) {
    targetUrl = raw;
  } else if (raw.startsWith('/videos/')) {
    targetUrl = toAbsoluteUrl(raw);
  } else {
    const id = extractVideoId(raw);
    if (!id) {
      throw new Error('Link harus dari xhamster.com atau berupa ID/hash video yang valid');
    }
    targetUrl = `${BASE_URL}/videos/v-${id}`;
  }

  const res = await http.get(targetUrl);
  return parseDetailResponse(res, targetUrl);
}

export async function getRandom(source = 'best') {
  _verifyWm();
  const pickPage = Math.floor(Math.random() * 5) + 1;
  const list = await getVideos(source, pickPage);
  const items = list.results || [];
  if (!items.length) {
    throw new Error('Tidak menemukan daftar video untuk dipilih secara acak');
  }
  const picked = items[Math.floor(Math.random() * items.length)];
  return getDetail(picked.url);
}

export async function downloadVideo(urlOrId, { quality = '', outputPath = '' } = {}) {
  _verifyWm();
  const detail = await getDetail(urlOrId);
  const mp4s = detail.mp4 || detail.streams?.filter?.((s) => s.format === 'mp4') || [];
  if (!mp4s.length) {
    throw new Error('Direct MP4 tidak tersedia untuk video ini (hanya HLS stream)');
  }
  const reqQ = String(quality || '').trim().toLowerCase().replace(/p$/, '');
  const picked = reqQ
    ? (mp4s.find((m) => String(m.quality || '').toLowerCase().replace(/p$/, '') === reqQ) || mp4s[0])
    : mp4s[0];
  const safeName = String(detail.idHashSlug || detail.id || 'xhamster').replace(/[^a-z0-9_-]+/gi, '_');
  const dest = path.resolve(outputPath || `${safeName}_${picked.quality || 'mp4'}.mp4`);

  const res = await http.get(picked.url, {
    responseType: 'stream',
    timeout: 180000,
    headers: { Referer: detail.url || `${BASE_URL}/` }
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
    quality: picked.quality || 'mp4',
    videoUrl: picked.url,
    detail
  };
}

export default {
  meta,
  SORT_MAP,
  SEARCH_SORT_MAP,
  isXhamsterUrl,
  extractVideoId,
  getVideos,
  getTrending,
  getLatest,
  getBest,
  getMostViewed,
  search: searchXhamster,
  searchXhamster,
  getCategories,
  getByCategory,
  getDetail,
  getRandom,
  download: downloadVideo,
  downloadVideo
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node xhamster.js trending 1
//   node xhamster.js newest 1
//   node xhamster.js best 1
//   node xhamster.js search japanese
//   node xhamster.js categories 30
//   node xhamster.js category japanese 1
//   node xhamster.js detail <url / id>
//   node xhamster.js download <url / id> [quality] [outputPath]
//   node xhamster.js random
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'trending', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'search') data = await searchXhamster(input);
    else if (cmd === 'categories') data = await getCategories(input || 30);
    else if (cmd === 'category') data = await getByCategory(args[0] || '', args[1] || 1);
    else if (cmd === 'detail') data = await getDetail(input);
    else if (cmd === 'download' || cmd === 'dl') data = await downloadVideo(args[0], { quality: args[1] || '', outputPath: args[2] || '' });
    else if (cmd === 'random') data = await getRandom(input || 'best');
    else data = await getVideos(cmd, input || 1);
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[xhamster]', err?.message || err);
    process.exit(1);
  });
}
