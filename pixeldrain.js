/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/pixeldrain.js
// Standalone scraper & resolver Pixeldrain: info file, album/list, direct download, thumbnail, dan upload opsional

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'pixeldrain',
  description: 'Scraper & resolver Pixeldrain: metadata file, isi album/list, direct download link, thumbnail, dan upload (API resmi)',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5c49399ca73baafc1a9c89e349230');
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
    Accept: 'application/json,text/plain,*/*'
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

export function parsePixeldrainUrl(input = '') {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('URL atau ID Pixeldrain wajib diisi.');

  const listMatch = raw.match(/pixeldrain\.com\/(?:l|api\/list)\/([A-Za-z0-9_-]+)/i);
  if (listMatch) return { type: 'list', id: listMatch[1] };

  const fileMatch = raw.match(/pixeldrain\.com\/(?:u|api\/file|d)\/([A-Za-z0-9_-]+)/i);
  if (fileMatch) return { type: 'file', id: fileMatch[1] };

  if (/^[A-Za-z0-9_-]{4,32}$/.test(raw)) {
    return { type: 'file', id: raw };
  }

  throw new Error('Format URL atau ID Pixeldrain tidak dikenali.');
}

function normalizeFileRecord(d = {}) {
  const id = String(d.id || '').trim();
  return {
    id,
    name: d.name || '',
    size: Number(d.size) || 0,
    sizeFormatted: formatBytes(d.size),
    mimeType: d.mime_type || 'application/octet-stream',
    views: Number(d.views) || 0,
    downloads: Number(d.downloads) || 0,
    bandwidthUsed: Number(d.bandwidth_used) || 0,
    bandwidthUsedFormatted: formatBytes(d.bandwidth_used),
    sha256: d.hash_sha256 || null,
    uploadDate: d.date_upload || null,
    lastViewDate: d.date_last_view || null,
    availability: d.availability || 'available',
    availabilityMessage: d.availability_message || '',
    canDownload: d.can_download !== false,
    viewerUrl: id ? `${BASE_URL}/u/${id}` : null,
    downloadUrl: id ? `${BASE_URL}/api/file/${id}?download` : null,
    streamUrl: id ? `${BASE_URL}/api/file/${id}` : null,
    thumbnailUrl: id ? `${BASE_URL}/api/file/${id}/thumbnail` : null
  };
}

export async function getFileInfo(idOrUrl) {
  _verifyWm();
  const parsed = parsePixeldrainUrl(idOrUrl);
  if (parsed.type === 'list') {
    throw new Error('Link ini adalah album/list Pixeldrain. Gunakan getList() atau resolve().');
  }

  const res = await http.get(`${BASE_URL}/api/file/${encodeURIComponent(parsed.id)}/info`, {
    validateStatus: () => true
  });

  if (res.status !== 200 || !res.data || res.data.success === false) {
    const msg = res.data?.message || `File tidak ditemukan (HTTP ${res.status})`;
    throw new Error(msg);
  }

  return normalizeFileRecord(res.data);
}

export async function getList(idOrUrl) {
  _verifyWm();
  const parsed = parsePixeldrainUrl(idOrUrl);
  const res = await http.get(`${BASE_URL}/api/list/${encodeURIComponent(parsed.id)}`, {
    validateStatus: () => true
  });

  if (res.status !== 200 || !res.data || res.data.success === false) {
    const msg = res.data?.message || `Album/list tidak ditemukan (HTTP ${res.status})`;
    throw new Error(msg);
  }

  const data = res.data;
  const files = Array.isArray(data.files) ? data.files.map(normalizeFileRecord) : [];
  const totalSize = files.reduce((sum, f) => sum + (f.size || 0), 0);

  return {
    type: 'list',
    id: data.id || parsed.id,
    title: data.title || '',
    dateCreated: data.date_created || null,
    fileCount: Number(data.file_count) || files.length,
    totalSize,
    totalSizeFormatted: formatBytes(totalSize),
    url: `${BASE_URL}/l/${data.id || parsed.id}`,
    zipDownloadUrl: `${BASE_URL}/api/list/${data.id || parsed.id}/zip`,
    files
  };
}

