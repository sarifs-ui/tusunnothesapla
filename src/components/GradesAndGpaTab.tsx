"use client";

import React, { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ALL_GPA_GRADES,
  DEFAULT_FINAL_MIN_SCORE,
  DEFAULT_FINAL_WEIGHT,
  DEFAULT_MIDTERM_WEIGHT,
  formatTrCompact,
  formatTrNumber,
  isPassGrade,
  normalizeCourseCode,
} from "@/lib/constants/iuRules";
import { calculateCourseScore } from "@/lib/calculators/courseScoreCalculator";
import { simulateWithPlannedCourses, type TermAverage } from "@/lib/calculators/gpaCalculator";
import {
  projectEnglishRatioWithPlanned,
  type EnglishRatioOptions,
} from "@/lib/calculators/englishRatioCalculator";
import type { CurriculumCourse, CurriculumData } from "@/types/curriculum";
import type { CourseLanguage, CourseRecord, CreditMode, GradeLetter } from "@/types/transcript";
import type { GradeComponent, GradingSystem, PlannedCourseEntry } from "@/types/simulation";
import type { ThemeCopy } from "@/lib/theme/themes";
import { toSafeArray } from "@/lib/utils";

interface GradesAndGpaTabProps {
  existingCourses: CourseRecord[];
  curriculum: CurriculumData;
  plannedCourses: PlannedCourseEntry[];
  termAverages: TermAverage[];
  onChangePlannedCourses: (next: PlannedCourseEntry[]) => void;
  onClearAll: () => void;
  creditMode: CreditMode;
  englishOptions: EnglishRatioOptions;
  copy: ThemeCopy;
}

