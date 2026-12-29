"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  formatTrCompact,
  formatTrNumber,
  isCommonUniversityCourseCode,
  isPassGrade,
  normalizeCourseCode,
  round2,
} from "@/lib/constants/iuRules";
import { buildEnglishCourseOptions } from "@/lib/calculators/coursePlanner";
import type { EnglishRatioResult } from "@/lib/calculators/englishRatioCalculator";
import type { EffectiveCourse } from "@/lib/calculators/gpaCalculator";
import type { CurriculumData } from "@/types/curriculum";
import type { CourseLanguage, EntryCohort } from "@/types/transcript";
import type { CourseManualOverride } from "@/types/simulation";
import type { ThemeCopy } from "@/lib/theme/themes";

interface EnglishTabProps {
  courses: EffectiveCourse[];
  curriculum: CurriculumData;
  englishResult: EnglishRatioResult;
  excludePoolEnglishAsTurkish: boolean;
  onChangeExcludePool: (val: boolean) => void;
  excludeCommonUniversityCourses: boolean;
  onChangeExcludeCommon: (val: boolean) => void;
  entryCohort: EntryCohort;
  onChangeEntryCohort: (cohort: EntryCohort) => void;
  onUpdateCourseOverride: (courseId: string, patch: Partial<CourseManualOverride>) => void;
  defaultNextSemester: number;
  copy: ThemeCopy;
}

