"use client";

import { Card, EmptyState, Skeleton } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { formatVND } from "@/lib/money";
import { useFinance } from "@/lib/useFinance";
import { monthKey, monthLabel } from "@/lib/utils";
import { useMemo, useState } from "react";

export default function ReportsPage() {
  const { transactions, categories, budgets, loading } = useFinance();
  const [offset, setOffset] = useState(0);

  const mk = useMemo(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - offset);
    return monthKey(d);
  }, [offset]);

  const data = useMemo(() => {
    const txs = transactions.filter((t) => t.occurred_on.startsWith(mk) && t.kind !== "transfer");
    const income = txs.filter((t) => t.kind === "income").reduce((a, t) => a + t.amount, 0);
    const expense = txs.filter((t) => t.kind === "expense").reduce((a, t) => a + t.amount, 0);

    const byCat = new Map<string, number>();
    for (const t of txs.filter((x) => x.kind === "expense")) {
      byCat.set(t.category_id ?? "none", (byCat.get(t.category_id ?? "none") ?? 0) + t.amount);
    }
    const catRows = [...byCat.entries()]
      .map(([id, amount]) => ({ cat: categories.find((c) => c.id === id), amount }))
      .sort((a, b) => b.amount - a.amount);

    const byWallet = new Map<string, { income: number; expense: number }>();
    for (const t of txs) {
      const w = t.wallet_id ?? "";
      const cur = byWallet.get(w) ?? { income: 0, expense: 0 };
      if (t.kind === "income") cur.income += t.amount; else cur.expense += t.amount;
      byWallet.set(w, cur);
    }

    return { income, expense, net: income - expense, catRows, byWallet, count: txs.length };
  }, [transactions, categories, mk]);

  if (loading) return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-48 w-full" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <PageTitle>Báo cáo</PageTitle>
        <div className="flex gap-1">
          <button onClick={() => setOffset((o) => o + 1)} className="tap rounded-lg border border-border px-3 py-1.5 text-sm">←</button>
          <button onClick={() => setOffset((o) => Math.max(0, o - 1))} disabled={offset === 0} className="tap rounded-lg border border-border px-3 py-1.5 text-sm disabled:opacity-40">→</button>
        </div>
      </div>
      <p className="-mt-2 text-sm font-semibold text-accent">{monthLabel(mk)}</p>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Card className="p-3"><p className="text-xs text-muted">Thu</p><p className="font-bold text-emerald-500">{formatVND(data.income)}</p></Card>
        <Card className="p-3"><p className="text-xs text-muted">Chi</p><p className="font-bold text-red-500">{formatVND(data.expense)}</p></Card>
        <Card className="p-3"><p className="text-xs text-muted">Còn lại</p><p className="font-bold">{formatVND(data.net)}</p></Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
      <Card className="p-4">
        <h3 className="mb-3 font-bold">Chi theo danh mục</h3>
        {data.catRows.length === 0 ? (
          <EmptyState title="Chưa có dữ liệu" />
        ) : (
          <div className="space-y-2.5">
            {data.catRows.map(({ cat, amount }) => {
              const pct = data.expense > 0 ? Math.round((amount / data.expense) * 100) : 0;
              return (
                <div key={cat?.id ?? "none"}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{cat?.name ?? "Khác"}</span>
                    <span className="text-muted">{formatVND(amount)} · {pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-border/60">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: cat?.color ?? "#6b7280" }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 font-bold">Ngân sách tháng</h3>
        {budgets.filter((b) => b.month.startsWith(mk)).length === 0 ? (
          <EmptyState title="Chưa đặt ngân sách" hint="Vào Cài đặt → Ngân sách để thiết lập" />
        ) : (
          <div className="space-y-3">
            {budgets.filter((b) => b.month.startsWith(mk)).map((b) => {
              const spent = b.category_id
                ? transactions.filter((t) => t.kind === "expense" && t.occurred_on.startsWith(mk) && t.category_id === b.category_id).reduce((a, t) => a + t.amount, 0)
                : data.expense;
              const cat = categories.find((c) => c.id === b.category_id);
              const pct = b.amount > 0 ? Math.min(100, Math.round((spent / b.amount) * 100)) : 0;
              const over = spent > b.amount;
              return (
                <div key={b.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium">{cat?.name ?? "Tổng chi"}</span>
                    <span className={over ? "font-bold text-red-500" : spent / b.amount >= 0.8 ? "font-bold text-amber-500" : "text-muted"}>
                      {formatVND(spent)} / {formatVND(b.amount)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-border/60">
                    <div
                      className={`h-full rounded-full transition-all ${over ? "bg-red-500" : spent / b.amount >= 0.8 ? "bg-amber-500" : "bg-emerald-500"}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
      </div>

      <p className="text-center text-xs text-muted">{data.count} giao dịch trong tháng</p>
    </div>
  );
}
