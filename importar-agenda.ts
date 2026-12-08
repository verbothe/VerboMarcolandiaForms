// Edge Function "importar-agenda": lê imagens/PDFs de agenda com o Gemini e devolve os eventos
// encontrados para a tela de conferência do app. Não grava nada no banco: quem grava é o app,
// depois que a Diretoria confere e confirma.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });
const IGREJAS: Record<string, string> = {
  marcolandia: "Verbo da Vida Marcolândia",
  ministerio: "Ministério Verbo da Vida (Campina Grande)",
  petrolina: "Verbo da Vida Petrolina",
  araripina: "Verbo da Vida Araripina",
};
const MODELOS = ["gemini-2.5-flash", "gemini-flash-latest", "gemini-2.0-flash"];
const TIPOS = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"];

const esquema = {
  type: "OBJECT",
  properties: {
    eventos: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          titulo: { type: "STRING" },
          data: { type: "STRING", description: "AAAA-MM-DD" },
          hora: { type: "STRING", nullable: true, description: "HH:MM 24h" },
          data_fim: { type: "STRING", nullable: true, description: "AAAA-MM-DD se durar mais de um dia" },
          hora_fim: { type: "STRING", nullable: true },
          local: { type: "STRING", nullable: true },
          descricao: { type: "STRING", nullable: true },
          conjunto: { type: "BOOLEAN", description: "true se for evento para todas as igrejas / em conjunto / geral do ministério" },
        },
        required: ["titulo", "data", "conjunto"],
      },
    },
    observacao: { type: "STRING", nullable: true },
  },
  required: ["eventos"],
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erro: "Método não permitido" }, 405);
  try {
    const auth = req.headers.get("Authorization") || "";
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: papel } = await sb.rpc("meu_acesso");
    if (papel !== "admin" && papel !== "diretoria") return json({ erro: "Só a Diretoria pode importar agendas." }, 403);

    const chave = Deno.env.get("GEMINI_API_KEY");
    if (!chave) return json({ erro: "A chave do Gemini não está cadastrada no Supabase (GEMINI_API_KEY)." }, 500);

    const corpo = await req.json();
    const igreja = String(corpo.igreja || "");
    if (!IGREJAS[igreja]) return json({ erro: "Igreja inválida." }, 400);
    const arquivos = Array.isArray(corpo.arquivos) ? corpo.arquivos.slice(0, 12) : [];
    if (!arquivos.length) return json({ erro: "Envie pelo menos um arquivo." }, 400);
    let total = 0;
    for (const a of arquivos) {
      if (!TIPOS.includes(a.tipo) || typeof a.base64 !== "string") return json({ erro: "Formato não aceito. Use foto (JPG/PNG) ou PDF." }, 400);
      total += a.base64.length * 0.75;
    }
    if (total > 15 * 1024 * 1024) return json({ erro: "Arquivos grandes demais. Envie até 15 MB por vez." }, 413);

    const hoje = new Date().toISOString().slice(0, 10);
    const instrucao =
      `Você extrai eventos de agendas de igreja. A agenda enviada é da igreja: ${IGREJAS[igreja]}. Hoje é ${hoje}.\n` +
      `Leia todas as imagens/páginas e liste TODOS os eventos com data. Regras:\n` +
      `- Datas no formato AAAA-MM-DD. Se o ano não aparecer, use o ano mais provável a partir de hoje (eventos de meses já passados neste ano provavelmente são do próximo ano, a não ser que a agenda indique o ano).\n` +
      `- Eventos de vários dias: data = primeiro dia, data_fim = último dia.\n` +
      `- Horário em HH:MM (24h) só se estiver escrito; senão null.\n` +
      `- conjunto = true quando o texto indicar que é para todas as igrejas, igrejas da região, evento geral, nacional, regional, "em conjunto", convenção, congresso geral, ou que outras igrejas participam. Senão false.\n` +
      `- Título curto e fiel ao texto, sem emojis. Local só se aparecer.\n` +
      `- Não invente eventos. Ignore textos que não sejam eventos (versículos, slogans, contatos).\n` +
      `- Se algo estiver ilegível, explique em "observacao".`;

    const partes: unknown[] = [{ text: instrucao }];
    for (const a of arquivos) partes.push({ inline_data: { mime_type: a.tipo, data: a.base64 } });

    let ultimoErro = "";
    for (const modelo of MODELOS) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": chave },
        body: JSON.stringify({ contents: [{ role: "user", parts: partes }], generationConfig: { temperature: 0.1, responseMimeType: "application/json", responseSchema: esquema } }),
      });
      if (!r.ok) {
        ultimoErro = `${r.status} ${(await r.text()).slice(0, 300)}`;
        if (r.status === 404 || r.status === 400 && /model/i.test(ultimoErro)) continue;
        if (r.status === 429) return json({ erro: "O limite gratuito do Gemini foi atingido agora. Tente de novo em alguns minutos." }, 429);
        if (r.status === 403 || r.status === 401) return json({ erro: "A chave do Gemini foi recusada. Confira a chave cadastrada no Supabase." }, 502);
        continue;
      }
      const d = await r.json();
      const texto = d?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
      let saida: { eventos?: unknown[]; observacao?: string } = {};
      try { saida = JSON.parse(texto); } catch { return json({ erro: "Não foi possível entender a resposta da IA. Tente uma foto mais nítida." }, 502); }
      const ok = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
      const hora = (s: unknown) => (typeof s === "string" && /^\d{1,2}:\d{2}$/.test(s) ? s.padStart(5, "0") : null);
      const eventos = (saida.eventos || [])
        .map((e: any) => ({
          titulo: String(e.titulo || "").trim().slice(0, 160),
          data: ok(e.data) ? e.data : null,
          hora: hora(e.hora),
          data_fim: ok(e.data_fim) && e.data_fim > e.data ? e.data_fim : null,
          hora_fim: hora(e.hora_fim),
          local: String(e.local || "").trim().slice(0, 160),
          descricao: String(e.descricao || "").trim().slice(0, 2000),
          conjunto: !!e.conjunto,
        }))
        .filter((e: { titulo: string; data: string | null }) => e.titulo && e.data)
        .sort((a: { data: string }, b: { data: string }) => (a.data < b.data ? -1 : 1));
      return json({ eventos, observacao: saida.observacao || null, modelo });
    }
    console.error("gemini", ultimoErro);
    return json({ erro: "A IA não respondeu. Tente de novo em instantes." }, 502);
  } catch (e) {
    console.error(e);
    return json({ erro: "Erro ao processar os arquivos." }, 500);
  }
});
