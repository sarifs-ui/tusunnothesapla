import { describe, expect, it } from "vitest";
import { calculateTargetGpa } from "./targetGpaCalculator";

describe("targetGpaCalculator", () => {
  it("normal hedef için gereken ANO'yu ve Türkçe mesajı doğru hesaplar", () => {
    const res = calculateTargetGpa({
      currentGpa: 2.5,
      currentWeight: 60,
      targetGpa: 2.75,
      plannedWeight: 20,
      creditMode: "UK",
    });
    expect(res.status).toBe("achievable");
    // (2.75 * 80 - 2.5 * 60) / 20 = (220 - 150) / 20 = 3.50
    expect(res.requiredTermGpa).toBe(3.5);
    expect(res.message).toContain("20 UK'lik dönemde en az 3,50 ANO gerekir.");
  });

  it("hedef 4.00'ü aşarsa imkânsız durumu, tavan AGNO ve minimum dönem sayısını döner", () => {
    const res = calculateTargetGpa({
      currentGpa: 2.5,
      currentWeight: 80,
      targetGpa: 3.0,
      plannedWeight: 20,
      creditMode: "UK",
    });
    expect(res.status).toBe("impossible_single_term");
    // max = (200 + 80) / 100 = 2.80
    expect(res.maxAchievableSingleTermGpa).toBe(2.8);
    // (3.0-2.5)*80 / ((4.0-3.0)*20) = 40 / 20 = 2 dönem
    expect(res.minTermsNeeded).toBe(2);
  });

  it("hedef zaten sağlanıyorsa already_reached döner", () => {
    const res = calculateTargetGpa({
      currentGpa: 3.2,
      currentWeight: 50,
      targetGpa: 2.0,
      plannedWeight: 20,
      creditMode: "UK",
    });
    expect(res.status).toBe("already_reached");
    expect(res.requiredTermGpa).toBe(0);
  });
});
