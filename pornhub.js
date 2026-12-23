/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/pornhub.js
// Standalone scraper pornhub.com: hot, latest, top, most viewed, search, detail (MP4/HLS), random

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'pornhub',
  description: 'Scraper video hot, terbaru, top, pencarian, detail (MP4/HLS), dan random dari pornhub.com',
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

const _ORIGIN = _unlockOrigin('50984eb91baad2d5c38d96816fb1afcea8d3d2799e327a');
const BASE_URL = _ORIGIN.value;
const HTTP_TIMEOUT = 25000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIGIN.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

export const SORT_MAP = {
  hot: { param: 'ht', label: 'HOT / TRENDING' },
  trending: { param: 'ht', label: 'HOT / TRENDING' },
  latest: { param: 'cm', label: 'TERBARU' },
  new: { param: 'cm', label: 'TERBARU' },
  newest: { param: 'cm', label: 'TERBARU' },
  terbaru: { param: 'cm', label: 'TERBARU' },
  top: { param: 'tr', label: 'TOP RATED' },
  toprated: { param: 'tr', label: 'TOP RATED' },
  mv: { param: 'mv', label: 'MOST VIEWED' },
  views: { param: 'mv', label: 'MOST VIEWED' },
  mostviewed: { param: 'mv', label: 'MOST VIEWED' },
  featured: { param: '', label: 'FEATURED' },
  home: { param: '', label: 'FEATURED' }
};

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cookie': 'accessAgeDisclaimerPH=1'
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

