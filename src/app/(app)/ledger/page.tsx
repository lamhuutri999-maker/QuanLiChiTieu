"use client";

import { Button, Card, EmptyState, Input, MoneyInput, Select, Sheet, Skeleton } from "@/components/ui";
import { PageTitle } from "@/components/AppShell";
import { formatVND, parseVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { summarizeLedger, type LedgerEntry, type LedgerPayment } from "@/lib/ledger";
import { fmtDate } from "@/lib/utils";
import { ArrowDownLeft, ArrowUpRight, HandCoins, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

interface WalletOpt { id: string; name: string; type: string }

export default function LedgerPage() {
  const [entries, setEntries] = useState<LedgerEntry[] | null>(null);
  const [wallets, setWallets] = useState<WalletOpt[]>([]);
  const [sheet, setSheet] = useState<"new" | { entry: LedgerEntry } | null>(null);
  const [filter, setFilter] = useState<"all" | "lend" | "borrow">("all");

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const [e, w] = await Promise.all([
      supabase.from("debt_ledger").select("*").order("created_at", { ascending: false }),
      user
        ? supabase.from("wallets").select("id,name,type").eq("user_id", user.id).is("archived_at", null).order("created_at")
        : Promise.resolve({ data: [] as WalletOpt[] }),
    ]);
    setEntries(e.data ?? []);
    setWallets((w.data as WalletOpt[] | null) ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- load async sau mount
    load();
  }, [load]);

  async function remove(id: string) {
    if (!confirm("Xóa khoản này khỏi sổ?")) return;
    const supabase = createClient();
    await supabase.from("debt_ledger").delete().eq("id", id);
    load();
  }

  async function assignWallet(id: string, walletId: string) {
    const supabase = createClient();
    await supabase.from("debt_ledger").update({ wallet_id: walletId || null }).eq("id", id);
    load();
  }

  if (entries === null) return <div className="space-y-3"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>;

  const s = summarizeLedger(entries);
  const shown = entries.filter((e) => filter === "all" || e.direction === filter);
  const walletName = (id: string | null) => wallets.find((w) => w.id === id)?.name ?? null;

  return (
    <div className="space-y-4">
      <PageTitle>Sổ vay / cho vay</PageTitle>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="flex items-center gap-1 text-xs text-muted"><ArrowUpRight size={13} className="text-emerald-500" /> Cho vay (đang thu)</p>
          <p className="mt-1 text-xl font-extrabold text-emerald-500">{formatVND(s.outstandingLent)}</p>
          <p className="text-xs text-muted">{s.totalLent > 0 ? `gốc ${formatVND(s.totalLent)}` : "—"}</p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-1 text-xs text-muted"><ArrowDownLeft size={13} className="text-red-500" /> Đi vay (đang trả)</p>
          <p className="mt-1 text-xl font-extrabold text-red-500">{formatVND(s.outstandingBorrowed)}</p>
          <p className="text-xs text-muted">{s.totalBorrowed > 0 ? `gốc ${formatVND(s.totalBorrowed)}` : "—"}</p>
        </Card>
      </div>

      <div className="flex gap-1.5">
        {(["all", "lend", "borrow"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`tap rounded-full px-3 py-1.5 text-xs font-medium ${filter === f ? "bg-accent-solid text-white" : "bg-card border border-border text-muted"}`}>
            {f === "all" ? "Tất cả" : f === "lend" ? "Cho vay" : "Đi vay"}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <Card><EmptyState icon={<HandCoins size={40} className="text-muted" />} title="Chưa có khoản nào" hint="Ghi lại tiền bạn cho vay hoặc đi vay." /></Card>
      ) : (
        <div className="space-y-4 md:grid md:grid-cols-2 md:gap-4 md:space-y-0">
        {shown.map((e) => {
          const pct = Math.round(((e.principal - e.remaining) / e.principal) * 100);
          const settled = !!e.settled_at;
          const wName = walletName(e.wallet_id);
          return (
            <Card key={e.id} className={`p-4 ${settled ? "opacity-60" : ""}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold">{e.person_name}</p>
                  <p className="text-xs text-muted">
                    {e.direction === "lend" ? "Bạn cho vay" : "Bạn đi vay"} · gốc {formatVND(e.principal)}
                    {e.due_date ? ` · hạn ${fmtDate(e.due_date)}` : ""}
                    {e.note ? ` · ${e.note}` : ""}
                  </p>
                </div>
                <p className={`text-lg font-extrabold ${settled ? "text-muted" : e.direction === "lend" ? "text-emerald-500" : "text-red-500"}`}>
                  {settled ? "✓" : formatVND(e.remaining)}
                </p>
              </div>
              {!settled && (
                <>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-2 flex gap-2">
                    <Button variant="secondary" className="flex-1 !py-2 text-xs" onClick={() => setSheet({ entry: e })}>
                      Ghi nhận trả {formatVND(e.remaining)}
                    </Button>
                    <button onClick={() => remove(e.id)} className="tap rounded-xl bg-red-500/10 px-3 text-red-500"><Trash2 size={15} /></button>
                  </div>
                </>
              )}
              {settled && <p className="mt-1 text-xs text-emerald-500">Đã tất toán {e.settled_at ? fmtDate(e.settled_at.slice(0, 10)) : ""}</p>}
              {e.direction === "lend" && wallets.length > 0 && (
                <div className="mt-2">
                  <Select
                    value={e.wallet_id ?? ""}
                    onChange={(ev) => assignWallet(e.id, ev.target.value)}
                    className="!py-1.5 text-xs"
                    aria-label="Gán ví"
                  >
                    <option value="">— Chọn ví —</option>
                    {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </Select>
                  {e.wallet_id && <p className="mt-1 text-[11px] text-muted">Ví: {wName} · không trừ/cộng số dư ví</p>}
                </div>
              )}
            </Card>
          );
        })}
        </div>
      )}

      <Button variant="secondary" className="w-full" onClick={() => setSheet("new")}>
        <Plus size={16} /> Thêm khoản vay / cho vay
      </Button>

      {(() => {
        const repay = sheet !== "new" ? sheet : null;
        return (
          <Sheet open={!!sheet} onClose={() => setSheet(null)}
            title={sheet === "new" ? "Thêm khoản" : repay ? `Ghi nhận trả — ${repay.entry.person_name}` : ""}>
            {sheet === "new" && <LedgerForm wallets={wallets} onSaved={() => { setSheet(null); load(); }} />}
            {repay && <RepayForm entry={repay.entry} onDone={() => { setSheet(null); load(); }} />}
          </Sheet>
        );
      })()}
    </div>
  );
}

function LedgerForm({ wallets, onSaved }: { wallets: WalletOpt[]; onSaved: () => void }) {
  const [person, setPerson] = useState("");
  const [direction, setDirection] = useState<"lend" | "borrow">("lend");
  const [amount, setAmount] = useState("");
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  const [walletId, setWalletId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    const amt = parseVND(amount);
    if (!person.trim()) { setError("Nhập tên người"); return; }
    if (amt === null || amt <= 0) { setError("Nhập số tiền hợp lệ"); return; }
    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const { error: e } = await supabase.from("debt_ledger").insert({
      user_id: user.id,
      person_name: person.trim(),
      direction,
      principal: amt,
      remaining: amt,
      due_date: due || null,
      note: note.trim(),
      wallet_id: walletId || null,
    });
    setSaving(false);
    if (e) { setError(e.message); return; }
    onSaved();
  }

  return (
    <div className="space-y-4">
      <Input placeholder="Tên người (VD: Anh Tuấn, Mẹ)" value={person} onChange={(e) => setPerson(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        {([["lend", "Tôi cho vay"], ["borrow", "Tôi đi vay"]] as const).map(([v, l]) => (
          <button key={v} type="button" onClick={() => setDirection(v)}
            className={`tap rounded-xl border py-2.5 text-sm font-semibold ${direction === v ? "border-transparent bg-accent-solid text-white" : "border-border text-muted"}`}>
            {l}
          </button>
        ))}
      </div>
      <MoneyInput placeholder="Số tiền gốc (₫)" value={amount} onChange={setAmount} className="py-3 text-center text-2xl font-extrabold" />
      {wallets.length > 0 && (
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Chọn ví</label>
          <Select value={walletId} onChange={(e) => setWalletId(e.target.value)}>
            <option value="">— Không gắn ví —</option>
            {wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </Select>
          <p className="mt-1 text-[11px] text-muted">Chỉ là nhãn theo dõi — không trừ số dư ví, không tạo giao dịch chi.</p>
        </div>
      )}
      <div>
        <label className="mb-1 block text-sm font-medium text-muted">Hạn trả (tùy chọn)</label>
        <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
      </div>
      <Input placeholder="Ghi chú" value={note} onChange={(e) => setNote(e.target.value)} />
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Đang lưu…" : "Lưu"}</Button>
    </div>
  );
}

function RepayForm({ entry, onDone }: { entry: LedgerEntry; onDone: () => void }) {
  const [amount, setAmount] = useState(String(entry.remaining));
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [history, setHistory] = useState<LedgerPayment[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase.from("ledger_payments").select("*").eq("ledger_id", entry.id)
      .order("paid_on", { ascending: false }).order("created_at", { ascending: false })
      .then(({ data }) => setHistory((data as LedgerPayment[] | null) ?? []));
  }, [entry.id]);

  const amt = parseVND(amount);
  const over = amt !== null && amt > entry.remaining;

  async function save() {
    if (amt === null || amt <= 0) { setError("Nhập số tiền hợp lệ"); return; }
    if (over) { setError("Số tiền vượt quá số còn lại"); return; }
    if (!confirm(`Xác nhận đã thu ${formatVND(Math.min(amt, entry.remaining))}?`)) return;
    setSaving(true);
    const supabase = createClient();
    const { error: e } = await supabase.rpc("ledger_repay", { p_id: entry.id, p_amount: amt, p_paid_on: paidOn || null });
    setSaving(false);
    if (e) { setError(e.message); return; }
    onDone();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Còn lại: <b>{formatVND(entry.remaining)}</b> / gốc {formatVND(entry.principal)}
      </p>
      <MoneyInput placeholder="Số tiền vừa trả (₫)" value={amount} onChange={setAmount} className="py-3 text-center text-2xl font-extrabold" />
      {over && <p className="text-sm text-red-500">Không được nhập quá số còn lại ({formatVND(entry.remaining)})</p>}
      <div>
        <label className="mb-1 block text-sm font-medium text-muted">Ngày thu</label>
        <Input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
      </div>
      <button className="tap text-xs text-accent" onClick={() => setAmount(String(entry.remaining))}>Thu đủ</button>
      {error && <p className="text-sm text-red-500">{error}</p>}
      <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Đang lưu…" : "Ghi nhận"}</Button>
      {history.length > 0 && (
        <div>
          <p className="mb-1 text-xs font-semibold text-muted">Lịch sử thu ({history.length})</p>
          <div className="max-h-40 space-y-1 overflow-y-auto">
            {history.map((p) => (
              <div key={p.id} className="flex justify-between rounded-lg bg-subtle px-3 py-1.5 text-xs">
                <span className="text-muted">{fmtDate(p.paid_on)}</span>
                <span className="font-semibold">{formatVND(p.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
