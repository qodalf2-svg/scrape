# Rules Folder `scrape/`

Folder ini khusus untuk menyimpan **kode scraper mentah (standalone ESM)** yang siap pakai dan siap dibagikan lewat fitur `.getscrape`.

## Aturan Wajib Setiap File Scraper

1. **Header Watermark Wajib** di paling atas file (tidak boleh dihapus/diubah):
   ```js
   /**
    * Sumber      : https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m
    * Dibuat oleh : Fauzan
    * Nomor       : 6285933887116 (https://wa.me/6285933887116)
    *
    * Jangan hapus atau ubah watermark di atas, atau script ini otomatis tidak berjalan.
    */
   ```
2. **Metadata `meta` Wajib** berisi identitas yang sama:
   ```js
   export const meta = {
     name: '<nama-scraper>',
     description: '<deskripsi singkat>',
     author: 'Fauzan',
     contact: '6285933887116',
     source: 'https://whatsapp.com/channel/0029VbEJNcm6WaKnf18Lj03m'
   };
   ```
3. **Proteksi Anti-Hapus / Anti-Edit WM**:
   - Base URL target dienkripsi (XOR) memakai kunci SHA-256 yang diturunkan dari teks header WM + field `meta` (`source`, `author`, `contact`).
   - Diverifikasi saat load dan di interceptor request `axios` (`_verifyWm()`), sehingga jika komentar WM atau `meta` dihapus/diubah, script otomatis menolak jalan.
4. **Kode Mentah Bersih (Standalone)**:
   - Hanya berisi logika scraper (tanpa handler plugin WhatsApp `run(ctx)`, tanpa `bot.sendMessage`, tanpa pesan/sapaan bot seperti "sayangg" dll).
   - Return data berupa objek/array JSON yang rapi dan mudah dipakai ulang di bot atau REST API mana saja.
   - Sediakan named exports, `default` export, serta optional CLI runner jika file dijalankan langsung dengan `node scrape/<nama>.js`.
5. **Wajib Lolos Uji**:
   - Wajib lolos `node --check <file>` dan sudah dites jalan sebelum masuk folder ini.
