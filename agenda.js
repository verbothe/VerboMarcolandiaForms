// Agenda unificada: Marcolândia + igrejas do círculo (Ministério/Campina Grande, Petrolina, Araripina).
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var IGREJAS = {
    marcolandia: { n: "Marcolândia", c: "#E07A3F" },
    ministerio: { n: "Ministério (Campina Grande)", curto: "Ministério", c: "#E3B95A" },
    petrolina: { n: "Petrolina", c: "#6CC08B" },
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
    cache = (r.data || []).sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : niver(a) - niver(b); }); cacheEm = Date.now();
    return cache;
  }
  var filtros = function () { try { return JSON.parse(localStorage.getItem("agenda-filtros") || "{}"); } catch (e) { return {}; } };
  var salvaFiltros = function (f) { try { localStorage.setItem("agenda-filtros", JSON.stringify(f)); } catch (e) {} };
  // Aniversários (de nascimento e de casamento) são lembretes, não eventos da igreja: cor, cartão e filtro próprios
  var NIVER = { c: "#E58FB0" };
  var niver = function (e) { return e.tipo == "aniversario" || e.tipo == "casamento"; };
  var nomeNiver = function (e) { return String(e.titulo).replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, "").replace(/^\s*(anivers[aá]rio(\s+de\s+casamento)?|niver|bodas|casamento)(\s*[-–:]\s*|\s+(d[aeo]s?\s+)?)/i, "").trim() || e.titulo; };
  var corDe = function (e) { return niver(e) ? NIVER.c : (IGREJAS[e.igreja] || {}).c || "#fff"; };
  var visivel = function (e, f) { return f["so-conjunto"] ? e.conjunto : !f[(niver(e) ? "google" : e.igreja) + "-off"]; };

  // ---------- Peças reaproveitadas na tela de Início ----------
  function pontos(evs) {
    var cores = []; evs.forEach(function (e) { var c = corDe(e); if (cores.indexOf(c) < 0) cores.push(c); });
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
    if (niver(e)) return '<button type="button" class="ag-nv" data-ag-ev="' + e.id + '"><span class="ag-nv-i" aria-hidden="true">' + (e.tipo == "casamento" ? "💍" : "🎂") + '</span><span class="ag-tx"><small>' + (e.tipo == "casamento" ? "Aniversário de casamento" : "Aniversário") + (comData ? " · " + esc(dataCurta(e.data)) : "") + "</small><strong>" + esc(nomeNiver(e)) + "</strong></span></button>";
    var ig = { n: (IGREJAS[e.igreja] || {}).n || e.igreja, c: corDe(e) };
    var quando = (comData ? dataCurta(e.data) + (e.data_fim && e.data_fim != e.data ? " – " + dataCurta(e.data_fim) : "") : "") + (e.hora ? (comData ? " · " : "") + hora(e.hora) + (e.hora_fim ? " às " + hora(e.hora_fim) : "") : (comData ? "" : "Dia todo"));
    return '<button type="button" class="ag-ev" data-ag-ev="' + e.id + '" style="--c:' + ig.c + '"><span class="ag-barra"></span><span class="ag-tx"><strong>' + (/🎂|💍/.test(e.titulo) ? "" : e.tipo == "aniversario" ? "🎂 " : e.tipo == "casamento" ? "💍 " : "") + esc(e.titulo) + "</strong><small>" + esc(quando) + (e.local ? " · " + esc(e.local) : "") + '</small><span class="ag-tags"><span class="ag-ig">' + esc(nomeIgreja(e.igreja)) + "</span>" + (e.conjunto ? '<span class="ag-cj">Todas as igrejas</span>' : "") + (e.origem == "google" ? '<span class="ag-gg">Google Agenda</span>' : "") + "</span></span></button>";
  }

  // ---------- Detalhe / edição (folha que sobe) ----------
  function folha(ctx, e, aoSalvar) {
    var novo = !e || !e.id, ed = podeEditar() && !(e && e.origem == "google");
    e = e || { igreja: "marcolandia", data: hoje(), conjunto: false };
    var fundo = document.createElement("div");
    fundo.className = "ep-folha-fundo";
    var campo = function (id, rot, html) { return '<div class="f"><label class="q" for="' + id + '">' + rot + "</label>" + html + "</div>"; };
    var ro = ed ? "" : " disabled";
    fundo.innerHTML = '<div class="ep-folha ag-folha" role="dialog" aria-label="Evento"><div class="ep-folha-cab"><h3>' + (novo ? "Novo evento" : ed ? "Editar evento" : niver(e) ? (e.tipo == "casamento" ? "💍 " : "🎂 ") + esc(nomeNiver(e)) : esc(e.titulo)) + '</h3><button type="button" class="x" aria-label="Fechar">✕</button></div>' +
      (ed ? "" : '<p class="ag-ver">' + (niver(e) ? '<span class="ag-ig" style="--c:' + NIVER.c + '">' + (e.tipo == "casamento" ? "Aniversário de casamento" : "Aniversário") + "</span>" : '<span class="ag-ig" style="--c:' + (IGREJAS[e.igreja] || {}).c + '">' + esc((IGREJAS[e.igreja] || {}).n || e.igreja) + "</span>") + (e.conjunto ? '<span class="ag-cj">Todas as igrejas</span>' : "") + (e.origem == "google" ? '<span class="ag-gg">Google Agenda</span>' : "") + "</p><p><b>" + esc(dataLonga(e.data)) + (e.data_fim && e.data_fim != e.data ? " até " + esc(dataLonga(e.data_fim)) : "") + "</b>" + (e.hora ? "<br>" + hora(e.hora) + (e.hora_fim ? " às " + hora(e.hora_fim) : "") : "") + (e.local ? "<br>" + esc(e.local) : "") + (e.ministro ? "<br>🎤 Ministro: " + esc(e.ministro) : "") + "</p>" + (e.descricao ? '<p class="mu">' + esc(e.descricao).replace(/\n/g, "<br>") + "</p>" : "") + (e.origem == "google" ? '<p class="mu ag-gnota">Este evento vem do Google Agenda. Para alterar, edite por lá: o app atualiza sozinho em até 15 minutos.</p>' : "")) +
      (ed ? '<form class="ag-form">' +
        campo("ag-ig", "Agenda de", '<select id="ag-ig">' + Object.keys(IGREJAS).map(function (k) { return '<option value="' + k + '"' + (e.igreja == k ? " selected" : "") + ">" + IGREJAS[k].n + "</option>"; }).join("") + "</select>") +
        campo("ag-t", "Nome do evento", '<input id="ag-t" maxlength="160" required value="' + esc(e.titulo || "") + '" placeholder="Ex.: Congresso de Jovens">') +
        campo("ag-mi", "Ministro (opcional)", '<input id="ag-mi" maxlength="120" list="ag-mil" autocomplete="off" value="' + esc(e.ministro || "") + '" placeholder="Ex.: Pr Nino"><datalist id="ag-mil"></datalist><small class="mu ag-dica">Se a pessoa usa o app, ela recebe um aviso de que vai ministrar.</small>') +
        '<div class="g2">' + campo("ag-d", "Data", '<input id="ag-d" type="date" required value="' + esc(e.data || "") + '">') + campo("ag-h", "Horário (opcional)", '<input id="ag-h" type="time" value="' + esc((e.hora || "").slice(0, 5)) + '">') + "</div>" +
        '<div class="g2">' + campo("ag-df", "Termina em (opcional)", '<input id="ag-df" data-depois="ag-d" type="date" value="' + esc(e.data_fim || "") + '">') + campo("ag-hf", "Até (opcional)", '<input id="ag-hf" type="time" value="' + esc((e.hora_fim || "").slice(0, 5)) + '">') + "</div>" +
        campo("ag-l", "Local (opcional)", '<input id="ag-l" maxlength="160" value="' + esc(e.local || "") + '" placeholder="Ex.: Verbo da Vida Petrolina">') +
        campo("ag-ds", "Observações (opcional)", '<textarea id="ag-ds" rows="3" maxlength="2000">' + esc(e.descricao || "") + "</textarea>") +
        '<label class="ep-sw"><input type="checkbox" id="ag-cj"' + (e.conjunto ? " checked" : "") + '><span></span>Evento para todas as igrejas</label>' +
        '<p class="msg" id="ag-msg" role="alert"></p><div class="ep-acoes">' + (novo ? "" : '<button type="button" class="btn sec sm ep-perigo" id="ag-del">Excluir</button>') + '<button class="btn" id="ag-ok">' + (novo ? "Adicionar" : "Salvar") + "</button></div></form>" : "") + "</div>";
    document.body.appendChild(fundo);
    var fecha = function () { fundo.classList.add("saindo"); setTimeout(function () { fundo.remove(); }, 220); };
    fundo.onclick = function (ev) { if (ev.target == fundo || ev.target.closest(".x")) fecha(); };
    if (!ed) return;
    var $ = function (s) { return fundo.querySelector(s); };
    try { // sugestões: quem tem acesso ao app
      ctx.sb.from("members").select("nome").in("role", ["admin", "diretoria", "lideranca", "acolhe", "membro"]).then(function (r) {
        (r.data || []).forEach(function (m) { if (m.nome) { var o = document.createElement("option"); o.value = m.nome; $("#ag-mil").appendChild(o); } });
      }, function () {});
    } catch (x) {}
    $(".ag-form").onsubmit = async function (ev) {
      ev.preventDefault();
      var corpo = { igreja: $("#ag-ig").value, titulo: $("#ag-t").value.trim(), data: $("#ag-d").value, hora: $("#ag-h").value || null, data_fim: $("#ag-df").value || null, hora_fim: $("#ag-hf").value || null, local: $("#ag-l").value.trim(), ministro: $("#ag-mi").value.trim() || null, descricao: $("#ag-ds").value.trim(), conjunto: $("#ag-cj").checked };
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


  // ---------- Importar agenda (foto ou PDF → IA → conferência → confirmar) ----------
  var nz = function (t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); };
  function paraBase64(arq) {
    return new Promise(function (ok, erro) {
      if (arq.type == "application/pdf" || !/^image\//.test(arq.type)) {
        var fr = new FileReader(); fr.onload = function () { ok({ tipo: arq.type || "application/pdf", base64: String(fr.result).split(",")[1] }); }; fr.onerror = erro; fr.readAsDataURL(arq); return;
      }
      var url = URL.createObjectURL(arq), img = new Image();
      img.onload = function () {
        var m = 2000, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, m / Math.max(w, h));
        var c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        ok({ tipo: "image/jpeg", base64: c.toDataURL("image/jpeg", 0.88).split(",")[1] });
      };
      img.onerror = function () { URL.revokeObjectURL(url); erro(new Error("imagem")); };
      img.src = url;
    });
  }
  function importar(ctx, aoSalvar, pend, escrita) {
    var fundo = document.createElement("div"); fundo.className = "ep-folha-fundo";
    fundo.innerHTML = '<div class="ep-folha ag-folha ag-imp" role="dialog" aria-label="Importar agenda"><div class="ep-folha-cab"><h3>Importar agenda</h3><button type="button" class="x" aria-label="Fechar">✕</button></div><div class="ag-imp-c"></div></div>';
    document.body.appendChild(fundo);
    var c = fundo.querySelector(".ag-imp-c"), $ = function (q) { return fundo.querySelector(q); };
    var fecha = function () { fundo.classList.add("saindo"); setTimeout(function () { fundo.remove(); }, 220); };
    fundo.onclick = function (ev) { if (ev.target == fundo || ev.target.closest(".x")) fecha(); };
    var igreja = pend ? pend.igreja : "marcolandia", arqs = [], texto = "";

    var passo1 = function (msg) {
      c.innerHTML = '<p class="mu ag-imp-ajuda">Envie as fotos ou o PDF da agenda (do mês ou do ano). A IA lê os eventos e você confere tudo antes de salvar.</p>' +
        '<div class="f"><label class="q" for="ai-ig">Esta agenda é de</label><select id="ai-ig">' + Object.keys(IGREJAS).map(function (k) { return '<option value="' + k + '"' + (k == igreja ? " selected" : "") + ">" + IGREJAS[k].n + "</option>"; }).join("") + "</select></div>" +
        '<label class="ag-drop"><input type="file" id="ai-arq" accept="image/*,application/pdf" multiple hidden><b>Escolher fotos ou PDF</b><small>' + (arqs.length ? arqs.length + " arquivo(s): " + esc(arqs.map(function (a) { return a.name; }).join(", ")) : "Até 12 arquivos, 15 MB no total") + "</small></label>" +
        '<p class="msg" role="alert">' + esc(msg || "") + '</p><div class="ep-acoes"><button class="btn" id="ai-ler"' + (arqs.length ? "" : " disabled") + ">Ler agenda</button></div>";
      $("#ai-ig").onchange = function () { igreja = this.value; };
      $("#ai-arq").onchange = function () { arqs = [].slice.call(this.files || []).slice(0, 12); passo1(); };
      $("#ai-ler").onclick = ler;
    };
    // Agenda escrita: a pessoa digita ou cola, a IA organiza e a conferência abre aqui mesmo
    var passoTexto = function (msg) {
      fundo.querySelector("h3").textContent = "Escrever agenda";
      c.innerHTML = '<p class="mu ag-imp-ajuda">Cole aqui a mensagem da agenda (do WhatsApp, por exemplo) ou escreva do seu jeito, com data, evento e quem ministra. A IA organiza e o cartaz sai pronto.</p>' +
        '<div class="f"><label class="q" for="ai-tx">Agenda do mês</label><textarea id="ai-tx" rows="11" maxlength="6000" placeholder="Fevereiro 2027&#10;02/02 Culto do Espírito Santo - Mona&#10;04/02 Super Quintas - Dhjuam&#10;07/02 Culto de Ceia - Pr. Nino&#10;13/02 Culto de Jovens">' + esc(texto) + "</textarea></div>" +
        '<p class="msg" role="alert">' + esc(msg || "") + '</p><div class="ep-acoes"><button class="btn" id="ai-org">Criar cartaz</button></div>';
      $("#ai-org").onclick = organizar;
    };
    // O cartaz não mexe na agenda do app: os eventos só entram se a pessoa tocar em "Adicionar" e confirmar a conferência
    var prontoCartaz = function (p) {
      var evs = p.resultado.eventos.map(function (e) { return Object.assign({ igreja: igreja }, e); }), d = deYmd(evs[0].data);
      ctx.sb.from("agenda_importacoes").update({ status: "descartado" }).eq("id", p.id).then(function () { aoSalvar && aoSalvar(); }, function () {});
      Cartaz.abrir(evs, d.getFullYear(), d.getMonth(), function () { pend = p; fundo.querySelector("h3").textContent = "Adicionar na agenda"; conferir(evs, p.resultado.observacao); });
    };
    var organizar = async function () {
      texto = $("#ai-tx").value.trim();
      if (texto.length < 10) return ($(".msg").textContent = "Escreva a agenda antes de continuar.");
      var parou = false, idImp = null, descarta = function () { if (idImp) ctx.sb.from("agenda_importacoes").update({ status: "descartado" }).eq("id", idImp).then(function () {}, function () {}); };
      var etapa = etapas(c, { nomes: ["Enviar o texto", "Organizar com a IA", "Montar o cartaz"], dica: "Costuma levar de 5 a 15 segundos. Se sair, você recebe uma notificação quando o cartaz estiver pronto.",
        cancelar: function () { parou = true; descarta(); passoTexto("Cancelado. O texto continua aqui."); } });
      etapa(0);
      try {
        var ins = await ctx.sb.from("agenda_importacoes").insert({ igreja: igreja }).select("id").single();
        if (ins.error) throw ins.error;
        idImp = ins.data.id; if (parou) return descarta();
        var r = await ctx.sb.functions.invoke("importar-agenda", { body: { id: idImp, texto: texto } });
        if (parou) return;
        if (r.error) throw r.error;
        etapa(1);
        for (var i = 0; i < 40 && fundo.isConnected && !parou; i++) {
          await new Promise(function (ok) { setTimeout(ok, 2000); });
          if (parou) return;
          var p = (await ctx.sb.from("agenda_importacoes").select("id,igreja,status,resultado,erro").eq("id", ins.data.id).single()).data;
          if (parou) return;
          if (!p || p.status == "lendo") continue;
          var evs = (p.resultado || {}).eventos || [];
          if (p.status == "pronto" && evs.length) { etapa(2); passoTexto(); return prontoCartaz(p); }
          await ctx.sb.from("agenda_importacoes").update({ status: "descartado" }).eq("id", p.id); // o texto continua na tela para tentar de novo
          return passoTexto(p.erro || "Não encontramos eventos com data. Coloque o dia de cada evento, por exemplo 07/02.");
        }
        if (fundo.isConnected && !parou) passoTexto("Está demorando mais que o normal. Você recebe uma notificação quando terminar.");
      } catch (e) { if (!parou) passoTexto("Não foi possível organizar agora. Confira a internet e tente de novo."); }
    };
    var ler = async function () {
      var parou = false, caminhos = [], limpaEnvio = function () { if (caminhos.length) ctx.sb.storage.from("agendas").remove(caminhos).catch(function () {}); };
      var etapa = etapas(c, { nomes: ["Enviar os arquivos", "Iniciar a leitura"], dica: "Fique no app só até terminar o envio.", cancelar: function () { parou = true; passo1("Envio cancelado."); } });
      try {
        var uid = (await ctx.sb.auth.getUser()).data.user.id, id = (self.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
        for (var i = 0; i < arqs.length; i++) {
          if (parou) return limpaEnvio();
          etapa(0, (i + 1) + " de " + arqs.length);
          var a = await paraBase64(arqs[i]), bin = atob(a.base64), u8 = new Uint8Array(bin.length);
          for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
          var cam = uid + "/" + id + "/" + (i + 1) + (a.tipo == "application/pdf" ? ".pdf" : ".jpg");
          var up = await ctx.sb.storage.from("agendas").upload(cam, new Blob([u8], { type: a.tipo }), { contentType: a.tipo, upsert: true });
          if (up.error) throw up.error;
          caminhos.push(cam);
        }
        if (parou) return limpaEnvio();
        etapa(1); c.querySelector(".tr-etapas button").remove(); // daqui em diante a leitura já é do servidor
        var ins = await ctx.sb.from("agenda_importacoes").insert({ id: id, igreja: igreja, arquivos: caminhos });
        if (ins.error) throw ins.error;
        var r = await ctx.sb.functions.invoke("importar-agenda", { body: { id: id } });
        var d = r.data;
        if (r.error) { try { d = await r.error.context.json(); } catch (e) { d = null; } }
        if (!d || d.erro) return passo1((d && d.erro) || "Não foi possível iniciar a leitura. Tente de novo.");
        c.innerHTML = '<div class="ag-lendo"><span class="ag-ok">✓</span><b>Arquivos enviados!</b><small>A IA está lendo a agenda de ' + esc(IGREJAS[igreja].n) + '. Pode usar o app ou sair dele: você recebe uma notificação quando estiver pronta para conferir.</small><button class="btn sm" id="ai-fim">Entendi</button></div>';
        $("#ai-fim").onclick = function () { fecha(); aoSalvar && aoSalvar(); };
      } catch (e) { if (parou) return limpaEnvio(); passo1("Não foi possível enviar os arquivos. Confira a internet e tente de novo."); }
    };
    var conferir = async function (novos, obs) {
      var existentes = [];
      try { existentes = (await ctx.sb.from("agenda_eventos").select("*").eq("igreja", igreja).neq("origem", "google").order("data")).data || []; } catch (e) {}
      var meses = {}; novos.forEach(function (e) { meses[e.data.slice(0, 7)] = 1; });
      novos.forEach(function (e) {
        var se = Cartaz.separa(e), mesmo = function (x) { return x.data == e.data && nz(Cartaz.separa(x).tema) == nz(se.tema); };
        var igual = existentes.find(function (x) { return mesmo(x) && nz(Cartaz.separa(x).ministro) == nz(se.ministro); });
        var mudou = !igual && existentes.find(mesmo) || !igual && existentes.find(function (x) { return nz(x.titulo) == nz(e.titulo) && x.data.slice(0, 7) == e.data.slice(0, 7) && !novos.some(function (n) { return n !== e && n.data == x.data && nz(n.titulo) == nz(x.titulo); }); });
        e._estado = igual ? "igual" : mudou ? "mudou" : "novo"; e._id = (igual || mudou || {}).id; e._sel = !igual;
        var antes = igual || mudou; // o que a agenda nova não diz (horário, local) continua como estava
        if (antes) { e.hora = e.hora || String(antes.hora || "").slice(0, 5) || null; e.hora_fim = e.hora_fim || antes.hora_fim; e.local = e.local || antes.local; e.descricao = e.descricao || antes.descricao; e._campo = !!antes.ministro; }
        if (igual && (String(igual.hora || "").slice(0, 5) != (e.hora || "") || (igual.local || "") != (e.local || "") || !!igual.conjunto != !!e.conjunto)) { e._estado = "mudou"; e._sel = true; }
      });
      var sumiram = existentes.filter(function (x) { return meses[x.data.slice(0, 7)] && !novos.some(function (n) { return n._id == x.id; }); });
      sumiram.forEach(function (x) { x._sel = false; });
      var ROT = { novo: "Novo", mudou: "Atualizar", igual: "Já está na agenda" };
      var desenha = function () {
        var grupos = {}; novos.forEach(function (e, i) { (grupos[e.data.slice(0, 7)] = grupos[e.data.slice(0, 7)] || []).push(i); });
        var n = novos.filter(function (e) { return e._sel; }).length + sumiram.filter(function (x) { return x._sel; }).length;
        c.innerHTML = '<p class="mu ag-imp-ajuda"><b>' + novos.length + "</b> eventos encontrados na agenda de " + esc(IGREJAS[igreja].n) + ". Confira, ajuste o que precisar e confirme." + (obs ? "<br><i>" + esc(obs) + "</i>" : "") + "</p>" +
          Object.keys(grupos).sort().map(function (k) {
            var p = k.split("-");
            return '<div class="ag-imp-mes"><h4>' + MESES[+p[1] - 1].replace(/^./, function (x) { return x.toUpperCase(); }) + " " + p[0] + '</h4><button type="button" class="in-link" data-ai-mes="' + k + '">Marcar todos</button></div>' + grupos[k].map(function (i) {
              var e = novos[i];
              return '<div class="ag-ie' + (e._sel ? "" : " off") + '" data-i="' + i + '"><label class="ag-ck"><input type="checkbox" data-ai="sel"' + (e._sel ? " checked" : "") + '></label><div class="ag-ie-c">' +
                '<input class="ag-ie-t" data-ai="titulo" value="' + esc(e.titulo) + '" maxlength="160" aria-label="Nome do evento">' +
                '<div class="ag-ie-l"><input type="date" data-ai="data" value="' + esc(e.data) + '" aria-label="Data"><input type="time" data-ai="hora" value="' + esc(e.hora || "") + '" aria-label="Horário">' + (e.data_fim ? '<small>até ' + esc(dataCurta(e.data_fim)) + "</small>" : "") + "</div>" +
                '<input class="ag-ie-loc" data-ai="local" value="' + esc(e.local || "") + '" placeholder="Local" maxlength="160" aria-label="Local">' +
                '<div class="ag-ie-l"><label class="ag-cjck"><input type="checkbox" data-ai="conjunto"' + (e.conjunto ? " checked" : "") + '> Todas as igrejas</label><span class="ag-est ' + e._estado + '">' + ROT[e._estado] + "</span></div></div></div>";
            }).join("");
          }).join("") +
          (sumiram.length ? '<div class="ag-imp-mes"><h4>Não aparecem mais nesta agenda</h4></div><p class="mu ag-imp-ajuda">Marque os que devem ser removidos do app.</p>' + sumiram.map(function (x, j) {
            return '<label class="ag-ie rem' + (x._sel ? "" : " off") + '"><span class="ag-ck"><input type="checkbox" data-rm="' + j + '"' + (x._sel ? " checked" : "") + '></span><div class="ag-ie-c"><b>' + esc(x.titulo) + "</b><small>" + esc(dataLonga(x.data)) + (x.hora ? " · " + hora(x.hora) : "") + "</small></div></label>";
          }).join("") : "") +
          '<p class="msg" id="ai-msg" role="alert"></p><div class="ep-acoes ag-imp-rod"><button type="button" class="btn sec sm" id="ai-volta">' + (pend ? "Descartar" : "Outros arquivos") + '</button><button class="btn" id="ai-ok"' + (n ? "" : " disabled") + ">Confirmar " + (n == 1 ? "1 alteração" : n + " alterações") + "</button></div>";
        c.oninput = c.onchange = function (ev) {
          var t = ev.target;
          if (t.dataset.rm != null) { sumiram[+t.dataset.rm]._sel = t.checked; return desenha(); }
          var w = t.closest(".ag-ie"); if (!w || !t.dataset.ai) return; var e = novos[+w.dataset.i], k = t.dataset.ai;
          if (k == "sel") { e._sel = t.checked; return desenha(); }
          if (k == "conjunto") e.conjunto = t.checked; else e[k] = t.value || (k == "hora" ? null : "");
          if (ev.type == "change" && !e._sel) { e._sel = true; desenha(); }
        };
        c.onclick = function (ev) {
          var b = ev.target.closest("[data-ai-mes]"); if (!b) return;
          var todos = novos.filter(function (e) { return e.data.slice(0, 7) == b.dataset.aiMes; }), lig = !todos.every(function (e) { return e._sel; });
          todos.forEach(function (e) { e._sel = lig; }); desenha();
        };
        $("#ai-volta").onclick = pend ? async function () { if (!confirm("Descartar esta leitura?")) return; await ctx.sb.from("agenda_importacoes").update({ status: "descartado" }).eq("id", pend.id); fecha(); aoSalvar && aoSalvar(); } : function () { arqs = []; passo1(); };
        $("#ai-ok").onclick = salvar;
      };
      var salvar = async function () {
        var btn = $("#ai-ok"); btn.disabled = true; btn.textContent = "Salvando…";
        var limpa = function (e) { return { igreja: igreja, titulo: String(e.titulo || "").trim(), data: e.data, hora: e.hora || null, data_fim: e.data_fim && e.data_fim > e.data ? e.data_fim : null, hora_fim: e.hora_fim || null, local: String(e.local || "").trim(), descricao: e.descricao || "", conjunto: !!e.conjunto, origem: "importado" }; };
        var sel = novos.filter(function (e) { return e._sel && e.titulo && e.data; });
        var ins = sel.filter(function (e) { return !e._id; }).map(limpa), atu = sel.filter(function (e) { return e._id; }), rem = sumiram.filter(function (x) { return x._sel; }).map(function (x) { return x.id; });
        var erros = 0, total = ins.length + atu.length + rem.length, conta = function (n) { btn.textContent = "Salvando " + n + " de " + total + "…"; };
        conta(ins.length || 1);
        if (ins.length) { var r = await ctx.sb.from("agenda_eventos").insert(ins); if (r.error) erros++; }
        for (var i = 0; i < atu.length; i++) { conta(ins.length + i + 1); var novo = limpa(atu[i]), sp = Cartaz.separa(atu[i]);
          if (atu[i]._campo && sp.ministro) { novo.titulo = sp.tema; novo.ministro = sp.ministro; } // evento que já usa o campo Ministro
          var u = await ctx.sb.from("agenda_eventos").update(novo).eq("id", atu[i]._id); if (u.error) erros++; }
        if (rem.length) { conta(total); var d = await ctx.sb.from("agenda_eventos").delete().in("id", rem); if (d.error) erros++; }
        cache = null;
        if (erros) { $("#ai-msg").textContent = "Parte das alterações não foi salva. Confira a agenda e tente de novo."; btn.disabled = false; btn.textContent = "Tentar de novo"; return; }
        if (pend) await ctx.sb.from("agenda_importacoes").update({ status: "concluido" }).eq("id", pend.id);
        fecha(); aoSalvar && aoSalvar(sel.length ? sel[0].data : null);
      };
      desenha();
    };
    if (pend && escrita) { passoTexto(); prontoCartaz(pend); }
    else if (pend) { fundo.querySelector("h3").textContent = "Conferir agenda de " + IGREJAS[pend.igreja].n; conferir((pend.resultado || {}).eventos || [], (pend.resultado || {}).observacao); } else if (escrita) passoTexto(); else passo1();
  }
  async function verCartaz(ctx, dia) {
    var d = deYmd(dia);
    try { Cartaz.abrir(await dados(ctx.sb), d.getFullYear(), d.getMonth()); } catch (e) { alert("Não foi possível abrir o cartaz. Confira a internet e tente de novo."); }
  }

  // ---------- Leituras em andamento / prontas ----------
  var IMPV = { lendo: 0, pronto: 1, erro: 2 }, timer = null;
  async function pendentes(sb) {
    if (!podeEditar()) return [];
    try { var r = await sb.from("agenda_importacoes").select("id,igreja,status,resultado,erro,created_at").in("status", ["lendo", "pronto", "erro"]).order("created_at", { ascending: false }).limit(10); return r.data || []; } catch (e) { return []; }
  }
  var ha = function (em) { var s = Math.max(0, Math.round((Date.now() - new Date(em)) / 1000)); return "Começou há " + (s < 60 ? s + " segundos." : Math.floor(s / 60) + " min."); };
  function avisos(lista) {
    return lista.map(function (p) {
      var n = ((p.resultado || {}).eventos || []).length, ig = esc((IGREJAS[p.igreja] || {}).n || p.igreja);
      if (p.status == "lendo" && Date.now() - new Date(p.created_at).getTime() > 4 * 60000) { p.status = "erro"; p.erro = "A leitura demorou demais. Envie os arquivos de novo."; }
      if (p.status == "lendo") return '<div class="ag-av lendo"><span class="ag-giro p"></span><span><b>Lendo a agenda de ' + ig + "…</b><small>" + ha(p.created_at) + " Você recebe uma notificação quando terminar.</small></span>" + '<button type="button" class="in-link" data-imp-x="' + p.id + '">Cancelar</button></div>';
      if (p.status == "pronto" && n && p.resultado.escrito) return '<button type="button" class="ag-av pronto" data-imp="' + p.id + '"><span class="ag-ok p">✓</span><span><b>Cartaz da agenda pronto</b><small>' + (n == 1 ? "1 evento" : n + " eventos") + "</small></span><em>Ver</em></button>";
      if (p.status == "pronto") return '<button type="button" class="ag-av pronto" data-imp="' + p.id + '"><span class="ag-ok p">✓</span><span><b>Agenda de ' + ig + " pronta</b><small>" + (n == 1 ? "1 evento" : n + " eventos") + " para conferir</small></span><em>Conferir</em></button>";
      return '<div class="ag-av erro"><span class="ag-ok p er">!</span><span><b>Não foi possível ler a agenda de ' + ig + "</b><small>" + esc(p.erro || "Tente de novo.") + '</small></span><button type="button" class="in-link" data-imp-x="' + p.id + '">Dispensar</button></div>';
    }).join("");
  }
  async function ligarAvisos(ctx, alvo, aoMudar) {
    var lista = await pendentes(ctx.sb);
    if (!alvo.isConnected) return;
    alvo.innerHTML = avisos(lista);
    alvo.onclick = async function (ev) {
      var b = ev.target.closest("[data-imp],[data-imp-x]"); if (!b) return;
      if (b.dataset.impX) { await ctx.sb.from("agenda_importacoes").update({ status: "descartado" }).eq("id", b.dataset.impX); return ligarAvisos(ctx, alvo, aoMudar); }
      var p = lista.find(function (x) { return x.id == b.dataset.imp; }); if (p) importar(ctx, function (d) { cache = null; aoMudar && aoMudar(d); }, p, !!((p.resultado || {}).escrito && p.resultado.eventos.length));
    };
    clearTimeout(timer);
    if (lista.some(function (p) { return p.status == "lendo"; })) timer = setTimeout(function () { if (alvo.isConnected && !document.hidden) ligarAvisos(ctx, alvo, aoMudar); }, 8000);
  }

  // ---------- Página Agenda ----------
  var est = { modo: "mes", ano: null, m: null, sel: null };
  async function abrir(ctx, opcoes) {
    var main = ctx.main; opcoes = opcoes || {};
    await meuPapel(ctx.sb);
    if (est.ano == null) { var d = new Date(); est.ano = d.getFullYear(); est.m = d.getMonth(); est.sel = hoje(); }
    if (opcoes.dia) { est.sel = opcoes.dia; var dd = deYmd(opcoes.dia); est.ano = dd.getFullYear(); est.m = dd.getMonth(); }
    main.innerHTML = '<div class="bar"><h1>Agenda</h1>' + (podeEditar() ? '<div class="ep-topo"><button class="btn sec sm" id="ag-imp">Importar</button><button class="btn sm" id="ag-novo">+ Evento</button></div>' : "") + '</div><div id="ag-avisos" class="ag-avisos"></div><div id="ag-corpo"><section class="card"><span class="sk sk-t"></span><span class="sk sk-s"></span></section></div>';
    var evs;
    try { evs = await dados(ctx.sb); } catch (x) { main.querySelector("#ag-corpo").innerHTML = '<div class="vazio"><p>Não foi possível carregar a agenda. Puxe a tela para atualizar.</p></div>'; return; }
    var redesenha = function (dia) { abrir(ctx, dia ? { dia: dia } : {}); };
    ligarAvisos(ctx, main.querySelector("#ag-avisos"), redesenha);
    var desenha = function () {
      var f = filtros(), vis = evs.filter(function (e) { return visivel(e, f); });
      var chips = Object.keys(IGREJAS).map(function (k) { return '<button type="button" class="ag-chip' + (f[k + "-off"] || f["so-conjunto"] ? "" : " on") + '" data-ag-f="' + k + '" style="--c:' + IGREJAS[k].c + '"><i></i>' + esc(nomeIgreja(k)) + "</button>"; }).join("") +
        '<button type="button" class="ag-chip' + (f["google-off"] || f["so-conjunto"] ? "" : " on") + '" data-ag-f="google" style="--c:' + NIVER.c + '"><i></i>Aniversários</button>' +
        '<button type="button" class="ag-chip cj' + (f["so-conjunto"] ? " on" : "") + '" data-ag-f="so-conjunto"><i></i>Todas as igrejas</button>';
      var corpo;
      if (est.modo == "mes") {
        var doDia = vis.filter(function (e) { return cobre(e, est.sel); });
        corpo = '<section class="card ag-cal"><div class="ag-cab"><button type="button" class="ep-mini" data-ag-nav="-1" aria-label="Mês anterior">‹</button><strong>' + MESES[est.m].replace(/^./, function (c) { return c.toUpperCase(); }) + " de " + est.ano + '</strong><button type="button" class="ep-mini" data-ag-nav="1" aria-label="Próximo mês">›</button></div>' + mes(vis, est.ano, est.m, est.sel) + (podeEditar() ? '<div class="ag-mes-ac"><button type="button" class="btn sec sm" data-ag-escrever>Escrever agenda</button><button type="button" class="btn sm" data-ag-cartaz>Cartaz do mês</button></div>' : "") + "</section>" +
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
      if (b.dataset.agEscrever != null) return importar(ctx, redesenha, null, true);
      if (b.dataset.agCartaz != null) return verCartaz(ctx, ymd(new Date(est.ano, est.m, 1)));
      if (b.dataset.agModo) { est.modo = b.dataset.agModo; return desenha(); }
      if (b.dataset.agNav) { est.m += +b.dataset.agNav; if (est.m < 0) { est.m = 11; est.ano--; } if (est.m > 11) { est.m = 0; est.ano++; } return desenha(); }
      if (b.dataset.agDia) { est.sel = b.dataset.agDia; return desenha(); }
      if (b.dataset.agEv) return folha(ctx, evs.find(function (e) { return e.id == b.dataset.agEv; }), redesenha);
    };
    var nv = main.querySelector("#ag-novo"); if (nv) nv.onclick = function () { folha(ctx, { igreja: "marcolandia", data: est.sel || hoje(), conjunto: false }, redesenha); };
    var im = main.querySelector("#ag-imp"); if (im) im.onclick = function () { importar(ctx, redesenha); };
    if (opcoes.novo && nv) nv.click();
  }

  self.Agenda = { corDe: corDe, niver: niver, nomeNiver: nomeNiver, limpar: function () { cache = null; }, ligarAvisos: ligarAvisos, abrir: abrir, dados: dados, papel: meuPapel, podeEditar: podeEditar, folha: folha, semana: semana, mes: mes, item: item, cobre: cobre, IGREJAS: IGREJAS, ymd: ymd, deYmd: deYmd, hoje: hoje, dataLonga: dataLonga, hora: hora, visivel: visivel, filtros: filtros };
})();
