import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const srcDir = path.join(rootDir, 'node_modules', 'stockfish', 'src');
const destDir = path.join(rootDir, 'public', 'stockfish');

if (!fs.existsSync(srcDir)) {
  console.error('Could not find node_modules/stockfish/src. Did you run npm install?');
  process.exit(1);
}

fs.mkdirSync(destDir, { recursive: true });

const files = fs.readdirSync(srcDir);

// Find lite multi-threaded and lite single-threaded JS loaders
const multiJs = files.find((f) => /^stockfish-[^-]+-lite-[0-9a-f]+\.js$/i.test(f));
const singleJs = files.find((f) => /^stockfish-[^-]+-lite-single-[0-9a-f]+\.js$/i.test(f));

const manifest = {};

function copyPair(jsFile, key) {
  if (!jsFile) return;
  const base = jsFile.replace(/\.js$/i, '');
  const matching = files.filter((f) => f === jsFile || f.startsWith(`${base}.wasm`) || f.startsWith(`${base}-part-`));
  for (const file of matching) {
    fs.copyFileSync(path.join(srcDir, file), path.join(destDir, file));
  }
  manifest[key] = jsFile;
  console.log(`Copied ${key}: ${matching.join(', ')}`);
}

copyPair(multiJs, 'multi');
copyPair(singleJs, 'single');

if (!manifest.multi && !manifest.single) {
  console.error('No Stockfish lite WASM files found in', srcDir);
  process.exit(1);
}

fs.writeFileSync(path.join(destDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log('Wrote public/stockfish/manifest.json:', manifest);
