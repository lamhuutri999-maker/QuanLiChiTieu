"use client";

import {
  AuditEntry, DebtPayment, ExpensePayer, ExpenseParticipant, ExpenseShare,
  FundContribution, FundExpense, GroupBudget, GroupExpense, GroupFund, GroupInfo, Member,
} from "@/lib/group";
import { createClient } from "@/lib/supabase/client";
import { useCallback, useEffect, useState } from "react";

export interface GroupData {
  group: GroupInfo | null;
  members: Member[];
  me: Member | null;
  isOwner: boolean;
  expenses: GroupExpense[];
  payers: ExpensePayer[];
  participants: ExpenseParticipant[];
  shares: ExpenseShare[];
  payments: DebtPayment[];
  funds: GroupFund[];
  contributions: FundContribution[];
  fundExpenses: FundExpense[];
  budgets: GroupBudget[];
  audit: AuditEntry[];
  invites: { id: string; code: string; expires_at: string; max_uses: number; uses: number; revoked_at: string | null; created_at: string }[];
  loading: boolean;
  refresh: () => Promise<void>;
}

export function useGroupData(groupId: string): GroupData {
  const [data, setData] = useState<Omit<GroupData, "loading" | "refresh">>({
    group: null, members: [], me: null, isOwner: false,
    expenses: [], payers: [], participants: [], shares: [],
    payments: [], funds: [], contributions: [], fundExpenses: [],
    budgets: [], audit: [], invites: [],
  });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const [
      g, m, ex, dp, gf, gb, al, inv,
    ] = await Promise.all([
      supabase.from("groups").select("*").eq("id", groupId).single(),
      supabase.from("group_members").select("*").eq("group_id", groupId).is("left_at", null).order("joined_at"),
      supabase.from("group_expenses").select("*").eq("group_id", groupId).is("deleted_at", null).order("occurred_on", { ascending: false }),
      supabase.from("debt_payments").select("*").eq("group_id", groupId).order("created_at", { ascending: false }),
      supabase.from("group_funds").select("*").eq("group_id", groupId),
      supabase.from("group_budgets").select("*").eq("group_id", groupId),
      supabase.from("audit_log").select("*").eq("group_id", groupId).order("created_at", { ascending: false }).limit(100),
      supabase.from("invite_codes").select("id,code,expires_at,max_uses,uses,revoked_at,created_at").eq("group_id", groupId).order("created_at", { ascending: false }),
    ]);

    const expenses = ex.data ?? [];
    const expenseIds = expenses.map((e) => e.id);
    const funds = gf.data ?? [];
    const fundIds = funds.map((f) => f.id);

    const [a, b, c, fc, fe] = await Promise.all([
      expenseIds.length
        ? supabase.from("expense_payers").select("*").in("expense_id", expenseIds)
        : Promise.resolve({ data: [] as ExpensePayer[] }),
      expenseIds.length
        ? supabase.from("expense_participants").select("*").in("expense_id", expenseIds)
        : Promise.resolve({ data: [] as ExpenseParticipant[] }),
      expenseIds.length
        ? supabase.from("expense_shares").select("*").in("expense_id", expenseIds)
        : Promise.resolve({ data: [] as ExpenseShare[] }),
      fundIds.length
        ? supabase.from("fund_contributions").select("*").in("fund_id", fundIds).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] as FundContribution[] }),
      fundIds.length
        ? supabase.from("fund_expenses").select("*").in("fund_id", fundIds).order("created_at", { ascending: false })
        : Promise.resolve({ data: [] as FundExpense[] }),
    ]);

    const members = m.data ?? [];
    const me = members.find((x) => x.user_id === user.id) ?? null;
    setData({
      group: g.data,
      members,
      me,
      isOwner: me?.role === "owner",
      expenses,
      payers: a.data ?? [],
      participants: b.data ?? [],
      shares: c.data ?? [],
      payments: dp.data ?? [],
      funds,
      contributions: fc.data ?? [],
      fundExpenses: fe.data ?? [],
      budgets: gb.data ?? [],
      audit: al.data ?? [],
      invites: inv.data ?? [],
    });
    setLoading(false);
  }, [groupId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load du lieu ban dau
    load();
    const supabase = createClient();
    const channel = supabase
      .channel(`group-${groupId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "group_expenses", filter: `group_id=eq.${groupId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "debt_payments", filter: `group_id=eq.${groupId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "group_members", filter: `group_id=eq.${groupId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "group_funds", filter: `group_id=eq.${groupId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "fund_contributions", filter: `group_id=eq.${groupId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "fund_expenses", filter: `group_id=eq.${groupId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "group_budgets", filter: `group_id=eq.${groupId}` }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "audit_log", filter: `group_id=eq.${groupId}` }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [groupId, load]);

  return { ...data, loading, refresh: load };
}
