/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/mediafire.js
// Standalone scraper MediaFire: detail file + direct download link & explorer isi folder publik via MediaFire API v1.5

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'mediafire',
  description: 'Scraper MediaFire: info file & direct download link, serta listing isi folder publik (rekursif) via MediaFire API v1.5',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c38d968172bbb9c9a1c0d925987374aeb6');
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
  maxRedirects: 5,
  headers: {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/json,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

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

function decodeHtml(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseMediafireUrl(input = '') {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('URL atau key MediaFire wajib diisi.');

  const folderMatch = raw.match(/mediafire\.com\/folder\/([A-Za-z0-9]+)/i);
  if (folderMatch) {
    return {
      type: 'folder',
      key: folderMatch[1],
      url: `${BASE_URL}/folder/${folderMatch[1]}`
    };
  }

  const fileMatch = raw.match(/mediafire\.com\/(?:file|file_premium|download|view)\/([A-Za-z0-9]+)/i) ||
    raw.match(/mediafire\.com\/\?([A-Za-z0-9]+)/i);
  if (fileMatch) {
    return {
      type: 'file',
      key: fileMatch[1],
      url: `${BASE_URL}/file/${fileMatch[1]}/file`
    };
  }

  if (/^[A-Za-z0-9]{10,20}$/.test(raw)) {
    return {
      type: 'file',
      key: raw,
      url: `${BASE_URL}/file/${raw}/file`
    };
  }

  throw new Error('URL atau quick_key MediaFire tidak dikenali.');
}

function extractScrambledUrl(html = '') {
  const b64Match = html.match(/data-scrambled-url="([A-Za-z0-9+/=]+)"/i);
  if (b64Match) {
    try {
      const decoded = Buffer.from(b64Match[1], 'base64').toString('utf8');
      if (/^https?:\/\//i.test(decoded)) return decoded;
    } catch {
      // ignore
    }
  }
  const directHref =
    html.match(/id="downloadButton"[^>]+href="(https?:\/\/download[^"]+)"/i)?.[1] ||
    html.match(/href="(https?:\/\/download\d*\.mediafire\.com\/[^"]+)"/i)?.[1];
  return directHref ? decodeHtml(directHref) : null;
}

export async function getFileDetail(urlOrKey) {
  _verifyWm();
  const parsed = parseMediafireUrl(urlOrKey);
  if (parsed.type === 'folder') {
    throw new Error('URL ini adalah folder MediaFire. Gunakan getFolder() atau resolve().');
  }

  let apiInfo = null;
  try {
    const apiRes = await http.get(`${BASE_URL}/api/1.5/file/get_info.php`, {
      params: { quick_key: parsed.key, response_format: 'json' },
      validateStatus: () => true
    });
    if (apiRes.data?.response?.result === 'Success') {
      apiInfo = apiRes.data.response.file_info || null;
    }
  } catch {
    // fallback ke HTML saja
  }

  const pageRes = await http.get(parsed.url, { validateStatus: () => true });
  if (pageRes.status >= 400 && !apiInfo) {
    throw new Error(`File MediaFire tidak ditemukan (HTTP ${pageRes.status}).`);
  }

  const html = String(pageRes.data || '');
  const directDownloadUrl = extractScrambledUrl(html);

  const htmlName = decodeHtml(
    html.match(/class="dl-btn-label"[^>]*title="([^"]+)"/i)?.[1] ||
    html.match(/<div class="filename">([\s\S]*?)<\/div>/i)?.[1]?.replace(/<[^>]+>/g, '') ||
    html.match(/<meta property="og:title" content="([^"]+)"/i)?.[1] ||
    ''
  );

  const htmlSize = decodeHtml(
    html.match(/Download\s*\(([\d.,]+\s*(?:B|KB|MB|GB|TB))\)/i)?.[1] ||
    html.match(/File size:\s*<span[^>]*>([^<]+)<\/span>/i)?.[1] ||
    ''
  );

  const htmlDate = decodeHtml(
    html.match(/Uploaded:\s*<span[^>]*>([^<]+)<\/span>/i)?.[1] || ''
  );

  const sizeBytes = apiInfo?.size ? Number(apiInfo.size) : null;
  const filename = apiInfo?.filename || htmlName || parsed.key;
  const ext = path.extname(filename).replace(/^\./, '').toLowerCase() || null;

  return {
    type: 'file',
    quickKey: parsed.key,
    filename,
    extension: ext,
    mimeType: apiInfo?.mimetype || 'application/octet-stream',
    sizeBytes,
    sizeFormatted: sizeBytes !== null ? formatBytes(sizeBytes) : (htmlSize || null),
    hash: apiInfo?.hash || null,
    created: apiInfo?.created || htmlDate || null,
    downloads: apiInfo?.downloads ? Number(apiInfo.downloads) : null,
    privacy: apiInfo?.privacy || null,
    pageUrl: parsed.url,
    directDownloadUrl
  };
}

async function fetchFolderContent(folderKey, contentType = 'files', chunk = 1) {
  const res = await http.get(`${BASE_URL}/api/1.5/folder/get_content.php`, {
    params: {
      folder_key: folderKey,
      content_type: contentType,
      chunk,
      response_format: 'json'
    },
    validateStatus: () => true
  });
  const resp = res.data?.response;
  if (!resp || resp.result !== 'Success') {
    throw new Error(resp?.message || `Gagal membaca folder MediaFire (HTTP ${res.status})`);
  }
  return resp.folder_content || {};
}

