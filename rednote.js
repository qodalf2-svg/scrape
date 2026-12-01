/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/rednote.js
// Standalone scraper RedNote / Xiaohongshu: explore feed, resolver xhslink.com, dan ekstraktor foto HD & video tanpa watermark

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'rednote',
  description: 'Scraper RedNote (Xiaohongshu): feed explore, resolver shortlink xhslink.com, detail postingan, galeri foto HD & video tanpa watermark',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c38d968167b7bccfa8c9de308e3562efb89218');
const BASE_URL = _ORIG.value;
const HTTP_TIMEOUT = 25000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 8,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9,zh-CN;q=0.8'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function parseInitialState(html = '') {
  const m = String(html).match(/window\.__INITIAL_STATE__\s*=\s*(\{[\s\S]*?\})<\/script>/);
  if (!m) return null;
  const normalized = m[1]
    .replace(/new Set\(\[\]\)/g, '[]')
    .replace(/:\s*undefined\b/g, ':null')
    .replace(/,\s*undefined\b/g, ',null')
    .replace(/\[\s*undefined\b/g, '[null');
  try {
    return JSON.parse(normalized);
  } catch {
    return null;
  }
}

function fixHttps(url = '') {
  const s = String(url || '').trim();
  if (!s) return null;
  if (s.startsWith('//')) return `https:${s}`;
  return s.replace(/^http:\/\//i, 'https://');
}

export async function resolveNoteUrl(input = '') {
  _verifyWm();
  const raw = String(input || '').trim();
  if (!raw) throw new Error('URL atau note ID RedNote / Xiaohongshu wajib diisi.');

  if (/^[0-9a-f]{24}$/i.test(raw)) {
    return {
      noteId: raw,
      url: `${BASE_URL}/explore/${raw}`,
      xsecToken: null
    };
  }

  let targetUrl = raw;
  const extractedUrl = raw.match(/https?:\/\/[^\s]+/i)?.[0];
  if (extractedUrl) targetUrl = extractedUrl;

  if (/xhslink\.com/i.test(targetUrl)) {
    const res = await http.get(targetUrl, { validateStatus: () => true });
    targetUrl = res.request?.res?.responseUrl || targetUrl;
  }

  const idMatch =
    targetUrl.match(/\/(?:explore|discovery\/item|user\/profile\/[^/]+)\/([0-9a-f]{24})/i) ||
    targetUrl.match(/note_id=([0-9a-f]{24})/i);
  if (!idMatch) {
    throw new Error('Tidak dapat mengekstrak note ID dari URL RedNote/Xiaohongshu.');
  }

  let xsecToken = null;
  try {
    const u = new URL(targetUrl);
    xsecToken = u.searchParams.get('xsec_token');
  } catch {
    // ignore
  }

  const noteId = idMatch[1];
  const canonical = xsecToken
    ? `${BASE_URL}/explore/${noteId}?xsec_token=${encodeURIComponent(xsecToken)}&xsec_source=pc_feed`
    : `${BASE_URL}/explore/${noteId}`;

  return { noteId, xsecToken, url: canonical };
}

export async function getExplore(limit = 20) {
  _verifyWm();
  const res = await http.get(`${BASE_URL}/explore`);
  const state = parseInitialState(String(res.data || ''));
  const feeds = Array.isArray(state?.feed?.feeds) ? state.feed.feeds : [];

  const notes = feeds
    .filter((f) => f && f.id && f.noteCard)
    .slice(0, Math.max(1, Number(limit) || 20))
    .map((f) => {
      const card = f.noteCard || {};
      const token = f.xsecToken || null;
      return {
        noteId: f.id,
        xsecToken: token,
        type: card.type || 'normal',
        title: card.displayTitle || card.title || '',
        cover: fixHttps(card.cover?.urlDefault || card.cover?.urlPre || card.cover?.url),
        width: Number(card.cover?.width) || null,
        height: Number(card.cover?.height) || null,
        duration: Number(card.video?.capa?.duration) || null,
        author: {
          userId: card.user?.userId || null,
          nickname: card.user?.nickname || card.user?.nickName || null,
          avatar: fixHttps(card.user?.avatar)
        },
        likes: card.interactInfo?.likedCount || '0',
        url: token
          ? `${BASE_URL}/explore/${f.id}?xsec_token=${encodeURIComponent(token)}&xsec_source=pc_feed`
          : `${BASE_URL}/explore/${f.id}`
      };
    });

  return {
    count: notes.length,
    notes
  };
}

export async function getNote(urlOrId) {
  _verifyWm();
  const resolved = await resolveNoteUrl(urlOrId);
  const res = await http.get(resolved.url, { validateStatus: () => true });
  if (res.status >= 400) {
    throw new Error(`Note RedNote tidak ditemukan (HTTP ${res.status}).`);
  }

  const state = parseInitialState(String(res.data || ''));
  const detailMap = state?.note?.noteDetailMap || {};
  const entry = detailMap[resolved.noteId] || Object.values(detailMap)[0];
  const note = entry?.note;

  if (!note || !note.noteId) {
    throw new Error('Data note RedNote tidak tersedia (mungkin privat atau membutuhkan xsec_token).');
  }

  const images = (note.imageList || []).map((img, idx) => {
    const best =
      img.urlDefault ||
      img.infoList?.find((i) => i.imageScene === 'WB_DFT')?.url ||
      img.infoList?.[0]?.url ||
      img.urlPre ||
      img.url;
    return {
      index: idx,
      width: Number(img.width) || null,
      height: Number(img.height) || null,
      livePhoto: Boolean(img.livePhoto),
      url: fixHttps(best)
    };
  }).filter((i) => i.url);

  const videos = [];
  const streams = note.video?.media?.stream || {};
  for (const codec of ['h264', 'h265', 'av1', 'h266']) {
    const list = Array.isArray(streams[codec]) ? streams[codec] : [];
    for (const s of list) {
      if (!s?.masterUrl) continue;
      videos.push({
        codec,
        quality: s.qualityType || null,
        width: Number(s.width) || null,
        height: Number(s.height) || null,
        sizeBytes: Number(s.size) || null,
        fps: Number(s.fps) || null,
        url: fixHttps(s.masterUrl),
        backupUrls: (s.backupUrls || []).map(fixHttps).filter(Boolean)
      });
    }
  }

  const originKey = note.video?.consumer?.originVideoKey || null;
  const originVideoUrl = originKey ? `https://sns-video-bd.xhscdn.com/${originKey}` : null;

  return {
    noteId: note.noteId,
    type: note.type || (videos.length || originVideoUrl ? 'video' : 'normal'),
    title: note.title || '',
    description: note.desc || '',
    tags: (note.tagList || []).map((t) => t.name).filter(Boolean),
    time: note.time || null,
    lastUpdateTime: note.lastUpdateTime || null,
    author: {
      userId: note.user?.userId || null,
      nickname: note.user?.nickname || null,
      avatar: fixHttps(note.user?.avatar)
    },
    stats: {
      likes: note.interactInfo?.likedCount || '0',
      collects: note.interactInfo?.collectedCount || '0',
      comments: note.interactInfo?.commentCount || '0',
      shares: note.interactInfo?.shareCount || '0'
    },
    durationSeconds: Number(note.video?.capa?.duration) || null,
    originVideoUrl,
    videos,
    images,
    url: resolved.url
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

export async function downloadMedia(urlOrId, { index = 0, preferOrigin = true, maxBytes = 100 * 1024 * 1024, saveTo = null } = {}) {
  _verifyWm();
  const info = await getNote(urlOrId);
  const candidates = [];
  let mediaType = 'image';

  if (info.type === 'video' || info.originVideoUrl || info.videos.length) {
    mediaType = 'video';
    if (preferOrigin && info.originVideoUrl) candidates.push(info.originVideoUrl);
    for (const v of info.videos) {
      if (v.url) candidates.push(v.url);
    }
    if (!preferOrigin && info.originVideoUrl) candidates.push(info.originVideoUrl);
  } else {
    const img = info.images[index] || info.images[0];
    if (img?.url) candidates.push(img.url);
  }

  if (!candidates.length) {
    throw new Error('Tidak ada media (video/foto) yang bisa diunduh pada note RedNote ini.');
  }

  let res = null;
  let lastErr = null;
  let chosenUrl = null;
  for (const mediaUrl of candidates) {
    try {
      const r = await http.get(mediaUrl, {
        responseType: 'arraybuffer',
        maxContentLength: maxBytes || Infinity,
        headers: { Referer: `${BASE_URL}/` }
      });
      if (r.status === 200 && r.data?.byteLength > 0) {
        res = r;
        chosenUrl = mediaUrl;
        break;
      }
    } catch (e) {
      lastErr = e;
    }
  }

  if (!res) {
    throw new Error(lastErr?.message || 'Gagal mengunduh media RedNote.');
  }

  const buffer = Buffer.from(res.data);
  const contentType = String(res.headers['content-type'] || (mediaType === 'video' ? 'video/mp4' : 'image/jpeg'));
  const ext = mediaType === 'video'
    ? 'mp4'
    : (contentType.includes('webp') ? 'webp' : contentType.includes('png') ? 'png' : 'jpg');
  const filename = `rednote_${info.noteId}${mediaType === 'image' ? `_${index}` : ''}.${ext}`;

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
    mediaType,
    sourceUrl: chosenUrl,
    filename,
    contentType,
    size: buffer.length,
    sizeFormatted: formatBytes(buffer.length),
    buffer,
    savedTo
  };
}

export const downloadFile = downloadMedia;

export default {
  meta,
  resolveNoteUrl,
  getExplore,
  getNote,
  downloadMedia,
  downloadFile
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(_SELF_PATH);

if (isDirectRun) {
  const [cmd = 'explore', ...rest] = process.argv.slice(2);
  const arg = rest.join(' ').trim();

  (async () => {
    if (cmd === 'dl' || cmd === 'download') {
      const r = await downloadMedia(rest[0] || '', { saveTo: rest[1] || '.' });
      console.log(JSON.stringify({ mediaType: r.mediaType, filename: r.filename, size: r.sizeFormatted, contentType: r.contentType, savedTo: r.savedTo }, null, 2));
      return;
    }
    let result;
    if (cmd === 'note' || cmd === 'detail' || /^https?:\/\//i.test(cmd) || /^[0-9a-f]{24}$/i.test(cmd)) {
      result = await getNote(cmd === 'note' || cmd === 'detail' ? arg : cmd);
    } else {
      result = await getExplore(Number(arg) || 10);
    }
    console.log(JSON.stringify(result, null, 2));
  })().catch((err) => {
    console.error('[rednote]', err?.message || err);
    process.exit(1);
  });
}
