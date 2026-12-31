// Conversas do WhatsApp: o responsável acompanha o agente, assume a conversa e responde pelo número dele.
// O banco só entrega dados ao dono (e_dono_whatsapp); esconder o menu é só conforto.
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var I = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var IC = { volta: I('<path d="m15 6-6 6 6 6"/>'), clipe: I('<path d="m21 11-9 9a5.5 5.5 0 0 1-8-8l9-9a3.7 3.7 0 0 1 5.300 5.300l-9 9a1.800 1.800 0 0 1-2.600-2.600l8.300-8.300"/>'), mic: I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'), envia: I('<path d="M12 20V5M5 12l7-7 7 7"/>'), x: I('<path d="M6 6l12 12M18 6 6 18"/>'), arq: I('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>') };
  var DIA = 24 * 36e5, FOLGA = 5 * 6e4;
  var sb = null, lista = [], tel = null, el = null, msgs = [], blobs = {}, relogio = null, grav = null, anexo = null, enviando = false, busca = "", cadastro = null, novo = false, rotulo = "";
  var AGENTE = "5589994207765";

  // ---------- Textos (sem acesso à tela: testados em conversas.test.js) ----------
  function fone(t) { var m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(t); return m ? "(" + m[1] + ") " + m[2] + "-" + m[3] : "+" + t; }
  function rico(t) { // links, *negrito* e _itálico_ como no WhatsApp
    return String(t || "").split(/(https?:\/\/[^\s<]+)/).map(function (p, i) {
      if (i % 2) { var f = (/[.,;:!?)]+$/.exec(p) || [""])[0], u = p.slice(0, p.length - f.length); return '<a href="' + esc(u) + '" target="_blank" rel="noopener">' + esc(u) + "</a>" + esc(f); }
      return esc(p).replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s.,;:!?)])/g, "$1<strong>$2</strong>").replace(/(^|[\s(])_([^_\n]+)_(?=$|[\s.,;:!?)])/g, "$1<em>$2</em>");
    }).join("");
  }
  var tipo = function (m) { var t = (m.midia && m.midia.tipo) || ""; return !m.midia ? null : /^image\/webp/.test(t) ? "figurinha" : /^image\//.test(t) ? "foto" : /^audio\//.test(t) ? "audio" : /^video\//.test(t) ? "video" : "arquivo"; };
  var legenda = function (m) { return m.midia ? String(m.texto || "").replace(/^\((a pessoa|a equipe) enviou [^)]*\)\s*/, "") : m.texto || ""; };
  function resumo(m) { var r = { figurinha: "😊 Figurinha", foto: "📷 Foto", audio: "🎤 Áudio", video: "🎬 Vídeo", arquivo: "📄 Arquivo" }[tipo(m)], l = legenda(m); return r ? r + (l ? ": " + l : "") : l; }
  function quando(d, agora) {
    d = new Date(d); agora = agora || new Date();
    var dia = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); }, n = Math.round((dia(agora) - dia(d)) / DIA);
    return n == 0 ? "Hoje" : n == 1 ? "Ontem" : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit" });
  }
  var hora = function (d) { return new Date(d).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); };
  var aberta = function (em, agora) { return !!em && (agora || Date.now()) - Date.parse(em) < DIA - FOLGA; };
  var pausada = function (c) { return !!(c && c.pausado_ate && Date.parse(c.pausado_ate) > Date.now()); };

  var nz = function (x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); };
  function numero(t) { // o que foi digitado vira DDI + DDD + número; incompleto dá null
    var d = String(t || "").replace(/\D/g, "");
    if (/^\s*\+/.test(t) && d.slice(0, 2) != "55") return d.length > 7 && d.length < 16 ? d : null;
    d = d.replace(/^0+/, ""); if (d.length > 11 && d.slice(0, 2) == "55") d = d.slice(2);
    return /^[1-9]\d(9\d{8}|[2-9]\d{7})$/.test(d) ? "55" + d : null;
  }
  // O WhatsApp guarda alguns números do Brasil sem o 9 da frente.
  var chave = function (t) { var m = /^55(\d\d)9?(\d{8})$/.exec(t); return m ? m[1] + m[2] : String(t); };
  function achar(q, conversas, contatos) { // conversas, pessoas do cadastro e o próprio número digitado, sem repetir
    var n = nz(q), d = q.replace(/\D/g, ""), num = numero(q), k = num && chave(num), vi = {};
    var bate = function (c) { return (n && !/^[\d\s()+-]+$/.test(q) && nz(c.nome).indexOf(n) >= 0) || (k ? chave(c.telefone) == k : d.length > 2 && !/[a-z]/i.test(q) && c.telefone.indexOf(d) >= 0); };
    var a = conversas.filter(bate); conversas.forEach(function (c) { vi[chave(c.telefone)] = 1; });
    var b = contatos.filter(function (c) { var x = chave(c.telefone); return bate(c) && !vi[x] && (vi[x] = 1); });
    return { conversas: a, contatos: b, numero: num && !a.length && !b.length ? num : null };
  }

  function convite(t, nome) { // abre o WhatsApp pessoal com o texto pronto; o link dentro dele já leva o "Oi" escrito
    var n = (/^\p{L}{2,}/u.exec(String(nome || "").trim()) || [""])[0];
    return "https://wa.me/" + t + "?text=" + encodeURIComponent("Oi" + (n ? ", " + n : "") + "! Para falar com a gente, toque no link e envie o \"Oi\" que já vai escrito: https://wa.me/" + AGENTE + "?text=Oi");
  }

  // Sugere a conta parecida com o nome do perfil; quem confirma é o responsável, porque o perfil qualquer um muda.
  function parece(nome, membros) {
    var n = function (x) { return String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z]+/).filter(Boolean); }, p = n(nome);
    if (!p.length || p[0].length < 3) return null;
    var c = membros.filter(function (m) { var q = n(m.nome); return q.length && q[0].length > 2 && p[0].indexOf(q[0]) == 0; });
    if (c.length > 1) c = c.filter(function (m) { return n(m.nome).slice(1).some(function (x) { return x.length > 2 && p.indexOf(x) > 0; }); });
    return c.length == 1 ? c[0] : null;
  }

  // ---------- Lista ----------
  async function abrir(ctx) {
    sb = ctx.sb; var main = ctx.main;
    main.innerHTML = '<div class="bar pf-bar"><button type="button" class="pf-volta" id="zpv" aria-label="Voltar">' + IC.volta + '</button><h1>Conversas</h1></div><div class="zp-bs"><input type="search" id="zpq" placeholder="Buscar nome ou digitar número" aria-label="Buscar nome ou digitar um número com DDD" autocomplete="off" enterkeyhint="search"></div><div id="zpl"><section class="card"><span class="sk sk-t"></span><span class="sk sk-s"></span></section></div>';
    main.querySelector("#zpv").onclick = ctx.voltar;
    var cx = main.querySelector("#zpl");
    cx.onclick = function (e) { var b = e.target.closest("[data-zp]"); if (b) conversa(b.dataset.zp, b.dataset.nome); };
    var q = main.querySelector("#zpq"); busca = "";
    q.oninput = function () { busca = q.value.trim(); if (busca && !cadastro) lerCadastro(cx); desenhar(cx); };
    var alvo = self.Conversas.alvo; self.Conversas.alvo = null;
    if (alvo && !el) conversa(alvo);
    clearInterval(relogio);
    relogio = setInterval(function () { if (!cx.isConnected && !el) return clearInterval(relogio); if (!document.hidden) { if (el) carregar(); else pintarLista(cx); } }, 5000);
    await pintarLista(cx);
  }
  async function pintarLista(cx) {
    var r = await sb.rpc("wa_conversas"); if (!cx.isConnected) return;
    if (r.error) { if (!lista.length) cx.innerHTML = '<p class="msg">Não foi possível carregar. Confira a internet e tente de novo.</p>'; return; }
    lista = r.data || []; desenhar(cx);
  }
  // Membros e visitantes com telefone, só para achar pelo nome.
  async function lerCadastro(cx) {
    cadastro = [];
    var r = await sb.from("responses").select("nome:data->>nome,tel:data->>telefone,zap:data->>whatsapp").in("form_slug", ["registro-membros", "acolhe"]);
    if (r.error) { cadastro = null; return; }
    cadastro = r.data.map(function (x) { return { nome: x.nome, telefone: x.zap != "Não" && numero(x.tel) }; }).filter(function (x) { return x.nome && x.telefone; }).sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    if (cx.isConnected) desenhar(cx);
  }
  function contato(t, nome, sub) { return '<button type="button" class="zp-it" data-zp="' + esc(t) + '" data-nome="' + esc(nome) + '"><span class="pf-av" aria-hidden="true">' + esc((nome || "+").trim().charAt(0).toUpperCase()) + '</span><span class="zp-tx"><strong>' + esc(nome || fone(t)) + "</strong><small>" + esc(sub) + "</small></span></button>"; }
  function desenhar(cx) {
    var menu = document.querySelector('nav [data-t="conversas"]'); if (menu) menu.classList.toggle("dot", lista.some(function (c) { return c.precisa; }));
    var x = busca ? achar(busca, lista, cadastro || []) : { conversas: lista, contatos: [] };
    var h = x.conversas.length ? '<div class="pf-grupo">' + x.conversas.map(function (c) {
      return '<button type="button" class="zp-it' + (c.nova ? " nova" : "") + '" data-zp="' + esc(c.telefone) + '"><span class="pf-av" aria-hidden="true">' + esc((c.nome || "#").trim().charAt(0).toUpperCase()) + '</span><span class="zp-tx"><strong>' + esc(c.nome || fone(c.telefone)) + "</strong><small>" + (c.autor == "dono" ? "Você: " : c.autor == "agente" ? "Agente: " : "") + esc(resumo(c)) + '</small></span><span class="zp-ld"><time>' + (quando(c.criado_em) == "Hoje" ? hora(c.criado_em) : quando(c.criado_em)) + "</time>" + (c.precisa ? '<b class="zp-ch">Precisa de você</b>' : pausada(c) ? '<b class="zp-ch voce">Com você</b>' : c.nova ? '<i class="zp-pt" title="Mensagem nova"></i>' : "") + "</span></button>";
    }).join("") + "</div>" + (busca ? "" : '<p class="mu zp-nota">As conversas são apagadas depois de 90 dias.</p>') : busca ? "" : '<div class="vazio"><p>Nenhuma conversa ainda. Quando alguém escrever para o número do agente, aparece aqui.</p></div>';
    if (x.contatos.length) h += '<p class="mu zp-nota">Do cadastro</p><div class="pf-grupo">' + x.contatos.slice(0, 30).map(function (c) { return contato(c.telefone, c.nome, fone(c.telefone)); }).join("") + "</div>";
    if (x.numero) h += '<div class="pf-grupo">' + contato(x.numero, "", "Abrir conversa com este número") + "</div>";
    if (busca && !h) h = '<div class="vazio"><p>Ninguém encontrado. Para um número novo, digite com o DDD.</p></div>';
    if (cx.__h !== h) { cx.__h = h; cx.innerHTML = h; } // só mexe na tela se algo mudou
  }

  // ---------- Conversa ----------
  function conversa(t, nome) {
    if (el) return;
    tel = t; rotulo = nome || ""; novo = false; msgs = []; anexo = null;
    el = document.createElement("section");
    el.className = "zp-chat"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Conversa");
    el.innerHTML = '<header class="zp-top"><button type="button" class="pf-volta" data-z="voltar" aria-label="Voltar">' + IC.volta + '</button><div class="zp-id"><strong></strong><small></small></div><button type="button" class="btn sec sm" data-z="assumir" hidden></button></header>' +
      '<label class="zp-vin" hidden><span>Conta no app</span><select aria-label="Conta desta pessoa no app"></select></label>' +
      '<div class="zp-msgs" role="log" aria-live="polite" tabindex="0"><p class="mu zp-vz">Carregando…</p></div>' +
      '<div class="zp-pe"><p class="zp-av" role="status" hidden></p><div class="zp-anx" hidden></div><form class="zp-f"><label class="zp-b" title="Enviar foto ou arquivo"><span class="tr-voz">Enviar foto ou arquivo</span>' + IC.clipe + '<input type="file" accept="image/*,video/mp4,video/3gpp,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"></label><textarea rows="1" maxlength="4000" placeholder="Mensagem" aria-label="Mensagem"></textarea><button type="button" class="zp-b" data-z="mic" aria-label="Gravar áudio">' + IC.mic + '</button><button class="zp-b zp-env" aria-label="Enviar" hidden>' + IC.envia + '</button></form><div class="zp-fora" hidden><p>Já passaram 24 horas da última mensagem. Para não gerar cobrança, continue pelo seu WhatsApp.</p><a class="btn wa" target="_blank" rel="noopener">Abrir no meu WhatsApp</a></div></div>';
    document.body.appendChild(el);
    history.pushState({ t: "conversas", zp: t }, "", "#conversas");
    if (self.animarTela) self.animarTela("ir", el);
    var ta = el.querySelector("textarea");
    ta.oninput = function () { ta.style.height = "auto"; ta.style.height = Math.min(ta.scrollHeight, 130) + "px"; botoes(); };
    ta.onkeydown = function (e) { if (e.key == "Enter" && !e.shiftKey && matchMedia("(hover:hover)").matches) { e.preventDefault(); enviar(); } };
    el.querySelector("form").onsubmit = function (e) { e.preventDefault(); enviar(); };
    el.querySelector("input[type=file]").onchange = async function (e) { var f = e.target.files[0]; e.target.value = ""; if (f) anexar(await preparar(f)); };
    el.onclick = function (e) {
      var b = e.target.closest("[data-z]"); if (!b) return; var k = b.dataset.z;
      if (k == "voltar") history.back();
      if (k == "assumir") assumir(b);
      if (k == "mic") gravar();
      if (k == "tira") { if (grav) { grav.cancela = true; parar(); } anexar(null); }
      if (k == "para") parar();
      if (k == "abre") abrirMidia(b);
    };
    caber(); topo(); carregar(true); vinculo(t);
  }
  // Vincular o número à conta do app: o agente reconhece a pessoa e responde com os totais que ela já vê lá.
  async function vinculo(t) {
    var r = await Promise.all([sb.from("wa_contatos").select("user_id,nome").eq("telefone", t).maybeSingle(), sb.from("members").select("user_id,nome,email,cargo,role").not("role", "in", "(pendente,removido)").order("nome")]);
    if (!el || tel != t || r[0].error || r[1].error || !r[0].data) return;
    var cx = el.querySelector(".zp-vin"), s = cx.querySelector("select"), atual = r[0].data.user_id || "";
    var P = { admin: "Administrador", diretoria: "Diretoria", lideranca: "Liderança", acolhe: "Acolhe", membro: "Membro" };
    var sug = parece(r[0].data.nome, r[1].data);
    s.innerHTML = '<option value="">' + (sug ? "Parece ser " + esc(sug.nome) + "?" : "Não vinculada") + "</option>" + r[1].data.map(function (m) { return '<option value="' + esc(m.user_id) + '">' + esc((m.nome || m.email) + " · " + (m.cargo || P[m.role] || m.role)) + "</option>"; }).join("");
    s.value = atual; cx.hidden = false;
    s.onchange = async function () {
      var v = s.value, nome = v && s.options[s.selectedIndex].text;
      if (v && !confirm("Este número é mesmo de " + nome + "? O agente vai responder a ele com os números que essa conta vê no app.")) { s.value = atual; return; }
      s.disabled = true; var x = await sb.rpc("wa_vincular", { p_tel: t, p_user: v || null }); s.disabled = false;
      if (x.error) { s.value = atual; return aviso("Não foi possível vincular. Tente de novo."); }
      atual = v; aviso(v ? "Número vinculado. O agente já reconhece esta pessoa." : "Vínculo retirado.");
    };
  }
  function topo() {
    if (!el) return;
    var c = lista.find(function (x) { return x.telefone == tel; }) || {}, p = pausada(c), b = el.querySelector('[data-z="assumir"]');
    el.querySelector(".zp-id strong").textContent = c.nome || rotulo || fone(tel);
    el.querySelector(".zp-id small").textContent = novo ? fone(tel) : p ? "Com você até " + hora(c.pausado_ate) : "O agente está respondendo";
    b.hidden = !c.telefone; b.textContent = p ? "Devolver" : "Assumir"; b.setAttribute("aria-label", p ? "Devolver a conversa ao agente" : "Assumir a conversa");
    var ult = msgs.filter(function (m) { return m.autor == "pessoa"; }).pop(), ok = aberta(ult && ult.criado_em);
    el.querySelector(".zp-f").hidden = (novo || !!msgs.length) && !ok; el.querySelector(".zp-fora").hidden = !(novo || msgs.length) || ok;
    el.querySelector(".zp-fora a").href = convite(tel, c.nome || rotulo);
    if (novo) {
      el.querySelector(".zp-fora p").textContent = "Começar por aqui seria cobrado pelo WhatsApp. Chame pelo seu, de graça: a mensagem já vai pronta com o link do atendimento. Quando a pessoa escrever para ele, a conversa continua aqui.";
    }
  }
  async function carregar(primeira) {
    var t = tel, r = await Promise.all([sb.from("wa_mensagens").select("id,autor,texto,midia,estado,criado_em").eq("telefone", t).order("criado_em", { ascending: false }).limit(200), sb.rpc("wa_conversas")]);
    if (!el || tel != t) return;
    if (r[0].error) { if (primeira) el.querySelector(".zp-msgs").innerHTML = '<p class="msg zp-vz">Não foi possível carregar. Tentando de novo…</p>'; return; }
    if (!r[1].error) lista = r[1].data || [];
    msgs = r[0].data.reverse();
    var igual = !msgs.length && lista.find(function (x) { return x.telefone != t && chave(x.telefone) == chave(t); });
    if (igual) { tel = igual.telefone; vinculo(tel); return carregar(true); }
    novo = !msgs.length;
    pintar(primeira); topo();
    var c = lista.find(function (x) { return x.telefone == t; });
    if (c && (c.nova || c.precisa) && !document.hidden) sb.rpc("wa_marcar", { p_tel: t }).then(function () {});
  }
  var TICK = { sent: ["✓", "Enviada"], delivered: ["✓✓", "Entregue"], read: ["✓✓", "Lida"], failed: ["⚠", "Não entregue"] };
  function pintar(ir) { // acrescenta só o que falta, para não interromper um áudio tocando
    var bx = el.querySelector(".zp-msgs"), fim = ir || bx.scrollHeight - bx.scrollTop - bx.clientHeight < 90;
    bx.querySelectorAll(".zp-vz").forEach(function (x) { x.remove(); });
    if (!msgs.length) { bx.innerHTML = '<p class="mu zp-vz">Esta pessoa ainda não escreveu para o atendimento.</p>'; return; }
    msgs.forEach(function (m, i) {
      var b = bx.querySelector('[data-m="' + CSS.escape(m.id) + '"]');
      if (!b) {
        var d = quando(m.criado_em);
        if (!i || quando(msgs[i - 1].criado_em) != d) bx.insertAdjacentHTML("beforeend", '<p class="zp-dia">' + d + "</p>");
        bx.insertAdjacentHTML("beforeend", '<div class="zp-m ' + esc(m.autor) + '" data-m="' + esc(m.id) + '">' + (m.autor == "pessoa" ? "" : '<small class="zp-q">' + (m.autor == "dono" ? "Você" : "Agente") + "</small>") + midia(m) + (legenda(m) ? "<p>" + rico(legenda(m)) + "</p>" : "") + '<small class="zp-h">' + hora(m.criado_em) + '<span class="zp-t"></span></small></div>');
        b = bx.lastElementChild;
        if (/^fo|^fi/.test(tipo(m))) abrirMidia(b.querySelector('[data-z="abre"]'));
      }
      var k = m.autor != "pessoa" && TICK[m.estado], s = b.querySelector(".zp-t");
      if (k && s.dataset.e != m.estado) { s.dataset.e = m.estado; s.innerHTML = '<span aria-hidden="true">' + k[0] + '</span><span class="tr-voz">' + k[1] + "</span>"; s.title = k[1]; }
    });
    if (fim) bx.scrollTop = bx.scrollHeight;
  }
  function midia(m) {
    var t = tipo(m); if (!t) return "";
    return '<div class="zp-md"><button type="button" class="zp-ab" data-z="abre" data-id="' + esc(m.id) + '" data-t="' + t + '">' + (t == "arquivo" ? IC.arq : "") + "<span>" + { figurinha: "Abrindo a figurinha…", foto: "Abrindo a foto…", audio: "🎤 Ouvir áudio", video: "🎬 Ver vídeo", arquivo: "Abrir " + esc((m.midia.nome || "arquivo")) }[t] + "</span></button></div>";
  }
  async function abrirMidia(b) {
    var id = b.dataset.id, t = b.dataset.t, img = t == "foto" || t == "figurinha", cx = b.parentNode, tx = b.querySelector("span"), m = msgs.find(function (x) { return x.id == id; }), era = tx.textContent;
    b.disabled = true; if (!img) tx.textContent = "Abrindo…";
    try {
      if (!blobs[id]) {
        var r = await chamar(JSON.stringify({ id: id }), "application/json");
        blobs[id] = URL.createObjectURL(await r.blob());
      }
    } catch (e) { b.disabled = false; tx.textContent = e.message + (img ? " Toque para tentar." : ""); return; }
    if (!cx.isConnected) return;
    if (t == "arquivo") {
      b.disabled = false; tx.textContent = era;
      var a = document.createElement("a"); a.href = blobs[id]; a.download = (m.midia && m.midia.nome) || "arquivo"; a.click(); return;
    }
    var bx = el.querySelector(".zp-msgs"), fim = bx.scrollHeight - bx.scrollTop - bx.clientHeight < 90;
    var n = document.createElement(img ? "img" : t); n.src = blobs[id];
    if (img) { n.alt = t == "foto" ? "Foto enviada na conversa" : "Figurinha"; n.className = "zp-" + t; n.onload = function () { if (fim) bx.scrollTop = bx.scrollHeight; }; } else { n.controls = true; n.playsInline = true; }
    cx.replaceChildren(n);
    if (!img) n.play().catch(function () {});
  }
  async function chamar(corpo, ct) {
    var s = (await sb.auth.getSession()).data.session, h = { Authorization: "Bearer " + (s && s.access_token), apikey: self.CFG.key }, r;
    if (ct) h["Content-Type"] = ct;
    try { r = await fetch(self.CFG.url + "/functions/v1/conversas", { method: "POST", headers: h, body: corpo }); } catch (e) { throw new Error("Sem conexão. Confira a internet."); }
    if (!r.ok) throw new Error(((await r.json().catch(function () { return {}; })).erro) || "Não foi possível agora.");
    return r;
  }

  // ---------- Responder ----------
  function aviso(t) { var a = el && el.querySelector(".zp-av"); if (!a) return; a.textContent = t || ""; a.hidden = !t; }
  function botoes() { if (!el) return; var tem = !!anexo || !!el.querySelector("textarea").value.trim(); el.querySelector(".zp-env").hidden = !tem || !!grav; el.querySelector('[data-z="mic"]').hidden = tem || !!grav; }
  function anexar(f) {
    if (!el) return; anexo = f; aviso("");
    var a = el.querySelector(".zp-anx"); a.hidden = !f;
    if (a.__u) { URL.revokeObjectURL(a.__u); a.__u = null; }
    if (f) {
      a.__u = URL.createObjectURL(f);
      a.innerHTML = (/^image\//.test(f.type) ? '<img alt="" src="' + a.__u + '">' : /^audio\//.test(f.type) ? '<audio controls src="' + a.__u + '"></audio>' : "<span>" + esc(f.name) + "</span>") + '<button type="button" class="zp-b" data-z="tira" aria-label="Tirar o anexo">' + IC.x + "</button>";
    }
    botoes();
  }
  function preparar(f) { // foto vira JPEG menor: o WhatsApp só aceita JPEG/PNG até 5 MB
    if (!/^image\//.test(f.type) && !/\.hei[cf]$/i.test(f.name)) return Promise.resolve(f);
    return new Promise(function (ok) {
      var i = new Image(), u = URL.createObjectURL(f);
      i.onload = function () {
        var k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas");
        c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
        var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); c.toBlob(function (b) { ok(b ? new File([b], "foto.jpg", { type: "image/jpeg" }) : f); }, "image/jpeg", 0.85);
      };
      i.onerror = function () { URL.revokeObjectURL(u); ok(f); }; i.src = u;
    });
  }
  async function enviar() {
    if (enviando || !el) return;
    var ta = el.querySelector("textarea"), tx = ta.value.trim(), f = anexo, t = tel, voz = f && /^audio\//.test(f.type);
    if (!tx && !f) return;
    enviando = true; aviso("Enviando…"); el.querySelector(".zp-env").disabled = true;
    var fd = new FormData(); fd.set("tel", t); if (tx && !voz) fd.set("texto", tx); if (f) fd.set("arquivo", f, f.name);
    try {
      await chamar(fd);
      if (el && tel == t) { if (!voz && ta.value.trim() == tx) { ta.value = ""; ta.style.height = "auto"; } if (anexo == f) anexar(null); aviso(""); } // o que foi digitado durante o envio fica
      soltar();
      if (el && tel == t) { el.querySelector(".zp-msgs").scrollTop = 1e9; carregar(); }
    } catch (e) { aviso(e.message); soltar(); }
  }
  function soltar() { enviando = false; if (el) el.querySelector(".zp-env").disabled = false; botoes(); }
  async function assumir(b) {
    var c = lista.find(function (x) { return x.telefone == tel; }), p = !pausada(c); b.disabled = true;
    var r = await sb.rpc("wa_marcar", { p_tel: tel, p_pausar: p }); b.disabled = false;
    if (r.error) return aviso("Não foi possível mudar. Tente de novo.");
    if (c) c.pausado_ate = r.data; topo();
  }

  // ---------- Gravar áudio ----------
  // O WhatsApp aceita MP4/AAC (iPhone e Chrome) e OGG/Opus (Firefox); WebM não.
  var FORMATOS = ["audio/mp4;codecs=mp4a.40.2", "audio/ogg;codecs=opus"];
  async function gravar() {
    var mt = self.MediaRecorder && (FORMATOS.find(function (x) { return MediaRecorder.isTypeSupported(x); }) || (!MediaRecorder.isTypeSupported("audio/webm") && MediaRecorder.isTypeSupported("audio/mp4") && "audio/mp4")); // iPhone antigo só conhece "audio/mp4"
    if (!mt || !navigator.mediaDevices) return aviso("Este navegador não grava áudio no formato do WhatsApp. Use o clipe para enviar um arquivo.");
    var som; try { som = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { return aviso("Libere o microfone para o app nos ajustes do celular."); }
    if (!el) return som.getTracks().forEach(function (x) { x.stop(); });
    aviso("");
    var r = new MediaRecorder(som, { mimeType: mt, audioBitsPerSecond: 48000 }), partes = [], ini = Date.now(), g = grav = { r: r };
    var a = el.querySelector(".zp-anx"); a.hidden = false;
    a.innerHTML = '<span class="zp-rec"><i></i>Gravando <b>0:00</b></span><button type="button" class="btn sm" data-z="para">Parar</button><button type="button" class="zp-b" data-z="tira" aria-label="Cancelar a gravação">' + IC.x + "</button>";
    g.t = setInterval(function () { var s = Math.floor((Date.now() - ini) / 1000), b = a.querySelector("b"); if (b) b.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); if (s >= 600) parar(); }, 500);
    r.ondataavailable = function (e) { if (e.data.size) partes.push(e.data); };
    r.onstop = function () {
      clearInterval(g.t); som.getTracks().forEach(function (x) { x.stop(); }); if (grav == g) grav = null;
      if (g.cancela || !partes.length) return botoes();
      var ogg = /ogg/.test(mt); anexar(new File(partes, ogg ? "audio.ogg" : "audio.m4a", { type: ogg ? "audio/ogg" : "audio/mp4" }));
    };
    r.start(); botoes();
  }
  function parar() { if (grav && grav.r.state != "inactive") grav.r.stop(); }

  // ---------- Tela ----------
  function caber() { // no iPhone o teclado cobre a página em vez de encolhê-la
    var v = self.visualViewport; if (!el || !v) return;
    var bx = el.querySelector(".zp-msgs"), fim = bx.scrollHeight - bx.scrollTop - bx.clientHeight < 90;
    el.style.height = v.height + "px"; el.style.top = v.offsetTop + "px";
    el.classList.toggle("tec", document.documentElement.clientHeight - v.height > 120);
    if (fim) bx.scrollTop = bx.scrollHeight;
  }
  function fechar() {
    if (!el) return; var e = el; el = null; tel = null;
    if (grav) { grav.cancela = true; parar(); }
    e.querySelectorAll("audio,video").forEach(function (x) { x.pause(); });
    Object.keys(blobs).forEach(function (k) { URL.revokeObjectURL(blobs[k]); }); blobs = {};
    (self.fecharSuave || function (x, f) { f(); })(e, function () { e.remove(); }, true);
    var cx = document.getElementById("zpl"); if (cx) pintarLista(cx);
  }
  if (typeof document != "undefined" && document.body !== undefined) {
    addEventListener("popstate", function (e) { if (!(e.state && e.state.zp)) fechar(); });
    if (self.visualViewport) { visualViewport.addEventListener("resize", caber); visualViewport.addEventListener("scroll", caber); }
  }
  self.Conversas = { abrir: abrir, abrirConversa: function (t) { if (el && tel == t) return; if (el) { el.remove(); el = null; } self.Conversas.alvo = t; }, alvo: null, _t: { fone: fone, rico: rico, resumo: resumo, legenda: legenda, quando: quando, aberta: aberta, parece: parece, numero: numero, achar: achar, convite: convite } };
})();
