/**
 * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
 * Dibuat oleh : Fauzan
 * Nomor       : 6285933887116 (https://wa.me/6285933887116)
 *
 * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
 */
// scrape/minecraft.js
// Standalone scraper & tracker Minecraft: cek status server Java/Bedrock, profil player UUID, skin/avatar/body render URL, & download PNG buffer

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import axios from 'axios';

export const meta = {
  name: 'minecraft',
  description: 'Scraper & tracker Minecraft: cek status server Java & Bedrock (MOTD/player/versi/icon), profil player UUID, skin render, & download avatar/body PNG',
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

const _ORIG = _unlockOrigin('50984eb91baad2d5d58a888172bdaed2b6d5c436897362b2');
const SRV_BASE = _ORIG.value;
const PLAYERDB_BASE = 'https://playerdb.co/api/player/minecraft';
const MCHEADS_BASE = 'https://mc-heads.net';
const HTTP_TIMEOUT = 20000;

function _verifyWm() {
  const st = _readWmState();
  if (!_ORIG.ok || !st.ok || !/^https:\/\//.test(SRV_BASE)) {
    throw new Error('Watermark script diubah atau dihapus. Script tidak dapat dijalankan.');
  }
}

const http = axios.create({
  timeout: HTTP_TIMEOUT,
  maxRedirects: 5,
  headers: {
    'User-Agent': 'FauzanMinecraftTracker/1.0 (https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m)',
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
  const units = ['KB', 'MB', 'GB'];
  let v = n;
  let i = -1;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v.toFixed(2)} ${units[i]}`;
}

export async function getServerStatus(address, { bedrock = false } = {}) {
  const addr = String(address || '').trim();
  if (!addr) throw new Error('Alamat IP atau domain server Minecraft wajib diisi.');

  const endpoint = bedrock
    ? `${SRV_BASE}/bedrock/3/${encodeURIComponent(addr)}`
    : `${SRV_BASE}/3/${encodeURIComponent(addr)}`;

  const { data } = await http.get(endpoint);
  const iconBase64 = typeof data?.icon === 'string' && data.icon.startsWith('data:image/') ? data.icon : null;

  return {
    edition: bedrock ? 'bedrock' : 'java',
    hostname: data.hostname || addr,
    ip: data.ip || null,
    port: data.port || (bedrock ? 19132 : 25565),
    online: Boolean(data.online),
    version: data.version || null,
    protocol: data.protocol?.name || data.protocol?.version || null,
    software: data.software || null,
    gamemode: data.gamemode || null,
    motd: Array.isArray(data.motd?.clean) ? data.motd.clean.map((s) => s.trim()).filter(Boolean) : [],
    players: data.players
      ? {
          online: Number(data.players.online) || 0,
          max: Number(data.players.max) || 0,
          sample: Array.isArray(data.players.list)
            ? data.players.list.slice(0, 20).map((p) => ({ name: p.name, uuid: p.uuid || null }))
            : []
        }
      : { online: 0, max: 0, sample: [] },
    plugins: Array.isArray(data.plugins) ? data.plugins.map((p) => p.name || p) : [],
    mods: Array.isArray(data.mods) ? data.mods.map((m) => m.name || m) : [],
    eulaBlocked: Boolean(data.eula_blocked),
    hasIcon: Boolean(iconBase64),
    iconBase64,
    checkedAt: new Date().toISOString()
  };
}

export async function getPlayer(usernameOrUuid) {
  const id = String(usernameOrUuid || '').trim();
  if (!id) throw new Error('Username atau UUID Minecraft wajib diisi.');

  const { data } = await http.get(`${PLAYERDB_BASE}/${encodeURIComponent(id)}`);
  const p = data?.data?.player;
  if (!p?.id) throw new Error(`Player Minecraft "${id}" tidak ditemukan.`);

  const rawId = p.raw_id || p.id.replace(/-/g, '');
  return {
    username: p.username,
    uuid: p.id,
    rawUuid: rawId,
    skinTextureUrl: p.skin_texture || null,
    renders: {
      avatar: `${MCHEADS_BASE}/avatar/${rawId}/256`,
      head3d: `${MCHEADS_BASE}/head/${rawId}/256`,
      body3d: `${MCHEADS_BASE}/body/${rawId}/256`,
      player2d: `${MCHEADS_BASE}/player/${rawId}/256`,
      rawSkin: `${MCHEADS_BASE}/skin/${rawId}`
    }
  };
}

export async function downloadSkinRender(usernameOrUuid, { type = 'body', size = 256, saveTo } = {}) {
  const player = await getPlayer(usernameOrUuid);
  const key = String(type || 'body').toLowerCase();
  const sz = Math.min(Math.max(Number(size) || 256, 32), 600);

  let url;
  if (key === 'avatar' || key === 'face') url = `${MCHEADS_BASE}/avatar/${player.rawUuid}/${sz}`;
  else if (key === 'head' || key === 'head3d') url = `${MCHEADS_BASE}/head/${player.rawUuid}/${sz}`;
  else if (key === 'player' || key === 'player2d') url = `${MCHEADS_BASE}/player/${player.rawUuid}/${sz}`;
  else if (key === 'skin' || key === 'raw') url = `${MCHEADS_BASE}/skin/${player.rawUuid}`;
  else url = `${MCHEADS_BASE}/body/${player.rawUuid}/${sz}`;

  const { data, headers } = await http.get(url, { responseType: 'arraybuffer' });
  const buffer = Buffer.from(data);
  const filename = `mc_${player.username}_${key}.png`;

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
    username: player.username,
    uuid: player.uuid,
    type: key,
    url,
    filename,
    contentType: headers['content-type'] || 'image/png',
    sizeBytes: buffer.length,
    sizeFormatted: formatBytes(buffer.length),
    savedTo,
    buffer
  };
}

export default {
  meta,
  getServerStatus,
  getPlayer,
  downloadSkinRender
};

if (process.argv[1] && path.resolve(process.argv[1]) === _SELF_PATH) {
  const [cmd = 'server', arg = 'mc.hypixel.net', extra] = process.argv.slice(2);
  (async () => {
    let out;
    if (cmd === 'bedrock') out = await getServerStatus(arg, { bedrock: true });
    else if (cmd === 'player') out = await getPlayer(arg || 'Notch');
    else if (cmd === 'skin') {
      const res = await downloadSkinRender(arg || 'Notch', { type: extra || 'body' });
      out = { ...res, buffer: `<Buffer ${res.sizeBytes} bytes>` };
    } else {
      out = await getServerStatus(cmd === 'server' ? arg : cmd);
      if (out.iconBase64) out.iconBase64 = `<data-uri ${out.iconBase64.length} chars>`;
    }
    console.log(JSON.stringify(out, null, 2));
  })().catch((err) => {
    console.error('[minecraft]', err?.message || err);
    process.exit(1);
  });
}
