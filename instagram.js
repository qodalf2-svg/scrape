/**
 * Sumber      : https://whatsapp.com/channel/0029Vb9noMi1dAwBYFjvAx26
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/instagram.js
// Standalone scraper Instagram Downloader (tanpa API key): Reels, Post foto/video, Carousel, IGTV, dan shortlink /share/

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'instagram',
  description: 'Scraper Instagram Downloader tanpa API key: Reels, Post foto/video, Carousel multi-slide, metadata oEmbed, dan direct buffer download',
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

const _DG_API = _unlockOrigin('b0e7e21254962f9b1f91dce233fdb08167f95cb8a8082f7b5b75c088');
const _DG_REF = _unlockOrigin('b0e7e21254962f9b1a8ec2a23bfda68b6ce45cb1e1153c71');
const _IG_BASE = _unlockOrigin('b0e7e21254962f9b0996c2e23efcb49b6af14fbda2542d7918');
const _KK_BASE = _unlockOrigin('b0e7e21254962f9b0996c2e23cf9ae8178e25cbbbd1b23381675df');

const DG_API_ORIGIN = _DG_API.value;
const DG_REF_ORIGIN = _DG_REF.value;
const IG_BASE_URL = _IG_BASE.value;
const KK_BASE_URL = _KK_BASE.value;
const HTTP_TIMEOUT = 25000;

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function _verifyWm() {
  const st = _readWmState();
  if (!_DG_API.ok || !_IG_BASE.ok || !st.ok || !/^https:\/\//.test(DG_API_ORIGIN)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 8,
  headers: {
    'User-Agent': UA,
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function isHttpUrl(u) {
  return typeof u === 'string' && /^https?:\/\//i.test(u.trim());
}

function unescapeJsString(str = '') {
  return String(str)
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'")
    .replace(/\\\//g, '/');
}

function decodeJwtPayload(token = '') {
  try {
    const parts = String(token).split('.');
    if (parts.length < 2) return null;
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function inferMediaType(filename = '', url = '', hint = '') {
  const joined = `${filename} ${url} ${hint}`.toLowerCase();
  if (
    /\.mp4(?:[?#]|$)|\.(?:webm|mov|m4v)(?:[?#]|$)|\/o1\/v\/|\/v\/t50\.|\/v\/t2\/|video\/mp4|download\s+video|<video/i.test(joined)
  ) {
    return 'video';
  }
  return 'image';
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

export function parseInstagramUrl(input = '') {
  _verifyWm();
  const raw = String(input || '').trim();
  if (!raw) return null;

  const urlMatch = raw.match(/https?:\/\/[^\s<>"'`]+/i);
  let candidate = (urlMatch ? urlMatch[0] : raw).replace(/[.,;!?)\]>'"]+$/, '');
  if (!/^https?:\/\//i.test(candidate)) {
    if (/^(?:www\.|m\.)?(?:instagram\.com|instagr\.am|ddinstagram\.com|kkinstagram\.com)\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else if (/^[A-Za-z0-9_-]{8,30}$/.test(candidate)) {
      return {
        kind: 'p',
        shortcode: candidate,
        isShare: false,
        originalUrl: `${IG_BASE_URL}/p/${candidate}/`,
        canonicalUrl: `${IG_BASE_URL}/p/${candidate}/`
      };
    } else {
      return null;
    }
  }

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const validHost =
    host === 'instagram.com' ||
    host.endsWith('.instagram.com') ||
    host === 'instagr.am' ||
    host.endsWith('.instagr.am') ||
    host === 'ddinstagram.com' ||
    host.endsWith('.ddinstagram.com') ||
    host === 'kkinstagram.com' ||
    host.endsWith('.kkinstagram.com');

  if (!validHost) return null;

  const pathname = parsed.pathname || '/';

  const shareMatch = pathname.match(/^\/share\/(?:(p|reel|reels|tv)\/)?([A-Za-z0-9_-]+)/i);
  if (shareMatch) {
    const kind = (shareMatch[1] || 'share').toLowerCase();
    const code = shareMatch[2];
    return {
      kind: kind === 'reels' ? 'reel' : kind,
      shortcode: code,
      isShare: true,
      originalUrl: parsed.toString(),
      canonicalUrl: `${IG_BASE_URL}${pathname.replace(/\/+$/, '')}/`
    };
  }

  const storyMatch = pathname.match(/^\/stories\/([^/]+)\/(\d+)/i);
  if (storyMatch) {
    return {
      kind: 'stories',
      username: storyMatch[1],
      shortcode: storyMatch[2],
      isShare: false,
      originalUrl: parsed.toString(),
      canonicalUrl: `${IG_BASE_URL}/stories/${storyMatch[1]}/${storyMatch[2]}/`
    };
  }

  const mediaMatch =
    pathname.match(/^\/(?:[^/]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  if (!mediaMatch) return null;

  const rawKind = mediaMatch[1].toLowerCase();
  const kind = rawKind === 'reels' ? 'reel' : rawKind;
  const shortcode = mediaMatch[2];

  return {
    kind,
    shortcode,
    isShare: false,
    originalUrl: parsed.toString(),
    canonicalUrl: `${IG_BASE_URL}/${kind}/${shortcode}/`
  };
}

export async function resolveShareUrl(input = '') {
  _verifyWm();
  const parsed = parseInstagramUrl(input);
  if (!parsed) throw new Error('URL Instagram tidak valid.');
  if (!parsed.isShare) return parsed;

  try {
    const res = await http.get(parsed.canonicalUrl, {
      maxRedirects: 6,
      validateStatus: () => true,
      headers: {
        'User-Agent': UA,
        Accept: 'text/html,application/xhtml+xml'
      }
    });
    const finalUrl = res.request?.res?.responseUrl || res.headers?.location || '';
    if (finalUrl && finalUrl !== parsed.canonicalUrl) {
      const resolved = parseInstagramUrl(finalUrl);
      if (resolved && !resolved.isShare) return resolved;
    }
  } catch {
    // Tetap kembalikan URL share jika gagal resolve
  }

  return parsed;
}

export async function getOembed(input = '') {
  _verifyWm();
  const parsed = await resolveShareUrl(input);
  if (parsed.kind === 'stories' || parsed.isShare) return null;

  try {
    const res = await http.get(`${IG_BASE_URL}/api/v1/oembed/`, {
      params: { url: parsed.canonicalUrl },
      timeout: 10000,
      validateStatus: () => true,
      headers: {
        'User-Agent': UA,
        Accept: 'application/json'
      }
    });
    if (res.status !== 200 || !res.data || typeof res.data !== 'object') return null;
    const d = res.data;
    return {
      author: d.author_name || null,
      authorId: d.author_id || null,
      caption: typeof d.title === 'string' ? d.title.trim() : '',
      thumbnail: isHttpUrl(d.thumbnail_url) ? d.thumbnail_url : null,
      mediaId: d.media_id || null,
      width: d.thumbnail_width || null,
      height: d.thumbnail_height || null
    };
  } catch {
    return null;
  }
}

function parseDownloadGramHtml(rawBody = '') {
  const html = unescapeJsString(rawBody);
  if (!html) return [];

  const rows = [];
  const rowRegex = /<div\s+class="row"[^>]*>([\s\S]*?)(?=<div\s+class="row"|$)/gi;
  let m;
  while ((m = rowRegex.exec(html)) !== null) {
    rows.push(m[1]);
  }
  const chunks = rows.length ? rows : [html];

  const items = [];
  const seenUrls = new Set();

  for (const chunk of chunks) {
    let posterUrl = null;
    const posterMatch = chunk.match(/poster\s*=\s*"([^"]+)"/i);
    if (posterMatch && isHttpUrl(posterMatch[1])) {
      const pTok = posterMatch[1].match(/[?&]token=([A-Za-z0-9._-]+)/)?.[1];
      const pDecoded = pTok ? decodeJwtPayload(pTok) : null;
      posterUrl = isHttpUrl(pDecoded?.url) ? pDecoded.url : posterMatch[1];
    }

    const downloadLinks = [];
    const anchorRe = /<a\b[^>]*href\s*=\s*"([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
    let am;
    while ((am = anchorRe.exec(chunk)) !== null) {
      if (/cdn\.downloadgram\.org\/\?token=/i.test(am[1]) || /fbcdn\.net|cdninstagram\.com/i.test(am[1])) {
        downloadLinks.push({ href: am[1], label: am[2] || '' });
      }
    }

    // Fallback jika struktur <a> berubah: ambil dari <source> / <img>
    if (!downloadLinks.length) {
      const srcRe = /(?:<source|<img)\b[^>]*src\s*=\s*"([^"]+)"/gi;
      let sm;
      while ((sm = srcRe.exec(chunk)) !== null) {
        if (/cdn\.downloadgram\.org\/\?token=/i.test(sm[1]) || /fbcdn\.net|cdninstagram\.com/i.test(sm[1])) {
          downloadLinks.push({ href: sm[1], label: chunk.includes('<video') ? 'video' : 'image' });
        }
      }
    }

    for (const link of downloadLinks) {
      const tokenMatch = link.href.match(/[?&]token=([A-Za-z0-9._-]+)/);
      const payload = tokenMatch ? decodeJwtPayload(tokenMatch[1]) : null;
      const directUrl = isHttpUrl(payload?.url) ? payload.url : link.href;
      const proxyUrl = isHttpUrl(link.href) && link.href !== directUrl ? link.href : null;
      const filename = payload?.filename || null;

      const dedupeKey = directUrl.split('?')[0] + '|' + (filename || '');
      if (seenUrls.has(dedupeKey)) continue;
      seenUrls.add(dedupeKey);

      const type = inferMediaType(filename || '', directUrl, `${link.label} ${chunk.includes('<video') ? '<video' : ''}`);
      items.push({
        index: items.length + 1,
        type,
        url: directUrl,
        proxyUrl,
        thumbnail: type === 'video' ? posterUrl : directUrl,
        filename: filename || `instagram_${items.length + 1}.${type === 'video' ? 'mp4' : 'jpg'}`
      });
    }
  }

  return items;
}

async function fetchViaDownloadGram(targetUrl) {
  const body = new URLSearchParams({
    url: targetUrl,
    v: '3',
    lang: 'en'
  }).toString();

  const res = await http.post(`${DG_API_ORIGIN}/media`, body, {
    validateStatus: () => true,
    headers: {
      'User-Agent': UA,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: '*/*',
      Origin: DG_REF_ORIGIN,
      Referer: `${DG_REF_ORIGIN}/`
    }
  });

  if (res.status !== 200) {
    throw new Error(`downloadgram HTTP ${res.status}`);
  }

  const raw = typeof res.data === 'string' ? res.data : JSON.stringify(res.data || '');
  const items = parseDownloadGramHtml(raw);
  if (!items.length) {
    const errMatch = unescapeJsString(raw).match(/alert[^>]*>([^<]{4,160})</i);
    throw new Error(errMatch ? errMatch[1].trim() : 'media tidak ditemukan di downloadgram');
  }

  return { provider: 'downloadgram', items };
}

