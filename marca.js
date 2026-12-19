// Preenche nome da igreja, unidade e ministério nas páginas, a partir do config.js.
(function () {
  var I = self.IGREJA || {};
  var assinatura = [I.nome, I.unidade].filter(Boolean).join(" | ");
  var valores = { nome: I.nome || "", unidade: I.unidade || "", ministerio: I.ministerio || "", assinatura: assinatura };

  if (I.ministerio && document.title !== I.app) {
    document.title = document.title ? document.title + " – " + I.ministerio : I.ministerio;
  }

  function aplicar() {
    var t = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (t) t.setAttribute("content", I.app || t.getAttribute("content") || I.ministerio || I.nome || "");
    document.querySelectorAll("[data-ig]").forEach(function (el) {
      el.textContent = valores[el.getAttribute("data-ig")] || "";
    });
    document.querySelectorAll("[data-ig-alt]").forEach(function (el) {
      el.setAttribute("alt", valores[el.getAttribute("data-ig-alt")] || "");
    });
    // Esconde o separador quando não há unidade
    if (!I.unidade) document.querySelectorAll(".sep").forEach(function (el) { el.hidden = true; });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", aplicar);
  else aplicar();
})();
