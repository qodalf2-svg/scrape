/**
 * Sumber      : https://whatsapp.com/channel/0029Vb9noMi1dAwBYFjvAx26
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/scanaudio.js
// Standalone ESM audio & video recognition (Shazam fingerprint WASM via shazamio-core)
// + auto-ekstrak audio video/codec via ffmpeg (atau custom extractAudio callback)
// + anti-429 rate-limit retry, pacing, dan rotasi profil Shazam
// + pencocokan versi YouTube berbasis durasi, multi-query expansion, dan skor kemiripan.
// Dependencies: npm install axios shazamio-core (opsional: ffmpeg di PATH untuk video non-AAC / OGG Opus)

import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import axios from 'axios';

const execFileAsync = promisify(execFile);

export const meta = {
  name: 'scanaudio',
  description: 'Deteksi judul lagu dari buffer/file audio & video (Shazam WASM fingerprint + auto-ekstrak audio video + anti-429 retry + fallback deteksi lirik AI Whisper/Genius untuk cover/live) + pencocokan versi YouTube berbasis durasi & kemiripan',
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

const _ORIG = _unlockOrigin('b0e7e21254962f9b1f8cc5e224faa6956afb13bfa017');
const BASE_URL = _ORIG.value;
const HTTP_TIMEOUT = 15000;
const SAMPLE_WINDOW_SEC = 12;
const DEFAULT_OFFSETS = [0, 12, 36, 72];
const LONG_AUDIO_OFFSETS = [12, 0, 36, 72];
const DEFAULT_MAX_OFFSETS = 4;
const DEFAULT_MAX_RETRIES = 4;
const DEFAULT_EXTRACT_MAX_SEC = 120;
const MIN_PACING_MS = 2400;

const SHAZAM_PROFILES = [
  {
    device: 'iphone',
    locale: 'en-US',
    country: 'US',
    timezone: 'America/New_York',
    lat: 40.71,
    lon: -74.01,
    ua: 'Shazam/5141 CFNetwork/1496.0.7 Darwin/23.5.0'
  },
  {
    device: 'android',
    locale: 'en-US',
    country: 'US',
    timezone: 'America/Los_Angeles',
    lat: 34.05,
    lon: -118.24,
    ua: 'Dalvik/2.1.0 (Linux; U; Android 14; Pixel 8 Build/UQ1A.240205.002)'
  },
  {
    device: 'web',
    locale: 'en-US',
    country: 'US',
    timezone: 'Asia/Jakarta',
    lat: -6.2,
    lon: 106.8,
    ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
  },
  {
    device: 'android',
    locale: 'en-GB',
    country: 'GB',
    timezone: 'Europe/London',
    lat: 51.51,
    lon: -0.13,
    ua: 'Dalvik/2.1.0 (Linux; U; Android 13; SM-S918B Build/TP1A.220624.014)'
  },
  {
    device: 'iphone',
    locale: 'id-ID',
    country: 'ID',
    timezone: 'Asia/Jakarta',
    lat: -6.2,
    lon: 106.82,
    ua: 'Shazam/4988 CFNetwork/1494.0.7 Darwin/23.4.0'
  },
  {
    device: 'web',
    locale: 'en-SG',
    country: 'SG',
    timezone: 'Asia/Singapore',
    lat: 1.35,
    lon: 103.82,
    ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
  }
];

let _profileCursor = Math.floor(Math.random() * SHAZAM_PROFILES.length);
let _nextShazamAt = 0;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(BASE_URL)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

const require = createRequire(import.meta.url);
let _shazamCore = null;

function getShazamCore() {
  if (!_shazamCore) {
    _shazamCore = require('shazamio-core');
  }
  return _shazamCore;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

function isNetworkOrApiError(err) {
  if (!err || typeof err !== 'object') return false;
  if (err.isAxiosError || err.response?.status) return true;
  const code = String(err.code || '').toUpperCase();
  return [
    'SHAZAM_RATE_LIMIT',
    'ECONNABORTED',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOTFOUND',
    'EAI_AGAIN',
    'ERR_NETWORK',
    'ERR_BAD_RESPONSE',
    'ERR_BAD_REQUEST'
  ].includes(code);
}

// ─── MEDIA FORMAT & VIDEO CONTAINER DETECTION ────────────────────────────────

const VIDEO_EXT_RE = /\.(mp4|m4v|mkv|webm|mov|avi|flv|3gp|3g2|mpeg|mpg|ts|m2ts|wmv|ogv)$/i;
const AUDIO_EXT_RE = /\.(mp3|wav|flac|m4a|aac|ogg|opus|amr|wma|aiff|aif)$/i;

/**
 * Deteksi container audio/video dari magic bytes + hint filename/mimetype.
 * @param {Buffer|Uint8Array} mediaBytes
 * @param {object} [hints]
 * @param {string} [hints.filename]
 * @param {string} [hints.mimetype]
 * @param {boolean|null} [hints.isVideo]
 */
export function detectMediaFormat(mediaBytes, { filename = '', mimetype = '', isVideo = null } = {}) {
  const buf = Buffer.isBuffer(mediaBytes) ? mediaBytes : Buffer.from(mediaBytes || []);
  const mime = String(mimetype || '').toLowerCase();
  const fname = String(filename || '').toLowerCase();
  const hintVideo =
    typeof isVideo === 'boolean'
      ? isVideo
      : (/^video\//.test(mime) || VIDEO_EXT_RE.test(fname));

  if (buf.length >= 12) {
    const h0 = buf.toString('ascii', 0, 4);
    const h4 = buf.toString('ascii', 4, 8);
    const h8 = buf.toString('ascii', 8, 12);

    // RIFF -> WAV or AVI
    if (h0 === 'RIFF') {
      if (h8 === 'WAVE') return { container: 'wav', ext: '.wav', isVideo: false, isOpus: false, wasmFriendly: true, safeWasmAudio: true };
      if (h8 === 'AVI ') return { container: 'avi', ext: '.avi', isVideo: true, isOpus: false, wasmFriendly: false, safeWasmAudio: false };
    }

    // FLAC
    if (h0 === 'fLaC') {
      return { container: 'flac', ext: '.flac', isVideo: false, isOpus: false, wasmFriendly: true, safeWasmAudio: true };
    }

    // OGG (Vorbis / Opus / Theora video)
    if (h0 === 'OggS') {
      const probe = buf.subarray(0, Math.min(buf.length, 128));
      const isOpus = probe.includes(Buffer.from('OpusHead', 'ascii'));
      const isTheora = probe.includes(Buffer.from('theora', 'ascii'));
      if (isTheora || hintVideo) {
        return { container: 'ogv', ext: '.ogv', isVideo: true, isOpus, wasmFriendly: false, safeWasmAudio: false };
      }
      return {
        container: isOpus ? 'opus' : 'ogg',
        ext: '.ogg',
        isVideo: false,
        isOpus,
        wasmFriendly: !isOpus,
        safeWasmAudio: !isOpus
      };
    }

    // EBML -> WebM / MKV
    if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
      const probe = buf.subarray(0, Math.min(buf.length, 128)).toString('latin1').toLowerCase();
      const isWebm = probe.includes('webm') || mime.includes('webm') || fname.endsWith('.webm');
      return {
        container: isWebm ? 'webm' : 'mkv',
        ext: isWebm ? '.webm' : '.mkv',
        isVideo: true,
        isOpus: false,
        wasmFriendly: false,
        safeWasmAudio: false
      };
    }

    // FLV
    if (h0.startsWith('FLV')) {
      return { container: 'flv', ext: '.flv', isVideo: true, isOpus: false, wasmFriendly: false, safeWasmAudio: false };
    }

    // ASF -> WMV / WMA
    if (buf[0] === 0x30 && buf[1] === 0x26 && buf[2] === 0xb2 && buf[3] === 0x75) {
      return {
        container: hintVideo ? 'wmv' : 'wma',
        ext: hintVideo ? '.wmv' : '.wma',
        isVideo: Boolean(hintVideo),
        isOpus: false,
        wasmFriendly: false,
        safeWasmAudio: false
      };
    }

    // ISO BMFF -> MP4 / MOV / M4A / M4V / 3GP
    if (h4 === 'ftyp') {
      const major = h8.trim().toLowerCase();
      if (major.startsWith('3gp') || major.startsWith('3g2')) {
        return { container: '3gp', ext: '.3gp', isVideo: true, isOpus: false, wasmFriendly: false, safeWasmAudio: false };
      }
      if ((major === 'm4a' || major === 'm4b') && !hintVideo) {
        return { container: 'm4a', ext: '.m4a', isVideo: false, isOpus: false, wasmFriendly: true, safeWasmAudio: false };
      }
      if (major === 'qt') {
        return { container: 'mov', ext: '.mov', isVideo: true, isOpus: false, wasmFriendly: true, safeWasmAudio: false };
      }
      const hasVideBox = buf.includes(Buffer.from('vide', 'ascii'));
      const hasOpusBox = buf.includes(Buffer.from('Opus', 'ascii'));
      const isVid = Boolean(hintVideo || hasVideBox || major === 'm4v');
      return {
        container: isVid ? 'mp4' : 'm4a',
        ext: isVid ? '.mp4' : '.m4a',
        isVideo: isVid,
        isOpus: hasOpusBox,
        wasmFriendly: !hasOpusBox,
        safeWasmAudio: false
      };
    }

    // MP3 (ID3 tag or MPEG frame sync)
    if (h0.startsWith('ID3') || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) {
      return { container: 'mp3', ext: '.mp3', isVideo: false, isOpus: false, wasmFriendly: true, safeWasmAudio: true };
    }

    // MPEG-TS (0x47 sync byte every 188 bytes)
    if (buf.length >= 377 && buf[0] === 0x47 && buf[188] === 0x47) {
      return { container: 'ts', ext: '.ts', isVideo: true, isOpus: false, wasmFriendly: false, safeWasmAudio: false };
    }
  }

  // Fallback via mimetype / filename
  const extMatch = fname.match(VIDEO_EXT_RE) || fname.match(AUDIO_EXT_RE);
  if (extMatch) {
    const ext = extMatch[0].toLowerCase();
    const isVid = VIDEO_EXT_RE.test(ext);
    const wasmFriendly = ['.mp3', '.wav', '.flac', '.m4a', '.aac', '.mp4', '.mov'].includes(ext);
    const safeWasmAudio = ['.mp3', '.wav', '.flac'].includes(ext);
    return { container: ext.slice(1), ext, isVideo: isVid, isOpus: ext === '.opus', wasmFriendly, safeWasmAudio };
  }
  if (mime.includes('webm')) return { container: 'webm', ext: '.webm', isVideo: true, isOpus: false, wasmFriendly: false, safeWasmAudio: false };
  if (mime.includes('matroska') || mime.includes('mkv')) return { container: 'mkv', ext: '.mkv', isVideo: true, isOpus: false, wasmFriendly: false, safeWasmAudio: false };
  if (mime.includes('quicktime')) return { container: 'mov', ext: '.mov', isVideo: true, isOpus: false, wasmFriendly: true, safeWasmAudio: false };
  if (mime.includes('mp4')) return { container: 'mp4', ext: '.mp4', isVideo: hintVideo, isOpus: false, wasmFriendly: true, safeWasmAudio: false };
  if (mime.includes('opus')) return { container: 'opus', ext: '.ogg', isVideo: false, isOpus: true, wasmFriendly: false, safeWasmAudio: false };
  if (mime.includes('ogg')) return { container: 'ogg', ext: '.ogg', isVideo: hintVideo, isOpus: false, wasmFriendly: !hintVideo, safeWasmAudio: !hintVideo };
  if (mime.includes('wav')) return { container: 'wav', ext: '.wav', isVideo: false, isOpus: false, wasmFriendly: true, safeWasmAudio: true };
  if (mime.includes('flac')) return { container: 'flac', ext: '.flac', isVideo: false, isOpus: false, wasmFriendly: true, safeWasmAudio: true };

  return {
    container: hintVideo ? 'mp4' : 'mp3',
    ext: hintVideo ? '.mp4' : '.mp3',
    isVideo: Boolean(hintVideo),
    isOpus: false,
    wasmFriendly: !hintVideo,
    safeWasmAudio: !hintVideo
  };
}