async function fetchViaKkInstagram(parsed) {
  if (parsed.kind === 'stories' || parsed.isShare) {
    throw new Error('kkinstagram tidak mendukung stories/share mentah');
  }

  const kkUrl = `${KK_BASE_URL}/${parsed.kind}/${parsed.shortcode}/`;
  const res = await http.get(kkUrl, {
    maxRedirects: 0,
    validateStatus: () => true,
    headers: {
      'User-Agent': 'WhatsApp/2.23.20.0',
      Accept: '*/*'
    }
  });

  const loc = res.headers?.location || '';
  if ((res.status === 301 || res.status === 302 || res.status === 307 || res.status === 308) && isHttpUrl(loc)) {
    if (/cdninstagram\.com|fbcdn\.net/i.test(loc)) {
      const type = inferMediaType('', loc, parsed.kind === 'reel' ? 'video' : '');
      return {
        provider: 'kkinstagram',
        items: [
          {
            index: 1,
            type,
            url: loc,
            proxyUrl: kkUrl,
            thumbnail: type === 'image' ? loc : null,
            filename: `instagram_${parsed.shortcode}.${type === 'video' ? 'mp4' : 'jpg'}`
          }
        ]
      };
    }
  }

  throw new Error(`kkinstagram tidak mengembalikan direct media (HTTP ${res.status})`);
}

