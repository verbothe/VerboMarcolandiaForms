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

  // Tela cheia com a visualização do VerboService
  function abrir(id, nome) {
    var url = VISAO + encodeURIComponent(id || "auto");
    var f = document.createElement("div");
    f.className = "cv-tela";
    f.innerHTML = '<div class="cv-cab"><button type="button" class="cv-x" aria-label="Fechar">‹</button><div><small>Acompanhar o culto</small><b>' + esc(nome || "Culto de hoje") + '</b></div><a class="cv-fora" href="' + esc(url) + '" target="_blank" rel="noopener">Abrir fora</a></div>' +
      '<div class="cv-corpo"><span class="ag-giro"></span><iframe src="' + esc(url) + '" title="Programação do culto" referrerpolicy="no-referrer" allow="fullscreen"></iframe></div>';
    document.body.appendChild(f);
    var fecha = function () { f.classList.add("saindo"); setTimeout(function () { f.remove(); }, 220); if (history.state && history.state.cv) history.back(); };
    f.querySelector(".cv-x").onclick = fecha;
    f.querySelector("iframe").onload = function () { var g = f.querySelector(".ag-giro"); if (g) g.remove(); };
    history.pushState(Object.assign({}, history.state || {}, { cv: 1 }), "", location.hash);
    var volta = function () { if (document.body.contains(f)) { f.classList.add("saindo"); setTimeout(function () { f.remove(); }, 220); } removeEventListener("popstate", volta); };
    addEventListener("popstate", volta);
  }

  // Pílula flutuante (só durante o culto e fora do Início)
  var pilula = null;
  async function atualizarPilula() {
    var shell = document.getElementById("shell");
    var aba = (document.querySelector("nav button.on") || {}).dataset;
    var e = shell && !shell.hidden ? await estado() : null;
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
