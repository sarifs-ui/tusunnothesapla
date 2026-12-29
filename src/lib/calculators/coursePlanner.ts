import { isPassGrade, normalizeCourseCode, round2 } from "@/lib/constants/iuRules";
import type { CurriculumCourse } from "@/types/curriculum";
import type { CourseRecord, TranscriptData } from "@/types/transcript";
import { resolveEffectiveCourses } from "./gpaCalculator";
import { toSafeArray } from "@/lib/utils";

export interface CoursePlannerOptions {
  fromSemester: number;
  toSemester?: number;
  codePrefix?: string;
}

export interface PlannerResult {
  availableEnglishCourses: CurriculumCourse[];
  excludedCourses: CurriculumCourse[];
  compulsoryEnglishCourses: CurriculumCourse[];
  compulsoryEnglishEcts: number;
  electiveEnglishCourses: CurriculumCourse[];
  availableElectiveEnglishEcts: number;
  electiveEnglishEctsNeeded: number;
  minElectiveCoursesNeeded: number;
  electivesCoverRemaining: boolean;
  electiveShortfallEcts: number;
  suggestedCombination: CurriculumCourse[];
  suggestedEctsTotal: number;
  coversRemaining: boolean;
}

/**
 * Transkriptteki tamamlanmış normal dönem (Güz/Bahar) sayısından öğrencinin
 * önündeki ilk yarıyılı (1..8) çıkarır.
 * Örn: 3. sınıfı bitirmiş (6 dönem tamamlamış) öğrenci için 7 döner.
 */
export function inferUpcomingStartSemester(transcript: TranscriptData): number {
  const completedRegularTerms = new Set<string>();

  for (const c of toSafeArray(transcript?.courses)) {
    if (c.isPrep) continue;
    if (c.progressStatus === "in_progress") continue;
    if (c.termType === "Güz" || c.termType === "Bahar") {
      completedRegularTerms.add(c.term);
    }
  }

  if (completedRegularTerms.size > 0) {
    return Math.min(8, completedRegularTerms.size + 1);
  }

  const classAndTerm = transcript.metadata.classAndTerm ?? "";
  const termMatch = classAndTerm.match(/(\d+)\.\s*(?:Dönem|Yarıyıl)/i);
  if (termMatch) {
    const parsed = Number(termMatch[1]);
    if (Number.isFinite(parsed) && parsed >= 1) {
      return Math.min(8, parsed);
    }
  }

  const classMatch = classAndTerm.match(/(\d+)\.\s*Sınıf/i);
  if (classMatch) {
    const cls = Number(classMatch[1]);
    if (Number.isFinite(cls) && cls >= 1) {
      return Math.min(8, (cls - 1) * 2 + 1);
    }
  }

  return 1;
}

/**
 * Önündeki tüm dönemler (fromSemester..toSemester) için henüz alınmamış/başarılmamış
 * İngilizce zorunlu ve seçmeli dersleri kurala dayalı olarak listeler;
 * zorunlu dersler düşüldükten sonra bölüm bitene kadar seçmelilerden
 * en az kaç AKTS ve kaç adet seçmeli ders alınması gerektiğini hesaplar.
 */
