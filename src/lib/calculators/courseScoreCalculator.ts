import {
  ABSOLUTE_GRADE_RANGES,
  BDS_MIN_HBN,
  DEFAULT_FINAL_MIN_SCORE,
  FINAL_WEIGHT_MAX,
  FINAL_WEIGHT_MIN,
  RELATIVE_STATIC_RANGES,
  round2,
} from "@/lib/constants/iuRules";
import type { GradeComponent, GradingSystem } from "@/types/simulation";
import type { GradeLetter } from "@/types/transcript";
import { toSafeArray } from "@/lib/utils";

export interface CourseScoreResult {
  weightsValid: boolean;
  totalWeight: number;
  weightError: string | null;
  finalWeightNotice: string | null;
  hbn: number | null;
  roundedHbn: number | null;
  failedFinalThreshold: boolean;
  finalScore: number | null;
  finalMinScore: number;
  suggestedGrade: Exclude<GradeLetter, "G" | "M" | "MF" | "FD"> | null;
  isEstimate: boolean;
  reason: string | null;
  requiredFinalScore: number | null;
  requiredFinalPossible: boolean;
  requiredFinalRaw: number | null;
}

export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5 + 1e-9);
}

export function scoreToAbsoluteGrade(
  hbn: number,
): Exclude<GradeLetter, "G" | "M" | "MF" | "FD"> {
  const rounded = roundHalfUp(Math.max(0, Math.min(100, hbn)));
  for (const r of ABSOLUTE_GRADE_RANGES) {
    if (rounded >= r.min && rounded <= r.max) {
      return r.grade;
    }
  }
  return "FF";
}

export function scoreToRelativeStaticEstimate(
  hbn: number,
): Exclude<GradeLetter, "G" | "M" | "MF" | "FD"> {
  const val = round2(Math.max(0, Math.min(100, hbn)));
  if (val < BDS_MIN_HBN) return "FF";
  if (val >= 100) return "AA";
  for (const r of RELATIVE_STATIC_RANGES) {
    if (r.inclusiveMax ? val >= r.min && val <= r.max : val >= r.min && val < r.max) {
      return r.grade;
    }
  }
  return "FF";
}

export function calculateCourseScore(
  components: GradeComponent[],
  gradingSystem: GradingSystem,
  finalMinScore: number = DEFAULT_FINAL_MIN_SCORE,
  targetHbnForRequiredFinal: number = 60,
): CourseScoreResult {
  const safeComponents = toSafeArray(components);
  const totalWeight = round2(safeComponents.reduce((sum, c) => sum + (Number.isFinite(c.weight) ? c.weight : 0), 0));
  const weightsValid = Math.abs(totalWeight - 100) < 0.01;
  const weightError = weightsValid ? null : `Ağırlıklar toplamı %100 olmalıdır (şu an %${totalWeight}).`;

  const finalComp = safeComponents.find((c) => c.isFinal);
  let finalWeightNotice: string | null = null;
  if (finalComp && (finalComp.weight < FINAL_WEIGHT_MIN || finalComp.weight > FINAL_WEIGHT_MAX)) {
    finalWeightNotice = `Yönetmelik Madde 20(4): bitirme/bütünleme sınavı katkısı genellikle %${FINAL_WEIGHT_MIN}–%${FINAL_WEIGHT_MAX} arasındadır.`;
  }

  const finalScore = finalComp?.score ?? null;
  const failedFinalThreshold = finalScore !== null && finalScore < finalMinScore;

  // Tüm bileşenler girilmişse HBN hesapla
  const allEntered = safeComponents.length > 0 && safeComponents.every((c) => c.score !== null && Number.isFinite(c.score));

  let hbn: number | null = null;
  let roundedHbn: number | null = null;
  let suggestedGrade: Exclude<GradeLetter, "G" | "M" | "MF" | "FD"> | null = null;
  let isEstimate = gradingSystem === "relative";
  let reason: string | null = null;

  if (weightsValid && allEntered) {
    const weightedSum = safeComponents.reduce((sum, c) => sum + ((c.score ?? 0) * c.weight) / 100, 0);
    hbn = round2(weightedSum);
    roundedHbn = roundHalfUp(weightedSum);

    if (failedFinalThreshold) {
      suggestedGrade = "FF";
      isEstimate = false;
      reason = `Final notu alt sınırın (${finalMinScore}) altında olduğu için doğrudan FF.`;
    } else if (gradingSystem === "absolute") {
      suggestedGrade = scoreToAbsoluteGrade(weightedSum);
      isEstimate = false;
    } else {
      if (hbn < BDS_MIN_HBN) {
        suggestedGrade = "FF";
        isEstimate = false;
        reason = `Ham başarı notu ${BDS_MIN_HBN} altında olduğu için bağıl değerlendirme dışı doğrudan FF.`;
      } else if (hbn >= 100) {
        suggestedGrade = "AA";
        isEstimate = false;
        reason = "Ham başarı notu 100 olduğu için doğrudan AA.";
      } else {
        suggestedGrade = scoreToRelativeStaticEstimate(hbn);
        isEstimate = true;
        reason = "Bağıl sistemde sınıf ortalaması bilinmediğinden Tablo 2 sabit aralığıyla tahmindir.";
      }
    }
  } else if (weightsValid && failedFinalThreshold) {
    suggestedGrade = "FF";
    isEstimate = false;
    reason = `Final notu alt sınırın (${finalMinScore}) altında olduğu için doğrudan FF.`;
  }

  // Yalnızca final girilmemişse (diğer bileşenler giriliyse) hedef HBN için gereken final notu
  let requiredFinalScore: number | null = null;
  let requiredFinalRaw: number | null = null;
  let requiredFinalPossible = true;

  if (weightsValid && finalComp && finalComp.weight > 0 && finalScore === null) {
    const nonFinal = safeComponents.filter((c) => !c.isFinal);
    const nonFinalReady = nonFinal.length > 0 && nonFinal.every((c) => c.score !== null && Number.isFinite(c.score));
    if (nonFinalReady) {
      const currentContribution = nonFinal.reduce((sum, c) => sum + ((c.score ?? 0) * c.weight) / 100, 0);
      const rawNeeded = (targetHbnForRequiredFinal - currentContribution) / (finalComp.weight / 100);
      requiredFinalRaw = round2(rawNeeded);
      requiredFinalScore = round2(Math.max(finalMinScore, rawNeeded));
      requiredFinalPossible = requiredFinalScore <= 100;
    }
  }

  return {
    weightsValid,
    totalWeight,
    weightError,
    finalWeightNotice,
    hbn,
    roundedHbn,
    failedFinalThreshold,
    finalScore,
    finalMinScore,
    suggestedGrade,
    isEstimate,
    reason,
    requiredFinalScore,
    requiredFinalPossible,
    requiredFinalRaw,
  };
}
