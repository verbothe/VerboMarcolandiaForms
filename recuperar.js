// Tela "Criar nova senha": abre quando a pessoa chega pelo link de redefinição enviado por e-mail.
(function () {
  "use strict";
  var aberto = false;
  function nova(sb) {
    if (aberto || !sb) return; aberto = true;
    var f = document.createElement("div");
    f.className = "ep-folha-fundo rc-fundo";
    f.innerHTML = '<div class="ep-folha rc" role="dialog" aria-label="Criar nova senha"><img class="rc-logo" src="logo.png" alt=""><h3>Criar nova senha</h3>' +
      '<p class="mu">Escolha uma senha nova para entrar no VerboMarcolândia.</p><form>' +
      '<div class="f"><label class="q" for="rc1">Nova senha</label><input id="rc1" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></div>' +
      '<div class="f"><label class="q" for="rc2">Repita a nova senha</label><input id="rc2" data-igual="rc1" type="password" autocomplete="new-password" minlength="8" maxlength="72" required></div>' +
      '<label class="rc-ver"><input type="checkbox" id="rcv"> Mostrar senha</label>' +
      '<p class="msg" id="rcm" role="alert"></p><button class="btn" id="rcb">Salvar nova senha</button></form></div>';
    document.body.appendChild(f);
    var $ = function (q) { return f.querySelector(q); };
    $("#rcv").onchange = function () { $("#rc1").type = $("#rc2").type = this.checked ? "text" : "password"; };
    setTimeout(function () { $("#rc1").focus(); }, 350);
    f.querySelector("form").onsubmit = async function (e) {
      e.preventDefault();
      var a = $("#rc1").value, b = $("#rc2").value, m = $("#rcm"); m.className = "msg";
      if (a.length < 8) return (m.textContent = "A senha precisa ter pelo menos 8 caracteres.");
      if (a !== b) return (m.textContent = "As duas senhas não estão iguais.");
      $("#rcb").disabled = true; $("#rcb").textContent = "Salvando…";
      var r = await sb.auth.updateUser({ password: a });
      $("#rcb").disabled = false; $("#rcb").textContent = "Salvar nova senha";
      if (r.error) {
        var t = String(r.error.message || "") + (r.error.code || "");
        m.textContent = /same|different/i.test(t) ? "Escolha uma senha diferente da anterior." : /weak|password/i.test(t) ? "Escolha uma senha mais forte, misturando letras e números." : /expired|session|jwt/i.test(t) ? "O link expirou. Peça um novo em “Esqueci minha senha”." : "Não foi possível salvar. Tente de novo.";
        return;
      }
      $(".rc").innerHTML = '<img class="rc-logo" src="logo.png" alt=""><h3>Senha atualizada!</h3><p class="mu">Pronto. Use a nova senha nas próximas vezes que entrar.</p><button class="btn" id="rcok">Continuar</button>';
      $("#rcok").onclick = function () { f.classList.add("saindo"); setTimeout(function () { f.remove(); aberto = false; }, 220); history.replaceState(history.state, "", location.pathname + (location.hash && !/access_token|type=recovery/.test(location.hash) ? location.hash : "")); };
    };
  }
  self.Recuperar = { nova: nova };
})();