// ─── PURE-JS MEDIA DURATION ESTIMATOR (WAV / MP3 / MP4-MOV-M4A / OGG) ────────

const MPEG1_L3_BITRATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const MPEG2_L3_BITRATES = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const MPEG1_RATES = [44100, 48000, 32000];
const MPEG2_RATES = [22050, 24000, 16000];
const MPEG25_RATES = [11025, 12000, 8000];

function estimateWavDuration(buf) {
  if (buf.length < 44) return 0;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return 0;
  let offset = 12;
  let byteRate = 0;
  let dataSize = 0;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'fmt ' && offset + 20 <= buf.length) {
      byteRate = buf.readUInt32LE(offset + 16);
    } else if (id === 'data') {
      dataSize = size;
      break;
    }
    offset += 8 + size + (size % 2);
  }
  return byteRate > 0 && dataSize > 0 ? Math.round(dataSize / byteRate) : 0;
}

function estimateMp4Duration(buf) {
  if (buf.length < 32 || buf.toString('ascii', 4, 8) !== 'ftyp') return 0;
  const marker = Buffer.from('mvhd', 'ascii');
  let pos = 0;
  while (pos < buf.length) {
    const idx = buf.indexOf(marker, pos);
    if (idx < 4 || idx + 28 > buf.length) break;
    const boxSize = buf.readUInt32BE(idx - 4);
    const version = buf[idx + 4];
    if (boxSize >= 100 && boxSize <= 256) {
      if (version === 0 && idx + 24 <= buf.length) {
        const timescale = buf.readUInt32BE(idx + 16);
        const duration = buf.readUInt32BE(idx + 20);
        if (timescale > 0 && duration > 0) return Math.round(duration / timescale);
      }
      if (version === 1 && idx + 36 <= buf.length) {
        const timescale = buf.readUInt32BE(idx + 24);
        const duration = Number(buf.readBigUInt64BE(idx + 28));
        if (timescale > 0 && duration > 0) return Math.round(duration / timescale);
      }
    }
    pos = idx + 4;
  }
  return 0;
}

function estimateOggDuration(buf) {
  if (buf.length < 64 || buf.toString('ascii', 0, 4) !== 'OggS') return 0;
  let sampleRate = 48000;
  const head = buf.subarray(0, Math.min(buf.length, 256));
  const vorbisIdx = head.indexOf(Buffer.from('\x01vorbis', 'latin1'));
  if (vorbisIdx !== -1 && vorbisIdx + 16 <= head.length) {
    const sr = head.readUInt32LE(vorbisIdx + 12);
    if (sr >= 8000 && sr <= 192000) sampleRate = sr;
  }
  const tailStart = Math.max(0, buf.length - 65536);
  const marker = Buffer.from('OggS', 'ascii');
  let idx = buf.lastIndexOf(marker);
  while (idx >= tailStart) {
    if (idx + 14 <= buf.length) {
      const granule = Number(buf.readBigInt64LE(idx + 6));
      if (granule > 0) return Math.round(granule / sampleRate);
    }
    if (idx === 0) break;
    idx = buf.lastIndexOf(marker, idx - 1);
  }
  return 0;
}

function estimateMp3Duration(buf) {
  if (buf.length < 16) return 0;
  let start = 0;
  if (buf.toString('ascii', 0, 3) === 'ID3' && buf.length >= 10) {
    const tagSize =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f);
    start = 10 + tagSize;
  }

  const scanLimit = Math.min(buf.length - 4, start + 65536);
  for (let i = start; i < scanLimit; i += 1) {
    if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) continue;
    const versionBits = (buf[i + 1] >> 3) & 0x03;
    const layerBits = (buf[i + 1] >> 1) & 0x03;
    const bitrateIdx = (buf[i + 2] >> 4) & 0x0f;
    const sampleIdx = (buf[i + 2] >> 2) & 0x03;
    const channelMode = (buf[i + 3] >> 6) & 0x03;

    if (versionBits === 1 || layerBits === 0 || bitrateIdx === 0 || bitrateIdx === 15 || sampleIdx === 3) continue;

    const isMpeg1 = versionBits === 3;
    const sampleRate = isMpeg1 ? MPEG1_RATES[sampleIdx] : (versionBits === 2 ? MPEG2_RATES[sampleIdx] : MPEG25_RATES[sampleIdx]);
    const bitrateKbps = isMpeg1 ? MPEG1_L3_BITRATES[bitrateIdx] : MPEG2_L3_BITRATES[bitrateIdx];
    if (!sampleRate || !bitrateKbps) continue;

    // Cek Xing / Info VBR header untuk durasi presisi
    const sideInfo = isMpeg1 ? (channelMode === 3 ? 17 : 32) : (channelMode === 3 ? 9 : 17);
    const xingOff = i + 4 + sideInfo;
    if (xingOff + 12 <= buf.length) {
      const tag = buf.toString('ascii', xingOff, xingOff + 4);
      if (tag === 'Xing' || tag === 'Info') {
        const flags = buf.readUInt32BE(xingOff + 4);
        if (flags & 0x01) {
          const frames = buf.readUInt32BE(xingOff + 8);
          const samplesPerFrame = isMpeg1 ? 1152 : 576;
          if (frames > 0) return Math.round((frames * samplesPerFrame) / sampleRate);
        }
      }
    }

    const audioBytes = Math.max(0, buf.length - i);
    return Math.round((audioBytes * 8) / (bitrateKbps * 1000));
  }
  return 0;
}

/**
 * Estimasi durasi audio/video dalam detik secara murni JS (tanpa ffmpeg) untuk WAV, MP4/MOV/M4A, OGG/Opus, dan MP3.
 * @param {Buffer|Uint8Array} mediaBytes
 * @returns {number} durasi dalam detik (0 jika tidak dikenali)
 */
export function estimateAudioDuration(mediaBytes) {
  const buf = Buffer.isBuffer(mediaBytes) ? mediaBytes : Buffer.from(mediaBytes);
  return (
    estimateWavDuration(buf) ||
    estimateMp4Duration(buf) ||
    estimateOggDuration(buf) ||
    estimateMp3Duration(buf) ||
    0
  );
}

// ─── AUDIO EXTRACTION FOR VIDEO & UNSUPPORTED CODECS ─────────────────────────

/**
 * Ekstrak track audio dari buffer video atau audio codec non-WASM menjadi PCM WAV 16kHz mono.
 * Mendukung custom `extractAudio` callback (misal remote render worker) atau fallback otomatis ke ffmpeg lokal.
 */
