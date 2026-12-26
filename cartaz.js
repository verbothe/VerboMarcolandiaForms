// Cartaz da agenda do mês: desenha no aparelho a mesma arte do Canva ("Agenda Mensal"), a partir dos eventos do app.
(function () {
  "use strict";
  var MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  var DIAS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
  var OBS = "Obs.: Toda primeira terça do mês, às 19h30, terá Culto do Espírito Santo.\nNas demais terças, reunião de oração às 18h e ensaio de louvor às 19h.";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var liso = function (t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f.]/g, "").toLowerCase().trim(); };

  // No app o título é "Tema - Ministro" (ou o ministro vem no campo próprio). "Dunamis - Verbo Araripina" é lugar, não pessoa.
  function separa(e) {
    var t = String(e.titulo || "").trim(), m = t.match(/^(.+)\s+[-–—]\s+([^-–—]+)$/), fim = m && m[2].trim();
    if (e.ministro) return { tema: m && liso(fim) == liso(e.ministro) ? m[1].trim() : t, ministro: String(e.ministro).trim() };
    if (!m || /\d|^(verbo|igreja|minist[eé]rio|todas|manh[ãa]|tarde|noite)\b/i.test(fim)) return { tema: t, ministro: "" };
    return { tema: m[1].trim(), ministro: fim };
  }
  function linhas(evs, ano, mes) {
    var k = ano + "-" + String(mes + 1).padStart(2, "0"), dm = function (s) { return s.slice(8, 10) + "/" + s.slice(5, 7); };
    return evs.filter(function (e) { return e.igreja == "marcolandia" && e.origem != "google" && (e.tipo || "evento") == "evento" && e.data.slice(0, 7) == k; }).map(function (e) {
      var s = separa(e), d = new Date(+e.data.slice(0, 4), +e.data.slice(5, 7) - 1, +e.data.slice(8, 10));
      return { data: dm(e.data) + (e.data_fim && e.data_fim > e.data ? " a " + dm(e.data_fim) : " - " + DIAS[d.getDay()]), tema: s.tema, ministro: s.ministro.replace(/^(pra?|ev)\.?\s+/i, "$1. "), ceia: /\bceia\b/i.test(s.tema) };
    });
  }

  var imagem = function (src) { return new Promise(function (ok, erro) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { erro(new Error(src)); }; i.src = src; }); };
  // Medidas da arte original (1024 x 768), desenhadas no dobro do tamanho
  async function desenhar(ls, ano, mes, obs) {
    var p = await Promise.all([imagem("marca/cartaz-fundo.jpg"), imagem("marca/cartaz-logo.png"), document.fonts.load('700 20px Poppins'), document.fonts.load('400 20px Poppins'), document.fonts.load('400 20px "Archivo Black"')]);
    var c = document.createElement("canvas"); c.width = 2048; c.height = 1536;
    var x = c.getContext("2d"); x.scale(2, 2);
    x.drawImage(p[0], 0, 0, 1024, 768); x.drawImage(p[1], 48.13, 30.05, 143.62, 49.97);
    var texto = function (t, cx, cy, larg, tam, fonte, cor, alinha) {
      x.fillStyle = cor; x.textAlign = alinha || "center"; x.textBaseline = "alphabetic";
      x.font = fonte.replace("$", tam); var w = x.measureText(t).width;
      if (w > larg) { tam = tam * larg / w; x.font = fonte.replace("$", tam); }
      x.fillText(t, cx, cy + tam * 0.35);
    };
    var N = "700 $px Poppins";
    texto(("Agenda mensal - " + MESES[mes] + " " + ano).toUpperCase(), 248.25, 56, 735, 28.54, N, "#fff", "left");
    // A tabela ocupa sempre o mesmo espaço: com muitos eventos as linhas afinam, com poucos engordam até 44
    var X = [33.25, 319, 725.4, 984.75], Y = 86, h = Math.min(44, 560.34 / (ls.length + 1)), tam = Math.max(6, Math.min(15, h * 0.4045));
    var linha = function (i, cel, fundo, cor, fonte, t) {
      x.fillStyle = fundo; x.fillRect(X[0], Y + i * h, X[3] - X[0], h);
      cel.forEach(function (v, k) { if (v) texto(v.toUpperCase(), (X[k] + X[k + 1]) / 2, Y + (i + 0.5) * h, X[k + 1] - X[k] - 16, t, fonte, cor); });
    };
    linha(0, ["Data", "Tema", "Ministro(a)"], "#fff", "#8b1313", '400 $px "Archivo Black"', Math.min(17.33, h * 0.53));
    ls.forEach(function (l, i) { linha(i + 1, [l.data, l.tema, l.ministro], l.ceia ? "#8b1313" : "#fff", l.ceia ? "#fff" : "#000", N, tam); });
    x.strokeStyle = "#4a6ee0"; x.lineWidth = 1; x.beginPath();
    for (var i = 0; i <= ls.length + 1; i++) { x.moveTo(X[0], Y + i * h); x.lineTo(X[3], Y + i * h); }
    X.forEach(function (v) { x.moveTo(v, Y); x.lineTo(v, Y + (ls.length + 1) * h); });
    x.stroke();
    var o = String(obs || "").trim().split("\n").slice(0, 3), R = "400 $px Poppins", larg = 0;
    x.font = R.replace("$", 14.67); o.forEach(function (t) { larg = Math.max(larg, x.measureText(t).width); }); larg = Math.min(larg, 951);
    o.forEach(function (t, i) { texto(t, Math.min(269.56, 512 - larg / 2), 702.5 + (i - (o.length > 2 ? 1 : 0)) * 19.07, 951, 14.67, R, "#fff", "left"); });
    return new Promise(function (ok, erro) { c.toBlob(function (b) { b ? ok(b) : erro(new Error("imagem")); }, "image/jpeg", 0.94); });
  }

  // aoAdicionar: só no cartaz feito de um texto colado, que ainda não está na agenda do app
  function abrir(evs, ano, mes, aoAdicionar) {
    var ls = linhas(evs, ano, mes), fora = aoAdicionar ? evs.length - ls.length : 0, nome = "agenda-" + liso(MESES[mes]).replace("ç", "c") + "-" + ano + ".jpg", arq = null, url = null, vez = 0, espera;
    var obs = OBS; try { obs = localStorage.getItem("cartaz-obs") || OBS; } catch (e) {}
    var f = document.createElement("div"); f.className = "ep-folha-fundo";
    f.innerHTML = '<div class="ep-folha ag-folha" role="dialog" aria-label="Cartaz da agenda"><div class="ep-folha-cab"><h3>Cartaz de ' + MESES[mes] + '</h3><button type="button" class="x" aria-label="Fechar">✕</button></div>' +
      (ls.length ? '<div class="cz-img"><span class="ag-giro"></span></div><p class="mu ag-imp-ajuda">' + (aoAdicionar ? "Algo errado? Feche, ajuste o texto e crie de novo." + (fora ? " <b>" + fora + (fora == 1 ? " evento de outro mês ficou" : " eventos de outro mês ficaram") + " de fora.</b>" : "") : "Algo errado? Feche e toque no evento na agenda para corrigir. O ministro é o nome depois do traço no título.") + '</p>' +
        '<div class="f"><label class="q" for="cz-obs">Observação no rodapé</label><textarea id="cz-obs" rows="3" maxlength="300">' + esc(obs) + '</textarea></div><p class="msg" role="alert"></p>' +
        '<div class="ep-acoes"><a class="btn sec sm" id="cz-baixar">Baixar</a><button type="button" class="btn" id="cz-enviar" disabled>Enviar</button></div>' + (aoAdicionar ? '<button type="button" class="btn sec cz-add" id="cz-add">Adicionar na agenda do app</button>' : "")
        : '<p class="mu ag-imp-ajuda">Ainda não há eventos da Marcolândia em ' + MESES[mes] + ". Use “Escrever agenda” para colocar os eventos do mês.</p>") + "</div>";
    document.body.appendChild(f);
    var $ = function (q) { return f.querySelector(q); };
    var fecha = function () { f.classList.add("saindo"); setTimeout(function () { f.remove(); if (url) URL.revokeObjectURL(url); }, 220); };
    f.onclick = function (ev) { if (ev.target == f || ev.target.closest(".x")) fecha(); };
    if (!ls.length) return;
    var gerar = async function () {
      var v = ++vez, b;
      try { b = await desenhar(ls, ano, mes, $("#cz-obs").value); } catch (e) { if (v == vez) $(".msg").textContent = "Não foi possível gerar o cartaz. Confira a internet e abra de novo."; return; }
      if (v != vez || !f.isConnected) return;
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(b); arq = new File([b], nome, { type: "image/jpeg" });
      $(".cz-img").innerHTML = '<img src="' + url + '" alt="Cartaz da agenda de ' + MESES[mes] + " de " + ano + '">';
      $("#cz-baixar").href = url; $("#cz-baixar").download = nome; $("#cz-enviar").disabled = false; $(".msg").textContent = "";
      $("#cz-enviar").hidden = !(navigator.canShare && navigator.canShare({ files: [arq] }));
    };
    $("#cz-obs").oninput = function () { try { localStorage.setItem("cartaz-obs", this.value); } catch (e) {} clearTimeout(espera); espera = setTimeout(gerar, 500); };
    $("#cz-enviar").onclick = function () { navigator.share({ files: [arq] }).catch(function (e) { if (e.name != "AbortError") $(".msg").textContent = "Não foi possível enviar daqui. Toque em Baixar."; }); };
    if (aoAdicionar) $("#cz-add").onclick = function () { fecha(); aoAdicionar(); };
    gerar();
  }
  if (typeof module != "undefined") module.exports = { separa: separa, linhas: linhas };
  else self.Cartaz = { separa: separa, abrir: abrir };
})();
