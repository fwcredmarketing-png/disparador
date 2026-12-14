-- =====================================================================
-- Banco todo em português do Brasil: situações das campanhas e dos envios,
-- comandos, funções e descrições das tabelas (aparecem no painel do Supabase).
--
-- O nome "tags" (contatos) continua: o FW Cred grava nessa coluna.
-- Rode uma vez, depois das migrações 001 a 005. Serve para banco novo ou já em uso.
-- =====================================================================

-- A view depende das colunas: sai agora e volta no fim.
drop view if exists public.campanhas_resumo;

-- ---------------------------------------------------------------------
-- Campanhas
-- ---------------------------------------------------------------------
alter table public.campanhas drop constraint if exists campanhas_status_check;
alter table public.campanhas drop constraint if exists campanhas_comando_check;

update public.campanhas set status = case status
  when 'draft'     then 'rascunho'
  when 'running'   then 'enviando'
  when 'paused'    then 'pausada'
  when 'done'      then 'concluida'
  when 'cancelled' then 'cancelada'
  else status end;
update public.campanhas set comando = case comando
  when 'pause'  then 'pausar'
  when 'cancel' then 'cancelar'
  else comando end
where comando is not null;
update public.campanhas
  set template = jsonb_build_object('nome', template ->> 'name', 'idioma', template ->> 'language')
where template ? 'name';

alter table public.campanhas alter column status set default 'rascunho';
alter table public.campanhas add constraint campanhas_status_check
  check (status in ('rascunho', 'enviando', 'pausada', 'concluida', 'cancelada'));
alter table public.campanhas add constraint campanhas_comando_check
  check (comando in ('pausar', 'cancelar'));

-- ---------------------------------------------------------------------
-- Envios
-- ---------------------------------------------------------------------
alter table public.envios drop constraint if exists envios_status_check;
drop index if exists public.envios_enviados_idx;

update public.envios set status = case status
  when 'pending' then 'pendente'
  when 'sent'    then 'enviado'
  when 'failed'  then 'falhou'
  when 'invalid' then 'invalido'
  when 'skipped' then 'ignorado'
  else status end;

alter table public.envios alter column status set default 'pendente';
alter table public.envios add constraint envios_status_check
  check (status in ('pendente', 'enviado', 'falhou', 'invalido', 'ignorado'));
create index envios_enviados_idx on public.envios (feito_em) where status = 'enviado';

-- ---------------------------------------------------------------------
-- Lista de campanhas com os totais (respeita o RLS de quem consulta)
-- ---------------------------------------------------------------------
create view public.campanhas_resumo with (security_invoker = true) as
select
  c.*,
  coalesce(e.total, 0)      as total,
  coalesce(e.enviados, 0)   as enviados,
  coalesce(e.falhas, 0)     as falhas,
  coalesce(e.invalidos, 0)  as invalidos,
  coalesce(e.ignorados, 0)  as ignorados,
  coalesce(e.pendentes, 0)  as pendentes,
  (c.status = 'enviando' and (c.sinal_em is null or c.sinal_em < now() - interval '3 minutes')) as sem_sinal
from public.campanhas c
left join lateral (
  select
    count(*)                                      as total,
    count(*) filter (where x.status = 'enviado')  as enviados,
    count(*) filter (where x.status = 'falhou')   as falhas,
    count(*) filter (where x.status = 'invalido') as invalidos,
    count(*) filter (where x.status = 'ignorado') as ignorados,
    count(*) filter (where x.status = 'pendente') as pendentes
  from public.envios x
  where x.campanha_id = c.id
) e on true;

-- ---------------------------------------------------------------------
-- Funções (as mesmas de antes, com os valores em português)
-- ---------------------------------------------------------------------
create or replace function public.assumir_campanha(p_id uuid, p_executor text, p_executor_nome text)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.campanhas set
    status = 'enviando',
    executor = p_executor,
    executor_nome = p_executor_nome,
    sinal_em = now(),
    comando = null,
    observacao = null,
    iniciado_em = coalesce(iniciado_em, now())
  where id = p_id
    and (status in ('rascunho', 'pausada')
         or (status = 'enviando'
             and (executor = p_executor or sinal_em is null or sinal_em < now() - interval '3 minutes')));
  return found;
end $$;

-- Devolve o comando pendente ('pausar' / 'cancelar'), '' se não houver, ou 'perdida' se outro computador assumiu.
create or replace function public.sinal_campanha(p_id uuid, p_executor text, p_proximo timestamptz)
returns text language plpgsql set search_path = '' as $$
declare v_cmd text;
begin
  update public.campanhas set sinal_em = now(), proximo_envio_em = p_proximo
  where id = p_id and executor = p_executor and status = 'enviando'
  returning comando into v_cmd;
  if not found then return 'perdida'; end if;
  return coalesce(v_cmd, '');
end $$;

