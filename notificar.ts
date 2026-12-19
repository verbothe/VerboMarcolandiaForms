// @ts-nocheck
// Edge Function "notificar":
//  1) { id }            → avisa quem pode ver o formulário que recebeu uma resposta nova;
//  2) { aniversarios }  → (todo dia, pelo agendamento) avisa os aniversários de nascimento
//                          e de casamento do dia, vindos do "registro-membros";
//  3) { agenda: "dia" }      → 7h: eventos de hoje (Marcolândia e "todas as igrejas") para a gestão;
//     { agenda: "lembrete" } → cerca de 1 hora antes de cada evento com horário.
//  4) { novo: user_id }  → avisa os administradores que alguém confirmou o e-mail e entrou no app.
//  5) { aviso: { title, body } } → aviso geral para toda a gestão (enviado manualmente).
// As chaves (VAPID e segredo) ficam no Vault do banco e são lidas por config_push().
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const FORM_ANIV = "registro-membros";
let cfg = null;
async function config() {
  if (!cfg) {
    const { data, error } = await sb.rpc("config_push");
    if (error || !data) throw new Error("config_push indisponível");
    cfg = data;
    webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);
  }
  return cfg;
}

// Envia uma mensagem para todos os aparelhos de quem pode ver o formulário
async function enviar(slug, montar) {
  const { data: ms } = await sb.from("members").select("user_id, role, formularios").in("role", ["admin", "diretoria", "lideranca"]);
  const permitidos = new Set((ms ?? []).filter((m) => m.role === "admin" || (slug && (m.formularios ?? []).includes(slug))).map((m) => m.user_id));
  const { data: subs } = await sb.from("push_subs").select("endpoint, p256dh, auth, pagina, user_id");
  let enviados = 0;
  await Promise.all((subs ?? []).filter((s) => permitidos.has(s.user_id)).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(montar(s)), { TTL: 6 * 3600, urgency: "high" });
      enviados++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint);
    }
  }));
  return enviados;
}

const primeiro = (n) => String(n || "").trim().split(/\s+/)[0] || "";
const lista = (nomes) => nomes.length <= 1 ? (nomes[0] || "") : nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1];

async function aniversarios() {
  // Hoje no horário de Fortaleza (UTC-3)
  const agora = new Date(Date.now() - 3 * 3600 * 1000), mm = agora.getUTCMonth() + 1, dd = agora.getUTCDate(), ano = agora.getUTCFullYear();
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  const ehHoje = (s) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s || ""))) return false;
    const m = +s.slice(5, 7), d = +s.slice(8, 10);
    if (m === 2 && d === 29 && !bissexto) return mm === 2 && dd === 28;
    return m === mm && d === dd;
  };
  const { data: rs } = await sb.from("responses").select("id, data, created_at").eq("form_slug", FORM_ANIV).order("created_at", { ascending: true });
  const pessoas = new Map();
  for (const r of rs ?? []) { const n = String(r.data?.nome || "").trim(); if (n && r.data?.origem !== "jotform") pessoas.set(n.toLowerCase(), r); } // Jotform: já vêm pelo Google
  const nasc = [], cas = [];
  for (const r of pessoas.values()) {
    const d = r.data, nome = String(d.nome).trim();
    if (ehHoje(d.nascimento)) nasc.push(nome);
    if (ehHoje(d.data_casamento) && (!d.estado_civil || /casad/i.test(d.estado_civil))) {
      const c = String(d.conjuge_nome || "").trim();
      const anos = ano - +d.data_casamento.slice(0, 4);
      cas.push((c ? primeiro(nome) + " e " + primeiro(c) : nome) + (anos > 0 ? " (" + anos + " anos)" : ""));
    }
  }
  // Também os aniversários cadastrados no Google Agenda da igreja (sincronizados em agenda_eventos)
  const hojeS = agora.toISOString().slice(0, 10);
  const { data: gs } = await sb.from("agenda_eventos").select("titulo, tipo").eq("origem", "google").eq("data", hojeS).in("tipo", ["aniversario", "casamento"]);
  const ja = (lista, n) => lista.some((x) => x.toLowerCase().includes(primeiro(n).toLowerCase()) || n.toLowerCase().includes(primeiro(x).toLowerCase()));
  for (const g of gs ?? []) {
    const n = String(g.titulo).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, "").replace(/^\s*(anivers[aá]rio( de casamento)?|niver|bodas|birthday|casamento)\s*[-–:]?\s*(d[aeo]s?\s+)?/i, "").replace(/[-–:]\s*$/, "").trim() || g.titulo;
    if (g.tipo === "casamento") { if (!ja(cas, n)) cas.push(n); } else if (!ja(nasc, n)) nasc.push(n);
  }
  let enviados = 0;
  if (nasc.length) {
    enviados += await enviar(FORM_ANIV, (s) => ({
      title: nasc.length === 1 ? "🎂 Hoje é aniversário de " + nasc[0] : "🎂 " + nasc.length + " aniversariantes hoje",
      body: (nasc.length === 1 ? "" : lista(nasc) + ". ") + "Que tal mandar os parabéns no grupo da igreja?",
      tag: "aniv-" + ano + mm + dd, url: s.pagina + "#caixa"
    }));
  }
  if (cas.length) {
    enviados += await enviar(FORM_ANIV, (s) => ({
      title: "💍 Aniversário de casamento hoje",
      body: lista(cas) + ". Que tal mandar os parabéns no grupo da igreja?",
      tag: "cas-" + ano + mm + dd, url: s.pagina + "#caixa"
    }));
  }
  return { nascimento: nasc.length, casamento: cas.length, enviados };
}

