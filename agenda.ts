// @ts-nocheck
// Edge Function "agenda": calendário (.ics) com os aniversários de nascimento e de casamento
// vindos do formulário "registro-membros". O Google Agenda assina este link e atualiza sozinho.
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const FORMULARIOS = ["registro-membros"];
let token = null;

const esc = (s) => String(s ?? "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const dobra = (linha) => {
  const b = new TextEncoder().encode(linha);
  if (b.length <= 75) return linha;
  const partes = []; let atual = "", tam = 0;
  for (const ch of linha) {
    const n = new TextEncoder().encode(ch).length;
    if (tam + n > (partes.length ? 74 : 75)) { partes.push(atual); atual = ""; tam = 0; }
    atual += ch; tam += n;
  }
  partes.push(atual);
  return partes.join("\r\n ");
};
const dataOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) && !isNaN(new Date(s + "T12:00:00Z").getTime());
const br = (s) => s.slice(8, 10) + "/" + s.slice(5, 7) + "/" + s.slice(0, 4);
const primeiro = (n) => String(n || "").trim().split(/\s+/)[0] || "";

function evento(uid, data, titulo, descricao, carimbo) {
  const ymd = data.replace(/-/g, "");
  const fim = new Date(Date.UTC(+data.slice(0, 4), +data.slice(5, 7) - 1, +data.slice(8, 10) + 1)).toISOString().slice(0, 10).replace(/-/g, "");
  const regra = data.slice(5) === "02-29" ? "RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1" : "RRULE:FREQ=YEARLY";
  return ["BEGIN:VEVENT", "UID:" + uid + "@verbo-marcolandia", "DTSTAMP:" + carimbo, "DTSTART;VALUE=DATE:" + ymd, "DTEND;VALUE=DATE:" + fim, regra,
    "SUMMARY:" + esc(titulo), "DESCRIPTION:" + esc(descricao), "TRANSP:TRANSPARENT", "CATEGORIES:Aniversário", "END:VEVENT"];
}

Deno.serve(async (req) => {
  if (!token) { const { data } = await sb.rpc("config_agenda"); token = data; }
  const t = new URL(req.url).searchParams.get("t");
  if (!token || t !== token) return new Response("proibido", { status: 403 });

  const { data: rs } = await sb.from("responses").select("id, data, created_at").in("form_slug", FORMULARIOS).order("created_at", { ascending: true });
  // Uma pessoa por nome: vale o preenchimento mais recente
  const pessoas = new Map();
  for (const r of rs ?? []) {
    const nome = String(r.data?.nome || "").trim();
    if (!nome || r.data?.origem === "jotform") continue; // importados do Jotform já estão no Google Agenda
    pessoas.set(nome.toLowerCase(), r);
  }
  const carimbo = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const linhas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Verbo da Vida Marcolandia//Aniversarios//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "X-WR-CALNAME:Aniversários – Verbo Marcolândia", "X-WR-TIMEZONE:America/Fortaleza", "X-WR-CALDESC:Aniversários de nascimento e de casamento dos membros (Registro de membros)",
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H", "X-PUBLISHED-TTL:PT6H"];
  for (const r of pessoas.values()) {
    const d = r.data, nome = String(d.nome).trim(), tel = d.telefone ? "\nTelefone: " + d.telefone : "";
    if (dataOk(d.nascimento)) {
      linhas.push(...evento("nasc-" + r.id, d.nascimento, "🎂 Aniversário de " + nome, "Nascimento: " + br(d.nascimento) + tel + "\nOrigem: Registro de membros", carimbo));
    }
    if (dataOk(d.data_casamento) && (!d.estado_civil || /casad/i.test(d.estado_civil))) {
      const conj = String(d.conjuge_nome || "").trim();
      const titulo = "💍 Aniversário de casamento de " + (conj ? primeiro(nome) + " e " + primeiro(conj) : nome);
      linhas.push(...evento("cas-" + r.id, d.data_casamento, titulo, "Casamento: " + br(d.data_casamento) + "\n" + nome + (conj ? " e " + conj : "") + tel + "\nOrigem: Registro de membros", carimbo));
    }
  }
  linhas.push("END:VCALENDAR");
  return new Response(linhas.map(dobra).join("\r\n") + "\r\n", {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="aniversarios.ics"', "Cache-Control": "no-store" }
  });
});
