import type { ExtractedPage, PositionedIcon, PositionedToken } from "@/types/transcript";
import { toSafeArray } from "@/lib/utils";

interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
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
  // Eski iOS Safari / WebView yedek yolu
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
 * %100 tarayıcı içinde pdfjs-dist (legacy build, iOS Safari uyumlu) kullanarak
 * metin ve koordinat çıkarır.
 * Worker dosyası yerel olarak /pdf.worker.min.mjs adresinden sunulur (harici CDN yok).
 * Döndürülmüş veya dev boyutlu filigran karakterleri elenir; PUA ikonlar ayrıştırılır.
 */
export async function extractPdfPages(file: File): Promise<ExtractedPage[]> {
  const bytes = await readFileToBytes(file);
  return extractPdfPagesFromBytes(bytes);
}

export async function extractPdfPagesFromBytes(data: Uint8Array): Promise<ExtractedPage[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    const workerUrl =
      window.location && window.location.origin
        ? new URL("/pdf.worker.min.mjs", window.location.origin).href
        : "/pdf.worker.min.mjs";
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
      const textContent = await page.getTextContent();

      const items: PositionedToken[] = [];
      const icons: PositionedIcon[] = [];
      const rawItems = toSafeArray(textContent?.items);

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

        // Eğer tek bir string içinde boşlukla ayrılmış birden fazla parça varsa ve genişse,
        // orantılı x0/x1 tahmin ederek böl — tablo sütun ayrımında kritik!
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
