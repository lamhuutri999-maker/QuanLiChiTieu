"use client";

import { Button, Card, Input, Select } from "@/components/ui";
import { parseVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import type { WalletType } from "@/lib/types";
import { WALLET_TYPES } from "@/lib/utils";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface Draft {
  name: string;
  type: WalletType;
  balance: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Draft[]>([
    { name: "Tiền mặt", type: "cash", balance: "0" },
    { name: "Ngân hàng", type: "bank", balance: "0" },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function update(i: number, patch: Partial<Draft>) {
    setDrafts((d) => d.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  }

  async function finish(skip = false) {
    setSaving(true);
    setError("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const rows = drafts
      .filter((d) => d.name.trim())
      .map((d) => ({
        user_id: user.id,
        name: d.name.trim(),
        type: d.type,
        opening_balance: parseVND(d.balance) ?? 0,
      }));

    if (!skip && rows.length === 0) {
      setError("Thêm ít nhất 1 ví hoặc bấm “Để sau”");
      setSaving(false);
      return;
    }
    if (rows.length) {
      const { error: e } = await supabase.from("wallets").insert(rows);
      if (e) { setError(e.message); setSaving(false); return; }
    }
    router.replace("/overview");
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-10">
      <h1 className="text-2xl font-extrabold">Tạo ví đầu tiên</h1>
      <p className="mt-1 text-sm text-muted">Ví giúp bạn theo dõi tiền ở đâu: tiền mặt, ngân hàng, ví điện tử…</p>

      <div className="mt-5 space-y-3">
        {drafts.map((d, i) => (
          <Card key={i} className="p-3">
            <div className="flex gap-2">
              <Input className="flex-1" placeholder="Tên ví" value={d.name} onChange={(e) => update(i, { name: e.target.value })} />
              {drafts.length > 1 && (
                <button onClick={() => setDrafts((x) => x.filter((_, j) => j !== i))} className="tap rounded-xl px-3 text-muted">
                  <Trash2 size={18} />
                </button>
              )}
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Select value={d.type} onChange={(e) => update(i, { type: e.target.value as WalletType })}>
                {WALLET_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </Select>
              <Input inputMode="numeric" placeholder="Số dư đầu kỳ" value={d.balance} onChange={(e) => update(i, { balance: e.target.value })} />
            </div>
          </Card>
        ))}
        <button onClick={() => setDrafts((d) => [...d, { name: "", type: "ewallet", balance: "0" }])} className="tap flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-border py-3 text-sm font-semibold text-accent">
          <Plus size={16} /> Thêm ví khác
        </button>
      </div>

      {error && <p className="mt-3 text-sm text-red-500">{error}</p>}

      <Button className="mt-5 w-full py-4 text-base" onClick={() => finish(false)} disabled={saving}>
        {saving ? "Đang lưu…" : "Bắt đầu"}
      </Button>
      <button onClick={() => finish(true)} className="mt-2 w-full py-2 text-sm text-muted" disabled={saving}>
        Để sau, tự tạo trong Cài đặt
      </button>
    </div>
  );
}
