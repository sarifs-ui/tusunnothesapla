import {
  isCommonUniversityCourseCode,
  isPassGrade,
  normalizeCourseCode,
  round2,
} from "@/lib/constants/iuRules";
import type { CourseRecord, EntryCohort } from "@/types/transcript";
import type { PlannedCourseEntry } from "@/types/simulation";
import { resolveEffectiveCourses } from "./gpaCalculator";
import { toSafeArray } from "@/lib/utils";

export interface EnglishRatioOptions {
  graduationEctsTarget: number; // MBG için 250; diğer bölümlerde 240
  minEnglishEctsTarget?: number; // MBG için 75
  englishRatioRequired?: number; // Varsayılan 0.30
  excludePoolEnglishAsTurkish: boolean;
  excludeCommonUniversityCourses: boolean;
  entryCohort: EntryCohort;
}

export interface PoolProgress {
  takenCount: number;
  requiredCount: number;
  takenEcts: number;
  requiredEcts: number;
  hasFallPool: boolean;
  hasSpringPool: boolean;
}

export interface EnglishRatioResult {
  englishEcts: number;
  totalEcts: number;
  englishEctsRatio: number; // yüzde, 0..100
  targetEnglishEcts: number;
  remainingEnglishEcts: number;
  meetsTarget: boolean;
  englishUk: number;
  totalUk: number;
  englishUkRatio: number; // yüzde, 0..100
  graduationEctsTarget: number;
  isNonOfficialFilterActive: boolean;
  poolProgress: PoolProgress;
  countedCourseCount: number;
  excludedCommonCount: number;
}

export interface EnglishProjectionResult {
  current: EnglishRatioResult;
  projected: EnglishRatioResult;
  addedEnglishEcts: number;
  addedTotalEcts: number;
  ectsRatioDelta: number;
  ukRatioDelta: number;
}

export function computeEnglishRatio(
  courses: CourseRecord[],
  options: EnglishRatioOptions,
): EnglishRatioResult {
  const ratioReq = options.englishRatioRequired ?? 0.3;
  const minTarget =
    options.minEnglishEctsTarget ?? Math.ceil(options.graduationEctsTarget * ratioReq);

  const effectiveCourses = resolveEffectiveCourses(toSafeArray(courses));

  let englishEcts = 0;
  let totalEcts = 0;
  let englishUk = 0;
  let totalUk = 0;
  let countedCourseCount = 0;
  let excludedCommonCount = 0;

  let takenPoolCount = 0;
  let takenPoolEcts = 0;
  let hasFallPool = false;
  let hasSpringPool = false;

  for (const course of effectiveCourses) {
    if (
      course.isPrep ||
      course.progressStatus === "in_progress" ||
      course.electiveReplaced ||
      course.isReplaced
    ) {
      continue;
    }

    // Yalnızca geçilen / koşullu geçilen / muaf dersler AKTS/İngilizce hesabına girer
    if (!isPassGrade(course.effectiveGrade)) {
      continue;
    }

    const normCode = course.normalizedCode || normalizeCourseCode(course.code);
    const isCommon =
      course.isCommonUniversityCourse || isCommonUniversityCourseCode(normCode);

    if (options.excludeCommonUniversityCourses && isCommon) {
      excludedCommonCount += 1;
      continue;
    }

    if (course.isPoolCourse) {
      takenPoolCount += 1;
      takenPoolEcts += course.ects;
      if (course.termType === "Güz") hasFallPool = true;
      if (course.termType === "Bahar") hasSpringPool = true;
    }

    countedCourseCount += 1;
    totalEcts += course.ects;
    totalUk += course.uk;

    const isFoyd = normCode.startsWith("FOYD");
    const countsAsEnglish =
      course.language === "EN" &&
      !(options.excludePoolEnglishAsTurkish && (course.isPoolCourse || isCommon || isFoyd));

    if (countsAsEnglish) {
      englishEcts += course.ects;
      englishUk += course.uk;
    }
  }

  // MBG için öğrenci henüz 250'ye ulaşmamış olsa da hedef en az 75 AKTS görünür;
  // toplam AKTS 250'yi aşarsa ceil(totalEcts * 0.30) uygulanır.
  const targetEnglishEcts = Math.max(minTarget, Math.ceil(totalEcts * ratioReq - 1e-9));
  const remainingEnglishEcts = Math.max(0, round2(targetEnglishEcts - englishEcts));
  const englishEctsRatio = totalEcts > 0 ? round2((englishEcts / totalEcts) * 100) : 0;
  const englishUkRatio = totalUk > 0 ? round2((englishUk / totalUk) * 100) : 0;

  const requiredCount = options.entryCohort === "2021_plus" ? 2 : 1;
  const requiredEcts = options.entryCohort === "2021_plus" ? 6 : 3;

  return {
    englishEcts: round2(englishEcts),
    totalEcts: round2(totalEcts),
    englishEctsRatio,
    targetEnglishEcts,
    remainingEnglishEcts,
    meetsTarget: englishEcts >= targetEnglishEcts,
    englishUk: round2(englishUk),
    totalUk: round2(totalUk),
    englishUkRatio,
    graduationEctsTarget: options.graduationEctsTarget,
    isNonOfficialFilterActive:
      options.excludePoolEnglishAsTurkish || options.excludeCommonUniversityCourses,
    poolProgress: {
      takenCount: takenPoolCount,
      requiredCount,
      takenEcts: round2(takenPoolEcts),
      requiredEcts,
      hasFallPool,
      hasSpringPool,
    },
    countedCourseCount,
    excludedCommonCount,
  };
}

export function projectEnglishRatioWithPlanned(
  existingCourses: CourseRecord[],
  plannedCourses: PlannedCourseEntry[],
  options: EnglishRatioOptions,
): EnglishProjectionResult {
  const safeExisting = toSafeArray(existingCourses);
  const safePlanned = toSafeArray(plannedCourses);
  const current = computeEnglishRatio(safeExisting, options);
  const maxOrder = safeExisting.reduce((m, c) => Math.max(m, c.termOrder), 0);

  // Yalnızca geçer not verilmiş (veya notu henüz seçilmemişse geçeceği varsayılan) dersleri projeksiyona ekle
  const passingPlanned = safePlanned.filter(
    (p) => p.targetGrade === null || isPassGrade(p.targetGrade),
  );

  const synthetic: CourseRecord[] = passingPlanned.map((p) => ({
    id: `proj:${p.id}`,
    code: p.code,
    normalizedCode: normalizeCourseCode(p.code),
    name: p.name,
    term: "Projeksiyon",
    termOrder: maxOrder + 100,
    termType: "Diğer",
    status: p.status,
    language: p.language,
    languageSource: "manual",
    isPoolCourse: p.isPoolCourse,
    isCommonUniversityCourse: isCommonUniversityCourseCode(normalizeCourseCode(p.code)),
    uk: p.uk,
    ects: p.ects,
    grade: p.targetGrade ?? "CC",
    progressStatus: "completed",
    rawGrade: p.targetGrade ?? "CC",
    isPrep: false,
    excludedFromGpa: false,
  }));

  const projected = computeEnglishRatio([...safeExisting, ...synthetic], options);

  return {
    current,
    projected,
    addedEnglishEcts: round2(projected.englishEcts - current.englishEcts),
    addedTotalEcts: round2(projected.totalEcts - current.totalEcts),
    ectsRatioDelta: round2(projected.englishEctsRatio - current.englishEctsRatio),
    ukRatioDelta: round2(projected.englishUkRatio - current.englishUkRatio),
  };
}
