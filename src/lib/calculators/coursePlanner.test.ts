import { describe, expect, it } from "vitest";
import {
  buildEnglishCourseOptions,
  inferUpcomingStartSemester,
} from "./coursePlanner";
import type { CurriculumCourse } from "@/types/curriculum";
import type { CourseRecord, TranscriptData } from "@/types/transcript";

function makeCourseRecord(overrides: Partial<CourseRecord>): CourseRecord {
  const code = overrides.code ?? "MOBG1001";
  return {
    id: overrides.id ?? `${code}-${overrides.termOrder ?? 1}`,
    code,
    normalizedCode: code,
    name: overrides.name ?? "Ders",
    term: overrides.term ?? "2023-2024 / Güz",
    termOrder: overrides.termOrder ?? 20231,
    termType: overrides.termType ?? "Güz",
    status: overrides.status ?? "Z",
    language: overrides.language ?? "TR",
    languageSource: "transcript",
    isPoolCourse: false,
    isCommonUniversityCourse: false,
    uk: overrides.uk ?? 3,
    ects: overrides.ects ?? 5,
    grade: overrides.grade === undefined ? "BB" : overrides.grade,
    progressStatus: overrides.progressStatus ?? "completed",
    rawGrade: overrides.rawGrade ?? "BB",
    isPrep: overrides.isPrep ?? false,
    excludedFromGpa: false,
  };
}

function makeCurriculumCourse(overrides: Partial<CurriculumCourse>): CurriculumCourse {
  return {
    code: overrides.code ?? "MOBG4136",
    name: overrides.name ?? "Course",
    semester: overrides.semester ?? 7,
    termType: overrides.termType ?? (overrides.semester && overrides.semester % 2 === 0 ? "Bahar" : "Güz"),
    status: overrides.status ?? "S",
    electiveGroup: overrides.electiveGroup ?? "Bölüm Seçmeli",
    t: 2,
    u: 0,
    l: 0,
    uk: overrides.uk ?? 2,
    ects: overrides.ects ?? 5,
    language: overrides.language ?? "EN",
    languageSource: "estimated",
    isPoolCourse: overrides.isPoolCourse ?? false,
    excludedForMbg: overrides.excludedForMbg ?? false,
  };
}

function makeTranscript(courses: CourseRecord[], classAndTerm: string | null = null): TranscriptData {
  return {
    format: "oys",
    isDemo: false,
    metadata: {
      programName: "MBG",
      faculty: "Fen",
      instructionLanguage: "İngilizce (%30)",
      classAndTerm,
      detectedCreditMode: "UK",
      entryYear: 2023,
      termCount: 0,
      reportedSummary: { gpa: null, totalUk: null, totalEcts: null },
    },
    courses,
    prepCourseCount: 0,
    unparsedLines: [],
    warnings: [],
    terms: [],
    lastTerm: null,
  };
}