export async function extractAudioBuffer(
  mediaBuffer,
  {
    filename = '',
    mimetype = '',
    isVideo = null,
    offsetSec = 0,
    durationSec = DEFAULT_EXTRACT_MAX_SEC,
    ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg',
    timeoutMs = 60000,
    extractAudio = null
  } = {}
) {
  _verifyWm();
  const buf = Buffer.isBuffer(mediaBuffer) ? mediaBuffer : Buffer.from(mediaBuffer);
  const format = detectMediaFormat(buf, { filename, mimetype, isVideo });
  const safeOffset = Math.max(0, Math.floor(Number(offsetSec) || 0));
  const safeDuration = Math.max(10, Math.min(300, Math.floor(Number(durationSec) || DEFAULT_EXTRACT_MAX_SEC)));

  if (typeof extractAudio === 'function') {
    const out = await extractAudio({
      buffer: buf,
      filename,
      mimetype,
      offsetSec: safeOffset,
      durationSec: safeDuration,
      format
    });
    const wav = Buffer.isBuffer(out) ? out : Buffer.from(out || []);
    if (wav.length < 1000) {
      const err = new Error('Media/video tidak memiliki track audio yang dapat diekstrak.');
      err.code = 'NO_AUDIO_STREAM';
      throw err;
    }
    return wav;
  }

  const id = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const tmpDir = os.tmpdir();
  const inFile = path.join(tmpDir, `scanaudio_in_${id}${format.ext || '.bin'}`);
  const outFile = path.join(tmpDir, `scanaudio_out_${id}.wav`);

  try {
    await fs.promises.writeFile(inFile, buf);
    const args = ['-y', '-hide_banner', '-loglevel', 'error'];
    if (safeOffset > 0) args.push('-ss', String(safeOffset));
    args.push(
      '-i', inFile,
      '-map', '0:a:0',
      '-t', String(safeDuration),
      '-vn',
      '-c:a', 'pcm_s16le',
      '-ac', '1',
      '-ar', '16000',
      '-f', 'wav',
      outFile
    );

    try {
      await execFileAsync(ffmpegPath, args, {
        timeout: timeoutMs,
        maxBuffer: 4 * 1024 * 1024
      });
    } catch (e) {
      const stderr = String(e?.stderr || e?.message || '');
      if (e?.code === 'ENOENT') {
        const err = new Error(
          `Format ${format.container.toUpperCase()} butuh ekstraksi audio via ffmpeg, tapi ffmpeg tidak ditemukan di sistem.`
        );
        err.code = 'FFMPEG_NOT_FOUND';
        throw err;
      }
      if (/matches no streams|does not contain any stream|output file #0 does not contain/i.test(stderr)) {
        const err = new Error('Video/media tidak memiliki track audio untuk di-scan.');
        err.code = 'NO_AUDIO_STREAM';
        throw err;
      }
      throw new Error(`Gagal ekstrak audio via ffmpeg: ${stderr.trim().slice(0, 180) || e.message}`);
    }

    const wav = await fs.promises.readFile(outFile).catch(() => Buffer.alloc(0));
    if (wav.length < 1000) {
      const err = new Error('Video/media tidak memiliki track audio untuk di-scan.');
      err.code = 'NO_AUDIO_STREAM';
      throw err;
    }
    return wav;
  } finally {
    await fs.promises.unlink(inFile).catch(() => {});
    await fs.promises.unlink(outFile).catch(() => {});
  }
}

function parseDurationTextToSec(text) {
  const raw = String(text || '').trim();
  if (!raw || /live/i.test(raw)) return 0;
  const parts = raw.split(':').map((p) => Number(p.replace(/[^\d]/g, '')));
  if (!parts.length || parts.some((n) => !Number.isFinite(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return parts[0] || 0;
}

function parseViewsText(text) {
  const s = String(text || '').trim().toUpperCase().replace(/,/g, '');
  if (!s || s === '-') return 0;
  const m = s.match(/([\d.]+)\s*([KMB])?/);
  if (!m) return 0;
  const n = parseFloat(m[1]);
  if (!Number.isFinite(n)) return 0;
  const mult = m[2] === 'B' ? 1e9 : (m[2] === 'M' ? 1e6 : (m[2] === 'K' ? 1e3 : 1));
  return Math.round(n * mult);
}

function tokenize(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function parsePcmWavInfo(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 44) return null;
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
  let offset = 12;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let byteRate = 0;
  let blockAlign = 0;
  let bitsPerSample = 0;
  let dataStart = -1;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    if (id === 'fmt ' && offset + 24 <= buf.length) {
      audioFormat = buf.readUInt16LE(offset + 8);
      numChannels = buf.readUInt16LE(offset + 10);
      sampleRate = buf.readUInt32LE(offset + 12);
      byteRate = buf.readUInt32LE(offset + 16);
      blockAlign = buf.readUInt16LE(offset + 20);
      bitsPerSample = buf.readUInt16LE(offset + 22);
    } else if (id === 'data') {
      dataStart = offset + 8;
      dataSize = Math.min(size, Math.max(0, buf.length - dataStart));
      break;
    }
    offset += 8 + size + (size % 2);
  }

  if (audioFormat !== 1 || !numChannels || !sampleRate || !byteRate || !blockAlign || !bitsPerSample || dataStart < 0 || dataSize <= 0) {
    return null;
  }
  return { numChannels, sampleRate, byteRate, blockAlign, bitsPerSample, dataStart, dataSize };
}

function slicePcmWav(buf, offsetSec = 0, windowSec = SAMPLE_WINDOW_SEC, maxWindowSec = SAMPLE_WINDOW_SEC) {
  const info = parsePcmWavInfo(buf);
  if (!info) return null;
  const safeOffset = Math.max(0, Number(offsetSec) || 0);
  const safeWin = Math.max(3, Math.min(maxWindowSec, Number(windowSec) || SAMPLE_WINDOW_SEC));
  const rawStart = Math.floor(safeOffset * info.byteRate);
  const startByte = rawStart - (rawStart % info.blockAlign);
  if (startByte >= info.dataSize) return null;

  const remain = info.dataSize - startByte;
  // Butuh minimal ~1.5 detik audio agar fingerprint valid
  if (remain < Math.floor(info.byteRate * 1.5)) return null;

  const rawLen = Math.min(remain, Math.floor(safeWin * info.byteRate));
  const sliceLen = rawLen - (rawLen % info.blockAlign);
  if (sliceLen <= 0) return null;

  const out = Buffer.allocUnsafe(44 + sliceLen);
  out.write('RIFF', 0, 'ascii');
  out.writeUInt32LE(36 + sliceLen, 4);
  out.write('WAVE', 8, 'ascii');
  out.write('fmt ', 12, 'ascii');
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(info.numChannels, 22);
  out.writeUInt32LE(info.sampleRate, 24);
  out.writeUInt32LE(info.byteRate, 28);
  out.writeUInt16LE(info.blockAlign, 32);
  out.writeUInt16LE(info.bitsPerSample, 34);
  out.write('data', 36, 'ascii');
  out.writeUInt32LE(sliceLen, 40);
  buf.copy(out, 44, info.dataStart + startByte, info.dataStart + startByte + sliceLen);
  return out;
}

function normalizeOffsets(preferredOffset, durationSec = 0, maxOffsets = DEFAULT_MAX_OFFSETS) {
  let offsets = durationSec >= 45 ? [...LONG_AUDIO_OFFSETS] : [...DEFAULT_OFFSETS];
  if (durationSec > 0 && durationSec < 18 && !Number.isFinite(preferredOffset)) {
    offsets = durationSec >= 8 ? [0, 4] : [0];
  }
  if (Number.isFinite(preferredOffset) && preferredOffset >= 0) {
    const base = Math.floor(preferredOffset);
    offsets = [base, base + 12, ...offsets.filter((o) => o !== base && o !== base + 12)];
  }
  if (durationSec > 0) {
    offsets = offsets.filter((o) => o === 0 || o < Math.max(1, durationSec - 3));
    if (!offsets.length) offsets = [0];
  }
  const limit = Math.max(1, Math.min(6, Number(maxOffsets) || DEFAULT_MAX_OFFSETS));
  return offsets.slice(0, limit);
}

/**
 * Buat fingerprint Shazam dari buffer audio/MP4 AAC (MP3, WAV, FLAC, M4A, AAC, MP4 AAC, Ogg Vorbis).
 * Penting: shazamio-core memiliki bug saat argumen `offset > 0` (membuat signature dari 0..offset+seconds),
 * sehingga fungsi ini selalu memotong PCM WAV secara presisi atau memanggil recognizeBytes dari offset 0
 * lalu mengambil chunk 12 detik yang tepat sesuai offset.
 * @param {Buffer|Uint8Array} audioBytes
 * @param {object} [options]
 * @param {number} [options.offset=0]
 * @param {number} [options.seconds=12]
 */
export function fingerprintAudio(audioBytes, { offset = 0, seconds = SAMPLE_WINDOW_SEC } = {}) {
  _verifyWm();
  const buf = Buffer.isBuffer(audioBytes) ? audioBytes : Buffer.from(audioBytes);
  const safeOffset = Math.max(0, Math.floor(Number(offset) || 0));
  const safeSeconds = Math.max(3, Math.min(SAMPLE_WINDOW_SEC, Math.floor(Number(seconds) || SAMPLE_WINDOW_SEC)));
  const { recognizeBytes } = getShazamCore();

  // Jalur presisi untuk PCM WAV: slice tepat di [safeOffset, safeOffset + safeSeconds] lalu fingerprint dari 0
  const wavSlice = slicePcmWav(buf, safeOffset, safeSeconds);
  if (wavSlice) {
    const sigs = recognizeBytes(new Uint8Array(wavSlice), 0, safeSeconds);
    if (!sigs || !sigs.length) return null;
    try {
      const first = sigs[0];
      if (!first?.uri || !first?.samplems) return null;
      return {
        uri: first.uri,
        samplems: first.samplems,
        numberSamples: first.number_samples
      };
    } finally {
      for (const s of sigs) {
        try { s.free(); } catch {}
      }
    }
  }

  // Untuk container terkompresi (MP3/FLAC/M4A/MP4/OGG): SELALU panggil recognizeBytes dengan offset=0
  // agar shazamio-core memecahnya menjadi chunk 12 detik yang bersih dan valid (samplems <= 12000).
  const totalSec = safeOffset > 0 ? safeOffset + safeSeconds : safeSeconds;
  const sigs = recognizeBytes(new Uint8Array(buf), 0, totalSec);
  if (!sigs || !sigs.length) return null;

  try {
    const chunkIdx = safeOffset > 0 ? Math.floor(safeOffset / SAMPLE_WINDOW_SEC) : 0;
    if (chunkIdx >= sigs.length) return null;
    const picked = sigs[chunkIdx];
    if (!picked?.uri || !picked?.samplems) return null;
    return {
      uri: picked.uri,
      samplems: picked.samplems,
      numberSamples: picked.number_samples
    };
  } finally {
    for (const s of sigs) {
      try { s.free(); } catch {}
    }
  }
}

function parseTrackPayload(data, matchedOffsetSec) {
  const track = data?.track;
  const matches = Array.isArray(data?.matches) ? data.matches : [];
  if (!track?.title || !matches.length) return null;

  const songSection = Array.isArray(track.sections)
    ? track.sections.find((s) => s.type === 'SONG')
    : null;
  const metaMap = {};
  for (const item of songSection?.metadata || []) {
    if (item?.title && item?.text) {
      metaMap[String(item.title).toLowerCase()] = String(item.text).trim();
    }
  }

  const m0 = Array.isArray(data?.matches) && data.matches[0] ? data.matches[0] : {};
  const timeSkew = Number(m0.timeskew || 0);
  const freqSkew = Number(m0.frequencyskew || 0);
  const title = String(track.title || '').trim();
  const isRemixLike = /\b(dj|remix|mashup|slowed|sped\s*up|jedag|funkot|bootleg|fvnky)\b/i.test(
    `${title} ${track.subtitle || ''}`
  );
  const isModifiedVersion =
    Math.abs(timeSkew) > 0.012 || Math.abs(freqSkew) > 0.012 || isRemixLike;

  return {
    title,
    artist: String(track.subtitle || '').trim(),
    album: metaMap.album || null,
    label: metaMap.label || null,
    released: metaMap.released || null,
    genre: track.genres?.primary || null,
    shazamUrl: track.url || null,
    geniusUrl: null,
    coverUrl: track.images?.coverarthq || track.images?.coverart || track.share?.image || null,
    matchedOffsetSec,
    timeSkew,
    freqSkew,
    isModifiedVersion,
    detectionMethod: 'shazam',
    matchedLyrics: null
  };
}

// ─── FALLBACK DETEKSI LIRIK (WHISPER GPU -> GENIUS / LRCLIB -> ITUNES) ───────
// Dipakai otomatis ketika Shazam gagal (misal cover akustik, nyanyi live, humming vokal,
// atau editan slowed/sped-up ekstrem yang fingerprint audionya beda dari rekaman master).

const WHISPER_GRADIO_MIRRORS = [
  // CPU-basic cepat (~2.8s) tanpa batas kuota ZeroGPU
  { kind: 'gradio4', host: 'https://balashovilya-whisper-transcriber.hf.space', endpoint: 'predict', extraArgs: [] },
  // ZeroGPU A10G (super akurat ~1.2s bila kuota tersedia)
  { kind: 'gradio4', host: 'https://hf-audio-whisper-large-v3.hf.space', endpoint: 'transcribe', extraArgs: ['transcribe'] },
  { kind: 'gradio4', host: 'https://openai-whisper.hf.space', endpoint: 'predict', extraArgs: ['transcribe'] },
  // Cadangan CPU-basic Gradio v3 tanpa batas kuota ZeroGPU
  { kind: 'gradio3', host: 'https://dinhhccs-transcribe-audio-whisper.hf.space', endpoint: 'api/predict', extraArgs: ['transcribe'] }
];
const LYRICS_MAX_UPLOAD_BYTES = 16 * 1024 * 1024;
const LYRICS_SAMPLE_WINDOW_SEC = 32;

const WHISPER_HALLUCINATION_RE = /^(?:thanks?\s+for\s+watching[.!]?|thank\s+you(?:\s+for\s+watching|\s+so\s+much)?[.!]?|please\s+subscribe[.!]?|subtitles?\s+by\b.*|captioned\s+by\b.*|amara\.org\b.*|mbc\b.*|you[.!]?|bye[.!]?|\.+)$/i;

function cleanTranscribedLyrics(rawText) {
  let s = String(rawText || '')
    .replace(/\[[^\]]{1,40}\]/g, ' ')
    .replace(/\([^)]{1,40}\)/g, ' ')
    .replace(/[♪♫♬♩★☆•]+/g, ' ')
    .replace(/\r?\n+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!s) return '';
  if (WHISPER_HALLUCINATION_RE.test(s)) return '';

  // Buang repetisi halusinasi Whisper (misal "you you you you you")
  const words = s.split(/\s+/);
  const uniqueRatio = new Set(words.map((w) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean)).size / Math.max(1, words.length);
  if (words.length >= 6 && uniqueRatio < 0.25) return '';

  return s;
}

