import {
  GRADE_POINTS,
  isConditionalGrade,
  isGpaGrade,
  isPassGrade,
  normalizeCourseCode,
  round2,
} from "@/lib/constants/iuRules";
import type { CourseRecord, CreditMode, GradeLetter } from "@/types/transcript";
import type { PlannedCourseEntry } from "@/types/simulation";
import { toSafeArray } from "@/lib/utils";

export interface EffectiveCourse extends CourseRecord {
  isReplaced: boolean;
  keptPreviousOnRepeatFail: boolean;
  effectiveGrade: GradeLetter | null;
}

export interface TermAverage {
  term: string;
  termOrder: number;
  gpa: number;
  rawGpa: number;
  weight: number;
  uk: number;
  ects: number;
  courseCount: number;
}

export interface GpaSummary {
  creditMode: CreditMode;
  gpa: number;
  rawGpa: number;
  totalGpaWeight: number;
  totalGpaUk: number;
  weightedPointsSum: number;
  totalUk: number;
  completedUk: number;
  totalEcts: number;
  completedEcts: number;
  termAverages: TermAverage[];
  effectiveCourses: EffectiveCourse[];
}

export interface ScenarioRow {
  label: string;
  averagePoints: number;
  newGpa: number;
  delta: number;
}

export interface SimulationResult {
  baseline: GpaSummary;
  projected: GpaSummary;
  termAno: number;
  termWeight: number;
  gpaDelta: number;
  scenarios: ScenarioRow[];
}

function getCourseWeight(course: Pick<CourseRecord, "uk" | "ects">, creditMode: CreditMode): number {
  return creditMode === "AKTS" ? course.ects : course.uk;
}

/**
 * Tekrarlanan derslerde RG 28.09.2025/33031 Madde 23(1)/(3) ve Madde 16(8) kuralları:
 * - Aynı normalizedCode için denemeler kronolojik (termOrder) incelenir.
 * - Önceki geçerli not DD veya DC iken yeni denemede FF alınırsa, önceki DD/DC notu geçerli kalır.
 * - Önceki not FF/FD iken veya yeni not DD/DC/CC..AA ise yeni not eskisinin yerine geçer.
 * - excludedFromGpa (ör. * ön ekli veya seçmeli değiştirme), PREP veya in_progress dersler AGNO'ya girmez.
 */
export function resolveEffectiveCourses(courses: CourseRecord[]): EffectiveCourse[] {
  const sorted = [...toSafeArray(courses)].sort((a, b) => a.termOrder - b.termOrder);
  const effectiveByCode = new Map<string, number>(); // normalizedCode -> index in result
  const result: EffectiveCourse[] = [];

  for (const course of sorted) {
    const entry: EffectiveCourse = {
      ...course,
      isReplaced: false,
      keptPreviousOnRepeatFail: false,
      effectiveGrade: course.grade,
    };

    if (course.isPrep || course.progressStatus === "in_progress" || course.excludedFromGpa || course.electiveReplaced) {
      result.push(entry);
      continue;
    }

    const code = course.normalizedCode || normalizeCourseCode(course.code);
    const prevIdx = effectiveByCode.get(code);

    if (prevIdx === undefined) {
      effectiveByCode.set(code, result.length);
      result.push(entry);
      continue;
    }

    const prev = result[prevIdx];
    const prevGrade = prev.effectiveGrade;
    const nextGrade = course.grade;

    // Madde 23(1) ve 23(3) istisnası: DD veya DC tekrarında FF gelirse eski DD/DC notu korunur.
    if (isConditionalGrade(prevGrade) && nextGrade === "FF") {
      entry.isReplaced = true;
      entry.keptPreviousOnRepeatFail = true;
      result.push(entry);
      continue;
    }

    // Normal tekrar: önceki deneme değiştirilmiş sayılır, yeni deneme geçerli olur.
    prev.isReplaced = true;
    effectiveByCode.set(code, result.length);
    result.push(entry);
  }

  return result;
}

