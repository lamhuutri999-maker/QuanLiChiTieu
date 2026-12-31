export type WalletType = "cash" | "bank" | "ewallet" | "saving";
export type TxKind = "expense" | "income" | "transfer";
export type BudgetLevel = "none" | "ok" | "warn80" | "full100" | "over";

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null; // path trong bucket 'avatars'
  cover_url: string | null;
  quote: string;
  about: string;
  created_at: string;
}

export interface Wallet {
  id: string;
  user_id: string;
  name: string;
  type: WalletType;
  opening_balance: number;
  created_at: string;
  archived_at: string | null;
}

export interface Category {
  id: string;
  user_id: string | null;
  name: string;
  kind: "expense" | "income";
  icon: string;
  color: string;
  is_system: boolean;
}

export interface Transaction {
  id: string;
  user_id: string;
  kind: TxKind;
  amount: number;
  category_id: string | null;
  wallet_id: string | null;
  to_wallet_id: string | null;
  occurred_on: string; // yyyy-mm-dd
  note: string;
  receipt_path: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  month: string; // yyyy-mm-01
  category_id: string | null;
  amount: number;
}

/** Số dư hiện tại của ví = opening + thu - chi (+ nhận chuyển) - (gửi chuyển). */
export function walletBalance(
  wallet: Pick<Wallet, "opening_balance">,
  txs: Pick<Transaction, "kind" | "amount" | "wallet_id" | "to_wallet_id">[],
  walletId: string
): number {
  let bal = wallet.opening_balance;
  for (const t of txs) {
    if (t.kind === "expense" && t.wallet_id === walletId) bal -= t.amount;
    else if (t.kind === "income" && t.wallet_id === walletId) bal += t.amount;
    else if (t.kind === "transfer") {
      if (t.wallet_id === walletId) bal -= t.amount;
      if (t.to_wallet_id === walletId) bal += t.amount;
    }
  }
  return bal;
}
