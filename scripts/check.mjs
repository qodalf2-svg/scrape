import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath, pathToFileURL } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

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

const scrapers = collectScrapers(ROOT_DIR);
if (!scrapers.length) {
  console.error('Tidak ada file scraper .js yang ditemukan.');
  process.exit(1);
}

let failed = 0;

for (const filePath of scrapers) {
  const rel = path.relative(ROOT_DIR, filePath);
  try {
    execFileSync(process.execPath, ['--check', filePath], { stdio: 'pipe' });
    const mod = await import(pathToFileURL(filePath).href);
    const meta = mod.meta;
    const requiredMeta = ['name', 'description', 'author', 'contact', 'source'];
    const missing = requiredMeta.filter((k) => !meta || !String(meta[k] || '').trim());
    if (missing.length) {
      throw new Error(`Metadata tidak lengkap: ${missing.join(', ')}`);
    }
    if (!mod.default || typeof mod.default !== 'object') {
      throw new Error('Default export tidak ditemukan.');
    }
    console.log(`[OK] ${rel} (${meta.name})`);
  } catch (err) {
    failed += 1;
    console.error(`[FAIL] ${rel}: ${err?.message || err}`);
  }
}

console.log(`\nSelesai: ${scrapers.length - failed}/${scrapers.length} scraper lolos validasi.`);
if (failed > 0) process.exit(1);
