import { describe, it, expect } from "vitest";
import { simplifyDebts, balancesFromExpenses, minTransfers, balancesSumZero } from "./debt";

// Ví dụ nghiệm thu: An trả 300k, chia đều An/Bình/Chi -> mỗi người nợ An 100k
describe("balancesFromExpenses + simplifyDebts", () => {
  const members = ["an", "binh", "chi"];
  const expenses = [
    {
      payerId: "an",
      amount: 300_000,
      shares: [
        { memberId: "an", amount: 100_000 },
        { memberId: "binh", amount: 100_000 },
        { memberId: "chi", amount: 100_000 },
      ],
    },
  ];

  it("tính đúng số dư", () => {
    const b = balancesFromExpenses(members, expenses);
    expect(b.get("an")).toBe(200_000); // ứng 300k, chịu 100k -> được nhận 200k
    expect(b.get("binh")).toBe(-100_000);
    expect(b.get("chi")).toBe(-100_000);
  });

  it("tổng balances = 0", () => {
    const b = balancesFromExpenses(members, expenses);
    expect(balancesSumZero([...b.values()])).toBe(true);
  });

  it("rút gọn ra đúng 2 cạnh nợ 100k", () => {
    const b = balancesFromExpenses(members, expenses);
    const arr = members.map((m) => b.get(m)!);
    const edges = simplifyDebts(arr);
    // an=index0 (creditor), binh=1, chi=2 (debtors)
    expect(edges).toEqual([
      { from: 1, to: 0, amount: 100_000 },
      { from: 2, to: 0, amount: 100_000 },
    ]);
    expect(minTransfers(arr)).toBe(2);
  });
});

describe("simplifyDebts tổng quát", () => {
  it("chuỗi nợ A->B->C rút gọn còn 2 cạnh", () => {
    // A nợ B 100, B nợ C 100 => balances: A=-100, B=0, C=100 => 1 cạnh A->C
    const edges = simplifyDebts([-100, 0, 100]);
    expect(edges).toEqual([{ from: 0, to: 2, amount: 100 }]);
  });
  it("nhiều chủ nợ nhiều con nợ", () => {
    const edges = simplifyDebts([-50, -50, 100]);
    expect(edges).toHaveLength(2);
    const total = edges.reduce((a, e) => a + e.amount, 0);
    expect(total).toBe(100);
  });
  it("tất cả bằng 0 -> không cạnh", () => {
    expect(simplifyDebts([0, 0, 0])).toEqual([]);
  });
  it("số lẻ vẫn giữ nguyên tổng", () => {
    const edges = simplifyDebts([-33_333, -33_333, -33_334, 100_000]);
    const total = edges.reduce((a, e) => a + e.amount, 0);
    expect(total).toBe(100_000);
  });
});
