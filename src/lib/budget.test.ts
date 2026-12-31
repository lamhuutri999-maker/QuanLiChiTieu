import { describe, it, expect } from "vitest";
import { budgetUsage, sumByCategory } from "./budget";

describe("budgetUsage", () => {
  it("không có ngân sách", () => {
    expect(budgetUsage(100_000, null).level).toBe("none");
  });
  it("dưới 80% -> ok", () => {
    expect(budgetUsage(700_000, 1_000_000).level).toBe("ok");
  });
  it("đúng 80% -> warn80", () => {
    expect(budgetUsage(800_000, 1_000_000).level).toBe("warn80");
  });
  it("đúng 100% -> full100", () => {
    expect(budgetUsage(1_000_000, 1_000_000).level).toBe("full100");
  });
  it("vượt -> over", () => {
    const u = budgetUsage(1_200_000, 1_000_000);
    expect(u.level).toBe("over");
    expect(u.percent).toBe(120);
  });
});

describe("sumByCategory", () => {
  it("cộng theo danh mục, null gom vào __uncategorized__", () => {
    const m = sumByCategory([
      { categoryId: "a", amount: 10 },
      { categoryId: "a", amount: 5 },
      { categoryId: null, amount: 7 },
    ]);
    expect(m.get("a")).toBe(15);
    expect(m.get("__uncategorized__")).toBe(7);
  });
});
