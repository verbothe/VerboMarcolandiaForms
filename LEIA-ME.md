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
| Ícones do app instalado no celular | `icone-180.png`, `icone-192.png`, `icone-512.png`, `badge-96.png` |
| Nome do app instalado | `manifest.webmanifest` e `manifest-lideranca.webmanifest` |
| Cores | variáveis `--mata`, `--musgo`, `--creme`, `--laranja`, `--rosa` no `<style>` de cada página |

## Antes de publicar

1. Crie um projeto novo no Supabase para esta igreja (não use o da Santa Maria).
2. Rode o `schema.sql` no SQL Editor do Supabase (tabelas, regras de acesso e avisos).
3. Publique a Edge Function `notificar.ts` com as variáveis `VAPID_*` e `WEBHOOK_SECRET`.
4. Preencha o `config.js` e troque as imagens.

Páginas: `index.html` (formulário público) e `admin.html` (aplicativo único: o que cada pessoa vê depende do acesso dela). `lideranca.html` só redireciona para o app.

## Modo claro e escuro
O escuro é o visual base (`admin.html` e `pro.css`). O claro fica em `claro.css`, **gerado** por `python3 gerar-claro.py`: rode sempre que mudar uma cor. Ajustes à mão vão em `claro-ajustes.css`. A escolha (automático, claro ou escuro) fica em Perfil → Aparência e vale por aparelho.

## Cartaz da agenda do mês
Em Agenda, "Escrever agenda" manda o texto colado ao Gemini (`importar-agenda.ts`) e abre o cartaz sem mexer na agenda do app (só entra se tocar em "Adicionar"); "Cartaz do mês" desenha a imagem no aparelho (`cartaz.js`). A arte é a do Canva: se o fundo ou a logo mudarem, troque `marca/cartaz-fundo.jpg` e `marca/cartaz-logo.png`. Teste: `node cartaz.test.js`.

## Conversas do WhatsApp
Menu "Conversas" ou Perfil → "Conversas do WhatsApp" (`conversas.js`), só para o responsável: quem decide é a função `e_dono_whatsapp()` no banco. O agente é a Edge Function `whatsapp` e o envio pelo app é a `conversas`; o código das duas fica no Supabase. Responder pausa o agente naquela conversa por 12 horas. Teste: `node conversas.test.js`. A busca acha conversas, membros e visitantes pelo nome, ou abre um número digitado; quem nunca escreveu é chamado pelo WhatsApp pessoal (iniciar pelo número do agente é pago). Em cada conversa, "Conta no app" vincula o número à pessoa: o agente passa a responder a ela com os totais que essa conta já vê (`wa_numeros()` no banco).
