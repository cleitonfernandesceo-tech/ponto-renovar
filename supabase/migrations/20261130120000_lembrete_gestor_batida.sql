-- Aviso ao gestor: saida de hoje nao registrada (seg-sex, 18h40 de Brasilia).
-- Chama a Edge Function lembretes-push com {"etapa":"gestor_esquecida"}.
-- So avisa o gestor. Nao grava marcacao, nao altera batida, folha ou valor.
-- Usa o mesmo comando HTTP do job lembretes-push (sem gravar chave aqui).
-- ATENCAO: migracao so como arquivo. Aplicar no banco de producao somente com ordem do dono.

do $$
begin
  if exists (select 1 from cron.job where jobname = 'lembrete-gestor-batida') then
    perform cron.unschedule('lembrete-gestor-batida');
  end if;
  -- 18h40 de Brasilia = 21h40 UTC, seg-sex
  perform cron.schedule('lembrete-gestor-batida', '40 21 * * 1-5',
    (select replace(command, '{}', '{"etapa":"gestor_esquecida"}')
       from cron.job where jobname = 'lembretes-push'));
  if not exists (select 1 from cron.job where jobname = 'lembrete-gestor-batida'
                 and command like '%gestor_esquecida%') then
    raise exception 'comando do lembretes-push nao tem o corpo {} para trocar; nada foi agendado';
  end if;
end $$;
