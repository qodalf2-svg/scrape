/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/krakenfiles.js
// Standalone scraper Krakenfiles: metadata file & direct CDN download URL resolver

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'krakenfiles',
  description: 'Scraper Krakenfiles: metadata file (ukuran, tipe, tanggal, views, downloads) dan resolver direct download URL CDN',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5df8880c47ab0bbc9acc3c3799e327a');
const BASE_URL = _ORIG.value;
const HTTP_TIMEOUT = 25000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': UA,
    Accept: 'text/html,application/xhtml+xml,application/json,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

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

export function parseKrakenUrl(input = '') {
  _verifyWm();
  const raw = String(input || '').trim();
  if (!raw) throw new Error('URL atau hash Krakenfiles wajib diisi.');

  const m = raw.match(/krakenfiles\.com\/(?:view|embed-video|embed-audio)\/([A-Za-z0-9]+)/i);
  if (m) {
    return {
      hash: m[1],
      url: `${BASE_URL}/view/${m[1]}/file.html`
    };
  }

  if (/^[A-Za-z0-9]{6,24}$/.test(raw)) {
    return {
      hash: raw,
      url: `${BASE_URL}/view/${raw}/file.html`
    };
  }

  throw new Error('Format URL atau hash Krakenfiles tidak dikenali.');
}

function pickSubInfo(html = '', label = '') {
  const re = new RegExp(`<span[^>]*class="[^"]*sub-info[^"]*"[^>]*>[\\s\\S]*?${label}[\\s\\S]*?<\\/span>\\s*<span[^>]*class="[^"]*lead-text[^"]*"[^>]*>([\\s\\S]*?)<\\/span>`, 'i');
  const m = html.match(re);
  if (m) return decodeHtml(m[1].replace(/<[^>]+>/g, ''));

  const re2 = new RegExp(`${label}\\s*<\\/[^>]+>\\s*<[^>]+>([^<]+)<`, 'i');
  const m2 = html.match(re2);
  return m2 ? decodeHtml(m2[1]) : null;
}

export async function getDetail(urlOrHash) {
  _verifyWm();
  const { hash, url } = parseKrakenUrl(urlOrHash);

  const res = await http.get(url, { validateStatus: () => true });
  if (res.status >= 400) {
    throw new Error(`File Krakenfiles tidak ditemukan (HTTP ${res.status}).`);
  }

  const html = String(res.data || '');
  const cookies = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');

  const title = decodeHtml(
    html.match(/<span[^>]+class="[^"]*coin-name[^"]*"[^>]*>([\s\S]*?)<\/span>/i)?.[1]?.replace(/<[^>]+>/g, '') ||
    html.match(/<h5[^>]*>([\s\S]*?)<\/h5>/i)?.[1]?.replace(/<[^>]+>/g, '') ||
    html.match(/<title>([^<]+)<\/title>/i)?.[1]?.replace(/\s*-\s*KrakenFiles.*$/i, '') ||
    hash
  );

  const token = html.match(/name="token"[^>]+value="([^"]+)"/i)?.[1] ||
    html.match(/id="dl-token"[^>]+value="([^"]+)"/i)?.[1] ||
    null;

  const formAction = html.match(/id="dl-form"[^>]+action="([^"]+)"/i)?.[1] || `/download/${hash}`;
  const postUrl = formAction.startsWith('http')
    ? formAction
    : `${BASE_URL}${formAction.startsWith('/') ? '' : '/'}${formAction}`;

  const dataHash = html.match(/data-file-hash="([^"]+)"/i)?.[1] || hash;
  const viewsRaw = html.match(/class="[^"]*views-count[^"]*"[^>]*>([^<]+)</i)?.[1] || pickSubInfo(html, 'Views');
  const dlRaw = html.match(/class="[^"]*downloads-count[^"]*"[^>]*>([^<]+)</i)?.[1] || pickSubInfo(html, 'Downloads');

  return {
    hash: dataHash,
    url,
    title,
    fileSize: pickSubInfo(html, 'File size') || pickSubInfo(html, 'Size'),
    fileType: pickSubInfo(html, 'Type'),
    uploadDate: pickSubInfo(html, 'Upload date'),
    lastDownload: pickSubInfo(html, 'Last download'),
    views: viewsRaw ? decodeHtml(viewsRaw) : null,
    downloads: dlRaw ? decodeHtml(dlRaw) : null,
    hasToken: Boolean(token),
    _internal: { token, postUrl, cookies }
  };
}

export async function getDownload(urlOrHash) {
  _verifyWm();
  const detail = await getDetail(urlOrHash);
  const { token, postUrl, cookies } = detail._internal || {};
  const cleanDetail = { ...detail };
  delete cleanDetail._internal;

  if (!token) {
    throw new Error('Token download Krakenfiles tidak ditemukan di halaman file.');
  }

  const form = new URLSearchParams();
  form.set('token', token);

  const res = await http.post(postUrl, form.toString(), {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      'X-Requested-With': 'XMLHttpRequest',
      hash: detail.hash,
      Origin: BASE_URL,
      Referer: detail.url,
      Cookie: cookies
    },
    validateStatus: () => true
  });

  if (res.status !== 200 || !res.data?.url) {
    throw new Error(res.data?.message || `Gagal mendapatkan direct download URL (HTTP ${res.status}).`);
  }

  return {
    ...cleanDetail,
    status: res.data.status || 'ok',
    directDownloadUrl: res.data.url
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

export async function downloadFile(urlOrHash, { maxBytes = 100 * 1024 * 1024, saveTo = null } = {}) {
  _verifyWm();
  const info = await getDownload(urlOrHash);
  if (!info.directDownloadUrl) {
    throw new Error('Direct download URL Krakenfiles tidak ditemukan.');
  }

  const res = await http.get(info.directDownloadUrl, {
    responseType: 'arraybuffer',
    maxContentLength: maxBytes || Infinity,
    headers: { Referer: info.url }
  });

  const buffer = Buffer.from(res.data);
  const contentType = String(res.headers['content-type'] || 'application/octet-stream');
  const dispMatch = String(res.headers['content-disposition'] || '').match(/filename\*?=(?:UTF-8'')?["']?([^"';\n]+)/i);
  const filename = dispMatch ? decodeURIComponent(dispMatch[1].trim()) : (info.title || `${info.hash}.bin`);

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
  parseKrakenUrl,
  getDetail,
  getDownload,
  downloadFile
};

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(_SELF_PATH);

if (isDirectRun) {
  const [cmd = 'download', ...rest] = process.argv.slice(2);
  const target = rest[0] || '';
  const outArg = rest[1] || '';

  (async () => {
    if (!target && !/^https?:\/\//i.test(cmd)) {
      console.log('Pemakaian: node scrape/krakenfiles.js <download|detail|dl> <url_atau_hash> [output_file]');
      return;
    }
    if (cmd === 'dl') {
      const r = await downloadFile(target, { saveTo: outArg || '.' });
      console.log(JSON.stringify({ filename: r.filename, size: r.sizeFormatted, contentType: r.contentType, savedTo: r.savedTo }, null, 2));
      return;
    }
    let result;
    if (cmd === 'detail') {
      result = await getDetail(rest.join(' ').trim());
      delete result._internal;
    } else {
      result = await getDownload(cmd === 'download' ? rest.join(' ').trim() : cmd);
    }
    console.log(JSON.stringify(result, null, 2));
  })().catch((err) => {
    console.error('[krakenfiles]', err?.message || err);
    process.exit(1);
  });
}
