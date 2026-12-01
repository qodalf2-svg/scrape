/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/capcut.js
// Standalone scraper CapCut Template: daftar template trending, pencarian/filter, resolver shortlink, dan direct video tanpa watermark

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'capcut',
  description: 'Scraper CapCut Template: daftar template trending, pencarian/filter, resolver shortlink, dan download video preview tanpa watermark',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c38d96817cbfadc3b5d29e349230');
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
    'Accept-Language': 'en-US,en;q=0.9'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function decodeHtml(str = '') {
  return String(str)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); } catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); } catch { return ''; }
    })
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function getMetaTag(html = '', key = '') {
  const esc = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m1 = html.match(new RegExp(`<meta[^>]+(?:property|name)="${esc}"[^>]+content="([^"]*)"`, 'i'));
  if (m1) return decodeHtml(m1[1]);
  const m2 = html.match(new RegExp(`<meta[^>]+content="([^"]*)"[^>]+(?:property|name)="${esc}"`, 'i'));
  return m2 ? decodeHtml(m2[1]) : null;
}

export async function resolveTemplateId(urlOrId = '') {
  _verifyWm();
  const raw = String(urlOrId || '').trim();
  if (!raw) throw new Error('URL atau ID template CapCut wajib diisi.');

  if (/^\d{10,24}$/.test(raw)) {
    return {
      templateId: raw,
      url: `${BASE_URL}/template-detail/${raw}`
    };
  }

  const directId =
    raw.match(/\/template-detail\/(?:[^/?#]+\/)?(\d{10,24})/i)?.[1] ||
    raw.match(/[?&](?:template_id|create_id)=(\d{10,24})/i)?.[1];
  if (directId) {
    return {
      templateId: directId,
      url: `${BASE_URL}/template-detail/${directId}`
    };
  }

  if (/^https?:\/\/(?:www\.)?capcut\.com\//i.test(raw)) {
    const res = await http.get(raw, { validateStatus: () => true });
    const finalUrl = res.request?.res?.responseUrl || raw;
    const html = String(res.data || '');
    const id =
      finalUrl.match(/\/template-detail\/(?:[^/?#]+\/)?(\d{10,24})/i)?.[1] ||
      finalUrl.match(/[?&](?:template_id|create_id)=(\d{10,24})/i)?.[1] ||
      html.match(/\/template-detail\/(?:[^"'/?#]+\/)?(\d{10,24})/i)?.[1] ||
      html.match(/template_id=(\d{10,24})/i)?.[1];
    if (!id) throw new Error('Tidak dapat menemukan template ID dari URL CapCut tersebut.');
    return {
      templateId: id,
      url: `${BASE_URL}/template-detail/${id}`,
      resolvedFrom: finalUrl
    };
  }

  throw new Error('Format URL atau template ID CapCut tidak valid.');
}

function parseEmbeddedTemplates(html = '', limit = 30) {
  const results = [];
  const seen = new Set();

  const pushItem = (obj) => {
    const id = String(obj?.templateId || '').trim();
    if (!id || seen.has(id)) return;
    seen.add(id);
    const durationMs = Number(obj.templateDuration || obj.duration) || null;
    results.push({
      templateId: id,
      title: String(obj.title || obj.shortTitle || obj.titleDesc || '').trim(),
      description: String(obj.titleDesc || '').trim(),
      author: obj.author?.name || obj.authorName || null,
      useCount: Number(obj.useCount) || 0,
      likeCount: Number(obj.likeCount) || 0,
      durationMs,
      durationSeconds: durationMs ? Number((durationMs / 1000).toFixed(1)) : null,
      width: Number(obj.coverWidth) || null,
      height: Number(obj.coverHeight) || null,
      aspectRatio: obj.aspectRatio || null,
      coverUrl: obj.coverUrl || null,
      videoUrl: obj.videoUrl || null,
      url: obj.templateURL || `${BASE_URL}/template-detail/${id}`
    });
  };

  const fnArgsRe = /data-fn-args='([^']*videoTemplates[^']*)'/g;
  let m;
  while ((m = fnArgsRe.exec(html)) !== null) {
    try {
      const decoded = decodeHtml(m[1]);
      const arr = JSON.parse(decoded);
      const list = arr?.[2]?.data?.videoTemplates || arr?.[2]?.videoTemplates;
      if (Array.isArray(list)) {
        for (const item of list) {
          pushItem(item);
          if (results.length >= limit) return results;
        }
      }
    } catch {
      // ignore malformed attribute
    }
  }

  // Fallback jika struktur atribut berubah
  if (!results.length) {
    const unescaped = decodeHtml(html);
    const idRe = /"templateId"\s*:\s*"(\d{10,24})"/g;
    let im;
    while ((im = idRe.exec(unescaped)) !== null) {
      let start = im.index;
      while (start > 0 && unescaped[start] !== '{') start--;
      let depth = 0;
      let inStr = false;
      let esc = false;
      let end = -1;
      for (let i = start; i < unescaped.length && i < start + 6000; i++) {
        const ch = unescaped[i];
        if (esc) { esc = false; continue; }
        if (ch === '\\') { esc = true; continue; }
        if (ch === '"') { inStr = !inStr; continue; }
        if (inStr) continue;
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) { end = i + 1; break; }
        }
      }
      if (end > start) {
        try {
          pushItem(JSON.parse(unescaped.slice(start, end)));
          if (results.length >= limit) break;
        } catch {
          // skip
        }
      }
    }
  }

  return results;
}

export async function getTrending(limit = 25) {
  _verifyWm();
  const res = await http.get(`${BASE_URL}/templates`);
  const items = parseEmbeddedTemplates(String(res.data || ''), Math.max(1, Number(limit) || 25));
  return {
    count: items.length,
    templates: items
  };
}

export async function searchTemplates(keyword = '', limit = 20) {
  _verifyWm();
  const q = String(keyword || '').trim();
  if (!q) throw new Error('Kata kunci pencarian template CapCut wajib diisi.');

  const slug = encodeURIComponent(q.toLowerCase().replace(/\s+/g, '-'));
  let items = [];

  try {
    const res = await http.get(`${BASE_URL}/templates/${slug}`, { validateStatus: () => true });
    if (res.status === 200) {
      items = parseEmbeddedTemplates(String(res.data || ''), limit);
    }
  } catch {
    // fallback ke katalog trending
  }

  if (!items.length) {
    const all = await getTrending(60);
    const low = q.toLowerCase();
    items = all.templates
      .filter((t) => `${t.title} ${t.description} ${t.url}`.toLowerCase().includes(low))
      .slice(0, limit);
  }

  return {
    query: q,
    count: items.length,
    templates: items
  };
}

export async function getDetail(urlOrId) {
  _verifyWm();
  const { templateId, url } = await resolveTemplateId(urlOrId);
  const res = await http.get(url, { validateStatus: () => true });
  if (res.status >= 400) {
    throw new Error(`Template CapCut tidak ditemukan (HTTP ${res.status}).`);
  }

  const html = String(res.data || '');
  const canonicalUrl = html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i)?.[1] || getMetaTag(html, 'og:url') || url;
  const rawTitle = getMetaTag(html, 'og:title') || html.match(/<title>([^<]+)<\/title>/i)?.[1] || '';
  const title = rawTitle.replace(/^CapCut\s+template:\s*/i, '').replace(/\s*\|\s*CapCut.*$/i, '').trim();
  const description = getMetaTag(html, 'og:description') || getMetaTag(html, 'description') || '';

  const usesMatch = description.match(/([\d.,]+[KMB]?)\s*uses/i);
  const likesMatch = description.match(/([\d.,]+[KMB]?)\s*likes/i);
  const authorMatch = description.match(/Check out\s+(.+?)[’']s\s+template/i);

  const videoUrl = getMetaTag(html, 'og:video:secure_url') || getMetaTag(html, 'og:video:url') || getMetaTag(html, 'og:video');
  const coverUrl = getMetaTag(html, 'og:image');
  const width = Number(getMetaTag(html, 'og:video:width') || getMetaTag(html, 'og:image:width')) || null;
  const height = Number(getMetaTag(html, 'og:video:height') || getMetaTag(html, 'og:image:height')) || null;

  return {
    templateId,
    title: title || `CapCut Template ${templateId}`,
    author: authorMatch ? authorMatch[1].trim() : null,
    uses: usesMatch ? usesMatch[1] : null,
    likes: likesMatch ? likesMatch[1] : null,
    description,
    width,
    height,
    coverUrl,
    videoUrl,
    canonicalUrl: decodeHtml(canonicalUrl)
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

export async function downloadVideo(urlOrId, { maxBytes = 100 * 1024 * 1024, saveTo = null } = {}) {
  _verifyWm();
  const info = await getDetail(urlOrId);
  if (!info.videoUrl) {
    throw new Error('Video preview URL tidak ditemukan pada template CapCut ini.');
  }

  const res = await http.get(info.videoUrl, {
    responseType: 'arraybuffer',
    maxContentLength: maxBytes || Infinity,
    headers: { Referer: `${BASE_URL}/` }
  });

  const buffer = Buffer.from(res.data);
  const contentType = String(res.headers['content-type'] || 'video/mp4');
  const safeTitle = (info.title || `capcut-${info.templateId}`).replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 60);
  const filename = `${safeTitle || `capcut_${info.templateId}`}.mp4`;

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
    filename,
    contentType,
    size: buffer.length,
    sizeFormatted: formatBytes(buffer.length),
    buffer,
    savedTo
  };
}

export const downloadFile = downloadVideo;

export default {
  meta,
  resolveTemplateId,
  getTrending,
  searchTemplates,
  getDetail,
  downloadVideo,
  downloadFile
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(_SELF_PATH);

if (isDirectRun) {
  const [cmd = 'trending', ...rest] = process.argv.slice(2);
  const arg = rest.join(' ').trim();

  (async () => {
    if (cmd === 'dl' || cmd === 'download') {
      const r = await downloadVideo(rest[0] || '', { saveTo: rest[1] || '.' });
      console.log(JSON.stringify({ filename: r.filename, size: r.sizeFormatted, contentType: r.contentType, savedTo: r.savedTo }, null, 2));
      return;
    }
    let result;
    if (cmd === 'detail' || /^\d{10,24}$/.test(cmd) || /^https?:\/\//i.test(cmd)) {
      result = await getDetail(cmd === 'detail' ? arg : cmd);
    } else if (cmd === 'search') {
      result = await searchTemplates(arg || 'edit');
    } else {
      result = await getTrending(Number(arg) || 15);
    }
    console.log(JSON.stringify(result, null, 2));
  })().catch((err) => {
    console.error('[capcut]', err?.message || err);
    process.exit(1);
  });
}