function parseGradioSseText(sseBody) {
  const lines = String(sseBody || '').split(/\r?\n/);
  let lastEvent = '';
  let completePayload = null;
  for (const line of lines) {
    if (line.startsWith('event:')) {
      lastEvent = line.slice(6).trim();
    } else if (line.startsWith('data:')) {
      const raw = line.slice(5).trim();
      if (lastEvent === 'complete' && raw && raw !== 'null') {
        try {
          completePayload = JSON.parse(raw);
        } catch {}
      } else if (lastEvent === 'error') {
        throw new Error(`Gradio Whisper error: ${raw.slice(0, 140) || 'unknown'}`);
      }
    }
  }
  if (!completePayload) return '';
  if (typeof completePayload === 'string') return completePayload;
  if (Array.isArray(completePayload)) {
    for (const item of completePayload) {
      if (typeof item === 'string' && item.trim()) return item;
      if (item && typeof item === 'object' && typeof item.text === 'string' && item.text.trim()) {
        return item.text;
      }
    }
  }
  if (typeof completePayload.text === 'string') return completePayload.text;
  return '';
}

async function callGradioWhisperMirror(mirror, uploadBuf, { filename = 'audio.wav', mimetype = 'audio/wav', timeoutMs = 30000 } = {}) {
  if (mirror.kind === 'gradio3') {
    const mime = mimetype || 'audio/wav';
    const dataUri = `data:${mime};base64,${uploadBuf.toString('base64')}`;
    const res = await http.post(
      `${mirror.host}/${mirror.endpoint}`,
      { data: [{ name: filename || 'audio.wav', data: dataUri }, ...(mirror.extraArgs || [])] },
      { timeout: Math.max(35000, timeoutMs) }
    );
    const arr = res?.data?.data;
    if (Array.isArray(arr)) {
      for (const item of arr) {
        if (typeof item === 'string' && item.trim()) return item;
      }
    }
    return '';
  }

  const form = new FormData();
  form.append('files', new Blob([uploadBuf], { type: mimetype || 'audio/wav' }), filename || 'audio.wav');
  const upRes = await fetch(`${mirror.host}/gradio_api/upload`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(Math.min(18000, timeoutMs))
  });
  if (!upRes.ok) {
    throw new Error(`Upload ${mirror.host} HTTP ${upRes.status}`);
  }
  const upData = await upRes.json().catch(() => null);
  const remotePath = Array.isArray(upData) ? upData[0] : upData?.path;
  if (!remotePath || typeof remotePath !== 'string') {
    throw new Error(`Upload ${mirror.host} gagal: path kosong`);
  }

  const callRes = await http.post(
    `${mirror.host}/gradio_api/call/${mirror.endpoint}`,
    {
      data: [{ path: remotePath, meta: { _type: 'gradio.FileData' } }, ...(mirror.extraArgs || [])]
    },
    { timeout: Math.min(18000, timeoutMs) }
  );
  const eventId = callRes?.data?.event_id;
  if (!eventId) {
    throw new Error(`Gradio ${mirror.host} tidak mengembalikan event_id`);
  }

  const sseRes = await http.get(`${mirror.host}/gradio_api/call/${mirror.endpoint}/${eventId}`, {
    responseType: 'text',
    timeout: timeoutMs
  });
  return parseGradioSseText(sseRes?.data || '');
}

/**
 * Transkrip vokal/lirik dari buffer audio atau video memakai Whisper Large-v3 GPU (multi-mirror, tanpa API key).
 */
export async function transcribeAudioLyrics(
  mediaBuffer,
  { filename = '', mimetype = '', offsetSec = 0, maxDurationSec = LYRICS_SAMPLE_WINDOW_SEC, timeoutMs = 30000 } = {}
) {
  _verifyWm();
  const buf = Buffer.isBuffer(mediaBuffer) ? mediaBuffer : Buffer.from(mediaBuffer || []);
  if (!buf.length) return '';

  let uploadBuf = buf;
  let uploadName = filename || '';
  let uploadMime = mimetype || '';

  // Kalau PCM WAV, potong jendela <= 32 detik agar upload ringan & inferensi super cepat (~1 detik)
  const wavInfo = parsePcmWavInfo(buf);
  if (wavInfo) {
    const wavDur = estimateWavDuration(buf);
    const startSec = Math.max(0, Math.min(Math.floor(Number(offsetSec) || 0), Math.max(0, wavDur - 4)));
    const clipped = slicePcmWav(buf, startSec, maxDurationSec, 45);
    if (clipped) uploadBuf = clipped;
    uploadName = 'audio.wav';
    uploadMime = 'audio/wav';
  } else {
    const fmt = detectMediaFormat(buf, { filename, mimetype });
    uploadName = uploadName || `media${fmt.ext || '.mp4'}`;
    uploadMime = uploadMime || (fmt.isVideo ? 'video/mp4' : 'audio/mpeg');
  }

  if (uploadBuf.length > LYRICS_MAX_UPLOAD_BYTES) {
    return '';
  }

  let lastErr = null;
  for (const mirror of WHISPER_GRADIO_MIRRORS) {
    try {
      const raw = await callGradioWhisperMirror(mirror, uploadBuf, {
        filename: uploadName,
        mimetype: uploadMime,
        timeoutMs
      });
      const cleaned = cleanTranscribedLyrics(raw);
      if (cleaned) return cleaned;
      // Kalau Whisper merespons sukses tapi kosong (murni instrumental/hening), tidak perlu coba mirror lain
      if (typeof raw === 'string') return '';
    } catch (err) {
      lastErr = err;
    }
  }

  if (lastErr) return '';
  return '';
}

