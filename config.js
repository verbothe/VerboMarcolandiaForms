// ============================================================
//  CONFIGURAÇÃO DA IGREJA — edite só este arquivo
// ============================================================

// Dados que aparecem nas páginas (formulário, liderança e administração).
self.IGREJA = {
  nome: "Verbo da Vida",
  unidade: "Marcolândia",       // deixe "" se não tiver
  ministerio: "Uma Nova História",  // aparece no título da aba e do app
  app: "VerboMarcolândia",          // nome do ícone na tela de início do celular

  // Mensagem do botão de WhatsApp na lista de contatos.
  // {nome} vira ", Fulano" (primeiro nome da pessoa) ou some se não houver nome.
  mensagemWhatsApp: "Olá{nome}! Aqui é da igreja Verbo da Vida | Marcolândia. Foi uma alegria receber você no nosso culto. Deus abençoe você!"
};

// Dados do projeto no Supabase (crie um projeto NOVO para esta igreja).
// A chave publicável pode ficar pública: quem protege as respostas é o login
// e as regras do banco.
self.CFG = {
  url: "https://cictsiupnpdqigtwmrng.supabase.co",
  key: "sb_publishable_HGy4i89Z9D0hcG0OyJ44vg_pOeTS9xx",
  vapid: "BEajXuusLuoFtXbp1XHGXVVF-veZJEXxkn_UjeyDQf6F-X36i5DLkrJg37Wk5Iii5BOQAlrzQl6mRcszutNAraU"   // para as notificações no celular
};
