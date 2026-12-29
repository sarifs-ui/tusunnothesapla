export type AppTheme = "dark" | "light" | "pink_slay" | "pure_testo";

export const DEFAULT_THEME: AppTheme = "dark";

export const THEME_OPTIONS: ReadonlyArray<{ id: AppTheme; label: string }> = [
  { id: "dark", label: "Koyu" },
  { id: "light", label: "Açık" },
  { id: "pink_slay", label: "Pink Slay" },
  { id: "pure_testo", label: "Pure Testo" },
];

export function isAppTheme(value: string | null): value is AppTheme {
  return value === "dark" || value === "light" || value === "pink_slay" || value === "pure_testo";
}

export interface ThemeCopy {
  appTitle: string;
  uploadTitle: string;
  uploadPrompt: string;
  uploadLoading: string;
  uploadFormats: string;
  demoButton: string;
  privacyNote: string;
  newPdfButton: string;
  tabs: {
    english: string;
    grades: string;
    target: string;
  };
  summary: {
    agnoLabel: (creditMode: string) => string;
    totalUkText: (uk: string) => string;
    completedEctsLabel: string;
    gradRemaining: (ects: string) => string;
    gradDone: string;
    takenRatioLabel: string;
    takenRatioSub: (en: string, total: string) => string;
    targetEnglishLabel: string;
    targetMet: string;
    targetMissing: (ects: string) => string;
  };
  englishTab: {
    ectsProgressLabel: string;
    takenRatioInline: (ratio: string, en: string, total: string) => string;
    ukProgressLabel: string;
    ukInfoNote: string;
    plannerTitle: string;
    poolTitle: string;
    takenCoursesTitle: (count: number) => string;
    editHint: string;
  };
  gradesTab: {
    termAnoLabel: string;
    projectedAgnoLabel: string;
    engProjectionLabel: string;
    coursesTitle: (count: number) => string;
    scenariosTitle: string;
    completedTermsTitle: string;
  };
  targetTab: {
    currentAgnoLabel: string;
    targetAgnoLabel: string;
    plannedWeightLabel: (creditMode: string) => string;
  };
}

const STANDARD_COPY: ThemeCopy = {
  appTitle: "İÜ Transkript Hesaplayıcı",
  uploadTitle: "İÜ Transkript ve %30 İngilizce Hesaplayıcı",
  uploadPrompt: "Transkript PDF dosyasını bırakın veya seçin",
  uploadLoading: "PDF okunuyor...",
  uploadFormats: "e-Devlet / YÖK veya İÜ ÖYS Not Kartı (.pdf)",
  demoButton: "Örnek Transkript ile Dene",
  privacyNote: "Verileriniz tarayıcınızdan dışarı çıkmaz.",
  newPdfButton: "Yeni PDF",
  tabs: {
    english: "İngilizce",
    grades: "Notlar ve AGNO",
    target: "Hedef",
  },
  summary: {
    agnoLabel: (m) => `AGNO (${m})`,
    totalUkText: (uk) => `Toplam ${uk} UK`,
    completedEctsLabel: "Tamamlanan AKTS",
    gradRemaining: (e) => `Mezuniyete ${e} AKTS`,
    gradDone: "Mezuniyet AKTS tamamlandı",
    takenRatioLabel: "Alınan AKTS İngilizce Oranı",
    takenRatioSub: (en, total) => `${en} / ${total} alınan AKTS`,
    targetEnglishLabel: "İngilizce Mezuniyet Hedefi",
    targetMet: "Hedef sağlandı",
    targetMissing: (e) => `${e} AKTS eksik`,
  },
  englishTab: {
    ectsProgressLabel: "İngilizce AKTS (Resmi Kriter)",
    takenRatioInline: (r, en, t) => `Alınan AKTS oranı: %${r} (${en} / ${t})`,
    ukProgressLabel: "İngilizce UK",
    ukInfoNote: "Bilgi amaçlı; mezuniyet ölçütü AKTS",
    plannerTitle: "Gelecek Dönemler İngilizce Ders Seçenekleri",
    poolTitle: "Havuz Dersi ve Filtre Seçenekleri",
    takenCoursesTitle: (n) => `Alınan Dersler (${n})`,
    editHint: "Dil veya Bölüm/Havuz etiketine tıklayarak düzeltebilirsiniz.",
  },
  gradesTab: {
    termAnoLabel: "Dönem Ortalaması (ANO)",
    projectedAgnoLabel: "Tahmini Yeni AGNO",
    engProjectionLabel: "Dönem Sonu İngilizce Projeksiyonu",
    coursesTitle: (n) => `Dönem Dersleri ve Not Girişi (${n})`,
    scenariosTitle: "Hızlı Senaryo Tablosu",
    completedTermsTitle: "Biten Dönemler",
  },
  targetTab: {
    currentAgnoLabel: "Mevcut AGNO / Ağırlık",
    targetAgnoLabel: "Hedef AGNO (0,00 – 4,00)",
    plannedWeightLabel: (m) => `Önündeki Dönem Yükü (${m})`,
  },
};

