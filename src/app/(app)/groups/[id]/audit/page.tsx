"use client";

import { Card } from "@/components/ui";
import { GroupShell } from "@/components/GroupShell";
import { useParams } from "next/navigation";
import { useState } from "react";

const ACTION_LABELS: Record<string, string> = {
  create_group: "tạo nhóm",
  join: "tham gia nhóm",
  create_invite: "tạo mã mời",
  create_expense: "thêm khoản chi",
  update_expense: "sửa khoản chi",
  delete_expense: "xóa khoản chi",
  leave: "rời nhóm",
  remove_member: "xóa thành viên",
  set_role: "đổi vai trò",
  transfer_ownership: "chuyển quyền trưởng nhóm",
};

export default function GroupAuditPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <GroupShell groupId={id}>
      {(d) => <AuditList data={d} />}
    </GroupShell>
  );
}

function AuditList({ data: d }: { data: ReturnType<typeof import("@/lib/useGroupData").useGroupData> }) {
  const [filter, setFilter] = useState("all");
  {
    const name = (uid: string | null) => {
          if (!uid) return "Hệ thống";
          const m = d.members.find((x) => x.user_id === uid);
          return m?.display_name ?? "(đã rời)";
        };
        const rows = d.audit.filter((a) => filter === "all" || a.action.includes(filter));
        return (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {["all", "expense", "member", "invite"].map((f) => (
                <button key={f} onClick={() => setFilter(f)}
                  className={`tap shrink-0 rounded-full px-3 py-1.5 text-xs font-medium ${filter === f ? "bg-accent-solid text-white" : "bg-card border border-border text-muted"}`}>
                  {f === "all" ? "Tất cả" : f === "expense" ? "Chi tiêu" : f === "member" ? "Thành viên" : "Mời"}
                </button>
              ))}
            </div>
            <Card className="divide-y divide-border">
              {rows.length === 0 && <p className="p-4 text-center text-sm text-muted">Chưa có nhật ký.</p>}
              {rows.map((a) => (
                <div key={a.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p><b>{name(a.actor_id)}</b> {ACTION_LABELS[a.action] ?? a.action}</p>
                    <p className="text-xs text-muted">
                      {new Date(a.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                      {a.meta && Object.keys(a.meta).length > 0 && ` · ${JSON.stringify(a.meta).slice(0, 80)}`}
                    </p>
                  </div>
                </div>
              ))}
            </Card>
          </div>
        );
  }
}
