import { describe, expect, it } from "vitest";
import { dueBetween, nextDueAfter } from "./recurring";
import { applyRepayment, summarizeLedger, type LedgerEntry } from "./ledger";
import { parseCsvText, parseTransactionsCsv, CSV_TEMPLATE } from "./csv";
import { suggestCategory } from "./suggest";
import type { Category, Wallet } from "./types";

describe("recurring.nextDueAfter", () => {
  it("weekly +7 ngay", () => {
    expect(nextDueAfter("weekly", "2025-01-10")).toBe("2025-01-17");
  });
  it("monthly giu ngay, kep ngay cuoi thang (31/1 -> 28/2)", () => {
    expect(nextDueAfter("monthly", "2025-01-31", 31)).toBe("2025-02-28");
  });
  it("monthly ngay 15", () => {
    expect(nextDueAfter("monthly", "2025-01-15", 15)).toBe("2025-02-15");
  });
  it("monthly khong co day_of_month dung ngay goc", () => {
    expect(nextDueAfter("monthly", "2025-03-10", null)).toBe("2025-04-10");
  });
  it("monthly 31/3 -> 30/4 (thang 4 co 30 ngay)", () => {
    expect(nextDueAfter("monthly", "2025-03-31", 31)).toBe("2025-04-30");
  });
  it("yearly +1 nam", () => {
    expect(nextDueAfter("yearly", "2025-12-25")).toBe("2026-12-25");
  });
});

describe("recurring.dueBetween", () => {
  it("liet ke ky den han toi da", () => {
    const dues = dueBetween({ freq: "monthly", day_of_month: 5, next_due: "2025-01-05" }, "2025-03-31");
    expect(dues).toEqual(["2025-01-05", "2025-02-05", "2025-03-05"]);
  });
});

describe("ledger.applyRepayment", () => {
  it("tra mot phan", () => {
    expect(applyRepayment(100_000, 40_000)).toEqual({ remaining: 60_000, applied: 40_000, settled: false });
  });
  it("tra du thi tat toan", () => {
    expect(applyRepayment(100_000, 150_000)).toEqual({ remaining: 0, applied: 100_000, settled: true });
  });
  it("amount <= 0 khong doi gi", () => {
    expect(applyRepayment(100_000, 0)).toEqual({ remaining: 100_000, applied: 0, settled: false });
  });
});

describe("ledger.summarizeLedger", () => {
  const base: LedgerEntry = {
    id: "1", person_name: "A", direction: "lend", principal: 100_000, remaining: 100_000,
    due_date: null, note: "", settled_at: null, wallet_id: null, created_at: "",
  };
  it("tong hop lend/borrow dang mo", () => {
    const s = summarizeLedger([
      base,
      { ...base, id: "2", direction: "borrow", principal: 50_000, remaining: 20_000 },
      { ...base, id: "3", settled_at: "2025-01-01" }, // da tat toan -> bo qua
    ]);
    expect(s.totalLent).toBe(100_000);
    expect(s.outstandingLent).toBe(100_000);
    expect(s.totalBorrowed).toBe(50_000);
    expect(s.outstandingBorrowed).toBe(20_000);
    expect(s.activeCount).toBe(2);
  });
});

describe("csv.parseCsvText", () => {
  it("parse co quote va xuong dong", () => {
    const rows = parseCsvText('a,b\n"x,y",2\n3,4');
    expect(rows).toEqual([["a", "b"], ["x,y", "2"], ["3", "4"]]);
  });
});

const wallets: Wallet[] = [
  { id: "w1", user_id: "u", name: "Tien mat", type: "cash", opening_balance: 0, created_at: "", archived_at: null },
  { id: "w2", user_id: "u", name: "Ngân hàng", type: "bank", opening_balance: 0, created_at: "", archived_at: null },
  { id: "w3", user_id: "u", name: "Ví điện tử", type: "ewallet", opening_balance: 0, created_at: "", archived_at: null },
];
const cats: Category[] = [
  { id: "c1", user_id: null, name: "An uong", kind: "expense", icon: "utensils", color: "#f00", is_system: true },
  { id: "c2", user_id: null, name: "Luong", kind: "income", icon: "wallet", color: "#0f0", is_system: true },
];

describe("csv.parseTransactionsCsv", () => {
  it("parse CSV mau tieng Viet", () => {
    const res = parseTransactionsCsv(CSV_TEMPLATE, cats, wallets);
    // Template co header + 3 dong; dong 3 la Chuyen can Vi_den -> wallets chi co 2 vi nen se loi
    expect(res.rows.length).toBeGreaterThanOrEqual(2);
    const first = res.rows[0];
    expect(first.occurred_on).toBe("2025-12-28");
    expect(first.kind).toBe("expense");
    expect(first.amount).toBe(125_000);
    expect(first.wallet_id).toBe("w1");
  });

  it("bao loi dong sai ngay", () => {
    const res = parseTransactionsCsv("Ngay,Loai,So_tien,Danh_muc,Vi\nabc,Chi,100,X,Tien mat", cats, wallets);
    expect(res.rows).toHaveLength(0);
    expect(res.errors[0].message).toContain("ngày");
  });
});

describe("suggest.suggestCategory", () => {
  it("goi y an uong tu ghi chu 'com trua'", () => {
    const c = suggestCategory("Com trua quan pho", cats, "expense");
    expect(c?.id).toBe("c1");
  });
  it("tra null khi ghi chu rong", () => {
    expect(suggestCategory("", cats, "expense")).toBeNull();
  });
});
