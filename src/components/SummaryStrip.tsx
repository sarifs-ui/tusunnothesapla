"use client";

import React from "react";
import { formatTrCompact, formatTrNumber, round2 } from "@/lib/constants/iuRules";
import type { GpaSummary } from "@/lib/calculators/gpaCalculator";
import type { EnglishRatioResult } from "@/lib/calculators/englishRatioCalculator";
import type { ReportedSummary } from "@/types/transcript";
import type { ThemeCopy } from "@/lib/theme/themes";

interface SummaryStripProps {
  gpaSummary: GpaSummary;
  englishResult: EnglishRatioResult;
  reported: ReportedSummary;
  prepCourseCount: number;
  prepEctsExcluded: number;
  isDemo: boolean;
  copy: ThemeCopy;
}

export function SummaryStrip({
  gpaSummary,
  englishResult,
  reported,
  prepCourseCount,
  prepEctsExcluded,
  isDemo,
  copy,
}: SummaryStripProps) {
  const gpaDiff = reported.gpa !== null ? round2(gpaSummary.gpa - reported.gpa) : null;
  const ukDiff =
    reported.totalUk !== null ? round2(gpaSummary.totalGpaUk - reported.totalUk) : null;
  const ectsDiff =
    reported.totalEcts !== null ? round2(gpaSummary.completedEcts - reported.totalEcts) : null;

  const hasNonZeroDiff =
    !isDemo &&
    ((gpaDiff !== null && Math.abs(gpaDiff) > 0.009) ||
      (ukDiff !== null && Math.abs(ukDiff) > 0.01) ||
      (ectsDiff !== null && Math.abs(ectsDiff) > 0.01));

  const remainingTotalEcts = Math.max(
    0,
    round2(englishResult.graduationEctsTarget - gpaSummary.completedEcts),
  );

  return (
    <section className="border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto max-w-5xl px-5 py-7">
        <div className="grid grid-cols-2 gap-x-6 gap-y-7 lg:grid-cols-4">
          <div className="space-y-1">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {copy.summary.agnoLabel(gpaSummary.creditMode)}
            </div>
            <div className="text-3xl font-semibold tracking-tight tabular-nums text-[var(--text)] sm:text-4xl">
              {formatTrNumber(gpaSummary.gpa)}
            </div>
            <div className="text-xs tabular-nums text-[var(--text-muted)]">
              {copy.summary.totalUkText(formatTrCompact(gpaSummary.totalUk))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {copy.summary.completedEctsLabel}
            </div>
            <div className="text-3xl font-semibold tracking-tight tabular-nums text-[var(--text)] sm:text-4xl">
              {formatTrCompact(gpaSummary.completedEcts)}
              <span className="ml-1 text-lg font-normal text-[var(--text-muted)]">
                / {englishResult.graduationEctsTarget}
              </span>
            </div>
            <div className="text-xs tabular-nums text-[var(--text-muted)]">
              {remainingTotalEcts > 0
                ? copy.summary.gradRemaining(formatTrCompact(remainingTotalEcts))
                : copy.summary.gradDone}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {copy.summary.takenRatioLabel}
            </div>
            <div
              className={`text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl ${
                englishResult.englishEctsRatio >= 30 ? "text-[var(--ok)]" : "text-[var(--text)]"
              }`}
            >
              %{formatTrNumber(englishResult.englishEctsRatio)}
            </div>
            <div className="text-xs tabular-nums text-[var(--text-muted)]">
              {copy.summary.takenRatioSub(
                formatTrCompact(englishResult.englishEcts),
                formatTrCompact(englishResult.totalEcts),
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {copy.summary.targetEnglishLabel}
            </div>
            <div
              className={`text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl ${
                englishResult.meetsTarget ? "text-[var(--ok)]" : "text-[var(--text)]"
              }`}
            >
              {formatTrCompact(englishResult.englishEcts)}
              <span className="ml-1 text-lg font-normal text-[var(--text-muted)]">
                / {englishResult.targetEnglishEcts}
              </span>
            </div>
            <div className="text-xs tabular-nums text-[var(--text-muted)]">
              {englishResult.meetsTarget
                ? copy.summary.targetMet
                : copy.summary.targetMissing(formatTrCompact(englishResult.remainingEnglishEcts))}
            </div>
          </div>
        </div>
      </div>

      {/* Transkript Doğrulama Kontrol Satırı */}
      {!isDemo && (reported.gpa !== null || reported.totalUk !== null || reported.totalEcts !== null) && (
        <div
          className={`border-t border-[var(--border)] px-5 py-2.5 text-xs tabular-nums ${
            hasNonZeroDiff ? "bg-[var(--warn-subtle)]" : "bg-[var(--surface-muted)]"
          }`}
        >
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-1">
            <span className="font-medium text-[var(--text)]">Kontrol ({reported.sourceLabel ?? "Belge"}):</span>

            {reported.gpa !== null && (
              <span className="text-[var(--text-muted)]">
                AGNO{" "}
                <strong className="text-[var(--text)]">{formatTrNumber(gpaSummary.gpa)}</strong> / Belge{" "}
                <strong className="text-[var(--text)]">{formatTrNumber(reported.gpa)}</strong>
                {gpaDiff !== null && Math.abs(gpaDiff) > 0.009 && (
                  <span className="ml-1 text-[var(--bad)]">
                    ({gpaDiff > 0 ? "+" : ""}
                    {formatTrNumber(gpaDiff)})
                  </span>
                )}
              </span>
            )}

            {reported.totalUk !== null && (
              <span className="text-[var(--text-muted)]">
                AGNO UK{" "}
                <strong className="text-[var(--text)]">
                  {formatTrCompact(gpaSummary.totalGpaUk)}
                </strong>{" "}
                / Belge <strong className="text-[var(--text)]">{formatTrCompact(reported.totalUk)}</strong>
                {ukDiff !== null && Math.abs(ukDiff) > 0.01 && (
                  <span className="ml-1 text-[var(--bad)]">
                    ({ukDiff > 0 ? "+" : ""}
                    {formatTrCompact(ukDiff)})
                  </span>
                )}
              </span>
            )}

            {reported.totalEcts !== null && (
              <span className="text-[var(--text-muted)]">
                AKTS{" "}
                <strong className="text-[var(--text)]">
                  {formatTrCompact(gpaSummary.completedEcts)}
                </strong>{" "}
                / Belge{" "}
                <strong className="text-[var(--text)]">{formatTrCompact(reported.totalEcts)}</strong>
                {ectsDiff !== null && Math.abs(ectsDiff) > 0.01 && (
                  <span className="ml-1 text-[var(--warn)]">
                    ({ectsDiff > 0 ? "+" : ""}
                    {formatTrCompact(ectsDiff)})
                  </span>
                )}
              </span>
            )}

            {prepCourseCount > 0 && prepEctsExcluded > 0 && (
              <span className="text-[var(--text-muted)]">
                ({formatTrCompact(prepEctsExcluded)} AKTS hazırlık hariç)
              </span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
