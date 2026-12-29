"use client";

import React, { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import type { ParseWarning } from "@/types/transcript";

interface ParseWarningsBannerProps {
  warnings: ParseWarning[];
  unparsedLines: Array<{ page: number; text: string; reason: string }>;
}

export function ParseWarningsBanner({ warnings, unparsedLines }: ParseWarningsBannerProps) {
  const [expanded, setExpanded] = useState(false);
  if (warnings.length === 0 && unparsedLines.length === 0) return null;

  return (
    <div className="border-b border-[var(--border)] bg-[var(--surface-muted)] px-5 py-2.5">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--warn)]" />
            {warnings.map((w, i) => (
              <span key={`${w.type}-${i}`}>{w.message}</span>
            ))}
          </div>

          {unparsedLines.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text)] hover:underline"
            >
              <span>Okunamayan satırlar ({unparsedLines.length})</span>
              {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        {expanded && unparsedLines.length > 0 && (
          <div className="mt-2 max-h-48 overflow-y-auto rounded border border-[var(--border)] bg-[var(--surface)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]">
                <tr>
                  <th className="px-2.5 py-1.5 font-medium">Sayfa</th>
                  <th className="px-2.5 py-1.5 font-medium">Satır</th>
                  <th className="px-2.5 py-1.5 font-medium">Neden</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {unparsedLines.map((ln, idx) => (
                  <tr key={idx}>
                    <td className="px-2.5 py-1.5 tabular-nums text-[var(--text-muted)]">{ln.page}</td>
                    <td className="px-2.5 py-1.5 font-mono text-[11px] text-[var(--text)]">{ln.text}</td>
                    <td className="px-2.5 py-1.5 text-[var(--text-muted)]">{ln.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
