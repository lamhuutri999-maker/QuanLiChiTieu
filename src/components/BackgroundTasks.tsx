"use client";

import { Toast } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { initOfflineSync } from "@/lib/offlineQueue";
import { AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";

/**
 * Chay ngam trong AppShell:
 *  - 1 lan/ngay goi RPC process_recurring() de ghi cac khoan dinh ky den han.
 *  - Dong bo hang doi offline (localStorage) khi co mang lai.
 */
export function BackgroundTasks() {
  const [toast, setToast] = useState<string | null>(null);

  // Dong bo offline: flush ngay khi mount (neu co mang) + moi khi co 'online'
  useEffect(() => {
    const cleanup = initOfflineSync((n) => setToast(`Đã đồng bộ ${n} giao dịch offline`));
    return cleanup;
  }, []);

  // process_recurring: 1 lan moi ngay
  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const key = `qlct_rec_${today}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void (async () => {
      const supabase = createClient();
      try {
        const { data } = await supabase.rpc("process_recurring");
        if (typeof data === "number" && data > 0) {
          setToast(`Đã tự động ghi ${data} khoản định kỳ đến hạn`);
        }
      } catch {
        // chua migrate 0003 hoac offline -> bo qua
      }
    })();
  }, []);

  // Tu an toast sau 3.5s
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <AnimatePresence>
      {toast && <Toast message={toast} />}
    </AnimatePresence>
  );
}
