/** Khoản định kỳ — mirror logic cua RPC process_recurring() trong 0003_phase3.sql. */

export type RecurringFreq = "weekly" | "monthly" | "yearly";

export interface RecurringRule {
  id: string;
  user_id: string;
  kind: "expense" | "income";
  amount: number;
  category_id: string | null;
  wallet_id: string;
  freq: RecurringFreq;
  day_of_month: number | null;
  next_due: string; // yyyy-mm-dd
  active: boolean;
  note: string;
  created_at: string;
}

export const FREQ_LABELS: Record<RecurringFreq, string> = {
  weekly: "Hàng tuần",
  monthly: "Hàng tháng",
  yearly: "Hàng năm",
};

function toISO(d: Date): string {
  // date-only, khong phu thuoc timezone
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fromISO(s: string): Date {
  const [y, m, d] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
}

function lastDayOfMonth(y: number, m: number): number {
  return new Date(y, m + 1, 0).getDate(); // m la 0-based -> thang sau, ngay 0 = ngay cuoi thang m
}

/** Tinh ngay den han tiep theo sau `from` (yyy-mm-dd). */
export function nextDueAfter(freq: RecurringFreq, from: string, dayOfMonth?: number | null): string {
  const d = fromISO(from);
  if (freq === "weekly") {
    d.setDate(d.getDate() + 7);
    return toISO(d);
  }
  if (freq === "yearly") {
    d.setFullYear(d.getFullYear() + 1);
    return toISO(d);
  }
  // monthly: giu day_of_month (hoac ngay goc), kep vao ngay cuoi thang neu can
  const dom = dayOfMonth ?? d.getDate();
  const y = d.getFullYear();
  const m = d.getMonth() + 1; // thang tiep theo, 1-based
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  const clamped = Math.min(dom, lastDayOfMonth(ny, nm - 1));
  return `${ny}-${String(nm).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

/** Danh sach cac ky den han trong (from, to] — de hien thi "sap den han". */
export function dueBetween(rule: Pick<RecurringRule, "freq" | "day_of_month" | "next_due">, to: string, max = 6): string[] {
  const out: string[] = [];
  let cur = rule.next_due;
  let guard = 0;
  while (cur <= to && out.length < max && guard++ < 100) {
    out.push(cur);
    cur = nextDueAfter(rule.freq, cur, rule.day_of_month);
  }
  return out;
}
