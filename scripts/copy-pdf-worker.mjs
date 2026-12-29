import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// iOS Safari uyumluluğu için öncelikle pdfjs-dist/legacy worker'ını kopyala
const legacySrc = path.join(rootDir, "node_modules", "pdfjs-dist", "legacy", "build", "pdf.worker.min.mjs");
const modernSrc = path.join(rootDir, "node_modules", "pdfjs-dist", "build", "pdf.worker.min.mjs");
const src = fs.existsSync(legacySrc) ? legacySrc : modernSrc;

const destDir = path.join(rootDir, "public");
const dest = path.join(destDir, "pdf.worker.min.mjs");

if (!fs.existsSync(src)) {
  console.warn("[copy-pdf-worker] Kaynak worker bulunamadi:", src);
  process.exit(0);
}

fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log(
  `[copy-pdf-worker] ${path.relative(rootDir, src)} -> public/pdf.worker.min.mjs`,
);
