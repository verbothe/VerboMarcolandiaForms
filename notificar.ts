// @ts-nocheck
// Edge Function "notificar":
//  1) { id }            → avisa quem pode ver o formulário que recebeu uma resposta nova;
//  2) { aniversarios }  → (todo dia, pelo agendamento) avisa os aniversários de nascimento
//                          e de casamento do dia (registro-membros e Google Agenda),
//                          e manda parabéns para o aniversariante que tem acesso ao app;
//  3) { agenda: "dia" }      → 7h: eventos de hoje (Marcolândia e "todas as igrejas") para a gestão;
//     { agenda: "lembrete" } → cerca de 1 hora antes de cada evento com horário.
//  4) { novo: user_id }  → avisa os administradores que alguém confirmou o e-mail e entrou no app.
//  5) { aviso: { title, body } } → aviso geral para toda a gestão (enviado manualmente).
//  6) { agenda_imp: id } → agenda importada e confirmada: avisa todos e avisa quem vai ministrar
//                          (campo "Ministro" do evento ou nome depois do " - " no título, ex.: "Culto da Família - Pr Nino").
//  7) { ministro_ev: id } → o campo "Ministro" de um evento foi preenchido/trocado: avisa essa pessoa.
//  8) { enc: id }        → pedido do Acolhe encaminhado (oração, gabinete/visita ou manual): avisa o destinatário.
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

// Guarda a notificação na caixa do app (sino), mesmo para quem não ativou os avisos no aparelho
async function guardar(ids, m) {
  const rows = [...new Set(ids)].filter(Boolean).map((u) => ({ user_id: u, titulo: m.title, corpo: m.body || null, ir: String(m.url || "").split("#")[1] || "inicio", tag: m.tag || null }));
  if (rows.length) try { await sb.from("notificacoes").upsert(rows, { onConflict: "user_id,tag", ignoreDuplicates: true }); } catch (_) {}
}

// Envia uma mensagem para todos os aparelhos de quem pode ver o formulário
async function enviar(slug, montar) {
  const { data: ms } = await sb.from("members").select("user_id, role, formularios").in("role", ["admin", "diretoria", "lideranca", "acolhe", "membro"]);
  const permitidos = new Set((ms ?? []).filter((m) => m.role === "admin" || (slug && ((m.formularios ?? []).includes(slug) || (m.role === "acolhe" && slug === "acolhe")))).map((m) => m.user_id));
  await guardar([...permitidos], montar({ pagina: "" }));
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
  // Parabéns pessoal para quem faz aniversário e tem acesso ao app
  // (nome do cadastro com 2+ palavras, todas presentes no nome do aniversariante, e um só membro combinando)
  let parabens = 0;
  if (nasc.length) {
    const { data: ms } = await sb.from("members").select("user_id, nome").in("role", ["admin", "diretoria", "lideranca", "acolhe", "membro"]);
    const pessoas = (ms ?? []).map((m) => ({ id: m.user_id, nome: String(m.nome || "").trim(), p: palavras(m.nome) })).filter((m) => m.p.length >= 2);
    const feitos = new Set();
    for (const n of nasc) {
      const w = palavras(n), achados = pessoas.filter((m) => m.p.every((x) => w.includes(x)));
      if (achados.length !== 1 || feitos.has(achados[0].id)) continue;
      const m = achados[0]; feitos.add(m.id);
      parabens += await enviarPara(m.id, (s) => ({
        title: "🎉 Feliz aniversário, " + primeiro(m.nome) + "!",
        body: "Toda a família Verbo da Vida Marcolândia celebra a sua vida hoje. Que Deus te abençoe grandemente neste novo ano!",
        tag: "parabens-" + ano, url: s.pagina + "#inicio" }));
    }
  }
  return { nascimento: nasc.length, casamento: cas.length, enviados, parabens };
}

// Todos os aparelhos da gestão (administração, diretoria, liderança e equipe do Acolhe)
async function enviarGestao(montar) {
  const { data: ms } = await sb.from("members").select("user_id").in("role", ["admin", "diretoria", "lideranca", "acolhe", "membro"]);
  const ok = new Set((ms ?? []).map((m) => m.user_id));
  await guardar([...ok], montar({ pagina: "" }));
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

// ---------- Agenda nova: aviso geral + aviso para quem vai ministrar ----------
const sem = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const TITULOS = new Set(["pr", "pra", "pastor", "pastora", "ev", "evangelista", "dc", "diacono", "diaconisa", "miss", "missionario", "missionaria", "ap", "apostolo", "bispo", "ir", "irmao", "irma", "prof", "professor", "professora", "ministro", "ministra", "min"]);
const palavras = (t) => sem(t).replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length > 1 && !TITULOS.has(w));
const MESN = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMN = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const quando = (e) => { const d = new Date(e.data + "T12:00:00Z"); return SEMN[d.getUTCDay()] + ", " + d.getUTCDate() + " de " + MESN[d.getUTCMonth()] + (e.hora ? " às " + hh(e.hora) : ""); };

