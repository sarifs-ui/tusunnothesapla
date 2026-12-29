import type { CourseLanguage, CourseStatus, LanguageSource } from "./transcript";

export interface PoolRuleDetail {
  requiredCount: number;
  requiredEcts: number;
  description: string;
}

export interface SemesterTarget {
  requiredEcts: number;
  compulsoryEcts: number;
  electiveEcts: number;
  withPoolEcts: number;
  note?: string;
}

export interface CurriculumCourse {
  code: string;
  name: string;
  semester: number;
  termType: "Güz" | "Bahar";
  status: CourseStatus;
  electiveGroup: string | null;
  t: number;
  u: number;
  l: number;
  uk: number;
  ects: number;
  language: CourseLanguage;
  languageSource: LanguageSource;
  isPoolCourse: boolean;
  excludedForMbg?: boolean;
  exclusionNote?: string;
}

export interface CurriculumData {
  id: string;
  ebsId?: string;
  programName: string;
  faculty: string;
  academicYear: string;
  source: "official_pdf" | "ebs_live" | "ebs_cache" | "imported" | "demo";
  sourceLabel: string;
  isDemo?: boolean;
  graduationEcts: number;
  baseCurriculumEcts: number;
  poolEcts: number;
  englishRatioRequired: number;
  englishEctsTarget: number;
  languageNotice: string;
  poolRules: {
    cohort2021AndAfter: PoolRuleDetail;
    cohort2017To2020: PoolRuleDetail;
    documentDiscrepancyNote: string;
  };
  semesterTargets: Record<string, SemesterTarget>;
  courses: CurriculumCourse[];
}

export interface CurriculumIndexEntry {
  id: string;
  ebsId?: string;
  programName: string;
  faculty: string;
  academicYear: string;
  file: string;
  graduationEcts: number;
  englishEctsTarget: number;
  isDefault?: boolean;
}
