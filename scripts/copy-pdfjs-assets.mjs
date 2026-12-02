import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const srcPdfjsDir = path.join(rootDir, 'node_modules', 'pdfjs-dist');
const destPdfjsDir = path.join(rootDir, 'public', 'pdfjs');

const foldersToCopy = ['cmaps', 'standard_fonts'];

if (!fs.existsSync(srcPdfjsDir)) {
  console.warn('[copy-pdfjs-assets] pdfjs-dist not found in node_modules, skipping.');
  process.exit(0);
}

for (const folder of foldersToCopy) {
  const src = path.join(srcPdfjsDir, folder);
  const dest = path.join(destPdfjsDir, folder);
  if (!fs.existsSync(src)) {
    console.warn(`[copy-pdfjs-assets] Missing source folder: ${src}`);
    continue;
  }
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true, force: true });
  console.log(`[copy-pdfjs-assets] Copied ${folder} -> ${dest}`);
}
