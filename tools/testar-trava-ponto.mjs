// TRAVA-PONTO-NO-BANCO-3112: teste de verdade da migracao num Postgres de memoria (PGlite).
// Nao toca no banco real. Uso: node tools/testar-trava-ponto.mjs [caminho do pglite/dist/index.js]
// PGlite nao e dependencia do projeto: instale numa pasta temporaria (npm i @electric-sql/pglite).
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const alvo = process.argv[2] ? pathToFileURL(process.argv[2]).href : "@electric-sql/pglite";
const { PGlite } = await import(alvo);
const db = new PGlite();
const sql = readFileSync(new URL("../supabase/migrations/20261231120000_trava_ponto.sql", import.meta.url), "utf8");

const COL = "11111111-1111-1111-1111-111111111111";
const GES = "22222222-2222-2222-2222-222222222222";
const OUTRO = "33333333-3333-3333-3333-333333333333";

// copia minima do banco real (colunas e politicas lidas em 31/12/2026)
await db.exec(`
create role authenticated; create role anon; create role service_role bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting('t.uid', true), '')::uuid $f$;
grant usage on schema auth to authenticated, anon, service_role;
create table usuarios (id uuid primary key, tipo text not null);
create function is_gestor() returns boolean language sql stable security definer as $f$
  select exists (select 1 from public.usuarios where id = auth.uid() and tipo = 'gestor') $f$;
create table registros_ponto (id uuid primary key default gen_random_uuid(), usuario_id uuid not null, data date not null,
  entrada time, saida_almoco time, retorno_almoco time, saida time, editado_manualmente boolean not null default false,
  justificativa_edicao text, criado_em timestamptz not null default now(), saida_automatica boolean not null default false,
  saida_confirmada boolean not null default true, unique (usuario_id, data));
create table auditoria (id uuid primary key default gen_random_uuid(), ts timestamptz not null default now(), usuario_id uuid, acao text not null, detalhe text);
create table ferias (id uuid primary key default gen_random_uuid(), usuario_id uuid not null, data_inicio date not null, data_fim date not null, dias int, status text not null default 'pendente');
create table atestados (id uuid primary key default gen_random_uuid(), usuario_id uuid not null, data_inicio date not null, data_fim date not null, cid text, anexo_url text, status text not null default 'pendente');
create table solicitacoes_folga (id uuid primary key default gen_random_uuid(), usuario_id uuid not null, horas_solicitadas numeric not null,
  data_folga_pretendida date, status text not null default 'pendente', criado_por uuid, decidido_por uuid, decidido_em timestamptz);
grant all on all tables in schema public to authenticated, anon, service_role;
do $d$ declare t text; begin
  foreach t in array array['registros_ponto','auditoria','ferias','atestados','solicitacoes_folga'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy sel on %I for select using (%s)', t, case t when 'auditoria' then 'is_gestor()' else 'usuario_id = auth.uid() or is_gestor()' end);
    execute format('create policy ins on %I for insert with check (usuario_id = auth.uid())', t);
  end loop;
end $d$;
create policy registros_update on registros_ponto for update using (usuario_id = (select auth.uid()));
insert into usuarios values ('${COL}', 'colaborador'), ('${GES}', 'gestor');
`);
await db.exec(sql);
await db.exec(sql); // idempotente: roda duas vezes

let ok = 0, falhas = 0;
const t = (nome, cond) => { if (cond) ok++; else { falhas++; console.log("FALHOU: " + nome); } };
const como = async (role, uid) => { await db.exec(`reset role; set t.uid = '${uid}'; set role ${role}`); };
const roda = async (q) => { try { const r = await db.query(q); return { n: r.affectedRows ?? r.rows.length, erro: "" }; } catch (e) { return { n: 0, erro: e.message }; } };
const passa = async (nome, q) => { const r = await roda(q); t(nome + (r.erro ? " -> " + r.erro : ""), !r.erro && r.n === 1); };
const barra = async (nome, q, trecho) => { const r = await roda(q); t(nome + " -> " + (r.erro || "passou"), r.erro.includes(trecho)); };

let dia = 1;
const nova = async (uid = COL, auto = true) => {
  await db.exec("reset role; set t.uid = ''");
  const r = await db.query(`insert into registros_ponto (usuario_id, data, entrada, saida, saida_automatica, saida_confirmada)
    values ('${uid}', date '2026-11-01' + ${dia++}, '09:00', '18:00', ${auto}, ${!auto}) returning id`);
  await como("authenticated", COL);
  return r.rows[0].id;
};
const upd = (id, set) => `update registros_ponto set ${set} where id = '${id}'`;
const corr = "saida = '17:00', saida_confirmada = true, editado_manualmente = true, justificativa_edicao = 'sai mais cedo'";

