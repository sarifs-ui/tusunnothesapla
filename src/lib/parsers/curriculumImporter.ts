import { estimateLanguageFromTitle, normalizeCourseCode } from "@/lib/constants/iuRules";
import type { CurriculumCourse, CurriculumData } from "@/types/curriculum";
import type { CourseLanguage, CourseStatus } from "@/types/transcript";

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseLocaleNumber(raw: string): number {
  const cleaned = raw.replace(/\s+/g, "").replace(",", ".");
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : NaN;
}

function normalizeHeader(h: string): string {
  return h
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/İ/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9/]/g, "");
}

function parseLanguage(raw: string, title: string): { language: CourseLanguage; source: "manual" | "estimated" } {
  const v = raw.trim().toLowerCase();
  if (["en", "ing", "ingilizce", "english"].includes(v)) {
    return { language: "EN", source: "manual" };
  }
  if (["tr", "turkce", "türkçe", "turkish"].includes(v)) {
    return { language: "TR", source: "manual" };
  }
  return { language: estimateLanguageFromTitle(title), source: "estimated" };
}

export interface ImportCurriculumResult {
  curriculum: CurriculumData | null;
  errors: string[];
}

/**
 * CSV şablon sütunları:
 * kod, ad, yarıyıl, Z/S, seçmeli grubu, UK, AKTS, dil
 */
