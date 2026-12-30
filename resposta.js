// Resposta na hora, para o app e os formulários públicos: todo botão que fala com o servidor mostra que está
// trabalhando e não aceita segundo toque; espera acima de 10 s mostra o tempo real e deixa parar.
(function () {
  "use strict";
  var AVISO = 10000, fetchDeVerdade = self.fetch.bind(self), dono = null, vivos = [], barra = null, relogio = null;
  var FORA = "nav,.mn-sem,.mn-lido,[data-pds]"; // abas e ações otimistas: a tela já muda na hora

  // Segundo toque no botão ocupado não faz nada (dedo, mouse ou teclado)
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("button");
    if (b && b.getAttribute("aria-busy") == "true") { e.preventDefault(); e.stopImmediatePropagation(); return; }
    var d = dono = { b: b && !b.closest(FORA) ? b : null, n: 0 };
    setTimeout(function () { if (dono === d) dono = null; }, 300); // só conta depois de um confirm(), que segura a página
  }, true);
  document.addEventListener("change", function () { var d = dono = { b: null, n: 0 }; setTimeout(function () { if (dono === d) dono = null; }, 300); }, true);

  function ocupa(d) { d.n++; clearTimeout(d.t); if (d.b) d.b.setAttribute("aria-busy", "true"); }
  function solta(d) {
    if (--d.n) return;
    // pequena folga: muitos botões fazem um pedido logo depois do outro
    d.fim = Date.now(); d.t = setTimeout(function () { if (d.b) d.b.removeAttribute("aria-busy"); if (ultimo === d) ultimo = null; }, 80);
  }
  var ultimo = null;

  self.fetch = function (alvo, op) {
    var d = dono || (ultimo && (ultimo.n || Date.now() - ultimo.fim < 80) ? ultimo : null);
    if (!d && performance.now() < 3000) d = { b: null, n: 0 }; // abertura do app: a pessoa também está esperando
    if (!d) return fetchDeVerdade(alvo, op);
    ultimo = d; ocupa(d); op = Object.assign({}, op);
    var url = String((alvo && alvo.url) || alvo), met = String(op.method || (alvo && alvo.method) || "GET").toUpperCase(), ac = new AbortController(), de = op.signal;
    if (de) { if (de.aborted) ac.abort(de.reason); else de.addEventListener("abort", function () { ac.abort(de.reason); }); }
    op.signal = ac.signal;
    // Só leitura e envio de arquivo podem ser cancelados sem dúvida; gravação pode já ter chegado ao servidor
    var p = { ini: Date.now(), ac: ac, grava: met != "GET" && met != "HEAD" && !/\/storage\/v1\/object\//.test(url) && !/\/rpc\/(meu|meus|pessoas|encaminhamentos|crescimento|avisos_programados_lista|urna_acessos_lista|link_)/.test(url) };
    vivos.push(p); vigia();
    var fim = function () { vivos.splice(vivos.indexOf(p), 1); solta(d); vigia(); };
    return fetchDeVerdade(alvo, op).then(function (r) { fim(); return r; }, function (e) { fim(); throw e; });
  };

  function vigia() {
    if (vivos.length && !relogio) relogio = setInterval(pinta, 1000);
    if (!vivos.length) { clearInterval(relogio); relogio = null; pinta(); }
  }
  function pinta() {
    var lentos = vivos.filter(function (p) { return Date.now() - p.ini >= AVISO; });
    if (!lentos.length || document.querySelector(".tr-etapas")) { if (barra) barra.hidden = true; return; } // a tela com etapas já mostra o andamento
    if (!barra) {
      barra = document.createElement("div"); barra.className = "tr-espera";
      barra.innerHTML = '<span role="status"></span><i aria-hidden="true"></i><button type="button" class="lk"></button>';
      document.body.appendChild(barra);
      barra.querySelector("button").onclick = function () {
        var l = vivos.filter(function (p) { return Date.now() - p.ini >= AVISO; }), g = l.some(function (p) { return p.grava; });
        l.forEach(function (p) { p.ac.abort(); });
        self.avisar(g ? "Paramos de esperar. Confira se foi salvo antes de repetir." : "Cancelado.");
      };
    }
    var g = lentos.some(function (p) { return p.grava; }), s = Math.floor((Date.now() - Math.min.apply(null, lentos.map(function (p) { return p.ini; }))) / 1000);
    var t = g ? "Ainda salvando. Está demorando mais que o normal." : "Ainda carregando. Está demorando mais que o normal.", st = barra.querySelector("span");
    if (st.textContent != t) st.textContent = t; // o leitor de tela lê uma vez, não a cada segundo
    barra.querySelector("i").textContent = s + " s"; barra.querySelector("button").textContent = g ? "Parar de esperar" : "Cancelar";
    barra.hidden = false;
  }

  var av = null, avT;
  self.avisar = function (t) {
    if (!av) { av = document.createElement("div"); av.className = "toast tr-aviso"; av.setAttribute("role", "alert"); document.body.appendChild(av); }
    av.textContent = t; av.hidden = false; clearTimeout(avT); avT = setTimeout(function () { av.hidden = true; }, 5000);
  };

  // Ação simples e reversível: a tela muda já; se o servidor recusar, volta como estava e avisa.
  // Os pedidos saem em fila para dois toques rápidos chegarem na ordem certa.
  var fila = Promise.resolve();
  self.otimista = function (faz, envia, desfaz) {
    faz();
    return (fila = fila.then(envia).then(function (r) { if (r && r.error) throw r.error; }).catch(function () { desfaz(); self.avisar("Não foi salvo. Voltamos como estava; tente de novo."); }));
  };

  // Etapas reais de um trabalho longo. e = { nomes, atual, detalhe, dica, cancelar }
  self.etapas = function (alvo, e) {
    alvo.innerHTML = '<div class="tr-etapas"><ol>' + e.nomes.map(function () { return "<li><span></span><b></b><small></small></li>"; }).join("") + '</ol><p class="mu"></p><p class="tr-tempo" aria-hidden="true"></p>' + (e.cancelar ? '<button type="button" class="btn sec sm">Cancelar</button>' : "") + '<p class="tr-voz" role="status"></p></div>';
    var r = alvo.firstChild, ini = Date.now(), li = r.querySelectorAll("li");
    r.querySelector(".mu").textContent = e.dica || "";
    if (e.cancelar) r.querySelector("button").onclick = e.cancelar;
    var tm = setInterval(function () {
      if (!r.isConnected) return clearInterval(tm);
      var s = Math.floor((Date.now() - ini) / 1000); if (s >= 3) r.querySelector(".tr-tempo").textContent = s + " s";
    }, 1000);
    return function (atual, detalhe) {
      li.forEach(function (x, i) {
        x.className = i < atual ? "ok" : i == atual ? "on" : ""; x.querySelector("span").textContent = i < atual ? "✓" : "";
        x.querySelector("b").textContent = e.nomes[i]; x.querySelector("small").textContent = i == atual ? detalhe || "" : "";
        if (i == atual) x.setAttribute("aria-current", "step"); else x.removeAttribute("aria-current");
      });
      if (e.nomes[atual]) r.querySelector(".tr-voz").textContent = e.nomes[atual] + (detalhe ? ", " + detalhe : "");
    };
  };

  // Telas do app: cada campo é conferido quando a pessoa sai dele (os formulários públicos têm a regra deles em form.js)
  var apertado = false;
  document.addEventListener("pointerdown", function () { apertado = true; }, true);
  ["pointerup", "pointercancel"].forEach(function (n) { document.addEventListener(n, function () { apertado = false; }, true); });
  function problema(el) {
    var v = el.validity, r = el.dataset.igual && document.getElementById(el.dataset.igual);
    if (v.badInput) return el.type == "date" ? "Complete a data. Exemplo: 25/12/2026." : el.type == "time" ? "Complete o horário. Exemplo: 19:30." : "Digite só números. Exemplo: 25.";
    if (v.valueMissing) return el.closest(".lg-c") ? "" : "Preencha este campo."; // na entrada, só confere o que foi digitado
    if (el.type == "email" && v.typeMismatch) return "Confira o e-mail. Exemplo: nome@gmail.com.";
    if (el.minLength > 0 && el.value && el.value.length < el.minLength) return el.type == "password" || el.dataset.sn ? "Use pelo menos " + el.minLength + " caracteres. Exemplo: três palavras e um número." : "Escreva pelo menos " + el.minLength + " letras.";
    if (v.rangeUnderflow) return el.type == "date" ? "Essa data já passou." : "Digite um número a partir de " + el.min + ".";
    if (el.dataset.depois && el.value && document.getElementById(el.dataset.depois).value > el.value) return "A data final não pode ser antes do início.";
    if (r && r.value && el.value && r.value != el.value) return "As duas senhas não estão iguais.";
    return "";
  }
  function caixa(el) { return el.matches && el.matches("input,select,textarea") && !el.closest(".fx-form") && el.closest(".f,.lg-c,.ds"); }
  function mostra(el, t) {
    var w = caixa(el), fora = w && w.matches(".lg-c,.ds"), p = w && (fora ? (/fx-erro/.test((w.nextElementSibling || {}).className) ? w.nextElementSibling : null) : w.querySelector(":scope > .fx-erro")); if (!w || (!p && !t)) return;
    if (!p) { p = document.createElement("p"); p.className = "fx-erro"; p.id = "tr" + Math.random().toString(36).slice(2, 8); p.setAttribute("role", "alert"); fora ? w.after(p) : w.appendChild(p); }
    p.textContent = t; p.hidden = !t; el.setAttribute("aria-invalid", t ? "true" : "false"); el.setAttribute("aria-describedby", p.id);
  }
  document.addEventListener("focusout", function (e) {
    var el = e.target; if (!caixa(el) || !document.hasFocus()) return;
    var ver = function () { if (apertado) return setTimeout(ver, 60); if (el.isConnected && document.activeElement != el) mostra(el, problema(el)); };
    setTimeout(ver, 150); // espera o toque terminar: a mensagem empurra a tela
  });
  document.addEventListener("input", function (e) { if (caixa(e.target)) mostra(e.target, ""); });
})();
