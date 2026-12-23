/**
 * Sumber      : https://whatsapp.com/channel/0029Vb9noMi1dAwBYFjvAx26
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/xnxx.js
// Standalone scraper xnxx.com: best, hits, today, search, tags, detail (MP4/HLS/subtitles/related), random

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'xnxx',
  description: 'Scraper video best, hits, pilihan hari ini, pencarian, tag, detail (MP4/HLS), dan random dari xnxx.com',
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

const _ORIGIN = _unlockOrigin('b0e7e21254962f9b0996c2e22ffcbf9725f552b1');
const BASE_URL = _ORIGIN.value;
const HTTP_TIMEOUT = 25000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIGIN.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

export const SORT_MAP = {
  best: { path: '/best', label: 'BEST', dynamicMonth: true },
  top: { path: '/best', label: 'BEST', dynamicMonth: true },
  toprated: { path: '/best', label: 'BEST', dynamicMonth: true },
  hits: { path: '/hits', label: 'HITS / POPULAR', dynamicMonth: false },
  hot: { path: '/hits', label: 'HITS / POPULAR', dynamicMonth: false },
  popular: { path: '/hits', label: 'HITS / POPULAR', dynamicMonth: false },
  trending: { path: '/hits', label: 'HITS / POPULAR', dynamicMonth: false },
  today: { path: '/todays-selection', label: 'TODAYS SELECTION', dynamicMonth: false },
  todays: { path: '/todays-selection', label: 'TODAYS SELECTION', dynamicMonth: false },
  latest: { path: '/todays-selection', label: 'TODAYS SELECTION', dynamicMonth: false },
  new: { path: '/todays-selection', label: 'TODAYS SELECTION', dynamicMonth: false },
  featured: { path: '/todays-selection', label: 'TODAYS SELECTION', dynamicMonth: false },
  home: { path: '/todays-selection', label: 'TODAYS SELECTION', dynamicMonth: false }
};

export const SEARCH_SORT_MAP = {
  relevance: '',
  default: '',
  hits: 'hits',
  popular: 'hits',
  views: 'hits',
  month: 'month',
  week: 'week',
  year: 'year'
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
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function toAbsoluteUrl(raw = '') {
  const s = decodeHtml(String(raw || '').trim()).replace(/\\\//g, '/');
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('//')) return `https:${s}`;
  if (s.startsWith('/')) return `${BASE_URL}${s}`;
  return `${BASE_URL}/${s}`;
}

function parseIsoDurationToSeconds(iso = '') {
  const m = String(iso).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return 0;
  const h = parseInt(m[1] || '0', 10);
  const min = parseInt(m[2] || '0', 10);
  const sec = parseInt(m[3] || '0', 10);
  return h * 3600 + min * 60 + sec;
}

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

function unescapeJsSingleQuote(str = '') {
  return String(str)
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\\//g, '/')
    .replace(/\\\\/g, '\\');
}

export function isXnxxUrl(rawUrl = '') {
  try {
    const u = new URL(String(rawUrl).trim());
    return /(^|\.)xnxx[0-9]*\.(com|tv|es|net)$/i.test(u.hostname);
  } catch {
    return false;
  }
}

export function extractVideoId(urlOrId = '') {
  const raw = String(urlOrId || '').trim();
  if (!raw) return '';
  const mPath = raw.match(/\/video-([a-z0-9]+)/i);
  if (mPath) return mPath[1];
  const mPref = raw.match(/^video-([a-z0-9]+)$/i);
  if (mPref) return mPref[1];
  if (/^[a-z0-9]{5,14}$/i.test(raw)) return raw;
  return '';
}

// ============ LISTING PARSER ============

function parseV3Cards(html = '', seen = new Set()) {
  const results = [];
  const blockRegex = /<div\s+id="video_([a-z0-9]+)"[^>]*class="[^"]*thumb-block[^"]*"[^>]*>([\s\S]*?)<script>xv\.thumbs\.prepareVideo\(/gi;
  let m;

  while ((m = blockRegex.exec(html)) !== null) {
    const eid = m[1];
    const block = m[2];
    if (!eid || seen.has(eid)) continue;

    const hrefMatch = block.match(/<div class="thumb"><a[^>]+href="([^"]+)"/i)
      || block.match(/<a[^>]+href="(\/video-[^"]+)"/i);
    if (!hrefMatch) continue;

    const url = toAbsoluteUrl(hrefMatch[1]);
    seen.add(eid);

    const thumbMatch = block.match(/data-src="([^"]+)"/i)
      || block.match(/<img[^>]+src="([^"]+)"/i);
    const previewMatch = block.match(/data-pvv="([^"]+)"/i);
    const numericIdMatch = block.match(/data-videoid="(\d+)"/i);

    const uploaderLinkMatch = block.match(/<div class="uploader">[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>[\s\S]*?<span class="name">([\s\S]*?)<\/span>/i);
    const uploader = uploaderLinkMatch ? stripTags(uploaderLinkMatch[2]) : '';
    const uploaderUrl = uploaderLinkMatch ? toAbsoluteUrl(uploaderLinkMatch[1]) : '';

    const titleAttrMatch = block.match(/<div class="thumb-under">[\s\S]*?<a[^>]+title="([^"]+)"/i);
    const titleTextMatch = block.match(/<div class="thumb-under">[\s\S]*?<p>\s*<a[^>]*>([\s\S]*?)<\/a>/i);
    const title = decodeHtml((titleAttrMatch?.[1] || stripTags(titleTextMatch?.[1] || '') || '').trim());

    const metaBlock = (block.match(/<p class="metadata">([\s\S]*?)<\/p>/i) || [])[1] || '';
    const viewsMatch = metaBlock.match(/<span class="right">\s*([\d.,]+[kKmMbB]?)\s*<span class="icon-f icf-eye"/i);
    const ratingMatch = metaBlock.match(/icf-eye"><\/span>\s*<span class="superfluous">([\d.]+%)<\/span>/i)
      || metaBlock.match(/(\d+(?:\.\d+)?%)/);
    const qualityMatch = metaBlock.match(/<span class="video-hd">[\s\S]*?(\d{3,4}p|4K|HD)/i);

    const metaWithoutRight = metaBlock
      .replace(/<span class="right">[\s\S]*?<\/span>\s*<\/span>/i, '')
      .replace(/<span class="video-hd">[\s\S]*?<\/span>/i, '');
    const durMatch = stripTags(metaWithoutRight).match(/(\d+\s*(?:h|hr|hrs|min|sec|m|s)(?:\s*\d+\s*(?:min|sec|m|s))?)/i);

    results.push({
      id: eid,
      numericId: numericIdMatch ? Number(numericIdMatch[1]) : null,
      title,
      url,
      thumbnail: thumbMatch ? toAbsoluteUrl(thumbMatch[1]) : '',
      preview: previewMatch ? toAbsoluteUrl(previewMatch[1]) : '',
      duration: durMatch ? durMatch[1].replace(/\s+/g, '') : '',
      quality: qualityMatch ? qualityMatch[1].trim() : '',
      views: viewsMatch ? viewsMatch[1].trim() : '',
      rating: ratingMatch ? ratingMatch[1].trim() : '',
      uploader,
      uploaderUrl
    });
  }

  return results;
}

function parseV4Cards(html = '', seen = new Set()) {
  const results = [];
  const starts = [...html.matchAll(/<div\s+id="video-thumb-([a-z0-9]+)"[^>]*class="[^"]*thumb-block[^"]*"[^>]*>/gi)];

  for (let i = 0; i < starts.length; i++) {
    const eid = starts[i][1];
    if (!eid || seen.has(eid)) continue;

    const startIdx = starts[i].index;
    const endIdx = i + 1 < starts.length ? starts[i + 1].index : Math.min(html.length, startIdx + 4000);
    const block = html.slice(startIdx, endIdx);

    let dataVideo = null;
    const dvMatch = block.match(/data-video='([^']+)'/i);
    if (dvMatch) {
      try { dataVideo = JSON.parse(decodeHtml(dvMatch[1])); } catch {}
    }

    const hrefMatch = block.match(/<a[^>]+class="thumb-link"[^>]+href="([^"]+)"/i)
      || block.match(/<a[^>]+href="(\/video-[^"]+)"/i);
    if (!hrefMatch) continue;

    seen.add(eid);
    const url = toAbsoluteUrl(hrefMatch[1]);

    const thumbMatch = block.match(/<img[^>]+data-src="([^"]+)"/i)
      || block.match(/<source[^>]+data-srcset="([^"]+\.jpg)"/i);
    const preview = dataVideo?.previewVideo ? toAbsoluteUrl(dataVideo.previewVideo) : '';

    const uploaderMatch = block.match(/<div class="uploader">[\s\S]*?<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const uploader = uploaderMatch ? stripTags(uploaderMatch[2]) : '';
    const uploaderUrl = uploaderMatch ? toAbsoluteUrl(uploaderMatch[1]) : '';

    const titleAttrMatch = block.match(/<a[^>]+class="title"[^>]+title="([^"]+)"/i);
    const titleTextMatch = block.match(/<a[^>]+class="title"[^>]*>([\s\S]*?)<\/a>/i);
    const title = decodeHtml((titleAttrMatch?.[1] || stripTags(titleTextMatch?.[1] || '') || '').trim());

    const metaBlock = (block.match(/<div class="metadata">([\s\S]*?)<\/div>/i) || [])[1] || '';
    const leftBlock = (metaBlock.match(/<span class="left">([\s\S]*?)<\/span>\s*<span class="right"/i) || [])[1]
      || (metaBlock.match(/<span class="left">([\s\S]*?)<\/span>/i) || [])[1]
      || '';
    const rightBlock = (metaBlock.match(/<span class="right">([\s\S]*?)<\/span>\s*$/i) || [])[1]
      || (metaBlock.match(/<span class="right">([\s\S]*?)<\/div>/i) || [])[1]
      || metaBlock;

    const qualityMatch = metaBlock.match(/<span class="video-hd">[\s\S]*?(\d{3,4}p|4K|HD)/i);
    const durClean = stripTags(leftBlock.replace(/<span class="video-hd">[\s\S]*?<\/span>/i, ''));
    const durMatch = durClean.match(/(\d+\s*(?:h|hr|hrs|min|sec|m|s)(?:\s*\d+\s*(?:min|sec|m|s))?)/i);

    const viewsMatch = rightBlock.match(/([\d.,]+[kKmMbB]?)\s*<span class="icon-f icf-eye"/i);
    const ratingMatch = rightBlock.match(/icf-eye"><\/span>\s*<span class="superfluous">([\d.]+%)<\/span>/i)
      || rightBlock.match(/(\d+(?:\.\d+)?%)/);

    results.push({
      id: eid,
      numericId: null,
      title,
      url,
      thumbnail: thumbMatch ? toAbsoluteUrl(thumbMatch[1]) : '',
      preview,
      duration: durMatch ? durMatch[1].replace(/\s+/g, '') : '',
      quality: qualityMatch ? qualityMatch[1].trim() : '',
      views: viewsMatch ? viewsMatch[1].trim() : '',
      rating: ratingMatch ? ratingMatch[1].trim() : '',
      uploader,
      uploaderUrl
    });
  }

  return results;
}

function parseVideoList(html = '') {
  const seen = new Set();
  const v4 = parseV4Cards(html, seen);
  const v3 = parseV3Cards(html, seen);
  return v4.length >= v3.length ? [...v4, ...v3] : [...v3, ...v4];
}

function parseMaxPage(html = '') {
  const pagMatch = html.match(/<div class="pagination[^>]*>([\s\S]*?)<\/div>/i);
  if (!pagMatch) return 1;
  const nums = [...pagMatch[1].matchAll(/>(\d+)<\/a>/g)]
    .map((x) => parseInt(x[1], 10))
    .filter((n) => Number.isFinite(n));
  return nums.length ? Math.max(...nums) : 1;
}

// ============ DETAIL PARSER ============

function extractPlayerSetter(html, fnName) {
  const re = new RegExp(`html5player\\.${fnName}\\(\\s*'((?:\\\\'|[^'])*)'\\s*\\)`, 'i');
  const m = html.match(re);
  return m ? unescapeJsSingleQuote(m[1]) : '';
}

function extractSubtitles(html = '') {
  const m = html.match(/html5player\.setSubtitles\(\s*'[^']*'\s*,\s*(\[[\s\S]*?\])\s*\)/i);
  if (!m) return [];
  try {
    const arr = JSON.parse(m[1]);
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((s) => s && s.f)
      .map((s) => ({
        lang: String(s.l || '').trim(),
        name: String(s.n || '').trim(),
        nativeName: String(s.t || '').trim(),
        url: toAbsoluteUrl(s.f)
      }));
  } catch {
    return [];
  }
}

function extractRelated(html = '') {
  const m = html.match(/var\s+video_related\s*=\s*(\[[\s\S]*?\]);/);
  if (!m) return [];
  try {
    const arr = JSON.parse(m[1]);
    if (!Array.isArray(arr)) return [];
    return arr.slice(0, 24).map((v) => ({
      id: String(v.eid || ''),
      numericId: Number(v.id) || null,
      title: decodeHtml(String(v.tf || v.t || '').trim()),
      url: toAbsoluteUrl(v.u || ''),
      thumbnail: toAbsoluteUrl(v.il || v.i || ''),
      preview: toAbsoluteUrl(v.ipu || ''),
      duration: String(v.d || '').trim(),
      views: String(v.n || '').trim(),
      rating: String(v.r || '').trim(),
      uploader: decodeHtml(String(v.pn || v.p || '').trim()),
      uploaderUrl: v.pu ? toAbsoluteUrl(v.pu) : ''
    }));
  } catch {
    return [];
  }
}

function parseDetailResponse(res, fallbackUrl) {
  const html = String(res?.data || '');
  const finalUrl = res?.request?.res?.responseUrl || fallbackUrl;

  let jsonLd = null;
  const ldMatches = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
  for (const lm of ldMatches) {
    try {
      const parsed = JSON.parse(lm[1].trim());
      if (parsed && parsed['@type'] === 'VideoObject') {
        jsonLd = parsed;
        break;
      }
    } catch {}
  }

  const encodedId = extractPlayerSetter(html, 'setEncodedIdVideo') || extractVideoId(finalUrl);
  const titleFromPlayer = decodeHtml(extractPlayerSetter(html, 'setVideoTitle'));
  const titleFromHtml = stripTags((html.match(/<div class="video-title">\s*<strong>([\s\S]*?)<\/strong>/i) || [])[1] || '');
  const title = titleFromPlayer || decodeHtml(jsonLd?.name || '') || titleFromHtml;

  const videoUrlPath = extractPlayerSetter(html, 'setVideoURL');
  const url = videoUrlPath ? toAbsoluteUrl(videoUrlPath) : finalUrl;

  const low = extractPlayerSetter(html, 'setVideoUrlLow');
  const high = extractPlayerSetter(html, 'setVideoUrlHigh') || (jsonLd?.contentUrl || '');
  const hls = extractPlayerSetter(html, 'setVideoHLS');

  const thumbnail = extractPlayerSetter(html, 'setThumbUrl')
    || (Array.isArray(jsonLd?.thumbnailUrl) ? jsonLd.thumbnailUrl[0] : jsonLd?.thumbnailUrl)
    || '';
  const thumbnail169 = extractPlayerSetter(html, 'setThumbUrl169') || thumbnail;
  const thumbSlide = extractPlayerSetter(html, 'setThumbSlide');

  const uploader = decodeHtml(extractPlayerSetter(html, 'setUploaderName'));
  const uploaderUrlMatch = html.match(/<a[^>]+href="(\/(?:profiles|pornstar|porn-maker|channels)\/[^"]+)"[^>]*class="[^"]*main-uploader/i)
    || html.match(/<div class="video-uploader">[\s\S]*?<a[^>]+href="([^"]+)"/i);
  const uploaderUrl = uploaderUrlMatch ? toAbsoluteUrl(uploaderUrlMatch[1]) : '';

  const descHtml = (html.match(/<p class="metadata-row video-description">([\s\S]*?)<\/p>/i) || [])[1] || '';
  const description = stripTags(descHtml) || decodeHtml(jsonLd?.description || '');

  const metaSpan = (html.match(/<div class="video-title-container">[\s\S]*?<span class="metadata">([\s\S]*?)<\/span>\s*<\/div>/i) || [])[1] || '';
  const qualityMatch = metaSpan.match(/(\d{3,4}p|4K|HD)/i);
  const viewsFromHtml = (metaSpan.match(/-\s*([\d,]+)\s*<span class="icon-f icf-eye"/i) || [])[1] || '';
  const viewsCount = Number(jsonLd?.interactionStatistic?.userInteractionCount)
    || (viewsFromHtml ? parseInt(viewsFromHtml.replace(/,/g, ''), 10) : 0)
    || null;
  const views = viewsCount ? formatCount(viewsCount) : viewsFromHtml;

  const durationSeconds = parseIsoDurationToSeconds(jsonLd?.duration || '') || null;
  const durFallback = (stripTags(metaSpan).match(/^(\d+\s*(?:h|min|sec)(?:\s*\d+\s*(?:min|sec))?)/i) || [])[1] || '';
  const duration = durationSeconds ? formatSeconds(durationSeconds) : durFallback;

  const ratingMatch = html.match(/<span class="rating-box value">([\d.]+%)<\/span>/i);
  const likesMatch = html.match(/vote-action-good[\s\S]*?<span class="value">([\d,]+)<\/span>/i);
  const dislikesMatch = html.match(/vote-action-bad[\s\S]*?<span class="value">([\d,]+)<\/span>/i);
  const commentsMatch = html.match(/nb-video-comments">([\d,]+)<\/span>/i);
  const numericIdMatch = html.match(/"id"\s*:\s*(\d+)\s*,\s*"issfw"/i);

  const tagsBlock = (html.match(/<div class="metadata-row video-tags">([\s\S]*?)<\/div>/i) || [])[1] || '';
  const tags = [...tagsBlock.matchAll(/<a[^>]+class="is-keyword"[^>]*>([\s\S]*?)<\/a>/gi)]
    .map((x) => stripTags(x[1]))
    .filter(Boolean);

  const streams = [];
  if (high) streams.push({ quality: 'high', format: 'mp4', url: high });
  if (low) streams.push({ quality: 'low', format: 'mp4', url: low });
  if (hls) streams.push({ quality: 'hls', format: 'hls', url: hls });

  if (!title && !streams.length) {
    throw new Error('Gagal mem-parsing detail video XNXX (video mungkin dihapus atau tidak ditemukan)');
  }

  return {
    id: encodedId,
    numericId: numericIdMatch ? Number(numericIdMatch[1]) : null,
    title,
    url,
    description,
    uploader,
    uploaderUrl,
    duration,
    durationSeconds,
    quality: qualityMatch ? qualityMatch[1].trim() : '',
    views,
    viewsCount,
    rating: ratingMatch ? ratingMatch[1].trim() : '',
    likes: likesMatch ? parseInt(likesMatch[1].replace(/,/g, ''), 10) : null,
    dislikes: dislikesMatch ? parseInt(dislikesMatch[1].replace(/,/g, ''), 10) : null,
    comments: commentsMatch ? parseInt(commentsMatch[1].replace(/,/g, ''), 10) : null,
    uploadDate: jsonLd?.uploadDate || '',
    thumbnail,
    thumbnail169,
    thumbSlide,
    tags,
    files: { low, high, hls },
    streams,
    subtitles: extractSubtitles(html),
    related: extractRelated(html)
  };
}

// ============ PUBLIC API ============

export async function getVideos(sort = 'best', page = 1) {
  _verifyWm();
  const key = String(sort || 'best').toLowerCase().trim();
  const cfg = SORT_MAP[key] || SORT_MAP.best;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  let targetUrl = `${BASE_URL}${cfg.path}`;
  let res;

  if (cfg.dynamicMonth && pageNum > 1) {
    const initRes = await http.get(targetUrl);
    const resolvedBase = (initRes?.request?.res?.responseUrl || targetUrl).replace(/\/+$/, '');
    targetUrl = `${resolvedBase}/${pageNum - 1}`;
    res = await http.get(targetUrl);
  } else {
    if (pageNum > 1 && cfg.path !== '/todays-selection') {
      targetUrl = `${BASE_URL}${cfg.path}/${pageNum - 1}`;
    }
    res = await http.get(targetUrl);
  }

  const finalUrl = res?.request?.res?.responseUrl || targetUrl;
  const html = String(res?.data || '');
  const results = parseVideoList(html);

  return {
    sort: key,
    label: cfg.label,
    page: pageNum,
    maxPage: parseMaxPage(html),
    url: finalUrl,
    results
  };
}

export async function getBest(page = 1) {
  return getVideos('best', page);
}

export async function getHits(page = 1) {
  return getVideos('hits', page);
}

export async function getToday() {
  return getVideos('today', 1);
}

export async function getLatest(page = 1) {
  return getVideos('latest', page);
}

export async function searchXnxx(query, page = 1, sort = 'relevance') {
  _verifyWm();
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian tidak boleh kosong');

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const sortKey = String(sort || 'relevance').toLowerCase().trim();
  const sortSeg = SEARCH_SORT_MAP[sortKey] || '';
  const slug = encodeURIComponent(q.replace(/\s+/g, '+'));

  const parts = [`${BASE_URL}/search`];
  if (sortSeg) parts.push(sortSeg);
  parts.push(slug);
  if (pageNum > 1) parts.push(String(pageNum - 1));

  const url = parts.join('/');
  const res = await http.get(url);
  const html = String(res?.data || '');
  const results = parseVideoList(html);

  return {
    query: q,
    sort: sortSeg || 'relevance',
    page: pageNum,
    maxPage: parseMaxPage(html),
    url: res?.request?.res?.responseUrl || url,
    results
  };
}

export async function getTags(limit = 100) {
  _verifyWm();
  const maxItems = Math.max(1, Math.min(2000, parseInt(limit, 10) || 100));
  const url = `${BASE_URL}/tags`;
  const { data: html } = await http.get(url);

  const tags = [];
  const seen = new Set();
  const re = /<a[^>]+href="(\/search\/[^"]+)"[^>]*>([^<]+)<\/a>/gi;
  let m;

  while ((m = re.exec(html)) !== null) {
    const href = m[1];
    const name = decodeHtml(m[2]).trim();
    if (!name || seen.has(href)) continue;
    seen.add(href);
    const slug = href.replace(/^\/search\//i, '');
    tags.push({
      name,
      slug,
      url: toAbsoluteUrl(href)
    });
    if (tags.length >= maxItems) break;
  }

  return {
    url,
    total: tags.length,
    results: tags
  };
}

export async function getDetail(urlOrId) {
  _verifyWm();
  const raw = String(urlOrId || '').trim();
  if (!raw) throw new Error('URL atau ID video XNXX tidak boleh kosong');

  let targetUrl = '';
  if (isXnxxUrl(raw)) {
    targetUrl = raw;
  } else if (raw.startsWith('/video-')) {
    targetUrl = toAbsoluteUrl(raw);
  } else {
    const id = extractVideoId(raw);
    if (!id) {
      throw new Error('Link harus dari xnxx.com atau berupa ID video yang valid');
    }
    targetUrl = `${BASE_URL}/video-${id}/_`;
  }

  const res = await http.get(targetUrl);
  return parseDetailResponse(res, targetUrl);
}

export async function getRandom(source = 'hits') {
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

export async function downloadVideo(urlOrId, { quality = 'high', outputPath = '' } = {}) {
  _verifyWm();
  const detail = await getDetail(urlOrId);
  const mp4s = (detail.streams || []).filter((s) => s.format === 'mp4' && s.url);
  if (!mp4s.length) {
    throw new Error('Direct MP4 tidak tersedia untuk video ini (hanya HLS stream)');
  }
  const reqQ = String(quality || 'high').trim().toLowerCase();
  const picked = mp4s.find((m) => m.quality.toLowerCase() === reqQ) || mp4s[0];
  const safeName = (detail.id || 'xnxx').replace(/[^a-z0-9_-]+/gi, '_');
  const dest = path.resolve(outputPath || `${safeName}_${picked.quality}.mp4`);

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
    quality: picked.quality,
    videoUrl: picked.url,
    detail
  };
}

export default {
  meta,
  SORT_MAP,
  SEARCH_SORT_MAP,
  isXnxxUrl,
  extractVideoId,
  getVideos,
  getBest,
  getHits,
  getToday,
  getLatest,
  search: searchXnxx,
  searchXnxx,
  getTags,
  getDetail,
  getRandom,
  download: downloadVideo,
  downloadVideo
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node xnxx.js best 1
//   node xnxx.js hits 1
//   node xnxx.js today
//   node xnxx.js search japanese
//   node xnxx.js tags 50
//   node xnxx.js detail <url / id>
//   node xnxx.js download <url / id> [high|low] [outputPath]
//   node xnxx.js random
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'best', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'search') data = await searchXnxx(input);
    else if (cmd === 'tags') data = await getTags(input || 50);
    else if (cmd === 'detail') data = await getDetail(input);
    else if (cmd === 'download' || cmd === 'dl') data = await downloadVideo(args[0], { quality: args[1] || 'high', outputPath: args[2] || '' });
    else if (cmd === 'random') data = await getRandom(input || 'hits');
    else data = await getVideos(cmd, input || 1);
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[xnxx]', err?.message || err);
    process.exit(1);
  });
}
