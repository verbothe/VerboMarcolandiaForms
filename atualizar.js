// Atualização automática do app instalado: ao voltar para o app, confere se saiu versão nova
// (o nome do cache em sw.js muda a cada publicação) e recarrega sozinho. Ninguém precisa reinstalar.
(function () {
  "use strict";
  if (!("fetch" in self)) return;
  var base = null, ultima = 0;
  var versao = function () {
    return fetch("sw.js?v=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.text() : ""; })
      .then(function (t) { return (t.match(/const C="([^"]+)"/) || [])[1] || null; }).catch(function () { return null; });
  };
  var conferir = async function () {
    if (Date.now() - ultima < 60000) return; ultima = Date.now();
    var v = await versao();
    if (!v) return;
    if (!base) { base = v; return; }
    if (v === base) return;
    // Não recarrega com edição de formulário pendente ou janela aberta; tenta de novo na próxima volta.
    if (document.querySelector("#ep-salvar.pendente,.ep-folha-fundo,.cv-tela,.zp-chat,.rc-fundo")) { ultima = 0; return; }
    try { var reg = await navigator.serviceWorker.getRegistration(); if (reg) await reg.update(); } catch (e) {}
    location.reload();
  };
  conferir();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) conferir(); });
  addEventListener("focus", conferir);
  setInterval(function () { if (!document.hidden) conferir(); }, 30 * 60000);
})();
