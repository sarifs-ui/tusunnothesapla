import { describe, expect, it } from "vitest";
import { calculateCourseScore, roundHalfUp } from "./courseScoreCalculator";

describe("courseScoreCalculator", () => {
  it("ağırlık toplamı 100 değilse hata verir", () => {
    const res = calculateCourseScore(
      [
        { id: "v", name: "Vize", weight: 30, score: 70 },
        { id: "f", name: "Final", weight: 60, score: 80, isFinal: true },
      ],
      "relative",
    );
    expect(res.weightsValid).toBe(false);
    expect(res.weightError).toContain("%100");
  });

  it("final ağırlığı %50-%70 dışındaysa yönetmelik notu gösterir", () => {
    const res = calculateCourseScore(
      [
        { id: "v", name: "Vize", weight: 60, score: 70 },
        { id: "f", name: "Final", weight: 40, score: 80, isFinal: true },
      ],
      "relative",
    );
    expect(res.weightsValid).toBe(true);
    expect(res.finalWeightNotice).toContain("Madde 20(4)");
  });

  it("final alt sınırı (40) altındaysa HBN yüksek olsa da doğrudan FF verir", () => {
    const res = calculateCourseScore(
      [
        { id: "v", name: "Vize", weight: 40, score: 100 },
        { id: "f", name: "Final", weight: 60, score: 39, isFinal: true },
      ],
      "absolute",
      40,
    );
    expect(res.failedFinalThreshold).toBe(true);
    expect(res.suggestedGrade).toBe("FF");
    expect(res.isEstimate).toBe(false);
  });

  it("MDS Tablo 1'de 0.50 yukarı yuvarlayarak kesin harf üretir", () => {
    expect(roundHalfUp(87.5)).toBe(88);
    const res = calculateCourseScore(
      [
        { id: "v", name: "Vize", weight: 40, score: 85 },
        { id: "f", name: "Final", weight: 60, score: 90, isFinal: true },
      ],
      "absolute",
    );
    expect(res.hbn).toBe(88);
    expect(res.suggestedGrade).toBe("AA");
    expect(res.isEstimate).toBe(false);
  });

  it("BDS'de HBN < 35 doğrudan FF, arası Tablo 2 tahmindir", () => {
    const low = calculateCourseScore(
      [
        { id: "v", name: "Vize", weight: 40, score: 20 },
        { id: "f", name: "Final", weight: 60, score: 42, isFinal: true },
      ],
      "relative",
    );
    expect(low.hbn).toBe(33.2);
    expect(low.suggestedGrade).toBe("FF");
    expect(low.isEstimate).toBe(false);

    const mid = calculateCourseScore(
      [
        { id: "v", name: "Vize", weight: 40, score: 65 },
        { id: "f", name: "Final", weight: 60, score: 75, isFinal: true },
      ],
      "relative",
    );
    expect(mid.hbn).toBe(71);
    expect(mid.suggestedGrade).toBe("BA");
    expect(mid.isEstimate).toBe(true);
  });

  it("yalnızca vize girildiyse gereken finali max(hesap, alt_sinir) olarak bulur", () => {
    const easy = calculateCourseScore(
      [
        { id: "v", name: "Vize", weight: 40, score: 100 },
        { id: "f", name: "Final", weight: 60, score: null, isFinal: true },
      ],
      "relative",
      40,
      60,
    );
    // 60 - 40 = 20 -> 20 / 0.6 = 33.33 -> alt sınır 40 uygulanır
    expect(easy.requiredFinalScore).toBe(40);
    expect(easy.requiredFinalPossible).toBe(true);

    const impossible = calculateCourseScore(
      [
        { id: "v", name: "Vize", weight: 40, score: 10 },
        { id: "f", name: "Final", weight: 60, score: null, isFinal: true },
      ],
      "relative",
      40,
      80,
    );
    expect(impossible.requiredFinalPossible).toBe(false);
    expect(impossible.requiredFinalScore).toBeGreaterThan(100);
  });
});
