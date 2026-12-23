-- 2026-12-22 - Foto de perfil do colaborador (pedido do Cleiton)
--
-- NAO rode em producao sem o dono/Claude revisar (APR). Este arquivo entra no
-- PR draft e so e aplicado depois da aprovacao. Pode rodar de novo sem
-- estragar nada (idempotente). Nao apaga nem altera dado existente: so
-- acrescenta a coluna foto_path (nasce vazia) e o bucket novo.
--
-- Como fica:
--  1) usuarios.foto_path guarda o CAMINHO da foto no Storage (nunca a foto
--     em si, nunca URL publica). Formato travado por CHECK:
--     {id do dono}/perfil/{timestamp}.jpg
--  2) Bucket PRIVADO "fotos-perfil" (2 MB, so JPEG/PNG/WEBP; o app ja manda
--     JPEG de 512px sem metadados). Leitura: so quem esta logado no app
--     (a foto aparece no cabecalho e nas listas da equipe). Escrita,
--     troca e remocao: so na propria pasta ({auth.uid()}/...).
--  3) definir_minha_foto(p_path): unico caminho pra gravar foto_path.
--     SECURITY DEFINER que so mexe na linha de quem chamou (auth.uid()) e
--     so aceita caminho da propria pasta ou NULL (remover). Nao abre
--     UPDATE generico em usuarios pro colaborador.
--  4) Gatilho de trava: mesmo por UPDATE direto, foto_path so muda pelo
--     dono (o gestor so pode REMOVER, pondo NULL, ex.: foto inadequada).
--     auth.uid() nulo = service role/migracao, passa.
--
-- Sem esta migracao aplicada, o app continua funcionando com as iniciais
-- e avisa "ainda nao foi ligada no sistema" ao tentar salvar a foto.
--
-- Como voltar atras: bloco "DESFAZER" no fim do arquivo.

-- ============================================================
-- 1) COLUNA
-- ============================================================
alter table public.usuarios add column if not exists foto_path text;

do $$
begin
  alter table public.usuarios
    add constraint usuarios_foto_path_formato
    check (foto_path is null or foto_path ~ ('^' || id::text || '/perfil/[0-9]+\.jpg$'));
exception
  when duplicate_object then null;
end $$;

-- A lista da equipe le foto_path de todo mundo (so o caminho, nada sensivel).
-- Escrita NAO e concedida: quem grava e a RPC abaixo.
grant select (foto_path) on public.usuarios to authenticated;

-- ============================================================
-- 2) BUCKET PRIVADO + POLICIES
-- ============================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos-perfil', 'fotos-perfil', false, 2 * 1024 * 1024,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Ver: qualquer pessoa logada no app (a foto e da equipe, nao e publica).
drop policy if exists "foto perfil: equipe logada ve" on storage.objects;
create policy "foto perfil: equipe logada ve" on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos-perfil');

-- Enviar/trocar/remover: so dentro da propria pasta.
drop policy if exists "foto perfil: dono envia na propria pasta" on storage.objects;
create policy "foto perfil: dono envia na propria pasta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos-perfil'
              and (storage.foldername(name))[1] = auth.uid()::text
              and name ~ ('^' || auth.uid()::text || '/perfil/[0-9]+\.jpg$'));

drop policy if exists "foto perfil: dono troca na propria pasta" on storage.objects;
create policy "foto perfil: dono troca na propria pasta" on storage.objects
  for update to authenticated
  using (bucket_id = 'fotos-perfil'
         and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'fotos-perfil'
              and (storage.foldername(name))[1] = auth.uid()::text
              and name ~ ('^' || auth.uid()::text || '/perfil/[0-9]+\.jpg$'));

drop policy if exists "foto perfil: dono remove a propria" on storage.objects;
create policy "foto perfil: dono remove a propria" on storage.objects
  for delete to authenticated
  using (bucket_id = 'fotos-perfil'
         and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================
-- 3) RPC: so a propria foto
-- ============================================================
create or replace function public.definir_minha_foto(p_path text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'precisa estar logado para trocar a foto';
  end if;
  if p_path is not null
     and p_path !~ ('^' || v_uid::text || '/perfil/[0-9]+\.jpg$') then
    raise exception 'caminho de foto invalido';
  end if;
  update public.usuarios set foto_path = p_path where id = v_uid;
  if not found then
    raise exception 'perfil nao encontrado';
  end if;
  return p_path;
end;
$$;

revoke all on function public.definir_minha_foto(text) from public, anon;
grant execute on function public.definir_minha_foto(text) to authenticated;

-- ============================================================
-- 4) TRAVA NO UPDATE DIRETO
-- ============================================================
create or replace function public.foto_perfil_regras()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.foto_path is distinct from old.foto_path then
    if auth.uid() is null then
      return new; -- service role / migracao
    end if;
    if auth.uid() <> old.id
       and not (coalesce(is_gestor(), false) and new.foto_path is null) then
      raise exception 'so o proprio colaborador troca a sua foto';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_foto_perfil_regras on public.usuarios;
create trigger trg_foto_perfil_regras
  before update on public.usuarios
  for each row execute function public.foto_perfil_regras();

-- ---------- DESFAZER (so se precisar; nao rode junto) ----------
-- drop trigger if exists trg_foto_perfil_regras on public.usuarios;
-- drop function if exists public.foto_perfil_regras();
-- drop function if exists public.definir_minha_foto(text);
-- drop policy if exists "foto perfil: dono remove a propria" on storage.objects;
-- drop policy if exists "foto perfil: dono troca na propria pasta" on storage.objects;
-- drop policy if exists "foto perfil: dono envia na propria pasta" on storage.objects;
-- drop policy if exists "foto perfil: equipe logada ve" on storage.objects;
-- delete from storage.buckets where id = 'fotos-perfil'; -- so com o bucket vazio
-- alter table public.usuarios drop constraint if exists usuarios_foto_path_formato;
-- alter table public.usuarios drop column if exists foto_path;
