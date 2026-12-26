// Suavidade: depois de um toque, só o que mudou na tela aparece deslizando de leve; o que ficou igual não se mexe.
// Vale para qualquer tela dentro de #main, das fichas (.dr) e das folhas, inclusive as que forem criadas depois.
(function () {
  var RAIZ = "#main,.dr,.ep-folha,.nt-pain", CURVA = "cubic-bezier(.22,.8,.24,1)", toque = 0, alvo = null;
  var calmo = function () { return !document.body.animate || matchMedia("(prefers-reduced-motion:reduce)").matches; };
  document.addEventListener("click", function (e) { toque = Date.now(); alvo = e.target; }, true);
  document.addEventListener("keydown", function () { toque = 0; }, true); // digitando na busca a lista não fica pulando

  function animando(el) { // a tela (ou algo em volta) já está entrando com animação própria
    for (; el && el != document.body; el = el.parentElement) if (el.getAnimations().some(function (a) { return a.playState == "running" && !(self.CSSTransition && a instanceof CSSTransition) && a.effect.getTiming().iterations != Infinity; })) return true;
    return false;
  }
  function entra(el) {
    if (el.nodeType != 1 || el.offsetHeight < 28 || el.closest("[aria-hidden=true]") || animando(el)) return;
    el.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: CURVA });
  }
  // Desce até achar os blocos que realmente mudaram. O botão tocado (ou algo que só trocou de cor) fica firme
  function mudou(velhos, novos, saida) {
    novos.forEach(function (n, i) {
      var v = velhos[i];
      if (!v || v.tagName != n.tagName || v.classList[0] != n.classList[0]) return saida.push(n);
      if (v.outerHTML == n.outerHTML || (v.textContent == n.textContent && n.textContent)) return;
      var tocado = v.contains(alvo);
      if (!n.children.length || (n.offsetHeight < 110 && !tocado)) { if (!tocado) saida.push(n); return; }
      var dentro = []; mudou([].slice.call(v.children), [].slice.call(n.children), dentro);
      if (dentro.length) saida.push.apply(saida, dentro);
    });
  }
  new MutationObserver(function (lista) {
    if (Date.now() - toque > 3000 || calmo()) return;
    var els = function (nl) { return [].filter.call(nl, function (x) { return x.nodeType == 1; }); }, saida = [];
    lista.forEach(function (m) {
      if (!m.target.closest || !m.target.closest(RAIZ)) return;
      if (m.type == "attributes") {
        if (m.attributeName == "open" ? !m.target.open : m.target.hidden || m.target.matches(RAIZ)) return;
        return saida.push.apply(saida, m.attributeName == "open" ? [].slice.call(m.target.children, 1) : [m.target]);
      }
      var novos = els(m.addedNodes); if (novos.length) mudou(els(m.removedNodes), novos, saida);
    });
    saida.filter(function (el, i) { return saida.indexOf(el) == i && el.isConnected && !saida.some(function (p) { return p != el && p.contains(el); }); }).slice(0, 40).forEach(entra);
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open"] });

  // lado: telas que saem pela direita e também fecham pelo gesto de voltar
  // Fecha com a mesma suavidade com que abriu. No iPhone, o gesto de arrastar já mostra a tela anterior: não anima de novo.
  self.fecharSuave = function (el, fim, lado) {
    if (calmo() || (lado && !self.voltaAnima())) return fim();
    el.style.pointerEvents = "none";
    el.animate([{}, lado ? { transform: "translateX(100%)" } : { opacity: 0 }], { duration: lado ? 240 : 170, easing: "ease-in", fill: "forwards" }).finished.then(function (a) { fim(); el.style.pointerEvents = ""; a.cancel(); }, fim);
  };
})();

// Teclado aberto: o iPhone não encolhe a tela, só empurra a página para cima. As folhas passam a caber
// no espaço livre acima do teclado (regras html.teclado em pro.css), com título e botões à vista.
(function () {
  "use strict";
  var vv = self.visualViewport, h = document.documentElement;
  if (!vv) return;
  var ajustar = function () {
    var el = document.activeElement, folha = el && el.closest && el.closest(".ep-folha");
    var abaixo = h.clientHeight - vv.height - vv.offsetTop, aberto = !!folha && h.clientHeight - vv.height > 120;
    h.classList.toggle("teclado", aberto);
    if (!aberto) return;
    h.style.setProperty("--tec-h", vv.height + "px");
    h.style.setProperty("--tec-topo", Math.max(0, vv.offsetTop) + "px");
    h.style.setProperty("--tec-baixo", Math.max(0, abaixo) + "px");
    var c = el.getBoundingClientRect(), f = folha.getBoundingClientRect();
    if (c.top < f.top + 12) folha.scrollTop -= f.top + 12 - c.top;
    else if (c.bottom > f.bottom - 12) folha.scrollTop += Math.min(c.bottom - f.bottom + 12, c.top - f.top - 12);
  };
  vv.addEventListener("resize", ajustar);
  vv.addEventListener("scroll", ajustar);
  document.addEventListener("focusin", ajustar);
  document.addEventListener("focusout", function () { setTimeout(ajustar, 60); });
})();