async function enviarPara(userId, msg) {
  await guardar([userId], msg({ pagina: "" }));
  const { data: subs } = await sb.from("push_subs").select("endpoint, p256dh, auth, pagina").eq("user_id", userId);
  let n = 0;
  for (const s of subs ?? []) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg(s)), { TTL: 24 * 3600, urgency: "high" }); n++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await sb.from("push_subs").delete().eq("endpoint", s.endpoint); }
  }
  return n;
}

async function agendaNova(id) {
  const { data: imp } = await sb.from("agenda_importacoes").select("id, igreja, status").eq("id", id).maybeSingle();
  if (!imp || imp.status !== "concluido") return { ignorado: true };
  // eventos salvos na confirmação (gravados segundos antes de a importação virar "concluido")
  const desde = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { data: evs } = await sb.from("agenda_eventos").select("id, titulo, data, hora, local, ministro").eq("igreja", imp.igreja).neq("origem", "google").gte("updated_at", desde).order("data");
  if (!evs?.length) return { eventos: 0 };
  const meses = [...new Set(evs.map((e) => e.data.slice(0, 7)))].sort().map((m) => MESN[+m.slice(5) - 1] + (m.slice(0, 4) != String(new Date().getUTCFullYear()) ? " de " + m.slice(0, 4) : ""));
  const IGN = { marcolandia: "da Marcolândia", ministerio: "do Ministério", petrolina: "de Petrolina", araripina: "de Araripina" };
  const geral = await enviarGestao((s) => ({
    title: "📅 Agenda atualizada",
    body: "Agenda " + (IGN[imp.igreja] || "") + " de " + lista(meses) + " no app: " + evs.length + (evs.length === 1 ? " evento" : " eventos") + ". Toque para ver.",
    tag: "agenda-nova-" + imp.id, url: s.pagina + "#agenda" }));

  // quem vai ministrar: nome depois do último " - " do título, comparado com os nomes de quem tem acesso
  const { data: ms } = await sb.from("members").select("user_id, nome").in("role", ["admin", "diretoria", "lideranca", "acolhe", "membro"]);
  const pessoas = (ms ?? []).map((m) => ({ id: m.user_id, p: palavras(m.nome) })).filter((m) => m.p.length);
  const porPessoa = new Map();
  for (const e of evs) {
    if (e.ministro) continue; // quem tem o campo "Ministro" já foi avisado na hora de salvar
    const partes = String(e.titulo).split(/\s+[-–]\s+/); if (partes.length < 2) continue;
    const id = acharMembro(pessoas, partes[partes.length - 1]); if (!id) continue;
    if (!porPessoa.has(id)) porPessoa.set(id, []);
    porPessoa.get(id).push({ ...e, culto: partes.slice(0, -1).join(" - ") });
  }
  let ministros = 0;
  for (const [uid, lst] of porPessoa) {
    ministros++;
    await enviarPara(uid, (s) => ({
      title: lst.length === 1 ? "🎤 Você vai ministrar: " + lst[0].culto : "🎤 Você vai ministrar em " + lst.length + " cultos",
      body: lst.length === 1 ? cap1(quando(lst[0])) + (lst[0].local ? " · " + lst[0].local : "") + ". Deus abençoe a sua palavra!" : lst.map((e) => e.culto + " (" + quando(e) + ")").join(" · "),
      tag: "ministrar-" + imp.id, url: s.pagina + "#agenda" }));
  }
  return { eventos: evs.length, geral, ministros };
}
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// Um só membro cujo nome tem todas as palavras do nome escrito (sem Pr, Pra, Ev…); ambíguo ou de fora do app: ninguém
function acharMembro(pessoas, nome) {
  const alvo = palavras(nome); if (!alvo.length) return null;
  const achados = pessoas.filter((m) => alvo.every((w) => m.p.includes(w)));
  return achados.length === 1 ? achados[0].id : null;
}
async function encaminhado(id) {
  const { data: e } = await sb.from("encaminhamentos").select("id, para, de, tipo, recado, response_id").eq("id", id).maybeSingle();
  if (!e) return { ignorado: true };
  const { data: r } = await sb.from("responses").select("data").eq("id", e.response_id).maybeSingle();
  const nome = primeiro(r?.data?.nome) || "Alguém";
  let de = "";
  if (e.de) { const { data: m } = await sb.from("members").select("nome").eq("user_id", e.de).maybeSingle(); de = primeiro(m?.nome); }
  const T = { oracao: ["🙏 Pedido de oração", nome + " pediu oração."], gabinete: ["⛪ Pedido de atendimento", nome + " quer ser visitado(a) ou conversar com o pastor."], manual: ["📨 Encaminhado para você", (de ? de + " encaminhou o pedido de " : "Pedido de ") + nome + "."] }[e.tipo];
  const enviados = await enviarPara(e.para, (s) => ({ title: T[0], body: T[1] + (e.recado ? " “" + e.recado + "”" : "") + " Toque para ver.", tag: "enc-" + e.id, url: s.pagina + "#pedidos" }));
  return { enviados };
}
async function ministroEv(id) {
  const { data: e } = await sb.from("agenda_eventos").select("id, titulo, data, hora, local, ministro").eq("id", id).maybeSingle();
  if (!e || !e.ministro) return { ignorado: true };
  const { data: ms } = await sb.from("members").select("user_id, nome").in("role", ["admin", "diretoria", "lideranca", "acolhe", "membro"]);
  const uid = acharMembro((ms ?? []).map((m) => ({ id: m.user_id, p: palavras(m.nome) })).filter((m) => m.p.length), e.ministro);
  if (!uid) return { achou: false };
  const culto = String(e.titulo).split(/\s+[-–]\s+/)[0];
  const enviados = await enviarPara(uid, (s) => ({ title: "🎤 Você vai ministrar: " + culto, body: cap1(quando(e)) + (e.local ? " · " + e.local : "") + ". Deus abençoe a sua palavra!", tag: "ministrar-ev-" + e.id, url: s.pagina + "#agenda" }));
  return { achou: true, enviados };
}

