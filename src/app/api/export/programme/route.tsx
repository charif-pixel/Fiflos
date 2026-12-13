import { renderToBuffer } from "@react-pdf/renderer";
import { getCurrentProfile } from "@/lib/auth/session";
import { ACCESS } from "@/lib/access";
import { getActiveEdition } from "@/lib/editions";
import { createClient } from "@/lib/supabase/server";
import { fileResponse, slug } from "@/lib/export";
import { loadProgram } from "@/features/program/queries";
import { ProgramPdf } from "@/features/program/pdf";

export async function GET(req: Request) {
  const me = await getCurrentProfile();
  if (!me?.is_active || !ACCESS.program.view.includes(me.role)) return new Response("Accès refusé", { status: 403 });
  const edition = await getActiveEdition();
  if (!edition) return new Response("Aucune édition", { status: 404 });
  const url = new URL(req.url);
  let sessions = await loadProgram(await createClient(), edition.id);
  const salle = url.searchParams.get("salle");
  const type = url.searchParams.get("type");
  if (salle) sessions = sessions.filter((s) => s.room_id === salle);
  if (type) sessions = sessions.filter((s) => s.type === type);
  const buf = await renderToBuffer(<ProgramPdf edition={edition} sessions={sessions} />);
  return fileResponse(buf, `programme-${slug(edition.name)}.pdf`, "application/pdf");
}
