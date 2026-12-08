// "Acompanhar o culto": nos dias em que o VerboService tem um culto com cronograma, mostra um acesso
// discreto à visualização ao vivo (programação, o que vem a seguir e observações).
// Lê só o que o VerboService já deixa público (cultos e itens), sem login e sem alterar nada lá.
(function () {
  "use strict";
  var VS_URL = "https://lnbunuppttmcrqhxalpp.supabase.co";
  var VS_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxuYnVudXBwdHRtY3JxaHhhbHBwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyNjI4NDAsImV4cCI6MjEwNzgzODg0MH0.RXTVze45uxDJBn8j9KcuKrgDtPB72nbSGIxanb3bCi8";
  var VISAO = "https://verbothe.github.io/VerboService/?ver=";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var ymd = function (d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  var hora = function (h) { return String(h || "").slice(0, 5).replace(":00", "h").replace(":", "h"); };
  var cache = null, cacheEm = 0, ouvintes = [];

  async function buscar() {
    if (cache && Date.now() - cacheEm < 5 * 60000 && cache.dia == ymd(new Date())) return cache.cultos;
    var hoje = ymd(new Date()), h = { apikey: VS_KEY, Authorization: "Bearer " + VS_KEY };
    var cultos = [];
    try {
      var r = await fetch(VS_URL + "/rest/v1/cultos?select=id,nome,data,hora_inicio,itens(minutos)&data=eq." + hoje + "&order=hora_inicio", { headers: h });
      if (!r.ok) r = await fetch(VS_URL + "/rest/v1/cultos?select=id,nome,data,hora_inicio&data=eq." + hoje + "&order=hora_inicio", { headers: h });
      if (r.ok) cultos = await r.json();
    } catch (e) { return cache ? cache.cultos : []; }
    cultos = (cultos || []).filter(function (c) { return !c.itens || c.itens.length; }).map(function (c) {
      var min = (c.itens || []).reduce(function (s, i) { return s + (+i.minutos || 0); }, 0) || 120;
      var p = String(c.hora_inicio || "19:00").split(":"), ini = new Date(); ini.setHours(+p[0], +p[1] || 0, 0, 0);
      return { id: c.id, nome: c.nome || "Culto", hora: c.hora_inicio, ini: ini.getTime(), fim: ini.getTime() + (min + 30) * 60000 };
    });
    cache = { dia: hoje, cultos: cultos }; cacheEm = Date.now();
    return cultos;
  }
  // Culto de hoje mais relevante: o que está acontecendo, senão o próximo, senão o último do dia.
  function escolher(cultos) {
    var agora = Date.now();
    var vivo = cultos.find(function (c) { return agora >= c.ini - 60 * 60000 && agora <= c.fim; });
    if (vivo) return { c: vivo, vivo: true };
    var prox = cultos.find(function (c) { return agora < c.ini; });
    if (prox) return { c: prox, vivo: false };
    return null;
  }
  async function estado() { return escolher(await buscar()); }

  // Faixa discreta para o cabeçalho do Início
  function faixa(e) {
    if (!e) return "";
    return '<button type="button" class="cv-faixa' + (e.vivo ? " vivo" : "") + '" data-cv="' + esc(e.c.id) + '"><i></i><span>' +
      (e.vivo ? "<b>Ao vivo</b> · " + esc(e.c.nome) : "Hoje: <b>" + esc(e.c.nome) + "</b> às " + esc(hora(e.c.hora))) +
      "</span><em>" + (e.vivo ? "Acompanhar" : "Ver programação") + "</em></button>";
  }

  // Tela cheia, no visual do VerboMarcolândia, com os dados ao vivo do VerboService
  var cab = function () { return { apikey: VS_KEY, Authorization: "Bearer " + VS_KEY }; };
  var api = function (q) { return fetch(VS_URL + "/rest/v1/" + q, { headers: cab() }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
  var hhmm = function (ms) { return new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
  var relogio = function (s) { var a = Math.abs(Math.round(s)); return Math.floor(a / 60) + ":" + String(a % 60).padStart(2, "0"); };
  function abrir(id, nome) {
    var f = document.createElement("div"), abertos = {}, c = null, todos = [], itens = [], st = { idx: 0, t0: null }, tick = null, busca = null, assinatura = "";
    f.className = "cv-tela";
    f.innerHTML = '<div class="cv-cab"><button type="button" class="cv-x" aria-label="Voltar">‹</button><div><small>Acompanhar o culto</small><b>' + esc(nome || "Culto de hoje") + '</b></div><span class="cv-sel" hidden></span></div><div class="cv-corpo"><div class="cv-rola"><span class="ag-giro cv-carr"></span></div></div>';
    document.body.appendChild(f);
    var rola = f.querySelector(".cv-rola"), $ = function (q) { return f.querySelector(q); };
    var fechar = function () { clearInterval(tick); clearInterval(busca); f.classList.add("saindo"); setTimeout(function () { f.remove(); atualizarPilula(); }, 220); };
    $(".cv-x").onclick = function () { if (history.state && history.state.cv) history.back(); else fechar(); };
    history.pushState(Object.assign({}, history.state || {}, { cv: 1 }), "", location.hash);
    var volta = function () { removeEventListener("popstate", volta); fechar(); };
    addEventListener("popstate", volta);
    if (pilula) pilula.hidden = true;

    var base = function () { return new Date(c.data + "T" + String(c.hora_inicio).slice(0, 5) + ":00").getTime(); };
    var soma = function (l) { return l.reduce(function (x, y) { return x + Number(y.minutos || 0); }, 0); };
    var desenhar = function () {
      var b = base(), cum = 0, k = -1;
      var lista = todos.map(function (i) {
        if (i.tipo === "header") return '<li class="cv-sec">' + esc(i.nome) + "</li>";
        k++; var ini = hhmm(b + cum * 60000); cum += Number(i.minutos || 0);
        return '<li class="cv-it' + (abertos[i.id] ? " abre" : "") + '" data-k="' + k + '" data-id="' + esc(i.id) + '"><button type="button"><span class="cv-n">' + esc(i.nome) + '</span><span class="cv-m">' + ini + " · " + esc(i.minutos) + ' min</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><div class="cv-ob">' + (i.notas ? esc(i.notas).replace(/\n/g, "<br>") : "Sem observações neste item.") + "</div></li>";
      }).join("");
      rola.innerHTML = '<div class="cv-tit"><b>' + esc(c.nome) + "</b><small>" + c.data.split("-").reverse().join("/") + " às " + String(c.hora_inicio).slice(0, 5) + "</small></div>" +
        '<section class="cv-agora"><span class="cv-lb" id="cv-lb">Agora</span><p class="cv-cur" id="cv-cur"></p><div class="cv-cd" id="cv-cd"></div><p class="cv-nx" id="cv-nx"></p><div class="cv-prv"><span id="cv-p1"></span><b id="cv-p2"></b></div></section>' +
        '<p class="cv-dica">Somente visualização. Toque em um item para ver as observações.</p><ul class="cv-lista">' + lista + "</ul>" +
        '<a class="cv-fora" href="' + esc(VISAO + encodeURIComponent(c.id)) + '" target="_blank" rel="noopener">Abrir no VerboService</a>';
      pintar();
    };
    var pintar = function () {
      if (!c || !$("#cv-cd")) return;
      var i = itens[st.idx], comecou = !!st.t0, agora = Date.now(), b = base();
      var rem = i ? i.minutos * 60 - (comecou ? (agora - st.t0) / 1000 : 0) : 0;
      var cd = $("#cv-cd");
      if (!comecou && agora < b) { $("#cv-lb").textContent = "Começa às " + hhmm(b) + " · faltam"; var falta = (b - agora) / 1000; cd.textContent = falta >= 3600 ? Math.floor(falta / 3600) + "h" + String(Math.floor(falta % 3600 / 60)).padStart(2, "0") : relogio(falta); cd.className = "cv-cd espera"; }
      else { $("#cv-lb").textContent = comecou ? "Agora" : "Primeiro item"; cd.textContent = i ? (rem < 0 ? "-" : "") + relogio(rem) : ""; cd.className = "cv-cd" + (rem < 0 ? " neg" : ""); }
      $("#cv-cur").textContent = i ? i.nome : "Sem itens";
      $("#cv-nx").textContent = itens[st.idx + 1] ? "A seguir: " + itens[st.idx + 1].nome : i ? "Último item" : "";
      f.querySelectorAll(".cv-it").forEach(function (li) { li.classList.toggle("on", comecou && +li.dataset.k === st.idx); });
      var plano = b + soma(itens) * 60000, p2 = $("#cv-p2"), sel = $(".cv-sel");
      $("#cv-p1").textContent = "Término previsto " + hhmm(plano);
      if (comecou && i) {
        var fim = agora + (Math.max(rem, 0) + soma(itens.slice(st.idx + 1)) * 60) * 1000, dl = Math.round((fim - plano) / 60000);
        p2.textContent = "Agora prevê " + hhmm(fim); p2.className = dl > 0 ? "at" : dl < 0 ? "ad" : "";
        sel.hidden = false; sel.className = "cv-sel " + (dl > 0 ? "at" : dl < 0 ? "ad" : "ok"); sel.textContent = dl > 0 ? "Atrasado " + dl + " min" : dl < 0 ? "Adiantado " + -dl + " min" : "No horário";
      } else { p2.textContent = ""; sel.hidden = true; }
    };
    var carregar = async function () {
      try {
        var r = await Promise.all([api("cultos?select=*&id=eq." + id), api("itens?select=*&culto_id=eq." + id + "&order=ordem"), api("live_state?select=*&culto_id=eq." + id)]);
        if (!r[0][0]) { rola.innerHTML = '<p class="mu cv-vazio">Culto não encontrado ou removido.</p>'; return; }
        c = r[0][0]; todos = r[1] || []; itens = todos.filter(function (x) { return x.tipo !== "header"; });
        var l = r[2][0]; st = l ? { idx: l.idx || 0, t0: l.t0 ? new Date(l.t0).getTime() : null } : { idx: 0, t0: null };
        var sig = JSON.stringify([c.nome, c.data, c.hora_inicio, todos.map(function (x) { return [x.id, x.nome, x.minutos, x.notas, x.tipo, x.ordem]; })]);
        if (sig !== assinatura) { assinatura = sig; desenhar(); } else pintar();
      } catch (e) { if (!c) rola.innerHTML = '<p class="mu cv-vazio">Não foi possível carregar a programação. Confira a internet.</p>'; }
    };
    rola.onclick = function (ev) {
      var b = ev.target.closest(".cv-it button"); if (!b) return;
      var li = b.parentNode; abertos[li.dataset.id] = !abertos[li.dataset.id]; li.classList.toggle("abre", !!abertos[li.dataset.id]);
    };
    carregar();
    tick = setInterval(pintar, 500);
    busca = setInterval(function () { if (!document.hidden) carregar(); }, 5000);
  }

  // Pílula flutuante (só durante o culto e fora do Início)
  var pilula = null;
  async function atualizarPilula() {
    var shell = document.getElementById("shell");
    var aba = (document.querySelector("nav button.on") || {}).dataset;
    var e = shell && !shell.hidden && !document.querySelector(".cv-tela") ? await estado() : null;
    var mostra = e && e.vivo && aba && aba.t != "inicio" && !document.querySelector(".cv-tela");
    if (!mostra) { if (pilula) pilula.hidden = true; return; }
    if (!pilula) {
      pilula = document.createElement("button"); pilula.type = "button"; pilula.className = "cv-pilula";
      document.body.appendChild(pilula);
      pilula.onclick = function () { abrir(pilula.dataset.id, pilula.dataset.nome); };
    }
    pilula.dataset.id = e.c.id; pilula.dataset.nome = e.c.nome;
    pilula.innerHTML = "<i></i>Culto ao vivo";
    pilula.hidden = false;
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-cv]"); if (b) { ev.preventDefault(); ev.stopPropagation(); abrir(b.dataset.cv, (cache && (cache.cultos.find(function (c) { return c.id == b.dataset.cv; }) || {}).nome)); return; }
    if (ev.target.closest("nav button")) setTimeout(atualizarPilula, 50);
  }, true);
  addEventListener("popstate", function () { setTimeout(atualizarPilula, 50); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) atualizarPilula(); });
  setInterval(atualizarPilula, 60000);
  setTimeout(atualizarPilula, 2500);

  self.Culto = { estado: estado, faixa: faixa, abrir: abrir, atualizar: atualizarPilula };
})();