const PINK_SLAY_COPY: ThemeCopy = {
  appTitle: "İÜ Slay Transkript",
  uploadTitle: "İÜ Slay Transkript & %30 Eng Tracker",
  uploadPrompt: "PDF'i bırak bestie, hemen bakalım",
  uploadLoading: "PDF taranıyor, bir saniye bestie...",
  uploadFormats: "e-Devlet / YÖK ya da İÜ ÖYS Not Kartı (.pdf)",
  demoButton: "Demo ile Vibe Check Yap",
  privacyNote: "Verilerin sadece sende kalıyor, sıfır drama.",
  newPdfButton: "Yeni PDF",
  tabs: {
    english: "%30 Eng Era",
    grades: "Notlar & GPA Slay",
    target: "Manifest Hedef",
  },
  summary: {
    agnoLabel: (m) => `GPA Vibe (${m})`,
    totalUkText: (uk) => `Toplam ${uk} UK`,
    completedEctsLabel: "Biten AKTS",
    gradRemaining: (e) => `Mezuniyete ${e} AKTS kaldı`,
    gradDone: "Mezuniyet AKTS fullendi",
    takenRatioLabel: "Alınan Eng AKTS Oranı",
    takenRatioSub: (en, total) => `${en} / ${total} alınan AKTS`,
    targetEnglishLabel: "Mezuniyet Eng Hedefi",
    targetMet: "Ate attın, hedef tamam",
    targetMissing: (e) => `${e} AKTS kaldı, halledersin`,
  },
  englishTab: {
    ectsProgressLabel: "İngilizce AKTS (Mezuniyet Kriteri)",
    takenRatioInline: (r, en, t) => `Alınan Eng oranı: %${r} (${en} / ${t})`,
    ukProgressLabel: "İngilizce UK",
    ukInfoNote: "Sadece bilgi amaçlı, olay AKTS'de",
    plannerTitle: "Gelecek Dönem Eng Ders Seçenekleri",
    poolTitle: "Havuz & Filtre Ayarları",
    takenCoursesTitle: (n) => `Alınan Dersler · Receipts (${n})`,
    editHint: "Dil ya da Bölüm/Havuz etiketine dokunup düzeltebilirsin.",
  },
  gradesTab: {
    termAnoLabel: "Dönem ANO",
    projectedAgnoLabel: "Yeni GPA Glow-Up",
    engProjectionLabel: "Dönem Sonu Eng Vibe",
    coursesTitle: (n) => `Dönem Dersleri & Notlar (${n})`,
    scenariosTitle: "Hızlı Senaryolar (Delulu mu Real mi)",
    completedTermsTitle: "Geçmiş Dönemler (Throwback)",
  },
  targetTab: {
    currentAgnoLabel: "Şu Anki GPA",
    targetAgnoLabel: "Manifest AGNO (0,00 – 4,00)",
    plannedWeightLabel: (m) => `Önündeki Dönem Yükü (${m})`,
  },
};

const PURE_TESTO_COPY: ThemeCopy = {
  appTitle: "İÜ GRIND & AGNO MAKİNESİ",
  uploadTitle: "İÜ AGNO & %30 İNGİLİZCE SAVAŞ ODASI",
  uploadPrompt: "PDF'i buraya fırlat, gerçeklerle yüzleş",
  uploadLoading: "PDF parçalanıyor...",
  uploadFormats: "e-Devlet / YÖK veya İÜ ÖYS Not Kartı (.pdf)",
  demoButton: "Demo ile Test Et",
  privacyNote: "Veriler cihazdan çıkmaz. Tam gizlilik, sıfır sızıntı.",
  newPdfButton: "YENİ PDF",
  tabs: {
    english: "İNGİLİZCE CEPHESİ",
    grades: "NOTLAR & PR",
    target: "HEDEF KİLİTLE",
  },
  summary: {
    agnoLabel: (m) => `AGNO PR (${m})`,
    totalUkText: (uk) => `TOPLAM ${uk} UK`,
    completedEctsLabel: "BASILAN AKTS",
    gradRemaining: (e) => `MEZUNİYETE ${e} AKTS`,
    gradDone: "MEZUNİYET AKTS TAMAM",
    takenRatioLabel: "ALINAN İNGİLİZCE ORANI",
    takenRatioSub: (en, total) => `${en} / ${total} alınan AKTS`,
    targetEnglishLabel: "HEDEF İNGİLİZCE AKTS",
    targetMet: "GÖREV TAMAMLANDI",
    targetMissing: (e) => `${e} AKTS KALDI, LOCK IN`,
  },
  englishTab: {
    ectsProgressLabel: "İNGİLİZCE AKTS (RESMİ KRİTER)",
    takenRatioInline: (r, en, t) => `Alınan oran: %${r} (${en} / ${t})`,
    ukProgressLabel: "İNGİLİZCE UK",
    ukInfoNote: "Bilgi amaçlı; mezuniyet ölçütü AKTS",
    plannerTitle: "GELECEK DÖNEM İNGİLİZCE DERSLERİ",
    poolTitle: "HAVUZ & FİLTRE MODLARI",
    takenCoursesTitle: (n) => `TAMAMLANAN DERSLER (${n})`,
    editHint: "Dil veya Bölüm/Havuz etiketine tıkla, anında güncelle.",
  },
  gradesTab: {
    termAnoLabel: "DÖNEM ANO",
    projectedAgnoLabel: "YENİ AGNO PR",
    engProjectionLabel: "DÖNEM SONU İNGİLİZCE",
    coursesTitle: (n) => `AKTİF DÖNEM DERSLERİ (${n})`,
    scenariosTitle: "SENARYO TABLOSU (BAHANESİZ)",
    completedTermsTitle: "GEÇİLEN DÖNEMLER",
  },
  targetTab: {
    currentAgnoLabel: "MEVCUT AGNO",
    targetAgnoLabel: "HEDEF AGNO (0,00 – 4,00)",
    plannedWeightLabel: (m) => `DÖNEM YÜKÜ (${m})`,
  },
};

export function getThemeCopy(theme: AppTheme): ThemeCopy {
  if (theme === "pink_slay") return PINK_SLAY_COPY;
  if (theme === "pure_testo") return PURE_TESTO_COPY;
  return STANDARD_COPY;
}
