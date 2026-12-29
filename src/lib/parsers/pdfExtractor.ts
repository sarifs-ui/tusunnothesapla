import type { ExtractedPage, PositionedIcon, PositionedToken } from "@/types/transcript";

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

/**
 * %100 tarayıcı içinde pdfjs-dist kullanarak metin ve koordinat çıkarır.
 * Worker dosyası yerel olarak /pdf.worker.min.mjs adresinden sunulur (harici CDN yok).
 * Döndürülmüş veya dev boyutlu filigran karakterleri elenir; PUA ikonlar ayrıştırılır.
 */
export async function extractPdfPages(file: File): Promise<ExtractedPage[]> {
  const arrayBuffer = await file.arrayBuffer();
  return extractPdfPagesFromBytes(new Uint8Array(arrayBuffer));
}

export async function extractPdfPagesFromBytes(data: Uint8Array): Promise<ExtractedPage[]> {
  const pdfjs = await import("pdfjs-dist");
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  }

  const loadingTask = pdfjs.getDocument({
    data,
    useSystemFonts: true,
    disableFontFace: true,
  });

  const doc = await loadingTask.promise;
  const pages: ExtractedPage[] = [];

  try {
    for (let pNum = 1; pNum <= doc.numPages; pNum++) {
      const page = await doc.getPage(pNum);
      const viewport = page.getViewport({ scale: 1 });
      const textContent = await page.getTextContent();

      const items: PositionedToken[] = [];
      const icons: PositionedIcon[] = [];

      for (const rawItem of textContent.items) {
        if (!("str" in rawItem)) continue;
        const item = rawItem as PdfTextItem;
        if (!item.str || !item.str.trim()) continue;

        const [a, b, c, d, e, f] = item.transform;
        const fontSize = Math.hypot(a, b) || Math.abs(d) || item.height || 0;

        // Filigran filtresi: eğik/döndürülmüş veya dev fontlu yazıları at
        if (Math.abs(b) > 0.05 || Math.abs(c) > 0.05 || fontSize > 20) {
          continue;
        }

        const top = viewport.height - f - (item.height || fontSize) * 0.85;
        const height = item.height || fontSize;

        if (isPuaOnly(item.str.trim())) {
          for (const ch of item.str.trim()) {
            icons.push({
              codePoint: ch.charCodeAt(0),
              x0: e,
              top,
            });
          }
          continue;
        }

        const { textParts, iconCodePoints } = splitPuaAndText(item.str);
        for (const cp of iconCodePoints) {
          icons.push({ codePoint: cp, x0: e, top });
        }

        const cleaned = textParts.replace(/\s+/g, " ").trim();
        if (!cleaned) continue;

        // Eğer tek bir string içinde boşlukla ayrılmış birden fazla parça varsa ve genişse,
        // orantılı x0/x1 tahmin ederek böl — tablo sütun ayrımında kritik!
        const pieces = cleaned.split(" ");
        if (pieces.length === 1 || item.width <= 0) {
          items.push({
            text: cleaned,
            x0: e,
            x1: e + Math.max(0, item.width),
            top,
            height,
            fontSize,
          });
        } else {
          const totalChars = item.str.length || 1;
          let cursor = 0;
          for (const piece of pieces) {
            const idx = item.str.indexOf(piece, cursor);
            const startRatio = (idx >= 0 ? idx : cursor) / totalChars;
            const endRatio = ((idx >= 0 ? idx : cursor) + piece.length) / totalChars;
            items.push({
              text: piece,
              x0: e + startRatio * item.width,
              x1: e + endRatio * item.width,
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
