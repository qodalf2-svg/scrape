/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/webtoon.js
// Standalone scraper webtoons.com: originals (jadwal), ranking (popular/trending/originals/canvas), genres, genre, search, detail, episode, image buffer

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'webtoon',
  description: 'Scraper jadwal originals, ranking populer/trending, genre, pencarian, detail, dan baca episode dari webtoons.com',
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

const _ORIGIN = _unlockOrigin('50984eb91baad2d5c38d968168bbbfd4afc9de24d33e78ac');
const BASE_URL = _ORIGIN.value;
const HTTP_TIMEOUT = 20000;
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const DEFAULT_LANG = 'id';

const DAY_MAP = {
  monday: 'monday', mon: 'monday', senin: 'monday', sen: 'monday',
  tuesday: 'tuesday', tue: 'tuesday', selasa: 'tuesday', sel: 'tuesday',
  wednesday: 'wednesday', wed: 'wednesday', rabu: 'wednesday', rab: 'wednesday',
  thursday: 'thursday', thu: 'thursday', kamis: 'thursday', kam: 'thursday',
  friday: 'friday', fri: 'friday', jumat: 'friday', jum: 'friday',
  saturday: 'saturday', sat: 'saturday', sabtu: 'saturday', sab: 'saturday',
  sunday: 'sunday', sun: 'sunday', minggu: 'sunday', min: 'sunday',
  complete: 'complete', completed: 'complete', selesai: 'complete', tamat: 'complete'
};

const SORT_MAP = {
  mana: 'MANA', popular: 'MANA', populer: 'MANA',
  update: 'UPDATE', latest: 'UPDATE', terbaru: 'UPDATE',
  read_count: 'READ_COUNT', views: 'READ_COUNT', dibaca: 'READ_COUNT',
  likeit: 'LIKEIT', likes: 'LIKEIT', disukai: 'LIKEIT'
};

const RANKING_TYPES = new Set(['popular', 'trending', 'originals', 'canvas']);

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
    'User-Agent': USER_AGENT,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    'Referer': `${BASE_URL}/`
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

// ============ HELPERS ============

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
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
    .trim();
}

function normalizeLang(lang) {
  const clean = String(lang || DEFAULT_LANG).trim().toLowerCase();
  return /^[a-z]{2}(?:-[a-z]{2,4})?$/.test(clean) ? clean : DEFAULT_LANG;
}

function normalizeSortOrder(sortOrder) {
  const key = String(sortOrder || 'MANA').trim().toLowerCase();
  return SORT_MAP[key] || 'MANA';
}

function toAbsoluteUrl(href = '') {
  const raw = decodeHtml(String(href || '').trim());
  if (!raw || raw === '#') return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith('//')) return `https:${raw}`;
  return `${BASE_URL}${raw.startsWith('/') ? '' : '/'}${raw}`;
}

export function isWebtoonUrl(input = '') {
  try {
    const u = new URL(String(input).trim());
    return /(^|\.)webtoons\.com$/i.test(u.hostname);
  } catch {
    return false;
  }
}

async function fetchHtml(url) {
  _verifyWm();
  const res = await http.get(url);
  return {
    html: String(res.data || ''),
    finalUrl: res.request?.res?.responseUrl || url
  };
}

