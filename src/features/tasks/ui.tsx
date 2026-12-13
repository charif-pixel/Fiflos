"use client";

import { useActionState, useState, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertOctagon, CalendarClock, Lock, MessageSquare, Paperclip, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Badge, Button, Field, Input, Select, Textarea, cn } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { AttachmentList, type AttachmentItem } from "@/features/attachments/card";
import { PRIORITY, TASK_STATUS, TASK_STATUS_COLOR, options } from "@/lib/labels";
import { daysUntil, formatDate, formatDateTime } from "@/lib/format";
import { addComment, deleteComment, deleteTask, saveTask, updateProgress } from "./actions";

type Opt = { id: string; label: string };
export type TaskLite = {
  id: string;
  title: string;
  description: string | null;
  assignee_id: string | null;
  commission_id: string | null;
  due_date: string | null;
  priority: keyof typeof PRIORITY;
  status: keyof typeof TASK_STATUS;
  is_blocked: boolean;
  blocked_reason: string | null;
  assigneeName: string | null;
  commissionName: string | null;
  comments: number;
  files: number;
  canManage: boolean;
  isMine: boolean;
};

/** Lien qui ouvre le détail d'une tâche en conservant la vue et les filtres. */
export function useTaskHref() {
  const params = useSearchParams();
  const pathname = usePathname();
  return (id: string | null) => {
    const p = new URLSearchParams(params.toString());
    if (id) p.set("tache", id);
    else p.delete("tache");
    return `${pathname}${p.size ? `?${p}` : ""}`;
  };
}

export function TaskLink({ id, children, className }: { id: string; children: React.ReactNode; className?: string }) {
  const href = useTaskHref();
  return (
    <Link href={href(id)} scroll={false} className={className}>
      {children}
    </Link>
  );
}

export function DueLabel({ date, status }: { date: string | null; status: string }) {
  if (!date) return <span className="text-muted">—</span>;
  const d = daysUntil(date)!;
  const open = status !== "termine" && status !== "annule";
  const tone = open && d < 0 ? "text-danger font-medium" : open && d <= 2 ? "text-warning font-medium" : "";
  return (
    <span className={cn("whitespace-nowrap", tone)}>
      {formatDate(date, { day: "numeric", month: "short" })}
      {open && d < 0 && ` · ${-d} j de retard`}
      {open && d === 0 && " · aujourd'hui"}
    </span>
  );
}

