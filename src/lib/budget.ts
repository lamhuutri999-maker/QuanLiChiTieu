// Ngân sách tháng: usage theo % integer-ish, cảnh báo 80% / 100%.

export interface BudgetUsage {
  spent: number;
  budget: number | null; // null = không đặt ngân sách
  percent: number | null; // null nếu không có ngân sách
  level: "none" | "ok" | "warn80" | "full100" | "over";
}

export function budgetUsage(spent: number, budget: number | null): BudgetUsage {
  if (budget === null || budget <= 0) {
    return { spent, budget, percent: null, level: "none" };
  }
  const percent = Math.round((spent / budget) * 1000) / 10; // 1 chữ số thập phân, chỉ để hiển thị
  let level: BudgetUsage["level"] = "ok";
  if (spent >= budget) level = spent > budget ? "over" : "full100";
  else if (spent / budget >= 0.8) level = "warn80";
  return { spent, budget, percent, level };
}

/** Tổng chi theo danh mục trong tháng (từ transactions type='expense'). */
export function sumByCategory(
  txs: { categoryId: string | null; amount: number }[]
): Map<string, number> {
  const m = new Map<string, number>();
  for (const t of txs) {
    const key = t.categoryId ?? "__uncategorized__";
    m.set(key, (m.get(key) ?? 0) + t.amount);
  }
  return m;
}