function buildBigrams(tokens) {
  const out = new Set();
  for (let i = 0; i + 1 < tokens.length; i += 1) {
    out.add(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return out;
}

function buildLyricQueryVariants(cleanedLyrics) {
  const words = String(cleanedLyrics || '').trim().split(/\s+/).filter(Boolean);
  if (words.length < 4) return [];

  const variants = [];
  if (words.length <= 20) {
    variants.push(words.join(' '));
  } else {
    variants.push(words.slice(0, 18).join(' '));
  }

  // Sliding sub-windows: mencegah 1-2 kata salah dengar di awal/akhir memblokir hasil Genius
  if (words.length >= 8) {
    const headLen = Math.max(6, Math.min(9, Math.floor(words.length * 0.65)));
    variants.push(words.slice(0, headLen).join(' '));

    const tailStart = Math.max(2, Math.floor(words.length * 0.32));
    const tailSlice = words.slice(tailStart, tailStart + 10);
    if (tailSlice.length >= 5) {
      variants.push(tailSlice.join(' '));
    }
  }

  const seen = new Set();
  return variants.filter((q) => {
    const k = q.toLowerCase();
    if (!k || k.length < 14 || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

async function queryGeniusLyrics(query) {
  try {
    const { data } = await http.get('https://genius.com/api/search/lyric', {
      params: { q: query, page: 1, per_page: 8 },
      headers: {
        // Hindari string "Chrome/..." tanpa sec-ch-ua karena Cloudflare Genius memblokir dengan HTTP 403
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Accept: 'application/json'
      },
      timeout: 12000
    });
    const sections = data?.response?.sections || [];
    const lyricSec = sections.find((s) => s.type === 'lyric') || sections[0];
    return Array.isArray(lyricSec?.hits) ? lyricSec.hits : [];
  } catch {
    return [];
  }
}

async function enrichTrackFromItunes(title, artist) {
  try {
    const term = [artist, title].filter(Boolean).join(' ').trim();
    if (!term) return null;
    const { data } = await http.get('https://itunes.apple.com/search', {
      params: { term, entity: 'song', limit: 6 },
      timeout: 8000
    });
    const results = Array.isArray(data?.results) ? data.results : [];
    if (!results.length) return null;

    const targetTitleTokens = tokenize(title);
    const targetArtistTokens = tokenize(artist);
    let best = null;
    let bestScore = -1;

    for (const r of results) {
      const rt = normalizeSearchText(r.trackName || '');
      const ra = normalizeSearchText(r.artistName || '');
      let sc = 0;
      if (targetTitleTokens.length) {
        const hitT = targetTitleTokens.filter((t) => rt.includes(t)).length / targetTitleTokens.length;
        sc += hitT * 60;
      }
      if (targetArtistTokens.length) {
        const hitA = targetArtistTokens.filter((t) => ra.includes(t)).length / targetArtistTokens.length;
        sc += hitA * 40;
      }
      if (/\b(acoustic|remix|live|karaoke|instrumental|sped\s*up|slowed)\b/i.test(r.trackName || '') &&
          !/\b(acoustic|remix|live|karaoke|instrumental|sped\s*up|slowed)\b/i.test(title || '')) {
        sc -= 15;
      }
      if (sc > bestScore) {
        bestScore = sc;
        best = r;
      }
    }

    if (!best || bestScore < 55) return null;
    return {
      album: best.collectionName || null,
      genre: best.primaryGenreName || null,
      released: best.releaseDate ? String(best.releaseDate).slice(0, 4) : null,
      coverUrl: best.artworkUrl100 ? String(best.artworkUrl100).replace(/100x100bb/i, '600x600bb') : null
    };
  } catch {
    return null;
  }
}

/**
 * Cari lagu berdasarkan potongan lirik hasil transkrip (Genius Lyric Search + anti-false-positive gate + iTunes enrichment).
 */
export async function searchSongByLyrics(lyricsText, { matchedOffsetSec = 0 } = {}) {
  _verifyWm();
  const cleaned = cleanTranscribedLyrics(lyricsText);
  const allQueryTokens = tokenize(cleaned);
  if (cleaned.length < 16 || allQueryTokens.length < 4) return null;

  const queries = buildLyricQueryVariants(cleaned);
  if (!queries.length) return null;

  const hitLists = await Promise.all(queries.slice(0, 3).map((q) => queryGeniusLyrics(q)));
  const candidates = new Map();
  const fullDistinctTokens = [...new Set(allQueryTokens)];
  const fullBigrams = buildBigrams(allQueryTokens);

  for (let qi = 0; qi < hitLists.length; qi += 1) {
    const qTokens = tokenize(queries[qi]);
    const qBigrams = buildBigrams(qTokens);
    const hits = hitLists[qi] || [];

    for (const h of hits) {
      const r = h?.result;
      if (!r?.title || !r?.primary_artist?.name) continue;
      const artistName = String(r.primary_artist.name).trim();
      const titleName = String(r.title).trim();

      // Abaikan halaman terjemahan/romanisasi/skrip bukan lagu asli
      if (/genius\s+(english\s+)?translations?|genius\s+romanizations?|spotify|billboard/i.test(artistName)) {
        continue;
      }

      const highlightText = String(h?.highlights?.[0]?.value || '').trim();
      const hlTokens = tokenize(highlightText);
      const hlSet = new Set(hlTokens);
      const hlBigrams = buildBigrams(hlTokens);

      // Hitung kecocokan terhadap sub-query DAN transkrip penuh (verifikasi ketat agar tidak false-positive pada obrolan biasa)
      const distinctQ = [...new Set(qTokens)];
      const subOverlap = distinctQ.filter((t) => hlSet.has(t)).length;
      const fullOverlap = fullDistinctTokens.filter((t) => hlSet.has(t)).length;
      const subRatio = subOverlap / Math.max(1, distinctQ.length);
      const fullRatio = fullOverlap / Math.max(1, fullDistinctTokens.length);
      const overlapCount = Math.max(subOverlap, fullOverlap);
      const overlapRatio = fullDistinctTokens.length >= 8 ? fullRatio : Math.max(subRatio, fullRatio);

      let subBigrams = 0;
      for (const bg of qBigrams) {
        if (hlBigrams.has(bg)) subBigrams += 1;
      }
      let fullBigramHits = 0;
      for (const bg of fullBigrams) {
        if (hlBigrams.has(bg)) fullBigramHits += 1;
      }
      const bigramMatches = Math.max(subBigrams, fullBigramHits);

      const exactWords = Number(h.nb_exact_words || h.matched_words || 0);
      const matchedWords = Number(h.matched_words || 0);

      // Gate anti-false-positive: cegah obrolan biasa/intro YouTube nyangkut ke skit/lagu acak
      const minBigrams = fullDistinctTokens.length >= 10 ? 3 : 2;
      const hasStrongPhrase = bigramMatches >= minBigrams || (bigramMatches >= 1 && overlapCount >= 5 && fullRatio >= 0.55);
      const hasStrongCoverage =
        (exactWords >= 5 && overlapRatio >= 0.45) ||
        (overlapCount >= 5 && overlapRatio >= 0.5) ||
        (matchedWords >= 6 && overlapCount >= 4 && bigramMatches >= minBigrams && overlapRatio >= 0.45);

      if (!hasStrongPhrase || !hasStrongCoverage) continue;

      const pageviews = Number(r?.stats?.pageviews || 0);
      let score =
        overlapCount * 10 +
        bigramMatches * 14 +
        Math.round(overlapRatio * 45) +
        Math.min(35, exactWords * 3);

      // Bonus popularitas Genius agar rilis asli jauh mengungguli reupload/fan-page
      if (pageviews > 0) {
        score += Math.round(Math.log10(pageviews + 1) * 9);
      }
      if (r.release_date_components?.year) score += 4;

      // Penalti versi remix/cover/translation di judul jika ada versi aslinya
      if (/\b(remix|cover|translation|romanized|karaoke|sped\s*up|slowed|parody|mashup)\b/i.test(titleName)) {
        score -= 18;
      }

      // Penalti halaman spam yang judulnya persis potongan lirik (bukan judul asli)
      const normTitle = normalizeSearchText(titleName);
      const normCleaned = normalizeSearchText(cleaned);
      if (normTitle.length >= 20 && normCleaned.includes(normTitle) && pageviews < 25000) {
        score -= 22;
      }

      const key = `${normalizeSearchText(artistName)}|${normalizeSearchText(titleName)}`;
      const prev = candidates.get(key);
      if (!prev || score > prev.score) {
        candidates.set(key, {
          score,
          title: titleName,
          artist: artistName,
          released: r.release_date_components?.year ? String(r.release_date_components.year) : null,
          geniusUrl: r.url || null,
          coverUrl: (r.song_art_image_url && !/default_cover_image/i.test(r.song_art_image_url))
            ? r.song_art_image_url
            : null,
          lyricSnippet: highlightText.replace(/\s+/g, ' ').trim(),
          overlapCount,
          bigramMatches
        });
      }
    }
  }

  const ranked = Array.from(candidates.values()).sort((a, b) => b.score - a.score);
  const top = ranked[0];
  if (!top) return null;

  const itunes = await enrichTrackFromItunes(top.title, top.artist);
  return {
    title: top.title,
    artist: top.artist,
    album: itunes?.album || null,
    label: null,
    released: itunes?.released || top.released || null,
    genre: itunes?.genre || null,
    shazamUrl: null,
    geniusUrl: top.geniusUrl,
    coverUrl: itunes?.coverUrl || top.coverUrl || null,
    matchedOffsetSec,
    timeSkew: 0,
    freqSkew: 0,
    isModifiedVersion: false,
    detectionMethod: 'lyrics_fallback',
    matchedLyrics: cleaned,
    lyricSnippet: top.lyricSnippet
  };
}

/**
 * Deteksi lagu via transkripsi lirik audio/video (cocok untuk cover akustik, nyanyi live, VN, atau versi ubahan).
 */
export async function recognizeByLyrics(
  mediaBuffer,
  {
    wavBuffer = null,
    filename = '',
    mimetype = '',
    offsetSec = 0,
    transcribeAudio = null
  } = {}
) {
  _verifyWm();
  const sourceBuf = Buffer.isBuffer(wavBuffer) && wavBuffer.length >= 1000 ? wavBuffer : mediaBuffer;
  if (!sourceBuf || !sourceBuf.length) return null;

  let transcript = '';
  if (typeof transcribeAudio === 'function') {
    const custom = await transcribeAudio({
      wavBuffer: Buffer.isBuffer(wavBuffer) ? wavBuffer : null,
      buffer: Buffer.isBuffer(mediaBuffer) ? mediaBuffer : Buffer.from(mediaBuffer || []),
      filename,
      mimetype,
      offsetSec
    });
    transcript = typeof custom === 'string' ? custom : String(custom?.text || '');
  } else {
    transcript = await transcribeAudioLyrics(sourceBuf, {
      filename: sourceBuf === wavBuffer ? 'audio.wav' : filename,
      mimetype: sourceBuf === wavBuffer ? 'audio/wav' : mimetype,
      offsetSec
    });
  }

  if (!transcript) return null;
  return searchSongByLyrics(transcript, { matchedOffsetSec: Math.max(0, Math.floor(Number(offsetSec) || 0)) });
}

function parseRetryAfterMs(headers) {
  const raw = headers?.['retry-after'] || headers?.['Retry-After'];
  if (!raw) return 0;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 0) return Math.min(12000, Math.round(num * 1000));
  const ts = Date.parse(String(raw));
  if (Number.isFinite(ts)) return Math.min(12000, Math.max(0, ts - Date.now()));
  return 0;
}

async function queryShazam(sig, { maxRetries = DEFAULT_MAX_RETRIES } = {}) {
  const attempts = Math.max(1, (Number(maxRetries) || DEFAULT_MAX_RETRIES) + 1);
  let lastErr = null;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const waitPacing = _nextShazamAt - Date.now();
    if (waitPacing > 0) {
      await sleep(waitPacing);
    }

    const profile = SHAZAM_PROFILES[_profileCursor % SHAZAM_PROFILES.length];
    _profileCursor = (_profileCursor + 1) % SHAZAM_PROFILES.length;

    const u1 = crypto.randomUUID().toUpperCase();
    const u2 = crypto.randomUUID().toUpperCase();
    const url =
      `${BASE_URL}/discovery/v5/${profile.locale}/${profile.country}/${profile.device}/-/tag/${u1}/${u2}` +
      '?sync=true&webv3=true&sampling=true&connected=&shazamapiversion=v3&sharehub=true&hubv5minorversion=v5.1&hidelb=true&video=v3';

    const now = Date.now();
    const jitter = () => (Math.random() - 0.5) * 0.04;
    const payload = {
      geolocation: {
        altitude: 150 + Math.floor(Math.random() * 200),
        latitude: Number((profile.lat + jitter()).toFixed(4)),
        longitude: Number((profile.lon + jitter()).toFixed(4))
      },
      signature: {
        samplems: sig.samplems,
        timestamp: now,
        uri: sig.uri
      },
      timestamp: now,
      timezone: profile.timezone
    };

    try {
      const { data } = await http.post(url, payload, {
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': profile.ua,
          'Content-Language': profile.locale.replace('-', '_'),
          Accept: 'application/json'
        }
      });

      const suggested = Number(data?.retryms || 0);
      const paceMs = suggested > 0
        ? Math.min(4200, Math.max(MIN_PACING_MS, Math.round(suggested * 0.48)))
        : MIN_PACING_MS;
      _nextShazamAt = Date.now() + paceMs;
      return data;
    } catch (err) {
      lastErr = err;
      const status = err?.response?.status || 0;
      const retryable =
        status === 429 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        ['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN'].includes(err?.code);

      if (!retryable || attempt >= attempts - 1) {
        if (status === 429) {
          const rlErr = new Error('Shazam sedang rate limit (HTTP 429), coba lagi beberapa detik lagi.');
          rlErr.status = 429;
          rlErr.code = 'SHAZAM_RATE_LIMIT';
          rlErr.cause = err;
          throw rlErr;
        }
        throw err;
      }

      const headerDelay = parseRetryAfterMs(err?.response?.headers);
      const backoffMs = headerDelay || Math.min(
        9000,
        1800 * (attempt + 1) + Math.floor(Math.random() * 700)
      );
      _nextShazamAt = Date.now() + backoffMs;
      await sleep(backoffMs);
    }
  }

  throw lastErr;
}

async function scanOffsetsOnBuffer(bytes, offsets, { baseOffsetSec = 0, windowSec = SAMPLE_WINDOW_SEC, maxRetries = DEFAULT_MAX_RETRIES } = {}) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  const isPcmWav = Boolean(parsePcmWavInfo(buf));
  let producedAnySig = false;
  let lastDecodeErr = null;

  // Untuk file terkompresi (MP3/FLAC/M4A/MP4/OGG), decode SEKALI dari offset 0 untuk dapat semua chunk 12 detik yang bersih
  if (!isPcmWav && offsets.length > 1) {
    const maxNeededSec = Math.min(180, Math.max(...offsets) + windowSec);
    let chunks = [];
    try {
      const { recognizeBytes } = getShazamCore();
      const rawSigs = recognizeBytes(new Uint8Array(buf), 0, maxNeededSec);
      try {
        chunks = (rawSigs || []).map((s) => (
          s?.uri && s?.samplems
            ? { uri: s.uri, samplems: s.samplems, numberSamples: s.number_samples }
            : null
        ));
      } finally {
        for (const s of rawSigs || []) {
          try { s.free(); } catch {}
        }
      }
    } catch (decodeErr) {
      const err = new Error(typeof decodeErr === 'string' ? decodeErr : (decodeErr?.message || 'Gagal decode audio/video di WASM'));
      err.code = 'WASM_DECODE_ERROR';
      err.cause = decodeErr;
      throw err;
    }

    const triedChunkIdx = new Set();
    for (const relSec of offsets) {
      const idx = Math.floor(Math.max(0, relSec) / SAMPLE_WINDOW_SEC);
      if (idx >= chunks.length || triedChunkIdx.has(idx)) continue;
      triedChunkIdx.add(idx);
      const sig = chunks[idx];
      if (!sig) continue;
      producedAnySig = true;

      const data = await queryShazam(sig, { maxRetries });
      const track = parseTrackPayload(data, baseOffsetSec + idx * SAMPLE_WINDOW_SEC);
      if (track) return { track, producedAnySig };
    }
    return { track: null, producedAnySig, lastDecodeErr };
  }

  for (const relSec of offsets) {
    let sig = null;
    try {
      sig = fingerprintAudio(buf, { offset: relSec, seconds: windowSec });
    } catch (decodeErr) {
      lastDecodeErr = decodeErr;
      // Jika offset pertama gagal decode, langsung lempar agar caller fallback ke ekstraksi audio
      if (!producedAnySig) {
        const err = new Error(typeof decodeErr === 'string' ? decodeErr : (decodeErr?.message || 'Gagal decode audio/video di WASM'));
        err.code = 'WASM_DECODE_ERROR';
        err.cause = decodeErr;
        throw err;
      }
      break;
    }

    if (!sig) continue;
    producedAnySig = true;

    const data = await queryShazam(sig, { maxRetries });
    const track = parseTrackPayload(data, baseOffsetSec + relSec);
    if (track) return { track, producedAnySig };
  }

  return { track: null, producedAnySig, lastDecodeErr };
}

/**
 * Deteksi lagu dari buffer audio ATAU video menggunakan Shazam fingerprint + auto-ekstrak audio + anti-429 retry
 * + fallback otomatis transkripsi lirik AI (Whisper GPU -> Genius) untuk cover akustik / live / versi ubahan.
 */
export async function recognizeBuffer(
  mediaBuffer,
  {
    offset = null,
    durationSec = 0,
    windowSec = SAMPLE_WINDOW_SEC,
    filename = '',
    mimetype = '',
    isVideo = null,
    extractAudio = null,
    transcribeAudio = null,
    enableLyricsFallback = true,
    ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg',
    forceExtract = false,
    maxOffsets = DEFAULT_MAX_OFFSETS,
    maxRetries = DEFAULT_MAX_RETRIES
  } = {}
) {
  _verifyWm();
  const buf = Buffer.isBuffer(mediaBuffer) ? mediaBuffer : Buffer.from(mediaBuffer);
  const fmt = detectMediaFormat(buf, { filename, mimetype, isVideo });
  const resolvedDur = durationSec > 0 ? Math.round(durationSec) : estimateAudioDuration(buf);
  const offsets = normalizeOffsets(offset, resolvedDur, maxOffsets);

  // Untuk container video / AAC (MP4/M4A/MOV), Symphonia WASM tidak mendukung HE-AAC/SBR
  // sehingga bisa decode di setengah sample-rate. Jika ekstraksi audio (ffmpeg/worker) tersedia,
  // utamakan ekstraksi PCM WAV 16kHz mono terlebih dulu; hanya fallback ke WASM bila ffmpeg tidak tersedia.
  const preferExtractFirst = Boolean(forceExtract || !fmt.wasmFriendly || fmt.isVideo || !fmt.safeWasmAudio);
  let mustExtractOnly = Boolean(forceExtract || !fmt.wasmFriendly);
  let extractedWavBuf = null;
  let extractedBaseOffset = 0;

  const tryLyricsFallback = async () => {
    if (!enableLyricsFallback) return null;
    try {
      const targetOffset = extractedWavBuf
        ? Math.max(0, (Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0) - extractedBaseOffset)
        : (Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0);
      return await recognizeByLyrics(buf, {
        wavBuffer: extractedWavBuf,
        filename,
        mimetype,
        offsetSec: targetOffset,
        transcribeAudio
      });
    } catch {
      return null;
    }
  };

  const runExtractedScan = async () => {
    const hasExplicitOffset = Number.isFinite(offset) && offset > 0;
    const extractStartSec = hasExplicitOffset ? Math.floor(offset) : 0;
    const extractLenSec = hasExplicitOffset
      ? 45
      : Math.min(DEFAULT_EXTRACT_MAX_SEC, Math.max(45, resolvedDur || DEFAULT_EXTRACT_MAX_SEC));

    const wavBuf = await extractAudioBuffer(buf, {
      filename,
      mimetype,
      isVideo: fmt.isVideo,
      offsetSec: extractStartSec,
      durationSec: extractLenSec,
      ffmpegPath,
      extractAudio
    });
    extractedWavBuf = wavBuf;
    extractedBaseOffset = extractStartSec;

    const wavDur = estimateWavDuration(wavBuf) || extractLenSec;
    const wavOffsets = hasExplicitOffset
      ? normalizeOffsets(0, wavDur, Math.min(2, maxOffsets))
      : normalizeOffsets(null, wavDur, maxOffsets);

    const extractedRes = await scanOffsetsOnBuffer(wavBuf, wavOffsets, {
      baseOffsetSec: extractStartSec,
      windowSec,
      maxRetries
    });
    return extractedRes.track || null;
  };

  if (preferExtractFirst) {
    try {
      const found = await runExtractedScan();
      if (found) return found;
      return await tryLyricsFallback();
    } catch (extractErr) {
      if (extractErr?.code === 'NO_AUDIO_STREAM') {
        throw extractErr;
      }
      // Kalau Shazam kena rate limit / error jaringan, coba fallback lirik sebelum melempar error
      if (isNetworkOrApiError(extractErr)) {
        const lyricTrack = await tryLyricsFallback();
        if (lyricTrack) return lyricTrack;
        throw extractErr;
      }
      // Kalau container tidak bisa di-WASM sama sekali, coba fallback lirik langsung sebelum gagal
      if (mustExtractOnly) {
        const lyricTrack = await tryLyricsFallback();
        if (lyricTrack) return lyricTrack;
        throw extractErr;
      }
      // Fallback ke WASM untuk MP4/M4A/MOV bila ffmpeg/worker tidak tersedia
    }
  }

  // Fast path WASM (untuk MP3, WAV, FLAC, Ogg Vorbis, atau fallback MP4/M4A saat ffmpeg tidak ada)
  try {
    const res = await scanOffsetsOnBuffer(buf, offsets, {
      baseOffsetSec: 0,
      windowSec,
      maxRetries
    });
    if (res.track) return res.track;
    if (!preferExtractFirst && (!res.producedAnySig || (fmt.isVideo && res.lastDecodeErr))) {
      const extracted = await runExtractedScan();
      if (extracted) return extracted;
    }
    return await tryLyricsFallback();
  } catch (err) {
    // JANGAN salah kira error HTTP/429 sebagai error codec WASM!
    if (isNetworkOrApiError(err)) {
      const lyricTrack = await tryLyricsFallback();
      if (lyricTrack) return lyricTrack;
      throw err;
    }
    if (preferExtractFirst) {
      const lyricTrack = await tryLyricsFallback();
      if (lyricTrack) return lyricTrack;
      throw err;
    }
    try {
      const extracted = await runExtractedScan();
      if (extracted) return extracted;
    } catch (e2) {
      if (e2?.code === 'NO_AUDIO_STREAM') throw e2;
      const lyricTrack = await tryLyricsFallback();
      if (lyricTrack) return lyricTrack;
      throw e2;
    }
    return await tryLyricsFallback();
  }
}

/**
 * Deteksi lagu dari path file audio atau video lokal.
 */
export async function recognizeFile(filePath, options = {}) {
  _verifyWm();
  const buf = await fs.promises.readFile(filePath);
  return recognizeBuffer(buf, { filename: path.basename(filePath), ...options });
}

// ─── YOUTUBE DIRECT SEARCH + DURATION-AWARE RANKING ──────────────────────────

function readRunsText(obj) {
  if (!obj) return '';
  if (typeof obj.simpleText === 'string') return obj.simpleText.trim();
  if (Array.isArray(obj.runs)) {
    return obj.runs.map((r) => r?.text || '').join('').trim();
  }
  return '';
}

function extractYtInitialData(html) {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  for (const marker of markers) {
    const start = html.indexOf(marker);
    if (start === -1) continue;
    let i = start + marker.length;
    while (i < html.length && html[i] !== '{') i += 1;
    if (i >= html.length) continue;

    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let j = i; j < html.length; j += 1) {
      const ch = html[j];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else {
        if (ch === '"') inStr = true;
        else if (ch === '{') depth += 1;
        else if (ch === '}') {
          depth -= 1;
          if (depth === 0) {
            return JSON.parse(html.slice(i, j + 1));
          }
        }
      }
    }
  }
  return null;
}

function collectVideoRenderers(node, out = [], limit = 20) {
  if (!node || typeof node !== 'object' || out.length >= limit) return out;
  if (node.videoRenderer?.videoId) {
    out.push(node.videoRenderer);
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= limit) break;
      collectVideoRenderers(item, out, limit);
    }
    return out;
  }
  for (const val of Object.values(node)) {
    if (out.length >= limit) break;
    if (val && typeof val === 'object') collectVideoRenderers(val, out, limit);
  }
  return out;
}

