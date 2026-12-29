import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

// iOS Safari (16.4 - 17.x) DecompressionStream ve ReadableStream destekler ancak
// ReadableStream.prototype[Symbol.asyncIterator] desteklemez; pdfjs-dist v5 worker
// içinde "for await (const chunk of readable)" çalıştırdığında
// "undefined is not a function (near '...t of e...')" hatası verir.
const STREAM_ASYNC_ITERATOR_POLYFILL = `if(typeof ReadableStream!=="undefined"&&typeof Symbol!=="undefined"&&Symbol.asyncIterator&&typeof ReadableStream.prototype[Symbol.asyncIterator]!=="function"){Object.defineProperty(ReadableStream.prototype,Symbol.asyncIterator,{configurable:true,writable:true,value:async function*(){const r=this.getReader();try{while(true){const{done,value}=await r.read();if(done)return;yield value;}}finally{r.releaseLock();}}});}\n`;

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
const workerSource = fs.readFileSync(src, "utf8");
fs.writeFileSync(dest, STREAM_ASYNC_ITERATOR_POLYFILL + workerSource, "utf8");
console.log(
  `[copy-pdf-worker] ${path.relative(rootDir, src)} (+ iOS ReadableStream polyfill) -> public/pdf.worker.min.mjs`,
);
