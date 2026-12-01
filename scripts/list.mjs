import fs from 'fs';
import path from 'path';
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
console.log(`Daftar Scraper (${scrapers.length}):\n`);

for (const filePath of scrapers) {
  const rel = path.relative(ROOT_DIR, filePath);
  const mod = await import(pathToFileURL(filePath).href);
  const name = mod.meta?.name || path.basename(filePath, '.js');
  const desc = mod.meta?.description || '-';
  const fns = Object.keys(mod).filter((k) => k !== 'meta' && k !== 'default');
  console.log(`- ${name} (${rel})`);
  console.log(`  Deskripsi : ${desc}`);
  console.log(`  Export    : ${fns.join(', ')}\n`);
}