export function GradesAndGpaTab({
  existingCourses,
  curriculum,
  plannedCourses,
  termAverages,
  onChangePlannedCourses,
  onClearAll,
  creditMode,
  englishOptions,
  copy,
}: GradesAndGpaTabProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSemester, setPickerSemester] = useState<number>(0); // 0 = tümü
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [manualName, setManualName] = useState("");
  const [manualUk, setManualUk] = useState("3");
  const [manualEcts, setManualEcts] = useState("5");
  const [manualLang, setManualLang] = useState<CourseLanguage>("TR");
  const [manualRepeat, setManualRepeat] = useState(false);

  const simResult = useMemo(
    () => simulateWithPlannedCourses(existingCourses, plannedCourses, creditMode),
    [existingCourses, plannedCourses, creditMode],
  );

  const engProj = useMemo(
    () => projectEnglishRatioWithPlanned(existingCourses, plannedCourses, englishOptions),
    [existingCourses, plannedCourses, englishOptions],
  );

  const takenCodes = useMemo(() => {
    const s = new Set<string>();
    for (const c of toSafeArray(existingCourses)) {
      if (!c.isPrep && c.progressStatus !== "in_progress" && isPassGrade(c.grade)) {
        s.add(c.normalizedCode || normalizeCourseCode(c.code));
      }
    }
    return s;
  }, [existingCourses]);

  const plannedCodes = useMemo(
    () => new Set(plannedCourses.map((p) => normalizeCourseCode(p.code))),
    [plannedCourses],
  );

  const pickerCourses = useMemo(
    () =>
      curriculum.courses.filter((c) => {
        if (pickerSemester > 0 && c.semester !== pickerSemester) return false;
        const norm = normalizeCourseCode(c.code);
        return !takenCodes.has(norm) && !plannedCodes.has(norm) && !c.excludedForMbg;
      }),
    [curriculum.courses, pickerSemester, takenCodes, plannedCodes],
  );

  const updateEntry = (id: string, patch: Partial<PlannedCourseEntry>) => {
    onChangePlannedCourses(plannedCourses.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const removeEntry = (id: string) => {
    onChangePlannedCourses(plannedCourses.filter((p) => p.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  const addFromCurriculum = (c: CurriculumCourse) => {
    const entry: PlannedCourseEntry = {
      id: `curr-${c.code}-${Date.now()}`,
      code: c.code,
      name: c.name,
      uk: c.uk,
      ects: c.ects,
      status: c.status,
      language: c.language === "UNKNOWN" ? "TR" : c.language,
      isPoolCourse: c.isPoolCourse,
      isRepeat: false,
      source: "curriculum",
      targetGrade: "BB",
      gradeConfirmed: true,
      gradingSystem: "relative",
      finalMinScore: DEFAULT_FINAL_MIN_SCORE,
      components: [
        { id: "vize", name: "Vize", weight: DEFAULT_MIDTERM_WEIGHT, score: null },
        { id: "final", name: "Final", weight: DEFAULT_FINAL_WEIGHT, score: null, isFinal: true },
      ],
      targetScoreForNeededFinal: 60,
    };
    onChangePlannedCourses([...plannedCourses, entry]);
  };

  const addManualCourse = (e: React.FormEvent) => {
    e.preventDefault();
    const code = normalizeCourseCode(manualCode || `EL${plannedCourses.length + 1}`);
    const uk = Number(manualUk.replace(",", ".")) || 0;
    const ects = Number(manualEcts.replace(",", ".")) || 0;
    if (!manualName.trim() || ects <= 0) return;

    const entry: PlannedCourseEntry = {
      id: `man-${Date.now()}`,
      code,
      name: manualName.trim(),
      uk,
      ects,
      status: "S",
      language: manualLang,
      isPoolCourse: false,
      isRepeat: manualRepeat,
      source: "manual",
      targetGrade: "BB",
      gradeConfirmed: true,
      gradingSystem: "relative",
      finalMinScore: DEFAULT_FINAL_MIN_SCORE,
      components: [
        { id: "vize", name: "Vize", weight: DEFAULT_MIDTERM_WEIGHT, score: null },
        { id: "final", name: "Final", weight: DEFAULT_FINAL_WEIGHT, score: null, isFinal: true },
      ],
      targetScoreForNeededFinal: 60,
    };
    onChangePlannedCourses([...plannedCourses, entry]);
    setManualCode("");
    setManualName("");
    setManualOpen(false);
  };

  const updateComponent = (
    entry: PlannedCourseEntry,
    compId: string,
    patch: Partial<GradeComponent>,
  ) => {
    const nextComps = entry.components.map((c) => (c.id === compId ? { ...c, ...patch } : c));
    const calc = calculateCourseScore(
      nextComps,
      entry.gradingSystem,
      entry.finalMinScore,
      entry.targetScoreForNeededFinal,
    );
    updateEntry(entry.id, {
      components: nextComps,
      // Mutlakta veya doğrudan FF/AA'da öneri notu güncellenir; bağılda tahmin kullanıcı onayı bekler
      ...(calc.suggestedGrade !== null && !calc.isEstimate
        ? { targetGrade: calc.suggestedGrade, gradeConfirmed: true }
        : calc.suggestedGrade !== null && entry.targetGrade === null
          ? { targetGrade: calc.suggestedGrade, gradeConfirmed: false }
          : {}),
    });
  };

  const addComponent = (entry: PlannedCourseEntry) => {
    const nextComps = [
      ...entry.components,
      { id: `ek-${Date.now()}`, name: "Ödev", weight: 10, score: null },
    ];
    updateEntry(entry.id, { components: nextComps });
  };

  const removeComponent = (entry: PlannedCourseEntry, compId: string) => {
    updateEntry(entry.id, { components: entry.components.filter((c) => c.id !== compId) });
  };

  const deltaText = (delta: number) =>
    `${delta >= 0 ? "+" : ""}${formatTrNumber(delta)}`;

  return (
    <div className="space-y-10">
      {/* Canlı sonuç şeridi + İngilizce projeksiyonu */}
      <div className="grid gap-6 rounded border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-3">
        <div className="space-y-1">
          <div className="text-xs text-[var(--text-muted)]">{copy.gradesTab.termAnoLabel}</div>
          <div className="text-2xl font-semibold tabular-nums text-[var(--text)]">
            {simResult.termWeight > 0 ? formatTrNumber(simResult.termAno) : "—"}
          </div>
          <div className="text-xs tabular-nums text-[var(--text-muted)]">
            Notlandırılan yük: {formatTrCompact(simResult.termWeight)} {creditMode}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-xs text-[var(--text-muted)]">{copy.gradesTab.projectedAgnoLabel}</div>
          <div className="flex items-baseline gap-2 text-2xl font-semibold tabular-nums text-[var(--text)]">
            <span>{formatTrNumber(simResult.projected.gpa)}</span>
            {simResult.termWeight > 0 && (
              <span
                className={`text-sm font-medium ${
                  simResult.gpaDelta > 0
                    ? "text-[var(--ok)]"
                    : simResult.gpaDelta < 0
                      ? "text-[var(--bad)]"
                      : "text-[var(--text-muted)]"
                }`}
              >
                {deltaText(simResult.gpaDelta)}
              </span>
            )}
          </div>
          <div className="text-xs tabular-nums text-[var(--text-muted)]">
            Mevcut: {formatTrNumber(simResult.baseline.gpa)}
          </div>
        </div>

        <div className="space-y-1">
          <div className="text-xs text-[var(--text-muted)]">{copy.gradesTab.engProjectionLabel}</div>
          <div className="text-lg font-semibold tabular-nums text-[var(--text)]">
            %{formatTrNumber(engProj.current.englishEctsRatio)} → %
            {formatTrNumber(engProj.projected.englishEctsRatio)}
          </div>
          <div className="text-xs tabular-nums text-[var(--text-muted)]">
            UK: %{formatTrNumber(engProj.current.englishUkRatio)} → %
            {formatTrNumber(engProj.projected.englishUkRatio)}
          </div>
        </div>
      </div>

      {/* Araç çubuğu */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => { setPickerOpen((v) => !v); setManualOpen(false); }}>
            <Plus className="h-3.5 w-3.5" />
            Müfredattan Ekle
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setManualOpen((v) => !v); setPickerOpen(false); }}>
            <Plus className="h-3.5 w-3.5" />
            Elle Ders Ekle
          </Button>
        </div>

        <Button size="sm" variant="danger" onClick={onClearAll}>
          <Trash2 className="h-3.5 w-3.5" />
          Tümünü sil
        </Button>
      </div>

      {/* Müfredattan ders seçici */}
      {pickerOpen && (
        <div className="rounded border border-[var(--border)] bg-[var(--surface)] p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[var(--text)]">
              {curriculum.programName} dersleri
            </span>
            <select
              value={pickerSemester}
              onChange={(e) => setPickerSemester(Number(e.target.value))}
              className="h-7 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)]"
            >
              <option value={0}>Tüm yarıyıllar</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <option key={s} value={s}>
                  {s}. Yarıyıl
                </option>
              ))}
            </select>
          </div>
          <div className="max-h-56 overflow-y-auto rounded border border-[var(--border)]">
            <table className="w-full text-left text-xs">
              <tbody className="divide-y divide-[var(--border)]">
                {pickerCourses.map((c) => (
                  <tr key={c.code} className="hover:bg-[var(--surface-muted)]">
                    <td className="px-2.5 py-1.5 font-mono text-[11px]">{c.code}</td>
                    <td className="px-2.5 py-1.5">{c.name}</td>
                    <td className="px-2.5 py-1.5 text-[var(--text-muted)]">Y{c.semester}</td>
                    <td className="px-2.5 py-1.5 tabular-nums">{formatTrCompact(c.uk)} UK</td>
                    <td className="px-2.5 py-1.5 tabular-nums">{formatTrCompact(c.ects)} AKTS</td>
                    <td className="px-2.5 py-1.5 text-[var(--text-muted)]">{c.language}</td>
                    <td className="px-2.5 py-1.5 text-right">
                      <Button size="xs" variant="outline" onClick={() => addFromCurriculum(c)}>
                        Ekle
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Elle ders ekleme formu */}
      {manualOpen && (
        <form
          onSubmit={addManualCourse}
          className="grid gap-3 rounded border border-[var(--border)] bg-[var(--surface)] p-3 sm:grid-cols-6"
        >
          <input
            placeholder="Kod (örn. MOBG2130)"
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
            className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
          />
          <input
            placeholder="Ders adı"
            value={manualName}
            onChange={(e) => setManualName(e.target.value)}
            required
            className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs sm:col-span-2"
          />
          <input
            type="number"
            step="0.5"
            placeholder="UK"
            value={manualUk}
            onChange={(e) => setManualUk(e.target.value)}
            className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs tabular-nums"
          />
          <input
            type="number"
            step="1"
            placeholder="AKTS"
            value={manualEcts}
            onChange={(e) => setManualEcts(e.target.value)}
            required
            className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs tabular-nums"
          />
          <select
            value={manualLang}
            onChange={(e) => setManualLang(e.target.value as CourseLanguage)}
            className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
          >
            <option value="TR">TR</option>
            <option value="EN">EN</option>
          </select>
          <label className="flex items-center gap-1.5 text-xs text-[var(--text-muted)] sm:col-span-4">
            <input
              type="checkbox"
              checked={manualRepeat}
              onChange={(e) => setManualRepeat(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Tekrar / not yükseltme dersi (aynı ders kodunu girin; DD/DC tekrarında FF gelirse eski not korunur)
          </label>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button size="sm" variant="outline" onClick={() => setManualOpen(false)}>
              Vazgeç
            </Button>
            <Button size="sm" variant="default" type="submit">
              Kaydet
            </Button>
          </div>
        </form>
      )}

      {/* Ortak dönem ders listesi */}
      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--text)]">
          {copy.gradesTab.coursesTitle(plannedCourses.length)}
        </h2>

        {plannedCourses.length === 0 ? (
          <div className="rounded border border-[var(--border)] bg-[var(--surface)] px-4 py-8 text-center text-xs text-[var(--text-muted)]">
            Devam eden veya simülasyon için eklenmiş ders yok. Yukarıdan ders ekleyin.
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)] rounded border border-[var(--border)] bg-[var(--surface)]">
            {plannedCourses.map((entry) => {
              const scoreRes = calculateCourseScore(
                entry.components,
                entry.gradingSystem,
                entry.finalMinScore,
                entry.targetScoreForNeededFinal,
              );
              const isOpen = expandedId === entry.id;

              return (
                <div key={entry.id} className="p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono text-[11px] font-medium text-[var(--text)]">
                          {entry.code}
                        </span>
                        <span className="truncate font-medium text-[var(--text)]">{entry.name}</span>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          {formatTrCompact(entry.uk)} UK · {formatTrCompact(entry.ects)} AKTS
                        </span>
                        <span className="rounded border border-[var(--border)] px-1 text-[10px] text-[var(--text-muted)]">
                          {entry.language}
                        </span>
                        {scoreRes.hbn !== null && (
                          <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                            HBN: <strong className="text-[var(--text)]">{formatTrNumber(scoreRes.hbn)}</strong>
                          </span>
                        )}
                        {scoreRes.suggestedGrade && scoreRes.isEstimate && (
                          <span className="text-[11px] text-[var(--warn)]">
                            tahmin: {scoreRes.suggestedGrade}
                          </span>
                        )}
                        {scoreRes.requiredFinalScore !== null && (
                          <span
                            className={`text-[11px] tabular-nums ${
                              scoreRes.requiredFinalPossible
                                ? "text-[var(--text-muted)]"
                                : "text-[var(--bad)]"
                            }`}
                          >
                            {scoreRes.requiredFinalPossible
                              ? `${entry.targetScoreForNeededFinal} puan için final en az ${formatTrNumber(scoreRes.requiredFinalScore)}`
                              : `${entry.targetScoreForNeededFinal} puan için final >100 (ulaşılamaz)`}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`${entry.code} harf notu`}
                        value={entry.targetGrade ?? ""}
                        onChange={(e) => {
                          const val = e.target.value as GradeLetter | "";
                          updateEntry(entry.id, {
                            targetGrade: val === "" ? null : val,
                            gradeConfirmed: val !== "",
                          });
                        }}
                        className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs tabular-nums text-[var(--text)]"
                      >
                        <option value="">Not seç</option>
                        {ALL_GPA_GRADES.map((g) => (
                          <option key={g} value={g}>
                            {g}
                          </option>
                        ))}
                      </select>

                      <Button
                        size="xs"
                        variant="outline"
                        onClick={() => setExpandedId(isOpen ? null : entry.id)}
                      >
                        {isOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        <span>Vize/Final</span>
                      </Button>

                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() => removeEntry(entry.id)}
                        aria-label={`${entry.code} dersini sil`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                      </Button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="mt-3 space-y-3 border-t border-[var(--border)] pt-3 text-xs">
                      <div className="flex flex-wrap items-center gap-4">
                        <label className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <span>Sistem:</span>
                          <select
                            value={entry.gradingSystem}
                            onChange={(e) =>
                              updateEntry(entry.id, {
                                gradingSystem: e.target.value as GradingSystem,
                              })
                            }
                            className="h-7 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)]"
                          >
                            <option value="relative">Bağıl (BDS)</option>
                            <option value="absolute">Mutlak (MDS)</option>
                          </select>
                        </label>

                        <label className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <span>Final alt sınırı:</span>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={entry.finalMinScore}
                            onChange={(e) =>
                              updateEntry(entry.id, {
                                finalMinScore: Number(e.target.value) || 0,
                              })
                            }
                            className="h-7 w-16 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs tabular-nums text-[var(--text)]"
                          />
                        </label>

                        <label className="flex items-center gap-1.5 text-[var(--text-muted)]">
                          <span>Hedef HBN:</span>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={entry.targetScoreForNeededFinal}
                            onChange={(e) =>
                              updateEntry(entry.id, {
                                targetScoreForNeededFinal: Number(e.target.value) || 60,
                              })
                            }
                            className="h-7 w-16 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs tabular-nums text-[var(--text)]"
                          />
                        </label>
                      </div>

                      <div className="space-y-1.5">
                        {entry.components.map((comp) => (
                          <div key={comp.id} className="flex flex-wrap items-center gap-2">
                            <input
                              value={comp.name}
                              onChange={(e) =>
                                updateComponent(entry, comp.id, { name: e.target.value })
                              }
                              className="h-7 w-28 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs"
                            />
                            <label className="flex items-center gap-1 text-[var(--text-muted)]">
                              <span>%</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={comp.weight}
                                onChange={(e) =>
                                  updateComponent(entry, comp.id, {
                                    weight: Number(e.target.value) || 0,
                                  })
                                }
                                className="h-7 w-16 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs tabular-nums text-[var(--text)]"
                              />
                            </label>
                            <label className="flex items-center gap-1 text-[var(--text-muted)]">
                              <span>Puan:</span>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                step="0.5"
                                placeholder="—"
                                value={comp.score === null ? "" : comp.score}
                                onChange={(e) =>
                                  updateComponent(entry, comp.id, {
                                    score: e.target.value === "" ? null : Number(e.target.value),
                                  })
                                }
                                className="h-7 w-20 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs tabular-nums text-[var(--text)]"
                              />
                            </label>
                            {!comp.isFinal && entry.components.length > 2 && (
                              <Button
                                size="xs"
                                variant="ghost"
                                onClick={() => removeComponent(entry, comp.id)}
                              >
                                Sil
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Button size="xs" variant="outline" onClick={() => addComponent(entry)}>
                          + Bileşen ekle
                        </Button>
                        {scoreRes.suggestedGrade && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              updateEntry(entry.id, {
                                targetGrade: scoreRes.suggestedGrade,
                                gradeConfirmed: true,
                              })
                            }
                          >
                            {scoreRes.suggestedGrade} notunu onayla
                          </Button>
                        )}
                      </div>

                      {scoreRes.weightError && (
                        <p className="text-[var(--bad)]">{scoreRes.weightError}</p>
                      )}
                      {scoreRes.finalWeightNotice && (
                        <p className="text-[var(--warn)]">{scoreRes.finalWeightNotice}</p>
                      )}
                      {scoreRes.reason && (
                        <p className="text-[var(--text-muted)]">{scoreRes.reason}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Hızlı senaryo tablosu */}
      {plannedCourses.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--text)]">{copy.gradesTab.scenariosTitle}</h2>
          <div className="overflow-x-auto rounded border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Seçili derslerin ortalaması</th>
                  <th className="px-3 py-2 text-right font-medium">Yeni AGNO</th>
                  <th className="px-3 py-2 text-right font-medium">Fark</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] tabular-nums">
                {simResult.scenarios.map((s) => (
                  <tr key={s.label}>
                    <td className="px-3 py-2 text-[var(--text)]">{s.label}</td>
                    <td className="px-3 py-2 text-right font-semibold text-[var(--text)]">
                      {formatTrNumber(s.newGpa)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right font-medium ${
                        s.delta > 0
                          ? "text-[var(--ok)]"
                          : s.delta < 0
                            ? "text-[var(--bad)]"
                            : "text-[var(--text-muted)]"
                      }`}
                    >
                      {deltaText(s.delta)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Biten dönemler tablosu */}
      {termAverages.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--text)]">{copy.gradesTab.completedTermsTitle}</h2>
          <div className="overflow-x-auto rounded border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full min-w-[420px] text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Dönem</th>
                  <th className="px-3 py-2 text-right font-medium">Ders</th>
                  <th className="px-3 py-2 text-right font-medium">UK</th>
                  <th className="px-3 py-2 text-right font-medium">AKTS</th>
                  <th className="px-3 py-2 text-right font-medium">ANO</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] tabular-nums">
                {termAverages.map((t) => (
                  <tr key={t.term}>
                    <td className="px-3 py-2 text-[var(--text)]">{t.term}</td>
                    <td className="px-3 py-2 text-right text-[var(--text-muted)]">{t.courseCount}</td>
                    <td className="px-3 py-2 text-right text-[var(--text)]">{formatTrCompact(t.uk)}</td>
                    <td className="px-3 py-2 text-right text-[var(--text)]">{formatTrCompact(t.ects)}</td>
                    <td className="px-3 py-2 text-right font-semibold text-[var(--text)]">
                      {t.weight > 0 ? formatTrNumber(t.gpa) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
