import type { CourseLanguage, CourseStatus, GradeLetter } from "./transcript";

export type GradingSystem = "relative" | "absolute";

export interface GradeComponent {
  id: string;
  name: string;
  weight: number;
  score: number | null;
  isFinal?: boolean;
}

export interface PlannedCourseEntry {
  id: string;
  code: string;
  name: string;
  uk: number;
  ects: number;
  status: CourseStatus;
  language: CourseLanguage;
  isPoolCourse: boolean;
  isRepeat: boolean;
  source: "transcript_in_progress" | "curriculum" | "manual";
  targetGrade: GradeLetter | null;
  gradeConfirmed: boolean;
  gradingSystem: GradingSystem;
  finalMinScore: number;
  components: GradeComponent[];
  targetScoreForNeededFinal: number;
}

export interface CourseManualOverride {
  language?: CourseLanguage;
  isPoolCourse?: boolean;
  isCommonUniversityCourse?: boolean;
  electiveReplaced?: boolean;
}

export interface PersistedUserState {
  version: number;
  plannedCourses: PlannedCourseEntry[];
  overrides: Record<string, CourseManualOverride>;
  creditModeOverride?: "UK" | "AKTS";
  entryCohort?: "2021_plus" | "2017_2020";
  excludePoolEnglishAsTurkish?: boolean;
  excludeCommonUniversityCourses?: boolean;
}
