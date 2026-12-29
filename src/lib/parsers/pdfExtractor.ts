import type { ExtractedPage, PositionedIcon, PositionedToken } from "@/types/transcript";
import { toSafeArray } from "@/lib/utils";

interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
}

/**
 * iOS Safari (< 18) ReadableStream destekler fakat ReadableStream.prototype[Symbol.asyncIterator]
 * tanımlamaz. pdfjs-dist v5 hem getTextContent() hem de DecompressionStream içinde
 * `for await (const x of readableStream)` kullandığından bu polyfill zorunludur.
 */
export function ensureReadableStreamAsyncIterator(): void {
  if (typeof ReadableStream === "undefined" || typeof Symbol === "undefined" || !Symbol.asyncIterator) {
    return;
  }
  const proto = ReadableStream.prototype as ReadableStream<unknown> & {
    [Symbol.asyncIterator]?: () => AsyncGenerator<unknown, void, unknown>;
  };
  if (typeof proto[Symbol.asyncIterator] === "function") {
    return;
  }

  Object.defineProperty(proto, Symbol.asyncIterator, {
    configurable: true,
    writable: true,
    value: async function* (this: ReadableStream<unknown>) {
      const reader = this.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) return;
          yield value;
        }
      } finally {
        reader.releaseLock();
      }
    },
  });
}

async function readPageTextItems(page: {
  streamTextContent?: () => ReadableStream<{ items?: unknown[] }>;
  getTextContent: () => Promise<{ items?: unknown[] }>;
}): Promise<unknown[]> {
  if (typeof page.streamTextContent === "function") {
    const stream = page.streamTextContent();
    if (stream && typeof stream.getReader === "function") {
      const reader = stream.getReader();
      const collected: unknown[] = [];
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunkItems = toSafeArray(value?.items);
          for (let i = 0; i < chunkItems.length; i++) {
            collected.push(chunkItems[i]);
          }
        }
      } finally {
        reader.releaseLock();
      }
      return collected;
    }
  }
  const fallback = await page.getTextContent();
  return toSafeArray(fallback?.items);
}

function isPuaOnly(text: string): boolean {
  if (!text) return false;
  for (let i = 0; i < text.length; i++) {
    const cp = text.charCodeAt(i);
    if (cp < 0xe000 || cp > 0xf8ff) return false;
  }
  return true;
}

function splitPuaAndText(raw: string): { textParts: string; iconCodePoints: number[] } {
  let textParts = "";
  const iconCodePoints: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    const cp = raw.charCodeAt(i);
    if (cp >= 0xe000 && cp <= 0xf8ff) {
      iconCodePoints.push(cp);
    } else {
      textParts += raw[i];
    }
  }
  return { textParts, iconCodePoints };
}

async function readFileToBytes(file: File): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === "function") {
    const buf = await file.arrayBuffer();
    return new Uint8Array(buf);
  }
  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error("PDF dosyası okunamadı."));
      }
    };
    reader.onerror = () => reject(new Error("PDF dosyası okunurken hata oluştu."));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * %100 tarayıcı içinde pdfjs-dist (legacy build + iOS Safari ReadableStream polyfill)
 * kullanarak metin ve koordinat çıkarır.
 * Worker dosyası yerel olarak /pdf.worker.min.mjs adresinden sunulur (harici CDN yok).
 */
export async function extractPdfPages(file: File): Promise<ExtractedPage[]> {
  const bytes = await readFileToBytes(file);
  return extractPdfPagesFromBytes(bytes);
}

export async function extractPdfPagesFromBytes(data: Uint8Array): Promise<ExtractedPage[]> {
  ensureReadableStreamAsyncIterator();

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    const workerPath = "/pdf.worker.min.mjs?v=safari2";
    const workerUrl =
      window.location && window.location.origin
        ? new URL(workerPath, window.location.origin).href
        : workerPath;
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  }

  const loadingTask = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
  });

  const doc = await loadingTask.promise;
  const pages: ExtractedPage[] = [];

  try {
    const numPages = typeof doc.numPages === "number" ? doc.numPages : 0;
    for (let pNum = 1; pNum <= numPages; pNum++) {
      const page = await doc.getPage(pNum);
      const viewport = page.getViewport({ scale: 1 });
      const rawItems = await readPageTextItems(page);

      const items: PositionedToken[] = [];
      const icons: PositionedIcon[] = [];

      for (const rawItem of rawItems) {
        if (!rawItem || typeof rawItem !== "object" || !("str" in rawItem)) continue;
        const item = rawItem as PdfTextItem;
        if (typeof item.str !== "string" || !item.str.trim()) continue;

        const transform = toSafeArray(item.transform);
        if (transform.length < 6) continue;
        const a = Number(transform[0]) || 0;
        const b = Number(transform[1]) || 0;
        const c = Number(transform[2]) || 0;
        const d = Number(transform[3]) || 0;
        const e = Number(transform[4]) || 0;
        const f = Number(transform[5]) || 0;

        const fontSize = Math.hypot(a, b) || Math.abs(d) || item.height || 0;

        // Filigran filtresi: eğik/döndürülmüş veya dev fontlu yazıları at
        if (Math.abs(b) > 0.05 || Math.abs(c) > 0.05 || fontSize > 20) {
          continue;
        }

        const top = viewport.height - f - (item.height || fontSize) * 0.85;
        const height = item.height || fontSize;
        const trimmedStr = item.str.trim();

        if (isPuaOnly(trimmedStr)) {
          for (let i = 0; i < trimmedStr.length; i++) {
            icons.push({
              codePoint: trimmedStr.charCodeAt(i),
              x0: e,
              top,
            });
          }
          continue;
        }

        const { textParts, iconCodePoints } = splitPuaAndText(item.str);
        for (const cp of toSafeArray(iconCodePoints)) {
          icons.push({ codePoint: cp, x0: e, top });
        }

        const cleaned = textParts.replace(/\s+/g, " ").trim();
        if (!cleaned) continue;

        const pieces = cleaned.split(" ");
        const itemWidth = typeof item.width === "number" ? item.width : 0;
        if (pieces.length === 1 || itemWidth <= 0) {
          items.push({
            text: cleaned,
            x0: e,
            x1: e + Math.max(0, itemWidth),
            top,
            height,
            fontSize,
          });
        } else {
          const totalChars = item.str.length || 1;
          let cursor = 0;
          for (const piece of toSafeArray(pieces)) {
            const idx = item.str.indexOf(piece, cursor);
            const startRatio = (idx >= 0 ? idx : cursor) / totalChars;
            const endRatio = ((idx >= 0 ? idx : cursor) + piece.length) / totalChars;
            items.push({
              text: piece,
              x0: e + startRatio * itemWidth,
              x1: e + endRatio * itemWidth,
              top,
              height,
              fontSize,
            });
            cursor = (idx >= 0 ? idx : cursor) + piece.length;
          }
        }
      }

      pages.push({
        pageNumber: pNum,
        width: viewport.width,
        height: viewport.height,
        items,
        icons,
      });
    }
  } finally {
    await doc.destroy();
  }

  return pages;
}
