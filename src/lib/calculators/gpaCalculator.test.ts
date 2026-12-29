import { describe, expect, it } from "vitest";
import { calculateGpa, simulateWithPlannedCourses } from "./gpaCalculator";
import type { CourseRecord } from "@/types/transcript";
import type { PlannedCourseEntry } from "@/types/simulation";

function mkCourse(overrides: Partial<CourseRecord>): CourseRecord {
  return {
    id: overrides.id ?? `${overrides.code}-${overrides.termOrder ?? 1}`,
    code: overrides.code ?? "TEST1001",
    normalizedCode: (overrides.code ?? "TEST1001").replace(/^\*/, ""),
    name: overrides.name ?? "Test Dersi",
    term: overrides.term ?? "2024-2025 / Güz",
    termOrder: overrides.termOrder ?? 20241,
    termType: overrides.termType ?? "Güz",
    status: overrides.status ?? "Z",
    language: overrides.language ?? "TR",
    languageSource: overrides.languageSource ?? "transcript",
    isPoolCourse: overrides.isPoolCourse ?? false,
    isCommonUniversityCourse: overrides.isCommonUniversityCourse ?? false,
    uk: overrides.uk ?? 3,
    ects: overrides.ects ?? 5,
    grade: overrides.grade ?? "BB",
    progressStatus: overrides.progressStatus ?? "completed",
    rawGrade: overrides.rawGrade ?? String(overrides.grade ?? "BB"),
    isPrep: overrides.isPrep ?? false,
    excludedFromGpa: overrides.excludedFromGpa ?? false,
    electiveReplaced: overrides.electiveReplaced ?? false,
  };
}

