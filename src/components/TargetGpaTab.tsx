"use client";

import React, { useMemo, useState } from "react";
import { calculateTargetGpa } from "@/lib/calculators/targetGpaCalculator";
import { formatTrCompact, formatTrNumber } from "@/lib/constants/iuRules";
import type { CreditMode } from "@/types/transcript";
import type { ThemeCopy } from "@/lib/theme/themes";

interface TargetGpaTabProps {
  currentGpa: number;
  currentWeight: number;
  selectedPlannedWeight: number;
  selectedPlannedEcts: number;
  creditMode: CreditMode;
  copy: ThemeCopy;
}

export function TargetGpaTab({
  currentGpa,
  currentWeight,
  selectedPlannedWeight,
  selectedPlannedEcts,
  creditMode,
  copy,
}: TargetGpaTabProps) {
  const [targetInput, setTargetInput] = useState(() => {
    const suggested = Math.min(4, Math.round((currentGpa + 0.25) * 100) / 100);
    return suggested.toFixed(2);
  });
  const [customWeightInput, setCustomWeightInput] = useState<string>("");

  const plannedWeight =
    customWeightInput.trim() !== ""
      ? Number(customWeightInput.replace(",", "."))
      : selectedPlannedWeight;

  const targetGpa = Number(targetInput.replace(",", "."));

  const result = useMemo(
    () =>
      calculateTargetGpa({
        currentGpa,
        currentWeight,
        targetGpa,
        plannedWeight,
        creditMode,
      }),
    [currentGpa, currentWeight, targetGpa, plannedWeight, creditMode],
  );

  return (
    <div className="space-y-8">
      <div className="grid gap-6 rounded border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-3">
        <div>
          <div className="text-xs text-[var(--text-muted)]">{copy.targetTab.currentAgnoLabel}</div>
          <div className="mt-1.5 text-2xl font-semibold tabular-nums text-[var(--text)]">
            {formatTrNumber(currentGpa)}
          </div>
          <div className="mt-0.5 text-xs tabular-nums text-[var(--text-muted)]">
            {formatTrCompact(currentWeight)} {creditMode}
          </div>
        </div>

        <label className="block">
          <span className="text-xs text-[var(--text-muted)]">{copy.targetTab.targetAgnoLabel}</span>
          <input
            type="number"
            step="0.01"
            min="0"
            max="4"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            className="mt-1 h-9 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm tabular-nums text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="text-xs text-[var(--text-muted)]">
            {copy.targetTab.plannedWeightLabel(creditMode)}
          </span>
          <input
            type="number"
            step="0.5"
            min="0"
            placeholder={
              selectedPlannedWeight > 0
                ? String(selectedPlannedWeight)
                : `Örn: ${creditMode === "UK" ? "20" : "30"}`
            }
            value={customWeightInput}
            onChange={(e) => setCustomWeightInput(e.target.value)}
            className="mt-1 h-9 w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm tabular-nums text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
          <span className="mt-1 block text-[11px] text-[var(--text-muted)]">
            {selectedPlannedWeight > 0
              ? `Notlar ve AGNO sekmesinde seçili: ${formatTrCompact(selectedPlannedWeight)} ${creditMode} (${formatTrCompact(selectedPlannedEcts)} AKTS)`
              : `Ders seçilmedi; hesap ${creditMode} değeriyle yapılır (tipik dönem yaklaşık 30 AKTS).`}
          </span>
        </label>
      </div>

      <div
        className={`rounded border p-4 text-sm ${
          result.status === "impossible_single_term" || result.status === "invalid"
            ? "border-[var(--bad)] bg-[var(--bad-subtle)] text-[var(--text)]"
            : result.status === "already_reached"
              ? "border-[var(--ok)] bg-[var(--ok-subtle)] text-[var(--text)]"
              : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
        }`}
      >
        <p className="font-medium tabular-nums">
          {result.valid ? result.message : result.error}
        </p>

        {result.valid && result.status === "achievable" && result.requiredTermGpa !== null && (
          <div className="mt-3 flex flex-wrap gap-6 border-t border-[var(--border)] pt-3 text-xs tabular-nums text-[var(--text-muted)]">
            <span>
              Gereken dönem ortalaması (ANO):{" "}
              <strong className="text-[var(--text)]">{formatTrNumber(result.requiredTermGpa)}</strong>
            </span>
            {result.maxAchievableSingleTermGpa !== null && (
              <span>
                4,00 alınırsa tavan AGNO:{" "}
                <strong className="text-[var(--text)]">
                  {formatTrNumber(result.maxAchievableSingleTermGpa)}
                </strong>
              </span>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-[var(--text-muted)]">
        Formül: gereken_ANO = (hedef × (mevcut_{creditMode} + yeni_{creditMode}) − mevcut_AGNO × mevcut_{creditMode}) / yeni_{creditMode}
      </p>
    </div>
  );
}
