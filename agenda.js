// Agenda unificada: Marcolândia + igrejas do círculo (Ministério/Campina Grande, Petrolina, Araripina).
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var IGREJAS = {
    marcolandia: { n: "Marcolândia", c: "#E07A3F" },
    ministerio: { n: "Ministério (Campina Grande)", curto: "Ministério", c: "#E3B95A" },
    petrolina: { n: "Petrolina", c: "#7FB3B8" },
    araripina: { n: "Araripina", c: "#B39DDB" }
  };
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var SEM = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  var SEMLONGO = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  var cache = null, cacheEm = 0, papel = null;

  var ymd = function (d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  var deYmd = function (s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); };
  var hoje = function () { return ymd(new Date()); };
  var hora = function (h) { return h ? String(h).slice(0, 5).replace(":00", "h").replace(":", "h") : ""; };
  var dataLonga = function (s) { var d = deYmd(s); return SEMLONGO[d.getDay()] + ", " + d.getDate() + " de " + MESES[d.getMonth()]; };
  var dataCurta = function (s) { var d = deYmd(s); return d.getDate() + " " + MESES[d.getMonth()].slice(0, 3); };
  var cobre = function (e, dia) { return e.data <= dia && (e.data_fim || e.data) >= dia; };
  var nomeIgreja = function (k) { return (IGREJAS[k] || {}).curto || (IGREJAS[k] || {}).n || k; };

  async function meuPapel(sb) { if (!papel) { try { papel = (await sb.rpc("meu_acesso")).data; } catch (e) {} } return papel; }
  var podeEditar = function () { return papel == "admin" || papel == "diretoria"; };
  async function dados(sb, forcar) {
    if (cache && !forcar && Date.now() - cacheEm < 60000) return cache;
    var ini = new Date(); ini.setDate(ini.getDate() - 120);
    var r = await sb.from("agenda_eventos").select("*").gte("data", ymd(ini)).order("data").order("hora", { nullsFirst: true }).limit(2000);
    if (r.error) throw r.error;
    cache = r.data || []; cacheEm = Date.now();
    return cache;
  }
  var filtros = function () { try { return JSON.parse(localStorage.getItem("agenda-filtros") || "{}"); } catch (e) { return {}; } };
  var salvaFiltros = function (f) { try { localStorage.setItem("agenda-filtros", JSON.stringify(f)); } catch (e) {} };
  var visivel = function (e, f) { return f["so-conjunto"] ? e.conjunto : !f[e.igreja + "-off"]; };

  // ---------- Peças reaproveitadas na tela de Início ----------
  function pontos(evs) {
    var cores = []; evs.forEach(function (e) { var c = IGREJAS[e.igreja] ? IGREJAS[e.igreja].c : "#fff"; if (cores.indexOf(c) < 0) cores.push(c); });
    return '<span class="ag-pts">' + cores.slice(0, 4).map(function (c) { return '<i style="background:' + c + '"></i>'; }).join("") + "</span>";
  }
  function semana(evs, sel) {
    var d0 = new Date(), h = "";
    for (var i = 0; i < 7; i++) {
      var d = new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i), k = ymd(d), doDia = evs.filter(function (e) { return cobre(e, k); });
      h += '<button type="button" class="ag-dia' + (k == sel ? " on" : "") + (i == 0 ? " hoje" : "") + '" data-ag-dia="' + k + '"><small>' + SEM[d.getDay()] + "</small><b>" + String(d.getDate()).padStart(2, "0") + "</b>" + (doDia.length ? pontos(doDia) : '<span class="ag-pts"></span>') + "</button>";
    }
    return '<div class="ag-semana">' + h + "</div>";
  }
  function mes(evs, ano, m, sel) {
    var p = new Date(ano, m, 1), dias = new Date(ano, m + 1, 0).getDate(), h = SEM.map(function (s) { return "<span>" + s.charAt(0) + "</span>"; }).join("");
    for (var i = 0; i < p.getDay(); i++) h += "<span></span>";
    for (var d = 1; d <= dias; d++) {
      var k = ymd(new Date(ano, m, d)), doDia = evs.filter(function (e) { return cobre(e, k); });
      h += '<button type="button" class="ag-md' + (k == sel ? " on" : "") + (k == hoje() ? " hoje" : "") + (doDia.some(function (e) { return e.conjunto; }) ? " cj" : "") + '" data-ag-dia="' + k + '">' + d + (doDia.length ? pontos(doDia) : "") + "</button>";
    }
    return '<div class="ag-mes">' + h + "</div>";
  }
  function item(e, comData) {
    var ig = IGREJAS[e.igreja] || { n: e.igreja, c: "#fff" };
    var quando = (comData ? dataCurta(e.data) + (e.data_fim && e.data_fim != e.data ? " – " + dataCurta(e.data_fim) : "") : "") + (e.hora ? (comData ? " · " : "") + hora(e.hora) + (e.hora_fim ? " às " + hora(e.hora_fim) : "") : (comData ? "" : "Dia todo"));
    return '<button type="button" class="ag-ev" data-ag-ev="' + e.id + '" style="--c:' + ig.c + '"><span class="ag-barra"></span><span class="ag-tx"><strong>' + esc(e.titulo) + "</strong><small>" + esc(quando) + (e.local ? " · " + esc(e.local) : "") + '</small><span class="ag-tags"><span class="ag-ig">' + esc(nomeIgreja(e.igreja)) + "</span>" + (e.conjunto ? '<span class="ag-cj">Todas as igrejas</span>' : "") + "</span></span></button>";
  }

  // ---------- Detalhe / edição (folha que sobe) ----------
  function folha(ctx, e, aoSalvar) {
    var novo = !e || !e.id, ed = podeEditar();
    e = e || { igreja: "marcolandia", data: hoje(), conjunto: false };
    var fundo = document.createElement("div");
    fundo.className = "ep-folha-fundo";
    var campo = function (id, rot, html) { return '<div class="f"><label class="q" for="' + id + '">' + rot + "</label>" + html + "</div>"; };
    var ro = ed ? "" : " disabled";
    fundo.innerHTML = '<div class="ep-folha ag-folha" role="dialog" aria-label="Evento"><div class="ep-folha-cab"><h3>' + (novo ? "Novo evento" : ed ? "Editar evento" : esc(e.titulo)) + '</h3><button type="button" class="x" aria-label="Fechar">✕</button></div>' +
      (ed ? "" : '<p class="ag-ver"><span class="ag-ig" style="--c:' + (IGREJAS[e.igreja] || {}).c + '">' + esc((IGREJAS[e.igreja] || {}).n || e.igreja) + "</span>" + (e.conjunto ? '<span class="ag-cj">Todas as igrejas</span>' : "") + "</p><p><b>" + esc(dataLonga(e.data)) + (e.data_fim && e.data_fim != e.data ? " até " + esc(dataLonga(e.data_fim)) : "") + "</b>" + (e.hora ? "<br>" + hora(e.hora) + (e.hora_fim ? " às " + hora(e.hora_fim) : "") : "") + (e.local ? "<br>" + esc(e.local) : "") + "</p>" + (e.descricao ? '<p class="mu">' + esc(e.descricao).replace(/\n/g, "<br>") + "</p>" : "")) +
      (ed ? '<form class="ag-form">' +
        campo("ag-ig", "Agenda de", '<select id="ag-ig">' + Object.keys(IGREJAS).map(function (k) { return '<option value="' + k + '"' + (e.igreja == k ? " selected" : "") + ">" + IGREJAS[k].n + "</option>"; }).join("") + "</select>") +
        campo("ag-t", "Nome do evento", '<input id="ag-t" maxlength="160" required value="' + esc(e.titulo || "") + '" placeholder="Ex.: Congresso de Jovens">') +
        '<div class="g2">' + campo("ag-d", "Data", '<input id="ag-d" type="date" required value="' + esc(e.data || "") + '">') + campo("ag-h", "Horário (opcional)", '<input id="ag-h" type="time" value="' + esc((e.hora || "").slice(0, 5)) + '">') + "</div>" +
        '<div class="g2">' + campo("ag-df", "Termina em (opcional)", '<input id="ag-df" type="date" value="' + esc(e.data_fim || "") + '">') + campo("ag-hf", "Até (opcional)", '<input id="ag-hf" type="time" value="' + esc((e.hora_fim || "").slice(0, 5)) + '">') + "</div>" +
        campo("ag-l", "Local (opcional)", '<input id="ag-l" maxlength="160" value="' + esc(e.local || "") + '" placeholder="Ex.: Verbo da Vida Petrolina">') +
        campo("ag-ds", "Observações (opcional)", '<textarea id="ag-ds" rows="3" maxlength="2000">' + esc(e.descricao || "") + "</textarea>") +
        '<label class="ep-sw"><input type="checkbox" id="ag-cj"' + (e.conjunto ? " checked" : "") + '><span></span>Evento para todas as igrejas</label>' +
        '<p class="msg" id="ag-msg" role="alert"></p><div class="ep-acoes">' + (novo ? "" : '<button type="button" class="btn sec sm ep-perigo" id="ag-del">Excluir</button>') + '<button class="btn" id="ag-ok">' + (novo ? "Adicionar" : "Salvar") + "</button></div></form>" : "") + "</div>";
    document.body.appendChild(fundo);
    var fecha = function () { fundo.classList.add("saindo"); setTimeout(function () { fundo.remove(); }, 220); };
    fundo.onclick = function (ev) { if (ev.target == fundo || ev.target.closest(".x")) fecha(); };
    if (!ed) return;
    var $ = function (s) { return fundo.querySelector(s); };
    $(".ag-form").onsubmit = async function (ev) {
      ev.preventDefault();
      var corpo = { igreja: $("#ag-ig").value, titulo: $("#ag-t").value.trim(), data: $("#ag-d").value, hora: $("#ag-h").value || null, data_fim: $("#ag-df").value || null, hora_fim: $("#ag-hf").value || null, local: $("#ag-l").value.trim(), descricao: $("#ag-ds").value.trim(), conjunto: $("#ag-cj").checked };
      if (!corpo.titulo || !corpo.data) return ($("#ag-msg").textContent = "Preencha o nome e a data.");
      if (corpo.data_fim && corpo.data_fim < corpo.data) return ($("#ag-msg").textContent = "A data final não pode ser antes do início.");
      if (corpo.data_fim == corpo.data) corpo.data_fim = null;
      $("#ag-ok").disabled = true;
      var r = novo ? await ctx.sb.from("agenda_eventos").insert(corpo) : await ctx.sb.from("agenda_eventos").update(corpo).eq("id", e.id);
      $("#ag-ok").disabled = false;
      if (r.error) return ($("#ag-msg").textContent = "Não foi possível salvar. Tente de novo.");
      cache = null; fecha(); aoSalvar && aoSalvar(corpo.data);
    };
    var del = $("#ag-del");
    if (del) del.onclick = async function () {
      if (!confirm("Excluir “" + e.titulo + "”?")) return;
      var r = await ctx.sb.from("agenda_eventos").delete().eq("id", e.id);
      if (r.error) return ($("#ag-msg").textContent = "Não foi possível excluir.");
      cache = null; fecha(); aoSalvar && aoSalvar(e.data);
    };
    if (novo) setTimeout(function () { $("#ag-t").focus(); }, 350);
  }

  // ---------- Página Agenda ----------
  var est = { modo: "mes", ano: null, m: null, sel: null };
  async function abrir(ctx, opcoes) {
    var main = ctx.main; opcoes = opcoes || {};
    await meuPapel(ctx.sb);
    if (est.ano == null) { var d = new Date(); est.ano = d.getFullYear(); est.m = d.getMonth(); est.sel = hoje(); }
    if (opcoes.dia) { est.sel = opcoes.dia; var dd = deYmd(opcoes.dia); est.ano = dd.getFullYear(); est.m = dd.getMonth(); }
    main.innerHTML = '<div class="bar"><h1>Agenda</h1>' + (podeEditar() ? '<div class="ep-topo"><button class="btn sec sm" id="ag-imp">Importar</button><button class="btn sm" id="ag-novo">+ Evento</button></div>' : "") + '</div><div id="ag-corpo"><section class="card"><span class="sk sk-t"></span><span class="sk sk-s"></span></section></div>';
    var evs;
    try { evs = await dados(ctx.sb); } catch (x) { main.querySelector("#ag-corpo").innerHTML = '<div class="vazio"><p>Não foi possível carregar a agenda. Puxe a tela para atualizar.</p></div>'; return; }
    var redesenha = function (dia) { abrir(ctx, dia ? { dia: dia } : {}); };
    var desenha = function () {
      var f = filtros(), vis = evs.filter(function (e) { return visivel(e, f); });
      var chips = Object.keys(IGREJAS).map(function (k) { return '<button type="button" class="ag-chip' + (f[k + "-off"] || f["so-conjunto"] ? "" : " on") + '" data-ag-f="' + k + '" style="--c:' + IGREJAS[k].c + '"><i></i>' + esc(nomeIgreja(k)) + "</button>"; }).join("") +
        '<button type="button" class="ag-chip cj' + (f["so-conjunto"] ? " on" : "") + '" data-ag-f="so-conjunto"><i></i>Todas as igrejas</button>';
      var corpo;
      if (est.modo == "mes") {
        var doDia = vis.filter(function (e) { return cobre(e, est.sel); });
        corpo = '<section class="card ag-cal"><div class="ag-cab"><button type="button" class="ep-mini" data-ag-nav="-1" aria-label="Mês anterior">‹</button><strong>' + MESES[est.m].replace(/^./, function (c) { return c.toUpperCase(); }) + " de " + est.ano + '</strong><button type="button" class="ep-mini" data-ag-nav="1" aria-label="Próximo mês">›</button></div>' + mes(vis, est.ano, est.m, est.sel) + "</section>" +
          '<h3 class="ag-h">' + esc(dataLonga(est.sel)).replace(/^./, function (c) { return c.toUpperCase(); }) + "</h3>" +
          (doDia.length ? '<div class="ag-lista">' + doDia.map(function (e) { return item(e, false); }).join("") + "</div>" : '<p class="mu ag-vazio">Nenhum evento neste dia.</p>');
      } else {
        var prox = vis.filter(function (e) { return (e.data_fim || e.data) >= hoje(); }), grupos = {}, h = "";
        prox.forEach(function (e) { var k = e.data.slice(0, 7); (grupos[k] = grupos[k] || []).push(e); });
        Object.keys(grupos).forEach(function (k) { var p = k.split("-"); h += '<h3 class="ag-h">' + MESES[+p[1] - 1].replace(/^./, function (c) { return c.toUpperCase(); }) + " " + p[0] + '</h3><div class="ag-lista">' + grupos[k].map(function (e) { return item(e, true); }).join("") + "</div>"; });
        corpo = h || '<div class="vazio"><p>Nenhum evento daqui para frente.</p></div>';
      }
      main.querySelector("#ag-corpo").innerHTML = '<div class="ag-chips">' + chips + '</div><div class="ep-abas-w"><div class="ep-abas" role="tablist"><button data-ag-modo="mes"' + (est.modo == "mes" ? ' class="on"' : "") + '>Mês</button><button data-ag-modo="lista"' + (est.modo == "lista" ? ' class="on"' : "") + ">Próximos</button></div></div>" + corpo;
    };
    desenha();
    main.querySelector("#ag-corpo").onclick = function (ev) {
      var b = ev.target.closest("button"); if (!b) return;
      if (b.dataset.agF) {
        var f = filtros(), k = b.dataset.agF;
        if (k == "so-conjunto") f["so-conjunto"] = !f["so-conjunto"];
        else { if (f["so-conjunto"]) { f = {}; } else f[k + "-off"] = !f[k + "-off"]; }
        salvaFiltros(f); return desenha();
      }
      if (b.dataset.agModo) { est.modo = b.dataset.agModo; return desenha(); }
      if (b.dataset.agNav) { est.m += +b.dataset.agNav; if (est.m < 0) { est.m = 11; est.ano--; } if (est.m > 11) { est.m = 0; est.ano++; } return desenha(); }
      if (b.dataset.agDia) { est.sel = b.dataset.agDia; return desenha(); }
      if (b.dataset.agEv) return folha(ctx, evs.find(function (e) { return e.id == b.dataset.agEv; }), redesenha);
    };
    var nv = main.querySelector("#ag-novo"); if (nv) nv.onclick = function () { folha(ctx, { igreja: "marcolandia", data: est.sel || hoje(), conjunto: false }, redesenha); };
    var im = main.querySelector("#ag-imp"); if (im) im.onclick = function () { alert("A importação por imagem ou arquivo entra assim que a chave do Gemini for cadastrada. Por enquanto, use “+ Evento”."); };
    if (opcoes.novo && nv) nv.click();
  }

  self.Agenda = { abrir: abrir, dados: dados, papel: meuPapel, podeEditar: podeEditar, folha: folha, semana: semana, mes: mes, item: item, cobre: cobre, IGREJAS: IGREJAS, ymd: ymd, deYmd: deYmd, hoje: hoje, dataLonga: dataLonga, hora: hora, visivel: visivel, filtros: filtros };
})();