describe("coursePlanner", () => {
  it("3. sınıfı bitirmiş (6 dönem tamamlamış) öğrenci için 7. yarıyıldan başlatır", () => {
    const transcript = makeTranscript([
      makeCourseRecord({ term: "2023-2024 / Güz", termType: "Güz", termOrder: 20231 }),
      makeCourseRecord({ term: "2023-2024 / Bahar", termType: "Bahar", termOrder: 20232 }),
      makeCourseRecord({ term: "2024-2025 / Güz", termType: "Güz", termOrder: 20241 }),
      makeCourseRecord({ term: "2024-2025 / Bahar", termType: "Bahar", termOrder: 20242 }),
      makeCourseRecord({ term: "2025-2026 / Güz", termType: "Güz", termOrder: 20251 }),
      makeCourseRecord({ term: "2025-2026 / Bahar", termType: "Bahar", termOrder: 20252 }),
    ]);

    expect(inferUpcomingStartSemester(transcript)).toBe(7);
  });

  it("hazırlık ve devam eden dönemi tamamlanmış dönem sayısına katmaz", () => {
    const transcript = makeTranscript([
      makeCourseRecord({ isPrep: true, term: "2022-2023 / Hazırlık", termType: "Diğer" }),
      makeCourseRecord({ term: "2023-2024 / Güz", termType: "Güz" }),
      makeCourseRecord({ term: "2023-2024 / Bahar", termType: "Bahar" }),
      makeCourseRecord({ term: "2024-2025 / Güz", termType: "Güz", progressStatus: "in_progress", grade: null }),
    ]);

    expect(inferUpcomingStartSemester(transcript)).toBe(3);
  });

  it("sadece MOBG kodlu, alınmamış ve gelecek tüm dönemlerdeki İngilizce dersleri önerir", () => {
    const curriculum: CurriculumCourse[] = [
      makeCurriculumCourse({ code: "FOYD0001", semester: 1, status: "Z", ects: 2 }),
      makeCurriculumCourse({ code: "MOBG1098", semester: 1, status: "S", ects: 3 }),
      makeCurriculumCourse({ code: "ASUB1234", semester: 7, status: "S", ects: 3 }),
      makeCurriculumCourse({ code: "MOBG4136", semester: 7, status: "Z", ects: 8 }),
      makeCurriculumCourse({ code: "MOBG2145", semester: 7, status: "S", ects: 4 }),
      makeCurriculumCourse({ code: "MOBG4141", semester: 8, status: "Z", ects: 7 }),
      makeCurriculumCourse({ code: "MOBG4125", semester: 8, status: "S", ects: 5 }),
      makeCurriculumCourse({ code: "MOBG4135", semester: 8, status: "S", ects: 5 }),
    ];

    const existing: CourseRecord[] = [
      makeCourseRecord({ code: "MOBG4136", grade: "AA", progressStatus: "completed" }),
      makeCourseRecord({ code: "MOBG4125", grade: null, progressStatus: "in_progress" }),
    ];

    const result = buildEnglishCourseOptions(curriculum, existing, 12, {
      fromSemester: 7,
      codePrefix: "MOBG",
    });

    // 1. sınıf MOBG1098, MOBG dışı ASUB1234, geçilen MOBG4136 ve devam eden MOBG4125 hariç tutulmalı
    expect(result.availableEnglishCourses.map((c) => c.code)).toEqual([
      "MOBG2145",
      "MOBG4141",
      "MOBG4135",
    ]);

    // 7. ve 8. yarıyıl birlikte değerlendirilip 12 AKTS hedefi kapatılmalı (7 + 5 = 12)
    expect(result.coversRemaining).toBe(true);
    expect(result.suggestedEctsTotal).toBe(12);
    expect(result.suggestedCombination.map((c) => c.code)).toEqual(["MOBG4141", "MOBG4135"]);

    // Zorunlu MOBG4141 (7 AKTS) düşüldüğünde seçmelilerden en az 5 AKTS (en az 1 seçmeli ders) gerekir
    expect(result.compulsoryEnglishEcts).toBe(7);
    expect(result.electiveEnglishEctsNeeded).toBe(5);
    expect(result.minElectiveCoursesNeeded).toBe(1);
    expect(result.electivesCoverRemaining).toBe(true);
  });

  it("kalan seçmeliler hedefi kapatmaya yetmiyorsa açığı hesaplar", () => {
    const curriculum: CurriculumCourse[] = [
      makeCurriculumCourse({ code: "MOBG4141", semester: 8, status: "Z", ects: 7 }),
      makeCurriculumCourse({ code: "MOBG4135", semester: 8, status: "S", ects: 5 }),
    ];

    const result = buildEnglishCourseOptions(curriculum, [], 20, {
      fromSemester: 8,
      codePrefix: "MOBG",
    });

    expect(result.compulsoryEnglishEcts).toBe(7);
    expect(result.electiveEnglishEctsNeeded).toBe(13);
    expect(result.minElectiveCoursesNeeded).toBe(1);
    expect(result.electivesCoverRemaining).toBe(false);
    expect(result.electiveShortfallEcts).toBe(8);
  });
});
