type Named = { full_name?: string | null; email: string };

export function displayName(p: Named) {
  return p.full_name?.trim() || p.email;
}

export function initials(p: Named) {
  const base = p.full_name?.trim() || p.email.split("@")[0];
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

const TZ = "GMT";

export function formatDate(value: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = {}) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length === 10 ? value + "T00:00:00Z" : value) : value;
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: TZ, ...opts }).format(d);
}

export function formatDateTime(value: string | Date | null | undefined) {
  return formatDate(value, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** Nombre de jours (GMT) entre aujourd'hui et une date AAAA-MM-JJ. */
export function daysUntil(date: string | null | undefined, now = new Date()) {
  if (!date) return null;
  const target = Date.parse(date + "T00:00:00Z");
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((target - today) / 86_400_000);
}

/** Valeur pour <input type="datetime-local"> (heure GMT). */
export function toLocalInput(iso: string | null | undefined) {
  return iso ? new Date(iso).toISOString().slice(0, 16) : "";
}
/** Saisie datetime-local (GMT) → ISO, ou null. */
export function fromLocalInput(v: string) {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(v + ":00Z").toISOString() : null;
}
export function formatTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "GMT" }).format(new Date(value));
}
export function formatMoney(n: number | string | null | undefined, currency = "XOF") {
  const v = Number(n ?? 0);
  const s = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: currency === "XOF" ? 0 : 2 }).format(v);
  return `${s} ${currency === "XOF" ? "FCFA" : currency}`;
}

export function formatSize(bytes: number | null | undefined) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
}