export async function resolve(idOrUrl) {
  _verifyWm();
  const parsed = parsePixeldrainUrl(idOrUrl);
  if (parsed.type === 'list') {
    return getList(parsed.id);
  }
  const info = await getFileInfo(parsed.id);
  return { type: 'file', ...info };
}

export async function downloadFile(idOrUrl, { maxBytes = 100 * 1024 * 1024, saveTo = null } = {}) {
  _verifyWm();
  const info = await getFileInfo(idOrUrl);
  if (!info.canDownload) {
    throw new Error(info.availabilityMessage || 'File Pixeldrain sedang tidak dapat diunduh.');
  }
  if (maxBytes && info.size > maxBytes) {
    throw new Error(`Ukuran file (${info.sizeFormatted}) melebihi batas maxBytes (${formatBytes(maxBytes)}).`);
  }

  const res = await http.get(info.streamUrl, {
    responseType: 'arraybuffer',
    maxContentLength: maxBytes || Infinity
  });

  const buffer = Buffer.from(res.data);
  const filename = info.name || `${info.id}.bin`;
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
    contentType: res.headers['content-type'] || info.mimeType,
    size: buffer.length,
    sizeFormatted: formatBytes(buffer.length),
    buffer,
    savedTo
  };
}

export async function uploadFile(buffer, filename = 'upload.bin', apiKey = process.env.PIXELDRAIN_API_KEY || '') {
  _verifyWm();
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    throw new Error('Buffer file kosong atau tidak valid.');
  }
  if (!String(apiKey || '').trim()) {
    throw new Error('Upload ke Pixeldrain membutuhkan API key (parameter apiKey atau env PIXELDRAIN_API_KEY).');
  }

  const auth = Buffer.from(`:${String(apiKey).trim()}`).toString('base64');
  const safeName = encodeURIComponent(path.basename(filename || 'upload.bin'));
  const res = await http.put(`${BASE_URL}/api/file/${safeName}`, buffer, {
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/octet-stream'
    },
    validateStatus: () => true
  });

  if ((res.status !== 200 && res.status !== 201) || !res.data?.id) {
    throw new Error(res.data?.message || `Upload gagal (HTTP ${res.status})`);
  }

  const id = res.data.id;
  return {
    id,
    viewerUrl: `${BASE_URL}/u/${id}`,
    downloadUrl: `${BASE_URL}/api/file/${id}?download`,
    streamUrl: `${BASE_URL}/api/file/${id}`,
    thumbnailUrl: `${BASE_URL}/api/file/${id}/thumbnail`
  };
}

export default {
  meta,
  parsePixeldrainUrl,
  getFileInfo,
  getList,
  resolve,
  downloadFile,
  uploadFile
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(_SELF_PATH);

if (isDirectRun) {
  const [cmd = 'resolve', ...rest] = process.argv.slice(2);
  const target = rest[0] || '';
  const outArg = rest[1] || '';

  (async () => {
    if (!target && cmd !== 'resolve') {
      console.log('Pemakaian: node scrape/pixeldrain.js <resolve|info|list|dl> <url_atau_id> [output_file]');
      return;
    }
    if (cmd === 'dl' || cmd === 'download') {
      const r = await downloadFile(target, { saveTo: outArg || '.' });
      console.log(JSON.stringify({ filename: r.filename, size: r.sizeFormatted, contentType: r.contentType, savedTo: r.savedTo }, null, 2));
      return;
    }
    const fullTarget = rest.join(' ').trim();
    if (!fullTarget) {
      console.log('Pemakaian: node scrape/pixeldrain.js <resolve|info|list|dl> <url_atau_id> [output_file]');
      return;
    }
    let result;
    if (cmd === 'info') result = await getFileInfo(fullTarget);
    else if (cmd === 'list') result = await getList(fullTarget);
    else result = await resolve(cmd === 'resolve' ? fullTarget : [cmd, fullTarget].join(' ').trim());
    console.log(JSON.stringify(result, null, 2));
  })().catch((err) => {
    console.error('[pixeldrain]', err?.message || err);
    process.exit(1);
  });
}
