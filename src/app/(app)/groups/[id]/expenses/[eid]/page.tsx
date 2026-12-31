"use client";

import { Button, Card } from "@/components/ui";
import { GroupShell } from "@/components/GroupShell";
import { GroupExpenseForm } from "@/components/GroupExpenseForm";
import { useFinance } from "@/lib/useFinance";
import { formatVND } from "@/lib/money";
import { createClient } from "@/lib/supabase/client";
import { fmtDate } from "@/lib/utils";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

export default function GroupExpenseDetailPage() {
  const { id, eid } = useParams<{ id: string; eid: string }>();
  const router = useRouter();
  const { categories } = useFinance();
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <GroupShell groupId={id}>
      {(d) => {
        const e = d.expenses.find((x) => x.id === eid);
        if (!e) return <Card className="p-6 text-center text-sm text-muted">Không tìm thấy khoản chi.</Card>;

        const name = (mid: string) => d.members.find((m) => m.id === mid)?.display_name ?? "?";
        const cat = categories.find((c) => c.id === e.category_id);
        const payers = d.payers.filter((p) => p.expense_id === e.id);
        const shares = d.shares.filter((s) => s.expense_id === e.id).sort((a, b) => b.amount - a.amount);
        const participants = d.participants.filter((p) => p.expense_id === e.id);
        const canModify = d.me && (e.created_by === d.me.user_id || d.isOwner);

        async function del() {
          if (!confirm("Xóa khoản chi này? Phần chịu của mọi người sẽ bị gỡ khỏi báo cáo cá nhân.")) return;
          setDeleting(true);
          const supabase = createClient();
          const { error } = await supabase.rpc("delete_group_expense", { p_expense: e!.id });
          setDeleting(false);
          if (error) { alert(error.message); return; }
          router.replace(`/groups/${id}/expenses`);
        }

        if (editing && canModify) {
          return (
            <div className="mx-auto max-w-lg">
              <h1 className="mb-4 text-xl font-extrabold">Sửa khoản chi</h1>
              <Card className="p-5">
                <GroupExpenseForm
                  groupId={id}
                  members={d.members}
                  me={d.me}
                  categories={categories}
                  expense={e}
                  payers={payers}
                  participants={participants}
                />
              </Card>
            </div>
          );
        }

        return (
          <div className="mx-auto max-w-lg space-y-4">
            <Link href={`/groups/${id}/expenses`} className="tap inline-flex items-center gap-1 text-sm text-muted">
              <ArrowLeft size={16} /> Chi tiêu nhóm
            </Link>

            <Card className="p-5 text-center">
              <p className="text-3xl font-extrabold text-red-500">{formatVND(e.amount)}</p>
              <p className="mt-1 text-sm font-medium">{e.note || "Khoản chi nhóm"}</p>
              <p className="text-xs text-muted">{fmtDate(e.occurred_on)}{cat ? ` · ${cat.name}` : ""}</p>
            </Card>

            <Card className="p-4">
              <h3 className="mb-2 font-bold">Người trả</h3>
              <div className="space-y-1 text-sm">
                {payers.map((p) => (
                  <div key={p.member_id} className="flex justify-between">
                    <span>{name(p.member_id)}</span>
                    <b>{formatVND(p.amount)}</b>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-4">
              <h3 className="mb-2 font-bold">Phân chia ({shares.length} người)</h3>
              <div className="space-y-1 text-sm">
                {shares.map((s) => (
                  <div key={s.member_id} className="flex justify-between">
                    <span>{name(s.member_id)}</span>
                    <span className={s.member_id === d.me?.id ? "font-bold text-accent" : ""}>{formatVND(s.amount)}</span>
                  </div>
                ))}
              </div>
            </Card>

            {canModify && (
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setEditing(true)}>
                  <Pencil size={16} /> Sửa
                </Button>
                <Button variant="danger" className="flex-1" onClick={del} disabled={deleting}>
                  <Trash2 size={16} /> {deleting ? "…" : "Xóa"}
                </Button>
              </div>
            )}
          </div>
        );
      }}
    </GroupShell>
  );
}
