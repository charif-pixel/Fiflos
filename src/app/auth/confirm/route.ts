import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Lien reçu par e-mail (réinitialisation, invitation) : échange le code ou le jeton contre une session. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = searchParams.get("next");
  const url = request.nextUrl.clone();
  url.search = "";

  // Lien standard Supabase (flux PKCE) : ?code=…
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      url.pathname = next && next.startsWith("/") && !next.startsWith("//") ? next : "/tableau-de-bord";
      return NextResponse.redirect(url);
    }
  }

  if (tokenHash && type && ["invite", "recovery", "email", "magiclink"].includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      url.pathname = type === "invite" || type === "recovery" ? "/nouveau-mot-de-passe" : "/tableau-de-bord";
      return NextResponse.redirect(url);
    }
  }
  url.pathname = "/connexion";
  url.searchParams.set("erreur", "lien");
  return NextResponse.redirect(url);
}
