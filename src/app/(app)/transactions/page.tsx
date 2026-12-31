"use client";

import { Card, EmptyState, Input, Sheet, Skeleton, Toast } from "@/components/ui";
import { FadeIn, PageTitle } from "@/components/AppShell";
import { formatVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import type { Transaction, Wallet } from "@/lib/types";
import { useFinance } from "@/lib/useFinance";
import { fmtDate, todayVN } from "@/lib/utils";
import { AnimatePresence } from "framer-motion";
import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export default function TransactionsPage() {
  const { transactions, categories, wallets, loading, refresh } = useFinance();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<"all" | "expense" | "income" | "transfer">("all");
  const [walletId, setWalletId] = useState("all");
  const [detail, setDetail] = useState<Transaction | null>(null);
  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return transactions.filter((t) => {
      if (kind !== "all" && t.kind !== kind) return false;
      if (walletId !== "all" && t.wallet_id !== walletId && t.to_wallet_id !== walletId) return false;
      if (query) {
        const cat = categories.find((c) => c.id === t.category_id)?.name ?? "";
        const hay = `${t.note} ${cat} ${t.amount}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [transactions, q, kind, walletId, categories]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of filtered) {
      const list = map.get(t.occurred_on) ?? [];
      list.push(t);
      map.set(t.occurred_on, list);
    }
    return [...map.entries()];
  }, [filtered]);

  async function softDelete(t: Transaction) {
    const supabase = createClient();
    await supabase.from("transactions").update({ deleted_at: new Date().toISOString() }).eq("id", t.id);
    setDetail(null);
    setToast({
      msg: "Đã xóa giao dịch",
      undo: async () => {
        await supabase.from("transactions").update({ deleted_at: null }).eq("id", t.id);
        refresh();
      },
    });
    refresh();
  }

  const catOf = (t: Transaction) => categories.find((c) => c.id === t.category_id);
  const walletOf = (id: string | null): Wallet | undefined => wallets.find((w) => w.id === id);

  return (
    <div className="space-y-3">
      <PageTitle>Giao dịch</PageTitle>

      <FadeIn>
        <div className="relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <Input className="pl-10" placeholder="Tìm theo ghi chú, danh mục, số tiền…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible">
          {(["all", "expense", "income", "transfer"] as const).map((k) => (
            <button
              key={k}
              onClick={() => setKind(k)}
              className={`tap shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${kind === k ? "bg-gradient-accent text-white" : "bg-card border border-border text-muted hover:border-accent/50 hover:text-foreground"}`}
            >
              {k === "all" ? "Tất cả" : k === "expense" ? "Chi" : k === "income" ? "Thu" : "Chuyển"}
            </button>
          ))}
          <select
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
            className="shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-sm text-muted"
          >
            <option value="all">Mọi ví</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </select>
        </div>
      </FadeIn>

      {loading ? (
        <div className="space-y-2">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState title="Không có giao dịch" hint="Thử đổi bộ lọc hoặc bấm + để thêm" />
      ) : (
        <>
          {/* ===== Bang tren desktop (>=768px) ===== */}
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border bg-border/30 text-left text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-4 py-3">Ngày</th>
                  <th className="px-4 py-3">Danh mục</th>
                  <th className="px-4 py-3">Ghi chú</th>
                  <th className="px-4 py-3">Ví</th>
                  <th className="px-4 py-3 text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((t) => {
                  const cat = catOf(t);
                  const isIn = t.kind === "income";
                  const isTr = t.kind === "transfer";
                  const w = walletOf(t.wallet_id);
                  const w2 = walletOf(t.to_wallet_id);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => setDetail(t)}
                      className="cursor-pointer transition-colors hover:bg-border/30"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{fmtDate(t.occurred_on)}</td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: isTr ? "#6366f1" : (cat?.color ?? "#6b7280") }} />
                          <span className="font-medium">{isTr ? "Chuyển tiền" : (cat?.name ?? "—")}</span>
                        </span>
                      </td>
                      <td className="max-w-[220px] truncate px-4 py-3 text-muted">{t.note || "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">
                        {isTr ? `${w?.name ?? "?"} → ${w2?.name ?? "?"}` : (w?.name ?? "—")}
                      </td>
                      <td className={`whitespace-nowrap px-4 py-3 text-right font-bold ${isIn ? "text-emerald-500" : isTr ? "text-accent" : "text-red-500"}`}>
                        {isTr ? formatVND(t.amount) : `${isIn ? "+" : "−"}${formatVND(t.amount)}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* ===== Nhom theo ngay tren mobile (<768px) ===== */}
          <div className="md:hidden">
            {grouped.map(([date, list]) => (
              <div key={date}>
                <p className="mb-1.5 mt-3 text-xs font-semibold uppercase tracking-wide text-muted">
                  {date === todayVN() ? "Hôm nay" : fmtDate(date)}
                </p>
                <Card className="divide-y divide-border">
                  {list.map((t) => {
                    const cat = catOf(t);
                    const isIn = t.kind === "income";
                    const isTr = t.kind === "transfer";
                    const w = walletOf(t.wallet_id);
                    const w2 = walletOf(t.to_wallet_id);
                    return (
                      <button key={t.id} onClick={() => setDetail(t)} className="tap flex w-full items-center gap-3 px-4 py-3 text-left">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ background: isTr ? "#6366f1" : (cat?.color ?? "#6b7280") }}
                        >
                          {isTr ? "⇄" : isIn ? "+" : "−"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{t.note || cat?.name || (isTr ? "Chuyển tiền" : "Giao dịch")}</p>
                          <p className="truncate text-xs text-muted">
                            {isTr ? `${w?.name ?? "?"} → ${w2?.name ?? "?"}` : `${cat?.name ?? ""}${w ? ` · ${w.name}` : ""}`}
                          </p>
                        </div>
                        <span className={`text-sm font-bold ${isIn ? "text-emerald-500" : isTr ? "text-accent" : "text-red-500"}`}>
                          {isTr ? "" : isIn ? "+" : "−"}{formatVND(t.amount)}
                        </span>
                      </button>
                    );
                  })}
                </Card>
              </div>
            ))}
          </div>
        </>
      )}

      <Sheet open={!!detail} onClose={() => setDetail(null)} title="Chi tiết">
        {detail && (
          <div className="space-y-4">
            <div className="text-center">
              <p className="text-3xl font-extrabold">
                {detail.kind === "income" ? "+" : detail.kind === "expense" ? "−" : ""}
                {formatVND(detail.amount)}
              </p>
              <p className="text-sm text-muted">{fmtDate(detail.occurred_on)}</p>
            </div>
            <dl className="space-y-2 text-sm">
              <Row k="Loại" v={detail.kind === "expense" ? "Chi" : detail.kind === "income" ? "Thu" : "Chuyển tiền"} />
              <Row k="Danh mục" v={catOf(detail)?.name ?? "—"} />
              <Row k="Ví" v={walletOf(detail.wallet_id)?.name ?? "—"} />
              {detail.kind === "transfer" && <Row k="Đến ví" v={walletOf(detail.to_wallet_id)?.name ?? "—"} />}
              <Row k="Ghi chú" v={detail.note || "—"} />
            </dl>
            <div className="flex gap-2">
              <Link href={`/transactions/${detail.id}`} className="tap flex-1 rounded-xl bg-accent/10 py-3 text-center text-sm font-semibold text-accent">
                Sửa
              </Link>
              <button onClick={() => softDelete(detail)} className="tap flex-1 rounded-xl bg-red-500/10 py-3 text-sm font-semibold text-red-500">
                Xóa
              </button>
            </div>
          </div>
        )}
      </Sheet>

      <AnimatePresence>
        {toast && (
          <Toast
            message={toast.msg}
            action={toast.undo ? "Hoàn tác" : undefined}
            onAction={() => { toast.undo?.(); setToast(null); }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{k}</dt>
      <dd className="font-medium text-right">{v}</dd>
    </div>
  );
}
