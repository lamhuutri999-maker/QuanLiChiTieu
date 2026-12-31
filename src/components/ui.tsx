"use client";

import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type ChangeEvent, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn("glass rounded-2xl bg-card border border-border shadow-sm", className)}>
      {children}
    </div>
  );
}

export function Button({
  className,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" }) {
  return (
    <button
      className={cn(
        "tap inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold min-h-[44px] disabled:opacity-50",
        variant === "primary" && "bg-gradient-accent text-white shadow-md",
        variant === "secondary" && "glass-soft bg-accent/10 text-accent",
        variant === "ghost" && "glass-soft text-foreground",
        variant === "danger" && "glass-soft bg-red-500/10 text-red-500",
        className
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "w-full rounded-xl border border-border bg-card px-4 py-3 text-base outline-none focus:ring-2 focus:ring-accent/40 min-h-[44px]",
        className
      )}
      {...props}
    />
  );
}

const MONEY_MAX_DIGITS = 15;

function moneyToDigits(s: string): string {
  return s.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, MONEY_MAX_DIGITS);
}

function formatMoneyDigits(d: string): string {
  return d ? d.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "";
}

/** Vi tri caret sau khi da co `digitCount` chu so trong chuoi da format. */
function caretAfterDigits(formatted: string, digitCount: number): number {
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (formatted[i] >= "0" && formatted[i] <= "9") {
      seen++;
      if (seen === digitCount) return i + 1;
    }
  }
  return formatted.length;
}

/**
 * Ô nhập số tiền VND: hiển thị có dấu chấm hàng nghìn (1.000.000),
 * `value`/`onChange` dùng chuỗi chữ số thuần ("1000000") — parseVND đọc trực tiếp.
 * Dán "1.000.000 ₫" vẫn đúng; xóa hết thì rỗng; caret giữ đúng vị trí.
 */
export function MoneyInput({
  value,
  onChange,
  className,
  ...props
}: {
  value: string;
  onChange: (rawDigits: string) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "inputMode">) {
  const ref = useRef<HTMLInputElement>(null);
  const caretDigits = useRef<number | null>(null);
  const display = formatMoneyDigits(moneyToDigits(value));

  useLayoutEffect(() => {
    if (caretDigits.current !== null && ref.current) {
      const pos = caretAfterDigits(display, caretDigits.current);
      ref.current.setSelectionRange(pos, pos);
      caretDigits.current = null;
    }
  });

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const el = e.target;
    // So chu so dung truoc con tro trong gia tri MOI -> dat lai caret sau format
    caretDigits.current = moneyToDigits(el.value.slice(0, el.selectionStart ?? el.value.length)).length;
    onChange(moneyToDigits(el.value));
  }

  return (
    <input
      ref={ref}
      type="text"
      inputMode="numeric"
      className={cn(
        "w-full rounded-xl border border-border bg-card px-4 py-3 text-base outline-none focus:ring-2 focus:ring-accent/40 min-h-[44px]",
        className
      )}
      value={display}
      onChange={handleChange}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "w-full rounded-xl border border-border bg-card px-4 py-3 text-base outline-none focus:ring-2 focus:ring-accent/40 min-h-[44px] appearance-none",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

/** Bottom sheet trượt từ dưới lên — dùng cho form nhập chi tiêu, sửa, xóa. */
export function Sheet({
  open,
  onClose,
  title,
  bare = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** bo padding quanh children (dung cho noi dung full-bleed nhu ho so) */
  bare?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/40"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          {/* Mobile: sheet truot tu day | Desktop (>=768px): hop thoai giua man hinh */}
          <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-6">
            <motion.div
              role="dialog"
              aria-modal="true"
              className="glass pointer-events-auto flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-3xl border-t border-border bg-card pb-safe shadow-2xl md:mx-4 md:rounded-3xl md:border"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
            >
              <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-border md:hidden" />
              {title && (
                <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-1 md:pt-3">
                  <h2 className="text-lg font-bold">{title}</h2>
                  <button onClick={onClose} className="tap rounded-full p-2 text-muted hover:bg-border/50" aria-label="Đóng">
                    <X size={20} />
                  </button>
                </div>
              )}
              <div className={cn("overflow-y-auto", bare ? "" : "px-5 pb-6 md:pb-8")}>{children}</div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-border/60", className)} />;
}

export function EmptyState({ icon, title, hint }: { icon?: ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-center text-muted">
      {icon}
      <p className="font-semibold text-foreground">{title}</p>
      {hint && <p className="text-sm">{hint}</p>}
    </div>
  );
}

export function Toast({ message, action, onAction }: { message: string; action?: string; onAction?: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="fixed bottom-24 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-3 rounded-xl bg-foreground px-4 py-3 text-sm font-medium text-background shadow-xl"
    >
      <span>{message}</span>
      {action && onAction && (
        <button onClick={onAction} className="font-bold text-accent">
          {action}
        </button>
      )}
    </motion.div>
  );
}
