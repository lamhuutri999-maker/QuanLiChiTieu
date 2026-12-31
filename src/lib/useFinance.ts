"use client";

import { createClient } from "@/lib/supabase/client";
import type { Budget, Category, Profile, Transaction, Wallet } from "@/lib/types";
import { useCallback, useEffect, useState } from "react";

export interface FinanceData {
  profile: Profile | null;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
  loading: boolean;
  refresh: () => Promise<void>;
}

/** Load toan bo du lieu ca nhan + realtime subscription tren transactions. */
export function useFinance(): FinanceData {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const [p, w, c, t, b] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase.from("wallets").select("*").eq("user_id", user.id).is("archived_at", null).order("created_at"),
      supabase.from("categories").select("*").or(`user_id.is.null,user_id.eq.${user.id}`).order("name"),
      supabase.from("transactions").select("*").eq("user_id", user.id).is("deleted_at", null).order("occurred_on", { ascending: false }).order("created_at", { ascending: false }).limit(2000),
      supabase.from("budgets").select("*").eq("user_id", user.id),
    ]);

    setProfile(p.data);
    setWallets(w.data ?? []);
    setCategories(c.data ?? []);
    setTransactions(t.data ?? []);
    setBudgets(b.data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    // load() la async -> setState ben trong xay ra sau await, khong phai dong bo
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
    const supabase = createClient();
    const channel = supabase
      .channel("tx-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "transactions" },
        () => load()
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [load]);

  return { profile, wallets, categories, transactions, budgets, loading, refresh: load };
}
