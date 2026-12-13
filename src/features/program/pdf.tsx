import "server-only";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatDate, formatTime } from "@/lib/format";
import { SESSION_TYPE } from "@/lib/labels";
import { byDay, type ProgramSession } from "./queries";

const NAVY = "#0B1F3A";
const GOLD = "#B8963E";
const s = StyleSheet.create({
  page: { paddingTop: 48, paddingBottom: 56, paddingHorizontal: 48, fontFamily: "Helvetica", fontSize: 10, color: "#101828" },
  header: { borderBottomWidth: 2, borderBottomColor: GOLD, paddingBottom: 12, marginBottom: 18 },
  kicker: { fontSize: 9, letterSpacing: 2, color: GOLD, textTransform: "uppercase" },
  title: { fontFamily: "Times-Bold", fontSize: 24, color: NAVY, marginTop: 4 },
  sub: { fontSize: 10, color: "#667085", marginTop: 4 },
  day: { fontFamily: "Times-Bold", fontSize: 15, color: NAVY, marginTop: 14, marginBottom: 6, paddingBottom: 3, borderBottomWidth: 0.5, borderBottomColor: "#E4E7EC" },
  row: { flexDirection: "row", paddingVertical: 7, borderBottomWidth: 0.5, borderBottomColor: "#F0F2F5" },
  time: { width: 82, fontFamily: "Helvetica-Bold", color: NAVY },
  body: { flex: 1 },
  sTitle: { fontFamily: "Helvetica-Bold", fontSize: 10.5 },
  meta: { fontSize: 8.5, color: "#667085", marginTop: 2 },
  desc: { fontSize: 9, color: "#344054", marginTop: 3 },
  people: { fontSize: 9, marginTop: 3 },
  footer: { position: "absolute", bottom: 24, left: 48, right: 48, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#98A2B3" },
});

export function ProgramPdf({ edition, sessions }: { edition: { name: string; theme: string | null; venue: string | null; city: string | null }; sessions: ProgramSession[] }) {
  const days = byDay(sessions.filter((x) => x.status !== "annule"));
  return (
    <Document title={`Programme — ${edition.name}`} author="FILFOS" language="fr">
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <Text style={s.kicker}>Forum international du leadership féminin</Text>
          <Text style={s.title}>Programme officiel</Text>
          <Text style={s.sub}>{[edition.name, edition.theme, [edition.venue, edition.city].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</Text>
        </View>
        {days.length === 0 && <Text>Aucune session programmée.</Text>}
        {days.map(([day, list], i) => (
          <View key={day}>
            <Text style={s.day} minPresenceAhead={40}>
              Jour {i + 1} — {formatDate(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
            </Text>
            {list.map((x) => {
              const mods = x.session_speakers.filter((p) => p.role === "moderateur" && p.speakers);
              const spk = x.session_speakers.filter((p) => p.role !== "moderateur" && p.speakers);
              const fmt = (p: (typeof spk)[number]) => [p.speakers!.full_name, p.speakers!.title_function, p.speakers!.institution].filter(Boolean).join(", ");
              return (
                <View key={x.id} style={s.row} wrap={false}>
                  <Text style={s.time}>
                    {formatTime(x.starts_at)} – {formatTime(x.ends_at)}
                  </Text>
                  <View style={s.body}>
                    <Text style={s.sTitle}>{x.title}</Text>
                    <Text style={s.meta}>{[SESSION_TYPE[x.type].label, x.rooms?.name, x.status === "reporte" ? "Reporté" : null].filter(Boolean).join(" · ")}</Text>
                    {x.description ? <Text style={s.desc}>{x.description}</Text> : null}
                    {mods.length > 0 && <Text style={s.people}>Modération : {mods.map(fmt).join(" ; ")}</Text>}
                    {spk.length > 0 && <Text style={s.people}>Intervenants : {spk.map(fmt).join(" ; ")}</Text>}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
        <View style={s.footer} fixed>
          <Text>{edition.name} · heures GMT</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
