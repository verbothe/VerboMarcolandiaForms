// Tela de Início (Diretoria e Liderança): saudação, resumo do dia, próximo compromisso,
// agenda da semana, cartões de Acolhe/Cultos e acessos rápidos.
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var N = function (n) { return Number(n || 0).toLocaleString("pt-BR"); };
  var I = function (d, cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var IC = {
    cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 9.5h18M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
    calMais: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 9.5h18M12 12.5v6M9 15.5h6"/>',
    pessoas: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    caixa: '<path d="M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5"/>',
    ok: '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3"/>',
    local: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    igreja: '<path d="M12 2v5M9.5 4.5h5M5 21V11l7-4 7 4v10M10 21v-5h4v5M3 21h18"/>',
    seta: '<path d="m9 6 6 6-6 6"/>',
    dir: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    raio: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    lapis: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
    estrela: '<path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>'
  };
  var PAPEL = { admin: "Administração", diretoria: "Diretoria", lideranca: "Liderança" };
  var sel = null, aberto = false;

  function saudacao() { var h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; }
  function nomeCurto(m) { return String((m && (m.nome || m.email)) || "").split(/[\s@]/)[0]; }
  var dataDe = function (r) { return (r.data && r.data.data) || String(r.created_at || "").slice(0, 10); };
  var cap = function (s) { return String(s).replace(/^./, function (c) { return c.toUpperCase(); }); };

  async function abrir(ctx) {
    var A = self.Agenda, main = ctx.main, hj = A.hoje();
    sel = sel || hj;
    main.innerHTML = '<div class="in-wrap"><div class="in-topo"><div><h1>' + saudacao() + '!</h1></div></div><section class="card"><span class="sk sk-t"></span><span class="sk sk-s"></span></section></div>';
    var eu = null, evs = [], erroAg = false;
    try { eu = (await ctx.sb.from("members").select("nome,email,role,cargo").eq("user_id", (await ctx.sb.auth.getUser()).data.user.id).maybeSingle()).data; } catch (e) {}
    var papel = await A.papel(ctx.sb);
    try { evs = await A.dados(ctx.sb); } catch (e) { erroAg = true; }
    var f = A.filtros(), vis = evs.filter(function (e) { return A.visivel(e, f); });
    var resp = ctx.resp ? ctx.resp() : [], forms = ctx.forms();
    var tem = function (s) { return forms.some(function (x) { return x.slug == s; }); };

    var desenha = function () {
      var doDia = vis.filter(function (e) { return A.cobre(e, sel); });
      var hojeEvs = vis.filter(function (e) { return A.cobre(e, hj); });
      var cj = vis.filter(function (e) { return e.conjunto && (e.data_fim || e.data) >= hj; }).slice(0, 3);
      var agora = new Date(), hhmm = String(agora.getHours()).padStart(2, "0") + ":" + String(agora.getMinutes()).padStart(2, "0");
      var proxEv = vis.find(function (e) { return e.data > hj || (A.cobre(e, hj) && (!e.hora || String(e.hora).slice(0, 5) >= hhmm || (e.data_fim && e.data_fim > hj))); });

      var cultos = resp.filter(function (r) { return r.form_slug == "relatorio-culto"; }).sort(function (a, b) { return dataDe(a) < dataDe(b) ? 1 : -1; });
      var ult = cultos[0], lim = new Date(); lim.setDate(lim.getDate() - 30); var lim30 = A.ymd(lim);
      var pres = function (r) { return (+r.data.adultos || 0) + (+r.data.criancas || 0); };
      var c30 = cultos.filter(function (r) { return dataDe(r) >= lim30; });
      var media = c30.length ? Math.round(c30.reduce(function (s, r) { return s + pres(r); }, 0) / c30.length) : 0;
      var ac = resp.filter(function (r) { return r.form_slug == "acolhe"; });
      var ac30 = ac.filter(function (r) { return dataDe(r) >= lim30; });
      var aguardando = ac.filter(function (r) { return r.status == "novo"; }).length;
      var novas = resp.filter(function (r) { return r.status == "novo"; }).length;

      var h = "";
      // Cabeçalho
      var sub = [eu && eu.cargo ? eu.cargo : PAPEL[papel] || "", "Verbo da Vida Marcolândia"].filter(Boolean).join(" • ");
      h += '<div class="in-topo"><div><h1>' + saudacao() + (nomeCurto(eu) ? ", " + esc(nomeCurto(eu)) : "") + '!</h1><p class="in-sub">' + esc(sub) + '</p><p class="in-hoje">' + I(IC.cal) + esc(cap(A.dataLonga(hj))) + " de " + new Date().getFullYear() + "</p></div></div>";

      // Resumo do dia
      var col = function (ic, n, t, cor, ir) { return '<button type="button" class="in-col"' + (ir ? ' data-in-ir="' + ir + '"' : "") + ">" + I(ic, "in-ic " + (cor || "")) + "<b>" + N(n) + "</b><small>" + t + "</small></button>"; };
      h += '<section class="in-resumo"><h3>Resumo do dia</h3><div class="in-cols">' +
        col(IC.cal, hojeEvs.length, hojeEvs.length == 1 ? "Evento hoje" : "Eventos hoje", "", "agenda") +
        (tem("acolhe") ? col(IC.pessoas, aguardando, "Aguardando contato", "lar", "contatos") : col(IC.estrela, cj.length, "Em conjunto", "our", "agenda")) +
        col(IC.ok, novas, novas == 1 ? "Resposta nova" : "Respostas novas", "ver", "caixa") + "</div></section>";

      // Próximo compromisso
      if (proxEv) {
        var ig = A.IGREJAS[proxEv.igreja] || {}, ehHoje = A.cobre(proxEv, hj);
        h += '<button type="button" class="in-prox" data-ag-ev="' + proxEv.id + '"><span class="in-prox-ic">' + I(IC.cal) + '</span><span class="in-prox-tx"><small>Próximo compromisso · ' + (ehHoje ? "hoje" : esc(A.dataLonga(proxEv.data))) + "</small><strong>" + (proxEv.hora ? A.hora(proxEv.hora) + " – " : "") + esc(proxEv.titulo) + '</strong><span class="in-meta">' +
          (proxEv.local ? "<span>" + I(IC.local) + esc(proxEv.local) + "</span>" : "") + '<span style="--c:' + (ig.c || "#fff") + '">' + I(IC.igreja) + esc(ig.curto || ig.n || "") + "</span>" + (proxEv.conjunto ? '<span class="ag-cj">Todas as igrejas</span>' : "") + "</span></span>" + I(IC.seta, "in-chev") + "</button>";
      } else {
        h += '<div class="in-prox vazio"><span class="in-prox-ic">' + I(IC.cal) + '</span><span class="in-prox-tx"><small>Próximo compromisso</small><strong>Nada marcado por enquanto</strong></span></div>';
      }

      // Agenda da semana
      var dSel = A.deYmd(sel);
      h += '<div class="in-tit"><h3>' + (aberto ? "Agenda do mês" : "Agenda da semana") + '</h3><button type="button" class="in-link in-exp">' + (aberto ? "Ver semana" : "Ver mês") + I(IC.dir) + "</button></div>" +
        (aberto ? '<section class="card in-mescard">' + A.mes(vis, dSel.getFullYear(), dSel.getMonth(), sel) + "</section>" : A.semana(vis, sel)) +
        '<div class="in-dia">' + (erroAg ? '<p class="mu">Não foi possível carregar a agenda.</p>' : doDia.length ? '<div class="ag-lista">' + doDia.map(function (e) { return A.item(e, false); }).join("") + "</div>" : '<p class="mu in-nada">' + esc(cap(A.dataLonga(sel))) + ": nada marcado.</p>") + "</div>";

      // Cartões destacados
      var cartao = function (cls, ic, t, n, legenda, ir, pct) { return '<button type="button" class="in-dest ' + cls + '" data-in-ir="' + ir + '"><span class="in-dest-cab">' + I(ic, "in-dest-ic") + "<span>" + t + "</span>" + I(IC.seta, "in-chev") + "</span><b>" + N(n) + "</b><small>" + legenda + '</small><i style="--p:' + Math.round(Math.max(6, Math.min(100, pct || 0))) + '%"></i></button>'; };
      var dd = [];
      if (tem("acolhe")) dd.push(cartao("lar", IC.pessoas, "Acolhe", aguardando, aguardando == 1 ? "Visitante aguardando contato" : "Visitantes aguardando contato", "contatos", ac30.length ? 100 - aguardando / Math.max(ac30.length, aguardando) * 100 : 100));
      if (tem("relatorio-culto")) dd.push(cartao("ver", IC.grafico, "Cultos", ult ? pres(ult) : 0, ult ? "Presentes no último culto" : "Nenhum relatório ainda", "painel", media && ult ? pres(ult) / (media * 1.25) * 100 : 0));
      if (dd.length) h += '<div class="in-dests' + (dd.length == 1 ? " um" : "") + '">' + dd.join("") + "</div>";

      // Acessos rápidos
      var ac2 = function (ic, t, attr) { return '<button type="button" class="in-ac" ' + attr + ">" + I(ic) + "<span>" + t + "</span></button>"; };
      var acs = (A.podeEditar() ? ac2(IC.calMais, "Criar evento", "data-in-novo") : "") + ac2(IC.cal, "Agenda completa", 'data-in-ir="agenda"') +
        (tem("acolhe") ? ac2(IC.ok, "Contatados", 'data-in-ir="contatos"') : "") + (tem("relatorio-culto") || tem("acolhe") ? ac2(IC.grafico, "Painel", 'data-in-ir="painel"') : "") +
        ac2(IC.caixa, "Caixa de respostas", 'data-in-ir="caixa"') + ac2(IC.lapis, "Formulários", 'data-in-ir="editor"');
      h += '<div class="in-tit"><h3>' + I(IC.raio, "in-raio") + 'Acessos rápidos</h3></div><div class="in-acs">' + acs + "</div>";

      // Eventos em conjunto
      if (cj.length) h += '<div class="in-tit"><h3>' + I(IC.estrela, "in-raio our") + 'Para todas as igrejas</h3></div><div class="ag-lista">' + cj.map(function (e) { return A.item(e, true); }).join("") + "</div>";

      // Últimos 30 dias
      if (tem("acolhe") || tem("relatorio-culto")) {
        h += '<div class="in-tit"><h3>Últimos 30 dias</h3></div><div class="in-mini">' +
          (tem("relatorio-culto") ? "<div><b>" + N(c30.length) + "</b><small>cultos registrados</small></div><div><b>" + N(media) + "</b><small>média de presença</small></div>" : "") +
          (tem("acolhe") ? "<div><b>" + N(ac30.length) + "</b><small>visitantes no Acolhe</small></div><div><b>" + N(ac30.filter(function (r) { return r.data.entregou == "Sim"; }).length) + "</b><small>decisões por Jesus</small></div>" : "") + "</div>";
      }
      main.innerHTML = '<div class="in-wrap">' + h + "</div>";
    };
    desenha();

    main.onclick = function (ev) {
      if (!main.querySelector(".in-wrap")) return;
      var t = ev.target.closest("[data-ag-dia],[data-ag-ev],.in-exp,[data-in-ir],[data-in-novo]"); if (!t) return;
      if (t.dataset.agDia) { sel = t.dataset.agDia; return desenha(); }
      if (t.classList.contains("in-exp")) { aberto = !aberto; return desenha(); }
      if (t.dataset.agEv) return A.folha(ctx, evs.find(function (e) { return e.id == t.dataset.agEv; }), function () { abrir(ctx); });
      if (t.hasAttribute("data-in-novo")) return A.folha(ctx, { igreja: "marcolandia", data: sel, conjunto: false }, function () { abrir(ctx); });
      if (t.dataset.inIr) { main.onclick = null; ctx.ir(t.dataset.inIr); }
    };
  }
  self.Inicio = { abrir: abrir };
})();
