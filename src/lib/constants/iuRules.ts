import type { GradeLetter } from "@/types/transcript";

/**
 * İstanbul Üniversitesi Ön Lisans ve Lisans Eğitim ve Öğretim Yönetmeliği
 * (Resmî Gazete: 28 Eylül 2025, Sayı: 33031) Madde 21(7)
 */
export const GRADE_POINTS: Record<Exclude<GradeLetter, "G" | "M" | "MF">, number> = {
  AA: 4.0,
  BA: 3.5,
  BB: 3.0,
  CB: 2.5,
  CC: 2.0,
  DC: 1.5,
  DD: 1.0,
  FD: 0.0,
  FF: 0.0,
};

export const ALL_GPA_GRADES: Array<Exclude<GradeLetter, "G" | "M" | "MF">> = [
  "AA",
  "BA",
  "BB",
  "CB",
  "CC",
  "DC",
  "DD",
  "FD",
  "FF",
];

export const NON_GPA_PASS_GRADES: ReadonlyArray<GradeLetter> = ["G", "M", "MF"];
export const FAIL_GRADES: ReadonlyArray<GradeLetter> = ["FF", "FD"];
export const CONDITIONAL_GRADES: ReadonlyArray<GradeLetter> = ["DC", "DD"];

/**
 * Mutlak Değerlendirme Sistemi (MDS) - Tablo 1
 * (RG 28.09.2025/33031 Madde 21(7) ve Ölçme ve Değerlendirme Esasları Madde 12)
 */
export const ABSOLUTE_GRADE_RANGES: ReadonlyArray<{
  grade: Exclude<GradeLetter, "G" | "M" | "MF" | "FD">;
  min: number;
  max: number;
}> = [
  { grade: "AA", min: 88, max: 100 },
  { grade: "BA", min: 80, max: 87 },
  { grade: "BB", min: 73, max: 79 },
  { grade: "CB", min: 66, max: 72 },
  { grade: "CC", min: 60, max: 65 },
  { grade: "DC", min: 55, max: 59 },
  { grade: "DD", min: 50, max: 54 },
  { grade: "FF", min: 0, max: 49 },
];

/**
 * Bağıl Değerlendirme Sistemi (BDS) - Tablo 2 (Sabit Aralıklar)
 * (Ölçme ve Değerlendirme Esasları Madde 14 Tablo 2; sol kapalı [min, sağ açık max))
 * Not: Sınıf ortalaması (mu) ve standart sapma (sigma) bilinmeden yalnızca referans tahmin için kullanılır.
 */
export const RELATIVE_STATIC_RANGES: ReadonlyArray<{
  grade: Exclude<GradeLetter, "G" | "M" | "MF" | "FD">;
  min: number;
  max: number;
  inclusiveMax?: boolean;
}> = [
  { grade: "AA", min: 80, max: 100, inclusiveMax: true },
  { grade: "BA", min: 71, max: 80 },
  { grade: "BB", min: 63, max: 71 },
  { grade: "CB", min: 55, max: 63 },
  { grade: "CC", min: 50, max: 55 },
  { grade: "DC", min: 45, max: 50 },
  { grade: "DD", min: 35, max: 45 },
  { grade: "FF", min: 0, max: 35 },
];

export const BDS_MIN_HBN = 35;
export const DEFAULT_FINAL_MIN_SCORE = 40; // BSAS: Madde 21(4) ve Esaslar Madde 9
export const FINAL_WEIGHT_MIN = 50; // Madde 20(4) ve Esaslar Madde 10
export const FINAL_WEIGHT_MAX = 70;
export const DEFAULT_MIDTERM_WEIGHT = 40;
export const DEFAULT_FINAL_WEIGHT = 60;

export const UNIVERSITY_COMMON_PREFIXES: ReadonlyArray<string> = [
  "ODAI",
  "ODTD",
  "ODGS",
  "ODED",
  "PHYSHVZ",
];

export const ENGLISH_POOL_PREFIXES: ReadonlyArray<string> = [
  "PHYSHVZ",
  "FOYD",
  "ASUB1234",
  "ASUB1235",
  "PHYH0001",
  "PHYH0002",
  "MOBG1287",
  "MOBG1288",
];

export function isGpaGrade(grade: GradeLetter | null): grade is Exclude<GradeLetter, "G" | "M" | "MF"> {
  return grade !== null && grade in GRADE_POINTS;
}

export function isPassGrade(grade: GradeLetter | null): boolean {
  if (grade === null) return false;
  return !FAIL_GRADES.includes(grade);
}

export function isNonGpaPassGrade(grade: GradeLetter | null): boolean {
  return grade !== null && NON_GPA_PASS_GRADES.includes(grade);
}

export function isConditionalGrade(grade: GradeLetter | null): boolean {
  return grade !== null && CONDITIONAL_GRADES.includes(grade);
}

export function isCommonUniversityCourseCode(normalizedCode: string): boolean {
  return UNIVERSITY_COMMON_PREFIXES.some((prefix) => normalizedCode.startsWith(prefix));
}

export function isEnglishPoolPrefixCode(normalizedCode: string): boolean {
  return ENGLISH_POOL_PREFIXES.some((prefix) => normalizedCode.startsWith(prefix));
}