// Todos os aparelhos da gestão (administração, diretoria e liderança)
async function enviarGestao(montar) {
  const { data: ms } = await sb.from("members").select("user_id").in("role", ["admin", "diretoria", "lideranca"]);
  const ok = new Set((ms ?? []).map((m) => m.user_id));
  const { data: subs } = await sb.from("push_subs").select("endpoint, p256dh, auth, pagina, user_id");
  let enviados = 0;
  await Promise.all((subs ?? []).filter((s) => ok.has(s.user_id)).map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(montar(s)), { TTL: 3 * 3600, urgency: "high" }); enviados++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint); }
  }));
  return enviados;
}
const IG = { marcolandia: "Marcolândia", ministerio: "Ministério", petrolina: "Petrolina", araripina: "Araripina" };
const hh = (h) => (h ? String(h).slice(0, 5).replace(":00", "h").replace(":", "h") : "");

async function agenda(modo) {
  const agora = new Date(Date.now() - 3 * 3600 * 1000), hoje = agora.toISOString().slice(0, 10);
  const { data: evs } = await sb.from("agenda_eventos").select("id, igreja, titulo, data, hora, data_fim, local, conjunto, lembrete_em, tipo")
    .or("igreja.eq.marcolandia,conjunto.eq.true").lte("data", hoje).gte("data", new Date(agora.getTime() - 60 * 864e5).toISOString().slice(0, 10)).order("hora", { nullsFirst: true });
  // Aniversários têm aviso próprio (modo aniversarios); aqui só eventos.
  const doDia = (evs ?? []).filter((e) => (e.data_fim || e.data) >= hoje && (!e.tipo || e.tipo === "evento"));
  if (modo === "dia") {
    if (!doDia.length) return { enviados: 0 };
    const linhas = doDia.map((e) => (e.hora && e.data === hoje ? hh(e.hora) + " " : "") + e.titulo + (e.igreja !== "marcolandia" ? " (" + IG[e.igreja] + ")" : ""));
    return { enviados: await enviarGestao((s) => ({
      title: doDia.length === 1 ? "📅 Hoje: " + doDia[0].titulo : "📅 " + doDia.length + " eventos hoje",
      body: doDia.length === 1 ? [hh(doDia[0].data === hoje ? doDia[0].hora : null), doDia[0].local].filter(Boolean).join(" · ") || "Toque para ver na agenda." : linhas.slice(0, 4).join(" · ") + (linhas.length > 4 ? " e mais " + (linhas.length - 4) : ""),
      tag: "agenda-dia-" + hoje, url: s.pagina + "#inicio" })) };
  }
  const min = (h) => +String(h).slice(0, 2) * 60 + +String(h).slice(3, 5), ag = agora.getUTCHours() * 60 + agora.getUTCMinutes();
  const prox = doDia.filter((e) => e.data === hoje && e.hora && !e.lembrete_em && min(e.hora) >= ag && min(e.hora) - ag <= 65);
  let enviados = 0;
  for (const e of prox) {
    await sb.from("agenda_eventos").update({ lembrete_em: new Date().toISOString() }).eq("id", e.id);
    const falta = min(e.hora) - ag;
    enviados += await enviarGestao((s) => ({
      title: "⏰ " + e.titulo + " às " + hh(e.hora),
      body: (falta <= 5 ? "Começa agora" : "Começa em " + (falta >= 55 ? "1 hora" : falta + " minutos")) + (e.local ? " · " + e.local : "") + (e.igreja !== "marcolandia" ? " · " + IG[e.igreja] : ""),
      tag: "agenda-ev-" + e.id, url: s.pagina + "#agenda" }));
  }
  return { lembretes: prox.length, enviados };
}

Deno.serve(async (req) => {
  const c = await config();
  if (req.headers.get("x-webhook-secret") !== c.webhook_secret) return new Response("proibido", { status: 403 });
  const corpo = await req.json().catch(() => ({}));
  if (corpo.aniversarios) return Response.json(await aniversarios());
  if (corpo.agenda) return Response.json(await agenda(corpo.agenda));
  if (corpo.aviso?.title) return Response.json({ enviados: await enviarGestao((s) => ({ title: String(corpo.aviso.title).slice(0, 80), body: String(corpo.aviso.body || "").slice(0, 240), tag: "aviso-" + Date.now(), url: s.pagina + "#inicio" })) });
  if (corpo.novo) {
    const { data: m } = await sb.from("members").select("user_id, nome, email").eq("user_id", corpo.novo).maybeSingle();
    if (!m) return new Response("ignorado");
    const nome = String(m.nome || "").trim() || "Alguém";
    const enviados = await enviar(null, (s) => ({ title: "👤 Novo acesso no app", body: nome + (m.email ? " (" + m.email + ")" : "") + " confirmou o e-mail e entrou. Toque para liberar os formulários.", tag: "novo-" + m.user_id, url: s.pagina + "#acessos" }));
    return Response.json({ enviados });
  }

  const { data: r } = await sb.from("responses").select("id, form_slug, created_at").eq("id", corpo.id).maybeSingle();
  if (!r || Date.now() - new Date(r.created_at).getTime() > 5 * 60 * 1000) return new Response("ignorado");
  const { data: f } = await sb.from("forms").select("title").eq("slug", r.form_slug).maybeSingle();
  const enviados = await enviar(r.form_slug, (s) => ({ title: f?.title ?? "Novo preenchimento", body: "Nova resposta recebida. Toque para ver.", tag: "resp-" + r.id, url: s.pagina + "#caixa" }));
  return Response.json({ enviados });
});
