// node entrada.test.js
const assert = require("assert");
global.self = {}; global.document = { getElementById: () => null };
require("./form.js");
const a = (q, v) => self.FX.arruma(q, v), tel = { type: "tel", id: "t" }, cpf = { type: "text", id: "cpf" }, cep = { type: "text", id: "x", label: "CEP" }, data = { type: "date", id: "d" };
const vira = (q, certo, l) => l.forEach(x => assert.deepStrictEqual(a(q, x), { v: certo }, x));
const avisa = (q, l) => l.forEach(x => assert(a(q, x).erro, "devia avisar: " + x + " → " + JSON.stringify(a(q, x))));
vira(tel, "(11) 98765-4321", ["11987654321", "(11) 98765-4321", "+55 11 98765 4321", "5511987654321", "011 98765-4321", "0055 11 98765.4321", "(+55) (11) 987654321", " 11 9 8765 4321 ", "+55 (011) 98765-4321"]);
vira(tel, "(89) 3422-1234", ["8934221234", "+55 89 3422-1234", "558934221234", "08934221234"]);
vira(tel, "(55) 99123-4567", ["55991234567", "+55 55 99123-4567"]); // DDD 55 não é o código do Brasil
vira(tel, "+351912345678", ["+351 912 345 678", "00351912345678"]);
avisa(tel, ["1198765432", "987654321", "87654321", "119876543210", "899947402806", "0000000000", "89999999999", "20987654321", "11887654321", "+55 11 9876 432", "+11987654321", "abc", "+55"]);
vira(cpf, "529.982.247-25", ["52998224725", "529.982.247-25", "529 982 247 25", "529982247_25"]);
avisa(cpf, ["5299822472", "52998224724", "11111111111", "529982247255", "não sei"]);
vira(cep, "64685-000", ["64685000", "64.685-000", "64685 000"]);
avisa(cep, ["6468500", "646850000", "00000000"]);
vira(data, "1990-12-25", ["25/12/1990", "25121990", "25-12-1990", "25.12.1990", "25 12 1990", "1990-12-25", "25 de dezembro de 1990", "25 dez 1990", "25//12/1990"]);
vira(data, "1990-03-01", ["1/3/1990", "1º de março de 1990", "01031990"]);
avisa(data, ["25/12", "25/12/90", "31/02/1990", "12/25/1990", "1031990", "25/12/2990", "ontem", "10 de xpto de 1990"]);
assert.deepStrictEqual(a({ type: "text", id: "nome", label: "Nome" }, "x"), { v: "x" });
assert.deepStrictEqual(a(tel, ""), { v: "" });
console.log("ok");