export function EnglishTab({
  courses,
  curriculum,
  englishResult,
  excludePoolEnglishAsTurkish,
  onChangeExcludePool,
  excludeCommonUniversityCourses,
  onChangeExcludeCommon,
  entryCohort,
  onChangeEntryCohort,
  onUpdateCourseOverride,
  defaultNextSemester,
  copy,
}: EnglishTabProps) {
  const [fromSemester, setFromSemester] = useState<number>(defaultNextSemester);
  const [checkedCodes, setCheckedCodes] = useState<Set<string>>(new Set());

  useEffect(() => {
    setFromSemester(defaultNextSemester);
    setCheckedCodes(new Set());
  }, [defaultNextSemester]);

  const activeRows = useMemo(
    () =>
      courses.filter(
        (c) =>
          !c.isPrep &&
          c.progressStatus !== "in_progress" &&
          !c.isReplaced &&
          !c.electiveReplaced &&
          isPassGrade(c.effectiveGrade),
      ),
    [courses],
  );

  const plannerCodePrefix = useMemo(() => {
    if (curriculum.courses.some((c) => normalizeCourseCode(c.code).startsWith("MOBG"))) {
      return "MOBG";
    }
    if (curriculum.isDemo) {
      return "ORNK";
    }
    return undefined;
  }, [curriculum]);

  const planner = useMemo(
    () =>
      buildEnglishCourseOptions(
        curriculum.courses,
        courses,
        englishResult.remainingEnglishEcts,
        {
          fromSemester,
          toSemester: 8,
          codePrefix: plannerCodePrefix,
        },
      ),
    [curriculum.courses, courses, englishResult.remainingEnglishEcts, fromSemester, plannerCodePrefix],
  );

  const toggleChecked = (code: string) => {
    setCheckedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const selectedPlanned = useMemo(
    () => planner.availableEnglishCourses.filter((c) => checkedCodes.has(c.code)),
    [planner.availableEnglishCourses, checkedCodes],
  );

  const selectedEcts = round2(selectedPlanned.reduce((s, c) => s + c.ects, 0));
  const projectedEnEcts = round2(englishResult.englishEcts + selectedEcts);
  const projectedTotalEcts = round2(englishResult.totalEcts + selectedEcts);
  const projectedRatio = projectedTotalEcts > 0 ? round2((projectedEnEcts / projectedTotalEcts) * 100) : 0;

  const ectsBarPct = Math.min(100, (englishResult.englishEcts / Math.max(1, englishResult.targetEnglishEcts)) * 100);
  const ukBarPct = Math.min(100, englishResult.englishUkRatio);

  const toggleLanguage = (row: EffectiveCourse) => {
    const next: CourseLanguage = row.language === "EN" ? "TR" : "EN";
    onUpdateCourseOverride(row.id, { language: next });
  };

  const togglePool = (row: EffectiveCourse) => {
    onUpdateCourseOverride(row.id, { isPoolCourse: !row.isPoolCourse });
  };

  return (
    <div className="space-y-12">
      {/* 1. İlerleme Özeti (en fazla 2 ilerleme çubuğu) */}
      <section className="grid gap-8 sm:grid-cols-2">
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-[var(--text)]">
              {copy.englishTab.ectsProgressLabel}
            </span>
            <span className="text-sm font-semibold tabular-nums text-[var(--text)]">
              {formatTrCompact(englishResult.englishEcts)} / {englishResult.targetEnglishEcts}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div
              className={`h-full transition-all duration-150 ${
                englishResult.meetsTarget ? "bg-[var(--ok)]" : "bg-[var(--accent)]"
              }`}
              style={{ width: `${ectsBarPct}%` }}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs tabular-nums">
            <span className="font-medium text-[var(--text)]">
              {copy.englishTab.takenRatioInline(
                formatTrNumber(englishResult.englishEctsRatio),
                formatTrCompact(englishResult.englishEcts),
                formatTrCompact(englishResult.totalEcts),
              )}
            </span>
            <span className="text-[var(--text-muted)]">
              {englishResult.meetsTarget
                ? copy.summary.targetMet
                : copy.summary.targetMissing(formatTrCompact(englishResult.remainingEnglishEcts))}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-[var(--text)]">
              {copy.englishTab.ukProgressLabel}
            </span>
            <span className="text-sm font-semibold tabular-nums text-[var(--text)]">
              %{formatTrNumber(englishResult.englishUkRatio)}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
            <div
              className="h-full bg-[var(--accent)] transition-all duration-150"
              style={{ width: `${ukBarPct}%` }}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs tabular-nums text-[var(--text-muted)]">
            <span>
              {formatTrCompact(englishResult.englishUk)} / {formatTrCompact(englishResult.totalUk)} UK
            </span>
            <span>{copy.englishTab.ukInfoNote}</span>
          </div>
        </div>
      </section>

      {/* 2. Gelecek Dönemler İngilizce Ders Seçenekleri */}
      <section className="space-y-4 border-t border-[var(--border)] pt-8">
        <div
          className={`rounded border px-4 py-3 text-sm tabular-nums ${
            englishResult.meetsTarget || planner.electiveEnglishEctsNeeded === 0
              ? "border-[var(--ok)] bg-[var(--ok-subtle)] text-[var(--text)]"
              : planner.electivesCoverRemaining
                ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--text)]"
                : "border-[var(--warn)] bg-[var(--warn-subtle)] text-[var(--text)]"
          }`}
        >
          {englishResult.meetsTarget
            ? copy.englishTab.electiveRequirementDone
            : planner.electiveEnglishEctsNeeded === 0
              ? copy.englishTab.electiveCoveredByCompulsory(
                  planner.compulsoryEnglishCourses.length,
                  formatTrCompact(planner.compulsoryEnglishEcts),
                  formatTrCompact(englishResult.remainingEnglishEcts),
                )
              : planner.electivesCoverRemaining
                ? copy.englishTab.electiveRequirementNeed(
                    planner.compulsoryEnglishCourses.length,
                    formatTrCompact(planner.compulsoryEnglishEcts),
                    formatTrCompact(planner.electiveEnglishEctsNeeded),
                    planner.minElectiveCoursesNeeded,
                  )
                : copy.englishTab.electiveRequirementShortfall(
                    planner.compulsoryEnglishCourses.length,
                    formatTrCompact(planner.compulsoryEnglishEcts),
                    formatTrCompact(planner.electiveEnglishEctsNeeded),
                    planner.electiveEnglishCourses.length,
                    formatTrCompact(planner.availableElectiveEnglishEcts),
                    formatTrCompact(planner.electiveShortfallEcts),
                  )}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[var(--text)]">
              {copy.englishTab.plannerTitle}
            </h2>
            <p className="text-xs tabular-nums text-[var(--text-muted)]">
              Eksik:{" "}
              <strong className="text-[var(--text)]">
                {formatTrCompact(englishResult.remainingEnglishEcts)} AKTS
              </strong>{" "}
              · Kapsam: {fromSemester === 8 ? "8. Yarıyıl" : `${fromSemester}.–8. Yarıyıl`}
              {plannerCodePrefix ? ` · Yalnızca ${plannerCodePrefix}` : ""}
              {selectedPlanned.length > 0 && (
                <>
                  {" "}
                  · Seçili: +{formatTrCompact(selectedEcts)} AKTS → {formatTrCompact(projectedEnEcts)} /{" "}
                  {englishResult.targetEnglishEcts} (alınan oran %{formatTrNumber(projectedRatio)})
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Başlangıç yarıyılı seç"
              value={fromSemester}
              onChange={(e) => {
                setFromSemester(Number(e.target.value));
                setCheckedCodes(new Set());
              }}
              className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)]"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  {s === 8 ? "8. Yarıyıl (Bahar)" : `${s}. Yarıyıl ve sonrası`}
                </option>
              ))}
            </select>

            {planner.suggestedCombination.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  setCheckedCodes(new Set(planner.suggestedCombination.map((c) => c.code)))
                }
              >
                Örnek kombinasyon ({formatTrCompact(planner.suggestedEctsTotal)} AKTS)
              </Button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto rounded border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full min-w-[660px] text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]">
              <tr>
                <th className="w-10 px-3.5 py-2.5">Seç</th>
                <th className="px-3.5 py-2.5 font-medium">Yarıyıl</th>
                <th className="px-3.5 py-2.5 font-medium">Kod</th>
                <th className="px-3.5 py-2.5 font-medium">Ders Adı</th>
                <th className="px-3.5 py-2.5 font-medium">Statü / Grup</th>
                <th className="px-3.5 py-2.5 text-right font-medium">UK</th>
                <th className="px-3.5 py-2.5 text-right font-medium">AKTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {planner.availableEnglishCourses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3.5 py-6 text-center text-[var(--text-muted)]">
                    Seçili dönemlerden itibaren henüz alınmamış uygun İngilizce ders bulunamadı.
                  </td>
                </tr>
              ) : (
                planner.availableEnglishCourses.map((c) => (
                  <tr key={`${c.semester}-${c.code}`} className="hover:bg-[var(--surface-muted)]">
                    <td className="px-3.5 py-2.5">
                      <input
                        type="checkbox"
                        checked={checkedCodes.has(c.code)}
                        onChange={() => toggleChecked(c.code)}
                        className="h-3.5 w-3.5 accent-[var(--accent)]"
                      />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 tabular-nums text-[var(--text-muted)]">
                      {c.semester}. Yarıyıl ({c.termType})
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-[var(--text)]">
                      {c.code}
                    </td>
                    <td className="px-3.5 py-2.5 text-[var(--text)]">
                      {c.name}
                      {c.languageSource === "estimated" && (
                        <span className="ml-1.5 text-[10px] text-[var(--text-muted)]">(tahmin)</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-[var(--text-muted)]">
                      {c.status === "Z" ? "Zorunlu" : c.electiveGroup ?? "Seçmeli"}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums">{formatTrCompact(c.uk)}</td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums">{formatTrCompact(c.ects)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {planner.excludedCourses.length > 0 && (
          <p className="text-xs text-[var(--text-muted)]">
            Bölüm kısıtı nedeniyle hariç tutulan havuz dersleri:{" "}
            {planner.excludedCourses.map((c) => c.code).join(", ")}.
          </p>
        )}

        <p className="text-xs text-[var(--text-muted)]">
          Müfredatta yer alması dersin o dönem açılacağı anlamına gelmez; ön koşullar ders izlencesinden kontrol edilmelidir.
        </p>
      </section>

      {/* 3. Havuz Kuralı & Hesaplama Seçenekleri */}
      <section className="space-y-4 border-t border-[var(--border)] pt-8">
        <h2 className="text-base font-semibold text-[var(--text)]">
          {copy.englishTab.poolTitle}
        </h2>

        <div className="space-y-4 rounded border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div className="space-y-1 text-xs">
              <div className="font-medium text-[var(--text)]">
                Fakülte Havuz Dersi:{" "}
                <span className="tabular-nums">
                  {englishResult.poolProgress.takenCount} / {englishResult.poolProgress.requiredCount} ders (
                  {formatTrCompact(englishResult.poolProgress.takenEcts)} /{" "}
                  {englishResult.poolProgress.requiredEcts} AKTS)
                </span>
              </div>
              {curriculum.poolRules.documentDiscrepancyNote && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  {curriculum.poolRules.documentDiscrepancyNote}
                </p>
              )}
            </div>

            <select
              aria-label="Giriş yılı havuz kuralı"
              value={entryCohort}
              onChange={(e) => onChangeEntryCohort(e.target.value as EntryCohort)}
              className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="2021_plus">2021-2022 ve sonrası (2 havuz / 6 AKTS)</option>
              <option value="2017_2020">2017-2021 girişli (1 havuz / 3 AKTS)</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 text-xs">
            <span className="text-[var(--text)]">
              Havuz/ortak İngilizce dersleri (örn. PHYSHVZ1, FOYD) İngilizce sayma (toplam AKTS&apos;ye Türkçe gibi dahil et)
            </span>
            <Switch checked={excludePoolEnglishAsTurkish} onCheckedChange={onChangeExcludePool} />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-4 text-xs">
            <span className="text-[var(--text)]">
              Ortak/üniversite derslerini (ODAI, ODTD, ODGS, ODED, PHYSHVZ1) hesaptan tamamen çıkar
            </span>
            <Switch checked={excludeCommonUniversityCourses} onCheckedChange={onChangeExcludeCommon} />
          </label>

          {englishResult.isNonOfficialFilterActive && (
            <p className="border-t border-[var(--border)] pt-3 text-xs text-[var(--warn)]">
              Varsayılan dışı filtre açık olduğu için sonuç resmi hesaptan farklı olabilir.
            </p>
          )}
        </div>
      </section>

      {/* 4. Alınan ve Hesaba Dahil Dersler */}
      <section className="space-y-4 border-t border-[var(--border)] pt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--text)]">
            {copy.englishTab.takenCoursesTitle(activeRows.length)}
          </h2>
          <span className="text-xs text-[var(--text-muted)]">
            {copy.englishTab.editHint}
          </span>
        </div>

        <div className="overflow-x-auto rounded border border-[var(--border)] bg-[var(--surface)]">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">Kod</th>
                <th className="px-3.5 py-2.5 font-medium">Ders Adı</th>
                <th className="px-3.5 py-2.5 font-medium">Dönem</th>
                <th className="px-3.5 py-2.5 text-right font-medium">UK</th>
                <th className="px-3.5 py-2.5 text-right font-medium">AKTS</th>
                <th className="px-3.5 py-2.5 text-center font-medium">Not</th>
                <th className="px-3.5 py-2.5 font-medium">Dil</th>
                <th className="px-3.5 py-2.5 font-medium">Tür</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {activeRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3.5 py-6 text-center text-[var(--text-muted)]">
                    Hesaba dahil başarılı ders bulunamadı.
                  </td>
                </tr>
              ) : (
                activeRows.map((row) => {
                  const norm = row.normalizedCode || normalizeCourseCode(row.code);
                  const isCommon =
                    row.isCommonUniversityCourse || isCommonUniversityCourseCode(norm);
                  const excludedByCommonToggle = excludeCommonUniversityCourses && isCommon;
                  const demotedToTr =
                    excludePoolEnglishAsTurkish &&
                    row.language === "EN" &&
                    (row.isPoolCourse || isCommon || norm.startsWith("FOYD"));

                  return (
                    <tr
                      key={row.id}
                      className={excludedByCommonToggle ? "opacity-45" : "hover:bg-[var(--surface-muted)]"}
                    >
                      <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-[11px] text-[var(--text)]">
                        {row.code}
                      </td>
                      <td className="max-w-[260px] px-3.5 py-2.5 text-[var(--text)]">{row.name}</td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-[var(--text-muted)]">
                        {row.term}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[var(--text)]">
                        {formatTrCompact(row.uk)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[var(--text)]">
                        {formatTrCompact(row.ects)}
                      </td>
                      <td className="px-3.5 py-2.5 text-center font-medium tabular-nums text-[var(--text)]">
                        {row.effectiveGrade ?? "-"}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <button
                          type="button"
                          onClick={() => toggleLanguage(row)}
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                            row.language === "EN" && !demotedToTr
                              ? "border-[var(--accent)] bg-[var(--accent-subtle)] text-[var(--accent)]"
                              : row.language === "UNKNOWN"
                                ? "border-[var(--warn)] bg-[var(--warn-subtle)] text-[var(--warn)]"
                                : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]"
                          }`}
                        >
                          <span>
                            {row.language === "UNKNOWN" ? "Bilinmiyor" : row.language}
                          </span>
                          {row.languageSource === "estimated" && (
                            <span className="text-[10px] font-normal opacity-80">tahmin</span>
                          )}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5">
                        <button
                          type="button"
                          onClick={() => togglePool(row)}
                          className="rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                        >
                          {row.isPoolCourse ? "Havuz" : "Bölüm"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
