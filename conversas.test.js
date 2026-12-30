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
console.log("ok");
