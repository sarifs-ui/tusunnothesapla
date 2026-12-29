import { describe, expect, it } from "vitest";
import { parseTranscriptPages } from "./transcriptParser";
import type { ExtractedPage, PositionedToken } from "@/types/transcript";
import type { CurriculumCourse } from "@/types/curriculum";

function tok(text: string, x0: number, top: number): PositionedToken {
  return { text, x0, x1: x0 + text.length * 4, top, height: 8, fontSize: 8 };
}

describe("transcriptParser", () => {
  it("Format A (e-Devlet): PREP hariç tutar, dili sütundan okur, PII alanlarını atar", () => {
    const pages: ExtractedPage[] = [
      {
        pageNumber: 1,
        width: 595,
        height: 842,
        icons: [],
        items: [
          tok("Yükseköğretim", 200, 20),
          tok("Kurulu", 260, 20),
          tok("Not", 300, 20),
          tok("Döküm", 320, 20),
          tok("Belgesi", 350, 20),
          // PII satırları (elenmeli)
          tok("T.C.", 20, 70),
          tok("Kimlik", 40, 70),
          tok("No:", 70, 70),
          tok("12345678901", 95, 70),
          tok("Öğrenci", 20, 82),
          tok("No:", 60, 82),
          tok("0000000001", 80, 82),
          tok("Adı", 20, 94),
          tok("(Given", 40, 94),
          tok("Name):", 70, 94),
          tok("SAHTEISIM", 110, 94),
          // Metadata
          tok("Programı/ABD/ASD", 20, 140),
          tok("Moleküler", 110, 140),
          tok("Biyoloji", 160, 140),
          tok("Kredi", 360, 200),
          tok("Türü", 385, 200),
          tok("Ulusal", 420, 200),
          // Tablo başlığı
          tok("2024-2025", 20, 240),
          tok("Akademik", 65, 240),
          tok("Yılı", 105, 240),
          tok("Güz", 125, 240),
          tok("Dönemi", 145, 240),
          tok("Dersin", 265, 240),
          tok("Statüsü", 290, 240),
          tok("Öğretim", 321, 240),
          tok("Dili", 352, 240),
          tok("T", 375, 240),
          tok("U", 400, 240),
          tok("UK", 422, 240),
          tok("AKTS", 444, 240),
          tok("Not", 478, 240),
          tok("Puan", 502, 240),
          tok("Açıklama", 532, 240),
          // Hazırlık satırı
          tok("PREP0004", 25, 260),
          tok("HAZIRLIK", 75, 260),
          tok("Z", 288, 260),
          tok("Tr", 339, 260),
          tok("-", 376, 260),
          tok("-", 401, 260),
          tok("-", 426, 260),
          tok("30", 454, 260),
          tok("G", 481, 260),
          tok("0", 508, 260),
          tok("HAZ", 536, 260),
          // Normal TR ders
          tok("TEST1001", 25, 275),
          tok("Genel", 75, 275),
          tok("Matematik", 100, 275),
          tok("Z", 288, 275),
          tok("Tr", 339, 275),
          tok("2", 376, 275),
          tok("2", 401, 275),
          tok("3", 426, 275),
          tok("6", 454, 275),
          tok("BB", 481, 275),
          tok("9", 508, 275),
          // Normal EN ders
          tok("TEST1002", 25, 290),
          tok("Science", 75, 290),
          tok("Reading", 110, 290),
          tok("Z", 288, 290),
          tok("İng", 339, 290),
          tok("2", 376, 290),
          tok("0", 401, 290),
          tok("2", 426, 290),
          tok("2", 454, 290),
          tok("AA", 481, 290),
          tok("8", 508, 290),
          // * ön ekli AGNO dışı ders
          tok("*TEST1099", 25, 305),
          tok("Ek", 75, 305),
          tok("Ders", 90, 305),
          tok("S", 288, 305),
          tok("Tr", 339, 305),
          tok("2", 376, 305),
          tok("0", 401, 305),
          tok("2", 426, 305),
          tok("3", 454, 305),
          tok("FF", 481, 305),
          tok("0", 508, 305),
          // Dönem özeti
          tok("DNO:3.40", 29, 325),
          tok("GNO:3.40", 94, 325),
          tok("TUK:5", 265, 325),
          tok("TAKTS:8", 324, 325),
        ],
      },
    ];

    const parsed = parseTranscriptPages(pages);
    expect(parsed.format).toBe("edevlet");
    expect(parsed.metadata.detectedCreditMode).toBe("UK");
    expect(parsed.prepCourseCount).toBe(1);
    expect(parsed.courses).toHaveLength(4);
    expect(parsed.courses[0].isPrep).toBe(true);
    expect(parsed.courses[1].language).toBe("TR");
    expect(parsed.courses[2].language).toBe("EN");
    expect(parsed.courses[2].languageSource).toBe("transcript");
    expect(parsed.courses[3].excludedFromGpa).toBe(true);
    expect(parsed.metadata.reportedSummary.gpa).toBe(3.4);
    // Çıktıda hiçbir PII olmamalı
    const serialized = JSON.stringify(parsed);
    expect(serialized).not.toContain("12345678901");
    expect(serialized).not.toContain("SAHTEISIM");
    expect(parsed.unparsedLines).toHaveLength(0);
  });

  it("Format B (ÖYS): çok satırlı ders adını birleştirir, müfredattan dil eşleştirir, okunamayanı raporlar", () => {
    const curriculum: CurriculumCourse[] = [
      {
        code: "FAKE1002",
        name: "SAMPLE BIOLOGY",
        semester: 1,
        termType: "Güz",
        status: "Z",
        electiveGroup: null,
        t: 3,
        u: 0,
        l: 0,
        uk: 3,
        ects: 5,
        language: "EN",
        languageSource: "estimated",
        isPoolCourse: false,
      },
    ];

    const pages: ExtractedPage[] = [
      {
        pageNumber: 1,
        width: 595,
        height: 842,
        icons: [{ codePoint: 0xf14a, x0: 540, top: 210 }],
        items: [
          tok("TRANSKRİPT", 220, 40),
          tok("BELGESİ", 290, 40),
          tok("T.C.", 50, 70),
          tok("Kimlik", 70, 70),
          tok("No", 95, 70),
          tok(":", 110, 70),
          tok("99999999999", 120, 70),
          tok("Program", 50, 100),
          tok(":", 100, 100),
          tok("Örnek", 110, 100),
          tok("Lisans", 140, 100),
          tok("2024-2025", 50, 140),
          tok("/", 115, 140),
          tok("Güz", 125, 140),
          tok("Ders", 58, 170),
          tok("Kodu", 80, 170),
          tok("Ders", 122, 170),
          tok("Adı", 145, 170),
          tok("Not", 233, 170),
          tok("Kredi", 304, 170),
          tok("Akts", 381, 170),
          tok("Zor/Seç", 449, 170),
          tok("Son", 527, 170),
          // Çok satırlı ders adı (üst parça y=200, çapa y=210, alt parça y=220)
          tok("SAMPLE", 122, 200),
          tok("FAKE1002", 58, 210),
          tok("AA", 235, 210),
          tok("3", 312, 210),
          tok("5", 388, 210),
          tok("Var", 458, 210),
          tok("BIOLOGY", 122, 220),
          // Devam eden notu boş ders
          tok("FAKE1003", 58, 260),
          tok("Deneme", 122, 260),
          tok("Dersi", 160, 260),
          tok("2", 312, 260),
          tok("4", 388, 260),
          tok("Yok", 458, 260),
          // Okunamayan gürültü satırı
          tok("???", 58, 290),
          tok("BOZUK_SATIR", 80, 290),
          // Özet satırı
          tok("Toplam", 237, 340),
          tok("Kredi", 272, 340),
          tok(":", 295, 340),
          tok("3", 302, 340),
          tok("Toplam", 361, 340),
          tok("Akts", 396, 340),
          tok(":", 416, 340),
          tok("5", 422, 340),
          tok("AGNO", 479, 340),
          tok(":", 506, 340),
          tok("4.00", 513, 340),
        ],
      },
    ];

    const parsed = parseTranscriptPages(pages, curriculum);
    expect(parsed.format).toBe("oys");
    expect(parsed.metadata.detectedCreditMode).toBeNull();
    expect(parsed.courses).toHaveLength(2);
    expect(parsed.courses[0].name).toBe("SAMPLE BIOLOGY");
    expect(parsed.courses[0].language).toBe("EN");
    expect(parsed.courses[0].languageSource).toBe("estimated");
    expect(parsed.courses[0].status).toBe("Z");
    expect(parsed.courses[0].isLatestFlag).toBe(true);
    expect(parsed.courses[1].progressStatus).toBe("in_progress");
    expect(parsed.courses[1].status).toBe("S");
    expect(parsed.unparsedLines).toHaveLength(1);
    expect(JSON.stringify(parsed)).not.toContain("99999999999");
  });

  it("Format A (e-Devlet): yıldızlı ayrı token, Erasmus kodu/eşdeğerlik, boş dönem ve dipnot satırlarını doğru işler", () => {
    const pages: ExtractedPage[] = [
      {
        pageNumber: 1,
        width: 595,
        height: 842,
        icons: [],
        items: [
          tok("Yükseköğretim", 200, 20),
          tok("Kurulu", 260, 20),
          tok("Not", 300, 20),
          tok("Döküm", 320, 20),
          tok("Belgesi", 350, 20),
          // "Akademik Yılı" olmadan dönem başlığı + sütun başlığı aynı satırda
          tok("2024-2025", 20, 120),
          tok("Güz", 65, 120),
          tok("Dönemi", 85, 120),
          tok("Dersin", 265, 120),
          tok("Statüsü", 290, 120),
          tok("Öğretim", 321, 120),
          tok("Dili", 352, 120),
          tok("AKTS", 444, 120),
          tok("Not", 478, 120),
          tok("Puan", 502, 120),
          tok("Açıklama", 532, 120),
          // Yıldız ayrı token olarak gelen ders
          tok("*", 20, 140),
          tok("ODGS0001", 28, 140),
          tok("ÖRNEK", 75, 140),
          tok("SANAT", 105, 140),
          tok("S", 288, 140),
          tok("Tr", 339, 140),
          tok("1", 376, 140),
          tok("0", 401, 140),
          tok("1", 426, 140),
          tok("1", 454, 140),
          tok("G", 481, 140),
          tok("0", 508, 140),
          tok("G", 536, 140),
          // 1 harf + 4 rakam Erasmus kodu
          tok("X0054", 25, 155),
          tok("SAMPLE", 75, 155),
          tok("CELL", 110, 155),
          tok("[E]", 135, 155),
          tok("Z", 288, 155),
          tok("İng.", 339, 155),
          tok("3", 376, 155),
          tok("0", 401, 155),
          tok("3", 426, 155),
          tok("6", 454, 155),
          tok("BB", 481, 155),
          tok("9", 508, 155),
          tok("TKR", 536, 155),
          // Eşdeğerlik alt tablosu
          tok("SAMPLE", 25, 175),
          tok("UNIVERSITY", 65, 175),
          tok("Ders", 25, 190),
          tok("Kodu", 50, 190),
          tok("Ders", 80, 190),
          tok("Adı", 105, 190),
          tok("Kredi", 200, 190),
          tok("AKTS", 240, 190),
          tok("Not", 280, 190),
          tok("Eşdeğer", 320, 190),
          tok("X0054", 25, 205),
          tok("SAMPLE", 75, 205),
          tok("CELL", 110, 205),
          tok("3.0", 200, 205),
          tok("6.0", 240, 205),
          tok("BB", 280, 205),
          tok("FAKE2095", 320, 205),
          // Dönem özeti
          tok("DNO:3.00", 29, 225),
          tok("GNO:3.00", 94, 225),
          tok("TUK:3", 265, 225),
          tok("TAKTS:7", 324, 225),
          // Boş gelecek dönem (TUK:0 TAKTS:0 önceki toplamı ezmemeli)
          tok("2026-2027", 20, 250),
          tok("Bahar", 65, 250),
          tok("Dönemi", 95, 250),
          tok("Bu", 25, 265),
          tok("dönem", 40, 265),
          tok("ders", 70, 265),
          tok("almamıştır.", 95, 265),
          tok("DNO:0.00", 29, 280),
          tok("GNO:3.00", 94, 280),
          tok("TUK:0", 265, 280),
          tok("TAKTS:0", 324, 280),
          // Sayfa dipnotu
          tok("mobile", 25, 310),
          tok("applications", 60, 310),
          tok("\"CoHE", 120, 310),
          tok("Mobile", 150, 310),
          tok("Application\".", 185, 310),
          tok("1", 250, 310),
          tok("/", 260, 310),
          tok("3", 270, 310),
        ],
      },
    ];

    const parsed = parseTranscriptPages(pages);
    expect(parsed.unparsedLines).toHaveLength(0);
    expect(parsed.courses).toHaveLength(2);
    expect(parsed.courses[0].normalizedCode).toBe("ODGS0001");
    expect(parsed.courses[0].excludedFromGpa).toBe(true);
    expect(parsed.courses[1].code).toBe("X0054");
    expect(parsed.courses[1].normalizedCode).toBe("FAKE2095");
    expect(parsed.courses[1].language).toBe("EN");
    expect(parsed.metadata.reportedSummary.totalUk).toBe(3);
    expect(parsed.metadata.reportedSummary.totalEcts).toBe(7);
  });
});
