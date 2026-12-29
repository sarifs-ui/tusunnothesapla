export type GradeLetter =
  | "AA"
  | "BA"
  | "BB"
  | "CB"
  | "CC"
  | "DC"
  | "DD"
  | "FD"
  | "FF"
  | "G"
  | "M"
  | "MF";

export type CourseLanguage = "EN" | "TR" | "UNKNOWN";

export type LanguageSource = "transcript" | "estimated" | "manual";

export type CourseStatus = "Z" | "S";

export type CourseProgressStatus = "completed" | "failed" | "in_progress" | "exempt";

export type CreditMode = "UK" | "AKTS";

export type EntryCohort = "2021_plus" | "2017_2020";

export type TranscriptFormat = "edevlet" | "oys" | "demo";

export interface CourseRecord {
  id: string;
  code: string;
  normalizedCode: string;
  name: string;
  term: string;
  termOrder: number;
  termType: "Güz" | "Bahar" | "Yaz" | "Diğer";
  status: CourseStatus;
  language: CourseLanguage;
  languageSource: LanguageSource;
  isPoolCourse: boolean;
  isCommonUniversityCourse: boolean;
  t?: number | null;
  u?: number | null;
  l?: number | null;
  uk: number;
  ects: number;
  grade: GradeLetter | null;
  progressStatus: CourseProgressStatus;
  rawGrade: string;
  points?: number | null;
  note?: string;
  isPrep: boolean;
  excludedFromGpa: boolean;
  isLatestFlag?: boolean;
  electiveReplaced?: boolean;
}

export interface ReportedSummary {
  gpa: number | null;
  totalUk: number | null;
  totalEcts: number | null;
  sourceLabel?: string;
}

export interface ParseWarning {
  type: "unparsed_line" | "unknown_language" | "estimated_language" | "prep_excluded" | "missing_credit_mode";
  message: string;
  page?: number;
  raw?: string;
}

export interface TranscriptMetadata {
  programName: string | null;
  faculty: string | null;
  instructionLanguage: string | null;
  classAndTerm: string | null;
  detectedCreditMode: CreditMode | null;
  entryYear: number | null;
  termCount: number;
  reportedSummary: ReportedSummary;
}

export interface TranscriptData {
  format: TranscriptFormat;
  isDemo: boolean;
  metadata: TranscriptMetadata;
  courses: CourseRecord[];
  prepCourseCount: number;
  unparsedLines: Array<{ page: number; text: string; reason: string }>;
  warnings: ParseWarning[];
  terms: string[];
  lastTerm: string | null;
}

export interface PositionedToken {
  text: string;
  x0: number;
  x1: number;
  top: number;
  height: number;
  fontSize: number;
}

export interface PositionedIcon {
  codePoint: number;
  x0: number;
  top: number;
}

export interface ExtractedPage {
  pageNumber: number;
  width: number;
  height: number;
  items: PositionedToken[];
  icons: PositionedIcon[];
}
