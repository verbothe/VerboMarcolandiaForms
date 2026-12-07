# Formulários — Verbo da Vida Marcolândia (Uma Nova História)

Clone do verbosantamaria-forms com a identidade da Marcolândia: marrom #685652, terracota #CF6941, creme #FEF4F2.

Tudo o que é da igreja agora fica em poucos lugares:

| O quê | Onde |
|---|---|
| Nome da igreja, unidade, ministério, mensagem do WhatsApp | `config.js` (bloco `IGREJA`) |
| Projeto do Supabase (url, chave, VAPID) | `config.js` (bloco `CFG`) |
| Logo grande (topo e tela de login) | `logo.png` (fundo transparente, ~800 px de largura) |
| Ícone pequeno (aba do navegador, telas vazias, tela de carregamento) | `marca.png` |
| Foto de fundo do topo | `fundo.jpg` |
| Ícones do app instalado no celular | `icon-180.png`, `icon-192.png`, `icon-512.png`, `badge-96.png` |
| Nome do app instalado | `manifest.webmanifest` e `manifest-lideranca.webmanifest` |
| Cores | variáveis `--mata`, `--musgo`, `--creme`, `--laranja`, `--rosa` no `<style>` de cada página |

## Antes de publicar

1. Crie um projeto novo no Supabase para esta igreja (não use o da Santa Maria).
2. Crie as tabelas `forms`, `responses`, `members` e `push_subs` com as regras de acesso.
   O repositório original cita um `schema.sql`, mas esse arquivo não está nele: peça ao autor ou recrie a partir do código.
3. Publique a Edge Function `notificar.ts` com as variáveis `VAPID_*` e `WEBHOOK_SECRET`.
4. Preencha o `config.js` e troque as imagens.

Páginas: `index.html` (formulário público), `lideranca.html`, `admin.html`.