/**
 * Cari video YouTube langsung tanpa API key (parsing ytInitialData).
 */
export async function searchYouTube(query, { limit = 10 } = {}) {
  _verifyWm();
  const q = String(query || '').trim();
  if (!q) return [];

  const { data: html } = await http.get('https://www.youtube.com/results', {
    params: { search_query: q },
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': 'en-US,en;q=0.9'
    },
    responseType: 'text'
  });

  const initial = extractYtInitialData(String(html || ''));
  if (!initial) return [];

  const renderers = collectVideoRenderers(initial, [], limit * 2);
  const seen = new Set();
  const items = [];

  for (const v of renderers) {
    const videoId = String(v.videoId || '').trim();
    if (!videoId || seen.has(videoId)) continue;
    seen.add(videoId);

    const thumbs = v.thumbnail?.thumbnails || [];
    const bestThumb = thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    const duration = readRunsText(v.lengthText) || 'LIVE';

    items.push({
      videoId,
      title: readRunsText(v.title),
      channel: readRunsText(v.ownerText) || readRunsText(v.longBylineText) || '-',
      duration,
      durationSec: parseDurationTextToSec(duration),
      views: readRunsText(v.shortViewCountText) || readRunsText(v.viewCountText) || '-',
      viewsCount: parseViewsText(readRunsText(v.shortViewCountText) || readRunsText(v.viewCountText)),
      published: readRunsText(v.publishedTimeText) || '-',
      url: `https://www.youtube.com/watch?v=${videoId}`,
      thumbnail: bestThumb
    });

    if (items.length >= limit) break;
  }

  return items;
}