function formatIsoDuration(iso = '') {
  const m = String(iso).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return '';
  const h = parseInt(m[1] || '0', 10);
  const min = parseInt(m[2] || '0', 10);
  const sec = parseInt(m[3] || '0', 10);
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(min)}:${pad(sec)}` : `${min}:${pad(sec)}`;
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

export function isPornhubUrl(rawUrl = '') {
  try {
    const u = new URL(rawUrl);
    return (u.protocol === 'https:' || u.protocol === 'http:') && /(^|\.)pornhub\.(com|org)$/i.test(u.hostname);
  } catch {
    return false;
  }
}

export function extractViewkey(input = '') {
  const raw = String(input || '').trim();
  if (!raw) return '';
  if (isPornhubUrl(raw)) {
    try {
      const u = new URL(raw);
      const vk = u.searchParams.get('viewkey');
      if (vk) return vk.trim();
      const embedM = u.pathname.match(/\/embed\/([a-z0-9_-]+)/i);
      if (embedM) return embedM[1].trim();
    } catch {
      return '';
    }
    return '';
  }
  if (/^(?:ph)?[a-f0-9]{10,20}$/i.test(raw)) {
    return raw;
  }
  return '';
}

function extractCookieHeader(setCookieArr = []) {
  const pairs = ['accessAgeDisclaimerPH=1'];
  if (Array.isArray(setCookieArr)) {
    for (const c of setCookieArr) {
      const first = String(c).split(';')[0].trim();
      if (first && !first.startsWith('accessAgeDisclaimerPH=')) {
        pairs.push(first);
      }
    }
  }
  return pairs.join('; ');
}

// ============ PARSERS ============

function extractUlContainer(html = '', idName = '') {
  const src = String(html || '');
  const marker = `id="${idName}"`;
  const start = src.indexOf(marker);
  if (start === -1) return src;
  const end = src.indexOf('</ul>', start);
  return end !== -1 ? src.slice(start, end + 5) : src.slice(start, start + 350000);
}

function parseVideoList(containerHtml = '') {
  const src = String(containerHtml || '');
  const results = [];
  const seen = new Set();

  const liParts = src.split('<li');
  for (let i = 1; i < liParts.length; i++) {
    const chunk = liParts[i];
    const vkeyMatch = chunk.match(/data-video-vkey=["']([^"']+)["']/i);
    if (!vkeyMatch) continue;

    const viewkey = vkeyMatch[1].trim();
    if (!viewkey || seen.has(viewkey)) continue;
    seen.add(viewkey);

    const idMatch = chunk.match(/data-video-id=["'](\d+)["']/i);
    const id = idMatch ? idMatch[1] : '';

    const titleMatch =
      chunk.match(/class=["'][^"']*thumbnailTitle[^"']*["'][^>]*>([\s\S]*?)<\/a>/i) ||
      chunk.match(/<a[^>]+href=["']\/view_video\.php\?viewkey=[^"']+["'][^>]+title=["']([^"']+)["']/i);
    const title = titleMatch ? stripTags(titleMatch[1]) : '';
    if (!title) continue;

    const durMatch = chunk.match(/<var[^>]*class=["'][^"']*duration[^"']*["'][^>]*>([\s\S]*?)<\/var>/i);
    const duration = durMatch ? stripTags(durMatch[1]) : '';

    const viewsMatch = chunk.match(/class=["'][^"']*views[^"']*["'][^>]*>[\s\S]*?<var[^>]*>([\s\S]*?)<\/var>/i);
    const views = viewsMatch ? stripTags(viewsMatch[1]) : '';

    const addedMatch = chunk.match(/<var[^>]*class=["'][^"']*added[^"']*["'][^>]*>([\s\S]*?)<\/var>/i);
    const added = addedMatch ? stripTags(addedMatch[1]) : '';

    const authorMatch = chunk.match(/class=["'][^"']*usernameWrap[^"']*["'][^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/i);
    const author = authorMatch ? stripTags(authorMatch[1]) : '';

    const thumbMatch =
      chunk.match(/data-mediumthumb=["']([^"']+)["']/i) ||
      chunk.match(/data-image=["']([^"']+)["']/i) ||
      chunk.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
    const thumbnail = thumbMatch ? decodeHtml(thumbMatch[1]).trim() : null;

    const previewMatch = chunk.match(/data-mediabook=["']([^"']+)["']/i);
    const preview = previewMatch ? decodeHtml(previewMatch[1]).trim() : null;

    results.push({
      id,
      viewkey,
      title,
      url: `${BASE_URL}/view_video.php?viewkey=${encodeURIComponent(viewkey)}`,
      duration,
      views,
      added,
      author,
      thumbnail,
      preview
    });
  }

  return results;
}

function parseFlashvars(html = '') {
  const src = String(html || '');
  const m = src.match(/var\s+flashvars_\d+\s*=\s*(\{[\s\S]*?\});\s*\n/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

function parseJsonLd(html = '') {
  const src = String(html || '');
  const regex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = regex.exec(src)) !== null) {
    try {
      const obj = JSON.parse(m[1].trim());
      if (obj && obj['@type'] === 'VideoObject') return obj;
    } catch {
      // lanjut ke blok berikutnya
    }
  }
  return null;
}

function sortQualityDesc(arr = []) {
  return [...arr].sort((a, b) => (parseInt(b.quality, 10) || 0) - (parseInt(a.quality, 10) || 0));
}

async function parseDetailResponse(res, fallbackUrl = '') {
  const html = String(res.data || '');
  const finalUrl = res.request?.res?.responseUrl || fallbackUrl;
  const cookieHeader = extractCookieHeader(res.headers?.['set-cookie']);

  const ld = parseJsonLd(html);
  const fv = parseFlashvars(html);

  if (!ld && !fv) {
    throw new Error('Video tidak ditemukan atau tidak tersedia');
  }

  const viewkey = extractViewkey(finalUrl) || extractViewkey(fv?.link_url || '');
  const idMatch = html.match(/var\s+flashvars_(\d+)\s*=/);
  const id = idMatch ? idMatch[1] : '';

  const title = stripTags(fv?.video_title || ld?.name || 'Tanpa Judul');
  const thumbnail = decodeHtml(ld?.thumbnailUrl || fv?.image_url || '').trim() || null;
  const duration = formatSeconds(fv?.video_duration) || formatIsoDuration(ld?.duration || '');
  const uploadDate = ld?.uploadDate ? String(ld.uploadDate).slice(0, 10) : '';
  const author = stripTags(ld?.creator?.name || ld?.author?.name || '');
  const authorUrl = ld?.creator?.url || ld?.author?.url || '';

  let viewsCount = 0;
  let likesCount = 0;
  if (Array.isArray(ld?.interactionStatistic)) {
    for (const stat of ld.interactionStatistic) {
      const type = String(stat?.interactionType || '');
      if (type.includes('WatchAction')) viewsCount = Number(stat.userInteractionCount) || 0;
      if (type.includes('LikeAction')) likesCount = Number(stat.userInteractionCount) || 0;
    }
  }

  const upMatch = html.match(/class=["'][^"']*votesUp[^"']*["'][^>]*data-rating=["'](\d+)["']/i);
  const downMatch = html.match(/class=["'][^"']*votesDown[^"']*["'][^>]*data-rating=["'](\d+)["']/i);
  const likes = upMatch ? parseInt(upMatch[1], 10) : likesCount;
  const dislikes = downMatch ? parseInt(downMatch[1], 10) : 0;
  const totalVotes = likes + dislikes;
  const rating = totalVotes > 0 ? `${Math.round((likes / totalVotes) * 100)}%` : '';

  const catBlock = html.match(/class=["'][^"']*categoriesWrapper[^"']*["'][\s\S]{0,2500}/)?.[0] || '';
  const categories = [...catBlock.matchAll(/<a[^>]+href=["']\/(?:video\?c=|categories\/)[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(m => stripTags(m[1]))
    .filter(Boolean);

  const tagBlock = html.match(/class=["'][^"']*tagsWrapper[^"']*["'][\s\S]{0,2500}/)?.[0] || '';
  const tags = [...tagBlock.matchAll(/<a[^>]+class=["'][^"']*isTag[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi)]
    .map(m => stripTags(m[1]))
    .filter(Boolean);

  const psBlock = html.match(/class=["'][^"']*pornstarsWrapper[^"']*["'][\s\S]{0,2500}/)?.[0] || '';
  const pornstars = [...psBlock.matchAll(/data-mxptext=["']([^"']+)["']/gi)]
    .map(m => stripTags(m[1]))
    .filter(Boolean);

  const mediaDefs = Array.isArray(fv?.mediaDefinitions) ? fv.mediaDefinitions : [];
  const hls = [];
  const mp4 = [];

  for (const m of mediaDefs) {
    if (!m || !m.videoUrl) continue;
    if (m.format === 'hls' && !m.remote) {
      const q = Array.isArray(m.quality) ? m.quality[0] : m.quality;
      if (q) hls.push({ quality: `${q}p`, url: m.videoUrl });
    } else if (m.format === 'mp4' && !m.remote) {
      const q = Array.isArray(m.quality) ? m.quality[0] : m.quality;
      if (q) mp4.push({ quality: `${q}p`, url: m.videoUrl });
    }
  }

  const remoteMp4 = mediaDefs.find(m => m?.format === 'mp4' && m.remote && m.videoUrl);
  if (remoteMp4 && !mp4.length) {
    try {
      const gmRes = await http.get(remoteMp4.videoUrl, {
        timeout: 12000,
        headers: {
          Referer: finalUrl || `${BASE_URL}/`,
          Cookie: cookieHeader
        }
      });
      if (Array.isArray(gmRes.data)) {
        for (const item of gmRes.data) {
          if (item?.videoUrl && item?.quality) {
            const q = Array.isArray(item.quality) ? item.quality[0] : item.quality;
            mp4.push({ quality: `${q}p`, url: item.videoUrl });
          }
        }
      }
    } catch {
      // fallback ke HLS kalau get_media gagal
    }
  }

  return {
    id,
    viewkey,
    url: finalUrl,
    title,
    thumbnail,
    duration,
    uploadDate,
    author,
    authorUrl,
    views: formatCount(viewsCount),
    likes: formatCount(likes),
    rating,
    categories: [...new Set(categories)],
    tags: [...new Set(tags)],
    pornstars: [...new Set(pornstars)],
    mp4: sortQualityDesc(mp4),
    hls: sortQualityDesc(hls)
  };
}

// ============ SCRAPER FUNCTIONS ============

export async function getVideos(sort = 'hot', page = 1) {
  _verifyWm();
  const key = String(sort || 'hot').toLowerCase().trim();
  const cfg = SORT_MAP[key] || SORT_MAP.hot;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);

  const params = new URLSearchParams();
  if (cfg.param) params.set('o', cfg.param);
  if (pageNum > 1) params.set('page', String(pageNum));
  const qs = params.toString();
  const url = `${BASE_URL}/video${qs ? `?${qs}` : ''}`;

  const { data: html } = await http.get(url);
  const container = extractUlContainer(html, 'videoCategory');
  const results = parseVideoList(container);

  return {
    sort: key,
    label: cfg.label,
    page: pageNum,
    url,
    results
  };
}

export async function getLatest(page = 1) {
  return getVideos('latest', page);
}

export async function searchPornhub(query, page = 1) {
  _verifyWm();
  const q = String(query || '').trim();
  if (!q) throw new Error('Kata kunci pencarian tidak boleh kosong');

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const params = new URLSearchParams({ search: q });
  if (pageNum > 1) params.set('page', String(pageNum));
  const url = `${BASE_URL}/video/search?${params.toString()}`;

  const { data: html } = await http.get(url);
  const container = extractUlContainer(html, 'videoSearchResult');
  const results = parseVideoList(container);

  return {
    query: q,
    page: pageNum,
    url,
    results
  };
}

export async function getDetail(urlOrViewkey) {
  _verifyWm();
  const vk = extractViewkey(urlOrViewkey);
  if (!vk) {
    throw new Error('Link harus dari pornhub.com atau berupa viewkey yang valid');
  }
  const targetUrl = `${BASE_URL}/view_video.php?viewkey=${encodeURIComponent(vk)}`;
  const res = await http.get(targetUrl);
  return parseDetailResponse(res, targetUrl);
}

export async function getRandom() {
  _verifyWm();
  const res = await http.get(`${BASE_URL}/video/random`);
  return parseDetailResponse(res, `${BASE_URL}/video/random`);
}

export async function downloadVideo(urlOrViewkey, { quality = '', outputPath = '' } = {}) {
  _verifyWm();
  const detail = await getDetail(urlOrViewkey);
  if (!detail.mp4?.length) {
    throw new Error('Direct MP4 tidak tersedia untuk video ini (hanya HLS stream)');
  }

  const reqQ = String(quality || '').trim().toLowerCase().replace(/p$/, '');
  let picked = detail.mp4[0];
  if (reqQ) {
    const match = detail.mp4.find(m => m.quality.toLowerCase().replace(/p$/, '') === reqQ);
    if (!match) {
      throw new Error(`Kualitas ${reqQ}p tidak tersedia. Pilihan: ${detail.mp4.map(m => m.quality).join(', ')}`);
    }
    picked = match;
  }

  const safeName = (detail.viewkey || detail.id || 'pornhub').replace(/[^a-z0-9_-]+/gi, '_');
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
  isPornhubUrl,
  extractViewkey,
  getVideos,
  getLatest,
  search: searchPornhub,
  searchPornhub,
  getDetail,
  getRandom,
  download: downloadVideo,
  downloadVideo
};

// ============ CLI RUNNER (OPSIONAL) ============
// Contoh:
//   node pornhub.js hot 1
//   node pornhub.js latest 1
//   node pornhub.js search japanese
//   node pornhub.js detail <url / viewkey>
//   node pornhub.js download <url / viewkey> [quality] [outputPath]
//   node pornhub.js random
if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'hot', ...args] = process.argv.slice(2);
  const input = args.join(' ').trim();
  (async () => {
    let data;
    if (cmd === 'search') data = await searchPornhub(input);
    else if (cmd === 'detail') data = await getDetail(input);
    else if (cmd === 'download' || cmd === 'dl') data = await downloadVideo(args[0], { quality: args[1] || '', outputPath: args[2] || '' });
    else if (cmd === 'random') data = await getRandom();
    else data = await getVideos(cmd, input || 1);
    console.log(JSON.stringify(data, null, 2));
  })().catch((err) => {
    console.error('[pornhub]', err?.message || err);
    process.exit(1);
  });
}
