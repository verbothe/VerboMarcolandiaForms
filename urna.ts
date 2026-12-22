// @ts-nocheck
// Edge Function "urna": ponte entre o app e o painel de apuração da urna (Firebase "urna-provisiorio").
// Quem chama precisa estar logado no app; o nível vem de meu_nivel_urna() (admin do app = admin; outros por urna_acessos).
//   { acao: "token" }       → administrador: token do Firebase para o painel completo; leitura: só o nível
//   { acao: "votos" }       → votos anônimos e embaralhados, para o painel de quem tem leitura
//   { acao: "contagem" }    → números para o resumo (sem nomes de quem votou)
//   { acao: "configurar" }  → só administrador do app: publica as regras do Firestore e marca as contas do painel como admin
// Precisa do segredo FIREBASE_SA (JSON da conta de serviço do Firebase) nas Edge Functions do Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const resp = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { ...CORS, "Content-Type": "application/json" } });
const COLS = { lideres: "votos_liderados", voluntarios: "votos_voluntarios" };

const REGRAS = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Qualquer pessoa pode CRIAR um voto (nunca ler, alterar ou apagar). O código do documento é o nome,
    // então um segundo voto do mesmo nome vira "alteração" e é recusado.
    match /{col}/{id} {
      allow create: if (col == 'votos_liderados' || col == 'votos_voluntarios')
        && request.resource.data.keys().hasOnly(['quem','dep','votos','outro','t'])
        && request.resource.data.votos is list && request.resource.data.votos.size() == 3
        && request.resource.data.quem is string && request.resource.data.quem.size() < 100;
      // Ler, apagar, alterar e importar: só admin. Quem tem leitura recebe os votos pelo app, sem nomes.
      allow read, create, update, delete: if request.auth != null && request.auth.token.nivel == 'admin';
    }
  }
}
`;

const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uTxt = (s) => b64u(new TextEncoder().encode(s));
let chave = null;
async function assinar(sa, corpo) {
  if (!chave) {
    const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
    const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
    chave = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  }
  const ini = b64uTxt(JSON.stringify({ alg: "RS256", typ: "JWT" })) + "." + b64uTxt(JSON.stringify(corpo));
  return ini + "." + b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, new TextEncoder().encode(ini)));
}
let acesso = null;
async function tokenGoogle(sa) {
  const agora = Math.floor(Date.now() / 1000);
  if (acesso && acesso.exp > agora + 60) return acesso.t;
  const jwt = await assinar(sa, { iss: sa.client_email, scope: "https://www.googleapis.com/auth/cloud-platform https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase https://www.googleapis.com/auth/identitytoolkit", aud: "https://oauth2.googleapis.com/token", iat: agora, exp: agora + 3600 });
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=" + jwt });
  const j = await r.json();
  if (!j.access_token) throw new Error("Google recusou a conta de serviço: " + (j.error_description || j.error || r.status));
  acesso = { t: j.access_token, exp: agora + (j.expires_in || 3600) };
  return acesso.t;
}
const g = async (sa, url, op = {}) => {
  const r = await fetch(url, { ...op, headers: { Authorization: "Bearer " + (await tokenGoogle(sa)), "Content-Type": "application/json", ...(op.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || "HTTP " + r.status);
  return j;
};

// mesma regra do painel: "05 - Nome" → "05"; "Voto em branco" → B; "Voto nulo" → N
const norm = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
function codigo(v) { v = String(v == null ? "" : v).trim(); if (!v) return null; if (/branco/.test(norm(v))) return "B"; if (/nulo/.test(norm(v))) return "N"; const m = v.match(/^(\d{1,3})/); return m ? m[1].padStart(2, "0") : null; }

async function contagem(sa) {
  const base = "https://firestore.googleapis.com/v1/projects/" + sa.project_id + "/databases/(default)/documents/";
  const out = {};
  for (const [tp, col] of Object.entries(COLS)) {
    const c = { envios: 0, validos: 0, brancos: 0, nulos: 0, votos: {}, ultimo: null };
    let pg = "";
    do {
      // só os votos e a hora: os nomes de quem votou não saem daqui
      const j = await g(sa, base + col + "?pageSize=300&mask.fieldPaths=votos&mask.fieldPaths=t" + (pg ? "&pageToken=" + encodeURIComponent(pg) : ""));
      for (const d of j.documents || []) {
        c.envios++;
        const f = d.fields || {}, t = f.t && (f.t.timestampValue || f.t.stringValue);
        if (t && (!c.ultimo || t > c.ultimo)) c.ultimo = t;
        for (const v of ((f.votos && f.votos.arrayValue && f.votos.arrayValue.values) || [])) {
          const k = codigo(v.stringValue);
          if (k == "B") c.brancos++; else if (k == "N") c.nulos++; else if (k) { c.validos++; c.votos[k] = (c.votos[k] || 0) + 1; }
        }
      }
      pg = j.nextPageToken || "";
    } while (pg);
    out[tp] = c;
  }
  return out;
}

const embaralhar = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Para o acesso de leitura: votos sem nome nem hora, fora de ordem, e departamentos embaralhados à parte
// (servem só para contar participação; não dá para ligar um voto a uma pessoa ou departamento)
async function anonimos(sa) {
  const base = "https://firestore.googleapis.com/v1/projects/" + sa.project_id + "/databases/(default)/documents/", out = {};
  for (const [tp, col] of Object.entries(COLS)) {
    const votos = [], deps = [];
    let pg = "";
    do {
      const j = await g(sa, base + col + "?pageSize=300&mask.fieldPaths=votos&mask.fieldPaths=dep" + (pg ? "&pageToken=" + encodeURIComponent(pg) : ""));
      for (const d of j.documents || []) {
        const f = d.fields || {}, vs = (f.votos && f.votos.arrayValue && f.votos.arrayValue.values) || [];
        votos.push([0, 1, 2].map((i) => codigo(vs[i] && vs[i].stringValue)));
        deps.push((f.dep && f.dep.stringValue) || "");
      }
      pg = j.nextPageToken || "";
    } while (pg);
    out[tp] = { votos: embaralhar(votos), deps: embaralhar(deps) };
  }
  return out;
}

async function configurar(sa) {
  const pid = sa.project_id, feito = { regras: false, contas: 0 };
  const rs = await g(sa, "https://firebaserules.googleapis.com/v1/projects/" + pid + "/rulesets", { method: "POST", body: JSON.stringify({ source: { files: [{ name: "firestore.rules", content: REGRAS }] } }) });
  const nome = "projects/" + pid + "/releases/cloud.firestore";
  await g(sa, "https://firebaserules.googleapis.com/v1/" + nome, { method: "PATCH", body: JSON.stringify({ release: { name: nome, rulesetName: rs.name } }) });
  feito.regras = true;
  // contas de e-mail e senha já existentes no Firebase (o login antigo do painel) continuam como administrador
  const us = await g(sa, "https://identitytoolkit.googleapis.com/v1/projects/" + pid + "/accounts:batchGet?maxResults=100");
  const antigas = (us.users || []).filter((u) => (u.providerUserInfo || []).some((p) => p.providerId == "password"));
  // o cadastro do Firebase pode estar aberto: com mais de uma conta não dá para saber qual é a do dono, então não marca nenhuma
  if (antigas.length > 1) { feito.duvida = antigas.map((u) => u.email); return feito; }
  for (const u of antigas) {
    await g(sa, "https://identitytoolkit.googleapis.com/v1/projects/" + pid + "/accounts:update", { method: "POST", body: JSON.stringify({ localId: u.localId, customAttributes: JSON.stringify({ nivel: "admin" }) }) });
    feito.contas++;
  }
  return feito;
}

Deno.serve(async (req) => {
  if (req.method == "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL"), Deno.env.get("SUPABASE_ANON_KEY"), { global: { headers: { Authorization: req.headers.get("Authorization") || "" } } });
    const { data: u } = await sb.auth.getUser();
    if (!u || !u.user) return resp({ erro: "Entre no app de novo." }, 401);
    const { data: nivel } = await sb.rpc("meu_nivel_urna");
    if (!nivel) return resp({ erro: "Sem acesso ao painel da urna." }, 403);
    const corpo = await req.json().catch(() => ({}));
    const bruto = Deno.env.get("FIREBASE_SA");
    if (!bruto) return resp({ erro: "nao_configurado", nivel });
    const sa = JSON.parse(bruto);
    if (corpo.acao == "votos") return resp({ nivel, ...(await anonimos(sa)) });
    if (corpo.acao == "token") {
      if (nivel != "admin") return resp({ nivel }); // leitura não entra no Firebase
      const agora = Math.floor(Date.now() / 1000);
      const t = await assinar(sa, { iss: sa.client_email, sub: sa.client_email, aud: "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit", iat: agora, exp: agora + 3600, uid: "app-" + u.user.id, claims: { nivel } });
      return resp({ token: t, nivel });
    }
    if (corpo.acao == "contagem") return resp({ nivel, ...(await contagem(sa)) });
    if (corpo.acao == "configurar") {
      const { data: papel } = await sb.rpc("meu_acesso");
      if (papel != "admin") return resp({ erro: "Só o administrador do app." }, 403);
      return resp({ ok: true, ...(await configurar(sa)) });
    }
    return resp({ erro: "ação desconhecida" }, 400);
  } catch (e) {
    return resp({ erro: String((e && e.message) || e) }, 500);
  }
});
