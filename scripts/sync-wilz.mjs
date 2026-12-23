import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const API_BASE = (process.env.WILZ_API_BASE || 'https://code.wilz.eu.cc').replace(/\/+$/, '');
const DEFAULT_KEY_PATH = '/home/container/.tokens/wilz-api-key';

const TITLE_OVERRIDES = {
  njav: 'NJAV',
  doujindesu: 'Doujindesu',
  nekopoi: 'Nekopoi',
  pornhub: 'Pornhub',
  webtoon: 'Webtoon',
  gsearch: 'Google & Web Search',
  xnxx: 'XNXX',
  xhamster: 'xHamster',
  pixeldrain: 'Pixeldrain',
  sfile: 'Sfile',
  mediafire: 'MediaFire',
  krakenfiles: 'Krakenfiles',
  capcut: 'CapCut Template',
  instagram: 'Instagram Downloader (No API Key)',
  rednote: 'RedNote (Xiaohongshu)',
  bilibili: 'Bilibili (Global & CN)',
  roblox: 'Roblox Profile & Gamepass',
  steam: 'Steam Store & Player Tracker',
  epicgames: 'Epic Games Free Games',
  minecraft: 'Minecraft Server & Skin',
  enka: 'Enka.Network (Genshin & HSR)',
  mlbb: 'MLBB Meta, Counter & Cek ID',
  valorant: 'Valorant Agents, Weapons & Skins',
  dota2: 'Dota 2 Meta & Match Tracker',
  chess: 'Chess.com & Lichess Tracker',
  cheapshark: 'CheapShark Game Deals',
  freetogame: 'FreeToGame Catalog',
  modrinth: 'Modrinth Minecraft Mods',
  speedrun: 'Speedrun.com World Records',
  qris: 'QRIS Statis ke Dinamis',
  scanaudio: 'Scan Audio & Video (Shazam ke YouTube)',
  mdpl3726: 'Poster 3726 MDPL Canvas'
};

function loadApiKey() {
  if (process.env.WILZ_API_KEY && process.env.WILZ_API_KEY.trim()) {
    return process.env.WILZ_API_KEY.trim();
  }
  const keyPath = process.env.WILZ_API_KEY_FILE || DEFAULT_KEY_PATH;
  if (fs.existsSync(keyPath)) {
    const key = fs.readFileSync(keyPath, 'utf8').trim();
    if (key) return key;
  }
  throw new Error(
    `API key Wilz Code tidak ditemukan. Set env WILZ_API_KEY atau simpan di ${DEFAULT_KEY_PATH}.`
  );
}

function collectScrapers(baseDir) {
  const files = [];
  for (const item of fs.readdirSync(baseDir).sort()) {
    if (item.startsWith('.') || item === 'node_modules' || item === 'scripts') continue;
    const full = path.join(baseDir, item);
    const stat = fs.statSync(full);
    if (stat.isFile() && item.endsWith('.js')) {
      files.push(full);
    } else if (stat.isDirectory()) {
      for (const sub of fs.readdirSync(full).sort()) {
        if (!sub.endsWith('.js')) continue;
        const subFull = path.join(full, sub);
        if (fs.statSync(subFull).isFile()) files.push(subFull);
      }
    }
  }
  return files;
}

function sha256(str) {
  return crypto.createHash('sha256').update(str, 'utf8').digest('hex');
}

function formatTitle(name) {
  const key = String(name || '').toLowerCase();
  if (TITLE_OVERRIDES[key]) return TITLE_OVERRIDES[key];
  const pretty = key
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
  return pretty || 'Standalone';
}

async function apiRequest(apiKey, method, endpoint, body) {
  const headers = { 'X-API-Key': apiKey };
  let payload;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: payload
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    const errMsg = data?.error || data?.message || `HTTP ${res.status}`;
    throw new Error(`${method} ${endpoint} gagal (${res.status}): ${errMsg}`);
  }
  return data;
}

