// Tela de Início (Diretoria e Liderança): resumo do dia, semana compacta, próximos eventos, cultos e Acolhe.
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var N = function (n) { return Number(n || 0).toLocaleString("pt-BR"); };
  var sel = null, aberto = false;

  function saudacao() { var h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; }
  function nomeCurto(m) { return String((m && (m.nome || m.email)) || "").split(/[\s@]/)[0]; }
  var dataDe = function (r) { return (r.data && r.data.data) || String(r.created_at || "").slice(0, 10); };

  async function abrir(ctx) {
    var A = self.Agenda, main = ctx.main, hj = A.hoje();
    sel = sel || hj;
    main.innerHTML = '<div class="in-topo"><div><small id="in-data"></small><h1 id="in-ola">' + saudacao() + "</h1></div></div>" +
      '<section class="card"><span class="sk sk-t"></span><span class="sk sk-s"></span></section>';
    var eu = null, evs = [], erroAg = false;
    try { eu = (await ctx.sb.from("members").select("nome,email,role").eq("user_id", (await ctx.sb.auth.getUser()).data.user.id).maybeSingle()).data; } catch (e) {}
    await A.papel(ctx.sb);
    try { evs = await A.dados(ctx.sb); } catch (e) { erroAg = true; }
    var f = A.filtros(), vis = evs.filter(function (e) { return A.visivel(e, f); });
    var resp = ctx.resp ? ctx.resp() : [];

    var desenha = function () {
      var doDia = vis.filter(function (e) { return A.cobre(e, sel); });
      var prox = vis.filter(function (e) { return (e.data_fim || e.data) >= hj; }).slice(0, 4);
      var cj = vis.filter(function (e) { return e.conjunto && (e.data_fim || e.data) >= hj; }).slice(0, 3);
      var proxEv = vis.find(function (e) { return (e.data_fim || e.data) >= hj; });

      // Cultos
      var cultos = resp.filter(function (r) { return r.form_slug == "relatorio-culto"; }).sort(function (a, b) { return dataDe(a) < dataDe(b) ? 1 : -1; });
      var ult = cultos[0], lim = new Date(); lim.setDate(lim.getDate() - 30); var lim30 = A.ymd(lim);
      var c30 = cultos.filter(function (r) { return dataDe(r) >= lim30; });
      var pres = function (r) { return (+r.data.adultos || 0) + (+r.data.criancas || 0); };
      var media = c30.length ? Math.round(c30.reduce(function (s, r) { return s + pres(r); }, 0) / c30.length) : 0;
      var temCulto = ctx.forms().some(function (x) { return x.slug == "relatorio-culto"; });

      // Acolhe
      var ac = resp.filter(function (r) { return r.form_slug == "acolhe"; });
      var ac30 = ac.filter(function (r) { return dataDe(r) >= lim30; });
      var aguardando = ac.filter(function (r) { return r.status == "novo"; }).length;
      var temAcolhe = ctx.forms().some(function (x) { return x.slug == "acolhe"; });
      var novasResp = resp.filter(function (r) { return r.status == "novo" && r.form_slug != "acolhe"; }).length;

      var K = function (n, t) { return '<div class="in-k"><b>' + N(n) + "</b><small>" + t + "</small></div>"; };
      var h = "";

      // Resumo do dia
      h += '<section class="card in-resumo"><h3>Resumo do dia</h3>' +
        '<div class="in-kk">' + K(vis.filter(function (e) { return A.cobre(e, hj); }).length, "eventos hoje") + (temAcolhe ? K(aguardando, "aguardando contato") : "") + K(novasResp, "respostas novas") + "</div>" +
        (proxEv ? '<div class="in-prox"><small>Próximo compromisso</small>' + A.item(proxEv, true) + "</div>" : "") + "</section>";

      // Calendário compacto
      var anoSel = A.deYmd(sel);
      h += '<section class="card in-cal"><div class="in-rcab"><h3>' + (aberto ? "Mês" : "Esta semana") + '</h3><button type="button" class="in-lk in-exp" aria-label="' + (aberto ? "Recolher" : "Ver mês") + '">' + (aberto ? "Recolher" : "Ver mês") + "</button></div>" +
        (aberto ? A.mes(vis, anoSel.getFullYear(), anoSel.getMonth(), sel) : A.semana(vis, sel)) +
        '<div class="in-dia"><small>' + esc(A.dataLonga(sel)).replace(/^./, function (c) { return c.toUpperCase(); }) + "</small>" +
        (erroAg ? '<p class="mu">Não foi possível carregar a agenda.</p>' : doDia.length ? '<div class="ag-lista">' + doDia.map(function (e) { return A.item(e, false); }).join("") + "</div>" : '<p class="mu">Nada marcado neste dia.</p>') +
        '</div><div class="in-leg">' + Object.keys(A.IGREJAS).map(function (k) { return '<span><i style="background:' + A.IGREJAS[k].c + '"></i>' + esc(A.IGREJAS[k].curto || A.IGREJAS[k].n) + "</span>"; }).join("") + "</div></section>";

      // Eventos em conjunto
      if (cj.length) h += '<section class="card in-cj"><h3>Eventos para todas as igrejas</h3><div class="ag-lista">' + cj.map(function (e) { return A.item(e, true); }).join("") + "</div></section>";

      // Próximos eventos
      h += '<section class="card"><div class="in-rcab"><h3>Próximos eventos</h3><button type="button" class="in-lk" data-in-ir="agenda">Agenda completa</button></div>' +
        (prox.length ? '<div class="ag-lista">' + prox.map(function (e) { return A.item(e, true); }).join("") + "</div>" : '<p class="mu">Nenhum evento cadastrado ainda.' + (A.podeEditar() ? " Use “+ Evento” na Agenda." : "") + "</p>") + "</section>";

      // Cultos e Acolhe
      var g = "";
      if (temCulto) g += '<section class="card in-mod" data-in-ir="painel" tabindex="0"><h3>Cultos</h3>' +
        (ult ? '<p class="mu">Último culto: ' + esc(A.dataLonga(dataDe(ult))) + (ult.data.dia ? " · " + esc(String(ult.data.dia).split(" - ")[0]) : "") + "</p>" : '<p class="mu">Nenhum relatório ainda.</p>') +
        '<div class="in-kk">' + K(ult ? pres(ult) : 0, "presentes no último") + K(ult ? +ult.data.visitantes || 0 : 0, "visitantes no último") + K(media, "média em 30 dias") + "</div></section>";
      if (temAcolhe) g += '<section class="card in-mod" data-in-ir="contatos" tabindex="0"><h3>Acolhe</h3><p class="mu">Últimos 30 dias</p><div class="in-kk">' +
        K(ac30.length, "visitantes") + K(aguardando, "aguardando contato") + K(ac30.filter(function (r) { return r.data.entregou == "Sim"; }).length, "decisões por Jesus") + "</div></section>";
      if (g) h += '<div class="g2c">' + g + "</div>";

      main.innerHTML = '<div class="in-topo"><div><small>' + esc(A.dataLonga(hj)).replace(/^./, function (c) { return c.toUpperCase(); }) + "</small><h1>" + saudacao() + (nomeCurto(eu) ? ", " + esc(nomeCurto(eu)) : "") + "</h1></div>" +
        (A.podeEditar() ? '<button class="btn sm" data-in-novo>+ Evento</button>' : "") + "</div>" + h;
    };
    desenha();

    main.onclick = function (ev) {
      if (!main.querySelector(".in-topo")) return;
      var t = ev.target.closest("[data-ag-dia],[data-ag-ev],.in-exp,[data-in-ir],[data-in-novo]"); if (!t) return;
      if (t.dataset.agDia) { sel = t.dataset.agDia; return desenha(); }
      if (t.classList.contains("in-exp")) { aberto = !aberto; return desenha(); }
      if (t.dataset.agEv) return A.folha(ctx, evs.find(function (e) { return e.id == t.dataset.agEv; }), function () { abrir(ctx); });
      if (t.hasAttribute("data-in-novo")) return A.folha(ctx, { igreja: "marcolandia", data: sel, conjunto: false }, function () { abrir(ctx); });
      if (t.dataset.inIr) { main.onclick = null; ctx.ir(t.dataset.inIr); }
    };
    main.onkeydown = function (ev) { var t = ev.target.closest(".in-mod"); if (t && (ev.key == "Enter" || ev.key == " ")) { ev.preventDefault(); t.click(); } };
  }
  self.Inicio = { abrir: abrir };
})();
