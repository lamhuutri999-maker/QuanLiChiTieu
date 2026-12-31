"use client";

import { Card, Skeleton } from "@/components/ui";
import { GroupShell } from "@/components/GroupShell";
import { GroupExpenseForm } from "@/components/GroupExpenseForm";
import { useFinance } from "@/lib/useFinance";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

export default function NewGroupExpensePage() {
  const { id } = useParams<{ id: string }>();
  const { categories, loading: catLoading } = useFinance();

  return (
    <GroupShell groupId={id}>
      {(d) => (
        <div className="mx-auto max-w-lg">
          <Link href={`/groups/${id}/expenses`} className="tap mb-3 inline-flex items-center gap-1 text-sm text-muted">
            <ArrowLeft size={16} /> Chi tiêu nhóm
          </Link>
          <h1 className="mb-4 text-xl font-extrabold">Khoản chi nhóm mới</h1>
          {catLoading ? (
            <Card className="space-y-3 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></Card>
          ) : (
            <Card className="p-5">
              <GroupExpenseForm
                groupId={id}
                members={d.members}
                me={d.me}
                categories={categories}
              />
            </Card>
          )}
        </div>
      )}
    </GroupShell>
  );
}
