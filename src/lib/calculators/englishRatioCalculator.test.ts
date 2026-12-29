import { describe, expect, it } from "vitest";
import { computeEnglishRatio, projectEnglishRatioWithPlanned } from "./englishRatioCalculator";
import type { CourseRecord } from "@/types/transcript";
import type { PlannedCourseEntry } from "@/types/simulation";

function mkCourse(overrides: Partial<CourseRecord>): CourseRecord {
  return {
    id: overrides.id ?? `${overrides.code}-${overrides.termOrder ?? 1}`,
    code: overrides.code ?? "MOBG1001",
    normalizedCode: overrides.code ?? "MOBG1001",
    name: overrides.name ?? "Ders",
    term: overrides.term ?? "2024-2025 / Güz",
    termOrder: overrides.termOrder ?? 20241,
    termType: overrides.termType ?? "Güz",
    status: overrides.status ?? "Z",
    language: overrides.language ?? "TR",
    languageSource: "transcript",
    isPoolCourse: overrides.isPoolCourse ?? false,
    isCommonUniversityCourse: overrides.isCommonUniversityCourse ?? false,
    uk: overrides.uk ?? 3,
    ects: overrides.ects ?? 5,
    grade: overrides.grade ?? "BB",
    progressStatus: overrides.progressStatus ?? "completed",
    rawGrade: overrides.rawGrade ?? "BB",
    isPrep: overrides.isPrep ?? false,
    excludedFromGpa: overrides.excludedFromGpa ?? false,
  };
}

