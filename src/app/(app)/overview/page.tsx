"use client";

import { CategoryPie, DailyBars } from "@/components/Charts";
import { Card, EmptyState, Skeleton } from "@/components/ui";
import { FadeIn } from "@/components/AppShell";
import { formatSignedVND, formatVND } from "@/lib/money";
import { monthKey } from "@/lib/utils";
import type { Transaction } from "@/lib/types";
import { walletBalance, type Wallet } from "@/lib/types";
import { useFinance } from "@/lib/useFinance";
import { WalletDetail } from "@/components/WalletDetail";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { AlertTriangle, TrendingDown, TrendingUp, Wallet as WalletIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

function AnimatedAmount({ value }: { value: number }) {
  const mv = useMotionValue(0);
  const spring = useSpring(mv, { stiffness: 80, damping: 20 });
  useEffect(() => {
    mv.set(value);
  }, [value, mv]);
  const text = useTransform(spring, (v) => formatVND(Math.round(v)));
  return <motion.span>{text}</motion.span>;
}

export default function OverviewPage() {
  const { wallets, transactions, categories, budgets, loading } = useFinance();
  const [walletDetail, setWalletDetail] = useState<Wallet | null>(null);

  const stats = useMemo(() => {
    const mk = monthKey();
    const prev = new Date();
    prev.setMonth(prev.getMonth() - 1);
    const pmk = monthKey(prev);

    const inMonth = (t: Transaction, mk2: string) => t.occurred_on.startsWith(mk2);

    let income = 0, expense = 0, pIncome = 0, pExpense = 0;
    const catMap = new Map<string, { amount: number; color: string; name: string }>();
    const dayMap = new Map<string, { income: number; expense: number }>();

    for (const t of transactions) {
      if (t.kind === "expense" || t.kind === "income") {
        if (inMonth(t, mk)) {
          if (t.kind === "income") income += t.amount; else expense += t.amount;
          const cat = categories.find((c) => c.id === t.category_id);
          const key = t.category_id ?? "none";
          const cur = catMap.get(key) ?? { amount: 0, color: cat?.color ?? "#6b7280", name: cat?.name ?? "Khác" };
          cur.amount += t.amount;
          catMap.set(key, cur);
          const day = t.occurred_on;
          const d = dayMap.get(day) ?? { income: 0, expense: 0 };
          if (t.kind === "income") d.income += t.amount; else d.expense += t.amount;
          dayMap.set(day, d);
        } else if (inMonth(t, pmk)) {
          if (t.kind === "income") pIncome += t.amount; else pExpense += t.amount;
        }
      }
    }

    const totalBalance = wallets.reduce((a, w) => a + walletBalance(w, transactions, w.id), 0);

    const pieData = [...catMap.values()]
      .filter((c) => c.amount > 0)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6)
      .map((c) => ({ name: c.name, value: c.amount, color: c.color }));

    const daysInMonth = new Date(Number(mk.slice(0, 4)), Number(mk.slice(5, 7)), 0).getDate();
    const daily = Array.from({ length: daysInMonth }, (_, i) => {
      const day = `${mk}-${String(i + 1).padStart(2, "0")}`;
      const d = dayMap.get(day) ?? { income: 0, expense: 0 };
      return { day: String(i + 1), income: d.income, expense: d.expense };
    });

    const budgetRows = budgets
      .filter((b) => b.month.startsWith(mk))
      .map((b) => {
        const spent = b.category_id
          ? transactions
              .filter((t) => t.kind === "expense" && t.occurred_on.startsWith(mk) && t.category_id === b.category_id)
              .reduce((a, t) => a + t.amount, 0)
          : expense;
        const pct = b.amount > 0 ? Math.round((spent / b.amount) * 100) : 0;
        return { ...b, spent, pct, over: spent > b.amount, warn: pct >= 80 && spent <= b.amount };
      });

    const recent = transactions.slice(0, 8);
    return { income, expense, net: income - expense, pIncome, pExpense, pNet: pIncome - pExpense, totalBalance, pieData, daily, budgetRows, recent, mk };
  }, [transactions, wallets, categories, budgets]);

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-36 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const diff = stats.pExpense > 0 ? Math.round(((stats.expense - stats.pExpense) / stats.pExpense) * 100) : null;

  return (
    <div className="space-y-4">
      <FadeIn>
        <Card className="bg-gradient-accent p-5 text-white shadow-lg lg:p-6">
          <div className="lg:flex lg:items-center lg:gap-10">
            <div className="shrink-0">
              <p className="text-sm opacity-80">Tổng số dư</p>
              <p className="mt-1 text-3xl font-extrabold lg:text-4xl">
                <AnimatedAmount value={stats.totalBalance} />
              </p>
            </div>
            <div className="mt-3 grid flex-1 grid-cols-3 gap-2 text-center text-sm lg:mt-0">
              <div className="rounded-xl bg-white/15 p-2 lg:p-3">
                <p className="text-xs opacity-80">Thu tháng này</p>
                <p className="font-bold text-emerald-200">+{formatVND(stats.income)}</p>
              </div>
              <div className="rounded-xl bg-white/15 p-2 lg:p-3">
                <p className="text-xs opacity-80">Chi tháng này</p>
                <p className="font-bold text-red-200">−{formatVND(stats.expense)}</p>
              </div>
              <div className="rounded-xl bg-white/15 p-2 lg:p-3">
                <p className="text-xs opacity-80">Còn lại</p>
                <p className="font-bold">{formatSignedVND(stats.net)}</p>
              </div>
            </div>
          </div>
        </Card>
      </FadeIn>

      {stats.budgetRows.filter((b) => b.pct >= 80).length > 0 && (
        <FadeIn delay={0.05}>
          <Link href="/settings#budgets">
            <Card className="flex items-center gap-3 border-amber-300/60 bg-amber-50 p-3 dark:bg-amber-500/10">
              <AlertTriangle className="text-amber-500" size={20} />
              <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
                {stats.budgetRows.filter((b) => b.pct >= 80).length} ngân sách đã dùng ≥80%
              </p>
            </Card>
          </Link>
        </FadeIn>
      )}

      {/* Bieu do: desktop = ngay trai 2/3, danh muc phai 1/3; mobile giu thu tu cu (danh muc truoc) */}
      <div className="grid gap-4 lg:grid-cols-3">
        <FadeIn delay={0.1}>
          <Card className="flex h-full flex-col p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-bold">Chi theo danh mục</h3>
              {diff !== null && (
                <span className={`flex items-center gap-1 text-xs font-semibold ${diff <= 0 ? "text-emerald-500" : "text-red-500"}`}>
                  {diff <= 0 ? <TrendingDown size={14} /> : <TrendingUp size={14} />}
                  {diff > 0 ? "+" : ""}{diff}% so với tháng trước
                </span>
              )}
            </div>
            {stats.pieData.length ? (
              <CategoryPie data={stats.pieData} />
            ) : (
              <EmptyState title="Chưa có chi tiêu tháng này" hint="Bấm + để ghi khoản đầu tiên" />
            )}
            <div className="mt-2 space-y-1.5">
              {stats.pieData.slice(0, 5).map((d) => (
                <div key={d.name} className="flex items-center gap-2 text-sm">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
                  <span className="flex-1 truncate">{d.name}</span>
                  <span className="font-semibold">{formatVND(d.value)}</span>
                </div>
              ))}
            </div>
          </Card>
        </FadeIn>

        <FadeIn delay={0.15} className="lg:order-first lg:col-span-2">
          <Card className="flex h-full flex-col p-4">
            <h3 className="mb-2 font-bold">Thu / Chi theo ngày</h3>
            <div className="min-h-[200px] flex-1">
              <DailyBars data={stats.daily} />
            </div>
            <div className="mt-2 flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Thu</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-red-500" /> Chi</span>
            </div>
          </Card>
        </FadeIn>
      </div>

      {/* Vi (2/5) + Giao dich gan day (3/5) tren desktop */}
      <div className="grid gap-4 lg:grid-cols-5">
      <FadeIn delay={0.2} className="lg:col-span-2">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Ví của bạn</h3>
          <Link href="/settings" className="text-sm text-accent">Quản lý</Link>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
          {wallets.map((w, i) => (
            <motion.div key={w.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.05 }}>
              <button type="button" onClick={() => setWalletDetail(w)} className="tap w-full text-left" aria-label={`Xem ví ${w.name}`}>
                <Card className="p-3 transition-shadow hover:shadow-md">
                  <div className="flex items-center gap-2 text-muted">
                    <WalletIcon size={16} />
                    <span className="truncate text-xs font-medium">{w.name}</span>
                  </div>
                  <p className="mt-1 truncate text-base font-bold">{formatVND(walletBalance(w, transactions, w.id))}</p>
                </Card>
              </button>
            </motion.div>
          ))}
          {wallets.length === 0 && (
            <Link href="/onboarding" className="col-span-2">
              <Card className="p-4 text-center text-sm text-accent">+ Tạo ví đầu tiên</Card>
            </Link>
          )}
        </div>
      </FadeIn>

      <FadeIn delay={0.25} className="lg:col-span-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Giao dịch gần đây</h3>
          <Link href="/transactions" className="text-sm text-accent">Xem tất cả</Link>
        </div>
        <Card className="mt-2 divide-y divide-border">
          {stats.recent.length === 0 && <EmptyState title="Chưa có giao dịch" />}
          {stats.recent.map((t) => {
            const cat = categories.find((c) => c.id === t.category_id);
            const w = wallets.find((x) => x.id === (t.wallet_id ?? t.to_wallet_id));
            const isIn = t.kind === "income";
            const isTr = t.kind === "transfer";
            return (
              <Link key={t.id} href={`/transactions/${t.id}`} className="tap flex items-center gap-3 px-4 py-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ background: isTr ? "#6366f1" : (cat?.color ?? "#6b7280") }}
                >
                  {isTr ? "⇄" : isIn ? "+" : "−"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{t.note || cat?.name || (isTr ? "Chuyển tiền" : "Giao dịch")}</p>
                  <p className="truncate text-xs text-muted">{cat?.name ?? ""}{w ? ` · ${w.name}` : ""}</p>
                </div>
                <span className={`text-sm font-bold ${isIn ? "text-emerald-500" : isTr ? "text-accent" : "text-red-500"}`}>
                  {isTr ? "" : isIn ? "+" : "−"}{formatVND(t.amount)}
                </span>
              </Link>
            );
          })}
        </Card>
      </FadeIn>
      </div>

      <WalletDetail
        wallet={walletDetail}
        transactions={transactions}
        open={!!walletDetail}
        onClose={() => setWalletDetail(null)}
      />
    </div>
  );
}
