// Puxar para atualizar (painel e liderança), com o ícone da identidade.
(function () {
  var LIMITE = 72, MAX = 120;
  var ind, img, inicioY = null, dist = 0, ativo = false, atualizando = false;

  function criar() {
    ind = document.createElement("div");
    ind.className = "puxar";
    ind.setAttribute("aria-hidden", "true");
    img = document.createElement("img");
    img.src = "logo.png"; img.alt = "";
    ind.appendChild(img);
    document.body.appendChild(ind);
  }

  function rolador() {
    var shell = document.getElementById("shell");
    var main = document.getElementById("main");
    if (shell && !shell.hidden && main) return main;
    return null;
  }

  function bloqueado(alvo) {
    var dr = document.getElementById("dr");
    if (dr && !dr.hidden) return true;
    // Só puxa a partir do conteúdo da página: telas por cima (culto, folhas, conferência) têm rolagem própria.
    if (document.querySelector(".cv-tela,.ep-folha-fundo")) return true;
    var main = document.getElementById("main");
    if (!alvo || !main || !main.contains(alvo)) return true;
    return alvo.closest && alvo.closest("input,textarea,select,.dr,.pwa");
  }

  function mostrar(d) {
    var p = Math.min(d / LIMITE, 1);
    ind.style.opacity = String(Math.min(1, d / 30));
    ind.style.transform = "translate(-50%," + (Math.min(d, MAX) - 56) + "px) scale(" + (0.6 + 0.4 * p) + ")";
    ind.style.setProperty("--r", (d * 4) + "deg");
    ind.classList.toggle("pronto", d >= LIMITE);
  }

  function esconder() {
    ind.style.transition = "transform .25s ease, opacity .25s ease";
    ind.style.opacity = "0";
    ind.style.transform = "translate(-50%,-56px) scale(.6)";
    setTimeout(function () { ind.style.transition = ""; }, 260);
  }

  document.addEventListener("touchstart", function (e) {
    var el = rolador();
    if (!el || atualizando || e.touches.length !== 1 || bloqueado(e.target)) { inicioY = null; return; }
    if (el.scrollTop > 0) { inicioY = null; return; }
    inicioY = e.touches[0].clientY; dist = 0; ativo = false;
  }, { passive: true });

  document.addEventListener("touchmove", function (e) {
    if (inicioY === null) return;
    var el = rolador();
    var dy = e.touches[0].clientY - inicioY;
    if (!el || el.scrollTop > 0 || dy <= 0) { if (ativo) { esconder(); ativo = false; } return; }
    ativo = true;
    dist = dy * 0.5;  // resistência
    if (e.cancelable) e.preventDefault();
    mostrar(dist);
  }, { passive: false });

  document.addEventListener("touchend", function () {
    if (inicioY === null) return;
    inicioY = null;
    if (!ativo) return;
    ativo = false;
    if (dist >= LIMITE && self.EditorPro && EditorPro.sujo()) { esconder(); alert("Salve as alterações do formulário antes de atualizar."); return; }
    if (dist >= LIMITE) {
      atualizando = true;
      ind.style.transition = "transform .2s ease";
      ind.style.transform = "translate(-50%," + (LIMITE - 46) + "px) scale(1)";
      ind.classList.add("girando");
      if (navigator.vibrate) navigator.vibrate(10);
      setTimeout(function () { location.reload(); }, 450);
    } else {
      esconder();
    }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", criar); else criar();
})();