export function buildEnglishCourseOptions(
  curriculumCourses: CurriculumCourse[],
  existingCourses: CourseRecord[],
  remainingEnglishEcts: number,
  options: CoursePlannerOptions,
): PlannerResult {
  const fromSemester = Math.max(1, Math.min(8, options.fromSemester));
  const toSemester = Math.max(fromSemester, Math.min(8, options.toSemester ?? 8));
  const prefix = options.codePrefix ? normalizeCourseCode(options.codePrefix) : null;

  const effective = resolveEffectiveCourses(toSafeArray(existingCourses));
  const takenCodes = new Set<string>();
  for (const c of toSafeArray(effective)) {
    if (c.isPrep || c.isReplaced || c.electiveReplaced) continue;
    if (isPassGrade(c.effectiveGrade) || c.progressStatus === "in_progress") {
      takenCodes.add(c.normalizedCode || normalizeCourseCode(c.code));
    }
  }

  const upcomingEnglish = toSafeArray(curriculumCourses)
    .filter((c) => {
      if (c.semester < fromSemester || c.semester > toSemester) return false;
      if (c.language !== "EN") return false;
      const normCode = normalizeCourseCode(c.code);
      if (prefix && !normCode.startsWith(prefix)) return false;
      if (takenCodes.has(normCode)) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.semester !== b.semester) return a.semester - b.semester;
      if (a.status !== b.status) return a.status === "Z" ? -1 : 1;
      if (a.ects !== b.ects) return b.ects - a.ects;
      return a.code.localeCompare(b.code);
    });

  const availableEnglishCourses = upcomingEnglish.filter((c) => !c.excludedForMbg);
  const excludedCourses = upcomingEnglish.filter((c) => Boolean(c.excludedForMbg));

  const compulsoryEnglishCourses = availableEnglishCourses.filter((c) => c.status === "Z");
  const compulsoryEnglishEcts = round2(
    compulsoryEnglishCourses.reduce((acc, c) => acc + c.ects, 0),
  );

  const electiveEnglishCourses = availableEnglishCourses.filter((c) => c.status === "S");
  const availableElectiveEnglishEcts = round2(
    electiveEnglishCourses.reduce((acc, c) => acc + c.ects, 0),
  );

  const target = Math.max(0, round2(remainingEnglishEcts));
  const electiveEnglishEctsNeeded = Math.max(0, round2(target - compulsoryEnglishEcts));

  // Seçmelilerden en az kaç adet ders seçilmesi gerektiği (AKTS büyükten küçüğe)
  let minElectiveCoursesNeeded = 0;
  let electiveAcc = 0;
  if (electiveEnglishEctsNeeded > 0) {
    const sortedByEctsDesc = [...electiveEnglishCourses].sort(
      (a, b) => b.ects - a.ects || a.semester - b.semester || a.code.localeCompare(b.code),
    );
    for (const c of sortedByEctsDesc) {
      if (electiveAcc >= electiveEnglishEctsNeeded) break;
      electiveAcc = round2(electiveAcc + c.ects);
      minElectiveCoursesNeeded += 1;
    }
  }
  const electivesCoverRemaining = electiveAcc >= electiveEnglishEctsNeeded;
  const electiveShortfallEcts = Math.max(0, round2(electiveEnglishEctsNeeded - electiveAcc));

  // Deterministik örnek kombinasyon:
  // 1) Önce gelecek dönemlerdeki zorunlu İngilizce dersler
  // 2) Kalan ihtiyaç varsa, seçmelilerden en az fazla AKTS bırakan alt küme
  const suggestedCombination: CurriculumCourse[] = [];
  let sum = 0;

  if (target > 0) {
    for (const c of compulsoryEnglishCourses) {
      suggestedCombination.push(c);
      sum += c.ects;
    }

    if (sum < target) {
      const electives = [...electiveEnglishCourses].sort((a, b) => {
        if (a.isPoolCourse !== b.isPoolCourse) return a.isPoolCourse ? 1 : -1;
        if (a.semester !== b.semester) return a.semester - b.semester;
        return b.ects - a.ects || a.code.localeCompare(b.code);
      });

      const needed = target - sum;
      let bestSubset: CurriculumCourse[] | null = null;
      let bestSum = Infinity;
      const limit = Math.min(electives.length, 16);
      const pool = electives.slice(0, limit);

      const totalMasks = 1 << pool.length;
      for (let mask = 1; mask < totalMasks; mask++) {
        let s = 0;
        for (let i = 0; i < pool.length; i++) {
          if (mask & (1 << i)) s += pool[i].ects;
        }
        if (s >= needed && s < bestSum) {
          bestSum = s;
          bestSubset = [];
          for (let i = 0; i < pool.length; i++) {
            if (mask & (1 << i)) bestSubset.push(pool[i]);
          }
          if (bestSum === needed) break;
        }
      }

      if (bestSubset) {
        suggestedCombination.push(...bestSubset);
        sum += bestSum;
      } else {
        for (const c of electives) {
          suggestedCombination.push(c);
          sum += c.ects;
        }
      }
    }
  }

  return {
    availableEnglishCourses,
    excludedCourses,
    compulsoryEnglishCourses,
    compulsoryEnglishEcts,
    electiveEnglishCourses,
    availableElectiveEnglishEcts,
    electiveEnglishEctsNeeded,
    minElectiveCoursesNeeded,
    electivesCoverRemaining,
    electiveShortfallEcts,
    suggestedCombination,
    suggestedEctsTotal: round2(sum),
    coversRemaining: sum >= target,
  };
}
