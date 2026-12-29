import {
  estimateLanguageFromTitle,
  isCommonUniversityCourseCode,
  isEnglishPoolPrefixCode,
  isPassGrade,
  normalizeCourseCode,
} from "@/lib/constants/iuRules";
import type { CurriculumCourse } from "@/types/curriculum";
import { toSafeArray } from "@/lib/utils";
import type {
  CourseLanguage,
  CourseRecord,
  CourseStatus,
  ExtractedPage,
  GradeLetter,
  LanguageSource,
  ParseWarning,
  PositionedIcon,
  PositionedToken,
  TranscriptData,
  TranscriptMetadata,
} from "@/types/transcript";

const VALID_GRADES = new Set<string>([
  "AA",
  "BA",
  "BB",
  "CB",
  "CC",
  "DC",
  "DD",
  "FD",
  "FF",
  "G",
  "M",
  "MF",
]);

const COURSE_CODE_RE = /^\*?(?:[A-ZÇĞİÖŞÜ]{2,8}\d{1,5}|[A-ZÇĞİÖŞÜ]\d{3,5})[A-Z0-9]?$/;
const PII_LINE_RE =
  /(T\.?\s*C\.?\s*Kimlik|Kimlik\s*No|Öğrenci\s*No|Öğrenci\s*Numarası|Student\s*ID|Adı\s*\(|Soyadı\s*\(|^Adı\s*:|^Soyadı\s*:|Baba\s*Adı|Anne\s*Adı|Doğum\s*Tarihi|Date\s*of\s*Birth)/i;

const LATEST_ICON_CP = 0xf14a;

function parseNum(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned || cleaned === "-" || cleaned === "--") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function parseGrade(raw: string): GradeLetter | null {
  const g = raw.trim().toUpperCase().replace(/[^A-Z]/g, "");
  if (VALID_GRADES.has(g)) return g as GradeLetter;
  return null;
}

function groupIntoLines(items: PositionedToken[], yTolerance = 3.2): PositionedToken[][] {
  const sorted = [...toSafeArray(items)].sort((a, b) => a.top - b.top || a.x0 - b.x0);
  const lines: PositionedToken[][] = [];

  for (const tok of sorted) {
    const lastLine = lines[lines.length - 1];
    if (lastLine && Math.abs(lastLine[0].top - tok.top) <= yTolerance) {
      lastLine.push(tok);
    } else {
      lines.push([tok]);
    }
  }

  for (const line of lines) {
    line.sort((a, b) => a.x0 - b.x0);
  }
  return lines;
}

function lineText(line: PositionedToken[]): string {
  return line.map((t) => t.text).join(" ").replace(/\s+/g, " ").trim();
}

function parseTermOrder(term: string): { order: number; type: "Güz" | "Bahar" | "Yaz" | "Diğer" } {
  const yearMatch = term.match(/(\d{4})\s*-\s*\d{4}/);
  const baseYear = yearMatch ? parseInt(yearMatch[1], 10) : 0;
  if (/Güz/i.test(term)) return { order: baseYear * 10 + 1, type: "Güz" };
  if (/Bahar/i.test(term)) return { order: baseYear * 10 + 2, type: "Bahar" };
  if (/Yaz/i.test(term)) return { order: baseYear * 10 + 3, type: "Yaz" };
  return { order: baseYear * 10, type: "Diğer" };
}

function lookupCourseLanguage(
  normalizedCode: string,
  title: string,
  curriculumMap: Map<string, CurriculumCourse>,
): { language: CourseLanguage; source: LanguageSource; isPool: boolean } {
  const match = curriculumMap.get(normalizedCode);
  if (match) {
    return {
      language: match.language,
      source: match.languageSource, // Resmi MBG 2026-2027 PDF'de dil sütunu olmadığından "estimated" kalır
      isPool: match.isPoolCourse,
    };
  }
  const est = estimateLanguageFromTitle(title);
  return {
    language: est,
    source: "estimated",
    isPool: isEnglishPoolPrefixCode(normalizedCode) && !normalizedCode.startsWith("FOYD"),
  };
}

function detectFormat(pages: ExtractedPage[]): "edevlet" | "oys" | "unknown" {
  const joined = pages
    .map((p) => p.items.map((i) => i.text).join(" "))
    .join(" ");

  if (
    /Yükseköğretim\s*Kurulu/i.test(joined) ||
    /Not\s*Döküm\s*Belgesi/i.test(joined) ||
    (/Dersin\s*Statüsü/i.test(joined) && /Öğretim\s*Dili/i.test(joined)) ||
    /TAKTS/i.test(joined)
  ) {
    return "edevlet";
  }

  if (
    (/TRANSKRİPT\s*BELGESİ/i.test(joined) || /Not\s*Kartı/i.test(joined)) &&
    (/Zor\/Seç/i.test(joined) || /Yarıyıl\s*Akts/i.test(joined))
  ) {
    return "oys";
  }

  return "unknown";
}

interface EdevletColumnBounds {
  codeMax: number;
  nameMax: number;
  statusMax: number;
  langMax: number;
  tMax: number;
  uMax: number;
  ukMax: number;
  ectsMax: number;
  gradeMax: number;
  pointsMax: number;
}

function buildEdevletBounds(headerLine: PositionedToken[], nextLine?: PositionedToken[]): EdevletColumnBounds {
  const combined = nextLine ? [...headerLine, ...nextLine] : [...headerLine];
  const findX = (re: RegExp, fallback: number) => {
    const found = combined.find((t) => re.test(t.text));
    return found ? found.x0 : fallback;
  };
  const xStatus = findX(/^Dersin$|^Statüsü$/i, 265);
  const xLang = findX(/^Öğretim$|^Dili$/i, 321);
  const xT = findX(/^T$/i, 375);
  const xU = findX(/^U$/i, 400);
  const xUk = findX(/^UK$/i, 422);
  const xEcts = findX(/^AKTS$/i, 444);
  const xGrade = findX(/^Not$/i, 478);
  const xPts = findX(/^Puan$/i, 502);
  const xNote = findX(/^Açıklama$/i, 532);

  return {
    codeMax: Math.max(60, 72),
    nameMax: xStatus - 4,
    statusMax: xLang - 4,
    langMax: xT - 4,
    tMax: (xT + xU) / 2,
    uMax: (xU + xUk) / 2,
    ukMax: (xUk + xEcts) / 2,
    ectsMax: (xEcts + xGrade) / 2,
    gradeMax: (xGrade + xPts) / 2,
    pointsMax: (xPts + xNote) / 2,
  };
}

function parseEdevletTranscript(
  pages: ExtractedPage[],
  curriculumMap: Map<string, CurriculumCourse>,
): TranscriptData {
  const metadata: TranscriptMetadata = {
    programName: null,
    faculty: null,
    instructionLanguage: null,
    classAndTerm: null,
    detectedCreditMode: null,
    entryYear: null,
    termCount: 0,
    reportedSummary: {
      gpa: null,
      totalUk: null,
      totalEcts: null,
      sourceLabel: "e-Devlet / YÖK",
    },
  };

  const courses: CourseRecord[] = [];
  const unparsedLines: Array<{ page: number; text: string; reason: string }> = [];
  const termsSet = new Set<string>();
  let currentTerm = "";
  let inLegend = false;
  let inEquivTable = false;
  let prepCourseCount = 0;
  let bounds: EdevletColumnBounds | null = null;
  let lastCourse: CourseRecord | null = null;
  let idSeq = 1;

  for (const page of toSafeArray(pages)) {
    const lines = groupIntoLines(toSafeArray(page?.items), 3.0);

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const text = lineText(line);
      if (!text) continue;

      // Alt bilgi / not baremi başladıysa kalan satırları atla
      if (
        /^Puanlar\s+Notlar\s+Katsayılar/i.test(text) ||
        /^Açıklamalar\s*\(Explanations\)/i.test(text) ||
        /^Ders\s+kodunun\s+başında\s+\*/i.test(text) ||
        /^Kısaltmalar$/i.test(text) ||
        /\*\*\*SON\s+SATIR/i.test(text)
      ) {
        inLegend = true;
        continue;
      }
      if (inLegend) continue;

      // PII satırlarını kesinlikle atla, kaydetme
      if (PII_LINE_RE.test(text)) continue;

      // Üst metadata alanları (PII dışı)
      const progMatch = text.match(/Programı\/ABD\/ASD\s*:?\s*(.+?)(?:\s+Giriş\s+Türü|$)/i);
      if (progMatch && !metadata.programName) {
        metadata.programName = progMatch[1].trim();
      }
      const facultyMatch = text.match(/Eğitim\s+Birimi\s*:?\s*(.+?)(?:\s+Kayıt\s+Tarihi|$)/i);
      if (facultyMatch && !metadata.faculty) {
        metadata.faculty = facultyMatch[1].trim();
      }
      const entryDateMatch = text.match(/Kayıt\s+Tarihi\s*:?\s*\d{2}\.\d{2}\.(\d{4})/i);
      if (entryDateMatch && !metadata.entryYear) {
        metadata.entryYear = parseInt(entryDateMatch[1], 10);
      }
      const langMatch = text.match(/Öğretim\s+Dili\s*:?\s*(.+?)(?:\s+Not\s+Sistemi|$)/i);
      if (langMatch && !metadata.instructionLanguage && !/AKTS|Statüsü/.test(text)) {
        metadata.instructionLanguage = langMatch[1].trim();
      }
      const classMatch = text.match(/Sınıfı\s*\/\s*Dönemi\s*:?\s*(.+)$/i);
      if (classMatch && !metadata.classAndTerm) {
        metadata.classAndTerm = classMatch[1].trim();
      }
      const creditTypeMatch = text.match(/Kredi\s+Türü\s*:?\s*(Ulusal|AKTS|ECTS|National)/i);
      if (creditTypeMatch) {
        metadata.detectedCreditMode = /AKTS|ECTS/i.test(creditTypeMatch[1]) ? "AKTS" : "UK";
      }
      const gnoHeaderMatch = text.match(/Genel\s+Not\s+Ortalaması\s*:?\s*(\d+[.,]\d+)/i);
      if (gnoHeaderMatch) {
        metadata.reportedSummary.gpa = parseNum(gnoHeaderMatch[1]);
      }

      // Akademik yıl / dönem başlığı (hem "Akademik Yılı" içeren hem de "2024-2025 Güz Dönemi" biçimi)
      const termHeaderMatch = text.match(
        /(\d{4}\s*-\s*\d{4}\s+(?:Akademik\s+Yılı(?:\s+(?:Güz|Bahar|Yaz)\s+Dönemi)?|(?:Güz|Bahar|Yaz)\s+Dönemi))/i,
      );
      if (termHeaderMatch) {
        inEquivTable = false;
        currentTerm = termHeaderMatch[1]
          .replace(/\s*Akademik\s+Yılı\s*/i, " / ")
          .replace(/\s+Dönemi\s*$/i, "")
          .replace(/(\d{4}\s*-\s*\d{4})\s+(Güz|Bahar|Yaz)/i, "$1 / $2")
          .replace(/\s+/g, " ")
          .trim();
        if (!/Güz|Bahar|Yaz/i.test(currentTerm) && /Güz|Bahar|Yaz/i.test(text)) {
          const tt = text.match(/(Güz|Bahar|Yaz)/i)?.[1];
          if (tt) currentTerm = `${currentTerm} ${tt}`;
        }
        currentTerm = currentTerm.replace(/\/\s*$/, "").trim();
        termsSet.add(currentTerm);
        const nextLine = lines[li + 1];
        if (/Dersin\s+Statüsü/i.test(text) || /AKTS/i.test(text)) {
          bounds = buildEdevletBounds(line, nextLine);
        }
        lastCourse = null;
        continue;
      }

      // Dönem içi alt başlık satırı ("T U UK", "(Academic Year)")
      if (/^T\s+U\s+UK$/i.test(text) || /^\(Course/i.test(text) || /^\(\d{4}-\d{4}/i.test(text)) {
        continue;
      }

      // Erasmus / değişim eşdeğerlik alt tablosu başlığı ("Ders Kodu Ders Adı Kredi AKTS Not Eşdeğer")
      if (/Ders\s+Kodu/i.test(text) && /Eşdeğer/i.test(text)) {
        inEquivTable = true;
        lastCourse = null;
        continue;
      }

      // Eşdeğerlik tablosunun hemen üstündeki üniversite adı satırını atla (örn. "HAMBURG UNIVERSITY")
      const nextLineText = li + 1 < lines.length ? lineText(lines[li + 1]) : "";
      if (/Ders\s+Kodu/i.test(nextLineText) && /Eşdeğer/i.test(nextLineText)) {
        inEquivTable = true;
        lastCourse = null;
        continue;
      }

      // Dönem sonu özet satırı
      const summaryMatch = text.match(/DNO:\s*([\d.,]+).*GNO:\s*([\d.,]+).*TUK:\s*([\d.,]+).*TAKTS:\s*([\d.,]+)/i);
      if (summaryMatch) {
        inEquivTable = false;
        const gno = parseNum(summaryMatch[2]);
        const tuk = parseNum(summaryMatch[3]);
        const takts = parseNum(summaryMatch[4]);
        // Boş/gelecek dönemdeki 0 değerleri önceki geçerli toplamları ezmesin
        if (gno !== null && (gno > 0 || metadata.reportedSummary.gpa === null)) {
          metadata.reportedSummary.gpa = gno;
        }
        if (tuk !== null && (tuk > 0 || metadata.reportedSummary.totalUk === null)) {
          metadata.reportedSummary.totalUk = tuk;
        }
        if (takts !== null && (takts > 0 || metadata.reportedSummary.totalEcts === null)) {
          metadata.reportedSummary.totalEcts = takts;
        }
        lastCourse = null;
        continue;
      }

      // Dönem başlamadan önceki başlık/sayfa meta satırlarını atla
      if (!currentTerm) continue;
      if (
        /^(Sayfa|Page|\d+\s*\/\s*\d+|Yükseköğretim|Not\s+Döküm|AKADEMİK\s+TRANSKRİPT|Öğretim\s+Dili|Eğitim\s+ve\s+Öğretim|Program\s+Türü|Akademik\s+Derece|Öğrenim\s+Durumu|Pasif|Aktif|\(.*\)$|Tarih|Belge|Bu\s+belgenin|Doğrulama|Barkod|Karekod|Hazırlık\s+Sınıfı|okutularak\s+kontrol|İSTANBUL\s+ÜNİVERSİTESİ|Bu\s+dönem\s+ders\s+almamıştır|mobile\s+applications)/i.test(
          text,
        ) ||
        /turkiye\.gov\.tr|belge-dogrulama|doğrulayabilirsiniz|doğrulama\s*kodu|e-Devlet|İngilizce:\s*Başarılı|Did\s+not\s+take\s+courses|Barcoded\s+Document|CoHE\s+Mobile|^[A-Z0-9]{12,24}$/i.test(
          text,
        )
      ) {
        continue;
      }
      if (/^(\(Cumulative|\(Semester|\(Total)/i.test(text)) continue;

      // Erasmus eşdeğerlik tablosu satırları: örn. "E0054 CYTOLOGY 3.0 6.0 BB MOBG2095"
      // Ana dönem tablosundaki dış dersi eşdeğer İÜ koduyla bağla (tekrar/TKR hesabında eski notu doğru değiştirsin)
      if (inEquivTable) {
        const firstEquivTok = line[0]?.text ?? "";
        const lastEquivTok = line[line.length - 1]?.text ?? "";
        if (COURSE_CODE_RE.test(firstEquivTok) && COURSE_CODE_RE.test(lastEquivTok)) {
          const extNorm = normalizeCourseCode(firstEquivTok);
          const iuEquivNorm = normalizeCourseCode(lastEquivTok);
          for (let ci = courses.length - 1; ci >= 0; ci--) {
            if (courses[ci].normalizedCode === extNorm) {
              courses[ci].normalizedCode = iuEquivNorm;
              courses[ci].note = courses[ci].note
                ? `${courses[ci].note} (Eşdeğer: ${iuEquivNorm})`
                : `Eşdeğer: ${iuEquivNorm}`;
              break;
            }
          }
        }
        continue;
      }

      // Ders satırı tespiti: ilk token ders kodu mu, yoksa "*" + ikinci token ders kodu mu?
      const firstTok = line[0];
      const secondTok = line[1];
      let rawCode: string | null = null;
      let excludedByStar = false;
      let dataStartIdx = 1;

      if (firstTok && firstTok.text === "*" && secondTok && COURSE_CODE_RE.test(secondTok.text)) {
        rawCode = `*${secondTok.text}`;
        excludedByStar = true;
        dataStartIdx = 2;
      } else if (firstTok && COURSE_CODE_RE.test(firstTok.text)) {
        rawCode = firstTok.text;
        excludedByStar = rawCode.startsWith("*");
        dataStartIdx = 1;
      }

      if (rawCode && bounds) {
        const normCode = normalizeCourseCode(rawCode);

        const nameParts: string[] = [];
        let statusRaw = "";
        let langRaw = "";
        let tRaw = "";
        let uRaw = "";
        let ukRaw = "";
        let ectsRaw = "";
        let gradeRaw = "";
        let ptsRaw = "";
        const noteParts: string[] = [];

        for (let i = dataStartIdx; i < line.length; i++) {
          const tok = line[i];
          const x = tok.x0;
          if (x < bounds.nameMax) {
            nameParts.push(tok.text);
          } else if (x < bounds.statusMax) {
            statusRaw += tok.text;
          } else if (x < bounds.langMax) {
            langRaw += tok.text;
          } else if (x < bounds.tMax) {
            tRaw += tok.text;
          } else if (x < bounds.uMax) {
            uRaw += tok.text;
          } else if (x < bounds.ukMax) {
            ukRaw += tok.text;
          } else if (x < bounds.ectsMax) {
            ectsRaw += tok.text;
          } else if (x < bounds.gradeMax) {
            gradeRaw += tok.text;
          } else if (x < bounds.pointsMax) {
            ptsRaw += tok.text;
          } else {
            noteParts.push(tok.text);
          }
        }

        const note = noteParts.join(" ").trim();
        const isPrep = normCode.startsWith("PREP") || /\bHAZ\b/i.test(note) || /^HAZIRLIK$/i.test(nameParts.join(" ").trim());
        const status: CourseStatus = /^S/i.test(statusRaw.trim()) ? "S" : "Z";
        const language: CourseLanguage = /İng|Ing|\bEN\b|English/i.test(langRaw)
          ? "EN"
          : /Tr|\bTR\b|Turkish/i.test(langRaw)
            ? "TR"
            : "UNKNOWN";
        const grade = parseGrade(gradeRaw);
        const uk = parseNum(ukRaw) ?? 0;
        const ects = parseNum(ectsRaw) ?? 0;
        const tVal = parseNum(tRaw);
        const uVal = parseNum(uRaw);
        const ptsVal = parseNum(ptsRaw);
        const { order, type } = parseTermOrder(currentTerm);
        const currMatch = curriculumMap.get(normCode);

        const rec: CourseRecord = {
          id: `ed-${idSeq++}`,
          code: rawCode,
          normalizedCode: normCode,
          name: nameParts.join(" ").replace(/\s+/g, " ").trim(),
          term: currentTerm,
          termOrder: order,
          termType: type,
          status,
          language,
          languageSource: language === "UNKNOWN" ? "estimated" : "transcript",
          isPoolCourse: currMatch?.isPoolCourse ?? (isEnglishPoolPrefixCode(normCode) && !normCode.startsWith("FOYD")),
          isCommonUniversityCourse: isCommonUniversityCourseCode(normCode),
          t: tVal,
          u: uVal,
          uk,
          ects,
          grade,
          progressStatus: grade ? (isPassGrade(grade) ? "completed" : "failed") : "in_progress",
          rawGrade: gradeRaw.trim(),
          points: ptsVal,
          note: note || undefined,
          isPrep,
          excludedFromGpa: excludedByStar || isPrep,
        };

        if (isPrep) {
          prepCourseCount += 1;
        }
        courses.push(rec);
        lastCourse = rec;
        continue;
      }

      // Parantez içindeki İngilizce çeviri satırlarını atla
      if (/^\(.+\)$/.test(text)) continue;

      // Önceki dersin devam eden Türkçe adı satırı mı?
      if (lastCourse && line[0].x0 >= (bounds?.codeMax ?? 60) - 5 && line[0].x0 < (bounds?.nameMax ?? 260)) {
        lastCourse.name = `${lastCourse.name} ${text}`.replace(/\s+/g, " ").trim();
        continue;
      }

      // Hiçbir kurala uymadıysa sessizce yutma, raporla
      unparsedLines.push({ page: page.pageNumber, text, reason: "Beklenen sütun yapısıyla eşleşmedi." });
    }
  }

  return buildTranscriptResult("edevlet", metadata, courses, prepCourseCount, unparsedLines, [...termsSet]);
}

interface OysColumnBounds {
  codeMax: number;
  nameMax: number;
  gradeMax: number;
  ukMax: number;
  ectsMax: number;
  statusMax: number;
}

function buildOysBounds(headerLine: PositionedToken[]): OysColumnBounds {
  const findX = (re: RegExp, fallback: number) => {
    const t = headerLine.find((h) => re.test(h.text));
    return t ? t.x0 : fallback;
  };
  // "Ders Kodu | Ders Adı | Not | Kredi | Akts | Zor/Seç | Son"
  // Ders adı sütunu "Adı" kelimesinden değil, ikinci "Ders" kelimesinden başlar!
  const dersTokens = headerLine.filter((h) => /^Ders$/i.test(h.text)).sort((a, b) => a.x0 - b.x0);
  const xAd = dersTokens.length >= 2 ? dersTokens[1].x0 : findX(/^Adı$/i, 122) - 23;
  const xNot = findX(/^Not$/i, 233);
  const xKredi = findX(/^Kredi$/i, 304);
  const xAkts = findX(/^Akts$/i, 381);
  const xZor = findX(/^Zor\/Seç$/i, 449);
  const xSon = findX(/^Son$/i, 527);

  return {
    codeMax: xAd - 10,
    nameMax: xNot - 10,
    gradeMax: xKredi - 12,
    ukMax: xAkts - 14,
    ectsMax: xZor - 14,
    statusMax: xSon - 12,
  };
}

function parseOysTranscript(
  pages: ExtractedPage[],
  curriculumMap: Map<string, CurriculumCourse>,
): TranscriptData {
  const metadata: TranscriptMetadata = {
    programName: null,
    faculty: null,
    instructionLanguage: null,
    classAndTerm: null,
    detectedCreditMode: null, // ÖYS belgesinde kredi türü açıkça yazmaz -> UI varsayılan UK seçip uyarır
    entryYear: null,
    termCount: 0,
    reportedSummary: {
      gpa: null,
      totalUk: null,
      totalEcts: null,
      sourceLabel: "İÜ ÖYS",
    },
  };

  const courses: CourseRecord[] = [];
  const unparsedLines: Array<{ page: number; text: string; reason: string }> = [];
  const termsSet = new Set<string>();
  let currentTerm = "";
  let currentBounds: OysColumnBounds | null = null;
  let prepCourseCount = 0;
  let idSeq = 1;

  for (const page of toSafeArray(pages)) {
    const pageItems = toSafeArray(page?.items);
    const pageIcons = toSafeArray(page?.icons);
    // ÖYS yazdırma şablonunda sol kenardaki "Not Kartı" başlığı (x0 < 52, "Kartı" x0 ~ 63)
    // ders satırıyla aynı y koordinatına düşebiliyor; ayrıca sağ kenarda 4 haneli hex kod yer alıyor.
    const notHeaderTops = pageItems
      .filter((t) => t.x0 < 52 && /^Not$/i.test(t.text.trim()) && t.top >= 75 && t.top <= 105)
      .map((t) => t.top);
    const cleanedItems = pageItems.filter((tok) => {
      const txt = tok.text.trim();
      if (tok.x0 < 52 && /^Not$/i.test(txt) && tok.top >= 75 && tok.top <= 105) {
        return false;
      }
      if (
        tok.x0 < 105 &&
        /^Kartı$/i.test(txt) &&
        notHeaderTops.some((nt) => Math.abs(nt - tok.top) <= 4)
      ) {
        return false;
      }
      if (tok.x0 > 430 && /^[A-F0-9]{4}$/.test(txt)) {
        return false;
      }
      return true;
    });
    const lines = groupIntoLines(cleanedItems, 3.5);
    const latestIcons: PositionedIcon[] = pageIcons.filter((ic) => ic.codePoint === LATEST_ICON_CP);

    // Bir dönem bloğu içindeki çapa satırları ve ders adı parçalarını topla
    interface OysPendingTerm {
      term: string;
      bounds: OysColumnBounds;
      anchors: Array<{
        top: number;
        code: string;
        gradeRaw: string;
        ukRaw: string;
        ectsRaw: string;
        statusRaw: string;
        inlineName: string[];
        hasLatestIcon: boolean;
      }>;
      nameFragments: Array<{ top: number; text: string }>;
    }

    let pending: OysPendingTerm | null = null;

    const flushPending = () => {
      if (!pending) return;
      const { term, anchors, nameFragments } = pending;
      if (anchors.length === 0) {
        pending = null;
        return;
      }

      // Her ders adı parçasını dikey merkezine en yakın çapa satırına ata
      const assignedNames: string[][] = anchors.map((a) => [...toSafeArray(a.inlineName)]);
      for (const frag of toSafeArray(nameFragments)) {
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < anchors.length; i++) {
          const dist = Math.abs(frag.top - anchors[i].top);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
        if (bestDist <= 42) {
          assignedNames[bestIdx].push({ text: frag.text, top: frag.top } as unknown as string);
        } else {
          unparsedLines.push({ page: page.pageNumber, text: frag.text, reason: "Ders satırıyla eşleştirilemedi." });
        }
      }

      for (let i = 0; i < anchors.length; i++) {
        const a = anchors[i];
        const rawInline = a.inlineName.map((s) => ({ text: s, top: a.top }));
        const rawAssigned = assignedNames[i]
          .filter((x) => typeof x === "object" && x !== null)
          .map((x) => x as unknown as { text: string; top: number });
        const allParts = [...rawInline, ...rawAssigned].sort((p, q) => p.top - q.top);
        const fullName = allParts.map((p) => p.text).join(" ").replace(/\s+/g, " ").trim();

        const normCode = normalizeCourseCode(a.code);
        const isPrep = normCode.startsWith("PREP") || /^HAZIRLIK$/i.test(fullName);
        if (isPrep) prepCourseCount += 1;

        const grade = parseGrade(a.gradeRaw);
        const uk = parseNum(a.ukRaw) ?? 0;
        const ects = parseNum(a.ectsRaw) ?? 0;
        const status: CourseStatus = /^Var$/i.test(a.statusRaw.trim())
          ? "Z"
          : /^Yok$/i.test(a.statusRaw.trim())
            ? "S"
            : curriculumMap.get(normCode)?.status ?? "S";
        const { order, type } = parseTermOrder(term);
        const langInfo = lookupCourseLanguage(normCode, fullName, curriculumMap);

        courses.push({
          id: `oys-${idSeq++}`,
          code: a.code,
          normalizedCode: normCode,
          name: fullName,
          term,
          termOrder: order,
          termType: type,
          status,
          language: langInfo.language,
          languageSource: langInfo.source,
          isPoolCourse: langInfo.isPool,
          isCommonUniversityCourse: isCommonUniversityCourseCode(normCode),
          uk,
          ects,
          grade,
          progressStatus: grade ? (isPassGrade(grade) ? "completed" : "failed") : "in_progress",
          rawGrade: a.gradeRaw.trim(),
          isPrep,
          excludedFromGpa: a.code.startsWith("*") || isPrep,
          isLatestFlag: a.hasLatestIcon,
        });
      }
      pending = null;
    };

    for (const line of toSafeArray(lines)) {
      const text = lineText(line);
      if (!text) continue;

      if (PII_LINE_RE.test(text)) continue;

      // Sayfa kenar / yazdırma metinleri
      if (/^(Not\s*Kartı|Transkript\s*Belgesi|Transkript\s*Belgesi\s*Yazdır|Tarih:|http)/i.test(text)) {
        continue;
      }

      // Üst metadata: Program
      const progMatch = text.match(/^Program\s*:\s*(.+)$/i);
      if (progMatch && !metadata.programName) {
        metadata.programName = progMatch[1].trim();
        continue;
      }

      // Dönem başlığı: 2024-2025 / Güz
      const termMatch = text.match(/(\d{4}-\d{4})\s*\/\s*(Güz|Bahar|Yaz)/i);
      if (termMatch) {
        flushPending();
        const yearNum = parseInt(termMatch[1].slice(0, 4), 10);
        if (!metadata.entryYear || yearNum < metadata.entryYear) {
          metadata.entryYear = yearNum;
        }
        currentTerm = `${termMatch[1]} / ${termMatch[2]}`;
        termsSet.add(currentTerm);
        continue;
      }

      // Tablo başlığı
      if (/Ders\s+Kodu/i.test(text) && /Akts/i.test(text)) {
        flushPending();
        currentBounds = buildOysBounds(line);
        if (currentTerm) {
          pending = {
            term: currentTerm,
            bounds: currentBounds,
            anchors: [],
            nameFragments: [],
          };
        }
        continue;
      }

      // Yarıyıl özet satırı
      if (/^Yarıyıl\s+Kredi/i.test(text)) {
        flushPending();
        continue;
      }

      // Toplam özet satırı (hem üst bilgi hem dönem sonu)
      const totalMatch = text.match(
        /Toplam\s+Kredi\s*:\s*([\d.,]+).*Toplam\s+Akts\s*:\s*([\d.,]+).*AGNO\s*:\s*([\d.,]+)/i,
      );
      if (totalMatch) {
        flushPending();
        const totalUk = parseNum(totalMatch[1]);
        const totalEcts = parseNum(totalMatch[2]);
        const gpa = parseNum(totalMatch[3]);
        // Son görülen özet değeri al (en alttaki nihai özet)
        if (totalUk !== null) metadata.reportedSummary.totalUk = totalUk;
        if (totalEcts !== null) metadata.reportedSummary.totalEcts = totalEcts;
        if (gpa !== null) metadata.reportedSummary.gpa = gpa;
        continue;
      }

      // Aktif dönem tablosu içindeki satırlar
      if (currentTerm && currentBounds) {
        if (!pending) {
          pending = {
            term: currentTerm,
            bounds: currentBounds,
            anchors: [],
            nameFragments: [],
          };
        }

        const b = currentBounds;
        const codeToks: string[] = [];
        const nameToks: string[] = [];
        const gradeToks: string[] = [];
        const ukToks: string[] = [];
        const ectsToks: string[] = [];
        const statusToks: string[] = [];

        for (const tok of toSafeArray(line)) {
          const x = tok.x0;
          if (x < b.codeMax) codeToks.push(tok.text);
          else if (x < b.nameMax) nameToks.push(tok.text);
          else if (x < b.gradeMax) gradeToks.push(tok.text);
          else if (x < b.ukMax) ukToks.push(tok.text);
          else if (x < b.ectsMax) ectsToks.push(tok.text);
          else if (x < b.statusMax) statusToks.push(tok.text);
        }

        const codeStr = codeToks.join("").trim();
        const ukStr = ukToks.join("").trim();
        const ectsStr = ectsToks.join("").trim();
        const statusStr = statusToks.join("").trim();
        const gradeStr = gradeToks.join("").trim();
        const rowTop = line[0].top;

        // Çapa satırı: geçerli ders kodu VEYA kredi+akts+Zor/Seç taşıyan satır
        if (
          (codeStr && COURSE_CODE_RE.test(codeStr)) ||
          (parseNum(ukStr) !== null && parseNum(ectsStr) !== null && /^(Var|Yok)$/i.test(statusStr))
        ) {
          const hasLatestIcon = latestIcons.some((ic) => Math.abs(ic.top - rowTop) <= 10);
          if (!codeStr || !COURSE_CODE_RE.test(codeStr)) {
            unparsedLines.push({
              page: page.pageNumber,
              text,
              reason: "Ders kodu okunamadı.",
            });
            continue;
          }
          pending.anchors.push({
            top: rowTop,
            code: codeStr,
            gradeRaw: gradeStr,
            ukRaw: ukStr,
            ectsRaw: ectsStr,
            statusRaw: statusStr,
            inlineName: nameToks,
            hasLatestIcon,
          });
          continue;
        }

        // Yalnızca ders adı parçası
        if (nameToks.length > 0 && !codeStr && !ukStr && !ectsStr && !gradeStr && !statusStr) {
          pending.nameFragments.push({ top: rowTop, text: nameToks.join(" ") });
          continue;
        }

        // Boşluksuz/çok parçalı sayfa sonu gürültüsü hariç tanınmayan satır
        if (text.length > 1) {
          unparsedLines.push({
            page: page.pageNumber,
            text,
            reason: "ÖYS satır formatıyla eşleşmedi.",
          });
        }
      }
    }

    flushPending();
  }

  return buildTranscriptResult("oys", metadata, courses, prepCourseCount, unparsedLines, [...termsSet]);
}

function buildTranscriptResult(
  format: "edevlet" | "oys",
  metadata: TranscriptMetadata,
  courses: CourseRecord[],
  prepCourseCount: number,
  unparsedLines: Array<{ page: number; text: string; reason: string }>,
  terms: string[],
): TranscriptData {
  const warnings: ParseWarning[] = [];

  if (prepCourseCount > 0) {
    warnings.push({
      type: "prep_excluded",
      message: `${prepCourseCount} hazırlık (PREP) dersi AKTS ve AGNO hesabından hariç tutuldu.`,
    });
  }

  if (metadata.detectedCreditMode === null) {
    warnings.push({
      type: "missing_credit_mode",
      message: "Belgede kredi türü (UK/AKTS) belirtilmediği için varsayılan olarak UK seçildi.",
    });
  }

  const estimatedCount = courses.filter((c) => !c.isPrep && c.languageSource === "estimated").length;
  if (estimatedCount > 0) {
    warnings.push({
      type: "estimated_language",
      message: `${estimatedCount} dersin öğretim dili tahmin edildi; İngilizce sekmesinden kontrol edip düzeltebilirsiniz.`,
    });
  }

  const unknownCount = courses.filter((c) => !c.isPrep && c.language === "UNKNOWN").length;
  if (unknownCount > 0) {
    warnings.push({
      type: "unknown_language",
      message: `${unknownCount} dersin öğretim dili belirlenemedi ("Bilinmiyor" olarak işaretlendi).`,
    });
  }

  if (unparsedLines.length > 0) {
    warnings.push({
      type: "unparsed_line",
      message: `${unparsedLines.length} satır otomatik okunamadı ve aşağıda listelendi.`,
    });
  }

  metadata.termCount = terms.length;
  const lastTerm = terms.length > 0 ? terms[terms.length - 1] : null;

  return {
    format,
    isDemo: false,
    metadata,
    courses,
    prepCourseCount,
    unparsedLines,
    warnings,
    terms,
    lastTerm,
  };
}

export function parseTranscriptPages(
  pages: ExtractedPage[],
  curriculumCourses: CurriculumCourse[] = [],
): TranscriptData {
  const safePages = toSafeArray(pages);
  const format = detectFormat(safePages);
  if (format === "unknown") {
    throw new Error(
      "Desteklenmeyen PDF formatı. Yalnızca e-Devlet/YÖK Not Döküm Belgesi ve İÜ ÖYS Not Kartı desteklenir.",
    );
  }

  const curriculumMap = new Map<string, CurriculumCourse>();
  for (const c of toSafeArray(curriculumCourses)) {
    curriculumMap.set(normalizeCourseCode(c.code), c);
  }

  if (format === "edevlet") {
    return parseEdevletTranscript(safePages, curriculumMap);
  }
  return parseOysTranscript(safePages, curriculumMap);
}
