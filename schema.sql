-- ============================================================
--  Banco de dados dos formulários (Supabase)
--  Tabelas: forms, responses, contatos, members, push_subs
--  Papéis: pendente → lideranca / admin / removido
--  O PRIMEIRO usuário que se cadastrar vira administrador automaticamente.
-- ============================================================

-- ---------- Tabelas ----------
create table if not exists public.forms (
  slug        text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  title       text not null,
  subtitle    text not null default '',
  success     text not null default 'Recebemos suas informações. Obrigado!',
  fields      jsonb not null default '[]'::jsonb check (jsonb_typeof(fields) = 'array'),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.responses (
  id          bigint generated always as identity primary key,
  form_slug   text not null references public.forms(slug) on update cascade on delete cascade,
  data        jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 20000),
  labels      jsonb not null default '{}'::jsonb check (jsonb_typeof(labels) = 'object' and octet_length(labels::text) < 20000),
  status      text not null default 'novo' check (status in ('novo', 'feito')),
  created_at  timestamptz not null default now()
);
create index if not exists responses_form_idx on public.responses (form_slug, created_at desc);

create table if not exists public.members (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text,
  nome        text not null default '',
  cargo       text not null default '',
  role        text not null default 'pendente' check (role in ('pendente', 'lideranca', 'admin', 'removido')),
  formularios text[] not null default '{}',
  created_at  timestamptz not null default now()
);

create table if not exists public.contatos (
  id          bigint generated always as identity primary key,
  response_id bigint not null references public.responses(id) on delete cascade,
  canal       text not null check (canal in ('whatsapp', 'ligacao', 'visita', 'sms', 'outro', 'situacao')),
  obs         text not null default '' check (length(obs) <= 1000),
  por         text not null default '',
  user_id     uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists contatos_resp_idx on public.contatos (response_id);

create table if not exists public.push_subs (
  endpoint    text primary key,
  p256dh      text not null,
  auth        text not null,
  pagina      text not null default 'admin.html',
  user_id     uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- ---------- Funções de acesso ----------
create or replace function public.meu_acesso() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select role from public.members where user_id = auth.uid()), 'sem_acesso')
$$;

create or replace function public.e_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members where user_id = auth.uid() and role = 'admin')
$$;

create or replace function public.meus_formularios() returns text[]
language sql stable security definer set search_path = '' as $$
  select case
    when m.role = 'admin' then (select coalesce(array_agg(slug), '{}') from public.forms)
    when m.role = 'lideranca' then m.formularios
    else '{}'::text[] end
  from public.members m where m.user_id = auth.uid()
$$;

create or replace function public.pode_ver(p_slug text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.user_id = auth.uid()
      and (m.role = 'admin' or (m.role = 'lideranca' and p_slug = any (m.formularios)))
  )
$$;