describe("englishRatioCalculator", () => {
  it("MBG için öğrenci 250 AKTS altında olsa da hedefi 75 AKTS gösterir", () => {
    const courses = [
      mkCourse({ code: "M1", language: "EN", uk: 4, ects: 30 }),
      mkCourse({ code: "M2", language: "TR", uk: 6, ects: 70 }),
    ];
    const res = computeEnglishRatio(courses, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: false,
      excludeCommonUniversityCourses: false,
      entryCohort: "2021_plus",
    });
    expect(res.targetEnglishEcts).toBe(75);
    expect(res.remainingEnglishEcts).toBe(45);
    expect(res.englishEctsRatio).toBe(30);
    expect(res.englishUkRatio).toBe(40);
    expect(res.meetsTarget).toBe(false);
    expect(res.isNonOfficialFilterActive).toBe(false);
  });

  it("toplam AKTS 250'yi aşarsa hedefi ceil(toplam * 0.30) yapar", () => {
    const courses = [
      mkCourse({ code: "M1", language: "EN", ects: 80 }),
      mkCourse({ code: "M2", language: "TR", ects: 171 }), // toplam 251 -> ceil(75.3) = 76
    ];
    const res = computeEnglishRatio(courses, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: false,
      excludeCommonUniversityCourses: false,
      entryCohort: "2021_plus",
    });
    expect(res.targetEnglishEcts).toBe(76);
    expect(res.remainingEnglishEcts).toBe(0);
    expect(res.meetsTarget).toBe(true);
  });

  it("havuz/ortak İngilizce anahtarı açıkken İngilizce havuz dersini Türkçe gibi toplamda tutar", () => {
    const courses = [
      mkCourse({ code: "PHYSHVZ1", language: "EN", isPoolCourse: true, uk: 2, ects: 3 }),
      mkCourse({ code: "MOBG2095", language: "EN", uk: 3, ects: 7 }),
      mkCourse({ code: "MOBG1127", language: "TR", uk: 3, ects: 10 }),
    ];
    const res = computeEnglishRatio(courses, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: true,
      excludeCommonUniversityCourses: false,
      entryCohort: "2021_plus",
    });
    expect(res.englishEcts).toBe(7);
    expect(res.totalEcts).toBe(20);
    expect(res.isNonOfficialFilterActive).toBe(true);
  });

  it("FOYD derslerini 1. anahtar açıkken Türkçe sayar, 2. anahtar açıkken hesaptan çıkarmaz", () => {
    const courses = [
      mkCourse({ code: "FOYD0001", language: "EN", isPoolCourse: false, uk: 2, ects: 2 }),
      mkCourse({ code: "ODAI0001", language: "TR", isCommonUniversityCourse: true, uk: 2, ects: 2 }),
      mkCourse({ code: "MOBG2095", language: "EN", uk: 3, ects: 7 }),
      mkCourse({ code: "MOBG1127", language: "TR", uk: 3, ects: 9 }),
    ];

    const switch1 = computeEnglishRatio(courses, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: true,
      excludeCommonUniversityCourses: false,
      entryCohort: "2021_plus",
    });
    expect(switch1.englishEcts).toBe(7);
    expect(switch1.totalEcts).toBe(20);

    const switch2 = computeEnglishRatio(courses, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: false,
      excludeCommonUniversityCourses: true,
      entryCohort: "2021_plus",
    });
    expect(switch2.englishEcts).toBe(9);
    expect(switch2.totalEcts).toBe(18);
    expect(switch2.excludedCommonCount).toBe(1);
  });

  it("ortak/üniversite derslerini hariç tutma anahtarı ODAI/ODTD/ODGS/ODED/PHYSHVZ1 derslerini çıkarır", () => {
    const courses = [
      mkCourse({ code: "ODAI0001", language: "TR", isCommonUniversityCourse: true, uk: 2, ects: 2 }),
      mkCourse({ code: "ODTD0001", language: "TR", isCommonUniversityCourse: true, uk: 2, ects: 2 }),
      mkCourse({ code: "PHYSHVZ1", language: "EN", isCommonUniversityCourse: true, uk: 2, ects: 3 }),
      mkCourse({ code: "MOBG3101", language: "EN", uk: 4, ects: 8 }),
      mkCourse({ code: "MOBG1127", language: "TR", uk: 3, ects: 12 }),
    ];
    const res = computeEnglishRatio(courses, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: false,
      excludeCommonUniversityCourses: true,
      entryCohort: "2021_plus",
    });
    expect(res.totalEcts).toBe(20);
    expect(res.englishEcts).toBe(8);
    expect(res.excludedCommonCount).toBe(3);
  });

  it("giriş yılına göre havuz dersi hedefini 2 (2021+) veya 1 (2017-2020) olarak ayarlar", () => {
    const courses = [
      mkCourse({ code: "ASUB1234", isPoolCourse: true, termType: "Güz", language: "EN", ects: 3 }),
    ];
    const r2021 = computeEnglishRatio(courses, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: false,
      excludeCommonUniversityCourses: false,
      entryCohort: "2021_plus",
    });
    const r2019 = computeEnglishRatio(courses, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: false,
      excludeCommonUniversityCourses: false,
      entryCohort: "2017_2020",
    });
    expect(r2021.poolProgress.requiredCount).toBe(2);
    expect(r2021.poolProgress.takenCount).toBe(1);
    expect(r2021.poolProgress.hasFallPool).toBe(true);
    expect(r2021.poolProgress.hasSpringPool).toBe(false);
    expect(r2019.poolProgress.requiredCount).toBe(1);
  });

  it("FF/FD ve PREP derslerini İngilizce AKTS hesabından hariç tutar, dönem projeksiyonu üretir", () => {
    const courses = [
      mkCourse({ code: "PREP0001", isPrep: true, language: "EN", ects: 30 }),
      mkCourse({ code: "FAIL1", language: "EN", ects: 8, grade: "FF", progressStatus: "failed" }),
      mkCourse({ code: "OK1", language: "EN", ects: 10 }),
      mkCourse({ code: "OK2", language: "TR", ects: 30 }),
    ];
    const planned: PlannedCourseEntry[] = [
      {
        id: "p1",
        code: "NEW1",
        name: "Sample",
        uk: 4,
        ects: 10,
        status: "Z",
        language: "EN",
        isPoolCourse: false,
        isRepeat: false,
        source: "curriculum",
        targetGrade: null,
        gradeConfirmed: false,
        gradingSystem: "relative",
        finalMinScore: 40,
        components: [],
        targetScoreForNeededFinal: 60,
      },
    ];
    const proj = projectEnglishRatioWithPlanned(courses, planned, {
      graduationEctsTarget: 250,
      minEnglishEctsTarget: 75,
      excludePoolEnglishAsTurkish: false,
      excludeCommonUniversityCourses: false,
      entryCohort: "2021_plus",
    });
    expect(proj.current.englishEctsRatio).toBe(25);
    expect(proj.projected.englishEctsRatio).toBe(40);
    expect(proj.ectsRatioDelta).toBe(15);
  });
});
