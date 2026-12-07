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
    }).observe(nav, { attributes: true, attributeFilter: ["class"], attributeOldValue: true, subtree: true });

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
  function tudo() { iniciar(); topo(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tudo); else tudo();
})();
