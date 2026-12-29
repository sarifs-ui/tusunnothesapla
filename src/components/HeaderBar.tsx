"use client";

import React, { useRef } from "react";
import { Upload, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  THEME_OPTIONS,
  type AppTheme,
  type ThemeCopy,
} from "@/lib/theme/themes";
import type { CurriculumData } from "@/types/curriculum";
import type { CreditMode } from "@/types/transcript";

interface HeaderBarProps {
  curriculum: CurriculumData;
  isDemo: boolean;
  creditMode: CreditMode;
  detectedCreditMode: CreditMode | null;
  onChangeCreditMode: (mode: CreditMode) => void;
  onImportCurriculum: (file: File) => void;
  importError: string | null;
  onResetFile: () => void;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  copy: ThemeCopy;
}

export function HeaderBar({
  curriculum,
  isDemo,
  creditMode,
  detectedCreditMode,
  onChangeCreditMode,
  onImportCurriculum,
  importError,
  onResetFile,
  theme,
  onChangeTheme,
  copy,
}: HeaderBarProps) {
  const importRef = useRef<HTMLInputElement>(null);

  return (
    <header className="border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-5">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[var(--text)] sm:text-2xl">
              {copy.appTitle}
            </h1>
            {isDemo && (
              <span className="rounded border border-[var(--warn)] bg-[var(--warn-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--warn)]">
                Örnek Veri — Kurgusal
              </span>
            )}
          </div>
          <p className="truncate text-sm text-[var(--text-muted)]">
            {curriculum.programName} · {curriculum.academicYear}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-0.5 rounded border border-[var(--border)] bg-[var(--surface-muted)] p-0.5">
            {(["UK", "AKTS"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeCreditMode(mode)}
                className={`rounded px-2.5 py-1 text-xs font-medium ${
                  creditMode === mode
                    ? "border border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {!isDemo && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => importRef.current?.click()}
                title="CSV veya JSON müfredat içe aktar"
              >
                <Upload className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Müfredat</span>
              </Button>
              <input
                ref={importRef}
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onImportCurriculum(f);
                  e.target.value = "";
                }}
              />
            </>
          )}

          <Button variant="outline" size="sm" onClick={onResetFile}>
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{copy.newPdfButton}</span>
          </Button>

          <select
            aria-label="Tema seç"
            value={theme}
            onChange={(e) => onChangeTheme(e.target.value as AppTheme)}
            className="h-8 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          >
            {THEME_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {(detectedCreditMode === null && !isDemo) || importError ? (
        <div className="border-t border-[var(--border)] bg-[var(--surface-muted)] px-5 py-2">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            {detectedCreditMode === null && !isDemo && (
              <span className="text-[var(--text-muted)]">
                Kredi türü belgede belirtilmedi; varsayılan olarak {creditMode} kullanılıyor.
              </span>
            )}
            {importError && <span className="text-[var(--bad)]">{importError}</span>}
          </div>
        </div>
      ) : null}
    </header>
  );
}
