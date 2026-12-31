// node conversas.test.js
const assert = require("assert");
global.self = {};
require("./conversas.js");
const t = self.Conversas._t, eq = assert.strictEqual;
eq(t.fone("5589994207765"), "(89) 99420-7765"); eq(t.fone("558981308478"), "(89) 8130-8478"); eq(t.fone("351912345678"), "+351912345678");
eq(t.rico("<img src=x onerror=1>"), "&lt;img src=x onerror=1&gt;");
eq(t.rico('https://a.com/"onclick=1'), '<a href="https://a.com/&quot;onclick=1" target="_blank" rel="noopener">https://a.com/&quot;onclick=1</a>');
eq(t.rico("veja https://a.com/x_y_z."), 'veja <a href="https://a.com/x_y_z" target="_blank" rel="noopener">https://a.com/x_y_z</a>.');
eq(t.rico("*oi* e _em teste._"), "<strong>oi</strong> e <em>em teste.</em>"); eq(t.rico("2*3*4 nome_do_arquivo"), "2*3*4 nome_do_arquivo");
const img = { midia: { tipo: "image/jpeg" }, texto: "(a pessoa enviou uma imagem) deu esse erro" };
eq(t.legenda(img), "deu esse erro"); eq(t.resumo(img), "📷 Foto: deu esse erro"); eq(t.resumo({ midia: { tipo: "audio/ogg; codecs=opus" }, texto: "(a equipe enviou um áudio)" }), "🎤 Áudio");
eq(t.legenda({ texto: "(a pessoa enviou uma imagem) texto normal" }), "(a pessoa enviou uma imagem) texto normal");
const a = new Date(2026, 11, 30, 0, 10); eq(t.quando(new Date(2026, 11, 29, 23, 50), a), "Ontem"); eq(t.quando(a, a), "Hoje");
const n = Date.parse("2026-12-30T20:00:00Z"); eq(t.aberta("2026-12-29T20:30:00Z", n), true); eq(t.aberta("2026-12-29T20:02:00Z", n), false); eq(t.aberta(null, n), false);
eq(t.resumo({ midia: { tipo: "image/webp" }, texto: "(a pessoa enviou uma figurinha)" }), "😊 Figurinha");
const eq2 = [{ nome: "Oseias Rodrigues" }, { nome: "Patricia Leal" }, { nome: "Maria Delzuite" }, { nome: "Mariana Carvalho" }], pr = x => (t.parece(x, eq2) || {}).nome;
eq(pr("Oseiasr"), "Oseias Rodrigues"); eq(pr("Patrícia Leal"), "Patricia Leal"); eq(pr("Mariana Carvalho"), "Mariana Carvalho"); eq(pr("João"), undefined); eq(pr("🙏"), undefined); eq(pr("Ma"), undefined);
for (const x of ["(89) 98130-8478", "089981308478", "+55 89 98130-8478", "5589981308478"]) eq(t.numero(x), "5589981308478");
eq(t.numero("89 8130-8478"), "558981308478"); eq(t.numero("98130-8478"), null); eq(t.numero("+351 912 345 678"), "351912345678"); eq(t.numero("Maria"), null); eq(t.numero("55 98130-8478"), "5555981308478"); // DDD 55
const cv = [{ nome: "Oseias", telefone: "558981005316" }], cd = [{ nome: "Oséias R", telefone: "5589981005316" }, { nome: "Ana Lima", telefone: "5589981110000" }, { nome: "Ana Lima", telefone: "5589981110000" }];
let q = t.achar("ana", cv, cd); eq(q.contatos.length, 1); eq(q.numero, null); // cadastro repetido aparece uma vez
q = t.achar("oséias", cv, cd); eq(q.conversas.length, 1); eq(q.contatos.length, 0); // com e sem o 9 é a mesma pessoa
eq(t.achar("89 98100-5316", cv, cd).conversas.length, 1); eq(t.achar("89 98111-0000", cv, cd).contatos.length, 1); eq(t.achar("89 98222-0000", cv, cd).numero, "5589982220000"); eq(t.achar("81110", cv, cd).contatos.length, 1); eq(t.achar("zz", cv, cd).numero, null);
const cv1 = new URL(t.convite("5589981110000", " Ana Lima")); eq(cv1.pathname, "/5589981110000"); eq(cv1.searchParams.get("text"), 'Oi, Ana! Para falar com a gente, toque no link e envie o "Oi" que já vai escrito: https://wa.me/5589994207765?text=Oi');
eq(new URL(t.convite("5589981110000", "🙏")).searchParams.get("text").slice(0, 8), "Oi! Para");
console.log("ok");