describe("gpaCalculator", () => {
  it("UK ve AKTS modunda farklı ağırlıklarla AGNO hesaplar", () => {
    const courses = [
      mkCourse({ code: "A101", uk: 4, ects: 4, grade: "AA" }), // 16 / 16
      mkCourse({ code: "B101", uk: 2, ects: 8, grade: "CC" }), // 4 / 16
    ];
    const ukRes = calculateGpa(courses, "UK");
    expect(ukRes.gpa).toBe(3.33); // 20 / 6
    expect(ukRes.totalGpaWeight).toBe(6);

    const ectsRes = calculateGpa(courses, "AKTS");
    expect(ectsRes.gpa).toBe(2.67); // (4*4 + 2*8) / (4+8) = 32 / 12 = 2.67
    expect(ectsRes.totalGpaWeight).toBe(12);
  });

  it("G, M, MF notlarını AGNO dışı fakat tamamlanan AKTS içi sayar", () => {
    const courses = [
      mkCourse({ code: "A101", uk: 3, ects: 5, grade: "BB" }), // 9 / 3 = 3.00
      mkCourse({ code: "G101", uk: 1, ects: 1, grade: "G" }),
      mkCourse({ code: "M101", uk: 2, ects: 3, grade: "M" }),
      mkCourse({ code: "MF101", uk: 2, ects: 4, grade: "MF" }),
    ];
    const res = calculateGpa(courses, "UK");
    expect(res.gpa).toBe(3.0);
    expect(res.totalGpaWeight).toBe(3);
    expect(res.completedEcts).toBe(13); // 5 + 1 + 3 + 4
    expect(res.totalEcts).toBe(13);
  });

  it("FF ve FD notlarını AGNO'ya 0.00 ile dahil eder, tamamlanan AKTS'ye dahil etmez", () => {
    const courses = [
      mkCourse({ code: "A101", uk: 3, ects: 6, grade: "AA" }),
      mkCourse({ code: "F101", uk: 3, ects: 6, grade: "FF", progressStatus: "failed" }),
      mkCourse({ code: "D101", uk: 2, ects: 4, grade: "FD", progressStatus: "failed" }),
    ];
    const res = calculateGpa(courses, "UK");
    expect(res.gpa).toBe(1.5); // 12 / 8
    expect(res.totalEcts).toBe(16);
    expect(res.completedEcts).toBe(6);
  });

  it("Madde 23: FF tekrarında yeni not geçerli olur, eski FF silinir", () => {
    const courses = [
      mkCourse({ code: "MAT101", termOrder: 20241, uk: 3, ects: 6, grade: "FF", progressStatus: "failed" }),
      mkCourse({ code: "MAT101", termOrder: 20242, uk: 3, ects: 6, grade: "BA", progressStatus: "completed" }),
    ];
    const res = calculateGpa(courses, "UK");
    expect(res.gpa).toBe(3.5);
    expect(res.totalGpaWeight).toBe(3);
    expect(res.completedEcts).toBe(6);
  });

  it("Madde 23(1)/(3): DD veya DC tekrarında FF gelirse önceki DD/DC notu korunur", () => {
    const courses = [
      mkCourse({ code: "KIM101", termOrder: 20241, uk: 3, ects: 5, grade: "DC" }),
      mkCourse({ code: "KIM101", termOrder: 20242, uk: 3, ects: 5, grade: "FF", progressStatus: "failed" }),
      mkCourse({ code: "FIZ101", termOrder: 20241, uk: 3, ects: 5, grade: "DD" }),
      mkCourse({ code: "FIZ101", termOrder: 20242, uk: 3, ects: 5, grade: "FF", progressStatus: "failed" }),
    ];
    const res = calculateGpa(courses, "UK");
    expect(res.gpa).toBe(1.25); // (1.5*3 + 1.0*3) / 6
    expect(res.totalGpaWeight).toBe(6);
    expect(res.completedEcts).toBe(10);
    expect(res.effectiveCourses.filter((c) => c.keptPreviousOnRepeatFail)).toHaveLength(2);
  });

  it("DD tekrarında daha yüksek not (BB) gelirse yeni not geçerli olur", () => {
    const courses = [
      mkCourse({ code: "BIO101", termOrder: 20241, uk: 4, ects: 6, grade: "DD" }),
      mkCourse({ code: "BIO101", termOrder: 20242, uk: 4, ects: 6, grade: "BB" }),
    ];
    const res = calculateGpa(courses, "UK");
    expect(res.gpa).toBe(3.0);
    expect(res.totalGpaWeight).toBe(4);
  });

  it("PREP ve * ön ekli (excludedFromGpa) dersleri AGNO dışı tutar", () => {
    const courses = [
      mkCourse({ code: "PREP0001", isPrep: true, ects: 30, uk: 0, grade: "G" }),
      mkCourse({ code: "*ESKI101", excludedFromGpa: true, ects: 5, uk: 3, grade: "FF" }),
      mkCourse({ code: "BIO101", ects: 6, uk: 3, grade: "BB" }),
    ];
    const res = calculateGpa(courses, "UK");
    expect(res.gpa).toBe(3.0);
    expect(res.totalEcts).toBe(6);
  });

  it("hızlı senaryo tablosu ve dönem sonu AGNO farkını hesaplar", () => {
    const existing = [mkCourse({ code: "A101", uk: 10, ects: 15, grade: "CC" })]; // 2.00
    const planned: PlannedCourseEntry[] = [
      {
        id: "p1",
        code: "B201",
        name: "Yeni Ders",
        uk: 10,
        ects: 15,
        status: "Z",
        language: "EN",
        isPoolCourse: false,
        isRepeat: false,
        source: "curriculum",
        targetGrade: "AA",
        gradeConfirmed: true,
        gradingSystem: "relative",
        finalMinScore: 40,
        components: [],
        targetScoreForNeededFinal: 60,
      },
    ];
    const sim = simulateWithPlannedCourses(existing, planned, "UK");
    expect(sim.baseline.gpa).toBe(2.0);
    expect(sim.projected.gpa).toBe(3.0);
    expect(sim.gpaDelta).toBe(1.0);
    expect(sim.scenarios.map((s) => s.newGpa)).toEqual([2.25, 2.5, 2.75, 3.0]);
  });
});
