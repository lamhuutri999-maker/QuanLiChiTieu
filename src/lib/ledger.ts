/** So vay / cho vay — so hoc don gian tren so nguyen VND. */

export interface LedgerEntry {
  id: string;
  person_name: string;
  direction: "lend" | "borrow"; // lend = toi cho vay, borrow = toi vay
  principal: number;
  remaining: number;
  due_date: string | null;
  note: string;
  settled_at: string | null;
  wallet_id: string | null; // vi lien quan (nhan, khong tru/cong so du)
  created_at: string;
}

export interface LedgerPayment {
  id: string;
  ledger_id: string;
  amount: number;
  paid_on: string; // yyyy-mm-dd
  created_at: string;
}

export interface RepaymentResult {
  remaining: number;
  applied: number; // so tien thuc su tru (<= amount)
  settled: boolean;
}

/** Tinh ket qua sau khi tra `amount`. Khong cho am, tu tat toan khi ve 0. */
export function applyRepayment(remaining: number, amount: number): RepaymentResult {
  if (amount <= 0) return { remaining, applied: 0, settled: remaining === 0 };
  const applied = Math.min(amount, remaining);
  const next = remaining - applied;
  return { remaining: next, applied, settled: next === 0 };
}

export interface LedgerSummary {
  totalLent: number; // tong goc da cho vay (chua tat toan)
  totalBorrowed: number; // tong goc da vay (chua tat toan)
  outstandingLent: number; // con cho vay phai thu
  outstandingBorrowed: number; // con phai tra
  activeCount: number;
}

export function summarizeLedger(entries: LedgerEntry[]): LedgerSummary {
  const s: LedgerSummary = { totalLent: 0, totalBorrowed: 0, outstandingLent: 0, outstandingBorrowed: 0, activeCount: 0 };
  for (const e of entries) {
    if (e.settled_at) continue;
    s.activeCount++;
    if (e.direction === "lend") {
      s.totalLent += e.principal;
      s.outstandingLent += e.remaining;
    } else {
      s.totalBorrowed += e.principal;
      s.outstandingBorrowed += e.remaining;
    }
  }
  return s;
}
