import { formatTrCompact, formatTrNumber, round2 } from "@/lib/constants/iuRules";
import type { CreditMode } from "@/types/transcript";

export interface TargetGpaInput {
  currentGpa: number;
  currentWeight: number; // mevcut toplam UK veya AKTS
  targetGpa: number;
  plannedWeight: number; // önündeki dönemin UK veya AKTS yükü
  creditMode: CreditMode;
}

export interface TargetGpaResult {
  valid: boolean;
  error?: string;
  status: "already_reached" | "achievable" | "impossible_single_term" | "invalid";
  requiredTermGpa: number | null;
  requiredTermGpaRaw: number | null;
  maxAchievableSingleTermGpa: number | null;
  minTermsNeeded: number | null;
  message: string;
}

export function calculateTargetGpa(input: TargetGpaInput): TargetGpaResult {
  const { currentGpa, currentWeight, targetGpa, plannedWeight, creditMode } = input;
  const unit = creditMode;

  if (!Number.isFinite(currentGpa) || currentGpa < 0 || currentGpa > 4) {
    return {
      valid: false,
      error: "Mevcut AGNO 0,00 ile 4,00 arasında olmalıdır.",
      status: "invalid",
      requiredTermGpa: null,
      requiredTermGpaRaw: null,
      maxAchievableSingleTermGpa: null,
      minTermsNeeded: null,
      message: "Mevcut AGNO geçersiz.",
    };
  }
  if (!Number.isFinite(targetGpa) || targetGpa < 0 || targetGpa > 4) {
    return {
      valid: false,
      error: "Hedef AGNO 0,00 ile 4,00 arasında olmalıdır.",
      status: "invalid",
      requiredTermGpa: null,
      requiredTermGpaRaw: null,
      maxAchievableSingleTermGpa: null,
      minTermsNeeded: null,
      message: "Hedef AGNO geçersiz.",
    };
  }
  if (!Number.isFinite(currentWeight) || currentWeight < 0) {
    return {
      valid: false,
      error: `Mevcut toplam ${unit} sıfır veya pozitif olmalıdır.`,
      status: "invalid",
      requiredTermGpa: null,
      requiredTermGpaRaw: null,
      maxAchievableSingleTermGpa: null,
      minTermsNeeded: null,
      message: `Mevcut toplam ${unit} geçersiz.`,
    };
  }
  if (!Number.isFinite(plannedWeight) || plannedWeight <= 0) {
    return {
      valid: false,
      error: `Hesap için önündeki dönemin ${unit} yükünü sıfırdan büyük girin.`,
      status: "invalid",
      requiredTermGpa: null,
      requiredTermGpaRaw: null,
      maxAchievableSingleTermGpa: null,
      minTermsNeeded: null,
      message: `Dönem ${unit} yükü girilmelidir.`,
    };
  }

  const rawRequired =
    (targetGpa * (currentWeight + plannedWeight) - currentGpa * currentWeight) / plannedWeight;
  const maxAchievable = round2((currentGpa * currentWeight + 4.0 * plannedWeight) / (currentWeight + plannedWeight));

  if (rawRequired <= 0) {
    return {
      valid: true,
      status: "already_reached",
      requiredTermGpa: 0,
      requiredTermGpaRaw: round2(rawRequired),
      maxAchievableSingleTermGpa: maxAchievable,
      minTermsNeeded: 0,
      message: `AGNO'nuz zaten ${formatTrNumber(currentGpa)}; ${formatTrCompact(plannedWeight)} ${unit}'lik dönemde 0,00 alsanız dahi ${formatTrNumber(targetGpa)} hedefi korunur.`,
    };
  }

  if (rawRequired > 4.0 + 1e-9) {
    let minTermsNeeded: number | null = null;
    if (targetGpa < 4.0) {
      const numerator = (targetGpa - currentGpa) * currentWeight;
      const denominator = (4.0 - targetGpa) * plannedWeight;
      minTermsNeeded = Math.max(2, Math.ceil(numerator / denominator - 1e-9));
    }

    const termsText =
      minTermsNeeded === null
        ? "Mevcut AGNO 4,00 altında olduğundan 4,00 hedefine ulaşılamaz."
        : `Her dönem ${formatTrCompact(plannedWeight)} ${unit} ve 4,00 ANO ile en az ${minTermsNeeded} dönem gerekir.`;

    return {
      valid: true,
      status: "impossible_single_term",
      requiredTermGpa: round2(rawRequired),
      requiredTermGpaRaw: rawRequired,
      maxAchievableSingleTermGpa: maxAchievable,
      minTermsNeeded,
      message: `AGNO'yu ${formatTrNumber(currentGpa)}'den ${formatTrNumber(targetGpa)}'e tek dönemde çıkarmak için ${formatTrNumber(rawRequired)} ANO gerekir; 4,00 üstünde olduğundan mümkün değildir. ${formatTrCompact(plannedWeight)} ${unit}'lik dönemde 4,00 ANO ile ulaşılabilecek en yüksek AGNO ${formatTrNumber(maxAchievable)}'dir. ${termsText}`,
    };
  }

  const roundedReq = round2(rawRequired);
  return {
    valid: true,
    status: "achievable",
    requiredTermGpa: roundedReq,
    requiredTermGpaRaw: rawRequired,
    maxAchievableSingleTermGpa: maxAchievable,
    minTermsNeeded: 1,
    message: `AGNO'yu ${formatTrNumber(currentGpa)}'den ${formatTrNumber(targetGpa)}'e çıkarmak için ${formatTrCompact(plannedWeight)} ${unit}'lik dönemde en az ${formatTrNumber(roundedReq)} ANO gerekir.`,
  };
}
