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
| `doujindesu.js` | `doujindesu` | Rilisan terbaru, populer, pencarian, genre, detail, & baca chapter (`doujin.desu.xxx`) | `getLatest`, `getPopular`, `searchDoujindesu`, `getGenres`, `getByGenre`, `getDetail`, `getChapter` |
| `gsearch.js` | `gsearch` | Pencarian web (Bing RSS), berita Google News, Google Suggest, & Google Trends harian | `searchWeb`, `searchNews`, `getHeadlines`, `getSuggestions`, `getTrends`, `searchAll` |
| `nekopoi.js` | `nekopoi` | Rilisan terbaru, pencarian, detail (stream & download), & random (`nekopoi.care`) | `getLatest`, `searchNekopoi`, `parseDetailHtml`, `getDetail`, `getRandom` |
| `njav.js` | `njav` | Video terbaru, kategori, pencarian, detail (stream & preview), & random (`njav.com`) | `getList`, `getLatest`, `searchNjav`, `getRandomList`, `getDetail`, `getRandom` |
| `pornhub.js` | `pornhub` | Video hot, terbaru, top, pencarian, detail (MP4/HLS), & random (`pornhub.com`) | `getVideos`, `getLatest`, `searchPornhub`, `getDetail`, `getRandom` |
| `webtoon.js` | `webtoon` | Jadwal originals, ranking populer/trending, genre, pencarian, detail, & baca episode (`webtoons.com`) | `getOriginals`, `getRanking`, `getPopular`, `getTrending`, `getGenres`, `getByGenre`, `searchWebtoon`, `getDetail`, `getEpisode`, `fetchImageBuffer` |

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
