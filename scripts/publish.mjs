import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const ZANXCODE_DIR = process.env.ZANXCODE_DIR || '/home/container/zanxcode';

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, {
    cwd: opts.cwd || ROOT_DIR,
    stdio: opts.capture ? 'pipe' : 'inherit',
    encoding: 'utf8'
  });
}

function parseArgs(argv) {
  let msg = '';
  let skipGit = false;
  let skipWeb = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--no-git') skipGit = true;
    else if (arg === '--no-web' || arg === '--no-zanxcode') skipWeb = true;
    else if (arg === '-m' && argv[i + 1]) {
      msg = argv[++i];
    } else if (arg.startsWith('--msg=')) {
      msg = arg.slice(6);
    }
  }
  return { msg, skipGit, skipWeb };
}

const { msg, skipGit, skipWeb } = parseArgs(process.argv.slice(2));

console.log('1) Validasi semua scraper...');
run(process.execPath, ['scripts/check.mjs']);

if (!skipWeb && fs.existsSync(path.join(ZANXCODE_DIR, 'package.json'))) {
  console.log('\n2) Build & deploy ke ZanxCode...');
  run('npm', ['run', 'publish'], { cwd: ZANXCODE_DIR });
}

if (!skipGit) {
  console.log('\n3) Sinkronisasi ke GitHub...');
  const dirty = run('git', ['status', '--porcelain'], { capture: true }).trim();
  if (dirty) {
    run('git', ['add', '-A']);
    const commitMsg = msg || `chore: update scrapers (${new Date().toISOString().slice(0, 10)})`;
    run('git', ['commit', '-m', commitMsg]);
  }
  const ahead = run('git', ['rev-list', '--count', '@{u}..HEAD'], { capture: true }).trim();
  if (Number(ahead) > 0) {
    run('git', ['push', 'origin', 'main']);
  } else {
    console.log('GitHub sudah sinkron (tidak ada commit baru).');
  }
}

console.log('\nSemua beres.');
