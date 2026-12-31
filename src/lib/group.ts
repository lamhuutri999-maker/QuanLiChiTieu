// Logic nhom: chia tien, tinh so du cong no (dung lai debt.ts), VietQR.
import { splitAmount, splitByWeights } from "./money";
import { simplifyDebts, balancesSumZero, type DebtEdge } from "./debt";

export type SplitMethod = "equal" | "amount" | "percent" | "shares";

export interface Member {
  id: string;
  group_id: string;
  user_id: string;
  role: "owner" | "member";
  display_name: string;
  bank_code: string | null;
  account_no: string | null;
  account_name: string | null;
  joined_at: string;
  left_at: string | null;
}

export interface GroupExpense {
  id: string;
  group_id: string;
  note: string;
  amount: number;
  category_id: string | null;
  occurred_on: string;
  created_by: string;
  deleted_at: string | null;
  created_at: string;
}

export interface ExpensePayer { expense_id: string; member_id: string; amount: number }
export interface ExpenseParticipant { expense_id: string; member_id: string }
export interface ExpenseShare { expense_id: string; member_id: string; amount: number }

export interface DebtPayment {
  id: string;
  group_id: string;
  from_member_id: string;
  to_member_id: string;
  amount: number;
  note: string;
  status: "pending" | "confirmed" | "rejected";
  created_at: string;
  confirmed_at: string | null;
}

export interface GroupFund {
  id: string;
  group_id: string;
  name: string;
  target_amount: number | null;
  created_at: string;
}
export interface FundContribution { id: string; fund_id: string; member_id: string; amount: number; note: string; created_at: string }
export interface FundExpense { id: string; fund_id: string; payer_id: string; beneficiary_id: string | null; amount: number; note: string; created_at: string }

export interface GroupBudget {
  id: string;
  group_id: string;
  month: string;
  category_id: string | null;
  amount: number;
}

export interface AuditEntry {
  id: string;
  group_id: string;
  actor_id: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  meta: Record<string, unknown>;
  created_at: string;
}

export interface GroupInfo {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
}

// ---------- Chia tien ----------

/**
 * Tinh shares cho `participantIds` voi `total`.
 * - equal: chia deu (phan du +1d theo thu tu participantIds)
 * - amount: values[memberId] la so tien chi dinh; BAT BUOC tong = total
 * - percent: values[memberId] la %; BAT BUOC tong = 100 (sai so < 0.01)
 * - shares:  values[memberId] la so suat (so nguyen > 0)
 * Tra ve Map memberId -> amount (integer, tong = total) hoac { error }.
 */
export function computeShares(
  method: SplitMethod,
  total: number,
  participantIds: string[],
  values: Record<string, number>
): { shares: Map<string, number> } | { error: string } {
  if (participantIds.length === 0) return { error: "Chọn ít nhất 1 người tham gia" };
  if (!Number.isSafeInteger(total) || total <= 0) return { error: "Số tiền không hợp lệ" };

  const ids = [...participantIds];
  if (method === "equal") {
    const parts = splitAmount(total, ids.length);
    return { shares: new Map(ids.map((id, i) => [id, parts[i]])) };
  }

  if (method === "amount") {
    let sum = 0;
    for (const id of ids) {
      const v = values[id] ?? 0;
      if (!Number.isSafeInteger(v) || v < 0) return { error: "Số tiền chia không hợp lệ" };
      sum += v;
    }
    if (sum !== total) return { error: `Tổng phần chỉ định (${sum.toLocaleString("vi-VN")}₫) phải bằng tổng khoản (${total.toLocaleString("vi-VN")}₫)` };
    return { shares: new Map(ids.map((id) => [id, values[id] ?? 0])) };
  }

  if (method === "percent") {
    let sum = 0;
    for (const id of ids) {
      const v = values[id] ?? 0;
      if (v < 0) return { error: "Phần trăm không hợp lệ" };
      sum += v;
    }
    if (Math.abs(sum - 100) > 0.01) return { error: `Tổng phần trăm phải = 100% (hiện ${sum}%)` };
    const weights = ids.map((id) => values[id] ?? 0);
    if (weights.every((w) => w === 0)) return { error: "Phần trăm phải > 0" };
    const parts = splitByWeights(total, weights);
    return { shares: new Map(ids.map((id, i) => [id, parts[i]])) };
  }

  // shares (so suat)
  const weights = ids.map((id) => values[id] ?? 0);
  if (weights.some((w) => !Number.isInteger(w) || w <= 0)) {
    return { error: "Số suất phải là số nguyên > 0" };
  }
  const parts = splitByWeights(total, weights);
  return { shares: new Map(ids.map((id, i) => [id, parts[i]])) };
}