function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildExpandedQueries(track) {
  const title = String(track.title || '').trim();
  const artist = String(track.artist || '').trim();
  const cleanTitle = title.replace(/\s*[\(\[\|].*?[\)\]\}]\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const cleanArtist = artist.replace(/\s*(?:feat\.?|ft\.?|&|x)\s+.*/i, '').trim();

  const raw = [];
  if (artist && title) raw.push(`${artist} - ${title}`);
  if (cleanArtist && cleanTitle) raw.push(`${cleanArtist} ${cleanTitle}`);
  if (title && (tokenize(title).length >= 2 || !artist)) raw.push(title);

  const seen = new Set();
  return raw.filter((q) => {
    const k = q.toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

function scoreYouTubeCandidate(item, track, inputDurationSec, { isVideo = false } = {}) {
  let score = 0;
  const itemTitleNorm = normalizeSearchText(item.title);
  const itemChannelNorm = normalizeSearchText(item.channel);
  const hay = `${itemTitleNorm} ${itemChannelNorm}`.trim();
  const trackTextNorm = normalizeSearchText(`${track.title} ${track.artist}`);

  const cleanTitle = String(track.title || '').replace(/\s*[\(\[\|].*?[\)\]\}]\s*/g, ' ').trim();
  const cleanTitleNorm = normalizeSearchText(cleanTitle || track.title);
  const titleTokens = tokenize(cleanTitle || track.title);
  const artistTokens = tokenize(track.artist);

  // 1. Relevansi judul (sinyal utama, tidak boleh kalah oleh kebetulan durasi)
  let titleInTitleRatio = 0;
  let titleInHayRatio = 0;
  const exactTitleMatch = Boolean(cleanTitleNorm && cleanTitleNorm.length >= 3 && itemTitleNorm.includes(cleanTitleNorm));
  if (titleTokens.length) {
    const matchedInTitle = titleTokens.filter((t) => itemTitleNorm.includes(t)).length;
    const matchedInHay = titleTokens.filter((t) => hay.includes(t)).length;
    titleInTitleRatio = matchedInTitle / titleTokens.length;
    titleInHayRatio = matchedInHay / titleTokens.length;
    score += Math.round(titleInTitleRatio * 75);
    score += Math.round(titleInHayRatio * 15);
    if (exactTitleMatch) score += 25;
  }

  // 2. Relevansi artis
  let artistRatio = 0;
  if (artistTokens.length) {
    const matchedArtist = artistTokens.filter((t) => hay.includes(t)).length;
    artistRatio = matchedArtist / artistTokens.length;
    const artistWeight = track.isModifiedVersion ? 25 : 55;
    score += Math.round(artistRatio * artistWeight);
  }

  // Hard relevance gate: jangan biarkan video beda lagu menang cuma karena durasi mirip
  const isTitleRelevant = !titleTokens.length || exactTitleMatch || titleInHayRatio >= 0.5;
  if (!isTitleRelevant) {
    score -= 120;
  }
  if (artistTokens.length && artistRatio === 0 && !track.isModifiedVersion) {
    score -= 35;
  }

  // 3. Penalti versi non-asli (cover/karaoke/tutorial/reaction) bila track asli bukan versi itu
  const unwantedRules = [
    { re: /\b(karaoke|minus\s*one|instrumental|backing\s*track)\b/i, penalty: 50 },
    { re: /\b(tutorial|chord|guitar\s*lesson|piano\s*lesson|reaction|review)\b/i, penalty: 55 },
    { re: /\b(cover|acoustic\s*cover|fingerstyle)\b/i, penalty: 38 },
    { re: /\b(8d\s*audio|nightcore|sped\s*up|slowed|reverb|remix|dj)\b/i, penalty: track.isModifiedVersion ? 0 : 28 }
  ];
  for (const rule of unwantedRules) {
    if (rule.penalty > 0 && rule.re.test(item.title || '') && !rule.re.test(trackTextNorm)) {
      score -= rule.penalty;
    }
  }

  // Bonus sinyal rilis resmi saat lagu bukan remix
  if (!track.isModifiedVersion && isTitleRelevant) {
    if (/\b(official\s*(music\s*video|video|mv|audio|lyric))\b/i.test(item.title || '')) {
      score += 18;
    }
    if (artistTokens.length && artistTokens.every((t) => itemChannelNorm.includes(t))) {
      score += 18;
    }
  }

  // 4. Kecocokan durasi: hanya sebagai pemilah versi untuk audio utuh (>=60s) yang judulnya memang cocok,
  // TIDAK dipakai untuk klip video (durasi klip video jarang sama dengan lagu penuh)
  const useDurationMatch = !isVideo && inputDurationSec >= 60 && item.durationSec > 0 && isTitleRelevant;
  let durationDiffSec = null;
  if (useDurationMatch) {
    durationDiffSec = Math.abs(item.durationSec - inputDurationSec);
    if (durationDiffSec <= 2) score += 45;
    else if (durationDiffSec <= 5) score += 32;
    else if (durationDiffSec <= 12) score += 18;
    else if (durationDiffSec <= 25) score += 8;

    // Penalti keras untuk kompilasi nonstop panjang saat input cuma lagu tunggal (< 10 menit)
    if (inputDurationSec < 600 && item.durationSec > 1200) {
      score -= 80;
    }
  } else if (inputDurationSec > 0 && item.durationSec > 0) {
    durationDiffSec = Math.abs(item.durationSec - inputDurationSec);
    if (inputDurationSec < 600 && item.durationSec > 1200) {
      score -= 80;
    }
  }

  // 5. Popularitas (log scale views agar upload asli/viral menang atas re-upload kecil)
  if (item.viewsCount > 0 && isTitleRelevant) {
    score += Math.min(25, Math.round(Math.log10(item.viewsCount + 1) * 4));
  }

  return { score, durationDiffSec };
}

/**
 * Cari & rangking video YouTube terbaik untuk hasil Shazam (mempertimbangkan relevansi judul/artis & durasi input).
 */
export async function findBestYouTubeMatches(track, { inputDurationSec = 0, isVideo = false, limit = 5 } = {}) {
  _verifyWm();
  const queries = buildExpandedQueries(track);
  if (!queries.length) return { query: '', items: [] };

  const primary = queries[0];
  const pool = new Map();
  const addItems = (list) => {
    for (const item of list || []) {
      if (item?.videoId && !pool.has(item.videoId)) {
        pool.set(item.videoId, item);
      }
    }
  };

  addItems(await searchYouTube(primary, { limit: 10 }).catch(() => []));

  // Perluas pencarian bila audio utuh (>=60s) belum dapat kandidat yang cocok durasinya (<=6s),
  // atau bila hasil terindikasi versi remix/mashup/modified
  const hasCloseDurationMatch = () => {
    if (isVideo || inputDurationSec < 60) return pool.size > 0;
    for (const v of pool.values()) {
      if (v.durationSec > 0 && Math.abs(v.durationSec - inputDurationSec) <= 6) return true;
    }
    return false;
  };

  if (queries.length > 1 && (!hasCloseDurationMatch() || track.isModifiedVersion || pool.size < 3)) {
    const extraLists = await Promise.all(
      queries.slice(1, 3).map((q) => searchYouTube(q, { limit: 10 }).catch(() => []))
    );
    for (const list of extraLists) addItems(list);
  }

  const ranked = Array.from(pool.values())
    .map((item) => {
      const { score, durationDiffSec } = scoreYouTubeCandidate(item, track, inputDurationSec, { isVideo });
      return { ...item, matchScore: score, durationDiffSec };
    })
    .sort((a, b) => b.matchScore - a.matchScore || b.viewsCount - a.viewsCount);

  return {
    query: primary,
    items: ranked.slice(0, limit)
  };
}

/**
 * Pipeline lengkap: deteksi judul lagu dari buffer audio ATAU video lalu cari & cocokkan versi YouTube terbaik.
 */
export async function scanAudio(
  mediaBuffer,
  {
    offset = null,
    durationSec = 0,
    ytLimit = 5,
    filename = '',
    mimetype = '',
    isVideo = null,
    extractAudio = null,
    transcribeAudio = null,
    enableLyricsFallback = true,
    ffmpegPath = process.env.FFMPEG_PATH || 'ffmpeg',
    forceExtract = false,
    maxOffsets = DEFAULT_MAX_OFFSETS,
    maxRetries = DEFAULT_MAX_RETRIES
  } = {}
) {
  _verifyWm();
  const startedAt = Date.now();
  const buf = Buffer.isBuffer(mediaBuffer) ? mediaBuffer : Buffer.from(mediaBuffer);
  const fmt = detectMediaFormat(buf, { filename, mimetype, isVideo });
  const inputDurationSec = durationSec > 0 ? Math.round(durationSec) : estimateAudioDuration(buf);

  const track = await recognizeBuffer(buf, {
    offset,
    durationSec: inputDurationSec,
    filename,
    mimetype,
    isVideo: fmt.isVideo,
    extractAudio,
    transcribeAudio,
    enableLyricsFallback,
    ffmpegPath,
    forceExtract,
    maxOffsets,
    maxRetries
  });

  if (!track) {
    return {
      ok: false,
      mediaType: fmt.isVideo ? 'video' : 'audio',
      container: fmt.container,
      inputDurationSec,
      track: null,
      query: null,
      youtube: [],
      elapsedMs: Date.now() - startedAt
    };
  }

  const yt = await findBestYouTubeMatches(track, { inputDurationSec, isVideo: fmt.isVideo, limit: ytLimit });

  return {
    ok: true,
    mediaType: fmt.isVideo ? 'video' : 'audio',
    container: fmt.container,
    inputDurationSec,
    track,
    query: yt.query,
    youtube: yt.items,
    elapsedMs: Date.now() - startedAt
  };
}

/**
 * Pipeline lengkap dari path file audio atau video lokal.
 */
export async function scanAudioFile(filePath, options = {}) {
  _verifyWm();
  const buf = await fs.promises.readFile(filePath);
  return scanAudio(buf, { filename: path.basename(filePath), ...options });
}

/**
 * Pipeline khusus buffer video (MP4, MKV, WebM, MOV, AVI, FLV, 3GP, dll).
 */
export async function scanVideo(videoBuffer, options = {}) {
  return scanAudio(videoBuffer, { ...options, isVideo: true });
}

/**
 * Pipeline khusus file video lokal.
 */
export async function scanVideoFile(filePath, options = {}) {
  return scanAudioFile(filePath, { ...options, isVideo: true });
}

/**
 * Alias universal untuk scan buffer audio maupun video.
 */
export const scanMedia = scanAudio;

/**
 * Alias universal untuk scan file audio maupun video lokal.
 */
export const scanMediaFile = scanAudioFile;

export default {
  meta,
  detectMediaFormat,
  estimateAudioDuration,
  extractAudioBuffer,
  fingerprintAudio,
  transcribeAudioLyrics,
  searchSongByLyrics,
  recognizeByLyrics,
  recognizeBuffer,
  recognizeFile,
  searchYouTube,
  findBestYouTubeMatches,
  scanAudio,
  scanAudioFile,
  scanVideo,
  scanVideoFile,
  scanMedia,
  scanMediaFile
};

// Optional CLI runner: node scrape/scanaudio.js <file-audio-atau-video> [offsetDetik]
const _isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(_SELF_PATH);
if (_isMain) {
  const fileArg = process.argv[2];
  const offsetArg = process.argv[3] !== undefined ? Number(process.argv[3]) : null;
  if (!fileArg) {
    console.error('Cara pakai: node scrape/scanaudio.js <file-audio-atau-video> [offsetDetik]');
    process.exit(1);
  }
  scanMediaFile(fileArg, { offset: Number.isFinite(offsetArg) ? offsetArg : null })
    .then((res) => {
      console.log(JSON.stringify(res, null, 2));
      if (!res.ok) process.exit(2);
    })
    .catch((err) => {
      console.error('[scanaudio]', err?.message || err);
      process.exit(1);
    });
}
