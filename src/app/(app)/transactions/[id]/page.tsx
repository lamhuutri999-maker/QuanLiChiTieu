"use client";

import { Card, Skeleton } from "@/components/ui";
import { TransactionForm } from "@/components/TransactionForm";
import { useFinance } from "@/lib/useFinance";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";

export default function EditTransactionPage() {
  const { id } = useParams<{ id: string }>();
  const { wallets, categories, transactions, loading } = useFinance();
  const tx = transactions.find((t) => t.id === id);
  const router = useRouter();

  // Esc -> quay lai trang giao dich
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector('[role="dialog"]')) router.push("/transactions");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  return (
    <div className="mx-auto max-w-lg md:my-[8vh] md:max-w-xl">
      <Link href="/transactions" className="tap mb-3 inline-flex items-center gap-1 text-sm text-muted">
        <ArrowLeft size={16} /> Giao dịch
      </Link>
      <h1 className="mb-4 text-xl font-extrabold">Sửa giao dịch</h1>
      {loading ? (
        <Card className="space-y-3 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></Card>
      ) : tx ? (
        <Card className="p-5 shadow-md md:rounded-3xl md:p-8 md:shadow-xl">
          <TransactionForm wallets={wallets} categories={categories} tx={tx} />
        </Card>
      ) : (
        <Card className="p-5 text-center text-sm text-muted">Không tìm thấy giao dịch</Card>
      )}
    </div>
  );
}
