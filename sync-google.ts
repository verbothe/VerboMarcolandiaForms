// @ts-nocheck
// Edge Function "sync-google": a cada 15 min (pg_cron) lê a agenda do Google Agenda da Marcolândia
// pelo "endereço secreto no formato iCal" (segredo GOOGLE_AGENDA_ICS; pode ter mais de um, separados
// por espaço) e espelha os eventos em agenda_eventos (origem "google", só leitura no app).
import { createClient } from "npm:@supabase/supabase-js@2";
const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
// Leitor de agenda iCal (.ics) do Google Agenda: transforma VEVENTs (inclusive os que repetem,
// como aniversários anuais) em eventos com data/hora locais de Fortaleza dentro de uma janela de dias.
// Usado pela Edge Function sync-google (copiado para lá) e testado com: node ics.test.js
const TZ_PADRAO = "America/Fortaleza";

function desdobrar(txt) { return txt.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, ""); }
function valor(v) { return v.replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1").trim(); }

// Converte DTSTART/DTEND em { data:"AAAA-MM-DD", hora:"HH:MM"|null } no horário de Fortaleza
function quando(prop) {
  if (!prop) return null;
  const v = prop.v, tz = (prop.p.TZID || "").replace(/"/g, "");
  if (/^\d{8}$/.test(v) || prop.p.VALUE === "DATE") return { data: v.slice(0, 4) + "-" + v.slice(4, 6) + "-" + v.slice(6, 8), hora: null };
  const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
  if (!m) return null;
  let ms;
  if (m[7]) ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  else {
    // hora "de parede" num fuso: acha o instante UTC correspondente
    const zona = tz || TZ_PADRAO, guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    ms = guess - offset(zona, guess);
  }
  return local(ms);
}
function offset(zona, ms) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zona, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(ms / 60000) * 60000;
  } catch { return -3 * 3600000; }
}
function local(ms) { const d = new Date(ms - 3 * 3600000); return { data: d.toISOString().slice(0, 10), hora: d.toISOString().slice(11, 16) }; }
const somaDias = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const difDias = (a, b) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);

function eventos(txt) {
  const linhas = desdobrar(txt).split("\n"), lista = [];
  let ev = null;
  for (const l of linhas) {
    if (l === "BEGIN:VEVENT") { ev = { exdate: [] }; continue; }
    if (l === "END:VEVENT") { if (ev) lista.push(ev); ev = null; continue; }
    if (!ev) continue;
    const i = l.indexOf(":"); if (i < 0) continue;
    const cab = l.slice(0, i).split(";"), nome = cab[0].toUpperCase(), p = {};
    cab.slice(1).forEach((x) => { const j = x.indexOf("="); if (j > 0) p[x.slice(0, j).toUpperCase()] = x.slice(j + 1); });
    const v = l.slice(i + 1);
    if (nome === "EXDATE") v.split(",").forEach((x) => ev.exdate.push({ v: x, p }));
    else if (!ev[nome]) ev[nome] = { v, p };
  }
  return lista;
}

const DIAS = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
// Datas de início das ocorrências dentro de [de, ate]
function ocorrencias(ini, rrule, de, ate, exdates) {
  if (!rrule) return ini >= de && ini <= ate ? [ini] : [];
  const r = Object.fromEntries(rrule.split(";").map((x) => x.split("=")));
  const freq = r.FREQ, int = +(r.INTERVAL || 1), max = r.COUNT ? +r.COUNT : Infinity;
  const ate2 = r.UNTIL ? (r.UNTIL.slice(0, 4) + "-" + r.UNTIL.slice(4, 6) + "-" + r.UNTIL.slice(6, 8) < ate ? r.UNTIL.slice(0, 4) + "-" + r.UNTIL.slice(4, 6) + "-" + r.UNTIL.slice(6, 8) : ate) : ate;
  const fora = new Set(exdates), out = [];
  const byday = freq === "WEEKLY" && r.BYDAY ? r.BYDAY.split(",").map((d) => DIAS[d.slice(-2)]).filter((x) => x != null) : null;
  let n = 0;
  for (let k = 0; k < 5000; k++) {
    let base;
    if (freq === "DAILY") base = [somaDias(ini, k * int)];
    else if (freq === "WEEKLY") {
      const semana = somaDias(ini, k * 7 * int), dw = new Date(ini + "T12:00:00Z").getUTCDay();
      base = byday ? byday.map((d) => somaDias(semana, d - dw)).filter((d) => d >= ini).sort() : [semana];
    } else if (freq === "MONTHLY" || freq === "YEARLY") {
      const y = +ini.slice(0, 4), m = +ini.slice(5, 7) - 1, d = +ini.slice(8, 10);
      const mm = freq === "MONTHLY" ? m + k * int : m, yy = freq === "YEARLY" ? y + k * int : y;
      const dt = new Date(Date.UTC(yy, mm, d, 12));
      // 29/02 em ano sem bissexto vira 28/02 (aniversário não some)
      base = [dt.getUTCDate() === d ? dt.toISOString().slice(0, 10) : new Date(Date.UTC(yy, mm + 1, 0, 12)).toISOString().slice(0, 10)];
    } else return ini >= de && ini <= ate ? [ini] : [];
    for (const d of base) {
      if (d > ate2 || n >= max) return out;
      n++;
      if (d >= de && !fora.has(d)) out.push(d);
    }
  }
  return out;
}