export async function getMedia(input = '') {
  _verifyWm();
  const parsed = await resolveShareUrl(input);

  const [oembed, primaryResult] = await Promise.all([
    getOembed(parsed.canonicalUrl).catch(() => null),
    (async () => {
      const errors = [];
      try {
        return await fetchViaDownloadGram(parsed.canonicalUrl);
      } catch (e) {
        errors.push(`downloadgram: ${e.message}`);
      }
      try {
        return await fetchViaKkInstagram(parsed);
      } catch (e) {
        errors.push(`kkinstagram: ${e.message}`);
      }
      throw new Error(`Semua provider gagal (${errors.join(' | ')})`);
    })()
  ]);

  const items = primaryResult.items.map((item) => ({
    ...item,
    thumbnail: item.thumbnail || oembed?.thumbnail || null
  }));

  const mediaType =
    items.length > 1
      ? 'carousel'
      : items[0].type;

  return {
    provider: primaryResult.provider,
    url: parsed.canonicalUrl,
    shortcode: parsed.shortcode,
    kind: parsed.kind,
    type: mediaType,
    count: items.length,
    author: oembed?.author || null,
    caption: oembed?.caption || '',
    thumbnail: oembed?.thumbnail || items[0]?.thumbnail || null,
    media: items
  };
}

