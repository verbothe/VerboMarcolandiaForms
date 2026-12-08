// @ts-nocheck
// Edge Function "notificar":
//  1) { id }            → avisa quem pode ver o formulário que recebeu uma resposta nova;
//  2) { aniversarios }  → (todo dia, pelo agendamento) avisa os aniversários de nascimento
//                          e de casamento do dia, vindos do "registro-membros".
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
  const permitidos = new Set((ms ?? []).filter((m) => m.role === "admin" || (m.formularios ?? []).includes(slug)).map((m) => m.user_id));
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
  for (const r of rs ?? []) { const n = String(r.data?.nome || "").trim(); if (n) pessoas.set(n.toLowerCase(), r); }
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

Deno.serve(async (req) => {
  const c = await config();
  if (req.headers.get("x-webhook-secret") !== c.webhook_secret) return new Response("proibido", { status: 403 });
  const corpo = await req.json().catch(() => ({}));
  if (corpo.aniversarios) return Response.json(await aniversarios());

  const { data: r } = await sb.from("responses").select("id, form_slug, created_at").eq("id", corpo.id).maybeSingle();
  if (!r || Date.now() - new Date(r.created_at).getTime() > 5 * 60 * 1000) return new Response("ignorado");
  const { data: f } = await sb.from("forms").select("title").eq("slug", r.form_slug).maybeSingle();
  const enviados = await enviar(r.form_slug, (s) => ({ title: f?.title ?? "Novo preenchimento", body: "Nova resposta recebida. Toque para ver.", tag: "resp-" + r.id, url: s.pagina + "#caixa" }));
  return Response.json({ enviados });
});
