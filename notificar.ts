// @ts-nocheck
// Edge Function "notificar": envia o aviso para quem pode ver o formulário preenchido.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"));
webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT"), Deno.env.get("VAPID_PUBLIC_KEY"), Deno.env.get("VAPID_PRIVATE_KEY"));

Deno.serve(async (req) => {
  if (req.headers.get("x-webhook-secret") !== Deno.env.get("WEBHOOK_SECRET")) return new Response("proibido", { status: 403 });
  const { id } = await req.json();
  const { data: r } = await sb.from("responses").select("id, form_slug, created_at").eq("id", id).maybeSingle();
  if (!r || Date.now() - new Date(r.created_at).getTime() > 5 * 60 * 1000) return new Response("ignorado");
  const { data: f } = await sb.from("forms").select("title").eq("slug", r.form_slug).maybeSingle();
  const { data: ms } = await sb.from("members").select("user_id, role, formularios").in("role", ["admin", "lideranca"]);
  const permitidos = new Set((ms ?? []).filter((m) => m.role === "admin" || (m.formularios ?? []).includes(r.form_slug)).map((m) => m.user_id));
  const { data: subs } = await sb.from("push_subs").select("endpoint, p256dh, auth, pagina, user_id");
  let enviados = 0;
  await Promise.all((subs ?? []).filter((s) => permitidos.has(s.user_id)).map(async (s) => {
    const msg = JSON.stringify({ title: f?.title ?? "Novo preenchimento", body: "Nova resposta recebida. Toque para ver.", tag: "resp-" + r.id, url: s.pagina + "#caixa" });
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, msg, { TTL: 3600, urgency: "high" });
      enviados++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint);
    }
  }));
  return new Response(JSON.stringify({ enviados }), { headers: { "Content-Type": "application/json" } });
});
