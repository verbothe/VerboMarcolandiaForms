// Bloqueio do app com Face ID / Touch ID / digital (WebAuthn do próprio aparelho).
// É um cadeado local: guarda neste aparelho o id de uma chave criada pela biometria e, ao abrir
// o app (ou voltar depois de 1 minuto fora), pede a biometria antes de mostrar o conteúdo.
// Não substitui o login: quem esquecer, toca em "Entrar com a senha" (sai da conta e entra de novo).
(function () {
  "use strict";
  var CH = "bloq_id", ESPERA = 60 * 1000;
  var ls = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };
  var b64 = function (buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  var deB64 = function (s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); };
  var aleat = function (n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; };

  async function disponivel() {
    try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (e) { return false; }
  }
  var ativo = function () { return !!ls.get(CH); };

  async function ativar(nome) {
    var cred = await navigator.credentials.create({ publicKey: {
      challenge: aleat(32),
      rp: { name: "VerboMarcolândia", id: location.hostname },
      user: { id: aleat(16), name: nome || "VerboMarcolândia", displayName: nome || "VerboMarcolândia" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged" },
      timeout: 60000, attestation: "none"
    } });
    ls.set(CH, b64(cred.rawId));
  }
  function desativar() { ls.set(CH, null); }

  async function conferir() {
    await navigator.credentials.get({ publicKey: {
      challenge: aleat(32), rpId: location.hostname, userVerification: "required", timeout: 60000,
      allowCredentials: [{ type: "public-key", id: deB64(ls.get(CH)), transports: ["internal"] }]
    } });
  }

  // ---------- Tela de cadeado ----------
  var tela = null, ocupado = false;
  var logado = function () { try { return Object.keys(localStorage).some(function (k) { return /^sb-.*-auth-token$/.test(k); }); } catch (e) { return false; } };
  function mostrar() {
    if (!ativo() || tela || !logado()) return;
    tela = document.createElement("div");
    tela.className = "bq-tela"; tela.setAttribute("role", "dialog"); tela.setAttribute("aria-modal", "true"); tela.setAttribute("aria-label", "App bloqueado");
    tela.innerHTML = '<div class="bq-box"><span class="bq-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>' +
      '<h2>VerboMarcolândia</h2><p>O app está bloqueado.</p><button type="button" class="btn bq-ok">Desbloquear</button><p class="bq-msg" role="alert"></p>' +
      '<button type="button" class="lk bq-senha">Entrar com a senha</button></div>';
    document.body.appendChild(tela);
    tela.querySelector(".bq-ok").onclick = destravar;
    tela.querySelector(".bq-senha").onclick = function () { if (!confirm("Sair da conta e entrar de novo com e-mail e senha?")) return; desativar(); fechar(); var s = document.getElementById("sair"); if (s) s.click(); };
    setTimeout(destravar, 350);
  }
  function fechar() { if (tela) { tela.remove(); tela = null; } }
  async function destravar() {
    if (ocupado || !tela) return; ocupado = true;
    var msg = tela.querySelector(".bq-msg"); msg.textContent = "";
    try { await conferir(); fechar(); }
    catch (e) { if (tela) msg.textContent = "Não foi possível confirmar. Toque em Desbloquear para tentar de novo."; }
    ocupado = false;
  }

  // Ao abrir o app e ao voltar depois de 1 minuto em segundo plano
  var saiuEm = 0;
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) { saiuEm = Date.now(); return; }
    if (saiuEm && Date.now() - saiuEm > ESPERA) mostrar();
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mostrar); else mostrar();

  self.Bloqueio = { disponivel: disponivel, ativo: ativo, ativar: ativar, desativar: desativar };
})();
