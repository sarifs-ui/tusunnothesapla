"use client";

import React from "react";
import { formatTrCompact, formatTrNumber, round2 } from "@/lib/constants/iuRules";
import type { GpaSummary } from "@/lib/calculators/gpaCalculator";
import type { EnglishRatioResult } from "@/lib/calculators/englishRatioCalculator";
import type { ReportedSummary } from "@/types/transcript";

interface SummaryStripProps {
  gpaSummary: GpaSummary;
  englishResult: EnglishRatioResult;
  reported: ReportedSummary;
  prepCourseCount: number;
  prepEctsExcluded: number;
  isDemo: boolean;
}

export function SummaryStrip({
  gpaSummary,
  englishResult,
  reported,
  prepCourseCount,
  prepEctsExcluded,
  isDemo,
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

  return (
    <section className="border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-[var(--border)] sm:grid-cols-5 sm:divide-y-0">
        <div className="px-4 py-3">
          <div className="text-[11px] text-[var(--text-muted)]">AGNO ({gpaSummary.creditMode})</div>
          <div className="mt-0.5 text-base font-semibold tabular-nums text-[var(--text)]">
            {formatTrNumber(gpaSummary.gpa)}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] text-[var(--text-muted)]">Toplam UK</div>
          <div className="mt-0.5 text-base font-semibold tabular-nums text-[var(--text)]">
            {formatTrCompact(gpaSummary.totalUk)}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] text-[var(--text-muted)]">Tamamlanan AKTS</div>
          <div className="mt-0.5 text-base font-semibold tabular-nums text-[var(--text)]">
            {formatTrCompact(gpaSummary.completedEcts)} / {englishResult.graduationEctsTarget}
          </div>
        </div>

        <div className="px-4 py-3">
          <div className="text-[11px] text-[var(--text-muted)]">İngilizce AKTS</div>
          <div
            className={`mt-0.5 text-base font-semibold tabular-nums ${
              englishResult.meetsTarget ? "text-[var(--ok)]" : "text-[var(--text)]"
            }`}
          >
            {formatTrCompact(englishResult.englishEcts)} / {englishResult.targetEnglishEcts}
            <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)]">hedef</span>
          </div>
          <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
            Alınan: {formatTrCompact(englishResult.englishEcts)} / {formatTrCompact(englishResult.totalEcts)} (%
            {formatTrNumber(englishResult.englishEctsRatio)})
          </div>
        </div>

        <div className="col-span-2 px-4 py-3 sm:col-span-1">
          <div className="text-[11px] text-[var(--text-muted)]">İngilizce UK</div>
          <div className="mt-0.5 text-base font-semibold tabular-nums text-[var(--text)]">
            {formatTrCompact(englishResult.englishUk)} / {formatTrCompact(englishResult.totalUk)}
            <span className="ml-1.5 text-xs font-normal text-[var(--text-muted)]">
              %{formatTrNumber(englishResult.englishUkRatio)}
            </span>
          </div>
        </div>
      </div>

      {/* Transkript Doğrulama Kontrol Satırı */}
      {!isDemo && (reported.gpa !== null || reported.totalUk !== null || reported.totalEcts !== null) && (
        <div
          className={`border-t border-[var(--border)] px-4 py-2 text-xs tabular-nums ${
            hasNonZeroDiff ? "bg-[var(--warn-subtle)]" : "bg-[var(--surface-muted)]"
          }`}
        >
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-1">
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