export async function getFolder(urlOrKey, { maxChunks = 5, resolveDirect = false } = {}) {
  _verifyWm();
  const parsed = parseMediafireUrl(urlOrKey);
  const folderKey = parsed.key;

  let folderInfo = null;
  try {
    const infoRes = await http.get(`${BASE_URL}/api/1.5/folder/get_info.php`, {
      params: { folder_key: folderKey, response_format: 'json' },
      validateStatus: () => true
    });
    if (infoRes.data?.response?.result === 'Success') {
      folderInfo = infoRes.data.response.folder_info || null;
    }
  } catch {
    // opsional
  }

  const files = [];
  const folders = [];

  for (let chunk = 1; chunk <= maxChunks; chunk++) {
    const fc = await fetchFolderContent(folderKey, 'files', chunk);
    const list = Array.isArray(fc.files) ? fc.files : [];
    for (const f of list) {
      const item = {
        quickKey: f.quickkey,
        filename: f.filename,
        sizeBytes: Number(f.size) || 0,
        sizeFormatted: formatBytes(f.size),
        mimeType: f.mimetype || 'application/octet-stream',
        hash: f.hash || null,
        created: f.created || null,
        downloads: Number(f.downloads) || 0,
        pageUrl: f.links?.normal_download || `${BASE_URL}/file/${f.quickkey}/file`,
        directDownloadUrl: null
      };
      if (resolveDirect) {
        try {
          const detail = await getFileDetail(f.quickkey);
          item.directDownloadUrl = detail.directDownloadUrl;
        } catch {
          // biarkan null jika gagal satu item
        }
      }
      files.push(item);
    }
    if (fc.more_chunks !== 'yes') break;
  }

  try {
    const sub = await fetchFolderContent(folderKey, 'folders', 1);
    for (const d of sub.folders || []) {
      folders.push({
        folderKey: d.folderkey,
        name: d.name,
        fileCount: Number(d.file_count) || 0,
        folderCount: Number(d.folder_count) || 0,
        created: d.created || null,
        url: `${BASE_URL}/folder/${d.folderkey}`
      });
    }
  } catch {
    // tidak ada subfolder
  }

  return {
    type: 'folder',
    folderKey,
    name: folderInfo?.name || folderKey,
    description: folderInfo?.description || '',
    created: folderInfo?.created || null,
    url: `${BASE_URL}/folder/${folderKey}`,
    fileCount: files.length,
    folderCount: folders.length,
    folders,
    files
  };
}

export async function resolve(urlOrKey, opts = {}) {
  _verifyWm();
  const parsed = parseMediafireUrl(urlOrKey);
  if (parsed.type === 'folder') return getFolder(parsed.key, opts);
  return getFileDetail(parsed.key);
}

export async function downloadFile(urlOrKey, { maxBytes = 100 * 1024 * 1024, saveTo = null } = {}) {
  _verifyWm();
  const info = await getFileDetail(urlOrKey);
  if (!info.directDownloadUrl) {
    throw new Error('Direct download URL MediaFire tidak ditemukan.');
  }
  if (maxBytes && info.sizeBytes && info.sizeBytes > maxBytes) {
    throw new Error(`Ukuran file (${info.sizeFormatted}) melebihi batas maxBytes (${formatBytes(maxBytes)}).`);
  }

  const res = await http.get(info.directDownloadUrl, {
    responseType: 'arraybuffer',
    maxContentLength: maxBytes || Infinity,
    headers: { Referer: info.pageUrl }
  });

  const contentType = String(res.headers['content-type'] || info.mimeType || 'application/octet-stream');
  const buffer = Buffer.from(res.data);

  if (contentType.includes('text/html') && !/\.html?$/i.test(info.filename || '')) {
    throw new Error('Server MediaFire mengembalikan halaman HTML, bukan file binary.');
  }

  const dispMatch = String(res.headers['content-disposition'] || '').match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)/i);
  const filename = dispMatch ? decodeURIComponent(dispMatch[1].trim()) : (info.filename || `${info.quickKey}.bin`);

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

export default {
  meta,
  parseMediafireUrl,
  getFileDetail,
  getFolder,
  resolve,
  downloadFile
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(_SELF_PATH);

if (isDirectRun) {
  const [cmd = 'resolve', ...rest] = process.argv.slice(2);
  const target = rest[0] || '';
  const outArg = rest[1] || '';

  (async () => {
    if (!target && !/^https?:\/\//i.test(cmd)) {
      console.log('Pemakaian: node scrape/mediafire.js <resolve|file|folder|dl> <url_atau_key> [output_file]');
      return;
    }
    if (cmd === 'dl' || cmd === 'download') {
      const r = await downloadFile(target, { saveTo: outArg || '.' });
      console.log(JSON.stringify({ filename: r.filename, size: r.sizeFormatted, contentType: r.contentType, savedTo: r.savedTo }, null, 2));
      return;
    }
    let result;
    if (cmd === 'file') result = await getFileDetail(rest.join(' ').trim());
    else if (cmd === 'folder') result = await getFolder(rest.join(' ').trim());
    else result = await resolve(cmd === 'resolve' ? rest.join(' ').trim() : cmd);
    console.log(JSON.stringify(result, null, 2));
  })().catch((err) => {
    console.error('[mediafire]', err?.message || err);
    process.exit(1);
  });
}
