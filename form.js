// Formulários: tipos de campo, desenho do formulário (público e prévia) e exibição de anexos no painel.
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var svg = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var IC = {
    text: svg('<path d="M4 7V5h16v2M9 19h6M12 5v14"/>'),
    textarea: svg('<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>'),
    email: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'),
    tel: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>'),
    number: svg('<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>'),
    date: svg('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    time: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    yesno: svg('<path d="M20 6 9 17l-5-5"/>'),
    radio: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/>'),
    multi: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/>'),
    select: svg('<rect x="3" y="6" width="18" height="12" rx="3"/><path d="m9 11 3 3 3-3"/>'),
    avaliacao: svg('<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>'),
    escala: svg('<path d="M3 17h18M6 17v-4M10 17V9M14 17v-6M18 17V5"/>'),
    foto: svg('<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>'),
    arquivo: svg('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3-3 3 3"/>'),
    consentimento: svg('<path d="M9 12l2 2 4-4"/><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>'),
    titulo: svg('<path d="M6 4v16M18 4v16M6 12h12"/>'),
    paragrafo: svg('<path d="M13 4v16M17 4v16M19 4H9.5a4.5 4.5 0 0 0 0 9H13"/>'),
    imagem: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>'),
    carrossel: svg('<rect x="6" y="5" width="12" height="14" rx="2"/><path d="M2 8v8M22 8v8"/>'),
    divisor: svg('<path d="M3 12h18"/>')
  };
  var TIPOS = {
    text: { n: "Texto curto", g: "Básicos" }, textarea: { n: "Texto longo", g: "Básicos" }, email: { n: "E-mail", g: "Básicos" },
    tel: { n: "Telefone / WhatsApp", g: "Básicos" }, number: { n: "Número", g: "Básicos" }, date: { n: "Data", g: "Básicos" }, time: { n: "Hora", g: "Básicos" },
    yesno: { n: "Sim ou não", g: "Escolhas" }, radio: { n: "Escolha única", g: "Escolhas" }, multi: { n: "Várias escolhas", g: "Escolhas" },
    select: { n: "Lista suspensa", g: "Escolhas" }, avaliacao: { n: "Avaliação (estrelas)", g: "Escolhas" }, escala: { n: "Escala de 0 a 10", g: "Escolhas" },
    foto: { n: "Fotos", g: "Fotos e arquivos" }, arquivo: { n: "Arquivo (PDF ou imagem)", g: "Fotos e arquivos" }, consentimento: { n: "Termo de aceite", g: "Fotos e arquivos" },
    titulo: { n: "Título de seção", g: "Conteúdo (só exibição)", x: 1 }, paragrafo: { n: "Texto informativo", g: "Conteúdo (só exibição)", x: 1 },
    imagem: { n: "Imagem", g: "Conteúdo (só exibição)", x: 1 }, carrossel: { n: "Carrossel de imagens", g: "Conteúdo (só exibição)", x: 1 },
    divisor: { n: "Divisor", g: "Conteúdo (só exibição)", x: 1 }
  };
  var OPCOES = ["radio", "multi", "select"];
  var ehExibicao = function (t) { return !!(TIPOS[t] && TIPOS[t].x); };
  var CFG = function () { return self.CFG || {}; };
  var urlMidia = function (p) { return /^https?:/.test(p) ? p : CFG().url + "/storage/v1/object/public/midia/" + String(p).split("/").map(encodeURIComponent).join("/"); };
  var hoje = function () { return new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  // ---------- Desenho dos campos ----------
  function campo(f, st) {
    var id = "f_" + f.id, rq = f.required ? " required" : "", t = f.type;
    var aj = f.ajuda ? '<p class="aj">' + esc(f.ajuda).replace(/\n/g, "<br>") + "</p>" : "";
    var lb = esc(f.label) + (f.required ? ' <b aria-hidden="true">*</b>' : "");
    var cond = f.cond && f.cond.campo ? ' data-cond="' + esc(f.cond.campo) + '" data-cond-v="' + esc(f.cond.valor || "") + '"' : "";
    var abre = function (grp) { return '<div class="f fx-' + t + '" data-campo="' + esc(f.id) + '"' + cond + ">" + (grp ? '<div class="q" role="group" id="l_' + esc(f.id) + '">' + lb + "</div>" : '<label class="q" for="' + id + '">' + lb + "</label>") + aj; };
    var ph = f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "";
    switch (t) {
      case "titulo": return '<div class="fx-titulo" data-campo="' + esc(f.id) + '"' + cond + "><h2>" + esc(f.label) + "</h2>" + (f.ajuda ? '<p class="mu">' + esc(f.ajuda) + "</p>" : "") + "</div>";
      case "paragrafo": return '<div class="fx-paragrafo" data-campo="' + esc(f.id) + '"' + cond + ">" + esc(f.label).replace(/\n/g, "<br>") + "</div>";
      case "divisor": return '<hr class="fx-divisor" data-campo="' + esc(f.id) + '"' + cond + ">";
      case "imagem": {
        var im = (f.imagens || [])[0];
        return '<figure class="fx-imagem" data-campo="' + esc(f.id) + '"' + cond + ">" + (im ? '<img src="' + esc(urlMidia(im)) + '" alt="' + esc(f.label || "") + '" loading="lazy">' : '<div class="fx-vazio">Imagem</div>') + (f.label ? "<figcaption>" + esc(f.label) + "</figcaption>" : "") + "</figure>";
      }
      case "carrossel": {
        var ims = f.imagens || [];
        if (!ims.length) return '<div class="fx-carrossel" data-campo="' + esc(f.id) + '"' + cond + '><div class="fx-vazio">Carrossel de imagens</div></div>';
        return '<div class="fx-carrossel" data-campo="' + esc(f.id) + '"' + cond + (f.auto ? ' data-auto="1"' : "") + '>' + (f.label ? '<p class="fx-cap">' + esc(f.label) + "</p>" : "") +
          '<div class="fx-trilho">' + ims.map(function (p, i) { return '<div class="fx-slide"><img src="' + esc(urlMidia(p)) + '" alt="Imagem ' + (i + 1) + '" loading="lazy"></div>'; }).join("") + "</div>" +
          (ims.length > 1 ? '<button type="button" class="fx-seta ant" aria-label="Anterior">‹</button><button type="button" class="fx-seta prox" aria-label="Próxima">›</button><div class="fx-pontos">' + ims.map(function (_, i) { return "<i" + (i ? "" : ' class="on"') + "></i>"; }).join("") + "</div>" : "") + "</div>";
      }
      case "textarea": return abre() + '<textarea id="' + id + '" name="' + esc(f.id) + '" rows="4" maxlength="3000"' + ph + rq + "></textarea></div>";
      case "select": return abre() + '<select id="' + id + '" name="' + esc(f.id) + '"' + rq + '><option value="">Selecione</option>' + (f.options || []).map(function (x) { return "<option" + (x == f.padrao ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</select></div>";
      case "yesno": case "radio": case "multi": {
        var op = t == "yesno" ? ["Sim", "Não"] : (f.options || []), tp = t == "multi" ? "checkbox" : "radio";
        return abre(1) + '<div class="op" aria-labelledby="l_' + esc(f.id) + '">' + op.map(function (x) { return '<label><input type="' + tp + '" name="' + esc(f.id) + '" value="' + esc(x) + '"' + (f.required && tp == "radio" ? " required" : "") + (tp == "radio" && x == f.padrao ? " checked" : "") + "><span>" + esc(x) + "</span></label>"; }).join("") + "</div></div>";
      }
      case "avaliacao": {
        var mx = Math.min(Math.max(+f.max || 5, 3), 10), s = "";
        for (var i = 1; i <= mx; i++) s += '<label><input type="radio" name="' + esc(f.id) + '" value="' + i + '"' + (f.required ? " required" : "") + '><span aria-label="' + i + ' de ' + mx + '">★</span></label>';
        return abre(1) + '<div class="fx-estrelas">' + s + "</div></div>";
      }
      case "escala": {
        var a = isFinite(+f.min) ? +f.min : 0, b = isFinite(+f.max) ? +f.max : 10, e = "";
        if (b - a > 10 || b <= a) { a = 0; b = 10; }
        for (var k = a; k <= b; k++) e += '<label><input type="radio" name="' + esc(f.id) + '" value="' + k + '"' + (f.required ? " required" : "") + "><span>" + k + "</span></label>";
        return abre(1) + '<div class="fx-grade" style="--n:' + (b - a + 1) + '">' + e + "</div>" + (f.rotMin || f.rotMax ? '<div class="fx-rot"><span>' + esc(f.rotMin || "") + "</span><span>" + esc(f.rotMax || "") + "</span></div>" : "") + "</div>";
      }
      case "consentimento": return '<div class="f fx-consentimento" data-campo="' + esc(f.id) + '"' + cond + '><label class="fx-aceite"><input type="checkbox" name="' + esc(f.id) + '" value="Aceito"' + rq + "><span>" + esc(f.label) + (f.required ? ' <b aria-hidden="true">*</b>' : "") + "</span></label>" + aj + "</div>";
      case "foto": case "arquivo": {
        var foto = t == "foto", mxa = Math.min(Math.max(+f.max || (foto ? 3 : 1), 1), 10);
        return abre(1) + '<div class="fx-anexo" data-max="' + mxa + '"><input type="file" id="' + id + '" class="fx-arq" accept="' + (foto ? "image/*" : "image/*,application/pdf") + '"' + (mxa > 1 ? " multiple" : "") + ' hidden><div class="fx-miniaturas"></div><button type="button" class="btn sec fx-add">' + IC[t] + "<span>" + (foto ? "Adicionar foto" : "Escolher arquivo") + '</span></button><small class="mu">' + (mxa > 1 ? "Até " + mxa + (foto ? " fotos" : " arquivos") : (foto ? "1 foto" : "1 arquivo")) + "</small></div></div>";
      }
      default: {
        var tps = { text: "text", number: "number", time: "time", tel: "tel", email: "email" }, tipo = tps[t] || "text", extra = "";
        if (t == "number") extra = ' inputmode="decimal" step="any"' + (f.min !== "" && f.min != null ? ' min="' + esc(f.min) + '"' : "") + (f.max !== "" && f.max != null ? ' max="' + esc(f.max) + '"' : "");
        else extra = ' maxlength="300"';
        if (t == "date") return abre() + '<div class="fx-data"><input id="' + id + '" name="' + esc(f.id) + '" type="text" inputmode="numeric" maxlength="40" autocomplete="off" placeholder="dia/mês/ano"' + (f.hoje !== false ? ' value="' + dataBr(hoje()) + '"' : "") + rq + '><span class="fx-cal">' + IC.date + '<input type="date" tabindex="-1" aria-label="Escolher no calendário"></span></div></div>';
        if (/^(cpf|cep)$/i.test(f.id)) extra += ' inputmode="numeric"';
        if (t == "tel") extra += ' inputmode="tel" autocomplete="tel"';
        if (t == "email") extra += ' inputmode="email" autocomplete="email"';
        if (f.id == "nome") extra += ' autocomplete="name"';
        return abre() + '<input id="' + id + '" name="' + esc(f.id) + '" type="' + tipo + '"' + extra + ph + rq + "></div>";
      }
    }
  }

  // ---------- Entrada flexível: aceita de qualquer jeito, guarda de um jeito só e, na dúvida, avisa em vez de adivinhar ----------
  // Telefone, CPF e CEP têm a mesma regra no banco (public.arrumar_dado, em schema.sql): mudou aqui, mude lá.
  var DDD = /^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])/;
  var so = function (v) { return String(v == null ? "" : v).replace(/\D/g, ""); };
  var faltam = function (n) { return n == 1 ? "falta 1 número" : "faltam " + n + " números"; };
  var sobram = function (n) { return n == 1 ? "tem 1 número a mais" : "tem " + n + " números a mais"; };
  function arrumaTel(t) {
    var d = so(t), fora = /^\s*\(?\s*(\+|00)/.test(t);
    if (/^00/.test(d)) d = d.slice(2);
    if (fora && !/^55/.test(d)) {
      if (DDD.test(d) && /^..9\d{8}$/.test(d)) return { erro: "Depois do + vem o código do país. Para número do Brasil, use +55 ou tire o +." };
      return /^[1-9]\d{7,14}$/.test(d) ? { v: "+" + d } : { erro: "Confira o telefone: o número parece incompleto." };
    }
    if (fora || (d.length > 11 && /^55/.test(d))) d = d.slice(2);
    if (d.length > 10 && d[0] == "0") d = d.slice(1);
    if (d.length < 8) return { erro: "O telefone está incompleto. Digite o DDD e o número." };
    if (d.length < 10) return { erro: "Falta o DDD. Digite o DDD antes do número." };
    if (d.length > 11) return { erro: "Confira o telefone: " + sobram(d.length - 11) + "." };
    if (!DDD.test(d)) return { erro: "Confira o DDD: " + d.slice(0, 2) + " não existe." };
    if (/^..(\d)\1+$/.test(d)) return { erro: "Confira o telefone: esse número não existe." };
    if (d.length == 10 && !/^..[2-5]/.test(d)) return { erro: "Falta 1 número no celular. Depois do DDD são 9 números, começando com 9." };
    if (d.length == 11 && d[2] != "9") return { erro: "Confira o telefone: celular começa com 9 depois do DDD." };
    return { v: "(" + d.slice(0, 2) + ") " + d.slice(2, -4) + "-" + d.slice(-4) };
  }
  function arrumaCpf(t) {
    var d = so(t);
    if (d.length < 11) return { erro: "Confira o CPF: " + faltam(11 - d.length) + "." };
    if (d.length > 11) return { erro: "Confira o CPF: " + sobram(d.length - 11) + "." };
    var dv = function (n) { for (var s = 0, i = 0; i < n; i++) s += d[i] * (n + 1 - i); return s * 10 % 11 % 10; };
    if (/^(\d)\1+$/.test(d) || dv(9) != d[9] || dv(10) != d[10]) return { erro: "Esse CPF não existe. Algum número foi digitado errado." };
    return { v: d.replace(/(...)(...)(...)(..)/, "$1.$2.$3-$4") };
  }
  function arrumaCep(t) {
    var d = so(t);
    if (d.length != 8) return { erro: "Confira o CEP: " + (d.length < 8 ? faltam(8 - d.length) : sobram(d.length - 8)) + "." };
    return /^(\d)\1+$/.test(d) ? { erro: "Confira o CEP: esse número não existe." } : { v: d.slice(0, 5) + "-" + d.slice(5) };
  }
  var MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  function arrumaData(t) {
    t = String(t).trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[a-z]{3,}/g, function (p) { var m = MESES.indexOf(p.slice(0, 3)); return m < 0 ? p : " " + (m + 1) + " "; });
    var p = /^\d{8}$/.test(t) ? [t.slice(0, 2), t.slice(2, 4), t.slice(4)] : t.match(/\d+/g) || [];
    if (p.length == 3 && p[0].length == 4) p.reverse();
    if (p.length != 3 || /[a-z]{3,}/.test(t)) return { erro: "Digite a data com dia, mês e ano." };
    if (p[2].length != 4) return { erro: "Escreva o ano com 4 números." };
    var d = +p[0], m = +p[1], a = +p[2], x = new Date(a, m - 1, d);
    if (a < 1900 || a > 2100) return { erro: "Confira o ano da data." };
    if (x.getMonth() != m - 1 || x.getDate() != d) return { erro: "Essa data não existe. A ordem é dia, mês e ano." };
    return { v: a + "-" + ("0" + m).slice(-2) + "-" + ("0" + d).slice(-2) };
  }
  // CPF e CEP são campos de texto comuns: reconhece pelo nome da pergunta
  function regra(q) {
    if (q.type == "tel") return arrumaTel;
    if (q.type == "date") return arrumaData;
    var m = q.type == "text" && /^(cpf|cep)\b/i.exec(/^(cpf|cep)$/i.test(q.id) ? q.id : q.label || "");
    return m ? (m[1].toLowerCase() == "cpf" ? arrumaCpf : arrumaCep) : null;
  }
  var EXEMPLO = [[arrumaTel, "(89) 99999-9999"], [arrumaData, "25/12/1990"], [arrumaCpf, "123.456.789-09"], [arrumaCep, "64685-000"]];
  function arruma(q, v) {
    var f = regra(q), r = f && v ? f(v) : { v: v };
    if (r.erro) r.erro += " Exemplo: " + EXEMPLO.filter(function (x) { return x[0] == f; })[0][1] + ".";
    return r;
  }
  // Confere um campo preenchido: { v: valor organizado } ou { erro: mensagem }
  function confere(fm, q, w) {
    var v = valorDe(fm, q.id), el = w.querySelector("[name]"), esc_ = q.type == "yesno" || q.type == "avaliacao" || q.type == "escala" || OPCOES.indexOf(q.type) >= 0;
    if (Array.isArray(v)) {
      if (q.required && !v.length) return { erro: q.type == "consentimento" ? "É preciso aceitar “" + q.label + "”." : "Escolha ao menos uma opção em “" + q.label + "”." };
      return { v: q.type == "consentimento" ? (v.length ? "Aceito" : "") : v };
    }
    v = String(v || "").trim();
    if (el && el.validity && el.validity.badInput) return { erro: q.type == "time" ? "Complete o horário. Exemplo: 19:30." : "Digite só números. Exemplo: 25." };
    if (q.required && v === "") return { erro: (esc_ ? "Responda “" : "Preencha “") + q.label + "”." };
    if (v && q.type == "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return { erro: "Confira o e-mail. Exemplo: nome@gmail.com." };
    if (v !== "" && (q.type == "number" || q.type == "avaliacao" || q.type == "escala")) {
      v = Number(v.replace(",", "."));
      if (q.type == "number" && el && el.validity && (el.validity.rangeUnderflow || el.validity.rangeOverflow)) return { erro: "Digite um número " + (el.min !== "" && el.max !== "" ? "de " + el.min + " a " + el.max : el.min !== "" ? "a partir de " + el.min : "até " + el.max) + "." };
      return { v: v };
    }
    return arruma(q, v);
  }
  var dataBr = function (iso) { return iso.split("-").reverse().join("/"); };
  function erroNoCampo(w, txt) {
    var p = w.querySelector(".fx-erro"), el = w.querySelector("input,select,textarea");
    if (!p && !txt) return;
    if (!p) { p = document.createElement("p"); p.className = "fx-erro"; p.id = "er_" + w.dataset.campo; p.setAttribute("role", "alert"); w.appendChild(p); }
    p.textContent = txt; p.hidden = !txt;
    if (el) { el.setAttribute("aria-invalid", txt ? "true" : "false"); el.setAttribute("aria-describedby", p.id); }
  }
  // Ao sair do campo: mostra o dado já organizado ou diz, ali mesmo, o que falta
  function aoSair(fm, fields) {
    var apertado = false;
    fm.addEventListener("pointerdown", function () { apertado = true; });
    ["pointerup", "pointercancel"].forEach(function (n) { document.addEventListener(n, function () { apertado = false; }); });
    fields.forEach(function (q) {
      var w = fm.querySelector('[data-campo="' + q.id + '"]'); if (!w || ehExibicao(q.type)) return;
      if (q.type == "foto" || q.type == "arquivo") return;
      var el = w.querySelector("[name]"), cal = w.querySelector(".fx-cal input");
      // espera o toque terminar: a mensagem empurra a tela e o dedo erraria o próximo botão
      var mostra = function () {
        if (apertado) return setTimeout(mostra, 60);
        if (!document.body.contains(w) || w.contains(document.activeElement) || w.hidden) return;
        erroNoCampo(w, confere(fm, q, w).erro || "");
      };
      w.addEventListener("focusout", function (e) {
        if (w.contains(e.relatedTarget) || !document.hasFocus()) return;
        if (regra(q)) { var r = arruma(q, el.value.trim()); if (r.v) el.value = q.type == "date" ? dataBr(r.v) : r.v; }
        setTimeout(mostra, 150);
      });
      w.addEventListener("input", function (e) {
        erroNoCampo(w, "");
        if (q.type == "date" && e.target == el && e.inputType == "insertText" && /^\d\d(\/\d\d)?$/.test(el.value)) el.value += "/";
      });
      if (!cal) return;
      cal.addEventListener("click", function () { var r = arruma(q, el.value); if (r.v) cal.value = r.v; try { cal.showPicker(); } catch (e) {} });
      cal.addEventListener("change", function () { if (cal.value) { el.value = dataBr(cal.value); erroNoCampo(w, ""); } });
    });
  }

  // ---------- Interações (condições, estrelas, anexos, carrossel) ----------
  function valorDe(fm, nome) {
    var els = fm.querySelectorAll('[name="' + CSS.escape(nome) + '"]');
    if (!els.length) return null;
    var el = els[0];
    if (el.type == "checkbox") { var v = []; els.forEach(function (x) { if (x.checked) v.push(x.value); }); return v; }
    if (el.type == "radio") { var r = ""; els.forEach(function (x) { if (x.checked) r = x.value; }); return r; }
    return el.value;
  }
  function condicoes(fm) {
    fm.querySelectorAll("[data-cond]").forEach(function (w) {
      var pai = fm.querySelector('[data-campo="' + CSS.escape(w.dataset.cond) + '"]');
      var v = pai && !pai.hidden ? valorDe(fm, w.dataset.cond) : null, alvo = w.dataset.condV;
      var mostra = v != null && (Array.isArray(v) ? (alvo ? v.indexOf(alvo) >= 0 : v.length > 0) : (alvo ? v == alvo : v !== ""));
      if (w.hidden === !mostra) return;
      w.hidden = !mostra;
      w.querySelectorAll("input,select,textarea").forEach(function (x) { x.disabled = !mostra; });
      if (mostra) w.classList.add("fx-surge");
    });
  }
  function estrelas(fm) {
    fm.querySelectorAll(".fx-estrelas").forEach(function (g) {
      var on = 0; g.querySelectorAll("input").forEach(function (x) { if (x.checked) on = +x.value; });
      g.querySelectorAll("label").forEach(function (l, i) { l.classList.toggle("on", i < on); });
    });
  }
  function anexos(fm, arquivos) {
    fm.querySelectorAll(".fx-anexo").forEach(function (box) {
      var inp = box.querySelector(".fx-arq"), nome = box.closest("[data-campo]").dataset.campo, mx = +box.dataset.max, lista = arquivos[nome] = arquivos[nome] || [];
      var desenha = function () {
        box.querySelector(".fx-miniaturas").innerHTML = lista.map(function (a, i) {
          return '<div class="fx-mini">' + (a.url ? '<img src="' + a.url + '" alt="">' : '<span class="fx-pdf">PDF</span><small>' + esc(a.file.name) + "</small>") + '<button type="button" data-rm="' + i + '" aria-label="Remover">✕</button></div>';
        }).join("");
        box.querySelector(".fx-add").hidden = lista.length >= mx;
      };
      box.querySelector(".fx-add").onclick = function () { inp.click(); };
      inp.onchange = function () {
        Array.prototype.slice.call(inp.files).forEach(function (file) {
          if (lista.length >= mx) return;
          if (file.size > 25 * 1024 * 1024) return alert("Arquivo grande demais (máximo 25 MB).");
          lista.push({ file: file, url: /^image\//.test(file.type) ? URL.createObjectURL(file) : "" });
        });
        inp.value = ""; desenha();
      };
      box.addEventListener("click", function (e) {
        var b = e.target.closest("[data-rm]"); if (!b) return;
        var it = lista.splice(+b.dataset.rm, 1)[0]; if (it && it.url) URL.revokeObjectURL(it.url); desenha();
      });
      desenha();
    });
  }
  function carrosseis(raiz) {
    raiz.querySelectorAll(".fx-carrossel").forEach(function (c) {
      var tr = c.querySelector(".fx-trilho"); if (!tr) return;
      var pts = c.querySelectorAll(".fx-pontos i"), n = tr.children.length;
      var atual = function () { return Math.round(tr.scrollLeft / tr.clientWidth); };
      var ir = function (i) { tr.scrollTo({ left: ((i + n) % n) * tr.clientWidth, behavior: "smooth" }); };
      tr.addEventListener("scroll", function () { var i = atual(); pts.forEach(function (p, k) { p.classList.toggle("on", k == i); }); }, { passive: true });
      var a = c.querySelector(".ant"), p = c.querySelector(".prox");
      if (a) a.onclick = function () { ir(atual() - 1); };
      if (p) p.onclick = function () { ir(atual() + 1); };
      if (c.dataset.auto && n > 1) {
        var tm = setInterval(function () { if (!document.body.contains(c)) return clearInterval(tm); if (!c.matches(":hover")) ir(atual() + 1); }, 4500);
        tr.addEventListener("touchstart", function () { clearInterval(tm); }, { passive: true, once: true });
      }
    });
  }

  // Reduz fotos grandes antes de enviar (mais rápido no celular)
  function comprimir(file) {
    return new Promise(function (ok) {
      if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type) && !/\.(heic|heif)$/i.test(file.name)) return ok(file);
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var m = 1600, w = img.naturalWidth, h = img.naturalHeight, r = Math.min(1, m / Math.max(w, h));
        var cv = document.createElement("canvas"); cv.width = Math.round(w * r); cv.height = Math.round(h * r);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
        cv.toBlob(function (b) { ok(b && b.size < file.size ? new File([b], "foto.jpg", { type: "image/jpeg" }) : file); }, "image/jpeg", 0.82);
      };
      img.onerror = function () { URL.revokeObjectURL(u); ok(file); };
      img.src = u;
    });
  }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); }

  // ---------- Formulário completo ----------
  function render(raiz, form, op) {
    op = op || {};
    var fields = (form.fields || []).filter(function (q) { return q && /^[A-Za-z0-9_]{1,40}$/.test(q.id) && TIPOS[q.type]; });
    var cfg = form.config || {}, arquivos = {};
    var capa = cfg.capa ? '<img class="fx-capa" src="' + esc(urlMidia(cfg.capa)) + '" alt="">' : "";
    raiz.innerHTML = capa + "<h1>" + esc(form.title) + "</h1>" + (form.subtitle ? '<p class="mu fx-sub">' + esc(form.subtitle).replace(/\n/g, "<br>") + "</p>" : "") +
      '<form class="fx-form" novalidate>' + fields.map(function (q) { return campo(q, op); }).join("") +
      '<input class="hp" name="campo_extra" tabindex="-1" autocomplete="off" aria-hidden="true"><button class="btn fx-enviar">' + esc(cfg.botao || "Enviar") + '</button><p class="msg" role="alert"></p></form>';
    var fm = raiz.querySelector("form"), er = fm.querySelector(".msg"), bt = fm.querySelector(".fx-enviar");
    var atualiza = function () { condicoes(fm); estrelas(fm); };
    fm.addEventListener("change", atualiza); fm.addEventListener("input", atualiza);
    anexos(fm, arquivos); aoSair(fm, fields); carrosseis(raiz); atualiza();

    fm.onsubmit = async function (e) {
      e.preventDefault(); er.textContent = "";
      if (fm.campo_extra.value) return op.enviado && op.enviado();
      var data = {}, labels = {};
      for (var i = 0; i < fields.length; i++) {
        var q = fields[i], w = fm.querySelector('[data-campo="' + q.id + '"]');
        if (ehExibicao(q.type) || !w || w.hidden) continue;
        var v;
        if (q.type == "foto" || q.type == "arquivo") {
          v = arquivos[q.id] || [];
          if (q.required && !v.length) { er.textContent = "Adicione " + (q.type == "foto" ? "uma foto" : "um arquivo") + " em “" + q.label + "”."; w.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
        } else {
          var c = confere(fm, q, w);
          if (c.erro) return falha(w, c.erro);
          v = c.v;
        }
        data[q.id] = v; labels[q.id] = q.label;
      }
      if (op.previa) { er.className = "msg ok"; er.textContent = "Tudo certo! Na prévia nada é enviado."; return; }
      bt.disabled = true;
      try {
        var total = 0, feitos = 0;
        Object.keys(data).forEach(function (k) { if (Array.isArray(data[k]) && data[k][0] && data[k][0].file) total += data[k].length; });
        for (var k in data) {
          if (!(Array.isArray(data[k]) && data[k][0] && data[k][0].file)) continue;
          var caminhos = [];
          for (var j = 0; j < data[k].length; j++) {
            bt.textContent = "Enviando arquivos " + (++feitos) + "/" + total + "…";
            var arq = await comprimir(data[k][j].file);
            var ext = arq.type == "application/pdf" ? "pdf" : arq.type == "image/png" ? "png" : arq.type == "image/webp" ? "webp" : arq.type == "image/gif" ? "gif" : "jpg";
            caminhos.push(await op.enviarArquivo(form.slug + "/" + uuid() + "." + ext, arq));
          }
          data[k] = caminhos;
        }
        bt.textContent = "Enviando…";
        await op.salvar({ form_slug: form.slug, data: data, labels: labels });
        op.enviado && op.enviado();
      } catch (x) {
        var wx = x.campo && fm.querySelector('[data-campo="' + CSS.escape(x.campo) + '"]'); // o servidor recusou um dado
        if (wx) falha(wx, x.message); else er.textContent = "Não foi possível enviar agora. Confira a internet e tente de novo.";
        bt.disabled = false; bt.textContent = cfg.botao || "Enviar";
      }
    };
    function falha(w, txt) { erroNoCampo(w, txt); var el = w.querySelector("input,select,textarea"); if (el && el.focus) el.focus(); w.scrollIntoView({ behavior: "smooth", block: "center" }); }
    return fm;
  }

  // ---------- Página pública ----------
  async function publico() {
    var app = document.getElementById("app"); if (!app) return;
    var ano = document.getElementById("ano"); if (ano) ano.textContent = new Date().getFullYear();
    if (typeof self.CFG == "undefined") { app.innerHTML = "<h1>Falta um passo</h1><p class='mu'>Arquivo config.js não encontrado.</p>"; return; }
    var url = CFG().url, key = CFG().key, H = { apikey: key, "Content-Type": "application/json" };
    if (!/^sb_/.test(key)) H.Authorization = "Bearer " + key;
    if (/SEU-PROJETO/.test(url)) { app.innerHTML = "<h1>Falta um passo</h1><p class='mu'>Preencha o arquivo config.js com os dados do Supabase.</p>"; return; }
    var api = async function (p, o) {
      o = o || {}; var ac = new AbortController(), tm = setTimeout(function () { ac.abort(); }, 30000);
      try { var r = await fetch(url + "/rest/v1/" + p, Object.assign({ headers: H, signal: ac.signal }, o)); if (!r.ok) { var de = await r.json().catch(function () { return {}; }), er = new Error(r.status); if (de.code == "22023") { er.campo = de.hint; er.message = de.message; } throw er; } var t = await r.text(); return t ? JSON.parse(t) : null; }
      finally { clearTimeout(tm); }
    };
    var slug = new URLSearchParams(location.search).get("f");
    try {
      if (!slug) {
        var l = (await api("forms?select=slug,title,subtitle,ativo&order=title")).filter(function (f) { return f.ativo !== false; });
        app.innerHTML = "<h1>Escolha o formulário</h1><p class='mu'>Toque no formulário que você quer preencher.</p><div class='lista'>" + l.map(function (f) { return '<a class="item" href="?f=' + encodeURIComponent(f.slug) + '"><strong>' + esc(f.title) + "</strong><span>" + esc(f.subtitle) + "</span></a>"; }).join("") + "</div>";
        return;
      }
      var f = (await api("forms?slug=eq." + encodeURIComponent(slug) + "&select=*"))[0];
      if (!f) { app.innerHTML = "<h1>Formulário não encontrado</h1><p class='mu'>Confira o link ou peça um novo à liderança.</p>"; return; }
      document.title = f.title + ((self.IGREJA || {}).ministerio ? " – " + IGREJA.ministerio : "");
      if (f.ativo === false) { app.innerHTML = "<h1>" + esc(f.title) + "</h1><p class='mu'>Este formulário não está recebendo respostas no momento.</p>"; return; }
      var ok = function () {
        app.innerHTML = '<div class="ok fx-surge"><img src="marca.png" alt=""><h1>Recebido!</h1><p>' + esc(f.success) + '</p><button class="btn" id="again">Enviar outro</button></div>';
        document.getElementById("again").onclick = function () { location.reload(); };
        app.scrollIntoView({ behavior: "smooth", block: "start" });
      };
      render(app, f, {
        enviado: ok,
        salvar: function (corpo) { return api("responses", { method: "POST", headers: Object.assign({}, H, { Prefer: "return=minimal" }), body: JSON.stringify(corpo) }); },
        enviarArquivo: async function (caminho, arq) {
          var h = { apikey: key, "Content-Type": arq.type || "application/octet-stream", "x-upsert": "false" };
          if (!/^sb_/.test(key)) h.Authorization = "Bearer " + key;
          var r = await fetch(url + "/storage/v1/object/anexos/" + caminho, { method: "POST", headers: h, body: arq });
          if (!r.ok) throw new Error("upload " + r.status);
          return caminho;
        }
      });
    } catch (x) { app.innerHTML = "<h1>Não conseguimos abrir agora</h1><p class='mu'>Confira sua internet e atualize a página.</p>"; }
  }

  // ---------- Painel: mostrar respostas com fotos, arquivos e estrelas ----------
  var FX = {
    tipos: TIPOS, icones: IC, opcoes: OPCOES, ehExibicao: ehExibicao, urlMidia: urlMidia, render: render, esc: esc, arruma: arruma, erroNoCampo: erroNoCampo,
    campos: function (fs) { return (fs || []).filter(function (q) { return !ehExibicao(q.type); }); },
    titulares: function (fs) { return (fs || []).filter(function (q) { return !ehExibicao(q.type) && ["foto", "arquivo", "consentimento"].indexOf(q.type) < 0; }); },
    html: function (tipo, v) {
      if ((tipo == "foto" || tipo == "arquivo") && Array.isArray(v)) {
        if (!v.length) return "";
        return '<div class="fx-galeria">' + v.map(function (p) { return /\.pdf$/i.test(p) ? '<a class="fx-doc" data-anexo-link="' + esc(p) + '" target="_blank" rel="noopener">PDF</a>' : '<a data-anexo-link="' + esc(p) + '" target="_blank" rel="noopener"><img data-anexo="' + esc(p) + '" alt="Anexo"></a>'; }).join("") + "</div>";
      }
      if (tipo == "avaliacao" && v !== "" && v != null) return '<span class="fx-nota">' + "★".repeat(Math.max(0, Math.min(10, +v))) + "</span> " + esc(v);
      return "";
    },
    iniciar: function (sb) {
      if (FX._ok) return; FX._ok = true;
      var cache = {}, fila = new Set(), tm = null;
      var aplica = function () {
        document.querySelectorAll("[data-anexo]:not([src]),[data-anexo-link]:not([href])").forEach(function (el) {
          var p = el.dataset.anexo || el.dataset.anexoLink, u = cache[p];
          if (u) { if (el.dataset.anexo) el.src = u; else el.href = u; } else fila.add(p);
        });
        if (fila.size && !tm) tm = setTimeout(busca, 30);
      };
      var busca = async function () {
        var ps = Array.from(fila); fila.clear(); tm = null;
        try {
          var r = await sb.storage.from("anexos").createSignedUrls(ps, 3600);
          (r.data || []).forEach(function (x) { if (x.signedUrl) cache[x.path] = x.signedUrl; });
          ps.forEach(function (p) { if (!cache[p]) cache[p] = "data:,"; });
          aplica();
        } catch (e) {}
      };
      new MutationObserver(aplica).observe(document.body, { childList: true, subtree: true });
      aplica();
    }
  };
  self.FX = FX;
  if (document.getElementById("app")) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", publico); else publico();
  }
})();
