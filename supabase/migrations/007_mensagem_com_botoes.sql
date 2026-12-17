-- =====================================================================
-- Mensagem estruturada com botões (formato "botao"): título, texto, rodapé
-- e até 3 botões (abrir link, resposta rápida, ligar ou copiar código).
--
-- botoes é uma lista, na ordem em que aparecem:
--   [{"tipo": "link", "texto": "Simular agora", "valor": ""}, ...]
--   tipo: link (valor vazio = link de autocontratação da equipe),
--         resposta (sem valor), ligar (telefone com 55) ou copiar (o código).
-- Rode uma vez, depois da 006. As campanhas que já existem não mudam.
-- =====================================================================

alter table public.campanhas
  add column if not exists titulo text,
  add column if not exists rodape text,
  add column if not exists botoes jsonb;

alter table public.campanhas drop constraint if exists campanhas_botoes_check;
alter table public.campanhas add constraint campanhas_botoes_check
  check (case when botoes is null then true
              when jsonb_typeof(botoes) = 'array' then jsonb_array_length(botoes) between 1 and 3
              else false end);

comment on column public.campanhas.titulo is 'Formato botao: título em negrito acima do texto';
comment on column public.campanhas.rodape is 'Formato botao: texto pequeno abaixo da mensagem';
comment on column public.campanhas.botoes is 'Formato botao: lista de {tipo, texto, valor}; tipo é link, resposta, ligar ou copiar';
comment on column public.campanhas.botao_texto is 'Texto do primeiro botão (versões até a 1.0.15 só usam este)';

-- A view usa c.*: precisa ser recriada para incluir as colunas novas.
drop view if exists public.campanhas_resumo;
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

comment on view public.campanhas_resumo is 'Campanhas com os totais de envios';
revoke all on public.campanhas_resumo from anon;
grant select on public.campanhas_resumo to authenticated;

-- Avisa a API para reconhecer as colunas novas na hora.
notify pgrst, 'reload schema';
