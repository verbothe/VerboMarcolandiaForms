// Tela de Início (Diretoria e Liderança), no layout de painel: cabeçalho em destaque que rola junto,
// resumo do dia, próximo compromisso, agenda da semana, Acolhe e Cultos (conforme a permissão de cada um).
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var N = function (n) { return Number(n || 0).toLocaleString("pt-BR"); };
  var I = function (d, cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var IC = {
    livro: '<path d="M2 4.5h6a4 4 0 0 1 4 4V21a3 3 0 0 0-3-3H2zM22 4.5h-6a4 4 0 0 0-4 4V21a3 3 0 0 1 3-3h7z"/>',
    cal: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M16 2.5v4M8 2.5v4M3 9.5h18M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01"/>',
    pessoas: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    ok: '<path d="M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4 12 14l-3-3"/>',
    local: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    igreja: '<path d="M12 2v5M9.5 4.5h5M5 21V11l7-4 7 4v10M10 21v-5h4v5M3 21h18"/>',
    seta: '<path d="m9 6 6 6-6 6"/>',
    dir: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    grafico: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    estrela: '<path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    microfone: '<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5"/>',
    coracao: '<path d="M12 20s-7-4.4-9.2-9A5 5 0 0 1 12 6a5 5 0 0 1 9.2 5c-2.2 4.6-9.2 9-9.2 9z"/>'
  };
  var PAPEL = { admin: "Administração", diretoria: "Diretoria", lideranca: "Liderança", acolhe: "Equipe do Acolhe", membro: "Membro" };
  var sel = null, aberto = false, rolagemPronta = false;

  function saudacao() { var h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; }
  function nomeCurto(m) { return String((m && (m.nome || m.email)) || "").split(/[\s@]/)[0]; }
  var dataDe = function (r) { return (r.data && r.data.data) || String(r.created_at || "").slice(0, 10); };
  var cap = function (s) { return String(s).replace(/^./, function (c) { return c.toUpperCase(); }); };

  // O cabeçalho (logo, sino e foto) sobe junto com a página no celular, como no modelo.
  function rolagem(main) {
    if (rolagemPronta) return; rolagemPronta = true;
    var top = document.querySelector("#shell>.top"), shell = document.getElementById("shell");
    if (!top) return;
    main.addEventListener("scroll", function () {
      top.style.setProperty("--in-y", (shell.classList.contains("in-modo") ? -Math.min(main.scrollTop, 200) : 0) + "px");
    }, { passive: true });
  }

  var pronto = function () { var m = document.getElementById("main"); if (m) rolagem(m); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", pronto); else pronto();

  var memo = {};

  // Maná: dias lidos (marcação discreta, sincronizada por usuário em mana_lido)
  var DS = ["D", "S", "T", "Q", "Q", "S", "S"];
  function semanaMana() {
    var A = self.Agenda, hj = A.hoje(), d0 = A.deYmd(hj), lid = memo.lidos || [];
    var ini = new Date(d0); ini.setDate(d0.getDate() - d0.getDay());
    var h = '<div class="mn-sem" role="group" aria-label="Dias em que li o Maná nesta semana">';
    for (var i = 0; i < 7; i++) {
      var d = new Date(ini); d.setDate(ini.getDate() + i); var k = A.ymd(d), fut = k > hj, ok = lid.indexOf(k) >= 0;
      h += '<button type="button" class="mn-d' + (ok ? " ok" : "") + (k == hj ? " hj" : "") + '" data-mn-dia="' + k + '"' + (fut ? " disabled" : "") + ' aria-pressed="' + ok + '" aria-label="' + (k == hj ? "Hoje" : DS[i]) + (ok ? ", lido" : ", não lido") + '">' + (ok ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>' : DS[i]) + "</button>";
    }
    var seq = 0, c = new Date(d0); if (lid.indexOf(hj) < 0) c.setDate(c.getDate() - 1);
    while (lid.indexOf(A.ymd(c)) >= 0) { seq++; c.setDate(c.getDate() - 1); }
    return h + '<span class="mn-seq">' + (seq >= 2 ? "🔥 " + seq + " dias" : lid.indexOf(hj) >= 0 ? "Lido hoje" : "Leu hoje?") + "</span></div>";
  }
  async function marcarMana(sb, dia) {
    var lid = memo.lidos = memo.lidos || [], i = lid.indexOf(dia), tem = i >= 0;
    var poe = function (lido) { // a tela muda na hora; se o servidor falhar, volta
      var n = lid.indexOf(dia); if (lido && n < 0) lid.push(dia); if (!lido && n >= 0) lid.splice(n, 1);
      var foco = document.activeElement && document.activeElement.dataset.mnDia;
      document.querySelectorAll(".mn-sem").forEach(function (el) { el.outerHTML = semanaMana(); });
      var b = document.querySelector(".mn-lido"); if (b) atualizaLido(b);
      if (foco) { var d = document.querySelector('[data-mn-dia="' + foco + '"]'); if (d) d.focus({ preventScroll: true }); }
    };
    return otimista(function () { poe(!tem); }, function () { return tem ? sb.from("mana_lido").delete().eq("dia", dia) : sb.from("mana_lido").insert({ dia: dia }); }, function () { poe(tem); });
  }
  function atualizaLido(b) { var ok = (memo.lidos || []).indexOf(self.Agenda.hoje()) >= 0; b.classList.toggle("ok", ok); b.setAttribute("aria-pressed", ok); b.innerHTML = ok ? "✓ Você leu o Maná de hoje" : "Marcar como lido"; }

  // "Como a igreja está crescendo": totais dos relatórios de culto (só números, vindos de crescimento())
  var MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  var pad = function (n) { return String(n).padStart(2, "0"); };
  function crescimento(cr, completo) {
    var M = (cr && cr.meses) || []; if (!M.some(function (x) { return x.c; })) return "";
    var mapa = {}; M.forEach(function (x) { mapa[x.m] = x; });
    var hoje = new Date(), ano = hoje.getFullYear(), mesAt = hoje.getMonth() + 1;
    var junta = function (chaves) {
      var s = { c: 0, pp: 0, pc: 0, v: 0, n: 0, e: 0, k: 0 };
      chaves.forEach(function (ch) { var x = mapa[ch]; if (!x) return; s.c += x.c; if (x.p) { s.pp += x.p * x.c; s.pc += x.c; } s.v += x.v; s.n += x.n; s.e += x.e; s.k += x.k; });
      s.p = s.pc ? Math.round(s.pp / s.pc) : 0; return s;
    };
    var periodo = function (a) { var l = []; for (var i = 1; i <= mesAt; i++) l.push(a + "-" + pad(i)); return l; };
    var at = junta(periodo(ano)), pa = junta(periodo(ano - 1));
    var ate = "";
    if (cr.atual && cr.anterior && cr.atual.c) { at = cr.atual; pa = cr.anterior; var hd = String(cr.hoje || ""); ate = " até " + (+hd.slice(8, 10)) + " de " + MES[+hd.slice(5, 7) - 1]; } // mesmo intervalo de dias nos dois anos
    else if (!at.c) { ano--; mesAt = 12; at = junta(periodo(ano)); pa = junta(periodo(ano - 1)); }
    else if (mesAt < 12) ate = " até " + MES[mesAt - 1];
    var var_ = function (a, b) { if (!b) return ""; var d = Math.round((a - b) / b * 100); return d ? '<em class="' + (d > 0 ? "sobe" : "desce") + '">' + (d > 0 ? "▲ " : "▼ ") + Math.abs(d) + "%</em>" : '<em>= igual</em>'; };
    var tile = function (n, t, a, b, cls) { return '<div class="cr-t ' + cls + '"><b>' + N(n) + "</b><small>" + t + "</small>" + var_(a, b) + "</div>"; };
    var h = completo ? '<section class="cr cr-full">' : '<div class="in-tit"><h3>' + I(IC.grafico, "in-raio ver") + 'Como a igreja está crescendo</h3><button type="button" class="in-link" data-cr-ver>Ver tudo' + I(IC.dir) + '</button></div><section class="card cr">';
    h += '<p class="cr-sub">' + ano + ate + " · comparado ao mesmo período de " + (ano - 1) + "</p>";
    h += '<div class="cr-ts">' + tile(at.c, "cultos", at.c, pa.c, "") + tile(at.p, "pessoas por culto, em média", at.p, pa.p, "") + tile(at.n, "novos nascimentos", at.n, pa.n, "dest") + tile(at.v, "visitantes", at.v, pa.v, "") + "</div>";

    if (!completo) return h + '<button type="button" class="cr-mais" data-cr-ver>' + I(IC.grafico) + "Ver gráficos completos</button></section>";
    // últimos 12 meses
    var ult = []; for (var i = 11; i >= 0; i--) { var d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1); ult.push({ ch: d.getFullYear() + "-" + pad(d.getMonth() + 1), rot: MES[d.getMonth()] }); }
    var W = 320, H = 120, X = function (i) { return 14 + i * (W - 28) / 11; };
    var ps = ult.map(function (u) { return mapa[u.ch] && mapa[u.ch].p || null; }), val = ps.filter(Boolean);
    if (val.length > 1) {
      var mn = Math.min.apply(0, val), mx = Math.max.apply(0, val), fol = Math.max(8, (mx - mn) * 0.25); mn = Math.max(0, mn - fol); mx += fol;
      var Y = function (v) { return 14 + (H - 34) * (1 - (v - mn) / (mx - mn)); };
      var pts = ps.map(function (v, i) { return v ? [X(i), Y(v), i, v] : null; }).filter(Boolean);
      var linha = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
      var area = linha + "L" + pts[pts.length - 1][0].toFixed(1) + " " + (H - 20) + "L" + pts[0][0].toFixed(1) + " " + (H - 20) + "Z";
      var ul = pts[pts.length - 1], cw = (W - 28) / 11;
      h += '<div class="cr-g"><p class="cr-gt">Pessoas por culto <small>média de cada mês · toque nos pontos</small></p><svg viewBox="0 0 ' + W + " " + H + '" class="cr-linha" role="img" aria-label="Média de pessoas por culto nos últimos 12 meses"><defs><linearGradient id="crA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7FB3B8" stop-opacity=".45"/><stop offset="1" stop-color="#7FB3B8" stop-opacity="0"/></linearGradient></defs>' +
        '<path class="cr-area" d="' + area + '" fill="url(#crA)"/><path class="cr-l" d="' + linha + '" pathLength="1"/>' +
        pts.map(function (p, i) { return '<circle class="cr-p' + (p === ul ? " on" : "") + '" style="--i:' + i + '" data-m="' + p[2] + '" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.8"/>'; }).join("") +
        '<text class="cr-vl" x="' + Math.min(ul[0], W - 16).toFixed(1) + '" y="' + (ul[1] - 12).toFixed(1) + '" text-anchor="middle">' + ul[3] + "</text>" +
        pts.map(function (p) { return '<rect class="cr-hit" data-crl="' + p[2] + '" data-v="' + p[3] + '" data-x="' + Math.min(Math.max(p[0], 16), W - 16).toFixed(1) + '" data-y="' + (p[1] - 12).toFixed(1) + '" x="' + (p[0] - cw / 2).toFixed(1) + '" y="0" width="' + cw.toFixed(1) + '" height="' + H + '"/>'; }).join("") +
        ult.map(function (u, i) { return '<text class="cr-x" x="' + X(i).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + u.rot + "</text>"; }).join("") + "</svg></div>";
    }
    // colheita: novo nascimento, batismo no Espírito e orações por cura
    var bs = ult.map(function (u) { var x = mapa[u.ch] || {}; return [x.n || 0, x.e || 0, x.k || 0]; });
    var tmx = Math.max.apply(0, bs.map(function (b) { return b[0] + b[1] + b[2]; }));
    if (tmx) {
      var bw = (W - 28) / 12 * 0.56, base = H - 20, esc_ = (H - 36) / tmx, cw2 = (W - 28) / 11;
      var NOME = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
      var leg = function (b, i) { var u = ult[i], t = cap(NOME[+u.ch.slice(5) - 1]) + " de " + u.ch.slice(0, 4) + ": "; return t + (b[0] + b[1] + b[2] ? [[b[0], "novo nascimento", "novos nascimentos"], [b[1], "batismo no Espírito", "batismos no Espírito"], [b[2], "oração por cura", "orações por cura"]].map(function (x) { return "<b>" + N(x[0]) + "</b> " + (x[0] == 1 ? x[1] : x[2]); }).join(" · ") : "nenhum registro"); };
      h += '<div class="cr-g"><p class="cr-gt">Colheita <small>por mês · toque nas barras</small></p><svg viewBox="0 0 ' + W + " " + H + '" class="cr-barras" role="img" aria-label="Novos nascimentos, batismos no Espírito e orações por cura nos últimos 12 meses">' +
        bs.map(function (b, i) {
          var y = base, out = "", cx = X(i);
          [["cr-n", b[0]], ["cr-e", b[1]], ["cr-k", b[2]]].forEach(function (s) { if (!s[1]) return; var hh = Math.max(2, s[1] * esc_); y -= hh; out += '<rect class="' + s[0] + '" x="' + (cx - bw / 2).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + hh.toFixed(1) + '" rx="2"/>'; });
          var tot = b[0] + b[1] + b[2];
          return '<g class="cr-b" style="--i:' + i + '">' + out + (tot ? '<text class="cr-bv" x="' + cx.toFixed(1) + '" y="' + (y - 4).toFixed(1) + '" text-anchor="middle">' + tot + "</text>" : "") + "</g>";
        }).join("") +
        ult.map(function (u, i) { return '<text class="cr-x" x="' + X(i).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + u.rot + "</text>"; }).join("") +
        bs.map(function (b, i) { return '<rect class="cr-hit" data-crb="' + i + '" data-t="' + esc(leg(b, i)) + '" x="' + (X(i) - cw2 / 2).toFixed(1) + '" y="0" width="' + cw2.toFixed(1) + '" height="' + H + '"/>'; }).join("") + "</svg>" +
        '<p class="cr-bsel">Toque em um mês para ver os números.</p><p class="cr-leg"><span><i class="cr-n"></i>Novo nascimento</span><span><i class="cr-e"></i>Batismo no Espírito</span><span><i class="cr-k"></i>Oração por cura</span></p></div>';
    }
    // por ano
    var anos = {}; M.forEach(function (x) { var a = x.m.slice(0, 4); (anos[a] = anos[a] || []).push(x.m); });
    var la = Object.keys(anos).sort().reverse().map(function (a) { return [a, junta(anos[a])]; }).filter(function (x) { return x[1].c; });
    if (la.length > 1) {
      var pmx = Math.max.apply(0, la.map(function (x) { return x[1].p; }));
      h += '<div class="cr-g"><p class="cr-gt">Ano a ano</p><div class="cr-anos">' + la.map(function (x) { var s = x[1]; return '<div class="cr-ano"><span class="cr-an">' + x[0] + '</span><span class="cr-ab"><i style="--w:' + Math.round(s.p / pmx * 100) + '%"></i><b>' + N(s.p) + ' <small>por culto</small></b></span><small class="cr-ai">' + N(s.c) + " cultos · " + N(s.n) + " novos nascimentos · " + N(s.v) + " visitantes</small></div>"; }).join("") + "</div></div>";
    }
    h += '<p class="cr-av">' + I('<path d="M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>') + "<span>Os números deste painel vêm dos relatórios de culto. Quanto mais completos e em dia estiverem os registros do culto e do Acolhe, mais fiel e real fica este retrato da igreja.</span></p>";
    return h + "</section>";
  }
  async function buscarTudo(ctx) {
    var A = self.Agenda, r = { eu: memo.eu, papel: memo.papel, evs: memo.evs || [], mana: memo.mana, erro: false }, sb = ctx.sb;
    var q = function (p, f) { return Promise.resolve().then(p).then(f, function () {}); };
    // tudo ao mesmo tempo: a abertura espera só a busca mais lenta, não a soma de todas
    await Promise.all([
      q(function () { return sb.from("mana").select("url,titulo,resumo,texto").order("created_at", { ascending: false }).limit(1).maybeSingle(); }, function (x) { r.mana = x.data || r.mana; }),
      q(function () { return sb.auth.getUser().then(function (u) { return sb.from("members").select("nome,email,role,cargo,recebe_oracao,recebe_gabinete").eq("user_id", u.data.user.id).maybeSingle(); }); }, function (x) { r.eu = x.data || r.eu; }),
      q(function () { return A.papel(sb); }, function (x) { r.papel = x; }),
      Promise.resolve().then(function () { return A.dados(sb); }).then(function (x) { r.evs = x; }, function () { r.erro = true; }),
      q(function () { return sb.rpc("crescimento"); }, function (x) { r.cr = x.data || memo.cr; }),
      q(function () { return sb.from("mana_lido").select("dia").gte("dia", A.ymd(new Date(Date.now() - 60 * 864e5))); }, function (x) { r.lidos = x.data ? x.data.map(function (y) { return y.dia; }) : memo.lidos; }),
      q(function () { return sb.rpc("meu_nivel_urna"); }, function (x) { r.urna = x.data || null; }),
      q(function () { return sb.rpc("meus_pedidos"); }, function (x) { var pd = x.data || []; r.ped = pd.filter(function (p) { return p.status == "novo"; }).length; r.pedt = pd.length; })
    ]);
    if (r.cr === undefined) r.cr = memo.cr; if (r.lidos === undefined) r.lidos = memo.lidos; if (r.ped === undefined) { r.ped = memo.ped || 0; r.pedt = memo.pedt || 0; }
    memo = { urna: r.urna === undefined ? memo.urna : r.urna, eu: r.eu, papel: r.papel, evs: r.evs, mana: r.mana, cr: r.cr, lidos: r.lidos || [], ped: r.ped || 0, pedt: r.pedt || 0, pronto: true };
    return r;
  }

  // Começa a buscar o Início enquanto o app ainda carrega os formulários
  var adiantado = null;
  function adiantar(sb) { if (!memo.pronto && !adiantado) adiantado = buscarTudo({ sb: sb }).catch(function () { adiantado = null; return buscarTudo({ sb: sb }); }); }
  // Resumo da urna (só para quem tem acesso ao painel): participantes e o mais votado de cada votação
  var URNA = { t: 0, d: null, nomes: null };
  function urnaCard() {
    if (!memo.urna) return "";
    var d = URNA.d, cab = '<div class="in-tit"><h3>🗳️ Apuração da urna</h3><button type="button" class="in-link" data-urna>Abrir painel' + I(IC.seta) + "</button></div>";
    if (d && d.erro) return memo.urna == "admin" ? '<div class="in-urna">' + cab + '<section class="card"><p class="mu" style="margin:0">Para ver os números aqui, ligue o painel em Perfil → Acessos da urna.</p></section></div>' : "";
    if (!d) return '<div class="in-urna">' + cab + '<section class="card" data-urna><span class="sk sk-s"></span><span class="sk sk-s"></span></section></div>';
    var bloco = function (t, c, nomes) {
      var top = Object.keys(c.votos || {}).map(function (k) { return [k, c.votos[k]]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0]); }).slice(0, 1); // o ranking completo fica no painel
      return '<div class="ur-l"><span class="ur-n"><b>' + c.envios + "</b><small>" + (c.envios == 1 ? "votou" : "votaram") + '</small></span><span class="ur-t"><small>' + t + "</small>" +
        (top.length ? top.map(function (x, i) { return "<span><i>" + (i + 1) + "º</i> " + esc((nomes && nomes[x[0]]) || "Nº " + x[0]) + " <b>" + x[1] + "</b></span>"; }).join("") : "<span>Sem votos ainda.</span>") + "</span></div>";
    };
    var N = URNA.nomes || {};
    return '<div class="in-urna">' + cab + '<section class="card" data-urna>' + bloco("Liderados → Líderes", d.lideres, N.lideres) + bloco("Líderes → Voluntários", d.voluntarios, N.voluntarios) + "</section></div>";
  }
  function atualizarUrna(sb, main) {
    if (Date.now() - URNA.t < 60000) return;
    URNA.t = Date.now();
    var nomes = URNA.nomes ? Promise.resolve(URNA.nomes) : fetch("../UrnaAvaliacao/painel/index.html").then(function (r) { return r.text(); }).then(function (h) {
      // os nomes dos candidatos ficam no próprio painel; lidos de lá para não manter duas listas
      var pega = function (n) { var m = h.match(new RegExp("const " + n + "=(\\[.*?\\]);")); var o = {}; if (m) JSON.parse(m[1]).forEach(function (x) { o[x.n] = x.nome; }); return o; };
      return { lideres: pega("LEADERS"), voluntarios: pega("VOL") };
    }).catch(function () { return null; });
    Promise.all([sb.functions.invoke("urna", { body: { acao: "contagem" } }).then(function (r) { return r.data || { erro: "falha" }; }, function () { return { erro: "falha" }; }), nomes]).then(function (x) {
      URNA.d = x[0] && x[0].lideres ? x[0] : { erro: (x[0] && x[0].erro) || "falha" }; URNA.nomes = x[1];
      var c = main.querySelector(".in-urna"); if (!c) return;
      var w = document.createElement("div"); w.innerHTML = urnaCard();
      if (w.firstChild) c.replaceWith(w.firstChild); else c.remove();
    });
  }

  // Esqueleto do Início: mesmo desenho da tela pronta, para o conteúdo "assentar" no lugar sem pulo
  function esqueleto() {
    var l = function (w, h, m) { return '<span class="sk" style="width:' + w + ';height:' + h + 'px;margin-bottom:' + (m == null ? 10 : m) + 'px"></span>'; };
    return '<div class="in-wrap in-esq" aria-hidden="true"><header class="in-hero">' + l("62%", 30, 12) + l("78%", 13) + l("54%", 13, 0) + '</header>' +
      '<section class="card">' + l("34%", 11) + l("70%", 16) + l("30%", 12, 16) + '<div class="esq-dots">' + "<i></i>".repeat(7) + '</div></section>' +
      '<div class="esq-duo"><section class="card">' + l("50%", 11) + l("30%", 22) + l("80%", 11, 0) + '</section><section class="card">' + l("50%", 11) + l("30%", 22) + l("80%", 11, 0) + '</section></div>' +
      l("38%", 16, 12) + '<section class="card">' + l("64%", 13) + l("46%", 11, 14) + '<div class="esq-grid">' + "<i></i>".repeat(6) + "</div></section></div>";
  }
  // Conteúdo chegando: o esqueleto se desfaz por cima enquanto o conteúdo aparece no mesmo lugar (sem pulo)
  function chegar(main, esq, pos) {
    if (!esq || !main.animate || matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    if (getComputedStyle(main).position == "static") main.style.position = "relative";
    esq.style.cssText = "position:absolute;left:" + pos.l + "px;top:" + pos.t + "px;width:" + pos.w + "px;margin:0;pointer-events:none;z-index:2";
    main.appendChild(esq);
    var w = main.querySelector(".in-wrap:not(.in-esq)");
    if (w) w.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: "ease-out" });
    esq.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: "ease-out" }).finished.then(function () { esq.remove(); }, function () { esq.remove(); });
  }

  async function abrir(ctx) {
    var A = self.Agenda, main = ctx.main, hj = A.hoje();
    sel = sel || hj; rolagem(main);
    var top = document.querySelector("#shell>.top"); if (top) top.style.setProperty("--in-y", "0px");
    // Volta ao Início sem "piscar": usa o que já foi carregado e atualiza por trás, em silêncio.
    var eu = memo.eu, papel = memo.papel, evs = memo.evs || [], mana = memo.mana, cr0 = memo.cr, erroAg = false, primeira = !memo.pronto;
    if (primeira) {
      if (!main.querySelector(".in-esq")) main.innerHTML = esqueleto();
      var r = await (adiantado || buscarTudo(ctx)); adiantado = null; eu = r.eu; papel = r.papel; evs = r.evs; mana = r.mana; erroAg = r.erro;
    }
    var f = A.filtros(), vis = evs.filter(function (e) { return A.visivel(e, f); });
    var resp = ctx.resp ? ctx.resp() : [], forms = ctx.forms();
    var tem = function (s) { return forms.some(function (x) { return x.slug == s; }); };

    var desenha = function () {
      var doDia = vis.filter(function (e) { return A.cobre(e, sel); });
      var hojeEvs = vis.filter(function (e) { return A.cobre(e, hj); });
      var cj = vis.filter(function (e) { return e.conjunto && (e.data_fim || e.data) >= hj; }).slice(0, 3);
      var agora = new Date(), hhmm = String(agora.getHours()).padStart(2, "0") + ":" + String(agora.getMinutes()).padStart(2, "0");
      var proxEv = vis.find(function (e) { return !A.niver(e) && (e.data > hj || (A.cobre(e, hj) && (!e.hora || String(e.hora).slice(0, 5) >= hhmm || (e.data_fim && e.data_fim > hj)))); });

      var lim = new Date(); lim.setDate(lim.getDate() - 30); var lim30 = A.ymd(lim);
      var cultos = resp.filter(function (r) { return r.form_slug == "relatorio-culto"; }).sort(function (a, b) { return dataDe(a) < dataDe(b) ? 1 : -1; });
      var ult = cultos[0], ant = cultos[1];
      var pres = function (r) { return (+r.data.adultos || 0) + (+r.data.criancas || 0); };
      var c30 = cultos.filter(function (r) { return dataDe(r) >= lim30; });
      var soma = function (lista, k) { return lista.reduce(function (s, r) { return s + (+r.data[k] || 0); }, 0); };
      var media = c30.length ? Math.round(c30.reduce(function (s, r) { return s + pres(r); }, 0) / c30.length) : 0;
      var ac = resp.filter(function (r) { return r.form_slug == "acolhe"; }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
      var ac30 = ac.filter(function (r) { return dataDe(r) >= lim30; });
      var aguardando = ac.filter(function (r) { return r.status == "novo"; }).length;
      var novas = resp.filter(function (r) { return r.status == "novo"; }).length;

      var h = "";
      // Cabeçalho em destaque
      var sub = [eu && eu.cargo ? eu.cargo : PAPEL[papel] || "", "Verbo da Vida Marcolândia"].filter(Boolean).join(" • ");
      h += '<header class="in-hero"><h1>' + saudacao() + (nomeCurto(eu) ? ", " + esc(nomeCurto(eu)) : "") + '!</h1><p class="in-sub">' + esc(sub) + '</p><p class="in-hoje">' + I(IC.cal) + esc(cap(A.dataLonga(hj))) + " de " + new Date().getFullYear() + "</p></header>";

      // Maná Diário do Ministério Verbo da Vida (texto completo no site deles)
      if (mana && /^https:\/\/verbodavida\.org\.br\//.test(mana.url)) {
        var mt = String(mana.titulo).split(/\s+[-–]\s+/), mdia = mt.length > 1 ? cap(mt[0].toLowerCase()) : "", mnome = mt.length > 1 ? mt.slice(1).join(" – ") : mana.titulo;
        var mver = (String(mana.resumo || "").match(/^[^)]*\)/) || [""])[0];
        h += '<div class="in-mana-box">' + (mana.texto ? '<button type="button" class="in-mana" data-in-mana>' : '<a class="in-mana" href="' + esc(mana.url) + '" target="_blank" rel="noopener">') + '<span class="in-mana-ic">' + I(IC.livro) + '</span><span class="in-mana-tx"><small>Maná Diário' + (mdia ? " · " + esc(mdia) : "") + "</small><strong>" + esc(mnome) + "</strong>" + (mver ? "<em>" + esc(mver) + "</em>" : "") + '<span class="in-mana-ler">Ler devocional' + I(IC.dir) + "</span></span>" + (mana.texto ? "</button>" : "</a>") + semanaMana() + "</div>";
      }

      // Pedidos encaminhados para mim ainda não marcados
      // aparece sempre para quem recebe pedidos (marcado em Acessos) ou já recebeu algum
      if (memo.ped || memo.pedt || (memo.eu && (memo.eu.recebe_oracao || memo.eu.recebe_gabinete))) h += '<button type="button" class="in-ped' + (memo.ped ? "" : " calmo") + '" data-in-ir="pedidos"><span>🙏</span><span><strong>' + (memo.ped ? (memo.ped == 1 ? "1 pedido novo para você" : memo.ped + " pedidos novos para você") : "Pedidos para mim") + '</strong><small>' + (memo.ped ? "Toque para ver e marcar quando orar ou atender" : memo.pedt ? "Nenhum pedido novo · toque para ver os anteriores" : "Nenhum pedido por enquanto") + '</small></span>' + I(IC.seta, "in-chev") + "</button>";

      h += '<div class="ag-avisos" id="in-avisos"></div>';

      // Próximo compromisso
      if (proxEv) {
        var ig = A.IGREJAS[proxEv.igreja] || {}, ehHoje = A.cobre(proxEv, hj);
        h += '<button type="button" class="in-prox" data-ag-ev="' + proxEv.id + '"><span class="in-prox-ic">' + I(IC.cal) + '</span><span class="in-prox-tx"><small>Próximo compromisso · ' + (ehHoje ? "hoje" : esc(A.dataLonga(proxEv.data))) + "</small><strong>" + (proxEv.hora ? A.hora(proxEv.hora) + " – " : "") + esc(proxEv.titulo) + '</strong><span class="in-meta">' +
          (proxEv.local ? "<span>" + I(IC.local) + esc(proxEv.local) + "</span>" : "") + '<span style="--c:' + (ig.c || "#fff") + '">' + I(IC.igreja) + esc(ig.curto || ig.n || "") + "</span>" + (proxEv.conjunto ? '<span class="ag-cj">Todas as igrejas</span>' : "") + "</span></span>" + I(IC.seta, "in-chev") + "</button>";
      } else {
        h += '<div class="in-prox vazio"><span class="in-prox-ic">' + I(IC.cal) + '</span><span class="in-prox-tx"><small>Próximo compromisso</small><strong>Nada marcado por enquanto</strong>' + (A.podeEditar() ? '<span class="in-meta"><button type="button" class="in-link" data-in-novo>+ Criar evento</button></span>' : "") + "</span></div>";
      }

      // Aniversariantes: lembrete à parte (o primeiro dia com aniversário nos próximos 7)
      var fim7 = new Date(); fim7.setDate(fim7.getDate() + 6);
      var nv = vis.filter(function (e) { return A.niver(e) && e.data >= hj && e.data <= A.ymd(fim7); });
      if (nv.length) {
        var am = new Date(); am.setDate(am.getDate() + 1);
        var dn = nv[0].data, nd = nv.filter(function (e) { return e.data == dn; }), soCas = nd.every(function (e) { return e.tipo == "casamento"; });
        h += '<button type="button" class="ag-nv in-nv" data-ag-dia="' + dn + '"><span class="ag-nv-i" aria-hidden="true">' + (soCas ? "💍" : "🎂") + '</span><span class="ag-tx"><small>' + (soCas ? "Aniversário de casamento" : nd.length > 1 ? "Aniversariantes" : "Aniversário") + " · " + (dn == hj ? "hoje" : dn == A.ymd(am) ? "amanhã" : esc(A.dataLonga(dn))) + "</small><strong>" + esc(nd.map(A.nomeNiver).join(", ")) + "</strong></span></button>";
      }

      // Agenda da semana
      var dSel = A.deYmd(sel);
      h += '<div class="in-tit"><h3>' + (aberto ? "Agenda do mês" : "Agenda da semana") + '</h3><button type="button" class="in-link in-exp">' + (aberto ? "Ver semana" : "Ver mês") + I(IC.dir) + "</button></div>" +
        (aberto ? '<section class="card in-mescard">' + A.mes(vis, dSel.getFullYear(), dSel.getMonth(), sel) + "</section>" : A.semana(vis, sel)) +
        '<div class="in-dia">' + (erroAg ? '<p class="mu">Não foi possível carregar a agenda.</p>' : doDia.length ? '<div class="ag-lista">' + doDia.map(function (e) { return A.item(e, false); }).join("") + "</div>" : '<p class="mu in-nada">' + esc(cap(A.dataLonga(sel))) + ": nada marcado." + (A.podeEditar() ? ' <button type="button" class="in-link" data-in-novo>+ Criar evento</button>' : "") + "</p>") + "</div>";

      h += urnaCard();

      if (!forms.length) h += crescimento(memo.cr); // quem tem formulários vê no Painel de cultos

      // Cartões destacados (só aparecem para quem tem acesso a esses formulários)
      var cartao = function (cls, ic, t, n, legenda, ir, pct) { return '<button type="button" class="in-dest ' + cls + '" data-in-ir="' + ir + '"><span class="in-dest-cab">' + I(ic, "in-dest-ic") + "<span>" + t + "</span>" + I(IC.seta, "in-chev") + "</span><b>" + N(n) + "</b><small>" + legenda + '</small><i style="--p:' + Math.round(Math.max(6, Math.min(100, pct || 0))) + '%"></i></button>'; };
      var dd = [];
      if (tem("acolhe")) dd.push(cartao("lar", IC.pessoas, "Acolhe", aguardando, aguardando == 1 ? "Visitante aguardando contato" : "Visitantes aguardando contato", "contatos", ac30.length ? 100 - aguardando / Math.max(ac30.length, aguardando) * 100 : 100));
      if (tem("relatorio-culto")) dd.push(cartao("ver", IC.grafico, "Cultos", ult ? pres(ult) : 0, ult ? "Presentes no último culto" : "Nenhum relatório ainda", "painel:cultos", media && ult ? pres(ult) / (media * 1.25) * 100 : 0));
      if (dd.length) h += '<div class="in-dests' + (dd.length == 1 ? " um" : "") + '">' + dd.join("") + "</div>";

      // Registro de culto
      if (tem("relatorio-culto")) {
        var V = function (n, t, k) { var d = ant && k ? (k == "pres" ? pres(ult) - pres(ant) : (+ult.data[k] || 0) - (+ant.data[k] || 0)) : null; return '<div class="in-v"><b>' + N(n) + (d ? '<em class="' + (d > 0 ? "sobe" : "desce") + '">' + (d > 0 ? "+" : "") + N(d) + "</em>" : "") + "</b><small>" + t + "</small></div>"; };
        h += '<div class="in-tit"><h3>' + I(IC.microfone, "in-raio ver") + 'Último culto</h3><button type="button" class="in-link" data-in-ir="painel:cultos">Ver relatórios' + I(IC.dir) + "</button></div>";
        h += ult ? '<button type="button" class="in-bloco" data-in-ir="painel:cultos"><span class="in-bcab"><strong>' + esc(String(ult.data.dia || "Culto").split(" - ").join(" · ")) + "</strong><small>" + esc(cap(A.dataLonga(dataDe(ult)))) + (ult.data.ministro ? " · Ministrou: " + esc(ult.data.ministro) : "") + '</small></span><span class="in-vs">' +
          V(+ult.data.adultos || 0, "Adultos", "adultos") + V(+ult.data.criancas || 0, "Crianças", "criancas") + V(+ult.data.visitantes || 0, "Visitantes", "visitantes") +
          V(+ult.data.nascimento || 0, "Novos nascimentos") + V(+ult.data.espirito || 0, "Batismos no Espírito") + V(+ult.data.cura || 0, "Orações por cura") +
          '</span><span class="in-rod">Últimos 30 dias: <b>' + N(c30.length) + "</b> cultos · média de <b>" + N(media) + "</b> pessoas · <b>" + N(soma(c30, "visitantes")) + "</b> visitantes · <b>" + N(soma(c30, "nascimento")) + "</b> novos nascimentos</span></button>"
          : '<p class="mu in-nada">Nenhum relatório de culto enviado ainda.</p>';
      }

      // Acolhe
      if (tem("acolhe")) {
        h += '<div class="in-tit"><h3>' + I(IC.coracao, "in-raio") + 'Acolhe</h3><button type="button" class="in-link" data-in-ir="contatos">Contatados' + I(IC.dir) + "</button></div>";
        h += '<div class="in-mini" data-in-ir="painel:acolhe" role="button" tabindex="0"><div><b>' + N(ac30.length) + "</b><small>visitantes em 30 dias</small></div><div><b>" + N(aguardando) + "</b><small>aguardando contato</small></div><div><b>" + N(ac30.filter(function (r) { return r.data.entregou == "Sim"; }).length) + "</b><small>decisões por Jesus</small></div><div><b>" + N(ac30.filter(function (r) { return r.data.visitando == "Sim"; }).length) + "</b><small>apenas visitando</small></div></div>";
        var rec = ac.slice(0, 4);
        if (rec.length) h += '<div class="in-lista">' + rec.map(function (r) {
          var nm = String(r.data.nome || "Sem nome"), ini = nm.trim().split(/\s+/).map(function (p) { return p.charAt(0); }).slice(0, 2).join("").toUpperCase();
          return '<button type="button" class="in-pess" data-in-ir="' + (r.status == "novo" ? "caixa" : "contatos") + '"><span class="in-av">' + esc(ini) + '</span><span class="in-ptx"><strong>' + esc(nm) + "</strong><small>" + esc(cap(A.dataLonga(dataDe(r)))) + (r.data.bairro ? " · " + esc(r.data.bairro) : "") + "</small></span>" +
            '<span class="in-ptags">' + (r.data.entregou == "Sim" ? '<span class="in-tag dec">Decisão</span>' : "") + '<span class="in-tag ' + (r.status == "novo" ? "ag" : "ok") + '">' + (r.status == "novo" ? "Aguardando" : "Contatado") + "</span></span></button>";
        }).join("") + "</div>";
      }

      // Eventos em conjunto
      if (cj.length) h += '<div class="in-tit"><h3>' + I(IC.estrela, "in-raio our") + 'Para todas as igrejas</h3><button type="button" class="in-link" data-in-ir="agenda">Agenda' + I(IC.dir) + '</button></div><div class="ag-lista">' + cj.map(function (e) { return A.item(e, true); }).join("") + "</div>";

      main.innerHTML = '<div class="in-wrap">' + h + "</div>";
      if (self.Culto) Culto.estado().then(function (e) { var hero = main.querySelector(".in-hero"); if (hero && e && !hero.querySelector(".cv-faixa")) hero.insertAdjacentHTML("beforeend", Culto.faixa(e)); });
      var av = main.querySelector("#in-avisos"); if (av && A.podeEditar()) A.ligarAvisos(ctx, av, function () { abrir(ctx); });
    };
    var esq = primeira && main.querySelector(".in-esq"), pos = null;
    if (esq) { var mr = main.getBoundingClientRect(), er = esq.getBoundingClientRect(); pos = { l: er.left - mr.left + main.scrollLeft, t: er.top - mr.top + main.scrollTop, w: er.width }; }
    desenha();
    if (esq) chegar(main, esq, pos);
    if (memo.urna) atualizarUrna(ctx.sb, main);
    if (!primeira) buscarTudo(ctx).then(function (r) {
      if (!main.querySelector(".in-wrap")) return;
      var mudou = JSON.stringify([r.eu, r.evs, r.mana, r.cr]) !== JSON.stringify([eu, evs, mana, cr0]);
      eu = r.eu; papel = r.papel; evs = r.evs; mana = r.mana; erroAg = r.erro; vis = evs.filter(function (e) { return A.visivel(e, A.filtros()); });
      if (mudou) { var y = main.scrollTop; desenha(); main.scrollTop = y; }
    });

    main.onclick = function (ev) {
      if (!main.querySelector(".in-wrap")) return;
      var mn = ev.target.closest("[data-mn-dia]"); if (mn) return marcarMana(ctx.sb, mn.dataset.mnDia);
      if (ev.target.closest("[data-in-mana]")) return lerMana(mana, ctx.sb);
      if (ev.target.closest("[data-cr-ver]")) return verCrescimento(memo.cr);
      if (ev.target.closest("[data-urna]")) return self.abrirUrna && self.abrirUrna();
      var t = ev.target.closest("[data-ag-dia],[data-ag-ev],.in-exp,[data-in-ir],[data-in-novo]"); if (!t) return;
      if (t.dataset.agDia) { sel = t.dataset.agDia; return desenha(); }
      if (t.classList.contains("in-exp")) { aberto = !aberto; return desenha(); }
      if (t.dataset.agEv) return A.folha(ctx, evs.find(function (e) { return e.id == t.dataset.agEv; }), function () { abrir(ctx); });
      if (t.hasAttribute("data-in-novo")) return A.folha(ctx, { igreja: "marcolandia", data: sel, conjunto: false }, function () { abrir(ctx); });
      if (t.dataset.inIr) { main.onclick = null; ctx.ir(t.dataset.inIr); }
    };
  }
  // Leitura do Maná Diário dentro do app (texto vem limpo do servidor: só tags de texto, sem atributos)
  function lerMana(m, sb) {
    if (!m || document.querySelector(".mana-ler")) return;
    var mt = String(m.titulo).split(/\s+[-–]\s+/), dia = mt.length > 1 ? cap(mt[0].toLowerCase()) : "", nome = mt.length > 1 ? mt.slice(1).join(" – ") : m.titulo;
    var d = document.createElement("div"); d.className = "dr mana-ler"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Maná Diário");
    d.innerHTML = '<div class="dh"><div><small class="mu">Maná Diário' + (dia ? " · " + esc(dia) : "") + "</small><h2>" + esc(nome) + '</h2></div><button class="x" type="button" aria-label="Fechar">✕</button></div><article class="mana-tx">' + m.texto + '</article><p class="mana-fonte">Fonte: Ministério Verbo da Vida · <a href="' + esc(m.url) + '" target="_blank" rel="noopener">ver no site</a></p><button type="button" class="mn-lido"></button>';
    var bl = d.querySelector(".mn-lido"); atualizaLido(bl); bl.onclick = function () { marcarMana(sb, self.Agenda.hoje()); };
    var fechar = function () { removeEventListener("popstate", volta); self.fecharSuave(d, function () { d.remove(); }, true); };
    var volta = function () { fechar(); };
    d.querySelector(".x").onclick = function () { history.back(); };
    document.body.appendChild(d); d.scrollTop = 0;
    history.pushState(Object.assign({}, history.state, { mana: 1 }), "", location.hash);
    addEventListener("popstate", volta);
  }
  function verCrescimento(cr) {
    if (!cr || document.querySelector(".cres-ler")) return;
    var d = document.createElement("div"); d.className = "dr cres-ler"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Crescimento da igreja");
    d.innerHTML = '<div class="dh"><div><small class="mu">Verbo da Vida Marcolândia</small><h2>Como a igreja está crescendo</h2></div><button class="x" type="button" aria-label="Fechar">✕</button></div>' + crescimento(cr, true);
    var fechar = function () { removeEventListener("popstate", fechar); self.fecharSuave(d, function () { d.remove(); }, true); };
    d.querySelector(".x").onclick = function () { history.back(); };
    d.addEventListener("click", function (ev) {
      var t = ev.target.closest(".cr-hit"); if (!t) return;
      var svg = t.ownerSVGElement;
      if (t.dataset.crl != null) {
        var vl = svg.querySelector(".cr-vl"); vl.setAttribute("x", t.dataset.x); vl.setAttribute("y", t.dataset.y); vl.textContent = t.dataset.v;
        svg.querySelectorAll(".cr-p").forEach(function (c) { c.classList.toggle("on", c.dataset.m == t.dataset.crl); });
      } else {
        svg.classList.add("sel");
        svg.querySelectorAll(".cr-b").forEach(function (g, i) { g.classList.toggle("on", i == t.dataset.crb); });
        svg.parentNode.querySelector(".cr-bsel").innerHTML = t.dataset.t;
      }
    });
    document.body.appendChild(d); d.scrollTop = 0;
    history.pushState(Object.assign({}, history.state, { cres: 1 }), "", location.hash);
    addEventListener("popstate", fechar);
  }
  self.Inicio = { abrir: abrir, esqueleto: esqueleto, adiantar: adiantar, crescimento: async function (sb) {
    if (!memo.cr) try { memo.cr = (await sb.rpc("crescimento")).data; } catch (e) {}
    verCrescimento(memo.cr);
  } };
})();
