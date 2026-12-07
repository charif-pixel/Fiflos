"use client";

import { useActionState, useMemo, useState } from "react";
import { Check, Copy, KeyRound, Pencil, Power, Search, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Alert, Avatar, Badge, Button, Card, EmptyState, Field, Input, Select } from "@/components/ui";
import { ConfirmAction, Modal, SubmitButton, useResultToast } from "@/components/ui/client";
import { ROLES, ROLE_DESCRIPTIONS, ROLE_LABELS, type AppRole } from "@/lib/auth/roles";
import { displayName, formatDateTime, initials } from "@/lib/format";
import type { ActionResult } from "@/lib/actions";
import { createUser, deleteUser, resetUserPassword, setUserActive, updateUser } from "./actions";

export type UserRow = {
  id: string;
  email: string;
  full_name: string;
  job_title: string | null;
  phone: string | null;
  role: AppRole;
  is_active: boolean;
  must_change_password: boolean;
  created_at: string;
  last_sign_in_at: string | null;
};

function CredentialsCard({ email, password, onDone }: { email: string; password: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `Adresse : ${email}\nMot de passe provisoire : ${password}`;
  return (
    <div className="flex flex-col gap-4">
      <Alert tone="warning">
        Ce mot de passe provisoire ne sera <b>plus jamais affiché</b>. Transmettez-le à la personne par un canal sûr : elle devra le changer à sa
        première connexion.
      </Alert>
      <div className="rounded-lg border border-line bg-surface p-4 font-mono text-[13.5px] leading-relaxed">
        <div>
          <span className="text-muted">Adresse :</span> {email}
        </div>
        <div>
          <span className="text-muted">Mot de passe :</span> <b className="text-navy-900">{password}</b>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            toast.success("Identifiants copiés.");
          }}
        >
          {copied ? <Check /> : <Copy />} Copier
        </Button>
        <Button onClick={onDone}>Terminé</Button>
      </div>
    </div>
  );
}

function RoleSelect({ defaultValue, error }: { defaultValue?: AppRole; error?: string }) {
  const [role, setRole] = useState<AppRole>(defaultValue ?? "member");
  return (
    <Field label="Rôle" htmlFor="role" error={error} hint={ROLE_DESCRIPTIONS[role]} required>
      <Select id="role" name="role" value={role} onChange={(e) => setRole(e.target.value as AppRole)}>
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {ROLE_LABELS[r]}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function CreateUserForm({ onClose }: { onClose: () => void }) {
  const [state, action] = useActionState(createUser, null);
  useResultToast(state);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  if (state?.ok && state.data) return <CredentialsCard email={state.data.email} password={state.data.password} onDone={onClose} />;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <Field label="Nom complet" htmlFor="full_name" error={fe?.full_name} required className="sm:col-span-2">
        <Input id="full_name" name="full_name" required autoFocus />
      </Field>
      <Field label="Adresse e-mail" htmlFor="email" error={fe?.email} required className="sm:col-span-2">
        <Input id="email" name="email" type="email" required autoComplete="off" />
      </Field>
      <div className="sm:col-span-2">
        <RoleSelect error={fe?.role} />
      </div>
      <Field label="Fonction" htmlFor="job_title" error={fe?.job_title}>
        <Input id="job_title" name="job_title" placeholder="Ex. Chargée du protocole" />
      </Field>
      <Field label="Téléphone" htmlFor="phone" error={fe?.phone}>
        <Input id="phone" name="phone" type="tel" />
      </Field>
      <p className="text-[12.5px] text-muted sm:col-span-2">
        Un mot de passe provisoire sera généré et affiché une seule fois. La personne devra le remplacer à sa première connexion.
      </p>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <SubmitButton pendingLabel="Création…">Créer le compte</SubmitButton>
      </div>
    </form>
  );
}

function EditUserForm({ user, isSelf, onClose }: { user: UserRow; isSelf: boolean; onClose: () => void }) {
  const [state, action] = useActionState(updateUser, null);
  useResultToast(state, onClose);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2" noValidate>
      <input type="hidden" name="id" value={user.id} />
      <Field label="Nom complet" htmlFor="full_name" error={fe?.full_name} required className="sm:col-span-2">
        <Input id="full_name" name="full_name" defaultValue={user.full_name} required />
      </Field>
      <Field label="Adresse e-mail" htmlFor="email_ro" className="sm:col-span-2" hint="L'adresse de connexion ne peut pas être modifiée ici.">
        <Input id="email_ro" value={user.email} disabled readOnly />
      </Field>
      <div className="sm:col-span-2">
        {isSelf ? (
          <>
            <input type="hidden" name="role" value={user.role} />
            <Field label="Rôle" htmlFor="role_ro" hint="Vous ne pouvez pas modifier votre propre rôle.">
              <Input id="role_ro" value={ROLE_LABELS[user.role]} disabled readOnly />
            </Field>
          </>
        ) : (
          <RoleSelect defaultValue={user.role} error={fe?.role} />
        )}
      </div>
      <Field label="Fonction" htmlFor="job_title" error={fe?.job_title}>
        <Input id="job_title" name="job_title" defaultValue={user.job_title ?? ""} />
      </Field>
      <Field label="Téléphone" htmlFor="phone" error={fe?.phone}>
        <Input id="phone" name="phone" type="tel" defaultValue={user.phone ?? ""} />
      </Field>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onClose}>
          Annuler
        </Button>
        <SubmitButton>Enregistrer</SubmitButton>
      </div>
    </form>
  );
}