// ---------- Cong no ----------

/**
 * Tinh balances theo member.id tu expenses + payments.
 * balance > 0: duoc nhan; < 0: phai tra. Tong = 0.
 */
export function computeBalances(
  members: Pick<Member, "id">[],
  expenses: {
    payers: { member_id: string; amount: number }[];
    shares: { member_id: string; amount: number }[];
  }[],
  payments: Pick<DebtPayment, "from_member_id" | "to_member_id" | "amount" | "status">[]
): Map<string, number> {
  const map = new Map<string, number>();
  for (const m of members) map.set(m.id, 0);
  for (const e of expenses) {
    for (const p of e.payers) map.set(p.member_id, (map.get(p.member_id) ?? 0) + p.amount);
    for (const s of e.shares) map.set(s.member_id, (map.get(s.member_id) ?? 0) - s.amount);
  }
  for (const p of payments) {
    if (p.status !== "confirmed") continue;
    map.set(p.from_member_id, (map.get(p.from_member_id) ?? 0) + p.amount);
    map.set(p.to_member_id, (map.get(p.to_member_id) ?? 0) - p.amount);
  }
  return map;
}

/** Map -> mang balances theo thu tu members, dung simplifyDebts. */
export function edgesFor(
  members: Pick<Member, "id">[],
  expenses: { payers: { member_id: string; amount: number }[]; shares: { member_id: string; amount: number }[] }[],
  payments: Pick<DebtPayment, "from_member_id" | "to_member_id" | "amount" | "status">[]
): { edges: (DebtEdge & { fromId: string; toId: string })[]; balances: Map<string, number> } {
  const balMap = computeBalances(members, expenses, payments);
  const arr = members.map((m) => balMap.get(m.id) ?? 0);
  const edges = simplifyDebts(arr).map((e) => ({
    ...e,
    fromId: members[e.from].id,
    toId: members[e.to].id,
  }));
  // debug invariant
  if (!balancesSumZero(arr)) console.warn("balances khong tong = 0");
  return { edges, balances: balMap };
}

// ---------- VietQR (Quick Link - img.vietqr.io) ----------

export interface VietQRBank {
  code: string;
  name: string;
}

// Danh sach ngan hang pho bien tren VietQR (cap nhat theo https://vietqr.net/danh-sach-ngan-hang)
export const VIETQR_BANKS: VietQRBank[] = [
  { code: "VCB", name: "Vietcombank" },
  { code: "TCB", name: "Techcombank" },
  { code: "MB", name: "MB Bank" },
  { code: "ACB", name: "ACB" },
  { code: "VPB", name: "VPBank" },
  { code: "TPB", name: "TPBank" },
  { code: "STB", name: "Sacombank" },
  { code: "MSB", name: "MSB" },
  { code: "HDB", name: "HDBank" },
  { code: "VIB", name: "VIB" },
  { code: "SHB", name: "SHB" },
  { code: "EIB", name: "Eximbank" },
  { code: "OCB", name: "OCB" },
  { code: "SSB", name: "SeABank" },
  { code: "BIDV", name: "BIDV" },
  { code: "CTG", name: "VietinBank" },
  { code: "AGR", name: "Agribank" },
  { code: "CAKE", name: "CAKE" },
  { code: "TIMO", name: "Timo" },
  { code: "MOMO", name: "MoMo" },
  { code: "ZALOPAY", name: "ZaloPay" },
];

/**
 * Tao URL anh VietQR Quick Link.
 * Mau: https://img.vietqr.io/image/<BANK>-<STK>-compact2.png?amount=<n>&addInfo=<text>&accountName=<ten>
 */
export function vietQRImageUrl(opts: {
  bankCode: string;
  accountNo: string;
  accountName: string;
  amount: number;
  memo: string;
}): string {
  const params = new URLSearchParams({
    amount: String(Math.round(opts.amount)),
    addInfo: opts.memo.slice(0, 50),
    accountName: opts.accountName,
  });
  return `https://img.vietqr.io/image/${opts.bankCode}-${opts.accountNo}-compact2.png?${params.toString()}`;
}
