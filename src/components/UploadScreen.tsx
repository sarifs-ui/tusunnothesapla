"use client";

import React, { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  THEME_OPTIONS,
  type AppTheme,
  type ThemeCopy,
} from "@/lib/theme/themes";

interface UploadScreenProps {
  onFileSelected: (file: File) => void;
  onDemoClick: () => void;
  isLoading: boolean;
  error: string | null;
  theme: AppTheme;
  onChangeTheme: (theme: AppTheme) => void;
  copy: ThemeCopy;
}

export function UploadScreen({
  onFileSelected,
  onDemoClick,
  isLoading,
  error,
  theme,
  onChangeTheme,
  copy,
}: UploadScreenProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    e.target.value = "";
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center px-4 py-12">
      <div className="mb-8 flex items-start justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--text)]">
          {copy.uploadTitle}
        </h1>
        <select
          aria-label="Tema seç"
          value={theme}
          onChange={(e) => onChangeTheme(e.target.value as AppTheme)}
          className="h-8 shrink-0 rounded border border-[var(--border)] bg-[var(--surface)] px-2 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
        >
          {THEME_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center justify-center rounded border border-dashed px-6 py-12 text-center transition-colors ${
          dragging
            ? "border-[var(--accent)] bg-[var(--accent-subtle)]"
            : "border-[var(--border)] bg-[var(--surface)] hover:border-[var(--text-muted)]"
        }`}
      >
        <FileUp className="mb-3 h-5 w-5 text-[var(--text-muted)]" />
        <p className="text-sm font-medium text-[var(--text)]">
          {isLoading ? copy.uploadLoading : copy.uploadPrompt}
        </p>
        <p className="mt-1 text-xs text-[var(--text-muted)]">
          {copy.uploadFormats}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={handleChange}
          disabled={isLoading}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded border border-[var(--bad)] bg-[var(--bad-subtle)] px-3 py-2 text-xs text-[var(--bad)]"
        >
          {error}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between gap-3">
        <Button variant="outline" size="sm" onClick={onDemoClick} disabled={isLoading}>
          {copy.demoButton}
        </Button>
      </div>

      <p className="mt-6 text-xs text-[var(--text-muted)]">
        {copy.privacyNote}
      </p>

      <p className="mt-4 rounded border border-[var(--warn)] bg-[var(--warn-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--warn)]">
        DANGER DANGER bu site bilgilendirme veya fikir edinme amaçlıdır karar vermeden önce bir de kendiniz hesabınızı tartın. geliştirici ekibin(claude gemini ve ben) sorumluluk kabul etmiyoruz
      </p>
    </main>
  );
}