function TaskForm({ task, people, commissions, onClose, unrestricted }: { task?: TaskLite; people: Opt[]; commissions: Opt[]; onClose: () => void; unrestricted: boolean }) {
  const router = useRouter();
  const href = useTaskHref();
  const [state, action] = useActionState(saveTask, null);
  const [blocked, setBlocked] = useState(task?.is_blocked ?? false);
  useResultToast(state, () => {
    onClose();
    if (!task && state?.ok && state.data) router.replace(href(state.data.id), { scroll: false });
    else router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {task && <input type="hidden" name="id" value={task.id} />}
      <Field label="Titre" htmlFor="t-title" error={fe?.title} required className="sm:col-span-2">
        <Input id="t-title" name="title" defaultValue={task?.title ?? ""} autoFocus />
      </Field>
      <Field label="Description" htmlFor="t-desc" error={fe?.description} className="sm:col-span-2">
        <Textarea id="t-desc" name="description" rows={4} defaultValue={task?.description ?? ""} />
      </Field>
      <Field label="Commission" htmlFor="t-com" error={fe?.commission_id} hint={unrestricted ? undefined : "Commissions dont vous êtes responsable."}>
        <Select id="t-com" name="commission_id" defaultValue={task?.commission_id ?? (unrestricted ? "" : commissions[0]?.id)}>
          {unrestricted && <option value="">— Aucune —</option>}
          {commissions.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Responsable" htmlFor="t-ass" error={fe?.assignee_id}>
        <Select id="t-ass" name="assignee_id" defaultValue={task?.assignee_id ?? ""}>
          <option value="">— Non attribuée —</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Échéance" htmlFor="t-due" error={fe?.due_date}>
        <Input id="t-due" name="due_date" type="date" defaultValue={task?.due_date ?? ""} />
      </Field>
      <Field label="Priorité" htmlFor="t-pri">
        <Select id="t-pri" name="priority" defaultValue={task?.priority ?? "normale"}>
          {options(PRIORITY).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Statut" htmlFor="t-st">
        <Select id="t-st" name="status" defaultValue={task?.status ?? "a_faire"}>
          {options(TASK_STATUS).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <label className="flex items-center gap-2 self-end pb-2 text-[13.5px]">
        <input type="checkbox" name="is_blocked" checked={blocked} onChange={(e) => setBlocked(e.target.checked)} className="size-4 accent-[#B42318]" />
        Tâche bloquée
      </label>
      {blocked && (
        <Field label="Raison du blocage" htmlFor="t-br" error={fe?.blocked_reason} required className="sm:col-span-2">
          <Input id="t-br" name="blocked_reason" defaultValue={task?.blocked_reason ?? ""} />
        </Field>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <SubmitButton>{task ? "Enregistrer" : "Créer la tâche"}</SubmitButton>
      </div>
    </form>
  );
}

export function NewTaskButton(props: { people: Opt[]; commissions: Opt[]; unrestricted: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Nouvelle tâche
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle tâche" size="lg">
        {open && <TaskForm {...props} onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

export function StatusSelect({ task, disabled, className }: { task: Pick<TaskLite, "id" | "status">; disabled?: boolean; className?: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Select
      aria-label="Statut"
      value={task.status}
      disabled={disabled || pending}
      className={cn("h-8 w-32 text-[12.5px]", className)}
      onChange={(e) =>
        start(async () => {
          const r = await updateProgress(task.id, { status: e.target.value });
          if (r.ok) {
            toast.success(r.message);
            router.refresh();
          } else toast.error(r.error);
        })
      }
    >
      {options(TASK_STATUS).map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </Select>
  );
}

/** Kanban : glisser-déposer natif + sélecteur de statut (clavier, mobile). */
export function Kanban({ tasks, readOnly }: { tasks: TaskLite[]; readOnly: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [over, setOver] = useState<string | null>(null);
  const [local, setLocal] = useState<Record<string, string>>({});
  const statusOf = (t: TaskLite) => (local[t.id] ?? t.status) as TaskLite["status"];
  const columns = (Object.keys(TASK_STATUS) as TaskLite["status"][]).filter((s) => s !== "annule" || tasks.some((t) => statusOf(t) === "annule"));
  const move = (id: string, status: string) => {
    const t = tasks.find((x) => x.id === id);
    if (!t || statusOf(t) === status) return;
    if (!t.canManage && !t.isMine) return void toast.error("Vous ne pouvez modifier que vos propres tâches.");
    setLocal((l) => ({ ...l, [id]: status }));
    start(async () => {
      const r = await updateProgress(id, { status });
      if (r.ok) toast.success(`« ${t.title} » → ${TASK_STATUS[status as TaskLite["status"]].label}`);
      else {
        toast.error(r.error);
        setLocal((l) => {
          const n = { ...l };
          delete n[id];
          return n;
        });
      }
      router.refresh();
    });
  };
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {columns.map((col) => {
        const list = tasks.filter((t) => statusOf(t) === col);
        return (
          <section
            key={col}
            aria-label={TASK_STATUS[col].label}
            onDragOver={(e) => {
              if (readOnly) return;
              e.preventDefault();
              setOver(col);
            }}
            onDragLeave={() => setOver((o) => (o === col ? null : o))}
            onDrop={(e) => {
              e.preventDefault();
              setOver(null);
              const id = e.dataTransfer.getData("text/task");
              if (id) move(id, col);
            }}
            className={cn("flex w-64 min-w-64 flex-1 shrink-0 flex-col rounded-xl border border-line bg-surface", over === col && "border-navy-400 bg-navy-50")}
          >
            <header className="flex items-center gap-2 px-3 py-2.5">
              <span className="size-2.5 rounded-full" style={{ background: TASK_STATUS_COLOR[col] }} />
              <h3 className="text-[13px] font-semibold">{TASK_STATUS[col].label}</h3>
              <span className="tabular ml-auto text-[12px] text-muted">{list.length}</span>
            </header>
            <ul className="flex min-h-24 flex-col gap-2 px-2 pb-2">
              {list.map((t) => (
                <li
                  key={t.id}
                  draggable={!readOnly && (t.canManage || t.isMine)}
                  onDragStart={(e) => e.dataTransfer.setData("text/task", t.id)}
                  className="rounded-lg border border-line bg-white p-3 shadow-xs"
                >
                  <TaskLink id={t.id} className="block text-[13.5px] leading-snug font-medium hover:underline">
                    {t.title}
                  </TaskLink>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                    {t.priority !== "normale" && <Badge tone={PRIORITY[t.priority].tone}>{PRIORITY[t.priority].label}</Badge>}
                    {t.is_blocked && (
                      <Badge tone="danger">
                        <Lock className="size-3" /> Bloquée
                      </Badge>
                    )}
                    {t.commissionName && <span className="text-muted">{t.commissionName}</span>}
                  </div>
                  <div className="mt-2 flex items-center gap-2 text-[12px] text-muted">
                    <UserRound className="size-3.5" />
                    <span className="min-w-0 flex-1 truncate">{t.assigneeName ?? "Non attribuée"}</span>
                    {t.due_date && <DueLabel date={t.due_date} status={statusOf(t)} />}
                  </div>
                  {!readOnly && (t.canManage || t.isMine) && (
                    <Select aria-label={`Déplacer ${t.title}`} value={statusOf(t)} onChange={(e) => move(t.id, e.target.value)} className="mt-2 h-7 w-full text-[12px] lg:hidden">
                      {options(TASK_STATUS).map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </Select>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

type Comment = { id: string; body: string; created_at: string; author_id: string | null; author: string };

function CommentForm({ taskId }: { taskId: string }) {
  const router = useRouter();
  const [state, action] = useActionState(addComment, null);
  const [key, setKey] = useState(0);
  useResultToast(state, () => {
    setKey((k) => k + 1);
    router.refresh();
  });
  return (
    <form action={action} key={key} className="mt-3 flex flex-col gap-2">
      <input type="hidden" name="task_id" value={taskId} />
      <Textarea name="body" rows={2} placeholder="Ajouter un commentaire…" aria-label="Commentaire" />
      <div className="flex justify-end">
        <SubmitButton pendingLabel="Envoi…">Commenter</SubmitButton>
      </div>
    </form>
  );
}

export function TaskDetail({
  task,
  comments,
  files,
  editionId,
  meId,
  isAdmin,
  readOnly,
  people,
  commissions,
  unrestricted,
}: {
  task: TaskLite & { created_at: string; creatorName: string | null; completed_at: string | null };
  comments: Comment[];
  files: AttachmentItem[];
  editionId: string;
  meId: string;
  isAdmin: boolean;
  readOnly: boolean;
  people: Opt[];
  commissions: Opt[];
  unrestricted: boolean;
}) {
  const router = useRouter();
  const href = useTaskHref();
  const close = () => router.replace(href(null), { scroll: false });
  const [editing, setEditing] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, start] = useTransition();
  const canProgress = !readOnly && (task.canManage || task.isMine);
  const pr = PRIORITY[task.priority];
  return (
    <Modal open onClose={close} title={editing ? "Modifier la tâche" : task.title} size="lg">
      {editing ? (
        <TaskForm task={task} people={people} commissions={commissions} unrestricted={unrestricted} onClose={() => setEditing(false)} />
      ) : (
        <div className="flex flex-col gap-5 text-[13.5px]">
          <div className="flex flex-wrap items-center gap-2">
            <StatusSelect task={task} disabled={!canProgress} />
            <Badge tone={pr.tone}>Priorité {pr.label.toLowerCase()}</Badge>
            {task.is_blocked && <Badge tone="danger"><Lock className="size-3" /> Bloquée</Badge>}
            <div className="ml-auto flex gap-1">
              {!readOnly && task.canManage && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
                    <Pencil /> Modifier
                  </Button>
                  <ConfirmAction
                    title="Supprimer la tâche"
                    message={<>Supprimer <b>{task.title}</b>, ses commentaires et ses pièces jointes ?</>}
                    confirmLabel="Supprimer"
                    action={async () => {
                      const r = await deleteTask(task.id);
                      if (r.ok) close();
                      return r;
                    }}
                    trigger={(o) => (
                      <Button variant="ghost" size="sm" onClick={o} className="text-danger">
                        <Trash2 /> Supprimer
                      </Button>
                    )}
                  />
                </>
              )}
            </div>
          </div>
          {task.is_blocked && task.blocked_reason && (
            <p className="rounded-lg border border-danger/20 bg-danger-bg px-3 py-2 text-danger">
              <b>Blocage :</b> {task.blocked_reason}
            </p>
          )}
          <dl className="grid grid-cols-2 gap-3 rounded-lg bg-surface p-3">
            <div><dt className="text-[12px] text-muted">Responsable</dt><dd className="font-medium">{task.assigneeName ?? "Non attribuée"}</dd></div>
            <div><dt className="text-[12px] text-muted">Commission</dt><dd className="font-medium">{task.commissionName ?? "—"}</dd></div>
            <div><dt className="text-[12px] text-muted">Échéance</dt><dd className="font-medium"><DueLabel date={task.due_date} status={task.status} /></dd></div>
            <div><dt className="text-[12px] text-muted">Créée</dt><dd className="font-medium">{formatDate(task.created_at, { month: "short" })}{task.creatorName ? ` · ${task.creatorName}` : ""}</dd></div>
          </dl>
          <div>
            <p className="text-[12px] font-semibold tracking-wide text-muted uppercase">Description</p>
            <p className="mt-1 whitespace-pre-line text-[#344054]">{task.description || "Aucune description."}</p>
          </div>
          {canProgress && (
            <div>
              {task.is_blocked ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await updateProgress(task.id, { is_blocked: false });
                      if (r.ok) toast.success(r.message);
                      else toast.error(r.error);
                      router.refresh();
                    })
                  }
                >
                  Lever le blocage
                </Button>
              ) : blockOpen ? (
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Raison du blocage" aria-label="Raison du blocage" autoFocus />
                  <Button
                    variant="danger"
                    disabled={pending || !reason.trim()}
                    onClick={() =>
                      start(async () => {
                        const r = await updateProgress(task.id, { is_blocked: true, blocked_reason: reason });
                        if (r.ok) {
                          toast.success(r.message);
                          setBlockOpen(false);
                        } else toast.error(r.error);
                        router.refresh();
                      })
                    }
                  >
                    Signaler
                  </Button>
                  <Button variant="secondary" onClick={() => setBlockOpen(false)}>Annuler</Button>
                </div>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => setBlockOpen(true)}>
                  <AlertOctagon /> Signaler un blocage
                </Button>
              )}
            </div>
          )}
          <div>
            <p className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-muted uppercase">
              <Paperclip className="size-3.5" /> Pièces jointes ({files.length})
            </p>
            <AttachmentList kind="task" parentId={task.id} editionId={editionId} items={files} canAdd={!readOnly} canRemoveAll={isAdmin} meId={meId} />
          </div>
          <div>
            <p className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-muted uppercase">
              <MessageSquare className="size-3.5" /> Commentaires ({comments.length})
            </p>
            <ul className="mt-2 flex flex-col gap-3">
              {comments.map((c) => (
                <li key={c.id} className="rounded-lg border border-line p-3">
                  <div className="flex items-center gap-2 text-[12px] text-muted">
                    <b className="text-ink">{c.author}</b> · {formatDateTime(c.created_at)}
                    {(c.author_id === meId || isAdmin) && !readOnly && (
                      <ConfirmAction
                        title="Supprimer le commentaire"
                        message="Ce commentaire sera définitivement supprimé."
                        confirmLabel="Supprimer"
                        action={async () => {
                          const r = await deleteComment(c.id);
                          if (r.ok) router.refresh();
                          return r;
                        }}
                        trigger={(o) => (
                          <button type="button" onClick={o} className="ml-auto rounded p-0.5 hover:text-danger" aria-label="Supprimer le commentaire">
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      />
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-line">{c.body}</p>
                </li>
              ))}
            </ul>
            {!readOnly && <CommentForm taskId={task.id} />}
          </div>
          {task.completed_at && (
            <p className="flex items-center gap-1.5 text-[12.5px] text-success">
              <CalendarClock className="size-4" /> Terminée le {formatDateTime(task.completed_at)}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