function tipoDe(t) {
  if (/anivers[aá]rio de casamento|bodas|casamento|💍/i.test(t)) return "casamento";
  if (/anivers|niver|birthday|🎂|🎉/i.test(t)) return "aniversario";
  return "evento";
}

// Lista final de eventos (uma linha por ocorrência) entre de e ate (AAAA-MM-DD)
function ler(txt, de, ate) {
  const out = [];
  for (const e of eventos(txt)) {
    if (!e.DTSTART || (e.STATUS && e.STATUS.v.toUpperCase() === "CANCELLED")) continue;
    const a = quando(e.DTSTART), b = quando(e.DTEND); if (!a) continue;
    // DTEND de dia inteiro é exclusivo (termina no dia anterior)
    let dur = b ? difDias(a.data, b.data) - (a.hora == null ? 1 : 0) : 0; if (dur < 0) dur = 0;
    const exd = e.exdate.map((x) => (quando(x) || {}).data).filter(Boolean);
    const titulo = valor((e.SUMMARY || { v: "Evento" }).v).slice(0, 160) || "Evento";
    for (const d of ocorrencias(a.data, e.RRULE && e.RRULE.v, somaDias(de, -dur), ate, exd)) {
      out.push({
        ext_id: "g:" + (e.UID ? e.UID.v : titulo + a.data) + ":" + d,
        titulo, data: d, data_fim: dur ? somaDias(d, dur) : null, hora: a.hora, hora_fim: b && b.hora && !dur ? b.hora : null,
        local: valor((e.LOCATION || { v: "" }).v).slice(0, 160), descricao: valor((e.DESCRIPTION || { v: "" }).v).replace(/<[^>]+>/g, "").slice(0, 2000),
        // Aniversário cadastrado só com o nome da pessoa: evento de dia inteiro que repete todo ano
        tipo: tipoDe(titulo) === "evento" && a.hora == null && e.RRULE && /FREQ=YEARLY/i.test(e.RRULE.v) ? "aniversario" : tipoDe(titulo),
      });
    }
  }
  return out;
}

// Aniversários de quem preencheu o Registro de membros pelo app (os importados do Jotform já estão no Google).
// Entram com origem "google" porque o mesmo calendário também é assinado pelo Google Agenda (função "agenda").
async function membros(de, ate) {
  const { data: rs } = await sb.from("responses").select("id, data").eq("form_slug", "registro-membros").order("created_at", { ascending: true });
  const pessoas = new Map();
  for (const r of rs ?? []) { const n = String(r.data?.nome || "").trim(); if (n && r.data?.origem !== "jotform") pessoas.set(n.toLowerCase(), r); }
  const ok = (x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x || "")), pri = (x) => String(x || "").trim().split(/\s+/)[0];
  const out = [];
  for (const r of pessoas.values()) {
    const d = r.data, nome = String(d.nome).trim();
    const add = (ini, id, titulo, tipo) => { for (const dia of ocorrencias(ini, "FREQ=YEARLY", de, ate, [])) out.push({ ext_id: "m:" + id + ":" + r.id + ":" + dia, titulo, data: dia, data_fim: null, hora: null, hora_fim: null, local: "", descricao: "Registro de membros", tipo }); };
    if (ok(d.nascimento)) add(d.nascimento, "nasc", "🎂 Aniversário de " + nome, "aniversario");
    if (ok(d.data_casamento) && (!d.estado_civil || /casad/i.test(d.estado_civil))) {
      const c = String(d.conjuge_nome || "").trim();
      add(d.data_casamento, "cas", "💍 Aniversário de casamento de " + (c ? pri(nome) + " e " + pri(c) : nome), "casamento");
    }
  }
  return out;
}

Deno.serve(async (req) => {
  const { data: c } = await sb.rpc("config_push");
  if (!c || req.headers.get("x-webhook-secret") !== c.webhook_secret) return new Response("proibido", { status: 403 });
  const urls = String(Deno.env.get("GOOGLE_AGENDA_ICS") || "").split(/[\s,]+/).filter((u) => /^https:\/\/calendar\.google\.com\//.test(u));
  if (!urls.length) return Response.json({ ok: false, erro: "GOOGLE_AGENDA_ICS não cadastrado" });
  const hoje = local(Date.now()).data, de = somaDias(hoje, -30), ate = somaDias(hoje, 400);
  const todos = [];
  for (const u of urls) {
    const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
    // Se o Google falhar, não apaga nada: tenta de novo na próxima rodada.
    if (!r.ok) return Response.json({ ok: false, erro: "Google respondeu " + r.status });
    todos.push(...ler(await r.text(), de, ate));
  }
  todos.push(...await membros(de, ate));
  const linhas = todos.map((e) => ({ ...e, igreja: "marcolandia", origem: "google", conjunto: false }));
  for (let i = 0; i < linhas.length; i += 500) {
    const { error } = await sb.from("agenda_eventos").upsert(linhas.slice(i, i + 500), { onConflict: "ext_id" });
    if (error) return Response.json({ ok: false, erro: error.message });
  }
  const ids = new Set(linhas.map((e) => e.ext_id));
  const { data: atuais } = await sb.from("agenda_eventos").select("id, ext_id").eq("origem", "google");
  const sobra = (atuais ?? []).filter((e) => !ids.has(e.ext_id)).map((e) => e.id);
  if (sobra.length) await sb.from("agenda_eventos").delete().in("id", sobra);
  return Response.json({ ok: true, eventos: linhas.length, removidos: sobra.length });
});
