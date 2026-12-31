-- TRAVA-PONTO-NO-BANCO-3112, pedido do dono, NAO DESFAZER sem perguntar
--
-- Defeito: o colaborador logado, chamando o banco direto, reescrevia o proprio ponto de qualquer
-- dia e criava pedido de ferias, folga ou atestado ja aprovado.
--
-- O que o app faz como colaborador (e continua podendo):
--   1) CONFIRMAR a saida automatica pendente: saida_confirmada = true
--   2) CORRIGIR a saida automatica pendente: saida, saida_confirmada = true,
--      editado_manualmente = true, justificativa_edicao (minimo 5 letras)
--   3) criar pedido de ferias, folga e atestado, sempre 'pendente'
--
-- Quem nao passa pela trava: gestor, service_role e as rotinas do proprio banco
-- (ex.: aplicar_saidas_automaticas, que roda como dono do banco).
-- Tentativa recusada nao vai para a tabela auditoria (o banco desfaz a operacao inteira);
-- fica no log do Postgres, procurando por TRAVA-PONTO.
--
-- Pode rodar mais de uma vez sem problema.

-- ---------- 1) registro de ponto ----------
create or replace function public.trava_registro_ponto()
returns trigger
language plpgsql
security invoker -- precisa ser invoker: current_user diz se a chamada veio do app
set search_path to 'public', 'pg_temp'
as $$
declare
  livres constant text[] := array['saida', 'saida_confirmada', 'editado_manualmente', 'justificativa_edicao'];
  motivo text;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if public.is_gestor() then return new; end if;

  if tg_op = 'INSERT' then
    motivo := 'O registro de ponto é criado só pelo sistema ou pelo gestor.';
  elsif to_jsonb(new) = to_jsonb(old) then
    return new; -- toque repetido no botao: nada muda
  elsif new.usuario_id is distinct from old.usuario_id or new.data is distinct from old.data then
    motivo := 'Não é permitido trocar a pessoa nem o dia do registro de ponto.';
  elsif not (old.saida_automatica and not old.saida_confirmada) then
    motivo := 'Este registro de ponto não pode ser alterado. Fale com o gestor.';
  elsif (to_jsonb(new) - livres) is distinct from (to_jsonb(old) - livres)
     or new.saida_confirmada is not true then
    motivo := 'Aqui só dá para confirmar ou corrigir a saída automática.';
  elsif new.saida is not distinct from old.saida
    and new.editado_manualmente is not distinct from old.editado_manualmente
    and new.justificativa_edicao is not distinct from old.justificativa_edicao then
    return new; -- confirmacao
  elsif new.saida is not null
    and new.editado_manualmente is true
    and length(btrim(coalesce(new.justificativa_edicao, ''))) >= 5 then
    return new; -- correcao com justificativa
  else
    motivo := 'Para corrigir a saída, informe o horário e a justificativa.';
  end if;

  raise log 'TRAVA-PONTO recusou % em registros_ponto: usuario=% registro=% motivo=%', tg_op, auth.uid(), new.id, motivo;
  raise exception '%', motivo using errcode = '42501';
end;
$$;

drop trigger if exists trg_trava_registro_ponto on public.registros_ponto;
create trigger trg_trava_registro_ponto
  before insert or update on public.registros_ponto
  for each row execute function public.trava_registro_ponto();

alter policy registros_update on public.registros_ponto
  using (usuario_id = (select auth.uid()))
  with check (usuario_id = (select auth.uid()));

-- ---------- 2) auditoria do que o gestor altera no ponto ----------
create or replace function public.audita_registro_ponto_gestor()
returns trigger
language plpgsql
security invoker
set search_path to 'public', 'pg_temp'
as $$
declare
  antes jsonb := '{}'::jsonb;
begin
  if current_user <> 'authenticated' then return null; end if;
  if not public.is_gestor() then return null; end if;
  if tg_op = 'UPDATE' then
    if to_jsonb(new) = to_jsonb(old) then return null; end if;
    antes := to_jsonb(old);
  end if;
  insert into public.auditoria (usuario_id, acao, detalhe)
  values (auth.uid(), 'ponto_gestor',
          tg_op || ' registro ' || new.id || ' de ' || new.usuario_id || ' dia ' || new.data
          || ' | antes: ' || antes::text || ' | depois: ' || to_jsonb(new)::text);
  return null;
end;
$$;

drop trigger if exists trg_audita_registro_ponto_gestor on public.registros_ponto;
create trigger trg_audita_registro_ponto_gestor
  after insert or update on public.registros_ponto
  for each row execute function public.audita_registro_ponto_gestor();

-- ---------- 3) pedidos nascem pendentes ----------
create or replace function public.trava_pedido_pendente()
returns trigger
language plpgsql
security invoker
set search_path to 'public', 'pg_temp'
as $$
declare
  linha jsonb := to_jsonb(new); -- serve para as tres tabelas, com ou sem as colunas de decisao
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  if public.is_gestor() then return new; end if;

  if linha->>'status' is distinct from 'pendente'
     or linha->>'decidido_por' is not null
     or linha->>'decidido_em' is not null
     or (linha->>'criado_por' is not null and linha->>'criado_por' is distinct from auth.uid()::text) then
    raise log 'TRAVA-PONTO recusou pedido em %: usuario=%', tg_table_name, auth.uid();
    raise exception 'Pedido novo entra como pendente. Quem aprova é o gestor.' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_trava_pedido_pendente on public.ferias;
create trigger trg_trava_pedido_pendente
  before insert on public.ferias
  for each row execute function public.trava_pedido_pendente();

drop trigger if exists trg_trava_pedido_pendente on public.solicitacoes_folga;
create trigger trg_trava_pedido_pendente
  before insert on public.solicitacoes_folga
  for each row execute function public.trava_pedido_pendente();

drop trigger if exists trg_trava_pedido_pendente on public.atestados;
create trigger trg_trava_pedido_pendente
  before insert on public.atestados
  for each row execute function public.trava_pedido_pendente();

-- ---------- COMO VOLTAR ----------
-- Copie as linhas abaixo (sem os dois tracos) e rode no SQL Editor.
-- drop trigger if exists trg_trava_registro_ponto on public.registros_ponto;
-- drop trigger if exists trg_audita_registro_ponto_gestor on public.registros_ponto;
-- drop trigger if exists trg_trava_pedido_pendente on public.ferias;
-- drop trigger if exists trg_trava_pedido_pendente on public.solicitacoes_folga;
-- drop trigger if exists trg_trava_pedido_pendente on public.atestados;
-- drop function if exists public.trava_registro_ponto();
-- drop function if exists public.audita_registro_ponto_gestor();
-- drop function if exists public.trava_pedido_pendente();
-- drop policy if exists registros_update on public.registros_ponto;
-- create policy registros_update on public.registros_ponto
--   for update using (usuario_id = (select auth.uid()));