// usos do app
let id = await nova();
await passa("confirmar saida automatica", upd(id, "saida_confirmada = true"));
await passa("confirmar de novo (toque repetido)", upd(id, "saida_confirmada = true"));
await barra("corrigir depois de confirmada", upd(id, corr), "não pode ser alterado");
id = await nova();
await passa("corrigir saida automatica", upd(id, corr));

// abusos
await barra("reescrever a entrada de dia normal", upd(await nova(COL, false), "entrada = '07:00'"), "não pode ser alterado");
await barra("reescrever a saida de dia normal", upd(await nova(COL, false), "saida = '22:00'"), "não pode ser alterado");
id = await nova();
await barra("mudar entrada junto da confirmacao", upd(id, "saida_confirmada = true, entrada = '07:00'"), "só dá para confirmar");
await barra("mudar saida sem justificativa", upd(id, "saida = '22:00', saida_confirmada = true"), "justificativa");
await barra("mudar saida sem confirmar", upd(id, "saida = '22:00'"), "só dá para confirmar");
await barra("apagar a saida", upd(id, "saida = null, saida_confirmada = true, editado_manualmente = true, justificativa_edicao = 'apagar'"), "justificativa");
await barra("trocar o dia", upd(id, "data = '2026-01-01'"), "trocar a pessoa nem o dia");
await barra("trocar a pessoa", upd(id, `usuario_id = '${OUTRO}'`), "trocar a pessoa nem o dia");
await barra("criar registro de ponto direto", `insert into registros_ponto (usuario_id, data, saida, saida_automatica, editado_manualmente) values ('${COL}', '2026-10-05', '23:00', true, true)`, "criado só pelo sistema");

// pedidos: como o app manda
await passa("ferias normal", `insert into ferias (usuario_id, data_inicio, data_fim, dias) values ('${COL}', '2027-07-01', '2027-07-10', 10)`);
await passa("atestado normal", `insert into atestados (usuario_id, data_inicio, data_fim, cid, anexo_url) values ('${COL}', '2026-12-31', '2026-12-31', null, 'x')`);
await passa("folga normal", `insert into solicitacoes_folga (usuario_id, horas_solicitadas, data_folga_pretendida, criado_por) values ('${COL}', 4, '2027-01-15', '${COL}')`);
await barra("ferias ja aprovada", `insert into ferias (usuario_id, data_inicio, data_fim, status) values ('${COL}', '2027-07-01', '2027-07-10', 'aprovado')`, "entra como pendente");
await barra("atestado ja aprovado", `insert into atestados (usuario_id, data_inicio, data_fim, status) values ('${COL}', '2026-12-31', '2026-12-31', 'aprovado')`, "entra como pendente");
await barra("folga ja aprovada", `insert into solicitacoes_folga (usuario_id, horas_solicitadas, status) values ('${COL}', 4, 'aprovada')`, "entra como pendente");
await barra("folga com decisor", `insert into solicitacoes_folga (usuario_id, horas_solicitadas, decidido_por) values ('${COL}', 4, '${GES}')`, "entra como pendente");
await barra("folga em nome do gestor", `insert into solicitacoes_folga (usuario_id, horas_solicitadas, criado_por) values ('${COL}', 4, '${GES}')`, "entra como pendente");

// colaborador nao grava auditoria de gestor
await db.exec("reset role");
t("nada de colaborador na auditoria do gestor", (await db.query("select 1 from auditoria")).rows.length === 0);

// gestor: passa e fica registrado
id = await nova(GES, false);
await como("authenticated", GES);
await passa("gestor altera o proprio ponto", upd(id, "entrada = '08:00'"));
await passa("gestor cria pedido aprovado", `insert into ferias (usuario_id, data_inicio, data_fim, status) values ('${GES}', '2027-07-01', '2027-07-10', 'aprovado')`);
await db.exec("reset role");
t("alteracao do gestor na auditoria", (await db.query("select 1 from auditoria where acao = 'ponto_gestor' and detalhe like 'UPDATE%'")).rows.length === 1);

// rotina do banco (saida automatica) e service_role
id = await nova(COL, false);
await db.exec(`reset role; set t.uid = ''`);
await passa("rotina do banco altera", upd(id, "saida = '18:00', saida_automatica = true, saida_confirmada = false"));
await como("service_role", "");
await passa("service_role altera", upd(id, "entrada = '10:00'"));

// como voltar
await db.exec("reset role");
const volta = sql.split("-- ---------- COMO VOLTAR ----------")[1].split("\n").slice(2).map((l) => l.replace(/^-- /, "")).join("\n");
await db.exec(volta);
id = await nova(COL, false);
await passa("depois de voltar, comportamento antigo", upd(id, "entrada = '07:00'"));

console.log(`trava do ponto: ${ok} passaram, ${falhas} falharam`);
process.exit(falhas ? 1 : 0);
