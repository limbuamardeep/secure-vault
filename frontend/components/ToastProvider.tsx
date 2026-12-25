"use client";

import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { Notice } from "@/lib/types";
import { noticeBox } from "@/lib/ui";

type ShowToast = (kind: Notice["kind"], message: string) => void;

const ToastContext = createContext<ShowToast | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // shortcut: one toast at a time, the newest wins; use a list if results ever overlap.
  const [toast, setToast] = useState<(Notice & { id: number }) | null>(null);
  const showToast = useCallback<ShowToast>((kind, message) => setToast({ kind, message, id: Date.now() }), []);

  useEffect(() => setToast(null), [pathname]);

  // Errors stay until dismissed so they cannot be missed.
  useEffect(() => {
    if (!toast || toast.kind === "error") return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div aria-live="polite" className="fixed right-4 bottom-4 z-30 w-[calc(100%-2rem)] max-w-sm">
        {toast && (
          <div key={toast.id} role={toast.kind === "error" ? "alert" : undefined} className={`${noticeBox(toast.kind)} animate-toast-in shadow-lg`}>
            <span className="text-sm wrap-anywhere">{toast.message}</span>
            <button type="button" className="grid size-7 shrink-0 place-items-center text-lg max-md:size-11" aria-label="Dismiss notification" onClick={() => setToast(null)}>×</button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const showToast = useContext(ToastContext);
  if (!showToast) throw new Error("useToast must be used within ToastProvider.");
  return showToast;
}
