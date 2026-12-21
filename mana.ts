// @ts-nocheck
// Edge Function "mana": a cada 30 minutos (pg_cron buscar_mana) lê o Maná Diário do
// Ministério Verbo da Vida pela API do site (WordPress); quando sai um devocional novo, guarda
// título, resumo e texto (HTML limpo) em public.mana e avisa por notificação todos os aparelhos do app.
// { silencioso: true } guarda sem notificar (para testes).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const API = "https://verbodavida.org.br/wp-json/wp/v2/mana-diario?per_page=1&_fields=link,title,excerpt,content";

const ent = (s) => String(s || "").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const texto = (html) => ent(String(html || "").replace(/<[^>]*>/g, " "));
// Só tags de texto, sem nenhum atributo (o app mostra isso como HTML)
export function limpa(html) {
  return String(html || "").replace(/<(script|style|iframe|noscript)[\s\S]*?<\/\1>/gi, "")
    .replace(/<(\/?)([a-z0-9]+)\b[^>]*>/gi, (_, f, t) => /^(p|br|strong|b|em|i|h2|h3|h4|blockquote|ul|ol|li)$/i.test(t) ? "<" + f + t.toLowerCase() + ">" : "")
    .replace(/<p>\s*(&nbsp;|\s)*<\/p>/gi, "").trim();
}

let cfg = null;
async function config() {
  if (!cfg) {
    const { data } = await sb.rpc("config_push");
    if (!data) throw new Error("config_push indisponível");
    cfg = data; webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);
  }
  return cfg;
}

Deno.serve(async (req) => {
  const c = await config();
  if (req.headers.get("x-webhook-secret") !== c.webhook_secret) return new Response("proibido", { status: 403 });
  const corpo = await req.json().catch(() => ({}));
  const r = await fetch(API, { headers: { "User-Agent": "Mozilla/5.0 (VerboMarcolandia)" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return Response.json({ ok: false, erro: "site respondeu " + r.status });
  const p = ((await r.json().catch(() => [])) || [])[0];
  if (!p || !/^https:\/\/verbodavida\.org\.br\//.test(p.link || "")) return Response.json({ ok: false, erro: "nenhum devocional encontrado" });
  const url = p.link.replace(/\/$/, ""), titulo = texto(p.title && p.title.rendered).slice(0, 160);
  const row = { url, titulo, resumo: texto(p.excerpt && p.excerpt.rendered).slice(0, 240), texto: limpa(p.content && p.content.rendered).slice(0, 20000) };
  const { data: ja } = await sb.from("mana").select("url, texto, notificado_em").eq("url", url).maybeSingle();
  if (ja) { if (!ja.texto) await sb.from("mana").update({ texto: row.texto, resumo: row.resumo }).eq("url", url); }
  else {
    const { error } = await sb.from("mana").insert(corpo.silencioso ? { ...row, notificado_em: new Date().toISOString() } : row);
    if (error) return Response.json({ ok: false, erro: error.message });
  }
  // O devocional entra no app na hora; a notificação só sai entre 6h e 21h (Fortaleza).
  // Se chegou de madrugada, avisa na primeira busca a partir das 6h.
  const hora = new Date(Date.now() - 3 * 3600 * 1000).getUTCHours();
  if (corpo.silencioso || (ja && ja.notificado_em) || hora < 6 || hora >= 21) return Response.json({ ok: true, novo: !ja, titulo, notificados: 0 });
  const { data: marcou } = await sb.from("mana").update({ notificado_em: new Date().toISOString() }).eq("url", url).is("notificado_em", null).select("url");
  if (!marcou || !marcou.length) return Response.json({ ok: true, novo: !ja, titulo, notificados: 0 }); // outra busca já avisou

  const { data: ms } = await sb.from("members").select("user_id");
  const ok = new Set((ms ?? []).map((m) => m.user_id));
  const tagM = "mana-" + url.split("/").pop();
  try { await sb.from("notificacoes").upsert([...ok].filter(Boolean).map((u) => ({ user_id: u, titulo: "🍞 Maná Diário", corpo: titulo, ir: "inicio", tag: tagM })), { onConflict: "user_id,tag", ignoreDuplicates: true }); } catch (_) {}
  const { data: subs } = await sb.from("push_subs").select("endpoint, p256dh, auth, pagina, user_id");
  let enviados = 0;
  await Promise.all((subs ?? []).filter((s) => ok.has(s.user_id)).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: "🍞 Maná Diário", body: titulo, tag: "mana-" + url.split("/").pop(), url: s.pagina + "#inicio" }), { TTL: 12 * 3600, urgency: "normal" });
      enviados++;
    } catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint); }
  }));
  return Response.json({ ok: true, novo: !ja, titulo, notificados: enviados });
});
