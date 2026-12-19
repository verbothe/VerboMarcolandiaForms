// @ts-nocheck
// Edge Function "mana": de hora em hora pela manhã (pg_cron buscar_mana) olha a página do Maná Diário
// do Ministério Verbo da Vida; quando sai um devocional novo, guarda título e resumo em public.mana
// e avisa por notificação todos os aparelhos do app. O texto completo fica no site do Ministério.
// { silencioso: true } guarda sem notificar (para testes).
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
const SITE = "https://verbodavida.org.br", LISTA = SITE + "/mana-diario";

const ent = (s) => String(s || "").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#039;/g, "'").replace(/&nbsp;/g, " ").replace(/&ndash;/g, "–").replace(/&mdash;/g, "—").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const meta = (html, prop) => { const m = html.match(new RegExp('<meta[^>]+(?:property|name)=["\']' + prop + '["\'][^>]*content=["\']([^"\']*)', "i")) || html.match(new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]*(?:property|name)=["\']' + prop + '["\']', "i")); return m ? ent(m[1]) : ""; };

// Primeiro link de devocional da lista (a página mostra do mais novo para o mais antigo)
export function primeiroLink(html) {
  const m = html.match(/href=["'](?:https?:\/\/(?:www\.)?verbodavida\.org\.br)?\/mana-diario\/(\d{1,2}-de-[a-zç]+-[^"'#?\s\/]+)\/?["']/i);
  return m ? LISTA + "/" + m[1] : null;
}
export function tituloDe(html, url) {
  let t = meta(html, "og:title") || ent((html.match(/<title>([^<]*)<\/title>/i) || [])[1]);
  t = t.replace(/\s*[|–-]\s*(Verbo da Vida|Maná Diário).*$/i, "").trim();
  if (!t) { const s = url.split("/").pop().split("-"); t = s[0] + " de " + s[2] + " – " + s.slice(3).join(" "); }
  return t.slice(0, 160);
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
  const r = await fetch(LISTA, { headers: { "User-Agent": "Mozilla/5.0 (VerboMarcolandia)" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) return Response.json({ ok: false, erro: "site respondeu " + r.status });
  const url = primeiroLink(await r.text());
  if (!url) return Response.json({ ok: false, erro: "nenhum devocional encontrado na página" });
  const { data: ja } = await sb.from("mana").select("url").eq("url", url).maybeSingle();
  if (ja) return Response.json({ ok: true, novo: false, url });
  const p = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (VerboMarcolandia)" }, signal: AbortSignal.timeout(20000) });
  const html = p.ok ? await p.text() : "";
  const titulo = tituloDe(html, url), resumo = meta(html, "og:description").slice(0, 200);
  const { error } = await sb.from("mana").insert({ url, titulo, resumo });
  if (error) return Response.json({ ok: false, erro: error.message });
  if (corpo.silencioso) return Response.json({ ok: true, novo: true, titulo, notificados: 0 });

  // Todos que usam o app (gestão: admin, diretoria, liderança)
  const { data: ms } = await sb.from("members").select("user_id");
  const ok = new Set((ms ?? []).map((m) => m.user_id));
  const { data: subs } = await sb.from("push_subs").select("endpoint, p256dh, auth, pagina, user_id");
  let enviados = 0;
  await Promise.all((subs ?? []).filter((s) => ok.has(s.user_id)).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title: "🍞 Maná Diário", body: titulo, tag: "mana-" + url.split("/").pop(), url: s.pagina + "#inicio" }), { TTL: 12 * 3600, urgency: "normal" });
      enviados++;
    } catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint); }
  }));
  return Response.json({ ok: true, novo: true, titulo, notificados: enviados });
});
