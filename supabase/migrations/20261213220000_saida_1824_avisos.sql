-- 2026-12-13 - Grade 42h escolhida pelo dono: seg-sex 8h30 as 18h24 a partir de 16/12/2026.
-- Agenda os avisos de saida das 18h14 e 18h30 (horario de Brasilia) na Edge Function lembretes-push,
-- reaproveitando o comando HTTP do job lembretes-push (sem gravar chave no repositorio).
-- Antes de 16/12 a funcao ignora esses horarios; depois de 16/12 ignora os de 17h50 e 18h06.
-- O aviso ao gestor (18h40) continua depois da saida das 18h24.
-- UTC = Brasilia + 3h.
--
-- DESFAZER: select cron.unschedule('lembretes-saida-1814'); select cron.unschedule('lembretes-saida-1830');

do $$
begin
  if exists (select 1 from cron.job where jobname = 'lembretes-saida-1814') then
    perform cron.unschedule('lembretes-saida-1814');
  end if;
  if exists (select 1 from cron.job where jobname = 'lembretes-saida-1830') then
    perform cron.unschedule('lembretes-saida-1830');
  end if;
  perform cron.schedule('lembretes-saida-1814', '14 21 * * 1-5',
    (select command from cron.job where jobname = 'lembretes-push'));
  perform cron.schedule('lembretes-saida-1830', '30 21 * * 1-5',
    (select command from cron.job where jobname = 'lembretes-push'));
end $$;
