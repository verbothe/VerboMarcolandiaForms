// ============================================================
//  CONFIGURAÇÃO DA IGREJA — edite só este arquivo
// ============================================================

// Dados que aparecem nas páginas (formulário, liderança e administração).
self.IGREJA = {
  nome: "Verbo da Vida",
  unidade: "Marcolândia",       // deixe "" se não tiver
  ministerio: "Uma Nova História",  // aparece no título da aba e do app

  // Mensagem do botão de WhatsApp na lista de contatos.
  // {nome} vira ", Fulano" (primeiro nome da pessoa) ou some se não houver nome.
  mensagemWhatsApp: "Olá{nome}! Aqui é da igreja Verbo da Vida | Marcolândia. Foi uma alegria receber você no nosso culto. Deus abençoe você!"
};

// Dados do projeto no Supabase (crie um projeto NOVO para esta igreja).
// A chave publicável pode ficar pública: quem protege as respostas é o login
// e as regras do banco.
self.CFG = {
  url: "https://SEU-PROJETO.supabase.co",
  key: "sb_publishable_SUA-CHAVE",
  vapid: "SUA-CHAVE-VAPID-PUBLICA"   // para as notificações no celular
};
