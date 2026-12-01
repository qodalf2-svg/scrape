/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/modrinth.js
// Standalone scraper Modrinth (Minecraft): cari mod, shader, plugin, resource pack, modpack, detail, versi, & direct download Buffer JAR/ZIP

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'modrinth',
  description: 'Scraper & downloader Modrinth (Minecraft): search mod/shader/plugin/resourcepack/modpack, filter loader & versi MC, detail, & direct download JAR/ZIP',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d58a888172b1b9d2a9c8c43fd33e78ac');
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
    'User-Agent': 'FauzanModrinthScraper/1.0 (https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m)',
    Accept: 'application/json'
  }
});

http.interceptors.request.use((req) => {
  _verifyWm();
  return req;
});

function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = n;
  let i = -1;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(2)} ${units[i]}`;
}

export async function searchProjects(
  query = '',
  { type = '', loader = '', gameVersion = '', sortBy = 'relevance', limit = 15, offset = 0 } = {}
) {
  const facets = [];
  if (type) facets.push([`project_type:${type}`]);
  if (loader) facets.push([`categories:${loader}`]);
  if (gameVersion) facets.push([`versions:${gameVersion}`]);

  const params = {
    query: String(query || '').trim(),
    index: sortBy,
    limit: Math.min(Math.max(Number(limit) || 15, 1), 50),
    offset: Math.max(Number(offset) || 0, 0)
  };
  if (facets.length) params.facets = JSON.stringify(facets);

  const { data } = await http.get(`${BASE_URL}/v2/search`, { params });
  const hits = Array.isArray(data?.hits) ? data.hits : [];
  return {
    query: params.query,
    totalHits: Number(data?.total_hits) || hits.length,
    projects: hits.map((h) => ({
      projectId: h.project_id,
      slug: h.slug,
      title: h.title,
      type: h.project_type,
      author: h.author,
      description: h.description,
      downloads: Number(h.downloads) || 0,
      follows: Number(h.follows) || 0,
      categories: h.categories || [],
      latestVersion: h.latest_version || null,
      clientSide: h.client_side,
      serverSide: h.server_side,
      icon: h.icon_url || null,
      url: `https://modrinth.com/${h.project_type}/${h.slug}`
    }))
  };
}

export async function getTrending({ type = 'mod', limit = 15 } = {}) {
  return searchProjects('', { type, sortBy: 'downloads', limit });
}

export async function getProject(slugOrId) {
  const id = String(slugOrId || '').trim();
  if (!id) throw new Error('Slug atau Project ID Modrinth wajib diisi.');
  const { data } = await http.get(`${BASE_URL}/v2/project/${encodeURIComponent(id)}`);
  return {
    projectId: data.id,
    slug: data.slug,
    title: data.title,
    type: data.project_type,
    description: data.description,
    downloads: Number(data.downloads) || 0,
    followers: Number(data.followers) || 0,
    categories: data.categories || [],
    loaders: data.loaders || [],
    gameVersions: (data.game_versions || []).slice(-10),
    clientSide: data.client_side,
    serverSide: data.server_side,
    license: data.license?.id || data.license?.name || null,
    sourceUrl: data.source_url || null,
    wikiUrl: data.wiki_url || null,
    icon: data.icon_url || null,
    gallery: (data.gallery || []).slice(0, 5).map((g) => ({ title: g.title || '', url: g.url })),
    published: data.published,
    updated: data.updated,
    url: `https://modrinth.com/${data.project_type}/${data.slug}`
  };
}

export async function getVersions(slugOrId, { loader = '', gameVersion = '', limit = 10 } = {}) {
  const id = String(slugOrId || '').trim();
  if (!id) throw new Error('Slug atau Project ID Modrinth wajib diisi.');
  const params = {};
  if (loader) params.loaders = JSON.stringify([loader]);
  if (gameVersion) params.game_versions = JSON.stringify([gameVersion]);

  const { data } = await http.get(`${BASE_URL}/v2/project/${encodeURIComponent(id)}/version`, { params });
  const list = (Array.isArray(data) ? data : []).slice(0, Math.min(Math.max(Number(limit) || 10, 1), 50));

  return {
    project: id,
    total: list.length,
    versions: list.map((v) => {
      const primary = (v.files || []).find((f) => f.primary) || v.files?.[0] || null;
      return {
        versionId: v.id,
        name: v.name,
        versionNumber: v.version_number,
        versionType: v.version_type,
        loaders: v.loaders || [],
        gameVersions: v.game_versions || [],
        downloads: Number(v.downloads) || 0,
        datePublished: v.date_published,
        file: primary
          ? {
              filename: primary.filename,
              size: Number(primary.size) || 0,
              sizeFormatted: formatBytes(primary.size),
              url: primary.url,
              sha512: primary.hashes?.sha512 || null
            }
          : null
      };
    })
  };
}

export async function downloadVersion(
  slugOrId,
  { loader = '', gameVersion = '', maxBytes = 80 * 1024 * 1024, saveTo } = {}
) {
  const { versions } = await getVersions(slugOrId, { loader, gameVersion, limit: 5 });
  const target = versions.find((v) => v.file?.url);
  if (!target) throw new Error(`File versi untuk project "${slugOrId}" tidak ditemukan.`);

  if (target.file.size > maxBytes) {
    throw new Error(`Ukuran file (${target.file.sizeFormatted}) melebihi batas maxBytes (${formatBytes(maxBytes)}).`);
  }

  const { data, headers } = await http.get(target.file.url, {
    responseType: 'arraybuffer',
    maxContentLength: maxBytes,
    maxBodyLength: maxBytes
  });
  const buffer = Buffer.from(data);
  const filename = target.file.filename;

  let savedTo = null;
  if (saveTo) {
    let outPath = path.resolve(saveTo);
    if (fs.existsSync(outPath) && fs.statSync(outPath).isDirectory()) {
      outPath = path.join(outPath, filename);
    } else {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
    }
    fs.writeFileSync(outPath, buffer);
    savedTo = outPath;
  }

  return {
    project: slugOrId,
    versionNumber: target.versionNumber,
    loaders: target.loaders,
    gameVersions: target.gameVersions,
    filename,
    contentType: headers['content-type'] || 'application/octet-stream',
    size: buffer.length,
    sizeFormatted: formatBytes(buffer.length),
    url: target.file.url,
    savedTo,
    buffer
  };
}

export default {
  meta,
  searchProjects,
  getTrending,
  getProject,
  getVersions,
  downloadVersion
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'trending', arg, extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'search') out = await searchProjects(arg || 'sodium', { type: extra || '', limit: 10 });
    else if (cmd === 'detail' || cmd === 'project') out = await getProject(arg || 'sodium');
    else if (cmd === 'versions') out = await getVersions(arg || 'sodium', { loader: extra || '', limit: 5 });
    else if (cmd === 'dl' || cmd === 'download') {
      const res = await downloadVersion(arg || 'sodium', { saveTo: extra });
      out = { ...res, buffer: `<Buffer ${res.size} bytes>` };
    } else out = await getTrending({ type: arg || 'mod', limit: Number(extra) || 10 });
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[modrinth]', err?.message || err);
    process.exit(1);
  });
}
