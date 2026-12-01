/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/bilibili.js
// Standalone scraper Bilibili dual-region: Bilibili Global/Bstation (bilibili.tv) & Bilibili CN (bilibili.com / b23.tv)

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'bilibili',
  description: 'Scraper Bilibili dual-platform: Bilibili Global/Bstation (search, detail, subtitle, direct stream) dan Bilibili CN (popular, search, detail, MP4 playurl, b23.tv)',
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

const _ORIG_TV_API = _unlockOrigin('50984eb91baad2d5d58a88817db7b1c9a2cfdc3ed32961');
const _ORIG_TV_WEB = _unlockOrigin('50984eb91baad2d5c38d96817db7b1c9a2cfdc3ed32961');
const _ORIG_CN_API = _unlockOrigin('50984eb91baad2d5d58a88817db7b1c9a2cfdc3ed33e78ac');
const _ORIG_CN_WEB = _unlockOrigin('50984eb91baad2d5c38d96817db7b1c9a2cfdc3ed33e78ac');

const TV_API = _ORIG_TV_API.value;
const TV_WEB = _ORIG_TV_WEB.value;
const CN_API = _ORIG_CN_API.value;
const CN_WEB = _ORIG_CN_WEB.value;
const HTTP_TIMEOUT = 25000;

function _verifyWm() {
  const st = _readWmState();
  if (
    !_ORIG_TV_API.ok ||
    !_ORIG_TV_WEB.ok ||
    !_ORIG_CN_API.ok ||
    !_ORIG_CN_WEB.ok ||
    !st.ok ||
    !/^https:\/\//.test(TV_API) ||
    !/^https:\/\//.test(CN_API)
  ) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 8,
  headers: {
    'User-Agent': UA,
    Accept: 'application/json,text/html,*/*;q=0.8'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

let cachedCnCookie = '';
let cachedCnCookieAt = 0;

async function getCnCookie() {
  if (cachedCnCookie && Date.now() - cachedCnCookieAt < 20 * 60 * 1000) {
    return cachedCnCookie;
  }
  const res = await http.get(`${CN_API}/x/frontend/finger/spi`, {
    headers: { Referer: `${CN_WEB}/` }
  });
  const d = res.data?.data || {};
  if (d.b_3) {
    cachedCnCookie = `buvid3=${d.b_3}; buvid4=${d.b_4 || ''}`;
    cachedCnCookieAt = Date.now();
  }
  return cachedCnCookie;
}

function stripHtml(str = '') {
  return String(str).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

function getOg(html = '', prop = '') {
  const re = new RegExp(`<meta[^>]+property="og:${prop}"[^>]+content="([^"]*)"`, 'i');
  return html.match(re)?.[1] || null;
}

// ============ BILIBILI GLOBAL / BSTATION (bilibili.tv) ============

export async function searchGlobal(keyword, { page = 1, limit = 15, locale = 'id_ID' } = {}) {
  _verifyWm();
  const q = String(keyword || '').trim();
  if (!q) throw new Error('Kata kunci pencarian Bilibili Global wajib diisi.');

  const res = await http.get(`${TV_API}/intl/gateway/web/v2/search_v2`, {
    params: {
      s_locale: locale,
      platform: 'web',
      keyword: q,
      pn: Math.max(1, Number(page) || 1),
      ps: Math.min(30, Math.max(1, Number(limit) || 15))
    },
    headers: { Referer: `${TV_WEB}/` }
  });

  if (res.data?.code !== 0) {
    throw new Error(res.data?.message || 'Gagal mencari di Bilibili Global.');
  }

  const modules = res.data?.data?.modules || [];
  const videos = [];
  const anime = [];

  for (const mod of modules) {
    for (const item of mod.items || []) {
      if (mod.type === 'ugc' || item.aid) {
        const aid = String(item.aid || '');
        videos.push({
          aid,
          title: stripHtml(item.title || ''),
          cover: item.cover || null,
          duration: item.duration || null,
          views: item.view || null,
          author: {
            mid: item.author?.mid ? String(item.author.mid) : null,
            nickname: item.author?.nickname || null,
            avatar: item.author?.avatar || null
          },
          url: aid ? `${TV_WEB}/id/video/${aid}` : null
        });
      } else if (item.season_id || mod.type === 'ogv') {
        const sid = String(item.season_id || '');
        anime.push({
          seasonId: sid,
          title: stripHtml(item.title || ''),
          cover: item.cover || null,
          indexShow: item.index_show || null,
          styles: item.styles || null,
          url: sid ? `${TV_WEB}/id/play/${sid}` : null
        });
      }
    }
  }

  return {
    region: 'global',
    query: q,
    page: Math.max(1, Number(page) || 1),
    hasNext: Boolean(res.data?.data?.has_next),
    videoCount: videos.length,
    animeCount: anime.length,
    videos,
    anime
  };
}

export async function getGlobalVideo(aidOrUrl, { quality = 64, locale = 'id_ID' } = {}) {
  _verifyWm();
  const raw = String(aidOrUrl || '').trim();
  const aid = raw.match(/\/video\/(\d+)/i)?.[1] || (/^\d+$/.test(raw) ? raw : null);
  if (!aid) throw new Error('AID atau URL video Bilibili.tv tidak valid.');

  const pageUrl = `${TV_WEB}/id/video/${aid}`;
  let title = '';
  let cover = null;

  try {
    const pageRes = await http.get(pageUrl, {
      headers: { 'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8' },
      validateStatus: () => true
    });
    const html = String(pageRes.data || '');
    title = (getOg(html, 'title') || html.match(/<title>([^<]+)<\/title>/i)?.[1] || '')
      .replace(/\s*[-|]\s*(?:bilibili|Bstation).*$/i, '')
      .trim();
    cover = getOg(html, 'image');
  } catch {
    // lanjut ke playurl
  }

  const playRes = await http.get(`${TV_API}/intl/gateway/web/playurl`, {
    params: {
      s_locale: locale,
      platform: 'web',
      aid,
      qn: Number(quality) || 64,
      type: 0,
      device: 'wap',
      tf: 0,
      spm_id: 'bstar-web.ugc-video-detail.0.0',
      from_spm_id: ''
    },
    headers: { Referer: `${TV_WEB}/` }
  });

  if (playRes.data?.code !== 0) {
    throw new Error(playRes.data?.message || 'Gagal mengambil playurl Bilibili.tv.');
  }

  const play = playRes.data?.data?.playurl || {};
  const videoStreams = (play.video || [])
    .filter((v) => v?.video_resource?.url)
    .map((v) => ({
      quality: v.stream_info?.quality || v.video_resource?.quality || null,
      label: v.stream_info?.desc_words || null,
      codecs: v.video_resource?.codecs || null,
      mimeType: v.video_resource?.mime_type || null,
      sizeBytes: Number(v.video_resource?.size) || null,
      url: v.video_resource.url,
      backupUrls: v.video_resource.backup_url || []
    }));

  const audioStreams = (play.audio_resource || [])
    .filter((a) => a?.url)
    .map((a) => ({
      id: a.id || null,
      quality: a.quality || null,
      codecs: a.codecs || null,
      mimeType: a.mime_type || null,
      sizeBytes: Number(a.size) || null,
      url: a.url,
      backupUrls: a.backup_url || []
    }));

  let subtitles = [];
  try {
    const subRes = await http.get(`${TV_API}/intl/gateway/web/v2/subtitle`, {
      params: { s_locale: locale, platform: 'web', episode_id: aid },
      headers: { Referer: `${TV_WEB}/` }
    });
    const rawSubs = subRes.data?.data?.video_subtitle || subRes.data?.data?.subtitles || [];
    if (Array.isArray(rawSubs)) {
      subtitles = rawSubs.map((s) => ({
        lang: s.lang || s.lang_key || null,
        url: s.srt?.url || s.ass?.url || s.url || null
      })).filter((s) => s.url);
    }
  } catch {
    // opsional
  }

  return {
    region: 'global',
    aid,
    title: title || `Bilibili Video ${aid}`,
    cover,
    url: pageUrl,
    referer: `${TV_WEB}/`,
    videoStreams,
    audioStreams,
    subtitles
  };
}

// ============ BILIBILI CN (bilibili.com / b23.tv) ============

export async function getPopularCN(page = 1, limit = 15) {
  _verifyWm();
  const res = await http.get(`${CN_API}/x/web-interface/popular`, {
    params: {
      pn: Math.max(1, Number(page) || 1),
      ps: Math.min(50, Math.max(1, Number(limit) || 15))
    },
    headers: { Referer: `${CN_WEB}/` }
  });

  if (res.data?.code !== 0) {
    throw new Error(res.data?.message || 'Gagal memuat video populer Bilibili CN.');
  }

  const list = (res.data?.data?.list || []).map((v) => ({
    bvid: v.bvid,
    aid: v.aid,
    cid: v.cid,
    title: v.title,
    description: v.desc || '',
    durationSeconds: Number(v.duration) || 0,
    cover: v.pic || null,
    category: v.tname || null,
    author: {
      mid: v.owner?.mid || null,
      name: v.owner?.name || null,
      avatar: v.owner?.face || null
    },
    stats: {
      views: v.stat?.view || 0,
      likes: v.stat?.like || 0,
      danmaku: v.stat?.danmaku || 0,
      replies: v.stat?.reply || 0,
      favorites: v.stat?.favorite || 0,
      shares: v.stat?.share || 0
    },
    url: `${CN_WEB}/video/${v.bvid}`
  }));

  return {
    region: 'cn',
    page: Math.max(1, Number(page) || 1),
    count: list.length,
    videos: list
  };
}

export async function searchCN(keyword, page = 1) {
  _verifyWm();
  const q = String(keyword || '').trim();
  if (!q) throw new Error('Kata kunci pencarian Bilibili CN wajib diisi.');

  const cookie = await getCnCookie();
  const res = await http.get(`${CN_API}/x/web-interface/search/type`, {
    params: {
      search_type: 'video',
      keyword: q,
      page: Math.max(1, Number(page) || 1)
    },
    headers: { Referer: `${CN_WEB}/`, Cookie: cookie }
  });

  if (res.data?.code !== 0) {
    throw new Error(res.data?.message || 'Gagal mencari video di Bilibili CN.');
  }

  const results = (res.data?.data?.result || []).map((v) => ({
    bvid: v.bvid,
    aid: v.aid,
    title: stripHtml(v.title || ''),
    description: v.description || '',
    duration: v.duration || null,
    cover: v.pic ? (v.pic.startsWith('//') ? `https:${v.pic}` : v.pic) : null,
    author: v.author || null,
    mid: v.mid || null,
    views: Number(v.play) || 0,
    danmaku: Number(v.video_review) || 0,
    url: `${CN_WEB}/video/${v.bvid}`
  }));

  return {
    region: 'cn',
    query: q,
    page: Math.max(1, Number(page) || 1),
    count: results.length,
    videos: results
  };
}

export async function getDetailCN(bvidOrUrl, { quality = 64 } = {}) {
  _verifyWm();
  let raw = String(bvidOrUrl || '').trim();
  if (!raw) throw new Error('URL atau BV/AV ID Bilibili CN wajib diisi.');

  if (/b23\.tv/i.test(raw)) {
    const r = await http.get(raw, { validateStatus: () => true });
    raw = r.request?.res?.responseUrl || raw;
  }

  const bvMatch = raw.match(/(BV[0-9A-Za-z]{10})/);
  const avMatch = raw.match(/av(\d+)/i);
  if (!bvMatch && !avMatch) {
    throw new Error('Tidak dapat menemukan BV atau AV ID Bilibili CN.');
  }

  const cookie = await getCnCookie();
  const params = bvMatch ? { bvid: bvMatch[1] } : { aid: avMatch[1] };

  const viewRes = await http.get(`${CN_API}/x/web-interface/view`, {
    params,
    headers: { Referer: `${CN_WEB}/`, Cookie: cookie }
  });

  if (viewRes.data?.code !== 0 || !viewRes.data?.data) {
    throw new Error(viewRes.data?.message || 'Video Bilibili CN tidak ditemukan.');
  }

  const v = viewRes.data.data;
  const playRes = await http.get(`${CN_API}/x/player/playurl`, {
    params: {
      bvid: v.bvid,
      cid: v.cid,
      qn: Number(quality) || 64,
      fnval: 1,
      platform: 'html5',
      high_quality: 1
    },
    headers: { Referer: `${CN_WEB}/`, Cookie: cookie }
  });

  const durl = playRes.data?.data?.durl || [];
  const streams = durl.map((s) => ({
    order: s.order,
    durationMs: s.length,
    sizeBytes: s.size,
    url: s.url,
    backupUrls: s.backup_url || []
  }));

  return {
    region: 'cn',
    bvid: v.bvid,
    aid: v.aid,
    cid: v.cid,
    title: v.title,
    description: v.desc || '',
    category: v.tname || null,
    durationSeconds: Number(v.duration) || 0,
    cover: v.pic || null,
    author: {
      mid: v.owner?.mid || null,
      name: v.owner?.name || null,
      avatar: v.owner?.face || null
    },
    stats: {
      views: v.stat?.view || 0,
      likes: v.stat?.like || 0,
      danmaku: v.stat?.danmaku || 0,
      replies: v.stat?.reply || 0,
      favorites: v.stat?.favorite || 0,
      coins: v.stat?.coin || 0,
      shares: v.stat?.share || 0
    },
    pages: (v.pages || []).map((p) => ({
      page: p.page,
      cid: p.cid,
      part: p.part,
      durationSeconds: p.duration
    })),
    quality: playRes.data?.data?.quality || null,
    acceptQualities: playRes.data?.data?.accept_description || [],
    directMp4Url: streams[0]?.url || null,
    streams,
    referer: `${CN_WEB}/`,
    url: `${CN_WEB}/video/${v.bvid}`
  };
}

export async function resolve(urlOrId, opts = {}) {
  _verifyWm();
  const raw = String(urlOrId || '').trim();
  if (/bilibili\.tv/i.test(raw)) {
    return getGlobalVideo(raw, opts);
  }
  if (/bilibili\.com|b23\.tv|^BV[0-9A-Za-z]{10}$|^av\d+$/i.test(raw)) {
    return getDetailCN(raw, opts);
  }
  if (/^\d+$/.test(raw)) {
    return getGlobalVideo(raw, opts);
  }
  throw new Error('URL atau ID Bilibili tidak dikenali (mendukung bilibili.tv, bilibili.com, b23.tv, BV/AID).');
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

export async function downloadVideo(urlOrId, { quality = 64, maxBytes = 150 * 1024 * 1024, includeAudio = false, saveTo = null } = {}) {
  _verifyWm();
  const info = await resolve(urlOrId, { quality });

  let videoUrl = null;
  let audioUrl = null;
  let ext = 'mp4';

  if (info.region === 'cn') {
    videoUrl = info.directMp4Url || info.streams?.[0]?.url || null;
  } else {
    const picked = info.videoStreams?.[0];
    videoUrl = picked?.url || null;
    audioUrl = info.audioStreams?.[0]?.url || null;
    ext = picked?.url?.includes('.m4s') ? 'm4s' : 'mp4';
  }

  if (!videoUrl) {
    throw new Error('Stream video Bilibili tidak tersedia untuk diunduh.');
  }

  const headers = { Referer: info.referer || (info.region === 'cn' ? `${CN_WEB}/` : `${TV_WEB}/`) };
  const res = await http.get(videoUrl, {
    responseType: 'arraybuffer',
    maxContentLength: maxBytes || Infinity,
    headers
  });

  const buffer = Buffer.from(res.data);
  const contentType = String(res.headers['content-type'] || 'video/mp4');
  const idTag = info.bvid || info.aid || 'video';
  const filename = `bilibili_${idTag}.${ext}`;

  let audioBuffer = null;
  if (includeAudio && audioUrl) {
    const aRes = await http.get(audioUrl, {
      responseType: 'arraybuffer',
      maxContentLength: maxBytes || Infinity,
      headers
    });
    audioBuffer = Buffer.from(aRes.data);
  }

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
    region: info.region,
    filename,
    contentType,
    size: buffer.length,
    sizeFormatted: formatBytes(buffer.length),
    buffer,
    audioBuffer,
    savedTo
  };
}

export const downloadFile = downloadVideo;

export default {
  meta,
  searchGlobal,
  getGlobalVideo,
  getPopularCN,
  searchCN,
  getDetailCN,
  resolve,
  downloadVideo,
  downloadFile
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(_SELF_PATH);

if (isDirectRun) {
  const [cmd = 'popular', ...rest] = process.argv.slice(2);
  const arg = rest.join(' ').trim();

  (async () => {
    if (cmd === 'dl' || cmd === 'download') {
      const r = await downloadVideo(rest[0] || '', { saveTo: rest[1] || '.' });
      console.log(JSON.stringify({ region: r.region, filename: r.filename, size: r.sizeFormatted, contentType: r.contentType, savedTo: r.savedTo }, null, 2));
      return;
    }
    let result;
    if (cmd === 'search') result = await searchGlobal(arg || 'naruto');
    else if (cmd === 'search-cn') result = await searchCN(arg || 'genshin');
    else if (cmd === 'popular') result = await getPopularCN(Number(arg) || 1, 10);
    else if (cmd === 'resolve' || /^https?:\/\//i.test(cmd) || /^BV/i.test(cmd)) {
      result = await resolve(cmd === 'resolve' ? arg : cmd);
    } else {
      result = await getGlobalVideo(arg || cmd);
    }
    console.log(JSON.stringify(result, null, 2));
  })().catch((err) => {
    console.error('[bilibili]', err?.message || err);
    process.exit(1);
  });
}
