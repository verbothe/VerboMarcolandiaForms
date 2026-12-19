// Meu perfil: foto, nome, dados de acesso (só leitura) e troca de senha. Também o avatar no topo.
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var PAPEL = { admin: "Administrador", lideranca: "Liderança", acolhe: "Equipe do Acolhe", pendente: "Aguardando aprovação", removido: "Acesso removido" };
  var sb = null, eu = null, meuId = null;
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

  // ---------- Página ----------
  async function abrir(ctx) {
    sb = ctx.sb; var main = ctx.main;
    main.innerHTML = '<div class="bar"><h1>Meu perfil</h1></div><section class="card"><span class="sk sk-t"></span><span class="sk sk-s"></span></section>';
    try { await carregaEu(); } catch (e) {}
    var papel = "";
    try { papel = (await sb.rpc("meu_acesso")).data || ""; } catch (e) {}
    var m = eu || {}, fs = ctx.forms();
    var forms = papel == "admin" ? '<span class="pf-chip">Todos os formulários</span>' : (fs.length ? fs.map(function (f) { return '<span class="pf-chip">' + esc(f.title) + "</span>"; }).join("") : '<span class="mu">Nenhum formulário liberado ainda.</span>');
    main.innerHTML =
      '<div class="bar"><h1>Meu perfil</h1></div>' +
      '<section class="card pf-cab"><label class="pf-foto" title="Alterar foto">' + av(m, "grande") + '<span class="pf-cam" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg></span><input type="file" accept="image/*" id="pf-arq" hidden aria-label="Alterar foto"></label>' +
      '<div class="pf-id"><strong id="pf-nm">' + esc(m.nome || "Sem nome") + "</strong><small>" + esc(m.email || "") + '</small><span class="pf-papel ' + esc(papel) + '">' + esc(PAPEL[papel] || papel) + "</span></div></section>" +
      '<section class="card pf-sec"><h3 class="pf-h">Dados pessoais</h3>' +
      '<div class="f"><label class="q" for="pf-nome">Nome</label><div class="pf-linha"><input id="pf-nome" maxlength="80" value="' + esc(m.nome || "") + '" autocomplete="name"><button class="btn sm" id="pf-salvar" type="button">Salvar</button></div></div>' +
      '<div class="pf-ver"><span>E-mail</span><b>' + esc(m.email || "—") + "</b></div>" +
      '<div class="pf-ver"><span>Função</span><b>' + esc(m.cargo || "—") + "</b></div>" +
      '<div class="pf-ver"><span>Acesso</span><b>' + esc(PAPEL[papel] || "—") + "</b></div>" +
      '<div class="pf-ver col"><span>Formulários</span><div class="pf-chips">' + forms + "</div></div>" +
      '<p class="mu pf-nota">Função, acesso e formulários são definidos por um administrador.</p></section>' +
      '<section class="card pf-sec"><h3 class="pf-h">Segurança</h3>' +
      '<div class="f"><label class="q" for="pf-s1">Nova senha</label><input id="pf-s1" type="password" autocomplete="new-password" minlength="8"></div>' +
      '<div class="f"><label class="q" for="pf-s2">Repita a nova senha</label><input id="pf-s2" type="password" autocomplete="new-password" minlength="8"></div>' +
      '<button class="btn sec" id="pf-senha" type="button">Alterar senha</button></section>' +
      '<button class="btn sec pf-sair" id="pf-sair" type="button">Sair da conta</button>' +
      '<p class="msg" id="pf-msg" role="status"></p>';
    var msg = main.querySelector("#pf-msg");
    var aviso = function (t, ruim) { msg.textContent = t; msg.className = "msg" + (ruim ? "" : " ok"); msg.scrollIntoView({ behavior: "smooth", block: "nearest" }); };
    main.querySelector("#pf-salvar").onclick = async function () {
      var n = main.querySelector("#pf-nome").value.trim();
      if (n.length < 2) return aviso("Digite seu nome.", 1);
      var r = await sb.rpc("atualizar_perfil", { p_nome: n, p_foto: null });
      if (r.error) return aviso("Não foi possível salvar o nome.", 1);
      eu = Object.assign(eu || {}, { nome: n }); main.querySelector("#pf-nm").textContent = n; topo(); aviso("Nome atualizado.");
    };
    main.querySelector("#pf-arq").onchange = async function (e) {
      var file = e.target.files[0]; if (!file) return;
      aviso("Enviando foto…");
      try {
        var blob = await quadrado(file, 400);
        var p = meuId + "/" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + ".jpg";
        var up = await sb.storage.from("avatares").upload(p, blob, { contentType: "image/jpeg", upsert: false });
        if (up.error) throw up.error;
        var r = await sb.rpc("atualizar_perfil", { p_nome: null, p_foto: p });
        if (r.error) throw r.error;
        var antiga = eu && eu.foto;
        eu = Object.assign(eu || {}, { foto: p });
        if (antiga) sb.storage.from("avatares").remove([antiga]).catch(function () {});
        main.querySelector(".pf-foto .pf-av").outerHTML = av(eu, "grande"); topo(); aviso("Foto atualizada.");
      } catch (x) { aviso("Não foi possível trocar a foto. Tente outra imagem.", 1); }
      e.target.value = "";
    };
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
    main.querySelector("#pf-sair").onclick = function () { var s = document.getElementById("sair"); if (s) s.click(); };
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
