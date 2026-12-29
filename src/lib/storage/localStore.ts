import type { PersistedUserState } from "@/types/simulation";

const STORAGE_KEY = "iu_transkript_calc_state_v1";

/**
 * Yalnızca kullanıcının elle girdiği vize/final notları, simülasyon dersleri ve
 * manuel etiket düzeltmelerini tarayıcıda saklar. Kişisel kimlik bilgisi saklanmaz.
 */
export function loadPersistedState(): PersistedUserState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedUserState>;
    if (!parsed || parsed.version !== 1) return null;
    return {
      version: 1,
      plannedCourses: Array.isArray(parsed.plannedCourses) ? parsed.plannedCourses : [],
      overrides:
        parsed.overrides && typeof parsed.overrides === "object" && !Array.isArray(parsed.overrides)
          ? parsed.overrides
          : {},
      creditModeOverride: parsed.creditModeOverride,
      entryCohort: parsed.entryCohort,
      excludePoolEnglishAsTurkish: Boolean(parsed.excludePoolEnglishAsTurkish),
      excludeCommonUniversityCourses: Boolean(parsed.excludeCommonUniversityCourses),
    };
  } catch {
    return null;
  }
}

export function savePersistedState(state: PersistedUserState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // depolama kotası dolarsa veya engelliyse sessizce geç
  }
}

export function clearPersistedState(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // yoksay
  }
}
