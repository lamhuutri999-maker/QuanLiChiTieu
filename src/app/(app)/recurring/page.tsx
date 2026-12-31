"use client";

import { Button, Card, EmptyState, Input, Select, Sheet, Skeleton } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { formatVND, parseVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { FREQ_LABELS, type RecurringFreq, type RecurringRule } from "@/lib/recurring";
import type { Category, Wallet } from "@/lib/types";
import { fmtDate, todayVN } from "@/lib/utils";
import { CalendarClock, Pause, Play, Plus, Trash2, Zap } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

export default function RecurringPage() {
  const [rules, setRules] = useState<RecurringRule[] | null>(null);
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [sheet, setSheet] = useState(false);
  const [processed, setProcessed] = useState<number | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const [r, w, c] = await Promise.all([
      supabase.from("recurring_rules").select("*").eq("user_id", user.id).order("next_due"),
      supabase.from("wallets").select("*").eq("user_id", user.id).is("archived_at", null),
      supabase.from("categories").select("*").or(`user_id.is.null,user_id.eq.${user.id}`),
    ]);
    setRules(r.data ?? []);
    setWallets(w.data ?? []);
    setCategories(c.data ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load async sau mount
    load();
    // Chay cac khoan dinh ky da den han (idempotent: next_due tu tien)
    (async () => {
      const supabase = createClient();
      const { data } = await supabase.rpc("process_recurring");
      if (typeof data === "number" && data > 0) {
        setProcessed(data);
        load();
      }
    })();
  }, [load]);

  async function runNow() {
    const supabase = createClient();
    const { data } = await supabase.rpc("process_recurring");
    if (typeof data === "number" && data > 0) { setProcessed(data); load(); }
    else alert("Không có khoản nào đến hạn.");
  }

  async function toggle(rule: RecurringRule) {
    const supabase = createClient();
    await supabase.from("recurring_rules").update({ active: !rule.active }).eq("id", rule.id);
    load();
  }

  async function remove(id: string) {
    if (!confirm("Xóa khoản định kỳ này? Các giao dịch đã ghi giữ nguyên.")) return;
    const supabase = createClient();
    await supabase.from("recurring_rules").delete().eq("id", id);
    load();
  }

  if (rules === null) return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>;

  const today = todayVN();

  return (
    <div className="space-y-4">
      <PageTitle>Khoản định kỳ</PageTitle>

      {processed !== null && (
        <Card className="border-emerald-500/40 bg-emerald-500/10 p-3 text-sm font-medium text-emerald-600 dark:text-emerald-400">
          Đã tự động ghi {processed} giao dịch đến hạn. Xem ở tab Giao dịch.
        </Card>
      )}

      <Card className="p-4 text-sm text-muted">
        App tự ghi giao dịch khi mở app và khoản đã đến hạn. Tạm dừng = ngừng ghi mới
        (giao dịch cũ giữ nguyên). Hỗ trợ hàng tuần / hàng tháng / hàng năm.
      </Card>

      {rules.length === 0 ? (
        <Card><EmptyState icon={<CalendarClock size={40} className="text-muted" />} title="Chưa có khoản định kỳ" hint="VD: Lương ngày 1, Tiền nhà ngày 5, Netflix hàng tháng." /></Card>
      ) : (
        <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
        {rules.map((r) => {
          const cat = categories.find((c) => c.id === r.category_id);
          const w = wallets.find((x) => x.id === r.wallet_id);
          const overdue = r.active && r.next_due <= today;
          return (
            <Card key={r.id} className={`p-4 ${!r.active ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold">{r.note || cat?.name || (r.kind === "expense" ? "Khoản chi" : "Khoản thu")}</p>
                  <p className="text-xs text-muted">
                    {FREQ_LABELS[r.freq]}{r.freq === "monthly" && r.day_of_month ? ` ngày ${r.day_of_month}` : ""} · {cat?.name ?? "—"} · {w?.name ?? "—"}
                  </p>
                </div>
                <p className={`text-lg font-extrabold ${r.kind === "expense" ? "text-red-500" : "text-emerald-500"}`}>
                  {r.kind === "expense" ? "−" : "+"}{formatVND(r.amount)}
                </p>
              </div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className={overdue ? "font-bold text-amber-500" : "text-muted"}>
                  {overdue ? "Đến hạn: " : "Kỳ tới: "}{fmtDate(r.next_due)}{overdue ? " (sẽ ghi khi mở app)" : ""}
                </span>
                <span className="flex gap-1">
                  <button onClick={() => toggle(r)} className="tap rounded-lg bg-border/50 p-1.5" title={r.active ? "Tạm dừng" : "Bật lại"}>
                    {r.active ? <Pause size={14} /> : <Play size={14} />}
                  </button>
                  <button onClick={() => remove(r.id)} className="tap rounded-lg bg-red-500/10 p-1.5 text-red-500" title="Xóa">
                    <Trash2 size={14} />
                  </button>
                </span>
              </div>
            </Card>
          );
        })}
        </div>
      )}

      <Button variant="secondary" className="w-full" onClick={() => setSheet(true)}>
        <Plus size={16} /> Thêm khoản định kỳ
      </Button>
      <Button variant="ghost" className="w-full" onClick={runNow}>
        <Zap size={16} /> Chạy ngay các khoản đến hạn
      </Button>

      <RecurringSheet open={sheet} wallets={wallets} categories={categories} onClose={() => setSheet(false)} onSaved={() => { setSheet(false); load(); }} />
    </div>
  );
}

function RecurringSheet({ open, wallets, categories, onClose, onSaved }: {
  open: boolean;
  wallets: Wallet[];
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Thêm khoản định kỳ">
      <RecurringForm key={String(open)} wallets={wallets} categories={categories} onSaved={onSaved} />
    </Sheet>
  );
}

function RecurringForm({ wallets, categories, onSaved }: {
  wallets: Wallet[];
  categories: Category[];
  onSaved: () => void;
}) {
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [amount, setAmount] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [walletId, setWalletId] = useState(wallets[0]?.id ?? "");
  const [freq, setFreq] = useState<RecurringFreq>("monthly");
  const [dom, setDom] = useState(String(new Date().getDate()));
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const kindCats = categories.filter((c) => c.kind === kind);
  const activeWallets = wallets.filter((w) => !w.archived_at);

  async function save() {
    const amt = parseVND(amount);
    if (amt === null || amt <= 0) { setError("Nhập số tiền hợp lệ"); return; }
    if (!walletId) { setError("Chọn ví"); return; }
    const domNum = parseInt(dom);
    if (freq === "monthly" && (!domNum || domNum < 1 || domNum > 31)) { setError("Ngày trong tháng 1–31"); return; }
    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error: e } = await supabase.from("recurring_rules").insert({
      user_id: user.id,
      kind,
      amount: amt,
      category_id: categoryId || null,
      wallet_id: walletId,
      freq,
      day_of_month: freq === "monthly" ? domNum : null,
      next_due: todayVN(),
      note: note.trim(),
    });
    setSaving(false);
    if (e) { setError(e.message); return; }
    onSaved();
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(["expense", "income"] as const).map((k) => (
          <button key={k} type="button" onClick={() => { setKind(k); setCategoryId(""); }}
            className={`tap rounded-xl border py-2.5 text-sm font-semibold ${kind === k ? "border-transparent bg-accent text-white" : "border-border text-muted"}`}>
            {k === "expense" ? "Khoản chi" : "Khoản thu"}
          </button>
        ))}
      </div>
      <Input inputMode="numeric" placeholder="Số tiền (₫)" value={amount} onChange={(e) => setAmount(e.target.value)} className="py-3 text-center text-2xl font-extrabold" />
      <Select value={freq} onChange={(e) => setFreq(e.target.value as RecurringFreq)}>
        {(Object.keys(FREQ_LABELS) as RecurringFreq[]).map((f) => <option key={f} value={f}>{FREQ_LABELS[f]}</option>)}
      </Select>
      {freq === "monthly" && (
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Ngày hàng tháng (1–31)</label>
          <Input inputMode="numeric" value={dom} onChange={(e) => setDom(e.target.value)} />
        </div>
      )}
      <Select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
        <option value="">— Danh mục —</option>
        {kindCats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
      <Select value={walletId} onChange={(e) => setWalletId(e.target.value)}>
        {activeWallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </Select>
      <Input placeholder="Ghi chú (VD: Tiền nhà, Netflix)" value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Đang lưu…" : "Tạo định kỳ"}</Button>
    </div>
  );
}