create or replace function public.controlar_campanha(p_id uuid, p_acao text)
returns void language plpgsql set search_path = '' as $$
begin
  if p_acao not in ('pausar', 'cancelar') then
    raise exception 'Ação inválida';
  end if;
  update public.campanhas set comando = p_acao
  where id = p_id and status = 'enviando' and sinal_em >= now() - interval '3 minutes';
  if found then return; end if;

  update public.campanhas set
    status = case when p_acao = 'cancelar' then 'cancelada' else 'pausada' end,
    finalizado_em = case when p_acao = 'cancelar' then now() else finalizado_em end,
    observacao = case when status = 'enviando' then 'O computador que enviava ficou sem sinal' else observacao end,
    executor = null, comando = null, proximo_envio_em = null
  where id = p_id and status in ('rascunho', 'enviando', 'pausada');
end $$;

create or replace function public.enviados_hoje(p_remetente text, p_tz text default 'America/Sao_Paulo')
returns int language sql stable set search_path = '' as $$
  select count(*)::int from public.envios
  where status = 'enviado'
    and remetente = p_remetente
    and feito_em >= ((now() at time zone p_tz)::date)::timestamp at time zone p_tz
$$;

create or replace function public.estatisticas(p_remetente text default null, p_tz text default 'America/Sao_Paulo')
returns json language sql stable set search_path = '' as $$
  with hoje as (select (now() at time zone p_tz)::date as d),
  dias as (
    select generate_series((select d from hoje) - 6, (select d from hoje), interval '1 day')::date as d
  ),
  env as (
    select (e.feito_em at time zone p_tz)::date as d, e.remetente
    from public.envios e
    where e.status = 'enviado'
      and e.feito_em >= (((select d from hoje) - 6)::timestamp at time zone p_tz)
  )
  select json_build_object(
    'total_contatos', (select count(*) from public.contatos),
    'descadastrados', (select count(*) from public.contatos where descadastrado),
    'enviados_hoje',  (select count(*) from env where d = (select d from hoje)
                         and (p_remetente is null or remetente = p_remetente)),
    'total_enviados', (select count(*) from public.envios where status = 'enviado'),
    'limite_diario',  (select limite_diario from public.configuracoes where id = 1),
    'historico',      (select json_agg(json_build_object(
                          'data', to_char(dias.d, 'YYYY-MM-DD'),
                          'quantidade', (select count(*) from env where env.d = dias.d)) order by dias.d)
                       from dias)
  )
$$;

create or replace function public.limpar_contatos()
returns int language plpgsql set search_path = '' as $$
declare n int;
begin
  if not public.sou_admin() then
    raise exception 'Somente administradores podem apagar todos os contatos';
  end if;
  if exists (select 1 from public.campanhas
             where status = 'enviando' and sinal_em >= now() - interval '3 minutes') then
    raise exception 'Pause as campanhas em andamento antes de limpar os contatos';
  end if;
  delete from public.contatos where true;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------------------------------------------------------------------
-- Descrições (aparecem no painel do Supabase)
-- ---------------------------------------------------------------------
comment on table  public.membros is 'Equipe: só quem está nesta lista consegue usar o sistema';
comment on column public.membros.admin is 'Administrador: altera configurações e a equipe';
comment on table  public.contatos is 'Contatos que podem receber mensagens';
comment on column public.contatos.telefone is 'Só números, com 55 e DDD (ex.: 5511999998888)';
comment on column public.contatos.tags is 'Etiquetas do contato (a campanha escolhe os contatos por elas)';
comment on column public.contatos.descadastrado is 'Pediu para sair: não recebe mais mensagens';
comment on table  public.configuracoes is 'Configurações da equipe (uma única linha)';
comment on column public.configuracoes.limite_diario is 'Máximo de mensagens por dia, por número de WhatsApp';
comment on column public.configuracoes.link_autocontratacao is 'Link que entra no lugar de {link} nas mensagens';
comment on table  public.campanhas is 'Campanhas de envio (WhatsApp ou SMS)';
comment on column public.campanhas.status is 'rascunho, enviando, pausada, concluida ou cancelada';
comment on column public.campanhas.comando is 'Pedido feito por outro computador: pausar ou cancelar';
comment on column public.campanhas.executor is 'Computador que está enviando a campanha';
comment on column public.campanhas.sinal_em is 'Último sinal de vida do computador que envia';
comment on column public.campanhas.criado_por is 'E-mail de quem criou, ou "FW Cred (automático)"';
comment on table  public.envios is 'Uma linha por mensagem: para quem, situação e quando';
comment on column public.envios.status is 'pendente, enviado, falhou, invalido (sem WhatsApp) ou ignorado (descadastrado)';
comment on column public.envios.remetente is 'Número de WhatsApp que enviou (ou sms)';
comment on view   public.campanhas_resumo is 'Campanhas com os totais de envios';

-- ---------------------------------------------------------------------
-- Permissões (as mesmas da 001)
-- ---------------------------------------------------------------------
revoke all on public.campanhas_resumo from anon;
grant select on public.campanhas_resumo to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