export function calculateGpa(courses: CourseRecord[], creditMode: CreditMode = "UK"): GpaSummary {
  const safeCourses = toSafeArray(courses);
  const effectiveCourses = resolveEffectiveCourses(safeCourses);

  let weightedPointsSum = 0;
  let totalGpaWeight = 0;
  let totalGpaUk = 0;
  let totalUk = 0;
  let completedUk = 0;
  let totalEcts = 0;
  let completedEcts = 0;

  // Dönem bazlı ANO (dönemde alınan tüm notlu, hariç tutulmayan dersler)
  const termBuckets = new Map<
    string,
    { termOrder: number; pts: number; weight: number; uk: number; ects: number; count: number }
  >();

  for (const course of safeCourses) {
    if (course.isPrep || course.progressStatus === "in_progress" || course.excludedFromGpa || course.electiveReplaced) {
      continue;
    }
    if (!termBuckets.has(course.term)) {
      termBuckets.set(course.term, {
        termOrder: course.termOrder,
        pts: 0,
        weight: 0,
        uk: 0,
        ects: 0,
        count: 0,
      });
    }
    const bucket = termBuckets.get(course.term)!;
    bucket.uk += course.uk;
    bucket.ects += course.ects;
    bucket.count += 1;

    if (isGpaGrade(course.grade)) {
      const w = getCourseWeight(course, creditMode);
      bucket.pts += GRADE_POINTS[course.grade] * w;
      bucket.weight += w;
    }
  }

  for (const course of effectiveCourses) {
    if (
      course.isPrep ||
      course.progressStatus === "in_progress" ||
      course.excludedFromGpa ||
      course.electiveReplaced ||
      course.isReplaced
    ) {
      continue;
    }

    const grade = course.effectiveGrade;
    if (!grade) continue;

    totalUk += course.uk;
    totalEcts += course.ects;

    if (isPassGrade(grade)) {
      completedUk += course.uk;
      completedEcts += course.ects;
    }

    if (isGpaGrade(grade)) {
      const w = getCourseWeight(course, creditMode);
      weightedPointsSum += GRADE_POINTS[grade] * w;
      totalGpaWeight += w;
      totalGpaUk += course.uk;
    }
  }

  const rawGpa = totalGpaWeight > 0 ? weightedPointsSum / totalGpaWeight : 0;
  const termAverages: TermAverage[] = [...termBuckets.entries()]
    .map(([term, b]) => {
      const raw = b.weight > 0 ? b.pts / b.weight : 0;
      return {
        term,
        termOrder: b.termOrder,
        gpa: round2(raw),
        rawGpa: raw,
        weight: round2(b.weight),
        uk: round2(b.uk),
        ects: round2(b.ects),
        courseCount: b.count,
      };
    })
    .sort((a, b) => a.termOrder - b.termOrder);

  return {
    creditMode,
    gpa: round2(rawGpa),
    rawGpa,
    totalGpaWeight: round2(totalGpaWeight),
    totalGpaUk: round2(totalGpaUk),
    weightedPointsSum: round2(weightedPointsSum),
    totalUk: round2(totalUk),
    completedUk: round2(completedUk),
    totalEcts: round2(totalEcts),
    completedEcts: round2(completedEcts),
    termAverages,
    effectiveCourses,
  };
}

function plannedToCourseRecord(entry: PlannedCourseEntry, termOrder: number): CourseRecord {
  const grade = entry.targetGrade;
  return {
    id: `sim:${entry.id}`,
    code: entry.code,
    normalizedCode: normalizeCourseCode(entry.code),
    name: entry.name,
    term: "Simülasyon",
    termOrder,
    termType: "Diğer",
    status: entry.status,
    language: entry.language,
    languageSource: "manual",
    isPoolCourse: entry.isPoolCourse,
    isCommonUniversityCourse: false,
    uk: entry.uk,
    ects: entry.ects,
    grade,
    progressStatus: grade ? (isPassGrade(grade) ? "completed" : "failed") : "in_progress",
    rawGrade: grade ?? "",
    isPrep: false,
    excludedFromGpa: false,
  };
}

export function simulateWithPlannedCourses(
  existingCourses: CourseRecord[],
  plannedCourses: PlannedCourseEntry[],
  creditMode: CreditMode = "UK",
): SimulationResult {
  const safeExisting = toSafeArray(existingCourses);
  const safePlanned = toSafeArray(plannedCourses);
  const baseline = calculateGpa(safeExisting, creditMode);
  const maxOrder = safeExisting.reduce((m, c) => Math.max(m, c.termOrder), 0);

  // Eğer simülasyon dersi transkriptte devam eden bir dersin karşılığıysa, çift kayıt olmasın
  const gradedPlanned = safePlanned.filter((p) => p.targetGrade !== null);
  const simRecords = gradedPlanned.map((p) => plannedToCourseRecord(p, maxOrder + 100));

  const projected = calculateGpa([...safeExisting, ...simRecords], creditMode);

  let termPts = 0;
  let termWeight = 0;
  for (const p of gradedPlanned) {
    if (isGpaGrade(p.targetGrade)) {
      const w = creditMode === "AKTS" ? p.ects : p.uk;
      termPts += GRADE_POINTS[p.targetGrade] * w;
      termWeight += w;
    }
  }
  const termAno = termWeight > 0 ? round2(termPts / termWeight) : 0;

  // Hızlı senaryo tablosu: tüm seçili (simüle edilebilir) dersler ortalama 2.50 / 3.00 / 3.50 / 4.00 alırsa
  const scenarioGrades: Array<{ label: string; grade: Exclude<GradeLetter, "G" | "M" | "MF">; pts: number }> = [
    { label: "2,50 (CB)", grade: "CB", pts: 2.5 },
    { label: "3,00 (BB)", grade: "BB", pts: 3.0 },
    { label: "3,50 (BA)", grade: "BA", pts: 3.5 },
    { label: "4,00 (AA)", grade: "AA", pts: 4.0 },
  ];

  const scenarios: ScenarioRow[] = scenarioGrades.map(({ label, grade, pts }) => {
    const hypothetical = safePlanned.map((p) => ({
      ...p,
      targetGrade: grade,
    }));
    const hypRecords = hypothetical.map((p) => plannedToCourseRecord(p, maxOrder + 100));
    const hypSummary = calculateGpa([...safeExisting, ...hypRecords], creditMode);
    return {
      label,
      averagePoints: pts,
      newGpa: hypSummary.gpa,
      delta: round2(hypSummary.gpa - baseline.gpa),
    };
  });

  return {
    baseline,
    projected,
    termAno,
    termWeight: round2(termWeight),
    gpaDelta: round2(projected.gpa - baseline.gpa),
    scenarios,
  };
}