-- Registrar contato (liderança e admin, só nos formulários que podem ver)
create or replace function public.registrar_contato(p_resp bigint, p_canal text, p_obs text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_slug text; v_nome text;
begin
  select form_slug into v_slug from public.responses where id = p_resp;
  if v_slug is null or not public.pode_ver(v_slug) then raise exception 'sem permissão'; end if;
  if p_canal not in ('whatsapp', 'ligacao', 'visita', 'sms', 'outro') then raise exception 'canal inválido'; end if;
  select coalesce(nullif(nome, ''), email) into v_nome from public.members where user_id = auth.uid();
  insert into public.contatos (response_id, canal, obs, por, user_id)
  values (p_resp, p_canal, left(coalesce(p_obs, ''), 1000), coalesce(v_nome, ''), auth.uid());
  update public.responses set status = 'feito' where id = p_resp;
end $$;

-- Voltar/alterar a situação de uma resposta (fica registrado no histórico)
create or replace function public.alterar_situacao(p_resp bigint, p_status text, p_obs text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_slug text; v_nome text;
begin
  select form_slug into v_slug from public.responses where id = p_resp;
  if v_slug is null or not public.pode_ver(v_slug) then raise exception 'sem permissão'; end if;
  if p_status not in ('novo', 'feito') then raise exception 'situação inválida'; end if;
  select coalesce(nullif(nome, ''), email) into v_nome from public.members where user_id = auth.uid();
  update public.responses set status = p_status where id = p_resp;
  insert into public.contatos (response_id, canal, obs, por, user_id)
  values (p_resp, 'situacao', left(coalesce(p_obs, ''), 1000), coalesce(v_nome, ''), auth.uid());
end $$;

-- Avisos no celular
create or replace function public.salvar_push(p_endpoint text, p_p256dh text, p_auth text, p_pagina text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if public.meu_acesso() not in ('admin', 'lideranca') then raise exception 'sem permissão'; end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 then raise exception 'endpoint inválido'; end if;
  insert into public.push_subs (endpoint, p256dh, auth, pagina, user_id)
  values (p_endpoint, p_p256dh, p_auth, case when p_pagina = 'lideranca.html' then 'lideranca.html' else 'admin.html' end, auth.uid())
  on conflict (endpoint) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, pagina = excluded.pagina, user_id = excluded.user_id;
end $$;

create or replace function public.remover_push(p_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_subs where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- Novo cadastro vira "pendente"; o primeiro de todos vira admin
create or replace function public.novo_membro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.members (user_id, email, nome, role)
  values (new.id, new.email, left(coalesce(new.raw_user_meta_data ->> 'nome', ''), 80),
          case when exists (select 1 from public.members where role = 'admin') then 'pendente' else 'admin' end)
  on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists ao_criar_usuario on auth.users;
create trigger ao_criar_usuario after insert on auth.users for each row execute function public.novo_membro();

-- Proteções: admin não rebaixa a si mesmo; só admin muda papéis
create or replace function public.proteger_membro() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.user_id = auth.uid() and new.role <> old.role then
    raise exception 'Você não pode mudar o seu próprio acesso.';
  end if;
  if tg_op = 'DELETE' and old.user_id = auth.uid() then
    raise exception 'Você não pode excluir o seu próprio acesso.';
  end if;
  if tg_op = 'UPDATE' then new.user_id := old.user_id; new.email := old.email; return new; end if;
  return old;
end $$;
drop trigger if exists proteger_membro on public.members;
create trigger proteger_membro before update or delete on public.members for each row execute function public.proteger_membro();

-- Respostas públicas: sempre entram como "novo" e com a data do servidor
create or replace function public.nova_resposta() returns trigger
language plpgsql set search_path = '' as $$
begin new.status := 'novo'; new.created_at := now(); return new; end $$;
drop trigger if exists nova_resposta on public.responses;
create trigger nova_resposta before insert on public.responses for each row execute function public.nova_resposta();

-- ---------- Segurança (RLS) ----------
alter table public.forms     enable row level security;
alter table public.responses enable row level security;
alter table public.members   enable row level security;
alter table public.contatos  enable row level security;
alter table public.push_subs enable row level security;

revoke all on public.forms, public.responses, public.members, public.contatos, public.push_subs from anon, authenticated;
grant select on public.forms to anon, authenticated;
grant update (title, subtitle, success, fields, updated_at) on public.forms to authenticated;
grant insert (form_slug, data, labels) on public.responses to anon, authenticated;
grant select, delete on public.responses to authenticated;
grant update (status) on public.responses to authenticated;
grant select, delete on public.members to authenticated;
grant update (nome, cargo, role, formularios) on public.members to authenticated;
grant select on public.contatos to authenticated;

drop policy if exists forms_ler on public.forms;
create policy forms_ler on public.forms for select to anon, authenticated using (true);
drop policy if exists forms_editar on public.forms;
create policy forms_editar on public.forms for update to authenticated using ((select public.e_admin())) with check ((select public.e_admin()));

drop policy if exists resp_enviar on public.responses;
create policy resp_enviar on public.responses for insert to anon, authenticated with check (true);
drop policy if exists resp_ler on public.responses;
create policy resp_ler on public.responses for select to authenticated using (public.pode_ver(form_slug));
drop policy if exists resp_situacao on public.responses;
create policy resp_situacao on public.responses for update to authenticated using ((select public.e_admin())) with check ((select public.e_admin()));
drop policy if exists resp_excluir on public.responses;
create policy resp_excluir on public.responses for delete to authenticated using ((select public.e_admin()));

drop policy if exists memb_ler on public.members;
create policy memb_ler on public.members for select to authenticated using (user_id = (select auth.uid()) or (select public.e_admin()));
drop policy if exists memb_editar on public.members;
create policy memb_editar on public.members for update to authenticated using ((select public.e_admin())) with check ((select public.e_admin()));
drop policy if exists memb_excluir on public.members;
create policy memb_excluir on public.members for delete to authenticated using ((select public.e_admin()));

drop policy if exists cont_ler on public.contatos;
create policy cont_ler on public.contatos for select to authenticated
  using (exists (select 1 from public.responses r where r.id = response_id and public.pode_ver(r.form_slug)));

revoke execute on all functions in schema public from public, anon;
grant execute on function public.meu_acesso(), public.meus_formularios(), public.registrar_contato(bigint, text, text),
  public.alterar_situacao(bigint, text, text), public.salvar_push(text, text, text, text), public.remover_push(text)
  to authenticated;
grant execute on function public.e_admin(), public.pode_ver(text) to authenticated;

-- ============================================================
--  Avisos no celular (push)
--  Antes, guarde as chaves no Vault (troque pelos seus valores):
--    select vault.create_secret('<chave privada VAPID>', 'vapid_private');
--    select vault.create_secret('<chave pública VAPID>', 'vapid_public');
--    select vault.create_secret('mailto:<seu e-mail>', 'vapid_subject');
--    select vault.create_secret('<texto aleatório longo>', 'webhook_secret');
--  e publique a Edge Function "notificar" (notificar.ts) sem verificação de JWT.
-- ============================================================
create extension if not exists pg_net with schema extensions;

create or replace function public.config_push() returns json
language sql stable security definer set search_path = '' as $$
  select json_object_agg(name, decrypted_secret)
  from vault.decrypted_secrets
  where name in ('vapid_private', 'vapid_public', 'vapid_subject', 'webhook_secret')
$$;
revoke execute on function public.config_push() from public, anon, authenticated;
grant execute on function public.config_push() to service_role;

-- Troque SEU-PROJETO pelo id do projeto
create or replace function public.avisar_resposta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_seg text;
begin
  select decrypted_secret into v_seg from vault.decrypted_secrets where name = 'webhook_secret';
  perform net.http_post(
    url := 'https://SEU-PROJETO.supabase.co/functions/v1/notificar',
    body := jsonb_build_object('id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_seg),
    timeout_milliseconds := 5000
  );
  return new;
exception when others then
  return new;
end $$;
drop trigger if exists avisar_resposta on public.responses;
create trigger avisar_resposta after insert on public.responses for each row execute function public.avisar_resposta();

revoke execute on function public.novo_membro(), public.proteger_membro(), public.nova_resposta(), public.avisar_resposta() from authenticated;

-- ============================================================
--  Editor de formulários: aberto/fechado, configurações, fotos e arquivos
-- ============================================================
alter table public.forms add column if not exists ativo boolean not null default true;
alter table public.forms add column if not exists config jsonb not null default '{}'::jsonb;
grant insert (slug, title, subtitle, success, fields, ativo, config) on public.forms to authenticated;
grant update (title, subtitle, success, fields, ativo, config, updated_at) on public.forms to authenticated;
grant delete on public.forms to authenticated;
drop policy if exists forms_criar on public.forms;
create policy forms_criar on public.forms for insert to authenticated with check ((select public.e_admin()));
drop policy if exists forms_excluir on public.forms;
create policy forms_excluir on public.forms for delete to authenticated using ((select public.e_admin()));
drop policy if exists resp_enviar on public.responses;
create policy resp_enviar on public.responses for insert to anon, authenticated
  with check (exists (select 1 from public.forms f where f.slug = form_slug and f.ativo));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('midia', 'midia', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif']),
       ('anexos', 'anexos', false, 10485760, array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf'])
on conflict (id) do nothing;
drop policy if exists midia_admin_enviar on storage.objects;
create policy midia_admin_enviar on storage.objects for insert to authenticated with check (bucket_id = 'midia' and (select public.e_admin()));
drop policy if exists midia_admin_apagar on storage.objects;
create policy midia_admin_apagar on storage.objects for delete to authenticated using (bucket_id = 'midia' and (select public.e_admin()));
drop policy if exists anexos_enviar on storage.objects;
create policy anexos_enviar on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'anexos' and array_length(storage.foldername(name), 1) = 1
    and exists (select 1 from public.forms f where f.slug = (storage.foldername(name))[1] and f.ativo));
drop policy if exists anexos_ver on storage.objects;
create policy anexos_ver on storage.objects for select to authenticated using (bucket_id = 'anexos' and public.pode_ver((storage.foldername(name))[1]));
drop policy if exists anexos_apagar on storage.objects;
create policy anexos_apagar on storage.objects for delete to authenticated using (bucket_id = 'anexos' and (select public.e_admin()));

-- ============================================================
--  Agenda de aniversários (Edge Function "agenda", arquivo agenda.ts)
--  Antes: select vault.create_secret('<texto aleatório longo>', 'agenda_token');
-- ============================================================
create or replace function public.config_agenda() returns text
language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'agenda_token'
$$;
revoke execute on function public.config_agenda() from public, anon, authenticated;
grant execute on function public.config_agenda() to service_role;
-- Troque SEU-PROJETO pelo id do projeto
create or replace function public.link_agenda() returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.e_admin() then raise exception 'sem permissão'; end if;
  return 'https://SEU-PROJETO.supabase.co/functions/v1/agenda?t=' || (select decrypted_secret from vault.decrypted_secrets where name = 'agenda_token');
end $$;
revoke execute on function public.link_agenda() from public, anon;
grant execute on function public.link_agenda() to authenticated;

-- ============================================================
--  Aviso diário de aniversários (8h de Fortaleza) pelo app
-- ============================================================
create extension if not exists pg_cron;
-- Troque SEU-PROJETO pelo id do projeto
create or replace function public.avisar_aniversarios() returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_seg text; v_id bigint;
begin
  select decrypted_secret into v_seg from vault.decrypted_secrets where name = 'webhook_secret';
  select net.http_post(url := 'https://SEU-PROJETO.supabase.co/functions/v1/notificar',
    body := jsonb_build_object('aniversarios', true),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_seg),
    timeout_milliseconds := 20000) into v_id;
  return v_id;
end $$;
revoke execute on function public.avisar_aniversarios() from public, anon, authenticated;
select cron.schedule('aniversarios-do-dia', '0 11 * * *', 'select public.avisar_aniversarios()');

-- ============ Gestão: papel Diretoria e Agenda unificada (dez/2026) ============
-- Aplicado como migração "gestao_diretoria_agenda": papel 'diretoria' em members.role,
-- funções e_diretoria()/e_gestao(), meus_formularios/pode_ver/salvar_push aceitando diretoria,
-- tabela agenda_eventos (igreja: marcolandia|ministerio|petrolina|araripina, conjunto = todas as igrejas)
-- com RLS: gestão (admin, diretoria, liderança) lê; só admin/diretoria cria, edita e exclui.

-- ============ Importação de agenda em segundo plano (dez/2026) ============
-- Migração "agenda_importacoes": tabela agenda_importacoes (lendo → pronto/erro → concluido/descartado)
-- e bucket privado "agendas" (arquivos apagados após a leitura). Edge Function importar-agenda
-- (importar-agenda.ts) lê em segundo plano com o Gemini (segredo GEMINI_API_KEY) e envia push.

-- ============ Notificações da agenda (dez/2026) ============
-- Migração "agenda_notificacoes": coluna agenda_eventos.lembrete_em, função avisar_agenda(modo)
-- e agendamentos pg_cron: 'agenda-do-dia' (0 10 * * * = 7h Fortaleza) e 'agenda-lembretes' (*/10 * * * *).
-- Vale para eventos da Marcolândia e eventos "todas as igrejas"; destinatários: admin, diretoria e liderança.

-- ============ Google Agenda → app (dez/2026) ============
-- Migração "agenda_google_ics": agenda_eventos ganha origem 'google', ext_id (único) e tipo
-- (evento|aniversario|casamento); eventos do Google são só leitura no app (RLS).
-- Edge Function sync-google (sync-google.ts, leitor em ics.js, teste: node ics.test.js) lê o
-- "endereço secreto no formato iCal" do segredo GOOGLE_AGENDA_ICS; pg_cron 'agenda-google' a cada 15 min.
-- notificar: aniversários do Google entram no aviso diário de aniversários (quem vê registro-membros).

-- ============ Maná Diário (dez/2026) ============
-- Migração "mana_diario": tabela public.mana (url, titulo, resumo), leitura pela gestão;
-- buscar_mana() chama a Edge Function "mana" (mana.ts) a cada 30 minutos (cron 'mana-diario', '5,35 * * * *').
-- Coluna notificado_em: o devocional entra no app na hora, a notificação só sai entre 6h e 21h.

-- Ao confirmar o e-mail: libera como Liderança (sem formulários) e avisa os administradores
create or replace function public.liberar_ao_confirmar() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_seg text;
begin
  if old.email_confirmed_at is null and new.email_confirmed_at is not null then
    update public.members set role = 'lideranca' where user_id = new.id and role = 'pendente';
    if found then
      begin
        select decrypted_secret into v_seg from vault.decrypted_secrets where name = 'webhook_secret';
        perform net.http_post(url := 'https://SEU-PROJETO.supabase.co/functions/v1/notificar',
          body := jsonb_build_object('novo', new.id),
          headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_seg),
          timeout_milliseconds := 5000);
      exception when others then null;
      end;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists ao_confirmar_email on auth.users;
create trigger ao_confirmar_email after update of email_confirmed_at on auth.users for each row execute function public.liberar_ao_confirmar();

-- "Como a igreja está crescendo" (Início): versão atual aplicada pela migração crescimento_mesmo_dia
-- (totais por mês + comparação de 1º/jan até hoje contra o mesmo intervalo do ano anterior).

-- Maná Diário: dias que cada pessoa marcou como lido (só a própria pessoa vê)
create table if not exists public.mana_lido (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dia date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, dia)
);
alter table public.mana_lido enable row level security;
create policy "mana_lido: ver os seus" on public.mana_lido for select to authenticated using (user_id = (select auth.uid()));
create policy "mana_lido: marcar os seus" on public.mana_lido for insert to authenticated with check (user_id = (select auth.uid()) and dia between current_date - 7 and current_date + 1);
create policy "mana_lido: desmarcar os seus" on public.mana_lido for delete to authenticated using (user_id = (select auth.uid()));

-- Agenda confirmada no app (importação "concluido"): avisa todos e avisa quem vai ministrar
create or replace function public.avisar_agenda_nova() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_seg text;
begin
  if new.status = 'concluido' and old.status is distinct from 'concluido' then
    begin
      select decrypted_secret into v_seg from vault.decrypted_secrets where name = 'webhook_secret';
      perform net.http_post(url := 'https://SEU-PROJETO.supabase.co/functions/v1/notificar',
        body := jsonb_build_object('agenda_imp', new.id),
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', v_seg),
        timeout_milliseconds := 20000);
    exception when others then null;
    end;
  end if;
  return new;
end $$;
revoke execute on function public.avisar_agenda_nova() from public, anon, authenticated;
drop trigger if exists avisar_agenda_nova on public.agenda_importacoes;
create trigger avisar_agenda_nova after update of status on public.agenda_importacoes for each row execute function public.avisar_agenda_nova();

-- Papel "acolhe" (equipe do Acolhe): aplicado pela migração papel_acolhe.
-- Entra como a liderança (e_gestao, salvar_push, crescimento) e já tem o formulário "acolhe" em
-- meus_formularios() e pode_ver(), sem precisar marcar em Acessos.

-- novo_membro(): quem entra pelo Google (e-mail já confirmado) vira Liderança e os administradores
-- são avisados. Versão atual aplicada pela migração novo_membro_google.

-- criar_meu_acesso(): quem tem login mas foi excluído da lista volta como primeiro acesso
-- (Liderança se o e-mail é confirmado; avisa os administradores). Migração criar_meu_acesso.

-- agenda_eventos.ministro + gatilho avisar_ministro (migração agenda_ministro): ao preencher/trocar o
-- ministro (ou a data/hora) de um evento futuro, avisa essa pessoa se ela tem acesso ao app.
-- enviar_aviso(titulo, msg, ir) e editar_resposta(id, data) (migração editar_resposta_e_aviso_geral):
-- notificação geral do administrador (Perfil → Gestão) e correção de respostas já enviadas (só admin).

-- Encaminhamentos do Acolhe (migração encaminhamentos): members.recebe_oracao/recebe_gabinete,
-- tabela encaminhamentos, funções pessoas_app, definir_recebe, encaminhar, encaminhamentos_da_ficha,
-- meus_pedidos, marcar_pedido; gatilhos encaminhar_auto (ficha nova com pedido de oração/visita/gabinete)
-- e avisar_encaminhamento (notifica o destinatário pela Edge Function notificar, { enc: id }).
-- Formulário Acolhe: opção "Conversar com o pastor (gabinete)" em "Como você gostaria de ser procurado?".

-- 2026-12-20: caixa de notificações (sino do topo). Tabela notificacoes (user_id, titulo, corpo, ir, tag, lida);
-- RLS: cada um vê/marca só as suas. Gravada pelas Edge Functions notificar, mana e importar-agenda a cada aviso.
-- Cron limpar-notificacoes apaga as com mais de 60 dias.
-- 2026-12-20: políticas de notificacoes com (select auth.uid()) (desempenho).

-- 2026-12-21: notificações programadas. Tabela avisos_programados (sem acesso direto; só por RPC de admin):
-- programar_aviso, avisos_programados_lista, cancelar_aviso_programado. Cron "avisos-programados" (a cada minuto)
-- roda disparar_avisos_programados(): envia pelo notificar {aviso}, repete por dia/semana; atrasos > 2h não são enviados.

-- 2026-12-21: papel "membro" (o básico: Início, Maná, agenda, avisos; sem formulários e sem números de culto).
-- Quem cria acesso agora entra como membro (liberar_ao_confirmar, novo_membro, criar_meu_acesso). e_gestao e salvar_push incluem membro.
-- 2026-12-21: membro pode receber formulários (pode_ver e meus_formularios incluem membro); continua sem números de culto.

-- 2026-12-22: painel da urna no app. Tabela urna_acessos (sem acesso direto; só por RPC): meu_nivel_urna,
-- urna_acessos_lista e urna_definir (admin). Edge Function "urna" (urna.ts) usa o segredo FIREBASE_SA.

-- 2026-12-22: removido o encaminhamento automático (gatilho e função encaminhar_auto). Pedidos do Acolhe só vão
-- para alguém pela RPC encaminhar(); recebe_oracao/recebe_gabinete servem só para listar essas pessoas primeiro.

-- Migrações "escala_para_verboservice" e "escala_verboservice_automatica": a escala preenche o Verbo Service.
-- Ao criar/alterar evento em agenda_eventos (e todo dia às 6h40), enviar_escala() manda os cultos da Marcolândia
-- de hoje em diante (títulos "Culto…" e "Super Quintas…") para receber_escala() no projeto do Verbo Service, que
-- cria o culto com os itens de modelo_itens ('padrao' ou 'ceia'), sem notificar. Horário e pregador só são
-- atualizados lá se ninguém mexeu à mão; culto excluído lá não volta; evento apagado aqui não apaga o culto lá.
-- A chave fica no Vault (verboservice_token); o outro lado guarda só o hash.

-- ---------- Entrada flexível: mesma regra de form.js (arrumaTel, arrumaCpf, arrumaCep, arrumaData) ----------
-- Devolve o dado organizado, ou null quando está errado ou incompleto (nunca adivinha).
create or replace function public.arrumar_dado(p_tipo text, p_v text) returns text
language plpgsql immutable set search_path = '' as $$
declare d text := regexp_replace(p_v, '\D', '', 'g'); fora boolean := p_v ~ '^\s*\(?\s*(\+|00)'; s1 int := 0; s2 int := 0;
begin
  if p_tipo = 'tel' then
    if d ~ '^00' then d := substr(d, 3); end if;
    if fora and d !~ '^55' then
      if d ~ '^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])9\d{8}$' then return null; end if;
      return case when d ~ '^[1-9]\d{7,14}$' then '+' || d end;
    end if;
    if fora or (length(d) > 11 and d ~ '^55') then d := substr(d, 3); end if;
    if length(d) > 10 and d ~ '^0' then d := substr(d, 2); end if;
    if d !~ '^(1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])(9\d{8}|[2-5]\d{7})$' or d ~ '^..(\d)\1+$' then return null; end if;
    return '(' || left(d, 2) || ') ' || substr(d, 3, length(d) - 6) || '-' || right(d, 4);
  elsif p_tipo = 'cpf' then
    if d !~ '^\d{11}$' or d ~ '^(\d)\1+$' then return null; end if;
    for i in 1..9 loop s1 := s1 + substr(d, i, 1)::int * (11 - i); end loop;
    for i in 1..10 loop s2 := s2 + substr(d, i, 1)::int * (12 - i); end loop;
    if s1 * 10 % 11 % 10 <> substr(d, 10, 1)::int or s2 * 10 % 11 % 10 <> substr(d, 11, 1)::int then return null; end if;
    return regexp_replace(d, '(...)(...)(...)(..)', '\1.\2.\3-\4');
  elsif p_tipo = 'cep' then
    return case when d ~ '^\d{8}$' and d !~ '^(\d)\1+$' then left(d, 5) || '-' || right(d, 3) end;
  elsif p_tipo = 'date' then
    if p_v !~ '^(19|20)\d\d-\d\d-\d\d$' then return null; end if;
    return to_char(p_v::date, 'YYYY-MM-DD');
  end if;
  return p_v;
exception when others then return null; -- data que não existe
end $$;

-- Confere só o que é novo ou mudou: ficha antiga com dado errado continua podendo ser editada nos outros campos.
create or replace function public.arrumar_resposta() returns trigger
language plpgsql set search_path = '' as $$
declare q jsonb; t text; v text; r text;
begin
  for q in select x from public.forms f, jsonb_array_elements(f.fields) x where f.slug = new.form_slug loop
    t := case when q->>'type' in ('tel', 'date') then q->>'type'
              when q->>'type' = 'text' then lower(substring(case when q->>'id' ~* '^(cpf|cep)$' then q->>'id' else q->>'label' end from '(?i)^(cpf|cep)\M')) end;
    v := new.data->>(q->>'id');
    continue when t is null or coalesce(v, '') = '';
    if tg_op = 'UPDATE' then continue when v is not distinct from old.data->>(q->>'id'); end if;
    r := public.arrumar_dado(t, v);
    if r is null then raise exception 'Confira o campo “%”: o dado está errado ou incompleto.', q->>'label' using errcode = '22023', hint = q->>'id'; end if;
    new.data := jsonb_set(new.data, array[q->>'id'], to_jsonb(r));
  end loop;
  return new;
end $$;
drop trigger if exists arrumar_resposta on public.responses;
create trigger arrumar_resposta before insert or update of data on public.responses for each row execute function public.arrumar_resposta();
revoke execute on function public.arrumar_resposta() from public, anon, authenticated;

-- 2027-01-01: a urna saiu do app (repositório UrnaAvaliacao excluído). Ficaram no banco, sem uso: urna_acessos, as RPCs e a Edge Function "urna".
