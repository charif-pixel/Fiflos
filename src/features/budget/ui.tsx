"use client";

import { useActionState, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { EXPENSE_STATUS, options } from "@/lib/labels";
import { deleteCategory, deleteExpense, deleteSupplier, saveCategory, saveExpense, saveSupplier } from "./actions";

type Opt = { id: string; label: string };
export type ExpenseInput = {
  id: string;
  label: string;
  amount: number;
  status: string;
  category_id: string | null;
  supplier_id: string | null;
  responsible_id: string | null;
  committed_at: string | null;
  paid_at: string | null;
  notes: string | null;
};

function ExpenseForm({ expense, categories, suppliers, people, onClose }: { expense?: ExpenseInput; categories: Opt[]; suppliers: Opt[]; people: Opt[]; onClose: () => void }) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const [state, action] = useActionState(saveExpense, null);
  const [status, setStatus] = useState(expense?.status ?? "engagee");
  useResultToast(state, () => {
    onClose();
    if (!expense && state?.ok && state.data) {
      const p = new URLSearchParams(params.toString());
      p.set("depense", state.data.id);
      router.replace(`${pathname}?${p}`, { scroll: false });
    } else router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <Field label="Libellé" htmlFor="e-label" error={fe?.label} required className="sm:col-span-2">
        <Input id="e-label" name="label" defaultValue={expense?.label ?? ""} autoFocus />
      </Field>
      <Field label="Montant (FCFA)" htmlFor="e-amount" error={fe?.amount} required>
        <Input id="e-amount" name="amount" inputMode="decimal" defaultValue={expense?.amount ?? ""} placeholder="Ex. 1 500 000" />
      </Field>
      <Field label="Statut" htmlFor="e-status">
        <Select id="e-status" name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
          {options(EXPENSE_STATUS).map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Catégorie" htmlFor="e-cat">
        <Select id="e-cat" name="category_id" defaultValue={expense?.category_id ?? ""}>
          <option value="">— Sans catégorie —</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Fournisseur" htmlFor="e-sup">
        <Select id="e-sup" name="supplier_id" defaultValue={expense?.supplier_id ?? ""}>
          <option value="">— Aucun —</option>
          {suppliers.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Date d'engagement" htmlFor="e-com" error={fe?.committed_at}>
        <Input id="e-com" name="committed_at" type="date" defaultValue={expense?.committed_at ?? ""} />
      </Field>
      <Field label="Date de paiement" htmlFor="e-paid" error={fe?.paid_at} required={status === "payee"}>
        <Input id="e-paid" name="paid_at" type="date" defaultValue={expense?.paid_at ?? ""} />
      </Field>
      <Field label="Responsable" htmlFor="e-resp" className="sm:col-span-2">
        <Select id="e-resp" name="responsible_id" defaultValue={expense?.responsible_id ?? ""}>
          <option value="">— Aucun —</option>
          {people.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </Select>
      </Field>
      <Field label="Notes" htmlFor="e-notes" className="sm:col-span-2">
        <Textarea id="e-notes" name="notes" rows={3} defaultValue={expense?.notes ?? ""} />
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>Annuler</Button>
        <SubmitButton>{expense ? "Enregistrer" : "Enregistrer la dépense"}</SubmitButton>
      </div>
    </form>
  );
}

export function NewExpenseButton(props: { categories: Opt[]; suppliers: Opt[]; people: Opt[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus /> Nouvelle dépense
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle dépense" size="lg">
        {open && <ExpenseForm {...props} onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

export function ExpenseModal({ title, children, expense, canEdit, categories, suppliers, people }: { title: string; children: React.ReactNode; expense: ExpenseInput; canEdit: boolean; categories: Opt[]; suppliers: Opt[]; people: Opt[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const [editing, setEditing] = useState(false);
  const close = () => {
    const p = new URLSearchParams(params.toString());
    p.delete("depense");
    router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  };
  return (
    <Modal open onClose={close} title={editing ? "Modifier la dépense" : title} size="lg">
      {editing ? (
        <ExpenseForm expense={expense} categories={categories} suppliers={suppliers} people={people} onClose={() => setEditing(false)} />
      ) : (
        <div className="flex flex-col gap-4">
          {canEdit && (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                <Pencil /> Modifier
              </Button>
              <ConfirmAction
                title="Supprimer la dépense"
                message={<>Supprimer <b>{expense.label}</b> et ses justificatifs ? L&apos;opération reste tracée dans l&apos;historique.</>}
                confirmLabel="Supprimer"
                action={async () => {
                  const r = await deleteExpense(expense.id);
                  if (r.ok) close();
                  return r;
                }}
                trigger={(o) => (
                  <Button variant="secondary" size="sm" onClick={o} className="text-danger">
                    <Trash2 /> Supprimer
                  </Button>
                )}
              />
            </div>
          )}
          {children}
        </div>
      )}
    </Modal>
  );
}

type Cat = { id: string; name: string; planned_amount: number };

function CategoryForm({ cat, onDone }: { cat?: Cat; onDone: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(saveCategory, null);
  useResultToast(state, () => {
    onDone();
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const k = cat?.id ?? "new";
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_200px_auto] sm:items-end" noValidate>
      {cat && <input type="hidden" name="id" value={cat.id} />}
      <Field label="Catégorie" htmlFor={`c-n-${k}`} error={fe?.name}>
        <Input id={`c-n-${k}`} name="name" defaultValue={cat?.name ?? ""} placeholder="Ex. Restauration" />
      </Field>
      <Field label="Montant prévu (FCFA)" htmlFor={`c-a-${k}`} error={fe?.planned_amount}>
        <Input id={`c-a-${k}`} name="planned_amount" inputMode="decimal" defaultValue={cat?.planned_amount ?? ""} />
      </Field>
      <SubmitButton>{cat ? "Enregistrer" : "Ajouter"}</SubmitButton>
    </form>
  );
}

export function CategoryManager({ categories, canEdit }: { categories: (Cat & { spentLabel: string; plannedLabel: string; over: boolean })[]; canEdit: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [key, setKey] = useState(0);
  const router = useRouter();
  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y divide-line">
        {categories.map((c) => (
          <li key={c.id} className="px-5 py-3">
            {editing === c.id ? (
              <CategoryForm cat={c} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex items-center gap-3 text-[13.5px]">
                <span className="min-w-0 flex-1 font-medium">{c.name}</span>
                <span className="tabular text-muted">Prévu {c.plannedLabel}</span>
                <span className={`tabular ${c.over ? "font-semibold text-danger" : ""}`}>Dépensé {c.spentLabel}</span>
                {canEdit && (
                  <>
                    <button type="button" onClick={() => setEditing(c.id)} className="rounded p-1.5 text-muted hover:text-ink" aria-label={`Modifier ${c.name}`}>
                      <Pencil className="size-4" />
                    </button>
                    <ConfirmAction
                      title="Supprimer la catégorie"
                      message={<>Supprimer <b>{c.name}</b> ? Les dépenses associées seront conservées sans catégorie.</>}
                      confirmLabel="Supprimer"
                      action={async () => {
                        const r = await deleteCategory(c.id);
                        if (r.ok) router.refresh();
                        return r;
                      }}
                      trigger={(o) => (
                        <button type="button" onClick={o} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Supprimer ${c.name}`}>
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    />
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
      {canEdit && (
        <div className="border-t border-line px-5 py-4">
          <CategoryForm key={key} onDone={() => setKey((x) => x + 1)} />
        </div>
      )}
    </div>
  );
}

type Sup = { id: string; name: string; contact_name: string | null; email: string | null; phone: string | null; notes: string | null };

function SupplierForm({ sup, onDone }: { sup?: Sup; onDone: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(saveSupplier, null);
  useResultToast(state, () => {
    onDone();
    router.refresh();
  });
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {sup && <input type="hidden" name="id" value={sup.id} />}
      <Field label="Nom" htmlFor="s-name" error={fe?.name} required className="sm:col-span-2">
        <Input id="s-name" name="name" defaultValue={sup?.name ?? ""} autoFocus />
      </Field>
      <Field label="Contact" htmlFor="s-contact">
        <Input id="s-contact" name="contact_name" defaultValue={sup?.contact_name ?? ""} />
      </Field>
      <Field label="Téléphone" htmlFor="s-phone">
        <Input id="s-phone" name="phone" type="tel" defaultValue={sup?.phone ?? ""} />
      </Field>
      <Field label="Adresse e-mail" htmlFor="s-email" error={fe?.email} className="sm:col-span-2">
        <Input id="s-email" name="email" type="email" defaultValue={sup?.email ?? ""} />
      </Field>
      <Field label="Notes" htmlFor="s-notes" className="sm:col-span-2">
        <Textarea id="s-notes" name="notes" rows={2} defaultValue={sup?.notes ?? ""} />
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onDone}>Annuler</Button>
        <SubmitButton>{sup ? "Enregistrer" : "Ajouter"}</SubmitButton>
      </div>
    </form>
  );
}

export function SupplierActions({ sup, canEdit }: { sup?: Sup; canEdit: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  if (!canEdit) return null;
  return (
    <>
      {sup ? (
        <span className="flex gap-1">
          <button type="button" onClick={() => setOpen(true)} className="rounded p-1.5 text-muted hover:text-ink" aria-label={`Modifier ${sup.name}`}>
            <Pencil className="size-4" />
          </button>
          <ConfirmAction
            title="Supprimer le fournisseur"
            message={<>Supprimer <b>{sup.name}</b> ? Ses dépenses seront conservées sans fournisseur.</>}
            confirmLabel="Supprimer"
            action={async () => {
              const r = await deleteSupplier(sup.id);
              if (r.ok) router.refresh();
              return r;
            }}
            trigger={(o) => (
              <button type="button" onClick={o} className="rounded p-1.5 text-muted hover:text-danger" aria-label={`Supprimer ${sup.name}`}>
                <Trash2 className="size-4" />
              </button>
            )}
          />
        </span>
      ) : (
        <Button variant="secondary" onClick={() => setOpen(true)}>
          <Plus /> Ajouter un fournisseur
        </Button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={sup ? "Modifier le fournisseur" : "Nouveau fournisseur"}>
        {open && <SupplierForm sup={sup} onDone={() => setOpen(false)} />}
      </Modal>
    </>
  );
}