function parseWebtoonCards(sectionHtml = '') {
  const items = [];
  const liRegex = /<li>\s*<a\s+([^>]*data-title-no="(\d+)"[^>]*)>([\s\S]*?)<\/a>\s*<\/li>/gi;
  let m;
  while ((m = liRegex.exec(sectionHtml)) !== null) {
    const attrs = m[1];
    const titleNo = Number(m[2]);
    const body = m[3];

    const href = (attrs.match(/\bhref="([^"]+)"/i) || [])[1] || '';
    const url = toAbsoluteUrl(href);
    const webtoonTypeAttr = ((attrs.match(/\bdata-webtoon-type="([^"]+)"/i) || [])[1] || '').toUpperCase();
    const isCanvas = webtoonTypeAttr === 'CHALLENGE' || webtoonTypeAttr === 'CANVAS' || /\/canvas\//i.test(url);

    const title = stripTags((body.match(/<strong[^>]*class="[^"]*\btitle\b[^"]*"[^>]*>([\s\S]*?)<\/strong>/i) || [])[1] || '');
    const genre = stripTags((body.match(/<div[^>]*class="[^"]*\bgenre\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '');
    const author = stripTags((body.match(/<div[^>]*class="[^"]*\bauthor\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '');
    const metricRaw = (body.match(/<div[^>]*class="([^"]*\bview_count\b[^"]*)"[^>]*>([\s\S]*?)<\/div>/i) || []);
    const metricText = stripTags(metricRaw[2] || '');
    const metricType = /type_like/i.test(metricRaw[1] || '') ? 'likes' : 'views';
    const cover = decodeHtml((body.match(/<img[^>]+src="([^"]+)"/i) || [])[1] || '');

    const rankMatch = body.match(/ranking_number_(\d+)/i) || body.match(/<div[^>]*class="[^"]*ranking_text[^"]*"[^>]*>[\s\S]*?(\d+)/i);
    const rank = rankMatch ? Number(rankMatch[1]) : null;
    const isUp = /badge_up/i.test(body);
    const isNew = /badge_new/i.test(body);

    const item = {
      titleNo,
      title,
      type: isCanvas ? 'canvas' : 'original',
      genre,
      author,
      cover,
      url,
      metric: metricText,
      metricType,
      isUp,
      isNew
    };
    if (rank !== null) item.rank = rank;
    items.push(item);
  }
  return items;
}

// ============ CORE SCRAPERS ============

export async function getOriginals(dayOrOpts = 'today', extraOpts = {}) {
  const opts = typeof dayOrOpts === 'object' && dayOrOpts !== null
    ? dayOrOpts
    : { day: dayOrOpts, ...extraOpts };

  const lang = normalizeLang(opts.lang);
  const sortOrder = normalizeSortOrder(opts.sortOrder || opts.sort);
  const rawDay = String(opts.day || 'today').trim().toLowerCase();
  const mappedDay = DAY_MAP[rawDay] || '';

  const endpoint = mappedDay
    ? `${BASE_URL}/${lang}/originals/${mappedDay}?sortOrder=${sortOrder}`
    : `${BASE_URL}/${lang}/originals?sortOrder=${sortOrder}`;

  const { html, finalUrl } = await fetchHtml(endpoint);
  const activeDay = (html.match(/data-selected-schedule="([^"]+)"/i) || [])[1]?.toLowerCase() || mappedDay || 'today';
  const items = parseWebtoonCards(html);

  return {
    lang,
    day: activeDay,
    sortOrder,
    url: finalUrl,
    total: items.length,
    items
  };
}

export async function getRanking(typeOrOpts = 'popular', extraOpts = {}) {
  const opts = typeof typeOrOpts === 'object' && typeOrOpts !== null
    ? typeOrOpts
    : { type: typeOrOpts, ...extraOpts };

  const lang = normalizeLang(opts.lang);
  const rawType = String(opts.type || 'popular').trim().toLowerCase();
  const type = RANKING_TYPES.has(rawType) ? rawType : 'popular';

  const { html, finalUrl } = await fetchHtml(`${BASE_URL}/${lang}/ranking/${type}`);
  const items = parseWebtoonCards(html);

  return {
    lang,
    type,
    url: finalUrl,
    total: items.length,
    items
  };
}

export async function getPopular(opts = {}) {
  return getRanking({ ...opts, type: 'popular' });
}

export async function getTrending(opts = {}) {
  return getRanking({ ...opts, type: 'trending' });
}

export async function getGenres(opts = {}) {
  const lang = normalizeLang(opts.lang);
  const { html } = await fetchHtml(`${BASE_URL}/${lang}/genres`);

  const genres = [];
  const seen = new Set();
  const tabRe = /<a\s+([^>]*class="[^"]*snb_tab[^"]*"[^>]*data-genre="([^"]+)"[^>]*)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = tabRe.exec(html)) !== null) {
    const attrs = m[1];
    const code = m[2].trim();
    const name = stripTags(m[3]);
    const url = toAbsoluteUrl((attrs.match(/\bhref="([^"]+)"/i) || [])[1] || '');
    const slug = (url.match(/\/genres\/([^/?#]+)/i) || [])[1] || code.toLowerCase();
    if (seen.has(slug)) continue;
    seen.add(slug);
    genres.push({ code, slug, name, url });
  }

  return {
    lang,
    total: genres.length,
    genres
  };
}

export async function getByGenre(genreSlug, opts = {}) {
  const slug = String(genreSlug || '').trim().toLowerCase().replace(/\s+/g, '_');
  if (!slug) throw new Error('Slug genre tidak boleh kosong');

  const lang = normalizeLang(opts.lang);
  const sortOrder = normalizeSortOrder(opts.sortOrder || opts.sort);
  const { html, finalUrl } = await fetchHtml(`${BASE_URL}/${lang}/genres/${encodeURIComponent(slug)}?sortOrder=${sortOrder}`);
  const items = parseWebtoonCards(html);

  return {
    lang,
    genre: slug,
    sortOrder,
    url: finalUrl,
    total: items.length,
    items
  };
}

export async function searchWebtoon(query, opts = {}) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Query pencarian tidak boleh kosong');

  const lang = normalizeLang(opts.lang);
  const { html, finalUrl } = await fetchHtml(`${BASE_URL}/${lang}/search?keyword=${encodeURIComponent(q)}`);

  const allItems = parseWebtoonCards(html);
  const originals = allItems.filter((item) => item.type === 'original');
  const canvas = allItems.filter((item) => item.type === 'canvas');

  return {
    query: q,
    lang,
    url: finalUrl,
    totalOriginals: originals.length,
    totalCanvas: canvas.length,
    total: allItems.length,
    originals,
    canvas,
    items: allItems
  };
}

async function resolveListPage(titleNoOrUrl, opts = {}) {
  const raw = String(titleNoOrUrl ?? '').trim();
  if (!raw) throw new Error('Title ID atau URL Webtoon tidak boleh kosong');

  const lang = normalizeLang(opts.lang);
  const page = Math.max(1, parseInt(opts.page, 10) || 1);
  const sort = String(opts.sort || '').trim().toLowerCase();
  const wantSort = sort === 'oldest' ? 'oldest' : '';

  const applyParams = (baseListUrl) => {
    const u = new URL(baseListUrl);
    u.searchParams.set('page', String(page));
    if (wantSort) u.searchParams.set('sort', wantSort);
    else u.searchParams.delete('sort');
    return u.toString();
  };

  if (/^https?:\/\//i.test(raw)) {
    if (!isWebtoonUrl(raw)) throw new Error('Link harus dari domain webtoons.com');
    const target = (page > 1 || wantSort) ? applyParams(raw) : raw;
    return fetchHtml(target);
  }

  const titleNo = raw.replace(/\D/g, '');
  if (!titleNo) throw new Error('Title ID Webtoon tidak valid');

  const tryUrls = opts.type === 'canvas'
    ? [`${BASE_URL}/${lang}/canvas/x/list?title_no=${titleNo}`, `${BASE_URL}/${lang}/x/x/list?title_no=${titleNo}`]
    : [`${BASE_URL}/${lang}/x/x/list?title_no=${titleNo}`, `${BASE_URL}/${lang}/canvas/x/list?title_no=${titleNo}`];

  let resolved = null;
  let lastErr;
  for (const url of tryUrls) {
    try {
      resolved = await fetchHtml(url);
      break;
    } catch (err) {
      lastErr = err;
    }
  }
  if (!resolved) throw lastErr || new Error('Webtoon tidak ditemukan');

  // Redirect dari /x/x/list menghilangkan query page & sort, jadi fetch ulang ke URL kanonik bila diminta.
  if (page > 1 || wantSort) {
    return fetchHtml(applyParams(resolved.finalUrl));
  }
  return resolved;
}

export async function getDetail(titleNoOrUrl, opts = {}) {
  const { html, finalUrl } = await resolveListPage(titleNoOrUrl, opts);
  const u = new URL(finalUrl);
  const titleNo = Number(u.searchParams.get('title_no') || 0) || null;
  const page = Math.max(1, parseInt(u.searchParams.get('page') || opts.page, 10) || 1);
  const isCanvas = /\/canvas\//i.test(u.pathname) || /detail_header\s+challenge/i.test(html);

  const headerBlock = (html.match(/<div[^>]*class="[^"]*detail_header[^"]*"[^>]*>([\s\S]*?)<div[^>]*class="[^"]*detail_body/i) || [])[1] || html;
  const asideBlock = (html.match(/id="_asideDetail"[^>]*>([\s\S]*?)<\/div>\s*<\/div>/i) || [])[1] || html;

  const title = stripTags(
    (headerBlock.match(/<h[1-3][^>]*class="[^"]*\bsubj\b[^"]*"[^>]*>([\s\S]*?)<\/h[1-3]>/i) || [])[1]
    || (html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i) || [])[1]
    || ''
  );
  const genre = stripTags((headerBlock.match(/<(?:h2|p)[^>]*class="[^"]*\bgenre\b[^"]*"[^>]*>([\s\S]*?)<\/(?:h2|p)>/i) || [])[1] || '');
  const authorRaw = (headerBlock.match(/<div[^>]*class="[^"]*author_area[^"]*"[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '';
  const author = stripTags(authorRaw.replace(/<button[\s\S]*?<\/button>/gi, '')).replace(/\s*\n\s*/g, ', ');

  const cover = decodeHtml(
    (html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i) || [])[1]
    || (headerBlock.match(/<span[^>]*class="thmb"[^>]*>[\s\S]*?<img[^>]+src="([^"]+)"/i) || [])[1]
    || ''
  );

  const views = stripTags((asideBlock.match(/ico_view[\s\S]*?<em[^>]*class="cnt"[^>]*>([\s\S]*?)<\/em>/i) || [])[1] || '');
  const subscribers = stripTags((asideBlock.match(/ico_subscribe[\s\S]*?<em[^>]*class="cnt"[^>]*>([\s\S]*?)<\/em>/i) || [])[1] || '');
  const schedule = stripTags((asideBlock.match(/<p[^>]*class="[^"]*day_info[^"]*"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '').replace(/^UP\s*/i, '');
  const summary = stripTags(
    (asideBlock.match(/<p[^>]*class="[^"]*\bsummary\b[^"]*"[^>]*>([\s\S]*?)<\/p>/i) || [])[1]
    || (html.match(/<meta[^>]+name="description"[^>]+content="([^"]+)"/i) || [])[1]
    || ''
  );
  const firstEpisodeUrl = toAbsoluteUrl((asideBlock.match(/<a[^>]+href="([^"]+)"[^>]+id="_btnEpisode"/i) || [])[1] || '');

  const episodes = [];
  const epRe = /<li[^>]*class="[^"]*_episodeItem[^"]*"[^>]*data-episode-no="(\d+)"[^>]*>([\s\S]*?)<\/li>/gi;
  let m;
  while ((m = epRe.exec(html)) !== null) {
    const episodeNo = Number(m[1]);
    const block = m[2];
    const epUrl = toAbsoluteUrl((block.match(/<a[^>]+href="([^"]+)"/i) || [])[1] || '');
    const thumbnail = decodeHtml((block.match(/<img[^>]+src="([^"]+)"/i) || [])[1] || '');
    const epTitle = stripTags((block.match(/<span[^>]*class="subj"[^>]*>[\s\S]*?<span[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');
    const date = stripTags((block.match(/<span[^>]*class="date"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '');
    const likes = stripTags((block.match(/<span[^>]*class="[^"]*like_area[^"]*"[^>]*>([\s\S]*?)<\/span>/i) || [])[1] || '').replace(/^like\s*/i, '');
    const hasBgm = /ico_bgm/i.test(block);
    episodes.push({ episodeNo, title: epTitle, date, likes, hasBgm, thumbnail, url: epUrl });
  }

  const epCountMatch = html.match(/<span[^>]*class="episode_count"[^>]*>([\s\S]*?)<\/span>/i);
  const totalEpisodes = epCountMatch ? Number(stripTags(epCountMatch[1]).replace(/\D/g, '')) || episodes.length : episodes.length;

  const paginateBlock = (html.match(/<div[^>]*class="paginate"[^>]*>([\s\S]*?)<\/div>/i) || [])[1] || '';
  const hasNextPage = /pg_next/i.test(paginateBlock) && !/pg_next\s+off/i.test(paginateBlock);
  const pageNums = [...paginateBlock.matchAll(/<span>(\d+)<\/span>/g)].map((x) => Number(x[1]));
  const maxVisiblePage = pageNums.length ? Math.max(...pageNums) : page;

  return {
    titleNo,
    title,
    type: isCanvas ? 'canvas' : 'original',
    genre,
    author,
    views,
    subscribers,
    schedule,
    summary,
    cover,
    url: finalUrl,
    firstEpisodeUrl,
    totalEpisodes,
    page,
    hasNextPage: hasNextPage || maxVisiblePage > page,
    episodes
  };
}

export async function getEpisode(episodeUrlOrTitleNo, episodeNoOrOpts = {}, extraOpts = {}) {
  const raw = String(episodeUrlOrTitleNo ?? '').trim();
  if (!raw) throw new Error('URL episode atau Title ID tidak boleh kosong');

  let targetUrl = '';
  let fallbackUrl = '';

  if (/^https?:\/\//i.test(raw)) {
    if (!isWebtoonUrl(raw)) throw new Error('Link harus dari domain webtoons.com');
    targetUrl = raw;
  } else {
    const titleNo = raw.replace(/\D/g, '');
    const opts = typeof episodeNoOrOpts === 'object' && episodeNoOrOpts !== null
      ? episodeNoOrOpts
      : { episodeNo: episodeNoOrOpts, ...extraOpts };
    const episodeNo = parseInt(opts.episodeNo, 10);
    if (!titleNo || !Number.isFinite(episodeNo) || episodeNo < 1) {
      throw new Error('Gunakan URL viewer atau (titleNo, episodeNo) yang valid');
    }
    const lang = normalizeLang(opts.lang);
    const origUrl = `${BASE_URL}/${lang}/x/x/x/viewer?title_no=${titleNo}&episode_no=${episodeNo}`;
    const canvasUrl = `${BASE_URL}/${lang}/canvas/x/x/viewer?title_no=${titleNo}&episode_no=${episodeNo}`;
    targetUrl = opts.type === 'canvas' ? canvasUrl : origUrl;
    fallbackUrl = opts.type === 'canvas' ? origUrl : canvasUrl;
  }

  let fetched;
  try {
    fetched = await fetchHtml(targetUrl);
  } catch (err) {
    if (!fallbackUrl) throw err;
    fetched = await fetchHtml(fallbackUrl);
  }

  const { html, finalUrl } = fetched;
  const u = new URL(finalUrl);
  const titleNo = Number(u.searchParams.get('title_no') || 0) || null;
  const episodeNo = Number(u.searchParams.get('episode_no') || 0) || null;

  const seriesLinkMatch = html.match(/<div[^>]*class="subj_info"[^>]*>[\s\S]*?<a[^>]+href="([^"]+)"[^>]*class="subj"[^>]*>([\s\S]*?)<\/a>/i);
  const seriesUrl = toAbsoluteUrl(seriesLinkMatch?.[1] || '');
  const title = stripTags(seriesLinkMatch?.[2] || '');
  const episodeTitle = stripTags((html.match(/<h1[^>]*class="subj_episode"[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || '');

  const prevEpisodeUrl = toAbsoluteUrl((html.match(/<a[^>]+href="([^"]+)"[^>]+class="[^"]*pg_prev[^"]*"/i) || [])[1] || '') || null;
  const nextEpisodeUrl = toAbsoluteUrl((html.match(/<a[^>]+href="([^"]+)"[^>]+class="[^"]*pg_next[^"]*"/i) || [])[1] || '') || null;

  const images = [];
  const imgRe = /<img[^>]+class="[^"]*\b_images\b[^"]*"[^>]*>/gi;
  let m;
  while ((m = imgRe.exec(html)) !== null) {
    const tag = m[0];
    const src = decodeHtml((tag.match(/\bdata-url="([^"]+)"/i) || tag.match(/\bsrc="([^"]+)"/i) || [])[1] || '');
    if (src) images.push(src);
  }

  return {
    titleNo,
    episodeNo,
    title,
    episodeTitle,
    url: finalUrl,
    seriesUrl,
    prevEpisodeUrl,
    nextEpisodeUrl,
    totalImages: images.length,
    // CDN webtoon-phinf.pstatic.net menolak 403 tanpa Referer webtoons.com.
    imageHeaders: {
      'User-Agent': USER_AGENT,
      'Referer': `${BASE_URL}/`
    },
    images
  };
}

export async function fetchImageBuffer(imageUrl) {
  _verifyWm();
  const target = String(imageUrl || '').trim();
  if (!/^https?:\/\//i.test(target)) throw new Error('URL gambar tidak valid');
  const res = await http.get(target, { responseType: 'arraybuffer' });
  return Buffer.from(res.data);
}

export default {
  meta,
  isWebtoonUrl,
  getOriginals,
  getRanking,
  getPopular,
  getTrending,
  getGenres,
  getByGenre,
  search: searchWebtoon,
  searchWebtoon,
  getDetail,
  getEpisode,
  fetchImageBuffer
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node scrape/webtoon.js originals today
//   node scrape/webtoon.js originals monday
//   node scrape/webtoon.js popular
//   node scrape/webtoon.js trending
//   node scrape/webtoon.js ranking canvas
//   node scrape/webtoon.js genres
//   node scrape/webtoon.js genre action
//   node scrape/webtoon.js search lookism
//   node scrape/webtoon.js detail 532 1
//   node scrape/webtoon.js episode 532 1
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'popular', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'originals' || cmd === 'schedule') data = await getOriginals(args[0] || 'today', { sortOrder: args[1] });
    else if (cmd === 'trending') data = await getTrending();
    else if (cmd === 'ranking') data = await getRanking(args[0] || 'popular');
    else if (cmd === 'genres') data = await getGenres();
    else if (cmd === 'genre') data = await getByGenre(args[0], { sortOrder: args[1] });
    else if (cmd === 'search') data = await searchWebtoon(input);
    else if (cmd === 'detail') data = await getDetail(args[0], { page: args[1] || 1, sort: args[2] || '' });
    else if (cmd === 'episode' || cmd === 'chapter') data = await getEpisode(args[0], args[1]);
    else data = await getPopular();
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[webtoon]', err?.message || err);
    process.exit(1);
  });
}
