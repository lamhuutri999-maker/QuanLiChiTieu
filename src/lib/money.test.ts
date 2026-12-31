import { describe, it, expect } from "vitest";
import { splitAmount, splitByWeights, splitByAmounts, formatVND, parseVND, sharesSum } from "./money";

describe("splitAmount (chia đều, dư phân theo thứ tự cố định)", () => {
  it("chia hết", () => {
    expect(splitAmount(300_000, 3)).toEqual([100_000, 100_000, 100_000]);
  });
  it("phân dư +1 cho người đầu", () => {
    const s = splitAmount(100_000, 3);
    expect(s).toEqual([33_334, 33_333, 33_333]);
    expect(sharesSum(s)).toBe(100_000);
  });
  it("dư lớn hơn n vẫn đúng tổng", () => {
    const s = splitAmount(10, 4);
    expect(sharesSum(s)).toBe(10);
    expect(s.reduce((a, b) => a + b, 0)).toBe(10);
  });
  it("n=1 trả về toàn bộ", () => {
    expect(splitAmount(50_000, 1)).toEqual([50_000]);
  });
  it("từ chối input xấu", () => {
    expect(() => splitAmount(-1, 2)).toThrow();
    expect(() => splitAmount(100, 0)).toThrow();
    expect(() => splitAmount(1.5, 2)).toThrow();
  });
});

describe("splitByWeights", () => {
  it("tổng luôn === total", () => {
    const s = splitByWeights(100_000, [1, 2, 1]);
    expect(sharesSum(s)).toBe(100_000);
  });
  it("tỷ lệ đúng tương đối", () => {
    const s = splitByWeights(90_000, [1, 2]);
    expect(s[0]).toBe(30_000);
    expect(s[1]).toBe(60_000);
  });
  it("từ chối tổng trọng số <= 0", () => {
    expect(() => splitByWeights(100, [0, 0])).toThrow();
  });
});

describe("splitByAmounts (một phần chỉ định, còn lại chia đều)", () => {
  it("phần chỉ định + chia đều phần còn lại", () => {
    // 300k, người 0 trả 120k, còn 180k chia đều người 1,2
    const s = splitByAmounts(300_000, [{ index: 0, amount: 120_000 }], 3);
    expect(s).not.toBeNull();
    expect(sharesSum(s!)).toBe(300_000);
    expect(s![1]).toBe(90_000);
    expect(s![2]).toBe(90_000);
  });
  it("chỉ định hết thì tổng chỉ định phải = total", () => {
    const ok = splitByAmounts(100, [{ index: 0, amount: 60 }, { index: 1, amount: 40 }], 2);
    expect(ok).toEqual([60, 40]);
    const bad = splitByAmounts(100, [{ index: 0, amount: 60 }], 1);
    expect(bad).toBeNull();
  });
  it("từ chối chỉ định âm hoặc trùng index", () => {
    expect(splitByAmounts(100, [{ index: 0, amount: -5 }], 2)).toBeNull();
  });
});

describe("formatVND / parseVND", () => {
  it("format có dấu chấm ngăn nghìn và ₫", () => {
    expect(formatVND(1_250_000)).toBe("1.250.000 ₫");
  });
  it("parse các định dạng phổ biến", () => {
    expect(parseVND("1250000")).toBe(1_250_000);
    expect(parseVND("1.250.000")).toBe(1_250_000);
    expect(parseVND("1,250,000")).toBe(1_250_000);
    expect(parseVND(" 50.000 ₫ ")).toBe(50_000);
    expect(parseVND("abc")).toBeNull();
    expect(parseVND("")).toBeNull();
  });
});