function parseArgs(argv) {
  const opts = {
    visibility: 'public',
    force: false,
    dryRun: false,
    targets: []
  };
  for (const arg of argv) {
    if (arg === '--force' || arg === '-f') opts.force = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg.startsWith('--visibility=')) opts.visibility = arg.split('=')[1] || 'public';
    else if (!arg.startsWith('-')) opts.targets.push(arg.replace(/\.js$/i, '').toLowerCase());
  }
  return opts;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const apiKey = loadApiKey();

  const me = await apiRequest(apiKey, 'GET', '/api/v1/me');
  const username = me?.user?.username || 'unknown';
  console.log(`Terhubung ke Wilz Code sebagai @${username}`);

  const existingRes = await apiRequest(apiKey, 'GET', '/api/v1/snippets?limit=100');
  const existingList = Array.isArray(existingRes?.snippets) ? existingRes.snippets : [];

  const allScrapers = collectScrapers(ROOT_DIR);
  const selected = opts.targets.length
    ? allScrapers.filter((f) => {
        const base = path.basename(f, '.js').toLowerCase();
        const rel = path.relative(ROOT_DIR, f).replace(/\.js$/i, '').toLowerCase();
        return opts.targets.includes(base) || opts.targets.includes(rel);
      })
    : allScrapers;

  if (!selected.length) {
    console.error('Tidak ada scraper yang cocok untuk di-sync.');
    process.exit(1);
  }

  let uploaded = 0;
  let updated = 0;
  let skipped = 0;

  for (const filePath of selected) {
    const rel = path.relative(ROOT_DIR, filePath);
    const filename = path.basename(filePath);
    const content = fs.readFileSync(filePath, 'utf8');
    const mod = await import(pathToFileURL(filePath).href);
    const name = mod.meta?.name || path.basename(filePath, '.js');
    const title = formatTitle(name);
    const description = mod.meta?.description || `Standalone ESM scraper ${name}`;

    const matched = existingList.find(
      (s) =>
        s.category === 'scraper' &&
        Array.isArray(s.files) &&
        s.files.some((f) => f.filename === filename)
    );

    if (matched) {
      const detail = await apiRequest(apiKey, 'GET', `/api/v1/snippets/${matched.id}`);
      const remoteSnippet = detail?.snippet || detail;
      const remoteFile = (remoteSnippet?.files || []).find((f) => f.filename === filename);
      const sameContent = remoteFile && sha256(remoteFile.content || '') === sha256(content);
      const sameMeta =
        remoteSnippet?.title === title &&
        (remoteSnippet?.description || '') === description &&
        remoteSnippet?.visibility === opts.visibility;

      if (sameContent && sameMeta && !opts.force) {
        skipped += 1;
        console.log(`[SKIP] ${rel} (sudah sinkron) -> ${matched.url || `${API_BASE}/snippet/${matched.id}`}`);
        continue;
      }

      if (opts.dryRun) {
        console.log(`[DRY-RUN UPDATE] ${rel} -> replace ${matched.id}`);
        continue;
      }

      await apiRequest(apiKey, 'DELETE', `/api/v1/snippets/${matched.id}`);
      const created = await apiRequest(apiKey, 'POST', '/api/v1/snippets', {
        title,
        description,
        category: 'scraper',
        visibility: opts.visibility,
        files: [{ filename, language: 'javascript', content }]
      });
      updated += 1;
      const url = created?.snippet?.url || `${API_BASE}/snippet/${created?.snippet?.id}`;
      console.log(`[UPDATE] ${rel} -> ${url}`);
    } else {
      if (opts.dryRun) {
        console.log(`[DRY-RUN UPLOAD] ${rel} (${title})`);
        continue;
      }

      const created = await apiRequest(apiKey, 'POST', '/api/v1/snippets', {
        title,
        description,
        category: 'scraper',
        visibility: opts.visibility,
        files: [{ filename, language: 'javascript', content }]
      });
      uploaded += 1;
      const url = created?.snippet?.url || `${API_BASE}/snippet/${created?.snippet?.id}`;
      console.log(`[UPLOAD] ${rel} -> ${url}`);
    }
  }

  console.log(`\nRingkasan Wilz Code: ${uploaded} baru, ${updated} diperbarui, ${skipped} dilewati.`);
}

main().catch((err) => {
  console.error('[sync-wilz]', err?.message || err);
  process.exit(1);
});
