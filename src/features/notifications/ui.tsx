"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CalendarDays, CheckCheck, ClipboardList, Megaphone, Siren, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button, Field, Input, Textarea, cn } from "@/components/ui";
import { ConfirmAction, SubmitButton, useResultToast } from "@/components/ui/client";
import { formatDateTime } from "@/lib/format";
import { deleteAnnouncement, deleteNotifications, markRead, publishAnnouncement, savePreferences } from "./actions";

const ICON: Record<string, typeof Bell> = {
  task_assigned: ClipboardList,
  task_updated: ClipboardList,
  deadline: CalendarDays,
  overdue: CalendarDays,
  incident: Siren,
  program: CalendarDays,
  announcement: Megaphone,
};

export type NotificationItem = { id: string; type: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string };

export function NotificationList({ items }: { items: NotificationItem[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; message?: string; error?: string }>, silent = false) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        if (!silent) toast.success(r.message);
      } else toast.error(r.error);
      router.refresh();
    });
  const unread = items.filter((i) => !i.read_at).length;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
        <span className="text-[13px] text-muted">{unread} non lue{unread > 1 ? "s" : ""}</span>
        <div className="ml-auto flex gap-2">
          <Button variant="secondary" size="sm" disabled={pending || unread === 0} onClick={() => run(() => markRead("all"))}>
            <CheckCheck /> Tout marquer comme lu
          </Button>
          <ConfirmAction
            title="Supprimer les notifications lues"
            message="Toutes vos notifications déjà lues seront supprimées."
            confirmLabel="Supprimer"
            action={async () => {
              const r = await deleteNotifications("read");
              router.refresh();
              return r;
            }}
            trigger={(o) => (
              <Button variant="secondary" size="sm" onClick={o} disabled={items.length === unread}>
                <Trash2 /> Vider les lues
              </Button>
            )}
          />
        </div>
      </div>
      <ul className="divide-y divide-line">
        {items.map((n) => {
          const Icon = ICON[n.type] ?? Bell;
          const content = (
            <>
              <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full", n.read_at ? "bg-surface text-muted" : "bg-gold-100 text-gold-600")}>
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[13.5px]", !n.read_at && "font-semibold")}>{n.title}</span>
                {n.body && <span className="mt-0.5 block text-[13px] text-[#344054]">{n.body}</span>}
                <span className="mt-0.5 block text-[12px] text-muted">{formatDateTime(n.created_at)}</span>
              </span>
            </>
          );
          return (
            <li key={n.id} className={cn("flex items-start gap-2 px-5 py-3", !n.read_at && "bg-gold-100/30")}>
              {n.link ? (
                <Link href={n.link} onClick={() => !n.read_at && void markRead([n.id])} className="flex min-w-0 flex-1 items-start gap-3 hover:opacity-80">
                  {content}
                </Link>
              ) : (
                <div className="flex min-w-0 flex-1 items-start gap-3">{content}</div>
              )}
              {!n.read_at && (
                <button type="button" disabled={pending} onClick={() => run(() => markRead([n.id]), true)} className="rounded p-1.5 text-muted hover:text-ink" aria-label="Marquer comme lue" title="Marquer comme lue">
                  <CheckCheck className="size-4" />
                </button>
              )}
              <button type="button" disabled={pending} onClick={() => run(() => deleteNotifications([n.id]), true)} className="rounded p-1.5 text-muted hover:text-danger" aria-label="Supprimer" title="Supprimer">
                <Trash2 className="size-4" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

type Prefs = {
  reminder_days: number;
  notify_task_assigned: boolean;
  notify_task_updated: boolean;
  notify_deadline: boolean;
  notify_overdue: boolean;
  notify_incident: boolean;
  notify_program: boolean;
  notify_announcement: boolean;
};

const PREF_LABELS: [keyof Prefs, string][] = [
  ["notify_task_assigned", "Une tâche m'est attribuée"],
  ["notify_task_updated", "Une de mes tâches est modifiée ou commentée"],
  ["notify_deadline", "Rappel avant échéance"],
  ["notify_overdue", "Tâche en retard"],
  ["notify_incident", "Urgence signalée"],
  ["notify_program", "Changement du programme"],
  ["notify_announcement", "Annonce de la direction"],
];

export function PreferencesForm({ prefs }: { prefs: Prefs }) {
  const router = useRouter();
  const [state, action] = useActionState(savePreferences, null);
  useResultToast(state, () => router.refresh());
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="flex flex-col gap-4 p-5" noValidate>
      <Field label="Rappel avant échéance (jours)" htmlFor="reminder_days" error={fe?.reminder_days} hint="Rappel quotidien à 07 h 05 GMT.">
        <Input id="reminder_days" name="reminder_days" type="number" min={0} max={30} defaultValue={prefs.reminder_days} className="w-28" />
      </Field>
      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-1 text-[13px] font-medium">Me notifier quand…</legend>
        {PREF_LABELS.map(([k, label]) => (
          <label key={k} className="flex items-center gap-2.5 text-[13.5px]">
            <input type="checkbox" name={k} defaultChecked={prefs[k] as boolean} className="size-4 accent-[#0B1F3A]" />
            {label}
          </label>
        ))}
      </fieldset>
      <div>
        <SubmitButton>Enregistrer les préférences</SubmitButton>
      </div>
    </form>
  );
}

export function AnnouncementForm() {
  const router = useRouter();
  const [state, action] = useActionState(publishAnnouncement, null);
  const [key, setKey] = useState(0);
  useResultToast(state, () => {
    setKey((k) => k + 1);
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} key={key} className="flex flex-col gap-3 p-5" noValidate>
      <Field label="Titre" htmlFor="a-title" error={fe?.title} required>
        <Input id="a-title" name="title" />
      </Field>
      <Field label="Message" htmlFor="a-body">
        <Textarea id="a-body" name="body" rows={3} />
      </Field>
      <div>
        <SubmitButton pendingLabel="Publication…">
          <Megaphone className="size-4" /> Publier l&apos;annonce
        </SubmitButton>
      </div>
    </form>
  );
}

export function DeleteAnnouncement({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  return (
    <ConfirmAction
      title="Supprimer l'annonce"
      message={<>Supprimer <b>{title}</b> ? Les notifications déjà reçues restent dans les boîtes de chacun.</>}
      confirmLabel="Supprimer"
      action={async () => {
        const r = await deleteAnnouncement(id);
        if (r.ok) router.refresh();
        return r;
      }}
      trigger={(o) => (
        <button type="button" onClick={o} className="rounded p-1 text-muted hover:text-danger" aria-label={`Supprimer l'annonce ${title}`}>
          <Trash2 className="size-4" />
        </button>
      )}
    />
  );
}
