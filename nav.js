// Barra de navegação: pílula de vidro que desliza até a aba escolhida (com leve "elástico")
// e ícone que dá um pulinho ao ser tocado.
(function () {
  function iniciar() {
    var nav = document.querySelector(".top nav");
    if (!nav) return;
    var ind = document.createElement("span");
    ind.className = "nav-ind";
    ind.setAttribute("aria-hidden", "true");
    nav.insertBefore(ind, nav.firstChild);
    var primeira = true;

    function mover() {
      var on = nav.querySelector("button.on");
      if (!on || !on.offsetWidth) { ind.style.opacity = "0"; return; }
      if (primeira) ind.style.transition = "none";
      ind.style.opacity = "1";
      ind.style.width = on.offsetWidth + "px";
      ind.style.height = on.offsetHeight + "px";
      ind.style.transform = "translate(" + on.offsetLeft + "px," + on.offsetTop + "px)";
      if (primeira) { ind.offsetWidth; ind.style.transition = ""; primeira = false; }
    }

    new MutationObserver(function (lista) {
      for (var i = 0; i < lista.length; i++) {
        var b = lista[i].target;
        if (b.tagName === "BUTTON" && b.classList.contains("on") && lista[i].oldValue && lista[i].oldValue.indexOf("on") < 0) {
          b.classList.remove("pulo"); b.offsetWidth; b.classList.add("pulo");
        }
      }
      mover();
    }).observe(nav, { attributes: true, attributeFilter: ["class", "hidden"], attributeOldValue: true, subtree: true });

    window.addEventListener("resize", mover);
    var shell = document.getElementById("shell");
    if (shell) new MutationObserver(function () { requestAnimationFrame(mover); }).observe(shell, { attributes: true, attributeFilter: ["hidden"] });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(mover);
    requestAnimationFrame(mover);
  }
  // Barra superior: altura (para o conteúdo passar por baixo) e estado ao rolar
  function topo() {
    var top = document.querySelector("#shell>.top"), main = document.getElementById("main");
    if (!top || !main) return;
    var mede = function () { document.documentElement.style.setProperty("--topo-h", top.offsetHeight + "px"); };
    var rola = function () { top.classList.toggle("rolando", main.scrollTop > 8); };
    mede(); rola();
    window.addEventListener("resize", mede);
    if (window.ResizeObserver) new ResizeObserver(mede).observe(top);
    main.addEventListener("scroll", rola, { passive: true });
    new MutationObserver(function () { requestAnimationFrame(rola); }).observe(main, { childList: true });
  }
  // Só no Início e na Caixa de entrada (celular): a barra desce ao rolar a página e volta assim que rola de volta
  function esconderAoRolar() {
    var top = document.querySelector("#shell>.top"), main = document.getElementById("main");
    if (!top || !main) return;
    var tela = function () { return main.querySelector(":scope>.in-wrap") ? "inicio" : top.querySelector('nav button.on[data-t="caixa"]') ? "caixa" : ""; };
    var ultimo = 0, era = tela(), trocou = 0;
    var ocultar = function (sim) { top.classList.toggle("nav-oculta", sim); };
    main.addEventListener("scroll", function () {
      // Limita ao conteúdo: o "elástico" do iPhone no topo e no fim não conta como rolagem
      var y = Math.max(0, Math.min(main.scrollTop, main.scrollHeight - main.clientHeight));
      if (y > 8 && Math.abs(y - ultimo) < 5) return;
      // Ao trocar de tela a posição é restaurada pelo app, não pelo dedo: não esconde
      ocultar(y > 8 && y > ultimo && tela() && Date.now() - trocou > 400);
      ultimo = y;
    }, { passive: true });
    new MutationObserver(function () {
      var agora = tela();
      if (agora === era) return;
      era = agora; trocou = Date.now(); ultimo = main.scrollTop; ocultar(false);
    }).observe(main, { childList: true });
    top.querySelector("nav").addEventListener("focusin", function () { ocultar(false); });
  }
  function tudo() { iniciar(); topo(); esconderAoRolar(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tudo); else tudo();
})();