export function normalizeCourseCode(code: string): string {
  return code.replace(/^\*/, "").replace(/\s+/g, "").toUpperCase();
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatTrNumber(value: number, decimals = 2): string {
  return value.toLocaleString("tr-TR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatTrCompact(value: number): string {
  if (Number.isInteger(value)) {
    return value.toLocaleString("tr-TR");
  }
  return value.toLocaleString("tr-TR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

export function estimateLanguageFromTitle(title: string): "EN" | "TR" | "UNKNOWN" {
  const clean = title.replace(/^\*/, "").trim();
  if (!clean) return "UNKNOWN";

  const normalized = clean.replace(/BİOLOGY/gi, "BIOLOGY");
  const trCharRe = /[çğıöşüÇĞİÖŞÜ]/;
  const trWordRe =
    /\b(GENEL|TEMEL|VE|İÇİN|BİYOLOJİ|BİYOLOJİSİ|KİMYA|FİZİK|MATEMATİK|TARİHİ|TÜRK|DİLİ|ATATÜRK|GÜZEL|SANATLAR|UYGULAMALARI|DÖNÜŞÜM|HİJYEN|ÇEVREMİZDEKİ|ENDÜSTRİ|ENDÜSTRİYEL|KÜRESELLEŞME|YAŞAM|ARAŞTIRMA|YAPAY|ZEKA|KANSER|KOZMİK|GÜNLÜK|BİYOETİK|MİKROBİYOLOJİ|MOLEKÜLER|GENETİK|GENETİĞİ|BİYOANALİTİK|SAĞLIĞI|GÜVENLİĞİ|DOKU|KÜLTÜRÜ|İNSAN|HAYVAN|KARİYER|PLANLAMA|ÖĞRETİM|EĞİTİM|EĞİTİME|EĞİTİMDE|BİLİM|FELSEFESİ|ORGANİK|BİYOKİMYA|EMBRİYOLOJİSİ|KROMOZOM|STAJ|DİJİTAL|SINIF|YÖNETİMİ|ÖZEL|ENSTRÜMENTAL|ANALİZ|HÜCRE|ENZİMOLOJİ|VİRÜS|BİTKİ|HUKUKU|YAŞLANMA|PREİMPLANTASYON|TANI|GÖNÜLLÜLÜK|ÇALIŞMALARI|REHBERLİK|ÖLÇME|DEĞERLENDİRME|BİYOTEKNOLOJİ|BİYOİSTATİSTİK|GELİŞİM|İMMÜNOGENETİK|ARKE|ADLİ|NÖROBİYOLOJİ|PSİKOLOJİSİ|MEMBRAN|MÜHENDİSLİĞİ|BİTİRME|TEZİ|EVRİM|KÖK|FERMENTASYON|KAYNAKLAR|KORUMA|STRES|GENOMİK|BİYOKOZMETİKLER|ÖĞRETMENLİK|UYGULAMASI|NUTRİGENOMİK|MAYA|ANTROPOLOJİ|SEKONDER|METABOLİTLER|GÜNCEL|KONULAR|ORGANİZMALAR|BİYOGÜVENLİK|UYGULAMALI|GİRİŞİMCİLİK|MİKROBİYOTA|HAZIRLIK|LAB|İNGİLİZCE|BEDEN|EĞİTİMİ|BİLGİSAYAR|PROGRAMLAMA|EKOLOJİ|TOKSİKOLOJİ|İMMÜNOLOJİ|ANATOMİ|FİZYOLOJİ|STATİSTİK|OLASILIK|DİFERANSİYEL|CEBİR)\b/i;

  const enWordRe =
    /\b(GENERAL|BASIC|AND|OF|IN|TO|FOR|THE|BIOLOGY|CHEMISTRY|PHYSICS|MATHEMATICS|CALCULUS|READING|TRANSLATION|SCIENCE|SCIENCES|INTRODUCTION|COMPUTER|PROGRAMMING|ASTRONOMY|ASTROPHYSICS|AROUND|INDUSTRY|TECHNOLOGY|INTERDISCIPLINARY|RESEARCH|DEVELOPMENT|LIFE|EVOLUTION|BIOCHEMISTRY|COMPUTING|MOLECULAR|GENETICS|CELL|METHODS|SCIENTIFIC|WRITING|TECHNIQUES|BIOINFORMATICS|RESISTANCE|BACTERIAL|PATHOGENS|PLANT|NANOBIOMATERIALS|EPIGENETICS|COMPUTATIONAL|ECOLOGY|BIOREMEDIATION|COMMUNICATION|FOOD|SAFETY|SECURITY|SEMINAR|PROTEOMICS|METABOLOMICS|CLINICAL|PRINCIPLES|FOUNDATIONS|ANALYSIS|LABORATORY|APPLIED|MODERN)\b/i;

  const hasTrChar = trCharRe.test(normalized);
  const hasTrWord = trWordRe.test(normalized);
  const hasEnWord = enWordRe.test(normalized);

  if (hasTrChar || (hasTrWord && !hasEnWord)) return "TR";
  if (hasEnWord && !hasTrWord) return "EN";
  if (hasEnWord && hasTrWord) return "UNKNOWN";
  return "UNKNOWN";
}
