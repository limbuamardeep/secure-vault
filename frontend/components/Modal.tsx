"use client";

import { ReactNode, useLayoutEffect, useRef } from "react";

export function Modal({
  labelledBy,
  role,
  onClose,
  children,
}: {
  labelledBy: string;
  role?: "alertdialog";
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  // showModal keeps focus inside; close hands it back to the button that opened the dialog.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    dialog?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={dialogRef} role={role} aria-labelledby={labelledBy} className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl border border-line bg-panel text-ink shadow-2xl backdrop:bg-slate-900/60 backdrop:backdrop-blur-xs" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="p-6">{children}</div>
    </dialog>
  );
}
