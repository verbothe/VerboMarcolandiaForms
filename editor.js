// Editor de formulários (administrador): criar, editar, reordenar, condições, mídia e prévia.
(function () {
  "use strict";
  var FX = self.FX, esc = FX.esc, T = FX.tipos, IC = FX.icones, OP = FX.opcoes;
  var PAINEL = { "relatorio-culto": ["data", "dia", "ministro", "adultos", "criancas", "visitantes", "nascimento", "espirito", "cura"], acolhe: ["data", "nome", "telefone", "desejo", "entregou", "visitando"] };
  var C, ed = null, aba = "campos", abertoI = -1, raiz;
  var $ = function (s, r) { return (r || raiz).querySelector(s); }, $$ = function (s, r) { return Array.prototype.slice.call((r || raiz).querySelectorAll(s)); };
  var sujo = function () { C.setDirty(true); var b = $("#ep-salvar"); if (b) b.classList.add("pendente"); };
  var limpo = function () { C.setDirty(false); var b = $("#ep-salvar"); if (b) b.classList.remove("pendente"); };
  var novoId = function (rotulo) {
    var base = String(rotulo || "campo").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 24) || "campo";
    if (/^\d/.test(base)) base = "c_" + base;
    var id = base, n = 2; while (ed.fields.some(function (f) { return f.id == id; })) id = base + "_" + n++;
    return id;
  };
  var slugDe = function (t) {
    var base = String(t || "formulario").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "formulario";
    if (base.length < 2) base = "form-" + base;
    var s = base, n = 2; while (C.forms().some(function (f) { return f.slug == s; })) s = base + "-" + n++;
    return s;
  };
  var info = function (t, ruim) { var e = $("#ep-info"); if (!e) return; e.textContent = t; e.className = "msg" + (ruim ? "" : " ok"); if (!ruim) setTimeout(function () { if (e.textContent == t) e.textContent = ""; }, 4000); };

  function abrir(ctx, slug) {
    C = ctx; raiz = C.main; leitura = false;
    var fs = C.forms();
    if (!slug && !restaurado) { restaurado = true; var g = lido(); if (g.slug && !g.leitura && fs.some(function (x) { return x.slug == g.slug; })) { aba = g.aba || "campos"; slug = g.slug; } }
    if (!slug) { ed = null; limpo(); guarda({}); return lista(); }
    var f = fs.find(function (x) { return x.slug == slug; });
    if (!f) { ed = null; return lista(); }
    ed = JSON.parse(JSON.stringify(f)); ed.config = ed.config || {}; if (ed.ativo == null) ed.ativo = true;
    abertoI = -1; limpo(); desenha(); guarda({ slug: ed.slug, aba: aba });
    raiz.scrollTop = 0;
  }
  var linkDe = function (slug) { return new URL("./?f=" + encodeURIComponent(slug), location.href).href; };
  var leitura = false, restaurado = false;
  var guarda = function (v) { try { sessionStorage.setItem("ep", JSON.stringify(v || {})); } catch (x) {} };
  var lido = function () { try { return JSON.parse(sessionStorage.getItem("ep") || "{}"); } catch (x) { return {}; } };
  function lista() {
    var fs = C.forms();
    if (!fs.length) return leitura ? (raiz.innerHTML = '<div class="bar"><h1>Formulários</h1></div><div class="vazio"><p>Nenhum formulário liberado para você.</p></div>') : telaVazia();
    raiz.innerHTML = '<div class="bar"><h1>Formulários</h1>' + (leitura ? '' : '<button class="btn sm" id="ep-novo">+ Novo</button>') + '</div>' +
      '<div class="ep-forms-lista">' + fs.slice().sort(function (a, b) { return (a.ativo === false) - (b.ativo === false); }).map(function (f, i, arr) {
        var n = C.respostas(f.slug), q = FX.campos(f.fields).length, aberto = f.ativo !== false;
        var titulo = !aberto && (i == 0 || arr[i - 1].ativo !== false) ? '<h3 class="ep-grupo">Desativados</h3><p class="mu ep-grupo-tx">Não recebem novas respostas. Os dados continuam na Caixa de entrada.</p>' : "";
        return titulo + '<article class="ep-fc' + (aberto ? "" : " off") + '" data-slug="' + esc(f.slug) + '">' +
          '<div class="ep-fc-top"><button type="button" class="ep-fc-abre" data-ep-editar="' + esc(f.slug) + '"><div class="ep-fc-tx"><strong>' + esc(f.title) + '</strong><small><span class="ep-st ' + (aberto ? "on" : "off") + '">' + (aberto ? "Ativo" : "Desativado") + "</span> · " + q + " pergunta" + (q == 1 ? "" : "s") + " · " + n + " resposta" + (n == 1 ? "" : "s") + '</small></div><span class="ep-fc-seta" aria-hidden="true">›</span></button>' +
          (leitura ? "" : '<label class="ep-sw ep-fc-sw" title="' + (aberto ? "Desativar" : "Ativar") + '"><input type="checkbox" data-ep-ativo="' + esc(f.slug) + '"' + (aberto ? " checked" : "") + ' aria-label="Formulário ativo"><span></span></label>') + "</div>" +
          '<div class="ep-fc-link"><span class="ep-fc-url">' + esc(linkDe(f.slug).replace(/^https?:\/\//, "")) + '</span>' +
          '<button type="button" class="ep-mini ep-fc-b" data-ep-copiar="' + esc(f.slug) + '" aria-label="Copiar link" title="Copiar link"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg></button>' +
          '<button type="button" class="ep-mini ep-fc-b" data-ep-partilhar="' + esc(f.slug) + '" aria-label="Compartilhar" title="Compartilhar"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13"/></svg></button>' +
          '<a class="ep-mini ep-fc-b" href="' + esc(linkDe(f.slug)) + '" target="_blank" rel="noopener" aria-label="Abrir formulário" title="Abrir"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/></svg></a></div></article>';
      }).join("") + '</div><p class="msg" id="ep-info" role="status"></p>';
    if (!leitura) $("#ep-novo").onclick = novoForm;
    $$("[data-ep-ativo]").forEach(function (t) { t.onchange = async function () {
      var slug = t.dataset.epAtivo, f = C.forms().find(function (x) { return x.slug == slug; }), liga = t.checked;
      if (!liga && !confirm("Desativar “" + f.title + "”?\n\nEle para de receber respostas e o link mostra que está fechado. Nada é apagado: as respostas continuam na Caixa de entrada e você pode reativar quando quiser.")) { t.checked = true; return; }
      t.disabled = true;
      var r = await C.sb.from("forms").update({ ativo: liga, updated_at: new Date().toISOString() }).eq("slug", slug);
      if (r.error) { t.checked = !liga; t.disabled = false; return info("Não foi possível " + (liga ? "ativar." : "desativar."), 1); }
      f.ativo = liga; C.setForms(C.forms()); lista(); info(liga ? "Formulário ativado." : "Formulário desativado. Os dados continuam guardados.");
    }; });
    $$("[data-ep-editar]").forEach(function (b) { b.onclick = function () { if (leitura) return verForm(b.dataset.epEditar); aba = "campos"; abrir(C, b.dataset.epEditar); }; });
    $$("[data-ep-copiar]").forEach(function (b) { b.onclick = async function () { var l = linkDe(b.dataset.epCopiar); try { await navigator.clipboard.writeText(l); b.classList.add("ok"); info("Link copiado!"); setTimeout(function () { b.classList.remove("ok"); }, 1500); } catch (e) { prompt("Copie o link:", l); } }; });
    $$("[data-ep-partilhar]").forEach(function (b) { b.onclick = async function () { var f = C.forms().find(function (x) { return x.slug == b.dataset.epPartilhar; }), l = linkDe(f.slug); if (navigator.share) { try { await navigator.share({ title: f.title, text: f.title, url: l }); } catch (e) {} } else { try { await navigator.clipboard.writeText(l); info("Link copiado!"); } catch (e) { prompt("Copie o link:", l); } } }; });
  }
  function voltar() { if (C.isDirty() && !confirm("Há alterações não salvas. Voltar sem salvar?")) return; restaurado = true; abrir(C); }
  function telaVazia() {
    raiz.innerHTML = '<div class="bar"><h1>Formulários</h1><button class="btn" id="ep-novo">+ Novo formulário</button></div><div class="vazio"><img src="marca.png" alt="" width="64"><p>Nenhum formulário ainda.</p></div>';
    $("#ep-novo").onclick = novoForm;
  }
  function desenha() {
    var link = linkDe(ed.slug);
    raiz.innerHTML =
      '<button type="button" class="ep-voltar" id="ep-voltar">‹ Formulários</button>' +
      '<div class="bar ep-bar-ed"><h1 class="ep-h1">' + (ed.ativo === false ? '<i class="ep-off" title="Fechado"></i>' : "") + esc(ed.title) + '</h1><div class="ep-topo"><button class="btn" id="ep-salvar">Salvar</button></div></div>' +
      '<div class="ep-abas-w"><div class="ep-abas" role="tablist">' + [["campos", "Campos"], ["config", "Configurações"], ["previa", "Prévia"]].map(function (a) { return '<button role="tab" aria-selected="' + (aba == a[0]) + '" data-ep-aba="' + a[0] + '"' + (aba == a[0] ? ' class="on"' : "") + ">" + a[1] + "</button>"; }).join("") + "</div></div>" +
      '<div id="ep-corpo"></div><p class="msg" id="ep-info" role="status"></p>';
    $("#ep-voltar").onclick = voltar;
    $("#ep-salvar").onclick = salvar;
    $$("[data-ep-aba]").forEach(function (b) { b.onclick = function () { aba = b.dataset.epAba; $$("[data-ep-aba]").forEach(function (x) { x.classList.toggle("on", x == b); x.setAttribute("aria-selected", x == b); }); corpo(); }; });
    if (C.isDirty()) $("#ep-salvar").classList.add("pendente");
    corpo();
    raiz.dataset.link = link;
  }
  function corpo() { if (ed) guarda({ slug: ed.slug, aba: aba }); ({ campos: campos, config: config, previa: previa })[aba](); }

  // ---------- Aba Campos ----------
  function resumo(f) {
    var t = T[f.type] || { n: f.type }, partes = [t.n];
    if (f.required && !T[f.type].x) partes.push("obrigatória");
    if (f.cond && f.cond.campo) { var p = ed.fields.find(function (x) { return x.id == f.cond.campo; }); partes.push("condicional" + (p ? ": " + (p.label || "").slice(0, 18) : "")); }
    return partes.join(" · ");
  }
  function campos() {
    var c = $("#ep-corpo");
    c.innerHTML = '<div class="ep-lista">' + ed.fields.map(item).join("") + "</div>" +
      (ed.fields.length ? "" : '<div class="vazio"><p>Este formulário ainda não tem campos.</p></div>') +
      '<button class="btn ep-add" id="ep-add"><span>+</span> Adicionar campo</button>';
    $("#ep-add").onclick = function () { escolherTipo(ed.fields.length); };
    ligaLista();
  }
  function item(f, i) {
    var aberto = i == abertoI;
    return '<div class="ep-item' + (aberto ? " aberto" : "") + (T[f.type].x ? " exib" : "") + '" data-i="' + i + '">' +
      '<div class="ep-cab"><span class="ep-alca" aria-label="Arrastar para reordenar" title="Arrastar">' + "<svg viewBox='0 0 24 24' aria-hidden='true'><circle cx='9' cy='6' r='1.6'/><circle cx='15' cy='6' r='1.6'/><circle cx='9' cy='12' r='1.6'/><circle cx='15' cy='12' r='1.6'/><circle cx='9' cy='18' r='1.6'/><circle cx='15' cy='18' r='1.6'/></svg>" + "</span>" +
      '<span class="ep-ic">' + (IC[f.type] || "") + "</span>" +
      '<button class="ep-tt" type="button" data-ep="toggle"><strong>' + (esc(f.label) || '<em class="mu">Sem título</em>') + "</strong><small>" + esc(resumo(f)) + "</small></button>" +
      '<span class="ep-mv"><button type="button" class="ep-mini" data-ep="cima" aria-label="Subir"' + (i ? "" : " disabled") + '>↑</button><button type="button" class="ep-mini" data-ep="baixo" aria-label="Descer"' + (i < ed.fields.length - 1 ? "" : " disabled") + ">↓</button></span></div>" +
      (aberto ? '<div class="ep-cfg">' + cfgCampo(f, i) + "</div>" : "") + "</div>";
  }
  function inp(k, rot, v, extra) { return '<div class="f"><label class="q">' + rot + '</label><input data-ep-k="' + k + '" value="' + esc(v == null ? "" : v) + '"' + (extra || "") + "></div>"; }
  function cfgCampo(f, i) {
    var t = f.type, x = T[t].x, h = "";
    var rotulos = { titulo: "Título", paragrafo: "Texto", imagem: "Legenda (opcional)", carrossel: "Legenda (opcional)", consentimento: "Texto do termo", divisor: "" };
    if (t == "paragrafo") h += '<div class="f"><label class="q">Texto</label><textarea data-ep-k="label" rows="4">' + esc(f.label) + "</textarea></div>";
    else if (t != "divisor") h += inp("label", rotulos[t] || "Pergunta", f.label, ' maxlength="200" placeholder="' + (x ? "" : "Ex.: Qual é o seu nome?") + '"');
    if (!x || t == "titulo") h += '<div class="f"><label class="q">' + (t == "titulo" ? "Subtítulo (opcional)" : "Descrição / ajuda (opcional)") + '</label><textarea data-ep-k="ajuda" rows="2" maxlength="500" placeholder="Aparece embaixo da pergunta">' + esc(f.ajuda || "") + "</textarea></div>";
    if (["text", "textarea", "email", "tel", "number"].indexOf(t) >= 0) h += inp("placeholder", "Texto de exemplo dentro do campo (opcional)", f.placeholder, ' maxlength="100"');
    if (t == "number") h += '<div class="g2">' + inp("min", "Mínimo", f.min, ' type="number"') + inp("max", "Máximo", f.max, ' type="number"') + "</div>";
    if (OP.indexOf(t) >= 0) h += opcoes(f);
    if (["yesno", "radio", "select"].indexOf(t) >= 0) h += '<div class="f"><label class="q" for="ep-pd' + i + '">Resposta que já vem marcada (opcional)</label><select id="ep-pd' + i + '" data-ep-k="padrao"><option value="">Nenhuma</option>' + (t == "yesno" ? ["Sim", "Não"] : f.options || []).filter(Boolean).map(function (o) { return "<option" + (o == f.padrao ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + '</select><small class="mu">Use só no que quase todos respondem igual. Nunca em cobrança, inscrição ou autorização para usar dados.</small></div>';
    if (t == "avaliacao") h += inp("max", "Quantidade de estrelas", f.max || 5, ' type="number" min="3" max="10"');
    if (t == "escala") h += '<div class="g2">' + inp("min", "De", f.min == null ? 0 : f.min, ' type="number"') + inp("max", "Até", f.max == null ? 10 : f.max, ' type="number"') + "</div>" + '<div class="g2">' + inp("rotMin", "Rótulo do início", f.rotMin, ' placeholder="Ex.: Nada provável"') + inp("rotMax", "Rótulo do fim", f.rotMax, ' placeholder="Ex.: Muito provável"') + "</div>";
    if (t == "foto" || t == "arquivo") h += inp("max", "Máximo de " + (t == "foto" ? "fotos" : "arquivos"), f.max || (t == "foto" ? 3 : 1), ' type="number" min="1" max="10"');
    if (t == "date") h += '<label class="ep-sw"><input type="checkbox" data-ep-k="hoje"' + (f.hoje !== false ? " checked" : "") + "><span></span>Já vir preenchido com a data de hoje</label>";
    if (t == "imagem" || t == "carrossel") h += midia(f, t == "carrossel");
    if (t == "carrossel") h += '<label class="ep-sw"><input type="checkbox" data-ep-k="auto"' + (f.auto ? " checked" : "") + "><span></span>Passar as imagens sozinho</label>";
    if (!x) h += '<label class="ep-sw"><input type="checkbox" data-ep-k="required"' + (f.required ? " checked" : "") + "><span></span>Resposta obrigatória</label>";
    h += condicao(f, i);
    h += '<div class="ep-acoes"><button type="button" class="btn sec sm" data-ep="duplicar">Duplicar</button><button type="button" class="btn sec sm ep-perigo" data-ep="excluir">Excluir</button><button type="button" class="btn sm" data-ep="toggle">Concluir</button></div>';
    return h;
  }
  function opcoes(f) {
    var o = f.options || [];
    return '<div class="f"><label class="q">Opções</label><div class="ep-ops">' + o.map(function (x, k) { return '<div class="ep-op"><input data-ep-op="' + k + '" value="' + esc(x) + '" maxlength="100" aria-label="Opção ' + (k + 1) + '"><button type="button" class="ep-mini" data-ep="op-rm" data-k="' + k + '" aria-label="Remover opção">✕</button></div>'; }).join("") +
      '</div><button type="button" class="btn sec sm" data-ep="op-add">+ Opção</button></div>';
  }
  function midia(f, varias) {
    var ims = f.imagens || [];
    return '<div class="f"><label class="q">' + (varias ? "Imagens" : "Imagem") + '</label><div class="ep-midia">' + ims.map(function (p, k) { return '<div class="ep-mm"><img src="' + esc(FX.urlMidia(p)) + '" alt=""><button type="button" data-ep="im-rm" data-k="' + k + '" aria-label="Remover imagem">✕</button>' + (varias && k ? '<button type="button" class="ep-mm-esq" data-ep="im-esq" data-k="' + k + '" aria-label="Mover para a esquerda">‹</button>' : "") + "</div>"; }).join("") +
      ((varias || !ims.length) ? '<label class="ep-up">' + IC.imagem + "<span>" + (varias ? "Adicionar imagens" : "Escolher imagem") + '</span><input type="file" accept="image/*" data-ep-up' + (varias ? " multiple" : "") + " hidden></label>" : "") + "</div></div>";
  }
  function condicao(f, i) {
    var cand = ed.fields.slice(0, i).filter(function (q) { return ["yesno", "radio", "multi", "select"].indexOf(q.type) >= 0 && q.label; });
    if (!cand.length) return "";
    var c = f.cond || {}, pai = cand.find(function (q) { return q.id == c.campo; });
    var vals = pai ? (pai.type == "yesno" ? ["Sim", "Não"] : pai.options || []) : [];
    return '<div class="ep-cond"><label class="ep-sw"><input type="checkbox" data-ep-k="usaCond"' + (c.campo ? " checked" : "") + "><span></span>Mostrar só quando outra resposta for…</label>" +
      (c.campo != null ? '<div class="g2"><select data-ep-k="condCampo" aria-label="Pergunta"><option value="">Escolha a pergunta</option>' + cand.map(function (q) { return '<option value="' + esc(q.id) + '"' + (q.id == c.campo ? " selected" : "") + ">" + esc(q.label.slice(0, 60)) + "</option>"; }).join("") + "</select>" +
        '<select data-ep-k="condValor" aria-label="Resposta"><option value="">Qualquer resposta</option>' + vals.map(function (v) { return '<option' + (v == c.valor ? " selected" : "") + ">" + esc(v) + "</option>"; }).join("") + "</select></div>" : "") + "</div>";
  }
  function redesenhaItem(i, foco) {
    var el = $('.ep-item[data-i="' + i + '"]'); if (!el) return campos();
    var tmp = document.createElement("div"); tmp.innerHTML = item(ed.fields[i], i); el.replaceWith(tmp.firstChild);
    if (foco) { var x = $('.ep-item[data-i="' + i + '"] ' + foco); if (x) x.focus(); }
  }
  function ligaLista() {
    var lista = $(".ep-lista");
    lista.oninput = function (e) {
      var t = e.target, it = t.closest(".ep-item"); if (!it) return;
      var f = ed.fields[+it.dataset.i], k = t.dataset.epK;
      if (t.dataset.epOp != null) { f.options[+t.dataset.epOp] = t.value; sujo(); return; }
      if (!k || t.type == "checkbox" || t.tagName == "SELECT") return;
      if (["min", "max"].indexOf(k) >= 0) f[k] = t.value === "" ? "" : +t.value; else f[k] = t.value;
      sujo();
      if (k == "label") { var s = it.querySelector(".ep-tt strong"); if (s) s.innerHTML = esc(t.value) || '<em class="mu">Sem título</em>'; }
    };
    lista.onchange = function (e) {
      var t = e.target, it = t.closest(".ep-item"); if (!it) return;
      var i = +it.dataset.i, f = ed.fields[i], k = t.dataset.epK;
      if (t.dataset.epUp != null) return enviarMidia(i, t.files);
      if (k == "required" || k == "auto") { f[k] = t.checked; sujo(); return redesenhaItem(i); }
      if (k == "padrao") { f.padrao = t.value; sujo(); return; }
      if (k == "hoje") { f.hoje = t.checked; sujo(); return; }
      if (k == "usaCond") { if (t.checked) f.cond = { campo: "", valor: "" }; else delete f.cond; sujo(); return redesenhaItem(i); }
      if (k == "condCampo") { f.cond = { campo: t.value, valor: "" }; sujo(); return redesenhaItem(i); }
      if (k == "condValor") { f.cond.valor = t.value; sujo(); return redesenhaItem(i); }
    };
    lista.onclick = function (e) {
      var b = e.target.closest("[data-ep]"); if (!b) return;
      var it = b.closest(".ep-item"), i = +it.dataset.i, f = ed.fields[i], a = b.dataset.ep;
      if (a == "toggle") { abertoI = abertoI == i ? -1 : i; campos(); var el = $('.ep-item[data-i="' + i + '"]'); if (el && abertoI == i) { el.scrollIntoView({ behavior: "smooth", block: "nearest" }); var l = el.querySelector('[data-ep-k="label"]'); if (l && !f.label) l.focus(); } return; }
      if (a == "cima" || a == "baixo") { var j = a == "cima" ? i - 1 : i + 1; mover(i, j); return; }
      if (a == "duplicar") { var c = JSON.parse(JSON.stringify(f)); c.id = novoId(f.label); c.label = f.label ? f.label + " (cópia)" : ""; ed.fields.splice(i + 1, 0, c); abertoI = i + 1; sujo(); return campos(); }
      if (a == "excluir") {
        var aviso = (PAINEL[ed.slug] || []).indexOf(f.id) >= 0 ? "\n\nAtenção: este campo alimenta o Painel, que deixará de contar esse dado." : "";
        if (!confirm("Excluir “" + (f.label || T[f.type].n) + "”? As respostas já recebidas continuam guardadas." + aviso)) return;
        ed.fields.splice(i, 1); ed.fields.forEach(function (q) { if (q.cond && q.cond.campo == f.id) delete q.cond; }); abertoI = -1; sujo(); return campos();
      }
      if (a == "op-add") { f.options = (f.options || []).concat("Opção " + ((f.options || []).length + 1)); sujo(); redesenhaItem(i); var ops = $$('.ep-item[data-i="' + i + '"] [data-ep-op]'); var u = ops[ops.length - 1]; if (u) { u.focus(); u.select(); } return; }
      if (a == "op-rm") { if ((f.options || []).length <= 1) return alert("A pergunta precisa de pelo menos uma opção."); f.options.splice(+b.dataset.k, 1); sujo(); return redesenhaItem(i); }
      if (a == "im-rm") { f.imagens.splice(+b.dataset.k, 1); sujo(); return redesenhaItem(i); }
      if (a == "im-esq") { var k = +b.dataset.k, im = f.imagens; var tmp = im[k]; im[k] = im[k - 1]; im[k - 1] = tmp; sujo(); return redesenhaItem(i); }
    };
    arrastar(lista);
  }
  function mover(i, j) {
    if (j < 0 || j >= ed.fields.length) return;
    var a = ed.fields; var x = a.splice(i, 1)[0]; a.splice(j, 0, x);
    if (abertoI == i) abertoI = j; else if (abertoI == j) abertoI = i;
    sujo(); campos();
    var el = $('.ep-item[data-i="' + j + '"]'); if (el) { el.classList.add("ep-movido"); }
  }
  function arrastar(lista) {
    lista.addEventListener("pointerdown", function (e) {
      var alca = e.target.closest(".ep-alca"); if (!alca) return;
      e.preventDefault();
      var el = alca.closest(".ep-item"), ini = +el.dataset.i, y0 = e.clientY, ph = document.createElement("div");
      var r = el.getBoundingClientRect();
      ph.className = "ep-vaga"; ph.style.height = r.height + "px";
      el.classList.add("ep-arrastando"); el.style.width = r.width + "px"; el.style.left = r.left + "px"; el.style.top = r.top + "px";
      el.parentNode.insertBefore(ph, el); document.body.appendChild(el);
      var mv = function (ev) {
        el.style.transform = "translateY(" + (ev.clientY - y0) + "px)";
        var irmaos = $$(".ep-item", lista), antes = null;
        for (var k = 0; k < irmaos.length; k++) { var rr = irmaos[k].getBoundingClientRect(); if (ev.clientY < rr.top + rr.height / 2) { antes = irmaos[k]; break; } }
        if (antes) lista.insertBefore(ph, antes); else lista.appendChild(ph);
        var sc = C.main; if (ev.clientY < 90) sc.scrollTop -= 12; else if (ev.clientY > innerHeight - 140) sc.scrollTop += 12;
      };
      var fim = function () {
        removeEventListener("pointermove", mv); removeEventListener("pointerup", fim); removeEventListener("pointercancel", fim);
        var nova = Array.prototype.indexOf.call(lista.children, ph);
        el.remove(); ph.remove();
        el.classList.remove("ep-arrastando"); el.removeAttribute("style");
        if (nova >= 0 && nova != ini) mover(ini, nova); else campos();
      };
      addEventListener("pointermove", mv); addEventListener("pointerup", fim); addEventListener("pointercancel", fim);
    });
  }
  function escolherTipo(pos) {
    var grupos = {};
    Object.keys(T).forEach(function (k) { (grupos[T[k].g] = grupos[T[k].g] || []).push(k); });
    var fundo = document.createElement("div");
    fundo.className = "ep-folha-fundo";
    fundo.innerHTML = '<div class="ep-folha" role="dialog" aria-label="Escolha o tipo de campo"><div class="ep-folha-cab"><h3>Adicionar campo</h3><button type="button" class="x" aria-label="Fechar">✕</button></div>' +
      Object.keys(grupos).map(function (g) { return "<h4>" + g + '</h4><div class="ep-tipos">' + grupos[g].map(function (k) { return '<button type="button" data-tipo="' + k + '"><span class="ep-ic">' + IC[k] + "</span>" + T[k].n + "</button>"; }).join("") + "</div>"; }).join("") + "</div>";
    document.body.appendChild(fundo);
    var fecha = function () { fundo.classList.add("saindo"); setTimeout(function () { fundo.remove(); }, 220); };
    fundo.onclick = function (e) {
      if (e.target == fundo || e.target.closest(".x")) return fecha();
      var b = e.target.closest("[data-tipo]"); if (!b) return;
      var t = b.dataset.tipo, f = { id: "", type: t, label: "", required: false };
      if (OP.indexOf(t) >= 0) f.options = ["Opção 1", "Opção 2"];
      if (t == "avaliacao") f.max = 5;
      if (t == "escala") { f.min = 0; f.max = 10; }
      if (t == "foto") f.max = 3;
      if (t == "arquivo") f.max = 1;
      if (t == "consentimento") { f.label = "Li e concordo com o uso dos meus dados pela igreja."; f.required = true; }
      if (t == "imagem" || t == "carrossel") f.imagens = [];
      f.id = novoId(f.label || T[t].n);
      ed.fields.splice(pos, 0, f); abertoI = pos; sujo(); fecha(); campos();
      var el = $('.ep-item[data-i="' + pos + '"]'); if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); var l = el.querySelector('[data-ep-k="label"]'); if (l) setTimeout(function () { l.focus(); }, 300); }
    };
  }
  async function enviarMidia(i, files) {
    var f = ed.fields[i]; f.imagens = f.imagens || [];
    var lista = Array.prototype.slice.call(files || []);
    if (f.type == "imagem") lista = lista.slice(0, 1);
    for (var k = 0; k < lista.length; k++) {
      info("Enviando imagem " + (k + 1) + " de " + lista.length + "…");
      var p = await subir(lista[k]); if (!p) return;
      if (f.type == "imagem") f.imagens = [p]; else f.imagens.push(p);
    }
    sujo(); redesenhaItem(i); info("Imagens adicionadas. Lembre de salvar.");
  }
  async function subir(file) {
    var arq = await reduzir(file, 1800);
    var ext = arq.type == "image/png" ? "png" : arq.type == "image/gif" ? "gif" : arq.type == "image/webp" ? "webp" : "jpg";
    var p = ed.slug + "/" + (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36)) + "." + ext;
    var r = await C.sb.storage.from("midia").upload(p, arq, { contentType: arq.type, upsert: false });
    if (r.error) { info("Não foi possível enviar a imagem: " + (r.error.message || "erro"), 1); return null; }
    return p;
  }
  function reduzir(file, m) {
    return new Promise(function (ok) {
      if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) return ok(file);
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () { var r = Math.min(1, m / Math.max(img.naturalWidth, img.naturalHeight)); if (r == 1 && file.type != "image/heic") { URL.revokeObjectURL(u); return ok(file); } var cv = document.createElement("canvas"); cv.width = Math.round(img.naturalWidth * r); cv.height = Math.round(img.naturalHeight * r); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u); cv.toBlob(function (b) { ok(b ? new File([b], "img.jpg", { type: "image/jpeg" }) : file); }, "image/jpeg", 0.85); };
      img.onerror = function () { URL.revokeObjectURL(u); ok(file); };
      img.src = u;
    });
  }

  // ---------- Aba Configurações ----------
  function config() {
    var link = raiz.dataset.link, c = ed.config;
    $("#ep-corpo").innerHTML =
      '<section class="card ep-sec"><h3>Apresentação</h3>' +
      '<div class="f"><label class="q" for="ep-t">Título</label><input id="ep-t" data-ep-h="title" maxlength="120" value="' + esc(ed.title) + '"></div>' +
      '<div class="f"><label class="q" for="ep-s">Texto de apresentação</label><textarea id="ep-s" data-ep-h="subtitle" rows="3" maxlength="600">' + esc(ed.subtitle) + "</textarea></div>" +
      '<div class="f"><label class="q">Imagem de capa (opcional)</label><div class="ep-midia">' + (c.capa ? '<div class="ep-mm larga"><img src="' + esc(FX.urlMidia(c.capa)) + '" alt=""><button type="button" id="ep-capa-rm" aria-label="Remover capa">✕</button></div>' : '<label class="ep-up">' + IC.imagem + '<span>Escolher capa</span><input type="file" accept="image/*" id="ep-capa" hidden></label>') + "</div></div>" +
      '<div class="f"><label class="q" for="ep-b">Texto do botão de enviar</label><input id="ep-b" data-ep-c="botao" maxlength="40" placeholder="Enviar" value="' + esc(c.botao || "") + '"></div>' +
      '<div class="f"><label class="q" for="ep-o">Mensagem depois do envio</label><textarea id="ep-o" data-ep-h="success" rows="2" maxlength="400">' + esc(ed.success) + "</textarea></div></section>" +
      '<section class="card ep-sec"><h3>Publicação</h3>' +
      '<label class="ep-sw"><input type="checkbox" id="ep-ativo"' + (ed.ativo ? " checked" : "") + "><span></span>Formulário ativo (recebendo respostas)</label>" +
      '<p class="mu" style="margin-top:14px">Link para compartilhar:</p><div class="lnk"><a href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(link) + '</a><button class="btn sec sm" type="button" id="ep-cp">Copiar link</button></div></section>' +
      (ed.slug == "registro-membros" ? '<section class="card ep-sec" id="ep-agenda"><h3>Aniversários no Google Agenda</h3><p class="mu">Os aniversários de nascimento e de casamento de quem preencher este formulário viram uma agenda que se atualiza sozinha. Faça isto uma vez só, de preferência no computador.</p><div class="ep-acoes ep-ag" style="margin-top:14px"><a class="btn sm" id="ep-ag-google" target="_blank" rel="noopener">Adicionar no Google Agenda</a><a class="btn sec sm" id="ep-ag-ios">Adicionar no Calendário do iPhone</a><button type="button" class="btn sec sm" id="ep-ag-cp">Copiar link</button></div></section>' : "") +
      '<section class="card ep-sec"><h3>Mais ações</h3><div class="ep-acoes"><button type="button" class="btn sec sm" id="ep-dup">Duplicar formulário</button><button type="button" class="btn sec sm ep-perigo" id="ep-del">Excluir formulário</button></div></section>';
    var cp = $("#ep-cp");
    cp.onclick = async function () { try { await navigator.clipboard.writeText(link); cp.textContent = "Copiado!"; } catch (e) { prompt("Copie o link:", link); } setTimeout(function () { cp.textContent = "Copiar link"; }, 2000); };
    $("#ep-corpo").oninput = function (e) { var t = e.target; if (t.dataset.epH) { ed[t.dataset.epH] = t.value; sujo(); } if (t.dataset.epC) { ed.config[t.dataset.epC] = t.value; sujo(); } };
    $("#ep-ativo").onchange = function (e) { ed.ativo = e.target.checked; sujo(); };
    var capa = $("#ep-capa"); if (capa) capa.onchange = async function () { if (!capa.files[0]) return; info("Enviando capa…"); var p = await subir(capa.files[0]); if (p) { ed.config.capa = p; sujo(); config(); info("Capa adicionada. Lembre de salvar."); } };
    var crm = $("#ep-capa-rm"); if (crm) crm.onclick = function () { delete ed.config.capa; sujo(); config(); };
    $("#ep-dup").onclick = duplicarForm;
    if ($("#ep-agenda")) C.sb.rpc("link_agenda").then(function (r) {
      if (r.error || !r.data) { $("#ep-agenda").hidden = true; return; }
      var https = r.data, webcal = https.replace(/^https:/, "webcal:");
      $("#ep-ag-google").href = "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(webcal);
      $("#ep-ag-ios").href = webcal;
      $("#ep-ag-cp").onclick = async function () { try { await navigator.clipboard.writeText(https); info("Link da agenda copiado. No Google Agenda: Outras agendas › + › Do URL."); } catch (x) { prompt("Copie o link da agenda:", https); } };
    });
    $("#ep-del").onclick = excluirForm;
  }

  // ---------- Aba Prévia ----------
  function previa() {
    $("#ep-corpo").innerHTML = '<p class="mu ep-dica">É assim que o formulário aparece para quem vai preencher. Na prévia nada é enviado.</p><div class="ep-celular"><div class="ep-tela"><section class="card ep-previa"></section></div></div>';
    FX.render($(".ep-previa"), ed, { previa: true });
  }

  // ---------- Salvar, criar, duplicar, excluir ----------
  function valida() {
    if (!ed.title.trim()) return "O formulário precisa de um título (aba Configurações).";
    for (var i = 0; i < ed.fields.length; i++) {
      var f = ed.fields[i], t = T[f.type];
      if (!t.x && !String(f.label || "").trim()) return "O campo " + (i + 1) + " (" + t.n + ") está sem pergunta.";
      if ((f.type == "titulo" || f.type == "paragrafo") && !String(f.label || "").trim()) return "O campo " + (i + 1) + " (" + t.n + ") está vazio.";
      if (OP.indexOf(f.type) >= 0 && !(f.options || []).filter(function (o) { return String(o).trim(); }).length) return "Escreva ao menos uma opção em “" + f.label + "”.";
      if ((f.type == "imagem" || f.type == "carrossel") && !(f.imagens || []).length) return "Adicione imagem no campo " + (i + 1) + " (" + t.n + ").";
      if (f.cond && !f.cond.campo) delete f.cond;
    }
    return "";
  }
  function limpa(fs) {
    return fs.map(function (f) {
      var o = {}; Object.keys(f).forEach(function (k) { if (f[k] !== "" && f[k] != null) o[k] = f[k]; });
      o.label = String(o.label || "").trim().slice(0, f.type == "paragrafo" ? 2000 : 200);
      if (OP.indexOf(f.type) >= 0) o.options = Array.from(new Set((f.options || []).map(function (x) { return String(x).trim().slice(0, 100); }).filter(Boolean)));
      else delete o.options;
      if (o.padrao && (o.type == "yesno" ? ["Sim", "Não"] : o.options || []).indexOf(o.padrao) < 0) delete o.padrao; // a opção foi trocada ou o tipo mudou
      if (!o.required) delete o.required;
      return o;
    });
  }
  async function salvar() {
    var erro = valida(); if (erro) { info(erro, 1); return; }
    var b = $("#ep-salvar"); b.disabled = true; b.textContent = "Salvando…";
    var fields = limpa(ed.fields);
    var r = await C.sb.from("forms").update({ title: ed.title.trim(), subtitle: ed.subtitle || "", success: ed.success || "", fields: fields, ativo: !!ed.ativo, config: ed.config || {}, updated_at: new Date().toISOString() }).eq("slug", ed.slug);
    b.disabled = false; b.textContent = "Salvar";
    if (r.error) return info("Não foi possível salvar. Entre de novo e tente outra vez.", 1);
    ed.fields = fields;
    var fs = C.forms(), ix = fs.findIndex(function (x) { return x.slug == ed.slug; });
    fs[ix] = JSON.parse(JSON.stringify(ed)); C.setForms(fs);
    limpo(); desenha(); info("Salvo! O formulário público já está atualizado.");
  }
  async function criar(base) {
    var r = await C.sb.from("forms").insert(base).select("*").single();
    if (r.error) { info("Não foi possível criar: " + (r.error.message || ""), 1); return; }
    var fs = C.forms(); fs.push(r.data); fs.sort(function (a, b) { return a.title.localeCompare(b.title); }); C.setForms(fs);
    aba = "campos"; abrir(C, r.data.slug); info("Formulário criado.");
  }
  function novoForm() {
    if (C.isDirty() && !confirm("Há alterações não salvas. Continuar sem salvar?")) return;
    var t = prompt("Nome do novo formulário:", "Novo formulário"); if (!t || !t.trim()) return;
    criar({ slug: slugDe(t), title: t.trim().slice(0, 120), subtitle: "", success: "Recebemos suas informações. Obrigado!", ativo: true, config: {},
      fields: [{ id: "nome", type: "text", label: "Seu nome", required: true }, { id: "telefone", type: "tel", label: "WhatsApp" }] });
  }
  function duplicarForm() {
    if (C.isDirty() && !confirm("Há alterações não salvas. A cópia será feita do que já está salvo. Continuar?")) return;
    var f = C.forms().find(function (x) { return x.slug == ed.slug; });
    var t = f.title + " (cópia)";
    criar({ slug: slugDe(t), title: t.slice(0, 120), subtitle: f.subtitle, success: f.success, fields: f.fields, ativo: false, config: f.config || {} });
  }
  async function excluirForm() {
    var n = C.respostas(ed.slug);
    if (!confirm("Excluir o formulário “" + ed.title + "”?" + (n ? "\n\nAs " + n + " resposta(s) dele também serão apagadas." : ""))) return;
    if (n && prompt("Para confirmar, digite EXCLUIR") !== "EXCLUIR") return;
    var r = await C.sb.from("forms").delete().eq("slug", ed.slug);
    if (r.error) return info("Não foi possível excluir: " + (r.error.message || ""), 1);
    C.setForms(C.forms().filter(function (x) { return x.slug != ed.slug; })); limpo(); ed = null; aba = "campos"; abrir(C); info("Formulário excluído.");
  }

  // ---------- Liderança: só visualização ----------
  function soVer(ctx, slug) {
    C = ctx; raiz = C.main; leitura = true; ed = null;
    if (!slug && !restaurado) { restaurado = true; var g = lido(); if (g.slug && g.leitura) slug = g.slug; }
    if (slug) return verForm(slug);
    guarda({}); lista();
  }
  function verForm(slug) {
    var f = C.forms().find(function (x) { return x.slug == slug; }); if (!f) return lista();
    raiz.innerHTML = '<button type="button" class="ep-voltar" id="ep-voltar">‹ Formulários</button><div class="bar"><h1 class="ep-h1">' + esc(f.title) + '</h1></div><p class="mu ep-dica">É assim que o formulário aparece para o público. Nada é enviado daqui.</p><div class="ep-celular"><div class="ep-tela"><section class="card ep-previa"></section></div></div>';
    FX.render(raiz.querySelector(".ep-previa"), f, { previa: true });
    guarda({ slug: f.slug, leitura: true });
    raiz.querySelector("#ep-voltar").onclick = function () { guarda({}); lista(); };
    raiz.scrollTop = 0;
  }

  self.EditorPro = { abrir: abrir, soVer: soVer, sujo: function () { return !!(C && C.isDirty && C.isDirty()); } };
})();
