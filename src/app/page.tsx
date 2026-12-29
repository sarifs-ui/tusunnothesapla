"use client";

import React, { useEffect, useMemo, useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import officialMbgJson from "@data/curricula/mbg-2026-2027.json";
import demoMbgJson from "@data/curricula/demo-mbg.json";
import { UploadScreen } from "@/components/UploadScreen";
import { HeaderBar } from "@/components/HeaderBar";
import { SummaryStrip } from "@/components/SummaryStrip";
import { ParseWarningsBanner } from "@/components/ParseWarningsBanner";
import { EnglishTab } from "@/components/EnglishTab";
import { GradesAndGpaTab } from "@/components/GradesAndGpaTab";
import { TargetGpaTab } from "@/components/TargetGpaTab";
import { extractPdfPages } from "@/lib/parsers/pdfExtractor";
import { parseTranscriptPages } from "@/lib/parsers/transcriptParser";
import { parseImportedCurriculum } from "@/lib/parsers/curriculumImporter";
import { calculateGpa } from "@/lib/calculators/gpaCalculator";
import { computeEnglishRatio } from "@/lib/calculators/englishRatioCalculator";
import { inferUpcomingStartSemester } from "@/lib/calculators/coursePlanner";
import { createDemoTranscript } from "@/lib/data/demoTranscript";
import {
  DEFAULT_FINAL_MIN_SCORE,
  DEFAULT_FINAL_WEIGHT,
  DEFAULT_MIDTERM_WEIGHT,
  round2,
} from "@/lib/constants/iuRules";
import {
  clearPersistedState,
  loadPersistedState,
  savePersistedState,
} from "@/lib/storage/localStore";
import type { CurriculumData } from "@/types/curriculum";
import type { CourseRecord, CreditMode, EntryCohort, TranscriptData } from "@/types/transcript";
import type { CourseManualOverride, PlannedCourseEntry } from "@/types/simulation";
import {
  DEFAULT_THEME,
  getThemeCopy,
  isAppTheme,
  type AppTheme,
} from "@/lib/theme/themes";

function applyThemeClasses(theme: AppTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.classList.toggle("dark", theme === "dark" || theme === "pure_testo");
  root.classList.toggle("theme-pink-slay", theme === "pink_slay");
  root.classList.toggle("theme-pure-testo", theme === "pure_testo");
}

const OFFICIAL_MBG_CURRICULUM = officialMbgJson as unknown as CurriculumData;
const DEMO_CURRICULUM = demoMbgJson as unknown as CurriculumData;

function buildInitialPlannedFromTranscript(transcript: TranscriptData): PlannedCourseEntry[] {
  return transcript.courses
    .filter((c) => !c.isPrep && c.progressStatus === "in_progress")
    .map((c) => ({
      id: `inprog-${c.id}`,
      code: c.code,
      name: c.name,
      uk: c.uk,
      ects: c.ects,
      status: c.status,
      language: c.language === "UNKNOWN" ? "TR" : c.language,
      isPoolCourse: c.isPoolCourse,
      isRepeat: false,
      source: "transcript_in_progress",
      targetGrade: null,
      gradeConfirmed: false,
      gradingSystem: "relative",
      finalMinScore: DEFAULT_FINAL_MIN_SCORE,
      components: [
        { id: "vize", name: "Vize", weight: DEFAULT_MIDTERM_WEIGHT, score: null },
        { id: "final", name: "Final", weight: DEFAULT_FINAL_WEIGHT, score: null, isFinal: true },
      ],
      targetScoreForNeededFinal: 60,
    }));
}

export default function HomePage() {
  const [theme, setTheme] = useState<AppTheme>(DEFAULT_THEME);
  const [transcript, setTranscript] = useState<TranscriptData | null>(null);
  const [realCurriculum, setRealCurriculum] = useState<CurriculumData>(OFFICIAL_MBG_CURRICULUM);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const [creditMode, setCreditMode] = useState<CreditMode>("UK");
  const [entryCohort, setEntryCohort] = useState<EntryCohort>("2021_plus");
  const [excludePoolEnglishAsTurkish, setExcludePool] = useState(false);
  const [excludeCommonUniversityCourses, setExcludeCommon] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, CourseManualOverride>>({});
  const [plannedCourses, setPlannedCourses] = useState<PlannedCourseEntry[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // İlk yüklemede tema (varsayılan koyu/siyah mod) ve localStorage geri yükle
  useEffect(() => {
    const savedTheme = typeof window !== "undefined" ? window.localStorage.getItem("iu_theme") : null;
    const initialTheme: AppTheme = isAppTheme(savedTheme) ? savedTheme : DEFAULT_THEME;
    setTheme(initialTheme);
    applyThemeClasses(initialTheme);

    const saved = loadPersistedState();
    if (saved) {
      setOverrides(saved.overrides ?? {});
      setPlannedCourses(saved.plannedCourses ?? []);
      if (saved.creditModeOverride) setCreditMode(saved.creditModeOverride);
      if (saved.entryCohort) setEntryCohort(saved.entryCohort);
      if (typeof saved.excludePoolEnglishAsTurkish === "boolean") {
        setExcludePool(saved.excludePoolEnglishAsTurkish);
      }
      if (typeof saved.excludeCommonUniversityCourses === "boolean") {
        setExcludeCommon(saved.excludeCommonUniversityCourses);
      }
    }
    setHydrated(true);
  }, []);

  const handleChangeTheme = (next: AppTheme) => {
    setTheme(next);
    applyThemeClasses(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("iu_theme", next);
    }
  };

  const copy = useMemo(() => getThemeCopy(theme), [theme]);

  // Yalnızca gerçek modda kullanıcı düzenlemelerini tarayıcıda sakla (PII yok)
  useEffect(() => {
    if (!hydrated || !transcript || transcript.isDemo) return;
    savePersistedState({
      version: 1,
      plannedCourses,
      overrides,
      creditModeOverride: creditMode,
      entryCohort,
      excludePoolEnglishAsTurkish,
      excludeCommonUniversityCourses,
    });
  }, [
    hydrated,
    transcript,
    plannedCourses,
    overrides,
    creditMode,
    entryCohort,
    excludePoolEnglishAsTurkish,
    excludeCommonUniversityCourses,
  ]);

  const activeCurriculum = transcript?.isDemo ? DEMO_CURRICULUM : realCurriculum;

  const handleFileSelected = async (file: File) => {
    setError(null);
    setImportError(null);
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setError("Lütfen geçerli bir PDF dosyası seçin.");
      return;
    }

    setIsLoading(true);
    try {
      const pages = await extractPdfPages(file);
      const parsed = parseTranscriptPages(pages, realCurriculum.courses);
      setTranscript(parsed);

      if (parsed.metadata.detectedCreditMode) {
        setCreditMode(parsed.metadata.detectedCreditMode);
      } else {
        setCreditMode("UK");
      }

      if (parsed.metadata.entryYear) {
        setEntryCohort(parsed.metadata.entryYear >= 2021 ? "2021_plus" : "2017_2020");
      }

      // Kayıtlı not girişi yoksa devam eden dönem derslerini yükle
      const saved = loadPersistedState();
      if (!saved || saved.plannedCourses.length === 0) {
        setPlannedCourses(buildInitialPlannedFromTranscript(parsed));
      } else {
        setPlannedCourses(saved.plannedCourses);
      }
      setOverrides(saved?.overrides ?? {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF okunurken beklenmeyen bir hata oluştu.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoClick = () => {
    setError(null);
    setImportError(null);
    const demo = createDemoTranscript();
    setTranscript(demo);
    setCreditMode("UK");
    setEntryCohort("2021_plus");
    setOverrides({});
    setExcludePool(false);
    setExcludeCommon(false);
    setPlannedCourses(buildInitialPlannedFromTranscript(demo));
  };

  const handleImportCurriculum = async (file: File) => {
    setImportError(null);
    try {
      const text = await file.text();
      const res = parseImportedCurriculum(file.name, text);
      if (!res.curriculum) {
        setImportError(res.errors.join(" "));
        return;
      }
      setRealCurriculum(res.curriculum);
      if (res.errors.length > 0) {
        setImportError(res.errors[0]);
      }
    } catch {
      setImportError("Müfredat dosyası okunamadı.");
    }
  };

  const handleUpdateOverride = (courseId: string, patch: Partial<CourseManualOverride>) => {
    setOverrides((prev) => ({
      ...prev,
      [courseId]: {
        ...prev[courseId],
        ...patch,
      },
    }));
  };

  const handleClearAllGrades = () => {
    clearPersistedState();
    setOverrides({});
    setExcludePool(false);
    setExcludeCommon(false);
    if (transcript) {
      setPlannedCourses(buildInitialPlannedFromTranscript(transcript));
    } else {
      setPlannedCourses([]);
    }
  };

  // Manuel düzeltmeleri ders listesine uygula
  const effectiveSourceCourses = useMemo<CourseRecord[]>(() => {
    if (!transcript) return [];
    return transcript.courses.map((c) => {
      const ov = overrides[c.id];
      if (!ov) return c;
      return {
        ...c,
        ...(ov.language ? { language: ov.language, languageSource: "manual" as const } : {}),
        ...(typeof ov.isPoolCourse === "boolean" ? { isPoolCourse: ov.isPoolCourse } : {}),
        ...(typeof ov.isCommonUniversityCourse === "boolean"
          ? { isCommonUniversityCourse: ov.isCommonUniversityCourse }
          : {}),
        ...(typeof ov.electiveReplaced === "boolean" ? { electiveReplaced: ov.electiveReplaced } : {}),
      };
    });
  }, [transcript, overrides]);

  const gpaSummary = useMemo(
    () => calculateGpa(effectiveSourceCourses, creditMode),
    [effectiveSourceCourses, creditMode],
  );

  const englishOptions = useMemo(
    () => ({
      graduationEctsTarget: activeCurriculum.graduationEcts,
      minEnglishEctsTarget: activeCurriculum.englishEctsTarget,
      englishRatioRequired: activeCurriculum.englishRatioRequired,
      excludePoolEnglishAsTurkish,
      excludeCommonUniversityCourses,
      entryCohort,
    }),
    [activeCurriculum, excludePoolEnglishAsTurkish, excludeCommonUniversityCourses, entryCohort],
  );

  const englishResult = useMemo(
    () => computeEnglishRatio(effectiveSourceCourses, englishOptions),
    [effectiveSourceCourses, englishOptions],
  );

  const prepEctsExcluded = useMemo(
    () =>
      round2(
        effectiveSourceCourses.filter((c) => c.isPrep).reduce((sum, c) => sum + c.ects, 0),
      ),
    [effectiveSourceCourses],
  );

  const selectedPlannedWeight = useMemo(
    () =>
      round2(
        plannedCourses.reduce(
          (sum, p) => sum + (creditMode === "AKTS" ? p.ects : p.uk),
          0,
        ),
      ),
    [plannedCourses, creditMode],
  );

  const selectedPlannedEcts = useMemo(
    () => round2(plannedCourses.reduce((sum, p) => sum + p.ects, 0)),
    [plannedCourses],
  );

  if (!transcript) {
    return (
      <UploadScreen
        onFileSelected={handleFileSelected}
        onDemoClick={handleDemoClick}
        isLoading={isLoading}
        error={error}
        theme={theme}
        onChangeTheme={handleChangeTheme}
        copy={copy}
      />
    );
  }

  const defaultNextSemester = inferUpcomingStartSemester(transcript);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <HeaderBar
        curriculum={activeCurriculum}
        isDemo={transcript.isDemo}
        creditMode={creditMode}
        detectedCreditMode={transcript.metadata.detectedCreditMode}
        onChangeCreditMode={setCreditMode}
        onImportCurriculum={handleImportCurriculum}
        importError={importError}
        onResetFile={() => {
          setTranscript(null);
          setError(null);
          setImportError(null);
        }}
        theme={theme}
        onChangeTheme={handleChangeTheme}
        copy={copy}
      />

      <SummaryStrip
        gpaSummary={gpaSummary}
        englishResult={englishResult}
        reported={transcript.metadata.reportedSummary}
        prepCourseCount={transcript.prepCourseCount}
        prepEctsExcluded={prepEctsExcluded}
        isDemo={transcript.isDemo}
        copy={copy}
      />

      <ParseWarningsBanner
        warnings={transcript.warnings}
        unparsedLines={transcript.unparsedLines}
      />

      <main className="mx-auto max-w-5xl px-5 py-8">
        <Tabs.Root defaultValue="english">
          <Tabs.List className="mb-8 flex gap-6 border-b border-[var(--border)]">
            <Tabs.Trigger
              value="english"
              className="border-b-2 border-transparent pb-3 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] data-[state=active]:border-[var(--accent)] data-[state=active]:text-[var(--text)]"
            >
              {copy.tabs.english}
            </Tabs.Trigger>
            <Tabs.Trigger
              value="grades"
              className="border-b-2 border-transparent pb-3 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] data-[state=active]:border-[var(--accent)] data-[state=active]:text-[var(--text)]"
            >
              {copy.tabs.grades}
            </Tabs.Trigger>
            <Tabs.Trigger
              value="target"
              className="border-b-2 border-transparent pb-3 text-sm font-medium text-[var(--text-muted)] hover:text-[var(--text)] data-[state=active]:border-[var(--accent)] data-[state=active]:text-[var(--text)]"
            >
              {copy.tabs.target}
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="english">
            <EnglishTab
              courses={gpaSummary.effectiveCourses}
              curriculum={activeCurriculum}
              englishResult={englishResult}
              excludePoolEnglishAsTurkish={excludePoolEnglishAsTurkish}
              onChangeExcludePool={setExcludePool}
              excludeCommonUniversityCourses={excludeCommonUniversityCourses}
              onChangeExcludeCommon={setExcludeCommon}
              entryCohort={entryCohort}
              onChangeEntryCohort={setEntryCohort}
              onUpdateCourseOverride={handleUpdateOverride}
              defaultNextSemester={defaultNextSemester}
              copy={copy}
            />
          </Tabs.Content>

          <Tabs.Content value="grades">
            <GradesAndGpaTab
              existingCourses={effectiveSourceCourses}
              curriculum={activeCurriculum}
              plannedCourses={plannedCourses}
              termAverages={gpaSummary.termAverages}
              onChangePlannedCourses={setPlannedCourses}
              onClearAll={handleClearAllGrades}
              creditMode={creditMode}
              englishOptions={englishOptions}
              copy={copy}
            />
          </Tabs.Content>

          <Tabs.Content value="target">
            <TargetGpaTab
              currentGpa={gpaSummary.gpa}
              currentWeight={gpaSummary.totalGpaWeight}
              selectedPlannedWeight={selectedPlannedWeight}
              selectedPlannedEcts={selectedPlannedEcts}
              creditMode={creditMode}
              copy={copy}
            />
          </Tabs.Content>
        </Tabs.Root>
      </main>
    </div>
  );
}
