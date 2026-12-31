"use client";

import { Card, Skeleton } from "@/components/ui";
import { TransactionForm } from "@/components/TransactionForm";
import { useFinance } from "@/lib/useFinance";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function NewTransactionPage() {
  const { wallets, categories, loading } = useFinance();

  return (
    <div className="mx-auto max-w-lg">
      <Link href="/transactions" className="tap mb-3 inline-flex items-center gap-1 text-sm text-muted">
        <ArrowLeft size={16} /> Giao dịch
      </Link>
      <h1 className="mb-4 text-xl font-extrabold">Ghi khoản mới</h1>
      {loading ? (
        <Card className="space-y-3 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></Card>
      ) : (
        <Card className="p-5">
          <TransactionForm wallets={wallets} categories={categories} />
        </Card>
      )}
    </div>
  );
}
