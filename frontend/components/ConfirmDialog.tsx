"use client";

import { Modal } from "@/components/Modal";
import { dangerButton, secondaryButton } from "@/lib/ui";

export type Confirmation = {
  title: string;
  message: string;
  action: string;
  resolve: (confirmed: boolean) => void;
};

export function ConfirmDialog({ title, message, action, resolve }: Confirmation) {
  return (
    <Modal role="alertdialog" labelledBy="confirm-dialog-title" onClose={() => resolve(false)}>
      <h2 id="confirm-dialog-title" className="text-lg font-bold wrap-anywhere">{title}</h2>
      <p className="mt-2 text-muted">{message}</p>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={secondaryButton} data-autofocus onClick={() => resolve(false)}>Cancel</button>
        <button type="button" className={dangerButton} onClick={() => resolve(true)}>{action}</button>
      </div>
    </Modal>
  );
}
