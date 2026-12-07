"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile, requireRole } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { createClient } from "@/lib/supabase/server";
import { dbError, type ActionResult } from "@/lib/actions";

export type AttachmentKind = "speaker" | "task" | "expense";

const CFG = {
  speaker: { table: "speaker_documents", fk: "speaker_id", bucket: "attachments", roles: ACCESS.speakers.edit, path: "/intervenants" },
  task: { table: "task_attachments", fk: "task_id", bucket: "attachments", roles: null, path: "/taches" },
  expense: { table: "expense_receipts", fk: "expense_id", bucket: "receipts", roles: ACCESS.budget.edit, path: "/budget" },
} as const;

const fileSchema = z.object({
  path: z.string().regex(/^[0-9a-f-]{36}\/[\w./-]+$/, { error: "Chemin invalide." }).max(400),
  name: z.string().min(1).max(200),
  size: z.number().int().nonnegative(),
});

export async function addAttachment(kind: AttachmentKind, parentId: string, file: { path: string; name: string; size: number }): Promise<ActionResult> {
  const cfg = CFG[kind];
  const me = cfg?.roles ? await requireRole(cfg.roles) : await requireProfile();
  const f = fileSchema.safeParse(file);
  if (!cfg || !z.uuid().safeParse(parentId).success || !f.success) return { ok: false, error: "Fichier invalide." };
  const supabase = await createClient();
  const { error } = await supabase
    .from(cfg.table as "task_attachments")
    .insert({ [cfg.fk]: parentId, file_path: f.data.path, file_name: f.data.name, size: f.data.size, created_by: me.id } as never);
  if (error) {
    await supabase.storage.from(cfg.bucket).remove([f.data.path]);
    return { ok: false, error: dbError(error, "Ajout du fichier refusé.") };
  }
  revalidatePath(cfg.path, "layout");
  return { ok: true, message: "Fichier ajouté." };
}

export async function removeAttachment(kind: AttachmentKind, id: string): Promise<ActionResult> {
  const cfg = CFG[kind];
  if (cfg?.roles) await requireRole(cfg.roles);
  else await requireProfile();
  if (!cfg || !z.uuid().safeParse(id).success) return { ok: false, error: "Fichier invalide." };
  const supabase = await createClient();
  const { data } = await supabase.from(cfg.table as "task_attachments").select("file_path").eq("id", id).maybeSingle();
  const { error, count } = await supabase.from(cfg.table as "task_attachments").delete({ count: "exact" }).eq("id", id);
  if (error || !count) return { ok: false, error: dbError(error, "Suppression refusée.") };
  if (data?.file_path) await supabase.storage.from(cfg.bucket).remove([data.file_path]);
  revalidatePath(cfg.path, "layout");
  return { ok: true, message: "Fichier supprimé." };
}