export const download = getMedia;

export async function downloadBuffer(mediaUrl, { fallbackUrl = null, maxBytes = 100 * 1024 * 1024 } = {}) {
  _verifyWm();
  const candidates = [mediaUrl, fallbackUrl].filter((u, idx, arr) => isHttpUrl(u) && arr.indexOf(u) === idx);
  if (!candidates.length) throw new Error('URL media tidak valid.');

  const errors = [];
  for (const target of candidates) {
    try {
      const res = await http.get(target, {
        responseType: 'arraybuffer',
        maxContentLength: maxBytes || Infinity,
        maxBodyLength: maxBytes || Infinity,
        timeout: 60000,
        headers: {
          'User-Agent': UA,
          Accept: '*/*',
          Referer: `${IG_BASE_URL}/`
        }
      });

      const buffer = Buffer.from(res.data);
      if (!buffer.length) throw new Error('buffer kosong');

      const contentType = String(res.headers['content-type'] || 'application/octet-stream').split(';')[0].trim().toLowerCase();
      if (/^text\/html/i.test(contentType)) {
        throw new Error('respons berupa HTML, bukan media');
      }

      return {
        url: target,
        buffer,
        contentType,
        size: buffer.length,
        sizeFormatted: formatBytes(buffer.length)
      };
    } catch (err) {
      errors.push(err?.message || String(err));
    }
  }

  throw new Error(`Gagal mengunduh media (${errors.join(' | ')})`);
}

export async function downloadFile(input, { index = 0, maxBytes = 100 * 1024 * 1024, saveTo = null } = {}) {
  _verifyWm();
  const info = await getMedia(input);
  const item = info.media[index] || info.media[0];
  if (!item) throw new Error('Media tidak ditemukan pada postingan Instagram ini.');

  const dl = await downloadBuffer(item.url, { fallbackUrl: item.proxyUrl, maxBytes });
  const ext = item.type === 'video' || dl.contentType.includes('video') ? 'mp4' : 'jpg';
  const filename = item.filename || `instagram_${info.shortcode}_${item.index}.${ext}`;

  let savedTo = null;
  if (saveTo) {
    const outPath = fs.existsSync(saveTo) && fs.statSync(saveTo).isDirectory()
      ? path.join(saveTo, filename)
      : path.resolve(saveTo);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, dl.buffer);
    savedTo = outPath;
  }

  return {
    info,
    item,
    filename,
    contentType: dl.contentType,
    size: dl.size,
    sizeFormatted: dl.sizeFormatted,
    buffer: dl.buffer,
    savedTo
  };
}

export default {
  meta,
  parseInstagramUrl,
  resolveShareUrl,
  getOembed,
  getMedia,
  download,
  downloadBuffer,
  downloadFile
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(_SELF_PATH);

if (isDirectRun) {
  const [cmd = '', ...rest] = process.argv.slice(2);
  (async () => {
    if (!cmd) {
      console.error('Penggunaan:\n  node scrape/instagram.js <url>\n  node scrape/instagram.js dl <url> [saveTo]');
      process.exit(1);
    }
    if (cmd === 'dl' || cmd === 'download') {
      const r = await downloadFile(rest[0] || '', { saveTo: rest[1] || '.' });
      console.log(JSON.stringify({
        provider: r.info.provider,
        shortcode: r.info.shortcode,
        type: r.item.type,
        filename: r.filename,
        size: r.sizeFormatted,
        contentType: r.contentType,
        savedTo: r.savedTo
      }, null, 2));
      return;
    }
    const result = await getMedia(cmd === 'get' || cmd === 'info' ? rest.join(' ') : [cmd, ...rest].join(' '));
    console.log(JSON.stringify(result, null, 2));
  })().catch((err) => {
    console.error('[instagram]', err?.message || err);
    process.exit(1);
  });
}
