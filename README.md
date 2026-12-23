# scrape

Koleksi **standalone ESM scraper** buatan **Fauzan & Akira** yang siap pakai di bot WhatsApp, REST API, maupun CLI Node.js.

## Persyaratan

- **Node.js** `>= 18.0.0` (ESM / `"type": "module"`)
- Dependency tunggal: `axios`

## Instalasi

```bash
git clone https://github.com/qodalf2-svg/scrape.git
cd scrape
npm install
```

## Daftar Scraper

| File | Nama | Deskripsi | Fungsi Utama |
| --- | --- | --- | --- |
| `akinator.js` | `akinator` | Client & scraper Akinator Mobile API v9 (tanpa Cloudflare): multi-bahasa (ID/EN/JP/dll), multi-tema (karakter/hewan/objek/film), jawab, undo, tebak, lanjut, & konfirmasi | `AkinatorSession`, `createSession`, `getInstances`, `resolveInstance`, `parseAnswerInput` |
| `bilibili.js` | `bilibili` | Bilibili Global/Bstation (`bilibili.tv`) & CN (`bilibili.com`/`b23.tv`): search, popular, detail, subtitle, direct stream & download | `searchGlobal`, `getGlobalVideo`, `getPopularCN`, `searchCN`, `getDetailCN`, `resolve`, `downloadVideo`, `downloadFile` |
| `capcut.js` | `capcut` | CapCut Template: trending, search/filter, shortlink resolver, & download video preview tanpa watermark | `resolveTemplateId`, `getTrending`, `searchTemplates`, `getDetail`, `downloadVideo`, `downloadFile` |
| `cheapshark.js` | `cheapshark` | Tracker diskon & perbandingan harga game lintas store (Steam, Epic, GOG, Humble, Fanatical) + rekor harga termurah | `getStores`, `getDeals`, `searchGames`, `getGamePrices` |
| `chess.js` | `chess` | Dual tracker Chess.com & Lichess: profil, rating Rapid/Blitz/Bullet, world leaderboard, & daily puzzle (FEN/PGN) | `getChessComPlayer`, `getChessComLeaderboards`, `getDailyPuzzle`, `getLichessPlayer`, `getLichessLeaderboard` |
| `dota2.js` | `dota2` | Tracker Dota 2 (OpenDota): meta hero WR/PR pro & Immortal, pro matches, profil player, & detail scoreboard match | `getHeroStats`, `getProMatches`, `searchPlayers`, `getPlayerProfile`, `getMatchDetail` |
| `doujindesu.js` | `doujindesu` | Rilisan terbaru, populer, pencarian, genre, detail, & baca chapter (`doujin.desu.xxx`) | `getLatest`, `getPopular`, `searchDoujindesu`, `getGenres`, `getByGenre`, `getDetail`, `getChapter` |
| `enka.js` | `enka` | Showcase Enka.Network: profil, AR/TL, Spiral Abyss, achievements, & build karakter Genshin Impact, HSR, & ZZZ | `getGenshinProfile`, `getHsrProfile`, `getZzzProfile`, `getProfile` |
| `epicgames.js` | `epicgames` | Tracker game gratis mingguan Epic Games Store (aktif sekarang & upcoming) + harga asli, jadwal promo, & link klaim | `getFreeGames`, `getAllPromotions` |
| `freetogame.js` | `freetogame` | Katalog database game gratis PC & Browser: filter genre/platform, pencarian, detail + minimum PC specs, & random | `getGames`, `searchGames`, `getGameDetail`, `getRandomGame` |
| `generator-email.js` | `generator-email` | Scraper Generator.email: generate temp mail, daftar/cari domain aktif, cek inbox, dan baca isi pesan (termasuk link & OTP) dengan opsi proxy | `getDomains`, `searchDomains`, `generateEmail`, `getInbox`, `getMessage` |
| `gsearch.js` | `gsearch` | Pencarian web (Bing RSS), berita Google News, Google Suggest, & Google Trends harian | `searchWeb`, `searchNews`, `getHeadlines`, `getSuggestions`, `getTrends`, `searchAll` |
| `krakenfiles.js` | `krakenfiles` | Metadata file Krakenfiles, resolver direct CDN URL, & download langsung | `parseKrakenUrl`, `getDetail`, `getDownload`, `downloadFile` |
| `mdpl3726.js` | `mdpl3726` | Pure canvas generator poster viral 3726 MDPL (1080x1440) berbasis `sharp` + SVG tanpa API luar: background Rinjani default, cutout lokal, mode 1/2 orang, & custom teks penuh | `renderMdplPoster`, `cutoutSubject`, `buildBackTextSvg`, `buildFrontTextSvg` |
| `mediafire.js` | `mediafire` | Info file + direct download + listing folder publik MediaFire API v1.5 | `parseMediafireUrl`, `getFileDetail`, `getFolder`, `resolve`, `downloadFile` |
| `minecraft.js` | `minecraft` | Cek status server Minecraft Java & Bedrock (MOTD/player/versi/icon), profil player UUID, & download render skin PNG | `getServerStatus`, `getPlayer`, `downloadSkinRender` |
| `mlbb.js` | `mlbb` | Mobile Legends all-in-one: cek nickname akun (ID/Zone) + status bundle, daftar hero & skill, meta rank WR/PR/BR, & counter | `checkAccount`, `getHeroList`, `getHeroRank`, `getHeroCounters` |
| `modrinth.js` | `modrinth` | Search & downloader Modrinth (Minecraft): mod, shader, plugin, resource pack, modpack, & direct download JAR/ZIP | `searchProjects`, `getTrending`, `getProject`, `getVersions`, `downloadVersion` |
| `nekopoi.js` | `nekopoi` | Rilisan terbaru, pencarian, detail (stream & download), & random (`nekopoi.care`) | `getLatest`, `searchNekopoi`, `parseDetailHtml`, `getDetail`, `getRandom` |
| `njav.js` | `njav` | Video terbaru, kategori, pencarian, detail (stream & preview), & random (`njav.com`) | `getList`, `getLatest`, `searchNjav`, `getRandomList`, `getDetail`, `getRandom` |
| `pixeldrain.js` | `pixeldrain` | Info file, album/list, direct download, thumbnail, & upload opsional (`pixeldrain.com`) | `parsePixeldrainUrl`, `getFileInfo`, `getList`, `resolve`, `downloadFile`, `uploadFile` |
| `pornhub.js` | `pornhub` | Video hot, terbaru, top, pencarian, detail (MP4/HLS), & random (`pornhub.com`) | `getVideos`, `getLatest`, `searchPornhub`, `getDetail`, `getRandom` |
| `qris.js` | `qris` | Converter & parser QRIS statis ke dinamis (EMVCo + CRC16): baca foto QRIS, injeksi nominal & biaya admin rupiah/persen, serta render kartu QRIS dinamis | `parseQris`, `convertToDynamic`, `readQrisImage`, `generateQrImage`, `renderQrisCardSvg`, `renderQrisCardPng`, `createDynamicQris` |
| `rednote.js` | `rednote` | RedNote / Xiaohongshu: explore feed, resolver `xhslink.com`, download foto HD & video tanpa watermark | `resolveNoteUrl`, `getExplore`, `getNote`, `downloadMedia`, `downloadFile` |
| `roblox.js` | `roblox` | Tracker Roblox: profil user, status online, followers, grup, game, daftar gamepass, & download avatar PNG | `searchUsers`, `getUserAvatars`, `getUserProfile`, `getUserGames`, `getGameDetail`, `getGamePasses`, `downloadAvatar` |
| `scanaudio.js` | `scanaudio` | Deteksi judul lagu dari buffer/file audio & video (Shazam WASM fingerprint + auto-ekstrak audio video + anti-429 retry + fallback deteksi lirik AI Whisper/Genius untuk cover/live) + pencarian link YouTube otomatis | `detectMediaFormat`, `extractAudioBuffer`, `fingerprintAudio`, `transcribeAudioLyrics`, `searchSongByLyrics`, `recognizeByLyrics`, `recognizeBuffer`, `recognizeFile`, `searchYouTube`, `scanAudio`, `scanAudioFile`, `scanVideo`, `scanVideoFile`, `scanMedia`, `scanMediaFile` |
| `sfile.js` | `sfile` | Sfile (`sfile.co`/`sfile.mobi`): search, latest, trending, detail SHA-256, & download resolver | `normalizeSfileUrl`, `searchSfile`, `getLatest`, `getTrending`, `getDetail`, `downloadFile` |
| `speedrun.js` | `speedrun` | Tracker Speedrun.com: search game, daftar kategori, World Record & leaderboard + video bukti, & profil runner | `searchGames`, `getGameCategories`, `getLeaderboard`, `getRunnerProfile` |
| `steam.js` | `steam` | Tracker Steam Store: search game, detail harga IDR/USD & diskon, live player count, most played chart, & specials | `searchGames`, `getAppDetail`, `getPlayerCount`, `getMostPlayed`, `getFeatured` |
| `valorant.js` | `valorant` | Data Valorant lengkap: agents & abilities, weapons (damage stats & skin), maps + callouts, bundles, & rank tiers | `getAgents`, `getAgentDetail`, `getWeapons`, `getWeaponSkins`, `getMaps`, `getBundles`, `getCompetitiveTiers` |
| `webtoon.js` | `webtoon` | Jadwal originals, ranking populer/trending, genre, pencarian, detail, & baca episode (`webtoons.com`) | `getOriginals`, `getRanking`, `getPopular`, `getTrending`, `getGenres`, `getByGenre`, `searchWebtoon`, `getDetail`, `getEpisode`, `fetchImageBuffer` |
| `xhamster.js` | `xhamster` | Video trending, terbaru, best, kategori, pencarian, detail (MP4/HLS), & random (`xhamster.com`) | `getVideos`, `getTrending`, `getLatest`, `getBest`, `searchXhamster`, `getDetail`, `getRandom` |
| `xmzai.js` | `xmzai` | Scraper & client XMZ AI (`ai.xemzz.web.id`): daftar model, harga token, status/config, statistik global & harian, detail model, & chat via API key | `getConfig`, `getModels`, `getModelDetail`, `getStats`, `getOverview`, `chat`, `getAccount` |
| `xnxx.js` | `xnxx` | Video best, hits, pilihan hari ini, pencarian, tag, detail (MP4/HLS), & random (`xnxx.com`) | `getVideos`, `getBest`, `getHits`, `searchXnxx`, `getDetail`, `getRandom` |

