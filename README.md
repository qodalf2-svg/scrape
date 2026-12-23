<div align="center">

# ⚡ KumpulanScrape

**Koleksi 34+ standalone ESM scraper & media toolkit untuk Node.js — cepat, ringan, zero-bloat, dan siap pakai di Bot, REST API, maupun CLI.**

![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18.0.0-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![ESM](https://img.shields.io/badge/Module-ESM-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![Scrapers](https://img.shields.io/badge/Scrapers-34%20Modules-6366F1?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-0EA5E9?style=for-the-badge)

</div>

---

## ✨ Kenapa KumpulanScrape?

- **100% Standalone ESM** — setiap modul berdiri sendiri tanpa ketergantungan framework bot tertentu.
- **Structured JSON Output** — semua fungsi mengembalikan data objek/array yang konsisten dan siap dikonsumsi API atau bot apa pun.
- **Dual Mode (Import & CLI)** — bisa di-`import` sebagai library atau dijalankan langsung dari terminal via `node <nama>.js`.
- **Tervalidasi Otomatis** — seluruh modul dicek syntax, runtime load, dan ekspornya lewat `npm run check`.

---

## 🚀 Instalasi Cepat

> Persyaratan: **Node.js >= 18.0.0** (`"type": "module"`)

```bash
git clone https://github.com/qodalf2-svg/scrape.git
cd scrape
npm install
```

---

## 📦 Katalog Scraper (34 Modul)

### 🎮 Game, Stats & Tracker

| Modul | Deskripsi | Fungsi Utama |
| --- | --- | --- |
| [`akinator.js`](./akinator.js) | Client & scraper Akinator Mobile API v9 (tanpa Cloudflare): multi-bahasa, multi-tema, jawab, undo, tebak, & konfirmasi | `AkinatorSession`, `createSession`, `getInstances`, `resolveInstance`, `parseAnswerInput` |
| [`cheapshark.js`](./cheapshark.js) | Tracker diskon & perbandingan harga game lintas store (Steam, Epic, GOG, Humble, Fanatical) + rekor harga termurah | `getStores`, `getDeals`, `searchGames`, `getGamePrices` |
| [`chess.js`](./chess.js) | Dual tracker Chess.com & Lichess: profil, rating Rapid/Blitz/Bullet, world leaderboard, & daily puzzle (FEN/PGN) | `getChessComPlayer`, `getChessComLeaderboards`, `getDailyPuzzle`, `getLichessPlayer`, `getLichessLeaderboard` |
| [`dota2.js`](./dota2.js) | Tracker Dota 2 (OpenDota): meta hero WR/PR pro & Immortal, pro matches, profil player, & detail scoreboard match | `getHeroStats`, `getProMatches`, `searchPlayers`, `getPlayerProfile`, `getMatchDetail` |
| [`enka.js`](./enka.js) | Showcase Enka.Network: profil, AR/TL, Spiral Abyss, achievements, & build karakter Genshin Impact, HSR, & ZZZ | `getGenshinProfile`, `getHsrProfile`, `getZzzProfile`, `getProfile` |
| [`epicgames.js`](./epicgames.js) | Tracker game gratis mingguan Epic Games Store (aktif sekarang & upcoming) + harga asli, jadwal promo, & link klaim | `getFreeGames`, `getAllPromotions` |
| [`freetogame.js`](./freetogame.js) | Katalog database game gratis PC & Browser: filter genre/platform, pencarian, detail + minimum PC specs, & random | `getGames`, `searchGames`, `getGameDetail`, `getRandomGame` |
| [`minecraft.js`](./minecraft.js) | Cek status server Minecraft Java & Bedrock (MOTD/player/versi/icon), profil player UUID, & download render skin PNG | `getServerStatus`, `getPlayer`, `downloadSkinRender` |
| [`mlbb.js`](./mlbb.js) | Mobile Legends all-in-one: cek nickname akun (ID/Zone) + status bundle, daftar hero & skill, meta rank WR/PR/BR, & counter | `checkAccount`, `getHeroList`, `getHeroRank`, `getHeroCounters` |
| [`modrinth.js`](./modrinth.js) | Search & downloader Modrinth (Minecraft): mod, shader, plugin, resource pack, modpack, & direct download JAR/ZIP | `searchProjects`, `getTrending`, `getProject`, `getVersions`, `downloadVersion` |
| [`roblox.js`](./roblox.js) | Tracker Roblox: profil user, status online, followers, grup, game, daftar gamepass, & download avatar PNG | `searchUsers`, `getUserAvatars`, `getUserProfile`, `getUserGames`, `getGameDetail`, `getGamePasses`, `downloadAvatar` |
| [`speedrun.js`](./speedrun.js) | Tracker Speedrun.com: search game, daftar kategori, World Record & leaderboard + video bukti, & profil runner | `searchGames`, `getGameCategories`, `getLeaderboard`, `getRunnerProfile` |
| [`steam.js`](./steam.js) | Tracker Steam Store: search game, detail harga IDR/USD & diskon, live player count, most played chart, & specials | `searchGames`, `getAppDetail`, `getPlayerCount`, `getMostPlayed`, `getFeatured` |
| [`valorant.js`](./valorant.js) | Data Valorant lengkap: agents & abilities, weapons (damage stats & skin), maps + callouts, bundles, & rank tiers | `getAgents`, `getAgentDetail`, `getWeapons`, `getWeaponSkins`, `getMaps`, `getBundles`, `getCompetitiveTiers` |

### 🎬 Media, Sosial & Pencarian

| Modul | Deskripsi | Fungsi Utama |
| --- | --- | --- |
| [`bilibili.js`](./bilibili.js) | Bilibili Global/Bstation (`bilibili.tv`) & CN (`bilibili.com`/`b23.tv`): search, popular, detail, subtitle, direct stream & download | `searchGlobal`, `getGlobalVideo`, `getPopularCN`, `searchCN`, `getDetailCN`, `resolve`, `downloadVideo`, `downloadFile` |
| [`capcut.js`](./capcut.js) | CapCut Template: trending, search/filter, shortlink resolver, & download video preview tanpa watermark | `resolveTemplateId`, `getTrending`, `searchTemplates`, `getDetail`, `downloadVideo`, `downloadFile` |
| [`gsearch.js`](./gsearch.js) | Pencarian web (Bing RSS), berita Google News, Google Suggest, & Google Trends harian | `searchWeb`, `searchNews`, `getHeadlines`, `getSuggestions`, `getTrends`, `searchAll` |
| [`rednote.js`](./rednote.js) | RedNote / Xiaohongshu: explore feed, resolver `xhslink.com`, download foto HD & video tanpa watermark | `resolveNoteUrl`, `getExplore`, `getNote`, `downloadMedia`, `downloadFile` |
| [`webtoon.js`](./webtoon.js) | Jadwal originals, ranking populer/trending, genre, pencarian, detail, & baca episode (`webtoons.com`) | `getOriginals`, `getRanking`, `getPopular`, `getTrending`, `getGenres`, `getByGenre`, `searchWebtoon`, `getDetail`, `getEpisode`, `fetchImageBuffer` |

### 📁 File Host & Downloader

| Modul | Deskripsi | Fungsi Utama |
| --- | --- | --- |
| [`krakenfiles.js`](./krakenfiles.js) | Metadata file Krakenfiles, resolver direct CDN URL, & download langsung | `parseKrakenUrl`, `getDetail`, `getDownload`, `downloadFile` |
| [`mediafire.js`](./mediafire.js) | Info file + direct download + listing folder publik MediaFire API v1.5 | `parseMediafireUrl`, `getFileDetail`, `getFolder`, `resolve`, `downloadFile` |
| [`pixeldrain.js`](./pixeldrain.js) | Info file, album/list, direct download, thumbnail, & upload opsional (`pixeldrain.com`) | `parsePixeldrainUrl`, `getFileInfo`, `getList`, `resolve`, `downloadFile`, `uploadFile` |
| [`sfile.js`](./sfile.js) | Sfile (`sfile.co`/`sfile.mobi`): search, latest, trending, detail SHA-256, & download resolver | `normalizeSfileUrl`, `searchSfile`, `getLatest`, `getTrending`, `getDetail`, `downloadFile` |

### 🛠️ Utility, Generator & AI

| Modul | Deskripsi | Fungsi Utama |
| --- | --- | --- |
| [`generator-email.js`](./generator-email.js) | Temp mail Generator.email: generate email, daftar/cari domain aktif, cek inbox, & baca isi pesan (termasuk link & OTP) | `getDomains`, `searchDomains`, `generateEmail`, `getInbox`, `getMessage` |
| [`mdpl3726.js`](./mdpl3726.js) | Pure canvas generator poster viral 3726 MDPL (`1080x1440`) berbasis `sharp` + SVG tanpa API luar | `renderMdplPoster`, `cutoutSubject`, `buildBackTextSvg`, `buildFrontTextSvg` |
| [`qris.js`](./qris.js) | Converter & parser QRIS statis ke dinamis (EMVCo + CRC16): baca foto QRIS, injeksi nominal/biaya admin, & render kartu QRIS | `parseQris`, `convertToDynamic`, `readQrisImage`, `generateQrImage`, `renderQrisCardSvg`, `renderQrisCardPng`, `createDynamicQris` |
| [`scanaudio.js`](./scanaudio.js) | Deteksi judul lagu dari audio/video (Shazam WASM + fallback lirik AI Whisper/Genius) & pencocokan otomatis ke YouTube | `detectMediaFormat`, `extractAudioBuffer`, `fingerprintAudio`, `recognizeBuffer`, `searchYouTube`, `scanAudio`, `scanVideo`, `scanMedia` |
| [`xmzai.js`](./xmzai.js) | Scraper & client XMZ AI (`ai.xemzz.web.id`): daftar model, harga token, status/config, statistik, detail model, & chat via API key | `getConfig`, `getModels`, `getModelDetail`, `getStats`, `getOverview`, `chat`, `getAccount` |

### 🔞 Adult / NSFW (18+)

| Modul | Deskripsi | Fungsi Utama |
| --- | --- | --- |
| [`doujindesu.js`](./doujindesu.js) | Rilisan terbaru, populer, pencarian, genre, detail, & baca chapter (`doujin.desu.xxx`) | `getLatest`, `getPopular`, `searchDoujindesu`, `getGenres`, `getByGenre`, `getDetail`, `getChapter` |
| [`nekopoi.js`](./nekopoi.js) | Rilisan terbaru, pencarian, detail (stream & download), & random (`nekopoi.care`) | `getLatest`, `searchNekopoi`, `parseDetailHtml`, `getDetail`, `getRandom` |
| [`njav.js`](./njav.js) | Video terbaru, kategori, pencarian, detail (stream & preview), & random (`njav.com`) | `getList`, `getLatest`, `searchNjav`, `getRandomList`, `getDetail`, `getRandom` |
| [`pornhub.js`](./pornhub.js) | Video hot, terbaru, top, pencarian, detail (MP4/HLS), & random (`pornhub.com`) | `getVideos`, `getLatest`, `searchPornhub`, `getDetail`, `getRandom` |
| [`xhamster.js`](./xhamster.js) | Video trending, terbaru, best, kategori, pencarian, detail (MP4/HLS), & random (`xhamster.com`) | `getVideos`, `getTrending`, `getLatest`, `getBest`, `searchXhamster`, `getDetail`, `getRandom` |
| [`xnxx.js`](./xnxx.js) | Video best, hits, pilihan hari ini, pencarian, tag, detail (MP4/HLS), & random (`xnxx.com`) | `getVideos`, `getBest`, `getHits`, `searchXnxx`, `getDetail`, `getRandom` |

---

## 💻 Cara Pakai

### 1. Import sebagai ESM Module

```js
import { getPopular, searchWebtoon } from './webtoon.js';

const popular = await getPopular();
const results = await searchWebtoon('lookism');
console.log({ popular, results });
```

Atau lewat `default` export:

```js
import steam from './steam.js';

const games = await steam.searchGames('elden ring');
console.log(games);
```

### 2. Jalankan Langsung via CLI

Setiap scraper memiliki CLI runner bawaan yang langsung mencetak output JSON:

```bash
node steam.js search "elden ring"
node webtoon.js popular
node epicgames.js free
node generator-email.js generate
node mlbb.js rank
```

---

## 🧪 Validasi & Utilitas

```bash
# Cek syntax (node --check) + validasi load & metadata semua scraper
npm run check

# Tampilkan daftar semua scraper beserta export-nya
npm run list

# Build & deploy katalog scraper ke ZanxCode (https://zanxcode.pages.dev)
npm run zanxcode:sync

# Validasi + deploy ke ZanxCode + commit & push ke GitHub sekaligus
npm run sync
```

---

## 🛡️ Aturan & Integritas Modul

Semua file di repository ini mengikuti standar di [`RULES.md`](./RULES.md):

- Setiap modul bersifat **standalone ESM** dan mengembalikan data JSON terstruktur.
- Header watermark dan objek `meta` di bagian atas setiap file diverifikasi saat runtime — **jangan dihapus atau diubah**.

## 📡 Channel & Kontak

- **Channel WhatsApp**: https://whatsapp.com/channel/0029Vb9noMi1dAwBYFjvAx26
- **Kontak**: https://wa.me/6285933887116

## 📄 Lisensi

Dirilis di bawah lisensi [MIT](./LICENSE).
