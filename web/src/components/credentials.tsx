"use client";
import { Modal } from "./modal";
import { Button } from "./ui";

export interface Creds { title: string; username: string; password: string; emailed?: boolean }

/** Shown once, right after approving a bidder or resetting a password. */
export function CredentialsModal({ creds, onClose }: { creds: Creds | null; onClose: () => void }) {
  return (
    <Modal open={!!creds} onClose={onClose} title={creds?.title ?? ""} footer={<Button onClick={onClose}>Done</Button>}>
      <p className="mb-4 text-muted">{creds?.emailed ? "These login details were emailed to the bidder. " : "Share these login details through a secure channel. "}The password is shown only once.</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-s border border-dashed border-line-strong bg-paper p-3">
        <dt className="text-muted">Username</dt><dd><code className="font-bold">{creds?.username}</code></dd>
        <dt className="text-muted">Password</dt><dd><code className="font-bold">{creds?.password}</code></dd>
      </dl>
    </Modal>
  );
}