export function parseImportedCurriculum(fileName: string, content: string): ImportCurriculumResult {
  const trimmed = content.trim();
  if (!trimmed) {
    return { curriculum: null, errors: ["Dosya boş."] };
  }

  if (fileName.toLowerCase().endsWith(".json") || trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed) as Partial<CurriculumData> | CurriculumCourse[];
      if (Array.isArray(parsed)) {
        const courses = parsed.filter((c) => c && c.code && c.name);
        if (courses.length === 0) {
          return { curriculum: null, errors: ["JSON dizisinde geçerli ders bulunamadı."] };
        }
        return {
          curriculum: {
            id: `imported-${Date.now()}`,
            programName: fileName.replace(/\.json$/i, ""),
            faculty: "İçe Aktarılan",
            academicYear: "-",
            source: "imported",
            sourceLabel: `İçe aktarılan JSON (${fileName})`,
            graduationEcts: 240,
            baseCurriculumEcts: 240,
            poolEcts: 0,
            englishRatioRequired: 0.3,
            englishEctsTarget: 72,
            languageNotice: "İçe aktarılan dosyadaki dil değerleri esas alınır; boşsa tahmin olarak işaretlenir.",
            poolRules: {
              cohort2021AndAfter: { requiredCount: 0, requiredEcts: 0, description: "Özel havuz kuralı tanımlı değil." },
              cohort2017To2020: { requiredCount: 0, requiredEcts: 0, description: "Özel havuz kuralı tanımlı değil." },
              documentDiscrepancyNote: "",
            },
            semesterTargets: {},
            courses,
          },
          errors: [],
        };
      }

      if (!Array.isArray(parsed.courses) || parsed.courses.length === 0) {
        return { curriculum: null, errors: ["JSON nesnesinde 'courses' dizisi bulunamadı veya boş."] };
      }

      const gradEcts = Number(parsed.graduationEcts) || 240;
      const ratio = Number(parsed.englishRatioRequired) || 0.3;
      return {
        curriculum: {
          id: parsed.id || `imported-${Date.now()}`,
          programName: parsed.programName || fileName.replace(/\.json$/i, ""),
          faculty: parsed.faculty || "İçe Aktarılan",
          academicYear: parsed.academicYear || "-",
          source: "imported",
          sourceLabel: `İçe aktarılan JSON (${fileName})`,
          graduationEcts: gradEcts,
          baseCurriculumEcts: Number(parsed.baseCurriculumEcts) || gradEcts,
          poolEcts: Number(parsed.poolEcts) || 0,
          englishRatioRequired: ratio,
          englishEctsTarget: Number(parsed.englishEctsTarget) || Math.ceil(gradEcts * ratio),
          languageNotice: parsed.languageNotice || "İçe aktarılan müfredattaki dil değerleri kullanılmaktadır.",
          poolRules: parsed.poolRules || {
            cohort2021AndAfter: { requiredCount: 0, requiredEcts: 0, description: "Tanımlı değil." },
            cohort2017To2020: { requiredCount: 0, requiredEcts: 0, description: "Tanımlı değil." },
            documentDiscrepancyNote: "",
          },
          semesterTargets: parsed.semesterTargets || {},
          courses: parsed.courses,
        },
        errors: [],
      };
    } catch {
      return { curriculum: null, errors: ["JSON sözdizimi okunamadı."] };
    }
  }

  // CSV ayrıştırma (hem ',' hem ';' ayraç desteklenir)
  const lines = trimmed
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { curriculum: null, errors: ["CSV dosyasında başlık ve en az bir ders satırı olmalıdır."] };
  }

  const first = lines[0];
  const delimiter = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const headers = parseCsvLine(first, delimiter).map(normalizeHeader);

  const findCol = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));
  const iCode = findCol(["kod", "derskodu", "code"]);
  const iName = findCol(["ad", "dersadi", "name"]);
  const iSem = findCol(["yariyil", "donem", "semester"]);
  const iStatus = findCol(["z/s", "zs", "statu", "tur", "status"]);
  const iGroup = findCol(["secmeligrubu", "grup", "electivegroup"]);
  const iUk = findCol(["uk", "kredi", "ulusalkredi"]);
  const iEcts = findCol(["akts", "ects"]);
  const iLang = findCol(["dil", "ogretimdili", "language"]);

  const errors: string[] = [];
  if (iCode < 0 || iName < 0 || iEcts < 0) {
    return {
      curriculum: null,
      errors: ["CSV başlıklarında en az 'kod', 'ad' ve 'AKTS' sütunları bulunmalıdır."],
    };
  }

  const courses: CurriculumCourse[] = [];
  for (let rowIdx = 1; rowIdx < lines.length; rowIdx++) {
    const cols = parseCsvLine(lines[rowIdx], delimiter);
    const code = normalizeCourseCode(cols[iCode] ?? "");
    const name = (cols[iName] ?? "").trim();
    const ects = parseLocaleNumber(cols[iEcts] ?? "");
    if (!code || !name || !Number.isFinite(ects)) {
      errors.push(`Satır ${rowIdx + 1} okunamadı: "${lines[rowIdx]}"`);
      continue;
    }

    const semRaw = iSem >= 0 ? parseInt(cols[iSem] ?? "1", 10) : 1;
    const semester = Number.isFinite(semRaw) && semRaw >= 1 && semRaw <= 8 ? semRaw : 1;
    const rawStatus = iStatus >= 0 ? (cols[iStatus] ?? "S").trim().toUpperCase() : "S";
    const status: CourseStatus = rawStatus.startsWith("Z") ? "Z" : "S";
    const electiveGroup = iGroup >= 0 && cols[iGroup]?.trim() ? cols[iGroup].trim() : status === "S" ? "Seçmeli" : null;
    const ukRaw = iUk >= 0 ? parseLocaleNumber(cols[iUk] ?? "") : 0;
    const uk = Number.isFinite(ukRaw) ? ukRaw : 0;
    const langInfo = iLang >= 0 ? parseLanguage(cols[iLang] ?? "", name) : { language: estimateLanguageFromTitle(name), source: "estimated" as const };
    const isPool = (electiveGroup ?? "").toLowerCase().includes("havuz");

    courses.push({
      code,
      name,
      semester,
      termType: semester % 2 === 1 ? "Güz" : "Bahar",
      status,
      electiveGroup,
      t: uk,
      u: 0,
      l: 0,
      uk,
      ects,
      language: langInfo.language,
      languageSource: langInfo.source,
      isPoolCourse: isPool,
    });
  }

  if (courses.length === 0) {
    return { curriculum: null, errors: errors.length > 0 ? errors : ["Geçerli ders satırı bulunamadı."] };
  }

  return {
    curriculum: {
      id: `imported-${Date.now()}`,
      programName: fileName.replace(/\.csv$/i, ""),
      faculty: "İçe Aktarılan",
      academicYear: "-",
      source: "imported",
      sourceLabel: `İçe aktarılan CSV (${fileName})`,
      graduationEcts: 240,
      baseCurriculumEcts: 240,
      poolEcts: 0,
      englishRatioRequired: 0.3,
      englishEctsTarget: 72,
      languageNotice: "Boş bırakılan dil sütunları ders adından tahmin olarak işaretlenir.",
      poolRules: {
        cohort2021AndAfter: { requiredCount: 0, requiredEcts: 0, description: "Özel havuz kuralı tanımlı değil." },
        cohort2017To2020: { requiredCount: 0, requiredEcts: 0, description: "Özel havuz kuralı tanımlı değil." },
        documentDiscrepancyNote: "",
      },
      semesterTargets: {},
      courses,
    },
    errors,
  };
}
