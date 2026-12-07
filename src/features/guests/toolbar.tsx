"use client";

import { useActionState, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, FileSpreadsheet, Upload, UserPlus } from "lucide-react";
import { Alert, Button, buttonClass } from "@/components/ui";
import { Modal, SubmitButton } from "@/components/ui/client";
import { GuestForm } from "./guest-form";
import { importGuests } from "./actions";

function ImportForm({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [state, action] = useActionState(importGuests, null);
  if (state?.ok && state.data) {
    const r = state.data;
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="success">
          <b>{r.imported}</b> invité(s) importé(s).
          {r.duplicates > 0 && (
            <>
              {" "}
              <b>{r.duplicates}</b> doublon(s) ignoré(s).
            </>
          )}
        </Alert>
        {r.errors.length > 0 && (
          <Alert tone="warning">
            <b>{r.errors.length} ligne(s) rejetée(s) :</b>
            <ul className="mt-1 max-h-40 list-disc overflow-y-auto pl-5">
              {r.errors.slice(0, 50).map((e) => (
                <li key={e.line}>
                  Ligne {e.line} : {e.message}
                </li>
              ))}
            </ul>
          </Alert>
        )}
        {r.unknownColumns.length > 0 && <p className="text-[12.5px] text-muted">Colonnes ignorées : {r.unknownColumns.join(", ")}</p>}
        <div className="flex justify-end">
          <Button
            onClick={() => {
              onClose();
              router.refresh();
            }}
          >
            Terminé
          </Button>
        </div>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4">
      {state && !state.ok && <Alert>{state.error}</Alert>}
      <p className="text-[13.5px] text-[#344054]">
        Fichier Excel (.xlsx) ou CSV. Colonnes reconnues : <b>Nom</b> (obligatoire), Prénom, Fonction, Organisation, Pays, Catégorie, E-mail, Téléphone, Invitation,
        Présence, Observations. Les doublons (même e-mail, ou même nom et organisation) sont ignorés.
      </p>
      <a href="/api/modeles/invites" className={buttonClass("secondary", "sm", "self-start")}>
        <FileSpreadsheet /> Télécharger le modèle Excel
      </a>
      <input name="file" type="file" required accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="block w-full rounded-lg border border-line p-2 text-[13px] file:mr-3 file:rounded-md file:border-0 file:bg-navy-900 file:px-3 file:py-1.5 file:text-white" />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <SubmitButton pendingLabel="Import en cours…">Importer</SubmitButton>
      </div>
    </form>
  );
}

export function GuestsToolbar({ editionId, canEdit }: { editionId: string; canEdit: boolean }) {
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);
  const params = useSearchParams();
  const qs = params.toString();
  return (
    <>
      {canEdit && (
        <Button variant="secondary" onClick={() => setImporting(true)}>
          <Upload /> Importer
        </Button>
      )}
      <a href={`/api/export/invites?format=xlsx${qs ? `&${qs}` : ""}`} className={buttonClass("secondary")}>
        <Download /> Excel
      </a>
      <a href={`/api/export/invites?format=csv${qs ? `&${qs}` : ""}`} className={buttonClass("secondary")}>
        <Download /> CSV
      </a>
      {canEdit && (
        <Button onClick={() => setAdding(true)}>
          <UserPlus /> Ajouter un invité
        </Button>
      )}
      <Modal open={adding} onClose={() => setAdding(false)} title="Nouvel invité" size="lg">
        {adding && <GuestForm editionId={editionId} onClose={() => setAdding(false)} goToDetail />}
      </Modal>
      <Modal open={importing} onClose={() => setImporting(false)} title="Importer une liste d'invités">
        {importing && <ImportForm onClose={() => setImporting(false)} />}
      </Modal>
    </>
  );
}
