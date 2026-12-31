// Công nợ nhóm: mô hình net position.
// balance[i] > 0: người i đang được nhận (creditor)
// balance[i] < 0: người i đang phải trả (debtor)
// Tổng balance luôn === 0.

export interface DebtEdge {
  from: number; // index người trả
  to: number;   // index người nhận
  amount: number;
}

export type Balances = number[];

/** Cộng dồn delta vào balances; delta>0 = credit (được nhận), <0 = nợ. */
export function applyDelta(balances: Balances, index: number, delta: number): Balances {
  const next = [...balances];
  next[index] = (next[index] ?? 0) + delta;
  return next;
}

/**
 * Rút gọn công nợ: ghép debtor → creditor, số cạnh <= n-1,
 * tổng amount các cạnh === tổng nợ. Deterministic: sắp debtor/creditor
 * theo index tăng dần, greedy largest-first.
 */
export function simplifyDebts(balances: Balances): DebtEdge[] {
  const debtors = balances
    .map((b, i) => ({ i, amt: -b }))
    .filter((x) => x.amt > 0)
    .sort((a, b) => a.i - b.i);
  const creditors = balances
    .map((b, i) => ({ i, amt: b }))
    .filter((x) => x.amt > 0)
    .sort((a, b) => a.i - b.i);

  const edges: DebtEdge[] = [];
  let d = 0;
  let c = 0;
  while (d < debtors.length && c < creditors.length) {
    const pay = Math.min(debtors[d].amt, creditors[c].amt);
    edges.push({ from: debtors[d].i, to: creditors[c].i, amount: pay });
    debtors[d].amt -= pay;
    creditors[c].amt -= pay;
    if (debtors[d].amt === 0) d++;
    if (creditors[c].amt === 0) c++;
  }
  return edges;
}

/** Số lần chuyển tiền tối thiểu = số cạnh sau rút gọn. */
export function minTransfers(balances: Balances): number {
  return simplifyDebts(balances).length;
}

/** Kiểm tra tổng balances === 0 (sai số integer nên exact). */
export function balancesSumZero(balances: Balances): boolean {
  return balances.reduce((a, b) => a + b, 0) === 0;
}

/**
 * Tính balances từ danh sách khoản chi nhóm.
 * Mỗi expense: payer trả `amount`, shares[i] là phần người i chịu.
 * delta_i = shares[i] - (i === payer ? amount : 0)
 */
export function balancesFromExpenses(
  memberIds: string[],
  expenses: { payerId: string; amount: number; shares: { memberId: string; amount: number }[] }[]
): Map<string, number> {
  const map = new Map<string, number>();
  for (const id of memberIds) map.set(id, 0);
  for (const e of expenses) {
    // Người trả ứng trước `amount` -> +amount; mỗi người chịu `share` -> -share.
    map.set(e.payerId, (map.get(e.payerId) ?? 0) + e.amount);
    for (const s of e.shares) {
      map.set(s.memberId, (map.get(s.memberId) ?? 0) - s.amount);
    }
  }
  return map;
}
