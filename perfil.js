// Perfil: menu de ajustes (editar perfil, senha, notificações, formulários, acessos, sobre, sair) e o avatar no topo.
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var PAPEL = { admin: "Administrador", lideranca: "Liderança", acolhe: "Equipe do Acolhe", membro: "Membro", pendente: "Aguardando aprovação", removido: "Acesso removido" };
  var sb = null, eu = null, meuId = null, pfVolta = null;
  addEventListener("popstate", function () { if (pfVolta) pfVolta(); }); // botão voltar do celular fecha a tela interna do Perfil
  var urlFoto = function (p) { return (self.CFG || {}).url + "/storage/v1/object/public/avatares/" + String(p).split("/").map(encodeURIComponent).join("/"); };
  var inicial = function (m) { return esc(String((m && (m.nome || m.email)) || "?").trim().charAt(0).toUpperCase() || "?"); };
  function av(m, cls) {
    return '<span class="pf-av' + (cls ? " " + cls : "") + '" aria-hidden="true">' + (m && m.foto ? '<img src="' + esc(urlFoto(m.foto)) + '" alt="">' : inicial(m)) + "</span>";
  }
  async function carregaEu() {
    if (!sb) return null;
    if (!meuId) { var s = await sb.auth.getSession(); meuId = s.data.session && s.data.session.user.id; }
    var r = await sb.from("members").select("*").eq("user_id", meuId).maybeSingle();
    eu = r.data || eu; return eu;
  }
  function topo() {
    var bt = document.getElementById("pfTop");
    if (!bt) {
      var acoes = document.querySelector(".top .acoes"); if (!acoes) return;
      bt = document.createElement("button");
      bt.type = "button"; bt.id = "pfTop"; bt.className = "pf-topo-bt"; bt.setAttribute("aria-label", "Meu perfil");
      bt.onclick = function () { var b = document.querySelector('nav [data-t="perfil"]'); if (b) b.click(); };
      acoes.appendChild(bt);
    }
    bt.innerHTML = av(eu);
  }
  async function iniciar(cliente, id) {
    sb = cliente; meuId = id || meuId;
    try { await carregaEu(); } catch (e) {}
    topo();
  }

  // ---------- Página: lista de opções (como um menu de ajustes) e telas internas ----------
  var I = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var IC = {
    perfil: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'),
    senha: I('<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
    sino: I('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>'),
    acessos: I('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-5.5 6.5-5.5s6.5 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 14.8c1.9.7 3 2.4 3 5.2"/>'),
    form: I('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
    agenda: I('<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4M12 13.5v3M10.5 15h3"/>'),
    zap: I('<path d="M21 11.5a8.5 8.5 0 0 1-12.600 7.4L3 21l2.1-5.4A8.5 8.5 0 1 1 21 11.500z"/>'),
    sobre: I('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'),
    sair: I('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>'),
    seta: I('<path d="m9 6 6 6-6 6"/>'),
    urna: I('<rect x="4" y="9" width="16" height="12" rx="2"/><path d="M8 9V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v4M9 13h6"/>'),
    volta: I('<path d="m15 6-6 6 6 6"/>')
  };
  var sinoOn = function () { var b = document.getElementById("sino"); return !!(b && b.classList.contains("on")); };
  var item = function (id, ic, t, v, cls) { return '<button type="button" class="pf-it' + (cls ? " " + cls : "") + '" data-pf="' + id + '"><span class="pf-ic">' + ic + '</span><span class="pf-tx">' + t + "</span>" + (v != null ? '<span class="pf-v" data-pfv="' + id + '">' + v + "</span>" : "") + (cls == "perigo" ? "" : '<span class="pf-sta">' + IC.seta + "</span>") + "</button>"; };
  var grupo = function (t, h) { return '<p class="pf-gt">' + t + '</p><div class="pf-grupo">' + h + "</div>"; };

  async function abrir(ctx) {
    sb = ctx.sb; var main = ctx.main;
    main.innerHTML = '<div class="bar"><h1>Perfil</h1></div><section class="card"><span class="sk sk-t"></span><span class="sk sk-s"></span></section>';
    try { await carregaEu(); } catch (e) {}
    var papel = "";
    try { papel = (await sb.rpc("meu_acesso")).data || ""; } catch (e) {}
    var m = eu || {}, fs = ctx.forms(), pend = 0;
    if (papel == "admin") { try { pend = (await sb.from("members").select("user_id", { count: "exact", head: true }).eq("role", "pendente")).count || 0; } catch (e) {} }
    var zap = null; // conversas do agente do WhatsApp: só o responsável
    if (papel == "admin") { try { if ((await sb.rpc("e_dono_whatsapp")).data) zap = (await sb.from("wa_contatos").select("telefone", { count: "exact", head: true }).eq("precisa", true)).count || 0; } catch (e) {} }
    var sub = null, ped = null;
    try { ped = (await sb.rpc("meus_pedidos")).data || []; } catch (e) {}
    var urna = null; try { urna = (await sb.rpc("meu_nivel_urna")).data; } catch (e) {}
    var pedNovos = (ped || []).filter(function (p) { return p.status == "novo"; }).length;

    function lista() {
      sub = null;
      main.innerHTML =
        '<div class="bar"><h1>Perfil</h1></div>' +
        '<button type="button" class="pf-topo-card" data-pf="editar">' + av(m, "grande") + '<span class="pf-id"><strong id="pf-nm">' + esc(m.nome || "Sem nome") + "</strong><small>" + esc(m.email || "") + '</small><span class="pf-papel ' + esc(papel) + '">' + esc(PAPEL[papel] || papel) + '</span></span><span class="pf-sta">' + IC.seta + "</span></button>" +
        '<div class="pf-apar" role="radiogroup" aria-label="Aparência"><span>Aparência</span>' + [["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]].map(function (x) { return '<button type="button" role="radio" data-apar="' + x[0] + '" aria-checked="' + (self.aparencia.v == x[0]) + '">' + x[1] + "</button>"; }).join("") + "</div>" +
        grupo("Conta",
          item("editar", IC.perfil, "Editar perfil") +
          item("senha", IC.senha, "Senha e segurança") +
          (document.getElementById("sino") ? item("avisos", IC.sino, "Notificações", sinoOn() ? "Ativadas" : "Desligadas") : "") +
          (papel == "membro" && !fs.length ? "" : item("forms", IC.form, "Meus formulários", papel == "admin" ? "Todos" : String(fs.length))) +
          (urna ? item("urna", IC.urna, "Apuração da urna", urna == "admin" ? "Admin" : "Leitura") : "") +
          (ped && ped.length ? item("pedidos", IC.sino, "Pedidos para mim", pedNovos ? '<b class="pf-bolha">' + pedNovos + "</b>" : String(ped.length)) : "")) +
        (papel == "admin" ? grupo("Gestão", item("acessos", IC.acessos, "Gerenciar acessos", pend ? '<b class="pf-bolha">' + pend + "</b>" : "") + (zap != null ? item("zap", IC.zap, "Conversas do WhatsApp", zap ? '<b class="pf-bolha">' + zap + "</b>" : "") : "") + item("avag", IC.sino, "Enviar notificação") + item("urnaac", IC.urna, "Acessos da urna")) : "") +
        grupo("App", item("sobre", IC.sobre, "Sobre o app")) +
        '<div class="pf-grupo pf-g-sair">' + item("sair", IC.sair, "Sair da conta", null, "perigo") + "</div>";
    }
    function tela(id, titulo, corpo) {
      sub = id;
      if (!(history.state && history.state.pf)) history.pushState(Object.assign({}, history.state, { t: "perfil", pf: id }), "", "#perfil");
      main.innerHTML = '<div class="bar pf-bar"><button type="button" class="pf-volta" data-pf="voltar" aria-label="Voltar">' + IC.volta + "</button><h1>" + titulo + "</h1></div>" + corpo + '<p class="msg" id="pf-msg" role="status"></p>';
      window.scrollTo(0, 0);
      if (self.animarTela) self.animarTela("ir");
    }
    var aviso = function (t, ruim) { var msg = main.querySelector("#pf-msg"); if (!msg) return; msg.textContent = t; msg.className = "msg" + (ruim ? "" : " ok"); msg.scrollIntoView({ behavior: "smooth", block: "nearest" }); };
    var formsHtml = function () { return papel == "admin" ? '<span class="pf-chip">Todos os formulários</span>' : (fs.length ? fs.map(function (f) { return '<span class="pf-chip">' + esc(f.title) + "</span>"; }).join("") : '<span class="mu">Nenhum formulário liberado ainda.</span>'); };

    function editar() {
      tela("editar", "Editar perfil",
        '<section class="card pf-cab"><label class="pf-foto" title="Alterar foto">' + av(m, "grande") + '<span class="pf-cam" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></span><input type="file" id="pf-arq" accept="image/*" hidden></label>' +
        '<div class="pf-id"><strong>' + esc(m.nome || "Sem nome") + '</strong><small>Toque na foto para trocar</small></div></section>' +
        '<section class="card pf-sec"><div class="f"><label class="q" for="pf-nome">Nome</label><div class="pf-linha"><input id="pf-nome" required minlength="2" maxlength="80" value="' + esc(m.nome || "") + '" autocomplete="name"><button class="btn sm" id="pf-salvar" type="button">Salvar</button></div></div>' +
        '<div class="pf-ver"><span>E-mail</span><b>' + esc(m.email || "—") + "</b></div>" +
        '<div class="pf-ver"><span>Função</span><b>' + esc(m.cargo || "—") + "</b></div>" +
        '<div class="pf-ver"><span>Acesso</span><b>' + esc(PAPEL[papel] || "—") + "</b></div>" +
        '<p class="mu pf-nota">Função e acesso são definidos por um administrador.</p></section>');
      main.querySelector("#pf-salvar").onclick = async function () {
        var n = main.querySelector("#pf-nome").value.trim();
        if (n.length < 2) return aviso("Digite seu nome.", 1);
        var r = await sb.rpc("atualizar_perfil", { p_nome: n, p_foto: null });
        if (r.error) return aviso("Não foi possível salvar o nome.", 1);
        eu = Object.assign(eu || {}, { nome: n }); m = eu; main.querySelector(".pf-id strong").textContent = n; topo(); aviso("Nome atualizado.");
      };
      main.querySelector("#pf-arq").onchange = async function (e) {
        var file = e.target.files[0]; if (!file) return;
        aviso("1 de 3 · Preparando a foto…");
        try {
          var blob = await quadrado(file, 400);
          var p = meuId + "/" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + ".jpg";
          aviso("2 de 3 · Enviando a foto…");
          var up = await sb.storage.from("avatares").upload(p, blob, { contentType: "image/jpeg", upsert: false });
          if (up.error) throw up.error;
          aviso("3 de 3 · Salvando no seu perfil…");
          var r = await sb.rpc("atualizar_perfil", { p_nome: null, p_foto: p });
          if (r.error) throw r.error;
          var antiga = eu && eu.foto;
          eu = Object.assign(eu || {}, { foto: p }); m = eu;
          if (antiga) sb.storage.from("avatares").remove([antiga]).catch(function () {});
          main.querySelector(".pf-foto .pf-av").outerHTML = av(eu, "grande"); topo(); aviso("Foto atualizada.");
        } catch (x) { aviso("Não foi possível trocar a foto. Tente outra imagem.", 1); }
        e.target.value = "";
      };
    }
    function senha() {
      tela("senha", "Senha e segurança",
        '<section class="card pf-sec"><p class="mu" style="margin-bottom:14px">Se você entra com o Google, pode criar uma senha aqui para entrar também com e-mail e senha.</p>' +
        '<div class="f"><label class="q" for="pf-s1">Nova senha</label><input id="pf-s1" type="password" autocomplete="new-password" minlength="8"></div>' +
        '<div class="f"><label class="q" for="pf-s2">Repita a nova senha</label><input id="pf-s2" data-igual="pf-s1" type="password" autocomplete="new-password" minlength="8"></div>' +
        '<button class="btn" id="pf-senha" type="button">Alterar senha</button></section>');
      main.querySelector("#pf-senha").onclick = async function () {
        var a = main.querySelector("#pf-s1").value, b = main.querySelector("#pf-s2").value;
        if (a.length < 8) return aviso("A senha precisa ter pelo menos 8 caracteres.", 1);
        if (a != b) return aviso("As duas senhas não são iguais.", 1);
        var bt = main.querySelector("#pf-senha"); bt.disabled = true;
        var r = await sb.auth.updateUser({ password: a });
        bt.disabled = false;
        if (r.error) return aviso(/same|igual|different/i.test(r.error.message || "") ? "A nova senha precisa ser diferente da atual." : /weak|fraca|character/i.test(r.error.message || "") ? "Escolha uma senha mais forte: letras e números." : "Não foi possível alterar a senha. Saia e entre de novo, e tente outra vez.", 1);
        main.querySelector("#pf-s1").value = main.querySelector("#pf-s2").value = "";
        aviso("Senha alterada.");
      };
    }
    // Quem pode ver o painel de apuração da urna: leitura (só vê) ou administrador (exclui, importa, tudo)
    async function urnaAcessos() {
      tela("urnaac", "Acessos da urna",
        '<section class="card pf-sec"><p class="mu" style="margin:0 0 12px">Escolha quem pode abrir o painel de apuração da urna. <b>Leitura</b>: só vê os resultados, sem os nomes de quem votou. <b>Administrador</b>: também exclui votos e importa dados.</p><div id="pf-ua"><span class="sk sk-s"></span><span class="sk sk-s"></span></div></section>' +
        '<section class="card pf-sec"><h3 class="pf-h3">Ligação com o painel</h3><p class="mu" id="pf-ust" style="margin:0 0 12px">Conferindo…</p><button class="btn sec" id="pf-ucf" type="button" hidden>Configurar o painel</button></section>');
      var $q = function (x) { return main.querySelector(x); };
      var NV = [["", "Sem acesso"], ["leitura", "Leitura"], ["admin", "Administrador"]];
      var r = await sb.rpc("urna_acessos_lista"), ls = r.data || [];
      $q("#pf-ua").innerHTML = ls.length ? ls.map(function (p) {
        var dono = p.papel == "admin";
        return '<div class="pf-ua"><span>' + esc(p.nome) + (dono ? "<small>Administrador do app</small>" : "") + '</span><select data-ua="' + esc(p.id) + '"' + (dono ? " disabled" : "") + ' aria-label="Acesso de ' + esc(p.nome) + '">' +
          NV.map(function (n) { return '<option value="' + n[0] + '"' + ((p.nivel || "") == n[0] ? " selected" : "") + ">" + n[1] + "</option>"; }).join("") + "</select></div>";
      }).join("") : '<p class="mu">Ninguém no app ainda.</p>';
      $q("#pf-ua").onchange = async function (e) {
        var sl = e.target.closest("[data-ua]"); if (!sl) return;
        sl.disabled = true;
        var q = await sb.rpc("urna_definir", { p_user: sl.dataset.ua, p_nivel: sl.value || null });
        sl.disabled = false;
        aviso(q.error ? "Não foi possível salvar." : sl.value ? "Acesso salvo." : "Acesso retirado.", !!q.error);
      };
      var st = $q("#pf-ust"), cf = $q("#pf-ucf");
      var t = await sb.functions.invoke("urna", { body: { acao: "contagem" } }).catch(function () { return {}; });
      var d = t && t.data;
      if (d && d.erro == "nao_configurado") { st.innerHTML = "Falta um passo: colocar a chave do Firebase (<b>FIREBASE_SA</b>) nos segredos das Edge Functions do Supabase."; }
      else if (d && d.lideres) { st.textContent = "Ligado ✓ · " + d.lideres.envios + " votos de liderados e " + d.voluntarios.envios + " de líderes até agora."; cf.hidden = false; cf.textContent = "Atualizar permissões"; }
      else { st.textContent = "Ainda sem ligação com o painel: " + ((d && d.erro) || "tente de novo em instantes."); cf.hidden = false; }
      cf.onclick = async function () {
        cf.disabled = true; cf.textContent = "Configurando…";
        var c = await sb.functions.invoke("urna", { body: { acao: "configurar" } }).catch(function (e) { return { error: e }; });
        cf.disabled = false; cf.textContent = "Atualizar permissões";
        var cd = c && c.data;
        if (cd && cd.ok && cd.duvida) aviso("Regras publicadas. O login antigo do painel tem mais de uma conta (" + cd.duvida.join(", ") + "), então nenhuma foi mantida. Use o painel por aqui, pelo app.");
        else if (cd && cd.ok) aviso("Painel configurado: regras de acesso publicadas" + (cd.contas ? " e " + cd.contas + " conta(s) do login antigo mantida(s) como administrador." : "."));
        else aviso("Não foi possível configurar: " + ((cd && cd.erro) || "erro"), 1);
      };
    }

    function avisarAgenda() {
      var MOD = [
        ["📅 Agenda", "📅 Agenda atualizada", "Houve mudança na agenda da igreja. Toque para conferir.", "agenda"],
        ["✨ App", "✨ App atualizado", "Tem novidade no app. Toque para conferir!", "inicio"],
        ["📢 Aviso", "📢 Aviso da igreja", "", "inicio"],
        ["🙏 Oração", "🙏 Pedido de oração", "", "inicio"]
      ];
      tela("avag", "Enviar notificação",
        '<section class="card pf-sec"><p class="mu" style="margin-bottom:12px">Vai para todos que usam o app e ativaram as notificações. Escolha um modelo ou escreva do seu jeito.</p>' +
        '<div class="pf-mods">' + MOD.map(function (m, i) { return '<button type="button" class="pf-mod' + (i == 0 ? " on" : "") + '" data-mod="' + i + '">' + m[0] + "</button>"; }).join("") + "</div>" +
        '<div class="f"><label class="q" for="pf-avt">Título</label><input id="pf-avt" required maxlength="80"></div>' +
        '<div class="f"><label class="q" for="pf-avm">Mensagem</label><textarea id="pf-avm" required rows="3" maxlength="240"></textarea></div>' +
        '<div class="f"><label class="q" for="pf-avi">Ao tocar, abre</label><select id="pf-avi"><option value="inicio">Início</option><option value="agenda">Agenda</option></select></div>' +
        '<p class="q" style="margin:4px 0 6px">Prévia</p><div class="pf-prev"><span class="pf-prev-app">VerboMarcolândia · agora</span><b id="pf-pvt"></b><span id="pf-pvm"></span></div>' +
        '<div class="f"><span class="q">Quando enviar</span><div class="pf-mods pf-qd"><button type="button" class="pf-mod on" data-qd="agora">Agora</button><button type="button" class="pf-mod" data-qd="prog">⏰ Programar</button></div></div>' +
        '<div class="pf-prog" hidden><div class="pf-prog-l"><div class="f"><label class="q" for="pf-avd">Dia</label><input id="pf-avd" required type="date"></div><div class="f"><label class="q" for="pf-avh">Hora</label><input id="pf-avh" required type="time"></div></div>' +
        '<div class="f"><label class="q" for="pf-avr">Repetir</label><select id="pf-avr"><option value="nao">Não repetir</option><option value="dia">Todo dia, nesse horário</option><option value="semana">Toda semana, nesse dia e horário</option></select></div></div>' +
        '<button class="btn" id="pf-avok" type="button">Enviar para todos</button></section>' +
        '<section class="card pf-sec" id="pf-progs" hidden><h3 class="pf-h3">Programadas</h3><div id="pf-progl"></div></section>');
      var $q = function (x) { return main.querySelector(x); }, t = $q("#pf-avt"), tx = $q("#pf-avm"), ir = $q("#pf-avi"), bt = $q("#pf-avok");
      var prev = function () { $q("#pf-pvt").textContent = t.value.trim() || "Título"; $q("#pf-pvm").textContent = tx.value.trim() || "Mensagem"; };
      var usa = function (i) { var m = MOD[i]; t.value = m[1]; tx.value = m[2]; ir.value = m[3]; main.querySelectorAll(".pf-mod").forEach(function (b) { b.classList.toggle("on", b.dataset.mod == i); }); prev(); if (!m[2]) tx.focus(); };
      main.querySelector(".pf-mods").onclick = function (e) { var b = e.target.closest("[data-mod]"); if (b) usa(+b.dataset.mod); };
      t.oninput = tx.oninput = prev; usa(0);
      // Programar: escolhe dia/hora (e se repete); o servidor confere a cada minuto e envia na hora certa
      var prog = false, dd = $q("#pf-avd"), hh = $q("#pf-avh"), rr = $q("#pf-avr"), z = function (n) { return String(n).padStart(2, "0"); };
      var ag = new Date(Date.now() + 60 * 6e4); dd.value = ag.getFullYear() + "-" + z(ag.getMonth() + 1) + "-" + z(ag.getDate()); hh.value = z(ag.getHours()) + ":00";
      var hj = new Date(); dd.min = hj.getFullYear() + "-" + z(hj.getMonth() + 1) + "-" + z(hj.getDate());
      $q(".pf-qd").onclick = function (e) {
        var b = e.target.closest("[data-qd]"); if (!b) return; prog = b.dataset.qd == "prog";
        main.querySelectorAll("[data-qd]").forEach(function (x) { x.classList.toggle("on", x == b); });
        $q(".pf-prog").hidden = !prog; bt.textContent = prog ? "Programar notificação" : "Enviar para todos";
      };
      var REP = { nao: "", dia: " · todo dia", semana: " · toda semana" };
      var quando = function (iso) { var d = new Date(iso); return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" }) + " às " + z(d.getHours()) + ":" + z(d.getMinutes()); };
      var lista = async function () {
        var r = await sb.rpc("avisos_programados_lista"), ls = r.data || [];
        $q("#pf-progs").hidden = !ls.length;
        $q("#pf-progl").innerHTML = ls.map(function (a) {
          return '<div class="pf-pg"><div><b>' + esc(a.titulo) + "</b><span>" + esc(a.msg) + "</span><small>⏰ " + esc(quando(a.enviar_em)) + REP[a.repetir] + '</small></div><button type="button" class="lk" data-cancel="' + a.id + '">Cancelar</button></div>';
        }).join("");
      };
      $q("#pf-progl").onclick = async function (e) {
        var b = e.target.closest("[data-cancel]"); if (!b || !confirm("Cancelar esta notificação programada?")) return;
        var r = await sb.rpc("cancelar_aviso_programado", { p_id: +b.dataset.cancel });
        if (r.error) return aviso("Não foi possível cancelar.", 1);
        aviso("Notificação cancelada."); lista();
      };
      lista();
      bt.onclick = async function () {
        if (!t.value.trim() || !tx.value.trim()) return aviso("Preencha o título e a mensagem.", 1);
        if (prog) {
          if (!dd.value || !hh.value) return aviso("Escolha o dia e a hora.", 1);
          var qd = new Date(dd.value + "T" + hh.value);
          if (isNaN(qd) || qd < new Date()) return aviso("Escolha um horário que ainda não passou.", 1);
          bt.disabled = true;
          var rp = await sb.rpc("programar_aviso", { p_titulo: t.value.trim(), p_msg: tx.value.trim(), p_ir: ir.value, p_quando: qd.toISOString(), p_repetir: rr.value });
          bt.disabled = false;
          if (rp.error) return aviso("Não foi possível programar agora.", 1);
          aviso("Programada para " + quando(qd) + REP[rr.value] + ".");
          return lista();
        }
        if (!confirm("Enviar esta notificação para todos do app?")) return;
        bt.disabled = true;
        var r = await sb.rpc("enviar_aviso", { p_titulo: t.value.trim(), p_msg: tx.value.trim(), p_ir: ir.value });
        bt.disabled = false;
        if (r.error) return aviso("Não foi possível enviar agora.", 1);
        aviso("Notificação enviada! Quem tem as notificações ativadas vai receber.");
      };
    }
    function meusForms() {
      tela("forms", "Meus formulários", '<section class="card pf-sec"><div class="pf-chips">' + formsHtml() + '</div><p class="mu pf-nota">Os formulários são liberados por um administrador.</p></section>');
    }
    async function sobre() {
      var v = "";
      try { v = ((await caches.keys()).find(function (k) { return /^forms-v\d+/.test(k); }) || "").replace("forms-v", ""); } catch (e) {}
      tela("sobre", "Sobre o app",
        '<section class="card pf-sobre"><img src="icone-192.png" alt="" width="72" height="72"><strong>VerboMarcolândia</strong><small>Verbo da Vida Marcolândia</small>' + (v ? '<span class="pf-chip">Versão ' + esc(v) + "</span>" : "") +
        '<p class="mu">Agenda, Maná Diário, avisos e formulários da igreja num só lugar. O app se atualiza sozinho.</p></section>');
    }
    function avisos() {
      var b = document.getElementById("sino"); if (!b) return;
      b.click();
      [1200, 3500].forEach(function (t) { setTimeout(function () { var el = main.querySelector('[data-pfv="avisos"]'); if (el) el.textContent = sinoOn() ? "Ativadas" : "Desligadas"; }, t); });
    }

    main.onclick = function (e) {
      var ap = e.target.closest("[data-apar]");
      if (ap) { self.aparencia.muda(ap.dataset.apar); main.querySelectorAll("[data-apar]").forEach(function (x) { x.setAttribute("aria-checked", x == ap); }); return; }
      var t = e.target.closest("[data-pf]"); if (!t || !main.contains(t)) return;
      var k = t.dataset.pf;
      if (k == "voltar") return history.back();
      if (k == "editar") return editar();
      if (k == "senha") return senha();
      if (k == "forms") return meusForms();
      if (k == "sobre") return sobre();
      if (k == "avag") return avisarAgenda();
      if (k == "urna") return self.abrirUrna && self.abrirUrna();
      if (k == "urnaac") return urnaAcessos();
      if (k == "avisos") return avisos();
      if (k == "pedidos") { var np = document.querySelector('nav [data-t="pedidos"]'); if (np) np.click(); return; }
      if (k == "zap") { var nz = document.querySelector('nav [data-t="conversas"]'); if (nz) nz.click(); return; }
      if (k == "acessos") { var n = document.querySelector('nav [data-t="acessos"]'); if (n) n.click(); return; }
      if (k == "sair") { var s = document.getElementById("sair"); if (s) s.click(); }
    };
    pfVolta = function () { if (main.querySelector(".pf-bar") && sub && !(history.state && history.state.pf) && (history.state || {}).t == "perfil") { lista(); if (self.animarTela && self.voltaAnima && self.voltaAnima()) self.animarTela("volta"); } };
    lista();
  }
  function quadrado(file, lado) {
    return new Promise(function (ok, falha) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, m = Math.min(w, h);
        var cv = document.createElement("canvas"); cv.width = cv.height = lado;
        cv.getContext("2d").drawImage(img, (w - m) / 2, (h - m) / 2, m, m, 0, 0, lado, lado);
        URL.revokeObjectURL(u); cv.toBlob(function (b) { b ? ok(b) : falha(new Error("imagem")); }, "image/jpeg", 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(u); falha(new Error("imagem")); };
      img.src = u;
    });
  }

  // ---------- Acessos: cartões recolhidos (toque para abrir) ----------
  document.addEventListener("click", function (e) {
    var t = e.target.closest(".mb.ac .mi"); if (!t) return;
    var c = t.closest(".mb.ac"); c.classList.toggle("aberto"); t.setAttribute("aria-expanded", c.classList.contains("aberto"));
  });
  document.addEventListener("keydown", function (e) {
    if ((e.key == "Enter" || e.key == " ") && e.target.matches && e.target.matches(".mb.ac .mi")) { e.preventDefault(); e.target.click(); }
  });

  self.Perfil = { abrir: abrir, iniciar: iniciar, av: av };
})();
