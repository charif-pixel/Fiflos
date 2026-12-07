"use client";

import { useActionState, useState } from "react";
import { Archive, ArchiveRestore, CalendarRange, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Badge, Button, Card, EmptyState, Field, Input, Select, Textarea } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { formatDate } from "@/lib/format";
import type { Database } from "@/types/database";
import { createEdition, deleteEdition, setEditionStatus, updateEdition } from "./actions";

type Edition = Database["public"]["Tables"]["editions"]["Row"];
const STATUS: Record<Edition["status"], { label: string; tone: "navy" | "success" | "muted" }> = {
  preparation: { label: "En préparation", tone: "navy" },
  active: { label: "En cours", tone: "success" },
  archived: { label: "Archivée", tone: "muted" },
};

function EditionForm({ edition, onClose }: { edition?: Edition; onClose: () => void }) {
  const [state, action] = useActionState(edition ? updateEdition : createEdition, null);
  useResultToast(state, onClose);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const year = new Date().getUTCFullYear();
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      {edition && <input type="hidden" name="id" value={edition.id} />}
      <Field label="Nom de l'édition" htmlFor="name" error={fe?.name} required className="sm:col-span-2">
        <Input id="name" name="name" defaultValue={edition?.name ?? ""} placeholder={`Ex. Forum ${year} — 5ᵉ édition`} required autoFocus />
      </Field>
      <Field label="Année" htmlFor="year" error={fe?.year} required>
        <Input id="year" name="year" type="number" min={2000} max={2100} defaultValue={edition?.year ?? year} required />
      </Field>
      <Field label="Statut" htmlFor="status" error={fe?.status}>
        <Select id="status" name="status" defaultValue={edition?.status ?? "preparation"}>
          <option value="preparation">En préparation</option>
          <option value="active">En cours</option>
          <option value="archived">Archivée (lecture seule)</option>
        </Select>
      </Field>
      <Field label="Thème" htmlFor="theme" error={fe?.theme} className="sm:col-span-2">
        <Textarea id="theme" name="theme" defaultValue={edition?.theme ?? ""} className="min-h-16" />
      </Field>
      <Field label="Date de début" htmlFor="start_date" error={fe?.start_date}>
        <Input id="start_date" name="start_date" type="date" defaultValue={edition?.start_date ?? ""} />
      </Field>
      <Field label="Date de fin" htmlFor="end_date" error={fe?.end_date}>
        <Input id="end_date" name="end_date" type="date" defaultValue={edition?.end_date ?? ""} />
      </Field>
      <Field label="Ville" htmlFor="city" error={fe?.city}>
        <Input id="city" name="city" defaultValue={edition?.city ?? ""} />
      </Field>
      <Field label="Pays" htmlFor="country" error={fe?.country}>
        <Input id="country" name="country" defaultValue={edition?.country ?? ""} />
      </Field>
      <Field label="Lieu" htmlFor="venue" error={fe?.venue} className="sm:col-span-2">
        <Input id="venue" name="venue" defaultValue={edition?.venue ?? ""} placeholder="Ex. Centre international de conférences" />
      </Field>
      <label className="flex items-start gap-2.5 text-[13.5px] sm:col-span-2">
        <input type="checkbox" name="is_current" defaultChecked={edition ? edition.is_current : true} className="mt-0.5 size-4 accent-navy-900" />
        <span>
          <b className="font-medium">Édition de référence</b>
          <span className="block text-[12.5px] text-muted">Affichée par défaut à tous les utilisateurs.</span>
        </span>
      </label>
      {!edition && (
        <label className="flex items-start gap-2.5 text-[13.5px] sm:col-span-2">
          <input type="checkbox" name="default_commissions" defaultChecked className="mt-0.5 size-4 accent-navy-900" />
          <span>
            <b className="font-medium">Créer les commissions par défaut</b>
            <span className="block text-[12.5px] text-muted">Protocole, Logistique, Communication, Programme, Partenariats, Accueil (modifiables ensuite).</span>
          </span>
        </label>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <SubmitButton>{edition ? "Enregistrer" : "Créer l'édition"}</SubmitButton>
      </div>
    </form>
  );
}

export function EditionsManager({ editions, canManage }: { editions: Edition[]; canManage: boolean }) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Edition | null>(null);
  return (
    <>
      {canManage && (
        <div className="flex justify-end">
          <Button onClick={() => setCreating(true)}>
            <Plus /> Nouvelle édition
          </Button>
        </div>
      )}
      {editions.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarRange />}
            title="Aucune édition"
            description="Chaque édition du forum dispose de ses propres données : invités, programme, budget, documents. Créez la première pour commencer."
            action={
              canManage && (
                <Button onClick={() => setCreating(true)}>
                  <Plus /> Créer la première édition
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {editions.map((e) => (
            <Card key={e.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STATUS[e.status].tone}>{STATUS[e.status].label}</Badge>
                    {e.is_current && (
                      <Badge tone="gold">
                        <Star className="mr-1 size-3" /> Référence
                      </Badge>
                    )}
                  </div>
                  <h3 className="mt-2 font-serif text-[22px] leading-tight font-bold text-navy-900">{e.name}</h3>
                  {e.theme && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{e.theme}</p>}
                </div>
                <span className="font-serif text-[28px] font-bold text-navy-200">{e.year}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-[#344054]">
                <span className="flex items-center gap-1.5">
                  <CalendarRange className="size-4 text-muted" />
                  {e.start_date ? `${formatDate(e.start_date)}${e.end_date && e.end_date !== e.start_date ? ` → ${formatDate(e.end_date)}` : ""}` : "Dates à définir"}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="size-4 text-muted" />
                  {[e.venue, e.city, e.country].filter(Boolean).join(", ") || "Lieu à définir"}
                </span>
              </div>
              {canManage && (
                <div className="mt-5 flex flex-wrap gap-1 border-t border-line pt-3">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(e)}>
                    <Pencil /> Modifier
                  </Button>
                  {e.status !== "archived" ? (
                    <ConfirmAction
                      title="Archiver l'édition"
                      message={
                        <>
                          <b>{e.name}</b> passera en <b>lecture seule</b> : ses données restent consultables mais ne pourront plus être modifiées. Vous
                          pourrez la rouvrir si nécessaire.
                        </>
                      }
                      confirmLabel="Archiver"
                      tone="primary"
                      action={() => setEditionStatus(e.id, "archived")}
                      trigger={(open) => (
                        <Button variant="ghost" size="sm" onClick={open}>
                          <Archive /> Archiver
                        </Button>
                      )}
                    />
                  ) : (
                    <ConfirmAction
                      title="Rouvrir l'édition"
                      message={
                        <>
                          <b>{e.name}</b> redeviendra modifiable.
                        </>
                      }
                      confirmLabel="Rouvrir"
                      tone="primary"
                      action={() => setEditionStatus(e.id, "preparation")}
                      trigger={(open) => (
                        <Button variant="ghost" size="sm" onClick={open}>
                          <ArchiveRestore /> Rouvrir
                        </Button>
                      )}
                    />
                  )}
                  <ConfirmAction
                    title="Supprimer l'édition"
                    message={
                      <>
                        Toutes les données de <b>{e.name}</b> (commissions et, à terme, invités, programme, budget, documents) seront <b>définitivement supprimées</b>.
                        Pour conserver l&apos;historique, préférez l&apos;archivage.
                      </>
                    }
                    confirmLabel="Supprimer définitivement"
                    requireText={e.name}
                    action={() => deleteEdition(e.id)}
                    trigger={(open) => (
                      <Button variant="ghost" size="sm" onClick={open} className="ml-auto text-danger hover:bg-danger-bg">
                        <Trash2 /> Supprimer
                      </Button>
                    )}
                  />
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
      <Modal open={creating} onClose={() => setCreating(false)} title="Nouvelle édition" size="lg">
        {creating && <EditionForm onClose={() => setCreating(false)} />}
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Modifier l'édition" size="lg">
        {editing && <EditionForm edition={editing} onClose={() => setEditing(null)} />}
      </Modal>
    </>
  );
}
