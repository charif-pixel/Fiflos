"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonClass } from "./index";
import type { ActionResult } from "@/lib/actions";

export function SubmitButton({
  children,
  pendingLabel = "Enregistrement…",
  variant = "primary",
  className,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={buttonClass(variant, "md", className)}>
      {pending && <Loader2 className="animate-spin" />}
      {pending ? pendingLabel : children}
    </button>
  );
}

/** Les fenêtres modales sont dans la « top layer » : on y remonte la zone des messages pour qu'ils restent visibles. */
function raiseToaster() {
  const host = document.querySelector<HTMLElement>("section[data-react-aria-top-layer]");
  if (!host || typeof host.showPopover !== "function") return;
  host.setAttribute("popover", "manual");
  host.classList.add("toaster-host");
  if (host.matches(":popover-open")) host.hidePopover();
  host.showPopover();
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  size?: "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      raiseToaster();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${size === "lg" ? "max-w-2xl" : "max-w-lg"} rounded-xl border border-line bg-white p-0 text-ink shadow-xl`}
    >
      {open && (
        <div className="flex max-h-[85vh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <h2 className="font-serif text-[22px] leading-tight font-bold text-navy-900">{title}</h2>
              {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
            </div>
            <button type="button" onClick={onClose} className="rounded-md p-1 text-muted hover:bg-surface" aria-label="Fermer">
              <X className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}

/** Bouton qui demande confirmation avant d'exécuter une action serveur. */
export function ConfirmAction({
  trigger,
  title,
  message,
  confirmLabel = "Confirmer",
  tone = "danger",
  action,
  requireText,
}: {
  trigger: (open: () => void) => ReactNode;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  tone?: "danger" | "primary";
  action: () => Promise<ActionResult<unknown>>;
  requireText?: string;
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, start] = useTransition();
  const blocked = requireText !== undefined && typed.trim() !== requireText;
  return (
    <>
      {trigger(() => setOpen(true))}
      <Modal open={open} onClose={() => !pending && setOpen(false)} title={title}>
        <div className="text-[14px] leading-relaxed text-[#344054]">{message}</div>
        {requireText !== undefined && (
          <div className="mt-4">
            <label className="text-[13px] text-muted" htmlFor="confirm-text">
              Pour confirmer, saisissez <b className="text-ink">{requireText}</b>
            </label>
            <input
              id="confirm-text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-line px-3"
              autoComplete="off"
            />
          </div>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
            Annuler
          </Button>
          <Button
            variant={tone}
            disabled={pending || blocked}
            onClick={() =>
              start(async () => {
                const res = await action();
                if (res.ok) {
                  toast.success(res.message ?? "Action effectuée.");
                  setOpen(false);
                  setTyped("");
                } else toast.error(res.error);
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />}
            {confirmLabel}
          </Button>
        </div>
      </Modal>
    </>
  );
}

/** Affiche un toast à chaque nouveau résultat d'action. */
export function useResultToast(result: ActionResult<unknown> | null, onSuccess?: () => void) {
  const last = useRef<ActionResult<unknown> | null>(null);
  useEffect(() => {
    if (!result || result === last.current) return;
    last.current = result;
    if (result.ok) {
      if (result.message) toast.success(result.message);
      onSuccess?.();
    } else if (!result.fieldErrors) {
      toast.error(result.error);
    } else {
      toast.error(result.error);
    }
  }, [result, onSuccess]);
}
