import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tài khoản" };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-accent text-2xl font-extrabold text-white shadow-lg">
            ₫
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Quản Lý Chi Tiêu</h1>
          <p className="mt-1 text-sm text-muted">Chi tiêu thông minh, nhóm vui vẻ</p>
        </div>
        {children}
      </div>
    </main>
  );
}