export function UsersManager({ users, meId, canManage }: { users: UserRow[]; meId: string; canManage: boolean }) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | AppRole>("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "inactive">("");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [creds, setCreds] = useState<{ email: string; password: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!q || u.full_name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || (u.job_title ?? "").toLowerCase().includes(q)) &&
        (!roleFilter || u.role === roleFilter) &&
        (!statusFilter || (statusFilter === "active") === u.is_active),
    );
  }, [users, query, roleFilter, statusFilter]);

  return (
    <>
      <Card>
        <div className="flex flex-col gap-3 border-b border-line p-4 md:flex-row md:items-center">
          <div className="relative md:max-w-sm md:flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nom, e-mail, fonction…" className="pl-9" aria-label="Rechercher un utilisateur" />
          </div>
          <div className="flex gap-2">
            <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as AppRole | "")} aria-label="Filtrer par rôle" className="md:w-56">
              <option value="">Tous les rôles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "" | "active" | "inactive")} aria-label="Filtrer par statut" className="md:w-40">
              <option value="">Tous statuts</option>
              <option value="active">Actifs</option>
              <option value="inactive">Désactivés</option>
            </Select>
          </div>
          {canManage && (
            <Button onClick={() => setCreating(true)} className="md:ml-auto">
              <UserPlus /> Nouveau compte
            </Button>
          )}
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={<Users />} title="Aucun utilisateur trouvé" description="Modifiez la recherche ou les filtres." />
        ) : (
          <>
            {/* Tableau (écrans larges) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-line bg-[#fafbfc] text-[11.5px] tracking-wide text-muted uppercase">
                    <th className="px-4 py-3 font-medium">Utilisateur</th>
                    <th className="px-4 py-3 font-medium">Rôle</th>
                    <th className="px-4 py-3 font-medium">Statut</th>
                    <th className="px-4 py-3 font-medium">Dernière connexion</th>
                    {canManage && <th className="py-3 pr-4 text-right font-medium">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((u) => (
                    <tr key={u.id} className="border-b border-[#f0f2f5] text-[13px] last:border-0">
                      <td className="w-[45%] max-w-0 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar text={initials(u)} />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-ink">
                              {displayName(u)} {u.id === meId && <span className="text-[12px] font-normal text-muted">(vous)</span>}
                            </div>
                            <div className="truncate text-[12px] text-muted">
                              {[u.full_name.trim() ? u.email : null, u.job_title].filter(Boolean).join(" · ") || "Nom à compléter"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={u.role === "admin" ? "gold" : "navy"}>{ROLE_LABELS[u.role]}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        {!u.is_active ? (
                          <Badge tone="danger">Désactivé</Badge>
                        ) : u.must_change_password ? (
                          <Badge tone="warning">Mot de passe à changer</Badge>
                        ) : (
                          <Badge tone="success">Actif</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{u.last_sign_in_at ? formatDateTime(u.last_sign_in_at) : "Jamais"}</td>
                      {canManage && (
                        <td className="py-3 pr-3 pl-1">
                          <RowActions user={u} isSelf={u.id === meId} onEdit={() => setEditing(u)} onCredentials={setCreds} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Cartes (mobile) */}
            <ul className="divide-y divide-line md:hidden">
              {filtered.map((u) => (
                <li key={u.id} className="flex flex-col gap-3 p-4">
                  <div className="flex items-center gap-3">
                    <Avatar text={initials(u)} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{displayName(u)}</div>
                      <div className="truncate text-[12px] text-muted">{u.full_name.trim() ? u.email : "Nom à compléter"}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Badge tone={u.role === "admin" ? "gold" : "navy"}>{ROLE_LABELS[u.role]}</Badge>
                    {!u.is_active ? <Badge tone="danger">Désactivé</Badge> : u.must_change_password ? <Badge tone="warning">Mot de passe à changer</Badge> : <Badge tone="success">Actif</Badge>}
                  </div>
                  {canManage && <RowActions user={u} isSelf={u.id === meId} onEdit={() => setEditing(u)} onCredentials={setCreds} align="start" />}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="border-t border-line px-4 py-3 text-[12.5px] text-muted">
          {filtered.length} sur {users.length} compte{users.length > 1 ? "s" : ""}
        </div>
      </Card>

      <Modal open={creating} onClose={() => setCreating(false)} title="Nouveau compte" description="Créez l'accès d'un membre de l'équipe.">
        {creating && <CreateUserForm onClose={() => setCreating(false)} />}
      </Modal>
      <Modal open={!!editing} onClose={() => setEditing(null)} title="Modifier l'utilisateur">
        {editing && <EditUserForm user={editing} isSelf={editing.id === meId} onClose={() => setEditing(null)} />}
      </Modal>
      <Modal open={!!creds} onClose={() => setCreds(null)} title="Mot de passe provisoire">
        {creds && <CredentialsCard email={creds.email} password={creds.password} onDone={() => setCreds(null)} />}
      </Modal>
    </>
  );
}

function RowActions({
  user,
  isSelf,
  onEdit,
  onCredentials,
  align = "end",
}: {
  user: UserRow;
  isSelf: boolean;
  onEdit: () => void;
  onCredentials: (c: { email: string; password: string }) => void;
  align?: "start" | "end";
}) {
  const name = displayName(user);
  return (
    <div className={`flex flex-wrap gap-1 md:flex-nowrap md:gap-0 md:[&_button]:gap-0 md:[&_button]:px-2 ${align === "end" ? "justify-end" : ""}`}>
      <Button variant="ghost" size="sm" onClick={onEdit} title="Modifier">
        <Pencil /> <span className="md:sr-only">Modifier</span>
      </Button>
      {!isSelf && (
        <>
          <ConfirmAction
            title="Réinitialiser le mot de passe"
            message={
              <>
                Un nouveau mot de passe provisoire sera généré pour <b>{name}</b>. L&apos;ancien ne fonctionnera plus.
              </>
            }
            confirmLabel="Générer"
            tone="primary"
            action={async () => {
              const res: ActionResult<{ email: string; password: string }> = await resetUserPassword(user.id);
              if (res.ok && res.data) onCredentials(res.data);
              return res;
            }}
            trigger={(open) => (
              <Button variant="ghost" size="sm" onClick={open} title="Réinitialiser le mot de passe">
                <KeyRound /> <span className="md:sr-only">Mot de passe</span>
              </Button>
            )}
          />
          <ConfirmAction
            title={user.is_active ? "Désactiver le compte" : "Réactiver le compte"}
            message={
              user.is_active ? (
                <>
                  <b>{name}</b> ne pourra plus se connecter. Ses données et son historique sont conservés.
                </>
              ) : (
                <>
                  <b>{name}</b> pourra de nouveau se connecter.
                </>
              )
            }
            confirmLabel={user.is_active ? "Désactiver" : "Réactiver"}
            tone={user.is_active ? "danger" : "primary"}
            action={() => setUserActive(user.id, !user.is_active)}
            trigger={(open) => (
              <Button variant="ghost" size="sm" onClick={open} title={user.is_active ? "Désactiver" : "Réactiver"}>
                <Power /> <span className="md:sr-only">{user.is_active ? "Désactiver" : "Réactiver"}</span>
              </Button>
            )}
          />
          <ConfirmAction
            title="Supprimer le compte"
            message={
              <>
                Le compte de <b>{name}</b> sera <b>définitivement supprimé</b>. Préférez la désactivation si vous souhaitez pouvoir le rétablir.
              </>
            }
            confirmLabel="Supprimer définitivement"
            requireText="SUPPRIMER"
            action={() => deleteUser(user.id)}
            trigger={(open) => (
              <Button variant="ghost" size="sm" onClick={open} title="Supprimer" className="text-danger hover:bg-danger-bg">
                <Trash2 /> <span className="md:sr-only">Supprimer</span>
              </Button>
            )}
          />
        </>
      )}
    </div>
  );
}
