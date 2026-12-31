"use client";

import { Button, Input, MoneyInput, Select, Sheet } from "@/components/ui";
import { CategoryForm } from "@/components/CategoryForm";
import { parseVND } from "@/lib/money";
import { enqueueTx, type QueuedTx } from "@/lib/offlineQueue";
import { createClient } from "@/lib/supabase/client";
import { suggestCategory } from "@/lib/suggest";
import type { Category, Transaction, Wallet } from "@/lib/types";
import { cn, todayVN, TX_KINDS } from "@/lib/utils";
import { Plus, Sparkles, WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export function TransactionForm({
  wallets,
  categories,
  tx,
}: {
  wallets: Wallet[];
  categories: Category[];
  tx?: Transaction;
}) {
  const router = useRouter();
  const isEdit = !!tx;
  const [kind, setKind] = useState<string>(tx?.kind ?? "expense");
  const [amount, setAmount] = useState(tx ? String(tx.amount) : "");
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? "");
  const [walletId, setWalletId] = useState(tx?.wallet_id ?? wallets[0]?.id ?? "");
  const [toWalletId, setToWalletId] = useState(tx?.to_wallet_id ?? "");
  const [date, setDate] = useState(tx?.occurred_on ?? todayVN());
  const [note, setNote] = useState(tx?.note ?? "");
  const [error, setError] = useState("");
  const [queued, setQueued] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [catSheet, setCatSheet] = useState(false);
  const [localCats, setLocalCats] = useState<Category[]>([]);

  // Danh muc moi tao trong form duoc hien ngay (khong can reload trang)
  const allCategories = [...categories, ...localCats.filter((c) => !categories.some((x) => x.id === c.id))];
  const kindCats = allCategories.filter((c) => c.kind === (kind === "income" ? "income" : "expense"));
  const activeWallets = wallets.filter((w) => !w.archived_at);
  const suggested =
    !isEdit && kind !== "transfer" && !categoryId && note.trim().length >= 2
      ? suggestCategory(note, kindCats, kind === "income" ? "income" : "expense")
      : null;

  async function uploadReceipt(userId: string, txId?: string): Promise<string | null> {
    if (!receipt) return null;
    const supabase = createClient();
    const ext = receipt.name.split(".").pop() ?? "jpg";
    const path = `${userId}/${txId ?? crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("receipts").upload(path, receipt, { upsert: true });
    if (error) return null;
    return path;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const amt = parseVND(amount);
    if (amt === null || amt <= 0) {
      setError("Số tiền không hợp lệ");
      return;
    }
    if (activeWallets.length === 0) {
      setError("Hãy tạo ví trước (Cài đặt → Ví)");
      return;
    }
    if (kind === "transfer" && (!walletId || !toWalletId || walletId === toWalletId)) {
      setError("Chọn 2 ví khác nhau để chuyển");
      return;
    }
    setSaving(true);
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const payload: QueuedTx["payload"] = {
      kind: kind as Transaction["kind"],
      amount: amt,
      category_id: kind === "transfer" ? null : categoryId || null,
      wallet_id: walletId,
      to_wallet_id: kind === "transfer" ? toWalletId : null,
      occurred_on: date,
      note: note.trim(),
    };

    // Offline: giao dich moi (khong phai sua) -> xep hang doi, dong bo khi co mang
    if (!isEdit && typeof navigator !== "undefined" && !navigator.onLine) {
      enqueueTx(user.id, payload);
      setQueued(true);
      setSaving(false);
      setTimeout(() => router.replace("/transactions"), 600);
      return;
    }

    let txId = tx?.id;
    if (isEdit && txId) {
      await supabase.from("transactions").update(payload).eq("id", txId);
    } else {
      const { data, error: insErr } = await supabase
        .from("transactions")
        .insert({ ...payload, user_id: user.id })
        .select("id")
        .single();
      if (insErr) {
        setError(insErr.message);
        setSaving(false);
        return;
      }
      txId = data.id;
    }

    if (receipt) {
      const path = await uploadReceipt(user.id, txId);
      if (path) await supabase.from("transactions").update({ receipt_path: path }).eq("id", txId);
    }

    setSaving(false);
    router.replace("/transactions");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      {/* Loai giao dich */}
      <div className="grid grid-cols-3 gap-2">
        {TX_KINDS.map((k) => (
          <button
            key={k.value}
            type="button"
            onClick={() => {
              setKind(k.value);
              setCategoryId("");
            }}
            className={cn(
              "tap rounded-xl border py-3 text-sm font-semibold",
              kind === k.value ? "border-transparent text-white" : "border-border bg-card text-muted"
            )}
            style={kind === k.value ? { background: k.color } : undefined}
          >
            {k.label}
          </button>
        ))}
      </div>

      {/* So tien */}
      <div>
        <label className="mb-1 block text-sm font-medium text-muted">Số tiền (₫)</label>
        <MoneyInput
          placeholder="0"
          value={amount}
          onChange={setAmount}
          className="py-4 text-center text-3xl font-extrabold tracking-tight"
          autoFocus={!isEdit}
          required
        />
      </div>

      {/* Goi y danh muc theo ghi chu */}
      {suggested && (
        <button
          type="button"
          onClick={() => setCategoryId(suggested.id)}
          className="tap flex w-full items-center gap-2 rounded-xl border border-dashed border-accent/50 bg-accent/5 px-3 py-2.5 text-left text-sm"
        >
          <Sparkles size={15} className="shrink-0 text-accent" />
          <span className="text-muted">Gợi ý:</span>
          <span className="font-semibold" style={{ color: suggested.color }}>{suggested.name}</span>
          <span className="ml-auto text-xs text-muted">chạm để chọn</span>
        </button>
      )}

      {/* Danh muc */}
      {kind !== "transfer" && (
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Danh mục</label>
          <div className="flex flex-wrap gap-2">
            {kindCats.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryId(c.id)}
                className={cn(
                  "tap rounded-full border px-3 py-1.5 text-sm font-medium",
                  categoryId === c.id ? "border-transparent text-white" : "border-border bg-card text-muted"
                )}
                style={categoryId === c.id ? { background: c.color } : undefined}
              >
                {c.name}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCatSheet(true)}
              className="tap flex items-center gap-1 rounded-full border border-dashed border-accent/60 px-3 py-1.5 text-sm font-semibold text-accent"
            >
              <Plus size={15} /> Thêm
            </button>
          </div>
        </div>
      )}

      {/* Vi */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">{kind === "transfer" ? "Từ ví" : "Ví"}</label>
          <Select value={walletId} onChange={(e) => setWalletId(e.target.value)}>
            {activeWallets.map((w) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </Select>
        </div>
        {kind === "transfer" && (
          <div>
            <label className="mb-1 block text-sm font-medium text-muted">Đến ví</label>
            <Select value={toWalletId} onChange={(e) => setToWalletId(e.target.value)}>
              <option value="">— Chọn —</option>
              {activeWallets.filter((w) => w.id !== walletId).map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </Select>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Ngày</label>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-muted">Ghi chú</label>
          <Input placeholder="Ăn trưa…" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium text-muted">Ảnh hóa đơn (tùy chọn)</label>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => setReceipt(e.target.files?.[0] ?? null)}
        />
        <Button type="button" variant="secondary" className="w-full" onClick={() => fileRef.current?.click()}>
          {receipt ? `📎 ${receipt.name}` : "📷 Chụp / chọn ảnh"}
        </Button>
      </div>

      {queued && (
        <p className="flex items-center gap-1.5 rounded-xl bg-amber-500/10 px-3 py-2 text-sm font-medium text-amber-600 dark:text-amber-400">
          <WifiOff size={15} /> Đã lưu offline — sẽ tự đồng bộ khi có mạng.
        </p>
      )}
      {error && <p className="text-sm text-red-500">{error}</p>}

      <Button type="submit" className="w-full py-4 text-base" disabled={saving}>
        {saving ? "Đang lưu…" : isEdit ? "Lưu thay đổi" : "Lưu giao dịch"}
      </Button>

      {/* Hop thoai them danh muc — loai theo tab Chi/Thu dang chon */}
      <Sheet open={catSheet} onClose={() => setCatSheet(false)} title="Thêm danh mục">
        <CategoryForm
          key={`${kind}-${String(catSheet)}`}
          categories={allCategories}
          defaultKind={kind === "income" ? "income" : "expense"}
          lockKind
          onSaved={(cat) => {
            setLocalCats((cs) => [...cs, cat]);
            setCategoryId(cat.id);
          }}
        />
      </Sheet>
    </form>
  );
}
