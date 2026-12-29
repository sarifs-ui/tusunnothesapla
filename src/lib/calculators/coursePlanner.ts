import { isPassGrade, normalizeCourseCode, round2 } from "@/lib/constants/iuRules";
import type { CurriculumCourse } from "@/types/curriculum";
import type { CourseRecord } from "@/types/transcript";
import { resolveEffectiveCourses } from "./gpaCalculator";

export interface PlannerResult {
  availableEnglishCourses: CurriculumCourse[];
  excludedCourses: CurriculumCourse[];
  suggestedCombination: CurriculumCourse[];
  suggestedEctsTotal: number;
  coversRemaining: boolean;
}

/**
 * Önündeki yarıyıl için henüz başarılmamış İngilizce zorunlu, seçmeli ve
 * alınabilir havuz derslerini kurala dayalı olarak listeler.
 * Yorum veya AI tavsiyesi içermez.
 */
export function buildEnglishCourseOptions(
  curriculumCourses: CurriculumCourse[],
  existingCourses: CourseRecord[],
  semester: number,
  remainingEnglishEcts: number,
): PlannerResult {
  const effective = resolveEffectiveCourses(existingCourses);
  const passedCodes = new Set<string>();
  for (const c of effective) {
    if (!c.isPrep && !c.isReplaced && !c.electiveReplaced && isPassGrade(c.effectiveGrade)) {
      passedCodes.add(c.normalizedCode || normalizeCourseCode(c.code));
    }
  }

  const semesterEnglish = curriculumCourses.filter(
    (c) => c.semester === semester && c.language === "EN" && !passedCodes.has(normalizeCourseCode(c.code)),
  );

  const availableEnglishCourses = semesterEnglish.filter((c) => !c.excludedForMbg);
  const excludedCourses = semesterEnglish.filter((c) => Boolean(c.excludedForMbg));

  // Deterministik örnek kombinasyon:
  // 1) Önce alınmamış zorunlu İngilizce dersler
  // 2) Kalan ihtiyaç varsa, bölüm seçmeli -> uygun havuz sırasıyla en az fazla AKTS bırakan alt küme
  const suggestedCombination: CurriculumCourse[] = [];
  let sum = 0;

  const target = Math.max(0, remainingEnglishEcts);
  if (target > 0) {
    const compulsory = availableEnglishCourses.filter((c) => c.status === "Z");
    for (const c of compulsory) {
      suggestedCombination.push(c);
      sum += c.ects;
    }

    if (sum < target) {
      const electives = availableEnglishCourses
        .filter((c) => c.status === "S")
        .sort((a, b) => {
          if (a.isPoolCourse !== b.isPoolCourse) return a.isPoolCourse ? 1 : -1;
          return b.ects - a.ects || a.code.localeCompare(b.code);
        });

      const needed = target - sum;
      // Küçük listelerde (tipik <= 12 ders) en az aşım yapan kombinasyonu bul
      let bestSubset: CurriculumCourse[] | null = null;
      let bestSum = Infinity;
      const limit = Math.min(electives.length, 14);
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
        // Hedefi tek yarıyılda kapatamıyorsa mevcut tüm uygun seçmelileri göster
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
    suggestedCombination,
    suggestedEctsTotal: round2(sum),
    coversRemaining: sum >= target,
  };
}