## Cara Pakai

### 1. Import sebagai Module (ESM)

```js
import { getPopular, searchWebtoon, getDetail } from './webtoon.js';

const popular = await getPopular();
const search = await searchWebtoon('lookism');
console.log(popular, search);
```

Atau pakai `default` export:

```js
import nekopoi from './nekopoi.js';

const latest = await nekopoi.getLatest(1);
console.log(latest);
```

### 2. Jalankan Langsung via CLI

Setiap scraper punya CLI runner bawaan yang langsung mencetak output JSON:

```bash
# Doujindesu
node doujindesu.js latest 1
node doujindesu.js search naruto

# Nekopoi
node nekopoi.js latest 1
node nekopoi.js random

# NJAV
node njav.js latest 1
node njav.js search yua

# Pornhub
node pornhub.js hot 1
node pornhub.js search japanese

# Webtoon
node webtoon.js popular
node webtoon.js search lookism
```

## Validasi & Utilitas

```bash
# Cek syntax (node --check) + validasi load & metadata semua scraper
npm run check

# Tampilkan daftar semua scraper beserta export-nya
npm run list

# Upload / sinkronkan scraper ke Wilz Code (butuh WILZ_API_KEY)
npm run wilz:sync

# Validasi + sync ke Wilz Code + commit & push ke GitHub sekaligus
npm run sync
```

## Aturan & Watermark

Semua file scraper di repository ini mengikuti standar di [`RULES.md`](./RULES.md):

- Setiap scraper bersifat **standalone ESM** (tanpa ketergantungan ke handler bot) dan mengembalikan data JSON yang rapi.
- Header watermark dan objek `meta` di bagian atas file **tidak boleh dihapus atau diubah** karena diverifikasi secara kriptografis saat runtime.

## Sumber & Kontak

- **Channel WhatsApp**: https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
- **Kontak**: https://wa.me/6285933887116

## Lisensi

Dirilis di bawah lisensi [MIT](./LICENSE).
