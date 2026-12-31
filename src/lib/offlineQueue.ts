"use client";

import { createClient } from "@/lib/supabase/client";
import type { Transaction } from "@/lib/types";

/**
 * Hang doi offline: khi mat mang, giao dich moi duoc luu vao localStorage
 * va tu dong dong bo lai khi co mang (su kien 'online' + khi mo app).
 */

const KEY = "qlct_offline_queue";
const MAX_ITEMS = 200;

export interface QueuedTx {
  id: string; // local id
  userId: string;
  payload: Omit<Transaction, "id" | "user_id" | "created_at" | "updated_at" | "deleted_at" | "receipt_path">;
  createdAt: string;
}

function read(): QueuedTx[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as QueuedTx[];
  } catch {
    return [];
  }
}

function write(items: QueuedTx[]) {
  localStorage.setItem(KEY, JSON.stringify(items.slice(-MAX_ITEMS)));
}

export function queueSize(): number {
  return read().length;
}

export function enqueueTx(userId: string, payload: QueuedTx["payload"]): QueuedTx {
  const item: QueuedTx = {
    id: crypto.randomUUID(),
    userId,
    payload,
    createdAt: new Date().toISOString(),
  };
  write([...read(), item]);
  return item;
}

/** Gui toan bo hang doi len server. Tra ve so ban ghi thanh cong. */
export async function flushQueue(): Promise<number> {
  const items = read();
  if (items.length === 0) return 0;
  const supabase = createClient();
  let sent = 0;
  const remaining: QueuedTx[] = [];

  // Nhom theo user (thuong chi 1 user) de giam so request
  const byUser = new Map<string, QueuedTx[]>();
  for (const it of items) {
    const list = byUser.get(it.userId) ?? [];
    list.push(it);
    byUser.set(it.userId, list);
  }

  for (const [userId, group] of byUser) {
    const rows = group.map((it) => ({ ...it.payload, user_id: userId }));
    const { error } = await supabase.from("transactions").insert(rows);
    if (error) {
      // Thu tung dong de biet dong nao loi (vd thieu vi)
      for (const it of group) {
        const { error: e2 } = await supabase
          .from("transactions")
          .insert({ ...it.payload, user_id: userId });
        if (e2) remaining.push(it);
        else sent++;
      }
    } else {
      sent += group.length;
    }
  }

  if (sent > 0 || remaining.length !== items.length) {
    write(remaining);
  }
  return sent;
}

/** Dang ky flush khi co mang lai + goi 1 lan luc khoi dong. */
export function initOfflineSync(onSynced?: (count: number) => void) {
  if (typeof window === "undefined") return () => {};
  const tryFlush = async () => {
    if (!navigator.onLine) return;
    const n = await flushQueue().catch(() => 0);
    if (n > 0) onSynced?.(n);
  };
  const onOnline = () => void tryFlush();
  window.addEventListener("online", onOnline);
  void tryFlush();
  return () => window.removeEventListener("online", onOnline);
}