Deno.serve(async (req) => {
  const c = await config();
  if (req.headers.get("x-webhook-secret") !== c.webhook_secret) return new Response("proibido", { status: 403 });
  const corpo = await req.json().catch(() => ({}));
  if (corpo.aniversarios) return Response.json(await aniversarios());
  if (corpo.agenda) return Response.json(await agenda(corpo.agenda));
  if (corpo.agenda_imp) return Response.json(await agendaNova(corpo.agenda_imp));
  if (corpo.ministro_ev) return Response.json(await ministroEv(corpo.ministro_ev));
  if (corpo.enc) return Response.json(await encaminhado(corpo.enc));
  if (corpo.aviso?.title) return Response.json({ enviados: await enviarGestao((s) => ({ title: String(corpo.aviso.title).slice(0, 80), body: String(corpo.aviso.body || "").slice(0, 240), tag: "aviso-" + Date.now(), url: s.pagina + (corpo.aviso.ir === "agenda" ? "#agenda" : "#inicio") })) });
  if (corpo.novo) {
    const { data: m } = await sb.from("members").select("user_id, nome, email").eq("user_id", corpo.novo).maybeSingle();
    if (!m) return new Response("ignorado");
    const nome = String(m.nome || "").trim() || "Alguém";
    const enviados = await enviar(null, (s) => ({ title: "👤 Novo acesso no app", body: nome + (m.email ? " (" + m.email + ")" : "") + " entrou no app como membro. Toque para mudar o acesso, se precisar.", tag: "novo-" + m.user_id, url: s.pagina + "#acessos" }));
    return Response.json({ enviados });
  }

  const { data: r } = await sb.from("responses").select("id, form_slug, created_at").eq("id", corpo.id).maybeSingle();
  if (!r || Date.now() - new Date(r.created_at).getTime() > 5 * 60 * 1000) return new Response("ignorado");
  const { data: f } = await sb.from("forms").select("title").eq("slug", r.form_slug).maybeSingle();
  const enviados = await enviar(r.form_slug, (s) => ({ title: f?.title ?? "Novo preenchimento", body: "Nova resposta recebida. Toque para ver.", tag: "resp-" + r.id, url: s.pagina + "#caixa" }));
  return Response.json({ enviados });
});
