// Tela de entrada "Instale o app": aparece no celular quando o app é aberto pelo navegador
// (link do WhatsApp, Safari, Chrome) em vez do ícone da tela inicial.
(function () {
  "use strict";
  var ua = navigator.userAgent;
  var app = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  var ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var android = /android/i.test(ua);
  var dispensou = false;
  try { dispensou = sessionStorage.getItem("inst_x") === "1"; } catch (e) {}
  if (app || !(ios || android) || dispensou) return;
  self.__instalar = true; // o aviso pequeno antigo não aparece junto

  var ev = null;
  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); ev = e; var b = document.getElementById("in-bt"); if (b) b.hidden = false; });
  addEventListener("appinstalled", function () { fechar(); });

  var I = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + "</svg>"; };
  var COMP = I('<path d="M12 3v12M8 7l4-4 4 4M5 11v9h14v-9"/>'), MAIS = I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>'), PONTOS = I('<circle cx="12" cy="5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="12" cy="19" r="1.2"/>');
  var passos = ios ? [
    'Abra este link no <b>Safari</b> (o navegador da bússola azul). Se veio pelo WhatsApp, toque em <b>Copiar link</b> abaixo e cole no Safari.',
    'Toque em ' + COMP + ' <b>Compartilhar</b>, o quadrado com a seta para cima.',
    'Role a lista e toque em ' + MAIS + ' <b>Adicionar à Tela de Início</b>, depois em <b>Adicionar</b>.',
    'Feche o Safari e abra o <b>VerboMarcolândia</b> pelo ícone novo na tela inicial.'
  ] : [
    'Abra este link no <b>Chrome</b>. Se veio pelo WhatsApp, toque em <b>Copiar link</b> abaixo e cole no Chrome.',
    'Toque no menu ' + PONTOS + ' no canto de cima.',
    'Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>, depois confirme.',
    'Abra o <b>VerboMarcolândia</b> pelo ícone novo na tela inicial.'
  ];
  var el;
  function fechar() { if (!el) return; el.classList.add("saindo"); setTimeout(function () { el && el.remove(); el = null; }, 250); }
  function montar() {
    el = document.createElement("div");
    el.className = "inst"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Instalar o aplicativo");
    el.innerHTML = '<div class="inst-c"><img class="inst-ic" src="icon-192.png" alt="">' +
      '<h1>Instale o VerboMarcolândia</h1>' +
      '<p class="inst-tx">Ele foi feito para funcionar como aplicativo. Instale na tela inicial para usar em tela cheia, receber os avisos e continuar conectado.</p>' +
      '<button class="btn inst-bt" id="in-bt" type="button" hidden>Instalar app</button>' +
      '<ol class="inst-ps">' + passos.map(function (p, i) { return '<li><span>' + (i + 1) + "</span><p>" + p + "</p></li>"; }).join("") + "</ol>" +
      '<button class="btn sec inst-cp" id="in-cp" type="button">Copiar link</button>' +
      '<button class="inst-nav" id="in-x" type="button">Continuar no navegador</button>' +
      '<p class="inst-rod">Verbo da Vida Marcolândia · Uma Nova História</p></div>';
    document.body.appendChild(el);
    if (ev) el.querySelector("#in-bt").hidden = false;
    el.querySelector("#in-bt").onclick = async function () { if (!ev) return; ev.prompt(); try { await ev.userChoice; } catch (e) {} ev = null; };
    el.querySelector("#in-x").onclick = function () { try { sessionStorage.setItem("inst_x", "1"); } catch (e) {} fechar(); };
    el.querySelector("#in-cp").onclick = async function () {
      var b = this, url = location.origin + location.pathname;
      try { await navigator.clipboard.writeText(url); b.textContent = "Link copiado!"; }
      catch (e) { prompt("Copie o link:", url); }
      setTimeout(function () { b.textContent = "Copiar link"; }, 2500);
    };
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montar); else montar();
})();
