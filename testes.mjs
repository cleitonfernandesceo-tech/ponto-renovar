#!/usr/bin/env node
/**
 * PONTO RENOVAR — suíte de testes consolidada
 * ------------------------------------------------------------------
 * Rode ANTES de publicar, na mesma pasta do ponto-renovar.jsx:
 *
 *     npm install --no-save esbuild
 *     node testes.mjs
 *
 * Sai com código 0 se tudo passar e 1 se algo falhar (dá pra usar em CI).
 * A suíte extrai os motores direto do ponto-renovar.jsx, então testa o
 * código real que vai pro ar — não uma cópia que pode envelhecer.
 * ------------------------------------------------------------------
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ARQUIVO = process.argv[2] || "ponto-renovar.jsx";
let ok = 0, falhas = [];
const t = (nome, cond, detalhe = "") => {
  if (cond) { ok++; console.log("  ✔", nome, detalhe ? `— ${detalhe}` : ""); }
  else { falhas.push(nome); console.log("  ✘ FALHOU:", nome, detalhe ? `— ${detalhe}` : ""); }
};
const secao = (nome) => console.log(`\n── ${nome} ${"─".repeat(Math.max(0, 58 - nome.length))}`);

// ---------- extrai e transpila os motores do arquivo real ----------
const dir = mkdtempSync(join(tmpdir(), "ponto-teste-"));
const src = readFileSync(ARQUIVO, "utf8").replace(/\r\n/g, "\n");
const ini = src.indexOf("const EMPRESA");
const fim = src.indexOf("/* ================= UI base");
if (ini < 0 || fim < 0) { console.error("Não achei os marcadores do bloco de motores em", ARQUIVO); process.exit(1); }
const exports = `
export { EXPEDIENTE, PREMIO, expedienteDoDia, setFeriadosGlobal, entradaPontual, minutosAtrasoDia,
  analisarAssiduidade, elegibilidadePremio, calcularGamificacao, saldoBanco, calcularFolhaColaborador,
  calcINSS, calcIRRF, gerarAFDReal, gerarAEJReal, CONFIG_FISCAL, r2, agruparPorDia, minutosDia,
  validarFracionamento, periodoAquisitivo, FRAC, impactoMudancaIntervalo, MUDANCA_INTERVALO,
  mensagemAmigavel, limparTexto, emailValido, uuidValido, dataValida, numeroValido, validarArquivo,
  nomeArquivoSeguro, FOTO_PERFIL, validarFotoPerfil, caminhoFotoPerfil, fotoPathValido, fmtData, dataLocal, addMeses, GEO_MOTIVOS, codigoGeoParaMotivo,\n  alertasConformidade, produtivasDoDia, CONF,
  agendaRH, urgenciaAgenda, prazoEmPalavras, AGENDA_JANELA_DIAS, legendaLembretes, telaInicial,
  resumoBancoSemana, diagnosticoPush, resumoSemanaPonto, proximoPassoPonto, cenaDiaPonto,
  URL_RENOVAR_CONTEUDO, podeAbrirConteudo, inclinacaoToque, passoInicialCena, textoPassoCena, rotuloDiaSemana, simboloDiaSemana,
  resumoPedidosPonto, cenaPedidosPonto, cenaHorariosPonto, cenaPagamentoPonto, camadasHojePonto,
  custoDaEquipe, REGIMES_EMPRESA, STATUS_CANDIDATO, TIPOS_DOCUMENTO, DOCS_ADMISSAO, STATUS_EXAME,
  sortearAnjos, anjoPeriodoPadrao, ANJO_DIAS_PADRAO,
  numerosDoMes, compAnterior, compExtenso, ataNova, participantesDoDia, combinadosDaReuniao,
  mapResposta, respostasDoDia, respostaVazia, impedimentosDoDia, combinadosNaPauta,
  assuntosDaReuniao, textoAvisoReuniao, acoesAbertas,
  chaveAutorResposta, reuniaoAnteriorDoRitual, ocorrenciaRitualAteHoje, impedimentosTravados,
  impedimentosComHistorico, acompanhamentoCombinados, RITUAIS, ritualPorId, reunioesDoDia,
  SALAS_RITUAIS, PRESENCA_MIN, chaveSalaNoBanco, salaDoRitual, salasLer, salasGravar,
  enderecoSalaSugerido, sortearSementeSala, mapPresenca, presencaAtiva, textoPresenca,
  RESUMO_JANELA_DIAS, rituaisDaJanela, autoresQueResponderam, temAtaDaReuniao,
  prioridadeDaSemana, resumoDaSemana,
  aplicarAjustes, validarAjuste, ajustesPendentes, resumoAjuste, AJUSTE_ACOES,
  telefoneWhats, telefoneBonito, linkWhats, DDI_PADRAO,
  gravarSessaoLembrada, lerSessaoLembrada, esquecerSessao, LEMBRANCA_DIAS,
  hojeStr, horarioNovo, HORARIO_NOVO_DESDE, codHorarioDe, HORARIOS_CONTRATUAIS, jornadaContratualTxt, jornadaDiaCheioMin,
  validarJanelaLanche, HORARIO_LANCHE_DESDE, horarioLanche, sha256Arquivo, sha256Hex, hashMarcacao, LANCHE_PRE_DESDE, lanchePreAssinalado,
  COMPRA_MAX_PARCELAS, compMais, primeiraCompDaCompra, mapCompra, validarCompra, parcelasDaCompra,
  compraDescontavel, descontoComprasDoMes, comprasDoMes, textoParcelas,
  VT_LIMITE_PCT, cpfValido, fmtCPF, pisValido, cepValido, fmtCEP, enderecoDoViaCEP, salarioVigenteEm, salarioDoMes,
  validarAlteracaoSalario, custoVT, dividirVT, dependentesIRRF, prazoESocial, mapCadastro, estaDesligado,
  faltaNoCadastro, resumoESocial, MOTIVOS_DESLIGAMENTO, asoDoColaborador,
  termoREPP, pdfTermoREPP, pacoteContador, pdfPacoteContador, fmtCNPJ,
  LEI_JORNADA, leiJornadaEm, avisosLeiJornada, divisorHorasDe, CONVENCAO_COLETIVA, convencaoEm, limiteDiarioMinEm,
  calcRescisao, avosFerias, avos13, avisoTabelaVencida, deducaoIRRF };`;
const entrada = join(dir, "motores.jsx");
writeFileSync(entrada, src.slice(ini, fim) + exports);
const saida = join(dir, "motores.mjs");
try {
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["esbuild", entrada, "--loader:.jsx=jsx", "--format=esm", `--outfile=${saida}`, "--log-level=error"], { stdio: "pipe", shell: true });
} catch (e) {
  console.error("Falha ao transpilar (esbuild instalado?):", e.stderr?.toString() || e.message);
  process.exit(1);
}
const m = await import("file://" + saida);
const origWarn = console.warn; console.warn = () => {};

console.log(`\n🧪 PONTO RENOVAR — testes sobre ${ARQUIVO}`);

// ============================================================
secao("Calendário e expediente");
m.setFeriadosGlobal([{ data: "2026-07-09", nome: "Feriado" }, { data: "2026-08-15", nome: "Assunção (BH)" }, { data: "2026-12-08", nome: "Imaculada (BH)" },
  { data: "2026-02-16", nome: "Carnaval (segunda)" }, { data: "2026-02-17", nome: "Carnaval (terça)" },
  { data: "2026-06-04", nome: "Corpus Christi" }, { data: "2026-12-12", nome: "Aniversário de BH" }]);
t("seg-sex: jornada de 9h (8h-18h com 1h de intervalo)", m.expedienteDoDia(new Date("2026-07-01T10:00:00")).jornadaMin === 540);
t("intervalo de 1 hora", m.expedienteDoDia(new Date("2026-07-01T10:00:00")).intervaloMin === 60, `${m.EXPEDIENTE.intervaloMin} min`);
t("sábado: 5h, sem intervalo", m.expedienteDoDia(new Date("2026-07-04T10:00:00")).jornadaMin === 300 && m.expedienteDoDia(new Date("2026-07-04T10:00:00")).intervaloMin === 0);
t("domingo fechado", m.expedienteDoDia(new Date("2026-07-05T10:00:00")).jornadaMin === 0);
t("feriado nacional fechado", m.expedienteDoDia(new Date("2026-07-09T10:00:00")).jornadaMin === 0);
t("feriado municipal BH 15/08 fechado", m.expedienteDoDia(new Date("2026-08-15T10:00:00")).jornadaMin === 0);
t("feriado municipal BH 08/12 fechado", m.expedienteDoDia(new Date("2026-12-08T10:00:00")).jornadaMin === 0);
t("Carnaval (segunda) fechado", m.expedienteDoDia(new Date("2026-02-16T10:00:00")).jornadaMin === 0);
t("Carnaval (terça) fechado", m.expedienteDoDia(new Date("2026-02-17T10:00:00")).jornadaMin === 0);
t("Corpus Christi fechado", m.expedienteDoDia(new Date("2026-06-04T10:00:00")).jornadaMin === 0);
t("Aniversário de BH (12/12) fechado", m.expedienteDoDia(new Date("2026-12-12T10:00:00")).jornadaMin === 0);

// ============================================================
secao("Tolerância de atraso (fonte única, 10 min)");
t("PREMIO herda a tolerância do EXPEDIENTE", m.PREMIO.toleranciaMin === m.EXPEDIENTE.toleranciaMin);
t("8:10 ainda é pontual", m.entradaPontual(new Date("2026-07-01T08:10:00")));
t("8:11 deixa de ser pontual", !m.entradaPontual(new Date("2026-07-01T08:11:00")));
t("excedente por ocorrência: 8:25 conta 15 min", m.minutosAtrasoDia(new Date("2026-07-01T08:25:00")) === 15);
t("domingo não gera atraso", m.minutosAtrasoDia(new Date("2026-07-05T09:30:00")) === 0);

// ============================================================
secao("Imunidade à ordem dos dados (bug crítico já corrigido)");
const dia = (d, hE, mE, hS, mS) => [
  { userId: "u", tipo: "entrada", ts: `2026-07-${String(d).padStart(2, "0")}T${String(hE).padStart(2, "0")}:${String(mE).padStart(2, "0")}:00`, nsr: d * 10 + 1 },
  { userId: "u", tipo: "saida", ts: `2026-07-${String(d).padStart(2, "0")}T${String(hS).padStart(2, "0")}:${String(mS).padStart(2, "0")}:00`, nsr: d * 10 + 2 }];
const comAlmoco = [...dia(1, 8, 0, 12, 0), ...dia(1, 13, 0, 18, 0)];
const U = { id: "u", salario: 3000, dependentes: 0, admissao: "2023-05-10" };
const resumo = (regs) => JSON.stringify({
  atrasos: m.analisarAssiduidade("u", regs, []).atrasos,
  saldo: m.analisarAssiduidade("u", regs, []).saldoMin,
  premio: m.elegibilidadePremio("u", regs, []).atrasoMin,
  desconto: m.calcularFolhaColaborador(U, "2026-07-01", regs, [], []).row.desconto_atrasos });
t("ordem invertida dá o mesmo resultado", resumo(comAlmoco) === resumo([...comAlmoco].reverse()));
t("ordem embaralhada dá o mesmo resultado", resumo(comAlmoco) === resumo([comAlmoco[2], comAlmoco[0], comAlmoco[3], comAlmoco[1]]));
t("colaborador pontual não acumula atraso", m.elegibilidadePremio("u", comAlmoco, []).atrasoMin === 0);

// ============================================================
secao("Banco de horas — jornada de 9h e intervalo de 1h");
t("dia 8-18 com par único fecha em ZERO", m.analisarAssiduidade("u", dia(1, 8, 0, 18, 0), []).saldoMin === 0);
t("dia 8-12/13-18 (almoço batido) fecha em ZERO", m.analisarAssiduidade("u", comAlmoco, []).saldoMin === 0);
t("os dois padrões de batida convergem", m.analisarAssiduidade("u", dia(1, 8, 0, 18, 0), []).saldoMin === m.analisarAssiduidade("u", comAlmoco, []).saldoMin);
t("sábado 8-13 fecha em zero", m.analisarAssiduidade("u", dia(4, 8, 0, 13, 0), []).saldoMin === 0);
t("trabalho em feriado vira crédito integral", m.analisarAssiduidade("u", dia(9, 9, 0, 15, 0), []).saldoMin === 360);
t("saída às 19h gera +60 min de extra", m.analisarAssiduidade("u", dia(1, 8, 0, 19, 0), []).saldoMin === 60);
t("saída às 17h gera −60 min", m.analisarAssiduidade("u", dia(1, 8, 0, 17, 0), []).saldoMin === -60);

// ============================================================
secao("Folha de pagamento (tabelas 2026)");
t("INSS 3.000 = 248,60", m.calcINSS(3000) === 248.60);
t("INSS trava no teto", m.calcINSS(50000) === m.calcINSS(8475.55));
t("IRRF isento até 5.000 (Lei 15.270)", m.calcIRRF(3500, m.calcINSS(3500), 0) === 0);
t("IRRF 10.000 sem dependentes", Math.abs(m.calcIRRF(10000, 988.09, 0) - 1569.54) < 0.02);
const fo = (u, faltas = [], regs = []) => m.calcularFolhaColaborador({ ...U, ...u }, "2026-07-01", regs, faltas, []).row;
t("VT = min(6% do bruto, valor cadastrado)", fo({ vtAtivo: true, vtValor: 300 }).desconto_vale_transporte === 180);
t("1 falta injustificada = dia + DSR", fo({}, [{ userId: "u", data: "2026-07-13", justificada: false }]).desconto_faltas === m.r2(3000 / 30 * 2));
t("falta justificada não desconta", fo({}, [{ userId: "u", data: "2026-07-13", justificada: true }]).desconto_faltas === 0);
t("falta em domingo/feriado não desconta", fo({}, [{ userId: "u", data: "2026-07-05", justificada: false }]).desconto_faltas === 0);
t("2 faltas na mesma semana = 1 DSR só", fo({}, [{ userId: "u", data: "2026-07-13", justificada: false }, { userId: "u", data: "2026-07-14", justificada: false }]).desconto_faltas === m.r2(3000 / 30 * 3));
t("admissão no meio do mês é proporcional", fo({ admissao: "2026-07-16" }).salario_bruto === 1600);
t("admissão no dia 1º paga integral (teto de 30 dias)", fo({ admissao: "2026-07-01" }).salario_bruto === 3000);
t("nunca paga mais que o contratual", [1, 15, 16, 30, 31].every(d => fo({ admissao: `2026-07-${String(d).padStart(2, "0")}` }).salario_bruto <= 3000));
t("líquido nunca fica negativo", fo({}, Array.from({ length: 22 }, (_, i) => ({ userId: "u", data: `2026-07-${String(i + 1).padStart(2, "0")}`, justificada: false }))).valor_liquido >= 0);

// ============================================================
secao("Consistência entre motores");
const faltaDomingo = [{ userId: "u", data: "2026-07-05", justificada: false }];
t("prêmio e folha tratam falta em domingo igual", m.elegibilidadePremio("u", [], faltaDomingo).faltasInj === 0 && fo({}, faltaDomingo).desconto_faltas === 0);
t("gamificação ignora falta justificada no streak",
  m.calcularGamificacao("u", comAlmoco, [{ userId: "u", data: "2026-07-13", justificada: true }]).streak === m.calcularGamificacao("u", comAlmoco, []).streak);

// ============================================================
secao("Férias — CLT art. 130, 134 §1º e política interna");
const V = (existentes, novo) => m.validarFracionamento(existentes, novo, existentes.reduce((s, x) => s + x, 0));
t("30 dias de uma vez", V([], 30).ok);
t("15 + 15", V([15], 15).ok);
t("14 + 10 + 6 (3 períodos, um com 14+)", V([14, 10], 6).ok);
t("período de 4 dias é bloqueado (mínimo 5)", !V([], 4).ok);
t("10+10+10 é bloqueado (nenhum com 14+)", !V([10, 10], 10).ok);
t("4º período é bloqueado", !V([10, 10, 5], 5).ok);
t("total acima de 30 dias é bloqueado", !V([20], 15).ok);
t("12+12 bloqueado (impossibilita o período de 14+)", !V([12], 12).ok);
t("ciclos aquisitivos são distintos por ano", m.periodoAquisitivo("2023-05-10", "2026-08-01").ciclo !== m.periodoAquisitivo("2023-05-10", "2027-08-01").ciclo);
t("addMeses respeita fim de mês", m.addMeses(new Date("2026-08-31T12:00:00"), 5).getDate() === 31);

// ============================================================
secao("Datas (fuso) e validações de entrada");
t("data pura não retrocede um dia", m.fmtData("2023-05-10") === "10/05/2023");
t("data pura em cálculo mantém o dia", m.dataLocal("2025-12-01").getDate() === 1);
t("e-mail válido aceito", m.emailValido("marina@renovartech.com.br"));
t("e-mail inválido rejeitado", !m.emailValido("mar ina@x"));
t("uuid com injeção rejeitado", !m.uuidValido("1 or 1=1--"));
t("número negativo rejeitado", m.numeroValido("-5") === null);
t("caracteres invisíveis removidos", m.limparTexto("ad\u200Bmin") === "admin");
t("bidi override removido", m.limparTexto("nota\u202Egnp.exe") === "notagnp.exe");
t("upload .exe rejeitado", !!m.validarArquivo({ name: "v.exe", type: "application/x-msdownload", size: 1000 }));
t("upload acima de 8 MB rejeitado", !!m.validarArquivo({ name: "a.pdf", type: "application/pdf", size: 20 * 1048576 }));
t("path traversal neutralizado", !m.nomeArquivoSeguro("../../etc/passwd").includes("/"));

// ============================================================
secao("Mensagens de erro amigáveis");
const msg = (s) => m.mensagemAmigavel(new Error(s));
t("RLS vira mensagem de permissão", /permissão/i.test(msg('Supabase 403: {"code":"42501","message":"row-level security"}')));
t("login inválido traduzido e diz o que conferir", /não conferem/i.test(msg("Invalid login credentials")) && /sem espaço no fim/i.test(msg("Invalid login credentials")) && /Esqueci minha senha/.test(msg("Invalid login credentials")));
t("sem rede traduzido", /Sem conexão/i.test(msg("Failed to fetch")));
t("erro técnico desconhecido vira genérico", /Tente de novo/i.test(msg("Unexpected token < in JSON at position 0")));
t("validação própria em português é preservada", msg("Informe o horário no formato HH:MM.") === "Informe o horário no formato HH:MM.");

// ============================================================
secao("Geolocalização");
t("5 motivos com orientação específica", Object.keys(m.GEO_MOTIVOS).length === 5 && Object.values(m.GEO_MOTIVOS).every(x => x.comoResolver.length > 40));
t("código 1 = permissão negada", m.codigoGeoParaMotivo({ code: 1 }) === "permissao_negada");
t("código 3 = timeout", m.codigoGeoParaMotivo({ code: 3 }) === "timeout");

// ============================================================
secao("Arquivos fiscais (Portaria 671/2021)");
const marcs = comAlmoco.map((r, i) => ({ nsr: i + 1, cpf: "31865924709", tsMarcacao: r.ts, tsGravacao: r.ts, coletor: "02", offline: false }));
const afd = await m.gerarAFDReal(m.CONFIG_FISCAL, marcs, []);
const linhasAfd = afd.conteudo.split("\r\n").filter(Boolean);
t("AFD: cabeçalho com 302 posições", linhasAfd[0].length === 302);
t("AFD: registros tipo 7 com 137 posições", linhasAfd.slice(1, -2).every(l => l.length === 137));
t("AFD: CNPJ real no cabeçalho", linhasAfd[0].includes("41206506000139"));
t("AFD sem marcações não quebra", (await m.gerarAFDReal(m.CONFIG_FISCAL, [], [])).conteudo.split("\r\n").filter(Boolean).length === 3);
const aej = m.gerarAEJReal(m.CONFIG_FISCAL, [{ vinculoId: "1", cpf: "31865924709", nome: "X", codHor: "H0818" }],
  [{ cod: "H0818", durMin: 480, pares: [["0800", "1200"], ["1400", "1800"]] }, { cod: "H0813", durMin: 300, pares: [["0800", "1300"]] }],
  comAlmoco.map(r => ({ vinculoId: "1", ts: r.ts, tpMarc: r.tipo === "entrada" ? "E" : "S", seq: 1, fonte: "O", codHor: "H0818" })), [], { ini: "2026-07-01", fim: "2026-07-31" });
const linhasAej = aej.conteudo.split("\r\n").filter(Boolean);
t("AEJ: abre com registro 01", linhasAej[0].startsWith("01|"));
t("AEJ: dois horários contratuais declarados", linhasAej.filter(l => l.startsWith("04|")).length === 2);

// ============================================================
secao("Hash SHA-256 da marcação (Portaria 671/2021 art. 79 inc. VIII)");
const reg1 = { nsr: 1, tipo: "entrada", ts: "2026-07-01T08:00:00.000Z", userId: "u1" };
const h1 = await m.hashMarcacao(reg1, "");
t("hash da 1ª marcação tem 64 chars hex", h1.length === 64 && /^[0-9a-f]{64}$/.test(h1));
const reg2 = { nsr: 2, tipo: "saida", ts: "2026-07-01T12:00:00.000Z", userId: "u1" };
const h2 = await m.hashMarcacao(reg2, h1);
t("hash da 2ª marcação encadeia com a anterior", h2.length === 64 && h2 !== h1);
t("mesma marcação + mesmo hash anterior = mesmo hash", (await m.hashMarcacao(reg1, "")) === h1);
t("mudar NSR muda o hash", (await m.hashMarcacao({ ...reg1, nsr: 999 }, "")) !== h1);
t("mudar timestamp muda o hash", (await m.hashMarcacao({ ...reg1, ts: "2026-07-01T08:00:01.000Z" }, "")) !== h1);
t("mudar userId muda o hash", (await m.hashMarcacao({ ...reg1, userId: "u2" }, "")) !== h1);
t("sha256Hex produz hex válido", (await m.sha256Hex("teste")).length === 64 && /^[0-9a-f]{64}$/.test(await m.sha256Hex("teste")));

// ============================================================
secao("Casos extremos");
t("colaborador sem batidas: assiduidade zerada", m.analisarAssiduidade("u", [], []).saldoMin === 0);
t("colaborador sem batidas: folha só com INSS", fo({}).valor_liquido === m.r2(3000 - m.calcINSS(3000)));
t("batida ímpar não gera NaN", Number.isFinite(m.analisarAssiduidade("u", [comAlmoco[0]], []).saldoMin));
t("mudança de regra: dia com par único não muda", m.impactoMudancaIntervalo("u", dia(1, 8, 0, 18, 0)).minutosDiferenca === 0);
t("mudança de regra: dia com almoço batido perde o crédito indevido de 1h", m.impactoMudancaIntervalo("u", comAlmoco).minutosDiferenca === -60);

// ==============================================================
secao('Radar de conformidade da jornada');
const conf = (regs) => m.alertasConformidade('u', regs);
const tipos = (regs) => conf(regs).map((a) => a.tipo).join(',');
t('dia normal 8h–18h não gera alerta', conf(dia(1, 8, 0, 18, 0)).length === 0, tipos(dia(1, 8, 0, 18, 0)));
t('sem batidas não gera alerta', conf([]).length === 0);
t('3h de extras no dia acusam o limite de 2h (CLT 59)', conf(dia(1, 8, 0, 21, 0)).some((a) => a.tipo === 'extras' && a.texto.includes('3h00')));
t('descanso de 8h entre jornadas acusa a interjornada (CLT 66)', conf([...dia(1, 8, 0, 22, 0), ...dia(2, 6, 0, 15, 0)]).some((a) => a.tipo === 'interjornada'));
t('descanso de 14h entre jornadas não acusa interjornada', !conf([...dia(1, 8, 0, 18, 0), ...dia(2, 8, 0, 18, 0)]).some((a) => a.tipo === 'interjornada'));
t('domingo trabalhado exige compensação (CLT 67 e 70)', conf(dia(5, 9, 0, 13, 0)).some((a) => a.tipo === 'repouso'));
t('intervalo de 30min em jornada de 10h30 acusa o art. 71', conf([...dia(1, 8, 0, 12, 0), ...dia(1, 12, 30, 19, 0)]).some((a) => a.tipo === 'intervalo'));
t('intervalo de 1h batido não acusa o art. 71', !conf(comAlmoco).some((a) => a.tipo === 'intervalo'));
t('7 dias seguidos acusam a falta de repouso semanal', conf([1, 2, 3, 4, 5, 6, 7].flatMap((d) => dia(d, 8, 0, 18, 0))).some((a) => a.tipo === 'repouso' && a.texto.includes('7º dia')));
t('dia só com entrada acusa par incompleto (CLT 74 §2º)', conf([dia(1, 8, 0, 18, 0)[0]]).some((a) => a.tipo === 'marcacao'));
t('semana dentro do contratual não acusa excesso', !conf([1, 2, 3].flatMap((d) => dia(d, 8, 0, 18, 0))).some((a) => a.tipo === 'semana'));

// ==============================================================
secao('PWA: instalar no celular e abrir sem internet');
const leia = (f) => (existsSync(f) ? readFileSync(f, 'utf8').replace(/\r\n/g, '\n') : '');
const htmlPub = leia('index.html');
const manifestTxt = leia('manifest.json');
let manifest = null;
try { manifest = JSON.parse(manifestTxt); } catch (e) { /* testado abaixo */ }
t('manifest.json existe e é um JSON válido', !!manifest);
t('o app abre em janela própria (display standalone)', manifest?.display === 'standalone');
t('caminhos relativos no manifest (funciona em subpasta do GitHub Pages)',
  manifest?.start_url === './' && manifest?.scope === './');
t('todos os ícones declarados existem na pasta',
  Array.isArray(manifest?.icons) && manifest.icons.length >= 3 && manifest.icons.every((i) => existsSync(i.src)));
t('existe ícone maskable (Android não corta o logo)',
  !!manifest?.icons?.some((i) => String(i.purpose).includes('maskable')));
const swTxt = leia('sw.js');
t('sw.js existe', swTxt.length > 0);
t('service worker ignora o Supabase: nenhum dado de ponto vai pro cache',
  swTxt.includes("url.hostname.endsWith('supabase.co')") && !/const CASCO[^;]*supabase/.test(swTxt));
t('index.html registra o service worker', htmlPub.includes("register('sw.js')"));
t('index.html aponta para o manifest', /rel="manifest"\s+href="manifest.json"/.test(htmlPub));
const vSw = (swTxt.match(/VERSAO = '([^']+)'/) || [])[1];
const vHtml = (htmlPub.match(/__APP_VERSAO = '([^']+)'/) || [])[1];
t('versão do sw.js e do index.html combinam (senão o cache velho gruda)',
  !!vSw && vSw === vHtml, (vSw || '?') + ' / ' + (vHtml || '?'));

// ==============================================================
// P1 (auditoria 28/12): React do unpkg com versao exata e conferencia do arquivo
const tagsReact = htmlPub.match(/<script[^>]+src="https:\/\/unpkg\.com\/[^"]+"[^>]*>/g) || [];
t('React vem em versao exata, com integrity e crossorigin',
  tagsReact.length === 2 && tagsReact.every((g) => /@\d+\.\d+\.\d+\//.test(g) && /integrity="sha384-[A-Za-z0-9+\/=]{64}"/.test(g) && g.includes('crossorigin="anonymous"')));
t('o service worker guarda os mesmos arquivos de React da pagina',
  tagsReact.length === 2 && tagsReact.every((g) => swTxt.includes(g.match(/src="([^"]+)"/)[1])));

secao('Velocidade e acabamento visual');
t('o service worker abre o app com o casco guardado (nao espera a rede)',
  swTxt.includes('async function cascoPrimeiro') && swTxt.includes('ev.respondWith(cascoPrimeiro(req))'));
t('quando a versao nova fica pronta, o service worker avisa as abas abertas',
  swTxt.includes('ATUALIZACAO_PRONTA') && swTxt.includes('async function revalidarCasco'));
t('o relogio tem componente proprio nos dois arquivos (nao redesenha o app todo)',
  src.includes('function RelogioVivo()') && src.includes('<RelogioVivo />') &&
  htmlPub.includes('function RelogioVivo()') && htmlPub.includes('React.createElement(RelogioVivo, null)'));
t('o tick geral caiu de 1s para 20s (20x menos re-render em celular fraco)',
  /setRelogio\(new Date\(\)\), 20000\)/.test(src) && !/setRelogio\(new Date\(\)\), 1000\)/.test(src) &&
  /setRelogio\(new Date\(\)\), 20000\)/.test(htmlPub));
t('index.html traz a camada visual global (foco, toque, area segura, animacao)',
  htmlPub.includes(':focus-visible') && htmlPub.includes('env(safe-area-inset-top)') &&
  htmlPub.includes('prefers-reduced-motion') && htmlPub.includes('scrollbar-width:thin'));
t('paleta e estilos base com os tokens novos, iguais nos dois arquivos',
  src.includes('grafite: "#16241F"') && htmlPub.includes('grafite: "#16241F"') /* token v6 25/12, era #0f2f33 */ &&
  src.includes('boxShadow: C.sombra') && htmlPub.includes('boxShadow: C.sombra') &&
  src.includes('sombraForte') && htmlPub.includes('sombraForte'));

// ==============================================================
secao('Diagnostico do sistema e SQL das tabelas opcionais');
const sqlBloco = (src.match(/const SQL_TABELAS_OPCIONAIS = `([\s\S]*?)`;/) || [])[1] || '';
t('o painel do gestor exibe o cartão de diagnóstico', src.includes('<SecaoDiagnostico demo={demo} />'));
t('o SQL cria as duas tabelas opcionais',
  /create table if not exists public\.consentimentos_imagem/.test(sqlBloco) &&
  /create table if not exists public\.aceites/.test(sqlBloco));
t('o SQL tem todas as colunas que os mapeadores leem',
  ['usuario_id', 'cftv_ciente', 'imagem_autorizada', 'atualizado_em', 'tipo', 'referencia', 'status', 'observacao', 'criado_em']
    .every((c) => sqlBloco.includes(c)));
t('o SQL liga RLS em todas as tabelas que ele cria',
  (sqlBloco.match(/enable row level security/g) || []).length ===
  (sqlBloco.match(/create table if not exists/g) || []).length);
t('o SQL tem a chave única usada no upsert de aceites', sqlBloco.includes('unique (usuario_id, tipo, referencia)'));
const blocoDiag = src.slice(src.indexOf('function SecaoDiagnostico'), src.indexOf('function SecaoAceites'));
t('o diagnóstico é só leitura (não grava nem altera nada)', !/sbInsert|sbUpsert|sbDelete|sbUpdate/.test(blocoDiag));
t('o README traz exatamente o mesmo SQL', leia('README.md').includes(sqlBloco.trim()));

// ==============================================================
secao('Compras do colaborador (desconto em até 3x na folha)');
const compra = (o = {}) => ({ id: 'c1', userId: 'u', valor: 100, data: '2026-07-10', parcelas: 3, primeiraComp: '', status: 'aprovada', aceiteEm: '2026-07-10T10:00:00Z', ...o });
const somaPs = (c) => m.r2(m.parcelasDaCompra(c).reduce((s, p) => s + p.valor, 0));
t('3x de 100 fecha em 100 exatos (33,33 + 33,33 + 33,34)',
  JSON.stringify(m.parcelasDaCompra(compra()).map((p) => p.valor)) === '[33.33,33.33,33.34]' && somaPs(compra()) === 100);
t('a soma das parcelas sempre fecha o valor (vários valores e parcelas)',
  [1, 2, 3].every((n) => [0.01, 0.1, 99.99, 100, 123.45, 1000.01].every((v) => somaPs(compra({ valor: v, parcelas: n })) === v)));
t('a 1ª parcela cai no mês seguinte à compra', m.parcelasDaCompra(compra())[0].comp === '2026-08-01');
t('virada de ano: compra em dezembro desconta em jan, fev e mar',
  JSON.stringify(m.parcelasDaCompra(compra({ data: '2026-12-20' })).map((p) => p.comp)) === '["2027-01-01","2027-02-01","2027-03-01"]');
t('o gestor pode escolher o mês do 1º desconto', m.parcelasDaCompra(compra({ primeiraComp: '2026-10-01' }))[0].comp === '2026-10-01');
t('nunca passa de 3 parcelas', m.parcelasDaCompra(compra({ parcelas: 9 })).length === 3 && m.COMPRA_MAX_PARCELAS === 3);
t('só desconta com compra aprovada E aceite do colaborador',
  m.compraDescontavel(compra()) && !m.compraDescontavel(compra({ status: 'pendente' })) &&
  !m.compraDescontavel(compra({ aceiteEm: null })) && !m.compraDescontavel(compra({ status: 'recusada' })) &&
  !m.compraDescontavel(compra({ status: 'cancelada' })));
t('desconto do mês soma só as parcelas daquele mês',
  m.descontoComprasDoMes([compra(), compra({ id: 'c2', valor: 60, parcelas: 1 })], 'u', '2026-08-01') === 93.33 &&
  m.descontoComprasDoMes([compra()], 'u', '2026-07-01') === 0 &&
  m.descontoComprasDoMes([compra()], 'u', '2026-11-01') === 0);
t('compra de outra pessoa não desconta de mim', m.descontoComprasDoMes([compra({ userId: 'x' })], 'u', '2026-08-01') === 0);
t('compra pendente ou sem aceite não desconta nada', m.descontoComprasDoMes([compra({ status: 'pendente' }), compra({ aceiteEm: null })], 'u', '2026-08-01') === 0);
t('comprasDoMes devolve o detalhe de cada parcela', m.comprasDoMes([compra()], 'u', '2026-09-01').length === 1 && m.comprasDoMes([compra()], 'u', '2026-09-01')[0].n === 2);
const folhaC = (compras) => m.calcularFolhaColaborador({ ...U }, '2026-08-01', [], [], [], compras);
t('folha sem o parâmetro de compras não muda (e não manda a coluna nova)',
  m.calcularFolhaColaborador({ ...U }, '2026-08-01', [], [], []).row.desconto_compras === undefined);
t('folha com compras desconta do líquido e grava desconto_compras',
  folhaC([compra()]).row.desconto_compras === 33.33 &&
  m.r2(folhaC([]).row.valor_liquido - folhaC([compra()]).row.valor_liquido) === 33.33);
t('compra não aprovada não mexe no líquido', folhaC([compra({ status: 'pendente' })]).row.valor_liquido === folhaC([]).row.valor_liquido);
t('líquido nunca fica negativo por causa das compras', folhaC([compra({ valor: 100000, parcelas: 1, data: '2026-07-10' })]).row.valor_liquido >= 0);
const okC = { descricao: 'Caixa de som JBL', valor: 300, data: '2026-07-10', parcelas: 3 };
t('validação aceita compra certa', m.validarCompra(okC) === null);
t('validação barra descrição curta, valor zero/negativo, data ruim e parcelas fora de 1 a 3',
  !!m.validarCompra({ ...okC, descricao: 'ab' }) && !!m.validarCompra({ ...okC, valor: 0 }) && !!m.validarCompra({ ...okC, valor: -5 }) &&
  !!m.validarCompra({ ...okC, data: '' }) && !!m.validarCompra({ ...okC, parcelas: 4 }) && !!m.validarCompra({ ...okC, parcelas: 0 }) &&
  !!m.validarCompra({ ...okC, valor: 1000000 }));
t('o 1º desconto precisa ser depois do mês da compra', !!m.validarCompra({ ...okC, primeiraComp: '2026-07-01' }) && m.validarCompra({ ...okC, primeiraComp: '2026-08-01' }) === null);
t('mapCompra lê as colunas do banco',
  m.mapCompra({ id: 'a', usuario_id: 'u', lancado_por: 'g', descricao: 'x', valor_total: '10.5', data_compra: '2026-07-10', parcelas: 2, primeira_competencia: '2026-08-01', status: 'aprovada', aceite_colaborador_em: 't' }).valor === 10.5);
t('texto de parcelas em português simples', /3x de/.test(m.textoParcelas(compra())) && /1x de/.test(m.textoParcelas(compra({ parcelas: 1 }))));
const sqlMig = leia('supabase/migrations/20261112120000_compras_colaborador.sql');
t('migração das compras: RLS ligado, políticas por dono/gestor e gatilho de regras',
  /enable row level security/.test(sqlMig) && /usuario_id = auth\.uid\(\) or is_gestor\(\)/.test(sqlMig) &&
  /trg_compras_regras/.test(sqlMig) && !/for delete/i.test(sqlMig));
t('migração: gestor nunca grava o aceite de outra pessoa', /so o proprio colaborador confirma o aceite/.test(sqlMig));
t('migração: aviso do backup antes de rodar em produção', /folha_pagamento_bkp_20261112/.test(sqlMig));
t('o SQL opcional do app e o README incluem a tabela de compras', sqlBloco.includes('compras_colaborador') && leia('README.md').includes('compras_colaborador'));
t('o app tem tela de compras e o painel do gestor aprova', src.includes('function TelaCompras') && src.includes('<SecaoCompras'));
t('o holerite mostra a linha de compras', src.includes('COMPRAS NA EMPRESA'));

// ==============================================================
secao('Backup dos dados');
t('o painel do gestor tem o cartão de backup', src.includes('<SecaoBackup demo={demo}'));
const blocoBkp = src.slice(src.indexOf('function limparParaBackup'), src.indexOf('function SecaoAceites'));
t('o backup peneira campos sensíveis antes de gravar o arquivo',
  /senha\|password\|credencial\|token\|chave\|secret/i.test(blocoBkp));
t('o backup avisa sobre a guarda dos dados (LGPD art. 46)', /LGPD, art\. 46/.test(blocoBkp));
t('o backup carrega todas as listas do painel',
  ['usuarios', 'registros', 'faltas', 'justificativas', 'atestados', 'ferias', 'folgas', 'folhasPg',
   'adiantamentos', 'guias', 'rescisoes', 'exames', 'consImagem', 'aceites', 'locais', 'logs']
    .every((k) => new RegExp('<SecaoBackup[^>]*' + k).test(src.replace(/\n/g, ' '))));

// ══════════════════════════════════════════════════════════════
secao("Lembrete vira aviso do celular + atalhos do app");
const blocoNotif = src.slice(src.indexOf("const TELAS_ATALHO"), src.indexOf("function MedidorPremio"));
t("existe o helper que mostra o aviso pelo service worker",
  /async function notificarAparelho/.test(blocoNotif) && /reg\.showNotification/.test(blocoNotif));
t("o helper tenta o service worker ANTES do construtor (iPhone só aceita o 1º)",
  blocoNotif.indexOf("showNotification") < blocoNotif.indexOf("new Notification"));
t("o lembrete usa o helper e não mais o construtor direto",
  src.includes('notificarAparelho(titulo, corpo, id + "-" + chaveDia)') &&
  !src.includes("try { new Notification(titulo, { body: corpo }); }"));
t("o service worker reage ao toque no aviso e foca a aba aberta",
  /addEventListener\('notificationclick'/.test(swTxt) && /clients\.matchAll/.test(swTxt) && /clients\.openWindow/.test(swTxt));
t("a legenda do lembrete muda conforme a permissão (4 situações)",
  ["granted", "denied", "unsupported", "return \"toque em Ativar"].every((c) => blocoNotif.includes(c)));
t("o aviso de transparência explica a condição do iPhone e que o aviso vem do servidor",
  src.includes("Lembretes de batida</b> viram aviso do celular") &&
  src.includes("tela de início") && src.includes("chegam mesmo com o app fechado, porque o aviso é enviado pelo servidor"));
t("o service worker mostra o aviso que chega do servidor (app fechado)",
  swTxt.includes("addEventListener('push'") && swTxt.includes("registration.showNotification"));
t("o app inscreve o aparelho no push com a chave VAPID publica",
  src.includes('const VAPID_PUBLICA = "B') && src.includes("async function registrarPush") &&
  src.includes("pushManager.subscribe") && src.includes('sbUpsert(token, "push_inscricoes"'));
t("a inscricao do push respeita demonstracao, sessao e permissao",
  src.includes('if (demo) return "demo"') && src.includes('if (!token || !uid) return "sem-sessao"') &&
  src.includes('Notification.permission !== "granted"'));
t("index.html leva a mesma chave VAPID publica do jsx",
  (src.match(/VAPID_PUBLICA = "([^"]+)"/) || [])[1] === (htmlPub.match(/VAPID_PUBLICA = "([^"]+)"/) || [])[1]);

t("o app detecta se está instalado sem quebrar fora do navegador",
  /function appInstalado/.test(blocoNotif) && /display-mode: standalone/.test(blocoNotif));
t("o manifest declara atalhos de acesso rápido", Array.isArray(manifest?.shortcuts) && manifest.shortcuts.length >= 2);
const atalhosJsx = (blocoNotif.match(/const TELAS_ATALHO = \[([^\]]*)\]/) || [])[1] || "";
t("todo atalho do manifest aponta pra uma tela que existe no app",
  (manifest?.shortcuts || []).every((a) => {
    const alvo = String(a.url || "").split("ir=")[1];
    return !!alvo && atalhosJsx.includes('"' + alvo + '"') && src.includes('tela === "' + alvo + '"');
  }));
t("os atalhos usam caminho relativo (subpasta do GitHub Pages)",
  (manifest?.shortcuts || []).every((a) => String(a.url || "").startsWith("./")));
t("os atalhos têm ícone existente", (manifest?.shortcuts || []).every((a) => (a.icons || []).every((i) => existsSync(i.src))));
t("o app abre na tela pedida pelo atalho (?ir=)", /useState\(telaInicial\)/.test(src) && /function telaInicial/.test(blocoNotif));
t("o atalho sobrevive ao login: nem o acesso normal nem a demonstracao voltam pra tela de ponto",
  (src.match(/setTela\(telaInicial\(\)\)/g) || []).length === 2);

// ══════════════════════════════════════════════════════════════
secao("Agenda do RH: exames, ferias e experiencia");
const HOJE_AG = new Date("2026-07-25T12:00:00");
const colab = (extra = {}) => ({ id: "u1", nome: "Teste", papel: "colaborador", ativo: true, admissao: "2024-01-10", ...extra });
const ag = (usuarios, exames = [], ferias = []) => m.agendaRH({ usuarios, exames, ferias, hoje: HOJE_AG });
const so = (lista, assunto) => lista.filter((x) => x.assunto === assunto);

t("sem exame nenhum, cobra o admissional na data de admissao",
  so(ag([colab()]), "exame").some((x) => x.data === "2024-01-10" && x.atrasado));
t("exame periodico vence 12 meses depois do ultimo clinico",
  so(ag([colab()], [{ userId: "u1", tipo: "periodico", tipoLabel: "Periodico", data: "2025-09-23" }]), "exame")
    .some((x) => x.data === "2026-09-23" && x.dias === 60));
t("exame com vencimento fora da janela nao polui a agenda",
  so(ag([colab()], [{ userId: "u1", tipo: "periodico", data: "2026-02-10" }]), "exame").length === 0);
t("gestor e inativo ficam fora da agenda",
  ag([colab({ papel: "gestor" })]).length === 0 && ag([colab({ ativo: false })]).length === 0);
t("ferias nao concedidas dentro do concessivo viram alerta (CLT 134/137)",
  so(ag([colab()]), "ferias").some((x) => x.data === "2026-01-10" && /em dobro/.test(x.base)));
t("30 dias de ferias gozados zeram o alerta do periodo",
  so(ag([colab()], [], [{ userId: "u1", inicio: "2025-06-02", dias: 30, status: "aprovada" }]), "ferias").length === 0);
t("ferias parciais mostram quantos dias faltam",
  so(ag([colab()], [], [{ userId: "u1", inicio: "2025-06-02", dias: 20, status: "aprovada" }]), "ferias")
    .some((x) => /Faltam 10 dia/.test(x.titulo)));
t("ferias rejeitadas nao contam como gozadas",
  so(ag([colab()], [], [{ userId: "u1", inicio: "2025-06-02", dias: 30, status: "rejeitada" }]), "ferias").length === 1);
t("aviso de ferias aparece 30 dias antes do inicio (CLT 135)",
  so(ag([colab()], [], [{ userId: "u1", inicio: "2026-08-20", dias: 15, status: "aprovada" }]), "aviso")
    .some((x) => x.data === "2026-07-21"));
t("no maximo 2 periodos de ferias atrasados por pessoa (evita lista infinita)",
  so(ag([colab({ admissao: "2019-01-10" })]), "ferias").length === 2);
t("limite do contrato de experiencia so aparece pra quem entrou ha pouco",
  so(ag([colab({ admissao: "2026-06-01" })]), "experiencia").some((x) => x.data === "2026-09-01") &&
  so(ag([colab({ admissao: "2024-01-10" })]), "experiencia").length === 0);
t("nada passa da janela de " + m.AGENDA_JANELA_DIAS + " dias",
  ag([colab(), colab({ id: "u2", nome: "Outro", admissao: "2026-06-15" })]).every((x) => x.dias <= m.AGENDA_JANELA_DIAS));
t("a agenda sai ordenada por data",
  ag([colab(), colab({ id: "u2", nome: "Outro", admissao: "2026-06-15" })]).every((x, i, l) => i === 0 || l[i - 1].data <= x.data));
t("a agenda nao altera as listas recebidas (funcao pura)", (() => {
  const us = [colab()], ex = [], fe = [];
  const antes = JSON.stringify([us, ex, fe]);
  ag(us, ex, fe); ag(us, ex, fe);
  return JSON.stringify([us, ex, fe]) === antes;
})());
t("cada item traz a base legal escrita", ag([colab()]).every((x) => typeof x.base === "string" && x.base.length > 10));
t("o prazo em palavras cobre atrasado, hoje, amanha e futuro",
  m.prazoEmPalavras(-5) === "atrasado há 5 dias" && m.prazoEmPalavras(-1) === "venceu ontem" &&
  m.prazoEmPalavras(0) === "vence hoje" && m.prazoEmPalavras(1) === "vence amanhã" && m.prazoEmPalavras(9) === "faltam 9 dias");
t("a urgencia separa atrasado, perto e tranquilo",
  m.urgenciaAgenda({ atrasado: true, dias: -3 }) === "atrasado" &&
  m.urgenciaAgenda({ atrasado: false, dias: 10 }) === "perto" &&
  m.urgenciaAgenda({ atrasado: false, dias: 90 }) === "tranquilo");
t("o painel do gestor exibe a agenda do RH", src.includes("<SecaoAgendaRH usuarios={usuarios} exames={examesOcupacionais} ferias={ferias} />"));
t("a agenda avisa que nao substitui contador nem medico do trabalho",
  /não substitui esses profissionais/.test(src.slice(src.indexOf("function SecaoAgendaRH"), src.indexOf("function SecaoConformidade"))));

// ══════════════════════════════════════════════════════════════
secao("Rede de seguranca: nunca mais tela branca");
const blocoRede = src.slice(src.indexOf("function descreveErro"), src.indexOf("function AppInterno()"));
t("existe um limite de erro de verdade (class + os dois ganchos do React)",
  /class RedeDeSeguranca extends React\.Component/.test(blocoRede) &&
  /static getDerivedStateFromError/.test(blocoRede) && /componentDidCatch/.test(blocoRede));
t("o App exportado e so a casca protegida em volta do AppInterno",
  /export default function App\(\) \{\s*return \(\s*<RedeDeSeguranca>\s*<AppInterno \/>/.test(src) &&
  /function AppInterno\(\) \{/.test(src));
t("continua havendo exatamente um export default (o build.mjs depende disso)",
  (src.match(/export default function App/g) || []).length === 1);
t("a tela de falha explica que as batidas nao foram perdidas",
  /continuam salvas/.test(blocoRede) && /nada foi perdido/.test(blocoRede));
t("a tela de falha oferece recarregar e copiar os detalhes",
  /Recarregar o app/.test(blocoRede) && /Copiar detalhes/.test(blocoRede) && /clipboard\.writeText/.test(blocoRede));
t("o detalhe copiado leva a versao do app e nao leva dado de ninguem",
  /window\.__APP_VERSAO/.test(blocoRede) && !/senha|cpf|salario|token/i.test(blocoRede));
t("o erro fica so no aparelho (nada e enviado pra fora)",
  !/fetch\(|sbInsert|sbUpsert|sbUpdate/.test(blocoRede));
t("o texto do erro sai no formato Nome - mensagem",
  /return nome \+ " - " \+ msg;/.test(blocoRede));

console.warn = origWarn;
secao("Tabela que falta no banco e mensagem de erro");
// O aceite do espelho gravava em public.aceites, que nao existia no Supabase:
// PostgREST devolvia 404/PGRST205 e o colaborador lia "Recurso nao encontrado".
t("existe regra propria pro 404 de tabela que falta (PGRST205)",
  src.includes("pgrst205|could not find the table|schema cache"));
t("a regra da tabela que falta vem ANTES do 404 generico",
  src.indexOf("pgrst205") > 0 && src.indexOf("pgrst205") < src.indexOf("Recurso não encontrado"));
t("a mensagem diz o que falta e aponta o Diagnostico do sistema",
  src.includes("no Diagnóstico do sistema, está o SQL pronto"));
t("as duas tabelas opcionais continuam listadas no diagnostico",
  src.includes('nome: "consentimentos_imagem"') && src.includes('nome: "aceites"'));
t("o SQL do diagnostico cria as duas tabelas com RLS ligada",
  src.includes("create table if not exists public.aceites")
  && src.includes("create table if not exists public.consentimentos_imagem")
  && src.includes("alter table public.aceites enable row level security"));
t("o aceite do espelho grava pela chave unica usuario_id,tipo,referencia",
  src.includes("unique (usuario_id, tipo, referencia)")
  && src.includes("'usuario_id,tipo,referencia'"));
t("a mensagem nova tambem esta no index.html publicado",
  htmlPub.includes("pgrst205"));


secao("RH: recrutamento, documentos e exame agendado");
t("existem as etapas do candidato, do curriculo recebido ao contratado",
  m.STATUS_CANDIDATO.recebido && m.STATUS_CANDIDATO.contratado && m.STATUS_CANDIDATO.reprovado);
t("a pasta de admissao cobra identidade, CPF, CTPS, residencia e contrato",
  ["identidade", "cpf", "ctps", "residencia", "contrato"].every((k) => m.DOCS_ADMISSAO.includes(k)));
t("todo tipo da pasta de admissao tem rotulo em portugues",
  m.DOCS_ADMISSAO.every((k) => typeof m.TIPOS_DOCUMENTO[k] === "string" && m.TIPOS_DOCUMENTO[k].length > 2));
t("exame tem os dois estados: agendado e realizado", m.STATUS_EXAME.agendado && m.STATUS_EXAME.realizado);
t("o painel do gestor tem recrutamento, documentos e contabilidade",
  src.includes("<SecaoRecrutamento ") && src.includes("<SecaoDocumentos ") && src.includes("<SecaoContabilidade "));
t("as tres secoes novas existem de verdade",
  /function SecaoRecrutamento\(/.test(src) && /function SecaoDocumentos\(/.test(src) && /function SecaoContabilidade\(/.test(src));
t("agendar e concluir exame sao acoes separadas",
  /const agendarExame = async/.test(src) && /const concluirExame = async/.test(src));
t("contratar candidato cria CONVITE e nunca conta com senha",
  /const contratarCandidato = async[\s\S]{0,400}criarConvite\(/.test(src)
  && !/sbSignUp/.test(src.slice(src.indexOf("const contratarCandidato"), src.indexOf("const agendarExame"))));
t("arquivo privado abre por URL assinada com prazo curto",
  /async function sbUrlAssinada/.test(src) && /expiresIn: segundos/.test(src) && /segundos = 120/.test(src));
t("as acoes novas entram na trilha de auditoria sensivel",
  ["exame_agendado", "exame_concluido", "candidato_criado", "candidato_etapa", "documento_anexado"]
    .every((a) => src.includes('"' + a + '"')));
t("o backup passou a levar candidatos e documentos",
  ["candidatos", "documentos"].every((k) => new RegExp("<SecaoBackup[^>]*" + k).test(src.replace(/\n/g, " "))));
t("o SQL do diagnostico cria candidatos e documentos_rh com RLS",
  src.includes("create table if not exists public.candidatos")
  && src.includes("create table if not exists public.documentos_rh")
  && src.includes("alter table public.candidatos enable row level security"));

secao("Contabilidade: encargos, provisoes e guia paga");
const cSimples = m.custoDaEquipe([{ salario: 10000, liquido: 8500, inss: 1100, irrf: 400 }], "simples");
const cNormal = m.custoDaEquipe([{ salario: 10000, liquido: 8500, inss: 1100, irrf: 400 }], "normal");
t("no Simples so entra FGTS por fora do bruto (INSS patronal vai no DAS)",
  cSimples.fgts === 800 && cSimples.inssPatronal === 0 && cSimples.encargos === 800, `encargos ${cSimples.encargos}`);
t("provisao do mes: 1/12 do 13o, 1/12 de ferias e 1/36 do terco",
  cSimples.decimo === 833.33 && cSimples.ferias === 833.33 && cSimples.tercoFerias === 277.78);
t("provisao carrega os encargos dela junto", cSimples.encargosProvisao === 155.56 && cSimples.provisoes === 2100,
  `provisoes ${cSimples.provisoes}`);
t("custo de caixa e custo total do Simples fecham", cSimples.custoCaixa === 10800 && cSimples.custoTotal === 12900,
  `caixa ${cSimples.custoCaixa} / total ${cSimples.custoTotal}`);
t("fora do Simples entram INSS patronal, RAT e terceiros",
  cNormal.inssPatronal === 2000 && cNormal.rat === 200 && cNormal.terceiros === 580 && cNormal.encargos === 3580,
  `encargos ${cNormal.encargos}`);
t("fora do Simples o custo total sobe", cNormal.custoTotal === 16220.55, `total ${cNormal.custoTotal}`);
t("os dois regimes existem e vem explicados na tela",
  m.REGIMES_EMPRESA.simples.label.includes("Simples") && m.REGIMES_EMPRESA.normal.inssPatronal === 0.2);
t("nenhum salario aparece se a folha da competencia estiver vazia",
  m.custoDaEquipe([], "simples").bruto === 0 && m.custoDaEquipe([], "simples").custoTotal === 0);
t("pagar guia grava data, valor e comprovante — e nunca paga sozinho",
  /const registrarPagamentoGuia = async/.test(src) && /pago_em: dados.pagoEm/.test(src)
  && /comprovante_url = path/.test(src) && !/marcarGuiaPaga/.test(src));
t("a tela avisa que o app nao paga guia nem emite codigo de barras",
  /o app n(ã|a)o paga guia (e n(ã|a)o|nem) emite c(ó|o)digo de barras/i.test(src));
t("o resumo pro contador sai em arquivo separado", /contabilidade-" \+ alvo/.test(src) && /Resumo pro contador/.test(src));
t("a versao nova esta nos dois arquivos (e sao iguais)", vHtml && vSw && vHtml === vSw);

// ══════════════════════════════════════════════════════════════
secao("Rituais do time: reunioes, combinados e sala");
const blocoRit = src.slice(src.indexOf("const RITUAIS = ["), src.indexOf("/* ---------- push de servidor"));
t("os tres rituais trazem id, horario e duracao",
  ['id: "semanal"', 'inicio: "09:15"', "duracaoMin: 45",
   'id: "quinzenal"', 'inicio: "14:00"',
   'id: "mensal"', 'inicio: "15:00"'].every((p) => blocoRit.includes(p)));
t("a quinzenal segue a paridade da semana ISO",
  src.includes("const RITUAL_QUINZENAL_PARIDADE = 0") &&
  blocoRit.includes("semanaISO(dt) % 2 === RITUAL_QUINZENAL_PARIDADE"));
t("nao marca reuniao em dia sem expediente", /function reunioesDoDia[\s\S]*?expedienteDoDia/.test(blocoRit));
t("o rotulo do dia nao mente (na sexta diz o dia, nao 'amanha')",
  blocoRit.includes('if (dif === 1) return "amanhã";') && blocoRit.includes("DIAS_POR_EXTENSO[b.getDay()]"));
t("ha trava pra nao repetir o mesmo aviso",
  blocoRit.includes("function avisoJaDado") && blocoRit.includes("function marcarAviso"));
t("o check-in de energia nao vai pro banco (dado sensivel)",
  !/sbInsert|sbUpsert|sbUpdate/.test(src.slice(src.indexOf("function energiaLer"), src.indexOf("/* As três perguntas"))));
t("as tabelas novas entram no diagnostico",
  /\{ nome: "combinados"/.test(src) && /\{ nome: "config_time"/.test(src));
t("o SQL cria combinados e config_time",
  /create table if not exists public\.combinados/.test(sqlBloco) &&
  /create table if not exists public\.config_time/.test(sqlBloco));
t("so o dono, quem registrou ou o gestor conclui um combinado",
  /for update to authenticated[\s\S]*?dono_id = auth\.uid\(\) or criado_por = auth\.uid\(\)/.test(sqlBloco));
t("sem a tabela o combinado cai pro aparelho em vez de quebrar a tela",
  src.includes("setAcoesNoBanco(true)") && src.includes("setAcoesNoBanco(false)") && src.includes("acoesLer(perfil.id)"));
t("o link da sala vem do banco, nao do aparelho do gestor",
  src.includes("cfg.sala_video") && src.includes('configGravar(sessao.token, user.id, "sala_video"'));

const fnPush = leia("supabase/functions/lembretes-push/index.ts");
t("a Edge Function do push esta versionada no repositorio", fnPush.length > 2000);
t("a Edge Function repete o mesmo calendario do app",
  ['"09:15"', '"14:00"', '"15:00"', "QUINZENAL_PARIDADE = 0", "getUTCDay() === 1"].every((p) => fnPush.includes(p)));
t("a Edge Function manda os dois avisos, com pauta",
  fnPush.includes("reuniao_saida") && fnPush.includes("reuniao_chegada") && fnPush.includes("pauta"));
t("o aviso de reuniao usa a trava de um por pessoa/dia/etapa",
  fnPush.includes("push_lembretes_log?on_conflict=usuario_id,dia,etapa"));
t("o README explica o agendamento dos dois avisos",
  leia("README.md").includes("reuniao-push-saida") && leia("README.md").includes("reuniao-push-chegada"));

// ══════════════════════════════════════════════════════════════
secao("Rituais do time: mural, elogios, o que me motiva e anjo");
t("as tabelas novas entram no diagnostico",
  ["conquistas", "elogios", "motivadores", "anjo_rodada", "anjo_par"]
    .every((n) => new RegExp('\\{ nome: "' + n + '"').test(src)));
t("o SQL cria as cinco tabelas dos rituais novos",
  ["conquistas", "elogios", "motivadores", "anjo_rodada", "anjo_par"]
    .every((n) => new RegExp("create table if not exists public\\." + n).test(sqlBloco)));
t("so o proprio anjo le o par dele",
  /create policy "anjo par: so o proprio anjo le"[\s\S]*?anjo_id = auth\.uid\(\)/.test(sqlBloco));
t("ninguem elogia a si mesmo, e o banco que garante",
  sqlBloco.includes("constraint elogios_nao_e_pra_si check (de_id <> para_id)") &&
  /with check \(de_id = auth\.uid\(\) and de_id <> para_id\)/.test(sqlBloco));
t("o que me motiva e lido pelo dono e pelo gestor, e mais ninguem",
  /create policy "motivadores: dono cuida"[\s\S]*?usuario_id = auth\.uid\(\)/.test(sqlBloco) &&
  /create policy "motivadores: gestor le"[\s\S]*?u\.tipo = 'gestor'/.test(sqlBloco));
t("o mural so aceita vitoria ou superacao",
  sqlBloco.includes("constraint conquistas_tipo_valido check (tipo in ('vitoria', 'superacao'))"));
t("sem tabela, mural, elogio e anjo caem pro aparelho em vez de quebrar a tela",
  src.includes("conquistasLer(perfil.id)") && src.includes("elogiosLer(perfil.id)") &&
  src.includes("anjoLer(perfil.id)"));
t("a tela diz quando o registro ficou so no aparelho",
  ["a tabela conquistas ainda não existe no banco",
   "a tabela elogios ainda não existe no banco"].every((f) => src.includes(f)));
t("o que me motiva so sobe pro banco quando a pessoa compartilha",
  src.includes('if (!compartilhar) return "Guardado só neste aparelho.";'));
t("os pares do anjo sobem sem devolver a lista pra ninguem",
  /sbInsert\(token, "anjo_par"[\s\S]*?\)\), true\)/.test(src));
t("as abas novas aparecem na tela do time",
  ['["mural", "🏆 Mural"]', '["motiva", "💡 O que me motiva"]', '["anjo", "😇 Anjo"]']
    .every((p) => src.includes(p)));

const blocoJogo = src.slice(src.indexOf("function analisarAssiduidade"), src.indexOf("const RITUAIS = ["));
t("mural e elogios do time nao entram na conta de ponto nem do premio",
  !/rit\.conquistas|rit\.elogios|conquistasBaixar|elogiosBaixar|"conquistas"|"elogios"/.test(blocoJogo));
const blocoTelasJogo = src.slice(src.indexOf("function TelaGame"), src.indexOf("function TelaFeedback"));
t("as telas de gamificacao e premio nao recebem o mural nem os elogios",
  !/\brit\.|conquistasNoBanco|elogiosNoBanco/.test(blocoTelasJogo));
t("o premio continua recebendo so registro e falta",
  src.includes("<TelaPremio user={user} registros={registros} faltas={faltas} />"));

const paresAnjo = m.sortearAnjos(["a", "b", "c", "d", "e"]);
t("ninguem tira a si mesmo no sorteio do anjo",
  paresAnjo.length === 5 && paresAnjo.every((p) => p.anjo !== p.protegido));
t("cada pessoa e anjo uma vez e e cuidada uma vez",
  new Set(paresAnjo.map((p) => p.anjo)).size === 5 &&
  new Set(paresAnjo.map((p) => p.protegido)).size === 5);
let anjoSempreOk = true;
for (let i = 0; i < 300; i++) {
  const p = m.sortearAnjos(["a", "b", "c", "d"]);
  if (p.length !== 4 || p.some((x) => x.anjo === x.protegido)) anjoSempreOk = false;
}
t("300 sorteios seguidos e ninguem cuida de si mesmo", anjoSempreOk);
t("sorteio com menos de duas pessoas devolve vazio",
  m.sortearAnjos(["so-eu"]).length === 0 && m.sortearAnjos([]).length === 0 && m.sortearAnjos().length === 0);
t("o sorteio ignora repetido, nulo e vazio", m.sortearAnjos(["a", "a", "b", null, ""]).length === 2);
t("a rodada padrao do anjo dura duas semanas",
  m.ANJO_DIAS_PADRAO === 14 &&
  m.anjoPeriodoPadrao(new Date(2026, 7, 10)).inicio === "2026-08-10" &&
  m.anjoPeriodoPadrao(new Date(2026, 7, 10)).fim === "2026-08-23");
t("o README explica os rituais novos",
  leia("README.md").includes("### Mural, elogios, o que me motiva e a dinamica do anjo") &&
  leia("README.md").includes("anjo_par"));

// ══════════════════════════════════════════════════════════════════
secao("Retrospectiva com numeros reais e ata automatica");
const usrN = [{ id: "u1", nome: "Ana" }, { id: "u2", nome: "Bia" }, { id: "u3", nome: "Caio", ativo: false }];
const regN = [
  { userId: "u1", tipo: "entrada", ts: "2026-03-02T08:00:00" },
  { userId: "u1", tipo: "saida",   ts: "2026-03-02T18:00:00" },
  { userId: "u2", tipo: "entrada", ts: "2026-03-02T08:00:00" },
  { userId: "u2", tipo: "saida",   ts: "2026-03-02T18:00:00" },
  { userId: "u3", tipo: "entrada", ts: "2026-03-02T08:00:00" },
  { userId: "u3", tipo: "saida",   ts: "2026-03-02T18:00:00" },
  { userId: "u1", tipo: "entrada", ts: "2026-04-06T08:00:00" },
  { userId: "u1", tipo: "saida",   ts: "2026-04-06T18:00:00" },
];
const acoN = [
  { texto: "a", origem: "Planejamento da semana", criadoEm: "2026-03-02T10:00:00", feito: true,  feitoEm: "2026-03-05T10:00:00" },
  { texto: "b", origem: "Planejamento da semana", criadoEm: "2026-03-02T10:00:00", feito: false, feitoEm: "" },
  { texto: "c", origem: "Retrospectiva do mês",   criadoEm: "2026-04-01T10:00:00", feito: false, feitoEm: "" },
];
m.setFeriadosGlobal([]);
const nMar = m.numerosDoMes(usrN, regN, [], acoN, "2026-03");

t("o mes anterior vira certo, inclusive na virada de ano",
  m.compAnterior("2026-01") === "2025-12" && m.compAnterior("2026-08") === "2026-07");
t("o mes aparece por extenso na tela da reuniao",
  m.compExtenso("2026-08") === "agosto de 2026" && m.compExtenso("2025-12") === "dezembro de 2025");
t("quem esta inativo nao entra na conta do time",
  nMar.pessoas === 2 && nMar.diasTrab === 2);
t("o painel conta o que foi combinado e o que fechou no mes",
  nMar.combCriados === 2 && nMar.combFeitos === 1 && nMar.combFechamentoPct === 50);
t("o que segue aberto conta de qualquer mes, nao so do mes escolhido",
  nMar.combAbertos === 2);
t("mes sem marcacao avisa que esta vazio em vez de mostrar zeros",
  m.numerosDoMes(usrN, regN, [], acoN, "2026-12").vazio === true && nMar.vazio === false);
t("registro de outro mes nao vaza pro mes analisado",
  m.numerosDoMes(usrN, regN, [], acoN, "2026-04").diasTrab === 1);
t("as horas somam o time e descontam o intervalo",
  nMar.trabalhadoMin === 1200 && nMar.saldoMin === 0 && nMar.pontualidadePct === 100);
// Invariante de privacidade: se um dia alguem tentar devolver a lista de quem
// atrasou junto com os numeros, este teste quebra antes de ir pro ar.
t("o painel coletivo nunca devolve lista de pessoa nenhuma",
  Object.keys(nMar).every((k) => typeof nMar[k] !== "object"));
t("participante da ata sai do ponto do dia e ignora quem esta inativo",
  m.participantesDoDia(usrN, regN, "2026-03-02").join(",") === "Ana,Bia" &&
  m.participantesDoDia(usrN, regN, "2026-04-06").join(",") === "Ana" &&
  m.participantesDoDia(usrN, regN, "2026-05-01").length === 0);
t("a ata so recolhe o combinado que nasceu naquela reuniao",
  m.combinadosDaReuniao(acoN, "Planejamento da semana", "2026-03-02").length === 2 &&
  m.combinadosDaReuniao(acoN, "Planejamento da semana", "2026-04-06").length === 0 &&
  m.combinadosDaReuniao(acoN, "Retrospectiva do mês", "2026-04-01").length === 1);
const ataT = m.ataNova({ id: "mensal", nome: "Retrospectiva do mês" }, "2026-03-31",
  ["Ana", "Bia"], acoN.slice(0, 2), null, "Ana", "u1");
t("a ata guarda ritual, dia, quem estava e os combinados",
  ataT.ritualId === "mensal" && ataT.data === "2026-03-31" &&
  ataT.participantes.length === 2 && ataT.combinados.length === 2 &&
  ataT.combinados[0].texto === "a");
t("o bloco de numeros da retrospectiva tem painel proprio",
  src.includes('bloco.tipo === "numeros" ? <PainelNumerosMes'));
t("o bloco de elogios da retrospectiva abre o campo de elogio",
  src.includes('bloco.tipo === "elogios" ? <FormElogioReuniao'));
t("a tela do painel nao lista nome de colaborador",
  !/usuarios\.map|\.nome/.test(src.slice(src.indexOf("function PainelNumerosMes"), src.indexOf("function FormElogioReuniao"))));
t("a tela explica por que o numero e do time e nao da pessoa",
  src.includes("retrospectiva com nome no telão vira tribunal"));
t("encerrar a reuniao deixa claro que nao e controle de presenca",
  src.includes("Não é chamada de reunião"));
t("o SQL cria a tabela de atas com RLS ligada",
  /create table if not exists public\.atas/.test(sqlBloco) &&
  /alter table public\.atas enable row level security/.test(sqlBloco));
t("a ata entra no diagnostico de tabelas do gestor", /\{ nome: "atas"/.test(src));
t("sem a tabela a ata cai pro aparelho em vez de quebrar a tela",
  src.includes("atasNoBanco: false") && src.includes("atasLer(perfil.id)"));
t("o app nunca apaga ata", !/sbDelete\([^,]*,\s*"atas"/.test(src));
t("ata e numero do mes nao entram na gamificacao nem no premio",
  !/rit\.atas|atasBaixar|numerosDoMes/.test(src.slice(src.indexOf("function calcularGamificacao"), src.indexOf("function calcularBadges"))));
t("o README explica os numeros da retrospectiva e a ata",
  leia("README.md").includes("### Numeros da retrospectiva e ata automatica") &&
  leia("README.md").includes("sai time, nao sai pessoa"));

// ══════════════════════════════════════════════════════════════════
secao("As tres perguntas do time e a pauta real da reuniao");
const respT = [
  { id: "1", data: "2026-08-10", ritualId: "semanal", entreguei: "planilha", foco: "custos", impedimento: "preciso do acesso ao ERP", autor: "Marina", autorId: "u2" },
  { id: "2", data: "2026-08-10", ritualId: "semanal", entreguei: "", foco: "suporte", impedimento: "", autor: "Rafael", autorId: "u3" },
  { id: "3", data: "2026-08-03", ritualId: "semanal", entreguei: "x", foco: "y", impedimento: "z", autor: "Marina", autorId: "u2" },
  { id: "4", data: "2026-08-10", ritualId: "mensal", entreguei: "", foco: "", impedimento: "", autor: "Juliana", autorId: "u4" },
];
const acoesT = [
  { id: "a1", texto: "enviar planilha", dono: "Marina", prazo: "2026-08-09", feito: false },
  { id: "a2", texto: "revisar contrato", dono: "Rafael", prazo: "2026-08-10", feito: false },
  { id: "a3", texto: "ja resolvido", dono: "Rafael", prazo: "2026-08-10", feito: true },
  { id: "a4", texto: "futuro", dono: "Juliana", prazo: "2026-09-01", feito: false },
  { id: "a5", texto: "sem prazo", dono: "", prazo: "", feito: false },
];
const ritT = { id: "semanal", nome: "Planejamento da semana", inicio: "09:15", duracaoMin: 45,
  blocos: [{ titulo: "Check-in de energia" }, { titulo: "Metas da semana" }, { titulo: "Dependências" }] };

t("as respostas do dia saem separadas por ritual",
  m.respostasDoDia(respT, "2026-08-10", "semanal").length === 2, "duas do semanal");
t("resposta em branco nao conta como respondida",
  m.respostaVazia(respT[3]) === true && m.respostaVazia(respT[1]) === false);
t("resposta inexistente nao explode", m.respostaVazia(null) === true);
t("so quem pediu ajuda entra na lista de impedimentos",
  m.impedimentosDoDia(respT, "2026-08-10", "semanal").length === 1);
t("o impedimento chega com autor e texto",
  m.impedimentosDoDia(respT, "2026-08-10", "semanal")[0].autor === "Marina" &&
  m.impedimentosDoDia(respT, "2026-08-10", "semanal")[0].texto === "preciso do acesso ao ERP");
t("combinado vencido e do dia entram na pauta, feito e futuro nao",
  m.combinadosNaPauta(acoesT, "2026-08-10").length === 2);
t("combinado sem prazo nao vira pauta de vencimento",
  !m.combinadosNaPauta(acoesT, "2026-08-10").some((a) => a.id === "a5"));
t("os assuntos previstos contam ajuda, repeticao e vencimento",
  m.assuntosDaReuniao(ritT, respT, acoesT, "2026-08-10").join(" | ") === "1 pedido de ajuda | 1 repetido da reunião passada | 2 combinados vencendo");
t("sem nada na mesa o app nao inventa assunto",
  m.assuntosDaReuniao(ritT, [], [], "2026-08-10").length === 0);
t("o aviso do celular NAO leva o texto do impedimento nem nome de ninguem",
  !m.assuntosDaReuniao(ritT, respT, acoesT, "2026-08-10").join(" ").includes("ERP") &&
  !m.assuntosDaReuniao(ritT, respT, acoesT, "2026-08-10").join(" ").includes("Marina"));
t("o aviso continua dizendo nome, hora e pauta da reuniao",
  m.textoAvisoReuniao(ritT, "amanhã").includes("Planejamento da semana") &&
  m.textoAvisoReuniao(ritT, "amanhã").includes("09:15") &&
  m.textoAvisoReuniao(ritT, "amanhã").includes("Metas da semana"));
t("o aviso soma os assuntos quando existem",
  m.textoAvisoReuniao(ritT, "amanhã", m.assuntosDaReuniao(ritT, respT, acoesT, "2026-08-10"))
    .includes("Já na mesa: 1 pedido de ajuda, 1 repetido da reunião passada e 2 combinados vencendo."));
t("com dois assuntos o aviso ainda usa so o e",
  m.textoAvisoReuniao(ritT, "amanhã", ["a", "b"]).includes("Já na mesa: a e b."));
t("com um assunto o aviso nao inventa conjuncao",
  m.textoAvisoReuniao(ritT, "amanhã", ["a"]).includes("Já na mesa: a."));
t("o aviso sem assuntos nao ganha frase vazia",
  !m.textoAvisoReuniao(ritT, "hoje", []).includes("Já na mesa") &&
  !m.textoAvisoReuniao(ritT, "hoje").includes("Já na mesa"));
t("a ata guarda o que cada um respondeu naquele dia",
  m.ataNova(ritT, "2026-08-10", ["Marina"], [], null, "Cleiton", "u1",
    m.respostasDoDia(respT, "2026-08-10", "semanal")).respostas.length === 2);
t("ata sem respostas fica com lista vazia, nao com undefined",
  Array.isArray(m.ataNova(ritT, "2026-08-10", [], [], null, "Cleiton", "u1").respostas));
t("mapResposta traduz as colunas do banco",
  m.mapResposta({ id: "9", data: "2026-08-10", ritual_id: "semanal", entreguei: "a", foco: "b",
    impedimento: "c", autor_nome: "Marina", autor_id: "u2" }).autor === "Marina");
t("mapResposta com linha vazia devolve campos vazios",
  m.mapResposta({}).entreguei === "" && m.mapResposta({}).impedimento === "");

t("o bloco de metas abre as tres perguntas com o painel do time",
  src.includes('bloco.tipo === "metas" ? <FormPerguntas') && src.includes("<RespostasDoTime"));
t("o bloco de dependencias comeca pelo que esta travado",
  src.includes('bloco.tipo === "acoes" ? (') && src.includes("<PainelImpedimentos"));
t("o SQL cria a tabela de respostas com RLS ligada",
  /create table if not exists public\.respostas/.test(sqlBloco) &&
  /alter table public\.respostas enable row level security/.test(sqlBloco));
t("cada um escreve so a propria resposta",
  sqlBloco.includes("for insert to authenticated with check (autor_id = auth.uid())"));
t("a coluna de respostas da ata entra por alter, pra quem ja rodou o SQL antes",
  sqlBloco.includes("alter table public.atas add column if not exists respostas"));
t("as respostas entram no diagnostico de tabelas do gestor", /\{ nome: "respostas"/.test(src));
t("sem a tabela as respostas caem pro aparelho em vez de quebrar a tela",
  src.includes("respostasNoBanco: false") && src.includes("a tabela respostas ainda não existe no banco"));
t("a nota de energia continua fora do banco",
  !/create table if not exists public\.energia/.test(sqlBloco) &&
  !/sbInsert\(token, "energia"|sbUpsert\(token, "energia"/.test(src));
t("a media de energia continua sendo so da propria pessoa",
  src.includes("Só você vê esta linha"));
t("o README explica as tres perguntas no banco e o limite do aviso",
  leia("README.md").includes("### As tres perguntas do time e a pauta real") &&
  leia("README.md").includes("respostas"));

// ══════════════════════════════════════════════════════════════════
secao("Impedimento que nao anda e acompanhamento do time");
const ritS = m.ritualPorId("semanal");
const ritQ = m.ritualPorId("quinzenal");
t("acha a reuniao anterior do mesmo ritual",
  m.reuniaoAnteriorDoRitual("semanal", "2026-08-10") === "2026-08-03", "segunda anterior");
t("o quinzenal pula uma semana, nao volta para a segunda passada",
  m.reuniaoAnteriorDoRitual("quinzenal", "2026-08-17") === "2026-08-03");
t("ritual que nao existe nao tem reuniao anterior",
  m.reuniaoAnteriorDoRitual("inventado", "2026-08-10") === "");
t("data vazia ou nula nao explode",
  m.reuniaoAnteriorDoRitual("semanal", "") === "" && m.reuniaoAnteriorDoRitual("semanal", null) === "");
t("no dia da reuniao a ocorrencia a olhar e hoje",
  m.ocorrenciaRitualAteHoje("semanal", "2026-08-10") === "2026-08-10");
t("em dia sem reuniao o app olha a ultima que houve",
  m.ocorrenciaRitualAteHoje("semanal", "2026-08-12") === "2026-08-10", "quarta olha a segunda");
t("pedido de ajuda repetido pela mesma pessoa vira travado",
  m.impedimentosTravados(respT, "semanal", "2026-08-10").length === 1);
t("o travado guarda o texto da reuniao passada e o dia",
  m.impedimentosTravados(respT, "semanal", "2026-08-10")[0].anterior === "z" &&
  m.impedimentosTravados(respT, "semanal", "2026-08-10")[0].desde === "2026-08-03");
t("quem pediu ajuda pela primeira vez NAO aparece como travado",
  !m.impedimentosTravados(respT, "semanal", "2026-08-10").some((x) => x.autor === "Rafael"));
t("sem reuniao anterior com pedido nao existe travado",
  m.impedimentosTravados(respT, "semanal", "2026-08-03").length === 0);
t("lista vazia ou nula de respostas nao explode",
  m.impedimentosTravados([], "semanal", "2026-08-10").length === 0 &&
  m.impedimentosTravados(null, "semanal", "2026-08-10").length === 0);
t("o painel do dia diz quem esta repetindo o pedido",
  m.impedimentosComHistorico(respT, "semanal", "2026-08-10").length === 1 &&
  m.impedimentosComHistorico(respT, "semanal", "2026-08-10")[0].travado === true);
t("na primeira vez o painel nao marca repeticao",
  m.impedimentosComHistorico(respT, "semanal", "2026-08-03")[0].travado === false);
t("o impedimento leva o id de quem pediu, pra casar com o historico",
  m.impedimentosDoDia(respT, "2026-08-10", "semanal")[0].autorId === "u2");
const acomp = m.acompanhamentoCombinados(acoesT, respT, "2026-08-10");
t("o acompanhamento conta os combinados em aberto", acomp.abertos === 4);
t("separa o que vence hoje do que ja venceu",
  acomp.vencemHoje === 1 && acomp.atrasados === 1);
t("conta combinado sem prazo e sem dono", acomp.semPrazo === 1 && acomp.semDono === 1);
t("diz ha quantos dias o prazo mais antigo estourou", acomp.atrasoMaiorDias === 1);
t("soma os pedidos de ajuda repetidos de todos os rituais", acomp.travados === 1);
t("o acompanhamento NAO devolve nome de ninguem",
  JSON.stringify(acomp).indexOf("Marina") < 0 && JSON.stringify(acomp).indexOf("Rafael") < 0,
  "numero de time, nunca placar por pessoa");
t("time sem combinado e sem repeticao fica marcado como vazio",
  m.acompanhamentoCombinados([], [], "2026-08-10").vazio === true);
t("entrada nula no acompanhamento nao explode",
  m.acompanhamentoCombinados(null, null, "2026-08-10").abertos === 0);
t("data ruim no acompanhamento nao gera atraso negativo",
  m.acompanhamentoCombinados(acoesT, respT, "").atrasoMaiorDias === 0);
t("a ata marca o pedido que ja vinha da reuniao anterior",
  m.ataNova(ritS, "2026-08-10", ["Marina"], [], null, "Cleiton", "u1",
    m.respostasDoDia(respT, "2026-08-10", "semanal").map((x) => ({ ...x, travado: x.autorId === "u2" })))
    .respostas.filter((x) => x.travado).length === 1);
t("resposta sem marca fica false na ata, nao undefined",
  m.ataNova(ritS, "2026-08-10", [], [], null, "C", "u1", [{ autor: "X", impedimento: "y" }])
    .respostas[0].travado === false);
t("o quinzenal tambem entra na conta de repetidos",
  Array.isArray(m.impedimentosTravados(respT, ritQ.id, "2026-08-17")));
t("o painel de dependencias oferece virar combinado",
  src.includes("Virar combinado") && src.includes("onVirarCombinado"));
t("o texto do repetido fala de decisao, nao de esforco",
  src.includes("quase nunca é falta de esforço de quem pediu"));
t("o painel do gestor avisa que nao serve para cobrar ninguem",
  src.includes("Acompanhamento dos combinados") &&
  src.includes("não para cobrar alguém"));
t("o painel do gestor nao monta contagem por pessoa",
  !/acompanhamentoCombinados\([^)]*\)\s*\.\s*filter/.test(src));
t("o comentario do armazenamento local deixou de mentir",
  !src.includes("Nesta primeira versão nada disso vai para o banco") &&
  src.includes("A nota de ânimo continua fora do banco de propósito"));
t("o README explica o pedido de ajuda que se repete",
  leia("README.md").includes("### Pedido de ajuda que se repete"));

secao("Sala de videochamada e quem ja esta nela");
t("cada ritual pode ter a sua sala",
  m.salaDoRitual({ geral: "https://a.com/g", semanal: "https://a.com/s" }, "semanal") === "https://a.com/s");
t("ritual sem sala propria cai no link geral",
  m.salaDoRitual({ geral: "https://a.com/g", semanal: "https://a.com/s" }, "mensal") === "https://a.com/g");
t("sem link nenhum o app nao inventa sala",
  m.salaDoRitual({ geral: "", semanal: "" }, "semanal") === "");
t("endereco fora do https nao vira sala",
  m.salaDoRitual({ geral: "http://a.com" }, "semanal") === "" &&
  m.salaDoRitual({ geral: "javascript:alert(1)" }, "semanal") === "");
t("cada ritual tem a sua chave no ajuste do time",
  m.chaveSalaNoBanco("geral") === "sala_video" && m.chaveSalaNoBanco("mensal") === "sala_mensal" &&
  m.chaveSalaNoBanco("inventado") === "");
t("os tres rituais tem campo de sala",
  m.SALAS_RITUAIS.length === 3 && m.SALAS_RITUAIS.every((k) => !!m.ritualPorId(k)));

const sementeSala = "abc123def456ghi789jkl";
const salaSugerida = m.enderecoSalaSugerido(sementeSala, "semanal");
t("o endereco sugerido e https e sem caractere estranho", /^https:\/\/[a-z0-9.\/-]+$/.test(salaSugerida));
t("o endereco sugerido muda de ritual para ritual", salaSugerida !== m.enderecoSalaSugerido(sementeSala, "mensal"));
t("o mesmo time cai sempre na mesma sala", salaSugerida === m.enderecoSalaSugerido(sementeSala, "semanal"));
t("semente curta nao vira endereco",
  m.enderecoSalaSugerido("abc", "semanal") === "" && m.enderecoSalaSugerido("", "semanal") === "");
t("o nome da sala nao e adivinhavel",
  m.sortearSementeSala().length === 24 && m.sortearSementeSala() !== m.sortearSementeSala());

const agoraSala = Date.parse("2026-08-10T09:20:00.000Z");
const bateu = (id, nome, ritual, dia, min) => ({ usuarioId: id, nome, ritualId: ritual, dia,
  vistoEm: new Date(agoraSala - min * 60000).toISOString() });
const batidas = [bateu("u1", "Marina", "semanal", "2026-08-10", 2), bateu("u2", "Rafael", "semanal", "2026-08-10", 1),
  bateu("u3", "Juliana", "semanal", "2026-08-10", 30), bateu("u4", "Cleiton", "mensal", "2026-08-10", 1),
  bateu("u5", "Outro", "semanal", "2026-08-09", 1)];
const naSala = m.presencaAtiva(batidas, "semanal", "2026-08-10", agoraSala);
t("so aparece quem bateu presenca agora", naSala.length === 2);
t("quem chegou primeiro aparece primeiro", naSala[0].nome === "Marina" && naSala[1].nome === "Rafael");
t("presenca de outro ritual nao vaza", !naSala.filter((p) => p.nome === "Cleiton").length);
t("presenca de ontem nao vaza", !naSala.filter((p) => p.nome === "Outro").length);
t("quem parou de bater some da sala sozinho", !naSala.filter((p) => p.nome === "Juliana").length);
t("a janela de presenca e curta",
  m.PRESENCA_MIN <= 10 && m.presencaAtiva(batidas, "semanal", "2026-08-10", agoraSala, 60).length === 3);
t("a mesma pessoa nunca conta duas vezes",
  m.presencaAtiva(batidas.concat([bateu("u1", "Marina", "semanal", "2026-08-10", 0)]), "semanal", "2026-08-10", agoraSala).length === 2);
t("linha sem hora ou sem pessoa e ignorada",
  m.presencaAtiva([{ usuarioId: "u9", ritualId: "semanal", dia: "2026-08-10" }], "semanal", "2026-08-10", agoraSala).length === 0 &&
  m.presencaAtiva([bateu("", "x", "semanal", "2026-08-10", 0)], "semanal", "2026-08-10", agoraSala).length === 0);
t("lista vazia nao quebra a tela", m.presencaAtiva(null, "semanal", "2026-08-10", agoraSala).length === 0);

t("sala vazia fala a verdade", m.textoPresenca([], "u1") === "Ninguém entrou na sala ainda.");
t("sozinho na sala a pessoa sabe disso", m.textoPresenca([{ usuarioId: "u1", nome: "Eu" }], "u1").includes("única pessoa"));
t("uma pessoa na sala usa o singular", m.textoPresenca([{ usuarioId: "u2", nome: "Marina" }], "u1") === "Marina já está na sala.");
t("tres pessoas viram lista legivel",
  m.textoPresenca([{ usuarioId: "u2", nome: "Marina" }, { usuarioId: "u3", nome: "Rafael" }, { usuarioId: "u4", nome: "Juliana" }], "u1")
    === "Marina, Rafael e Juliana já estão na sala.");
t("ninguem se ve na propria lista",
  m.textoPresenca([{ usuarioId: "u1", nome: "Eu" }, { usuarioId: "u2", nome: "Marina" }], "u1") === "Marina já está na sala.");
t("presenca do banco vira presenca da tela",
  m.mapPresenca({ usuario_id: "u1", nome: "Marina", ritual_id: "semanal", dia: "2026-08-10", visto_em: "x" }).usuarioId === "u1");
t("sem armazenamento local nada quebra",
  Object.keys(m.salasLer()).length === 4 && m.salasGravar({ quinzenal: "nao-e-url" }).quinzenal === "");

t("o app avisa que nao hospeda a chamada", src.includes("O app não hospeda a chamada"));
t("a presenca na chamada nao vira controle de frequencia",
  src.includes("nunca conta quem faltou na chamada"));
t("a tabela de presenca tem trava de uma linha por pessoa por reuniao",
  src.includes("unique (usuario_id, dia, ritual_id)"));
t("a tabela de presenca nasce com RLS ligada",
  src.includes("alter table public.presenca_chamada enable row level security"));
t("cada um so bate a propria presenca",
  src.includes("for insert to authenticated with check (usuario_id = auth.uid())"));
t("o diagnostico lista a tabela nova", src.includes('nome: "presenca_chamada"'));
t("o README explica as salas por ritual", leia("README.md").includes("### Sala de videochamada por ritual"));

secao("Resumo da semana do gestor");
const respSem = [
  { data: "2026-08-10", ritualId: "semanal", autor: "Marina", autorId: "u2", entreguei: "a", foco: "b", impedimento: "" },
  { data: "2026-08-10", ritualId: "semanal", autor: "Marina", autorId: "u2", entreguei: "c", foco: "", impedimento: "" },
  { data: "2026-08-10", ritualId: "semanal", autor: "Rafael", autorId: "u3", entreguei: "", foco: "", impedimento: "" },
];
const timeSem = [
  { id: "u1", nome: "Cleiton", papel: "gestor" },
  { id: "u2", nome: "Marina", papel: "colaborador" },
  { id: "u3", nome: "Rafael", papel: "colaborador" },
];
t("a janela padrao do resumo e de sete dias", m.RESUMO_JANELA_DIAS === 7);
t("a janela enxerga a segunda-feira que ja passou",
  m.rituaisDaJanela("2026-08-14", 7).some((o) => o.ritual.id === "semanal" && o.data === "2026-08-10"));
t("a janela nao inventa reuniao no futuro",
  m.rituaisDaJanela("2026-08-14", 7).every((o) => o.data <= "2026-08-14"));
t("data invalida devolve janela vazia em vez de quebrar",
  m.rituaisDaJanela("ontem", 7).length === 0);
t("domingo sozinho nao tem ritual", m.rituaisDaJanela("2026-08-09", 1).length === 0);
t("a mesma pessoa respondendo duas vezes conta como uma",
  m.autoresQueResponderam(respSem, "2026-08-10", "semanal") === 1);
t("resposta em branco nao conta como pessoa que escreveu",
  m.autoresQueResponderam(respSem, "2026-08-10", "semanal") === 1);
t("dia sem resposta nenhuma da zero",
  m.autoresQueResponderam(respSem, "2026-08-17", "semanal") === 0);
t("ata do dia e do ritual e encontrada",
  m.temAtaDaReuniao([{ data: "2026-08-10", ritualId: "semanal" }], "2026-08-10", "semanal"));
t("ata antiga sem ritual gravado ainda vale pela data",
  m.temAtaDaReuniao([{ data: "2026-08-10" }], "2026-08-10", "semanal"));
t("ata de outro ritual no mesmo dia nao conta",
  m.temAtaDaReuniao([{ data: "2026-08-10", ritualId: "mensal" }], "2026-08-10", "semanal") === false);
t("sem ata nenhuma a reuniao aparece em aberto",
  m.temAtaDaReuniao([], "2026-08-10", "semanal") === false);
t("pedido de ajuda repetido vem antes de qualquer prazo",
  m.prioridadeDaSemana({ semRegistro: 2, semAta: 2, encontros: 3, combinados: { travados: 1, atrasados: 5, semDono: 2, semPrazo: 2 } }).chave === "travado");
t("reuniao sem nada escrito vem antes de prazo estourado",
  m.prioridadeDaSemana({ semRegistro: 1, semAta: 0, encontros: 2, combinados: { travados: 0, atrasados: 3, semDono: 0, semPrazo: 0 } }).chave === "sem-registro");
t("prazo estourado vem antes de combinado sem dono",
  m.prioridadeDaSemana({ semRegistro: 0, semAta: 0, encontros: 2, combinados: { travados: 0, atrasados: 1, semDono: 4, semPrazo: 0 } }).chave === "atrasado");
t("combinado sem dono vem antes de reuniao sem ata",
  m.prioridadeDaSemana({ semRegistro: 0, semAta: 2, encontros: 2, combinados: { travados: 0, atrasados: 0, semDono: 1, semPrazo: 0 } }).chave === "sem-dono");
t("reuniao sem ata sobra como ultimo aviso",
  m.prioridadeDaSemana({ semRegistro: 0, semAta: 1, encontros: 2, combinados: { travados: 0, atrasados: 0, semDono: 0, semPrazo: 0 } }).chave === "sem-ata");
t("semana limpa nao inventa alarme",
  m.prioridadeDaSemana({ semRegistro: 0, semAta: 0, encontros: 2, combinados: { travados: 0, atrasados: 0, semDono: 0, semPrazo: 0 } }) === null);
t("janela sem ritual nenhum diz isso com todas as letras",
  m.prioridadeDaSemana({ semRegistro: 0, semAta: 0, encontros: 0, combinados: { travados: 0, atrasados: 0, semDono: 0, semPrazo: 0 } }).chave === "sem-encontro");
t("so uma prioridade sai por vez",
  typeof m.prioridadeDaSemana({ semRegistro: 3, semAta: 3, encontros: 3, combinados: { travados: 2, atrasados: 2, semDono: 2, semPrazo: 2 } }).titulo === "string");
const rsSem = m.resumoDaSemana([], respSem, [], timeSem, "2026-08-14");
t("o resumo mede a janela pedida", rsSem.dias === 7 && rsSem.fim === "2026-08-14" && rsSem.inicio === "2026-08-08");
t("o resumo acha a reuniao da semana", rsSem.encontros >= 1);
t("o resumo conta o tamanho do time sem o gestor", rsSem.rituais.every((r) => r.time === 2));
t("a segunda com resposta nao aparece como silencio",
  rsSem.rituais.some((r) => r.data === "2026-08-10" && r.id === "semanal" && r.responderam === 1 && r.semRegistro === false));
t("reuniao sem ata fica marcada",
  rsSem.rituais.some((r) => r.data === "2026-08-10" && r.semAta === true));
t("o resumo nao se diz vazio quando houve reuniao", rsSem.vazio === false);
const rsMudo = m.resumoDaSemana([], [], [], timeSem, "2026-08-14");
t("semana sem ninguem escrevendo levanta a bandeira certa",
  rsMudo.semRegistro >= 1 && rsMudo.prioridade.chave === "sem-registro");
t("reuniao muda nao e cobrada tambem por falta de ata", rsMudo.semAta === 0);
t("data invalida no resumo nao quebra a tela",
  m.resumoDaSemana([], [], [], timeSem, "qualquer").encontros === 0);
t("o resumo carrega os numeros dos combinados junto",
  typeof rsSem.combinados.abertos === "number" && typeof rsSem.combinados.travados === "number");
t("o resumo diz na tela que nao le a nota de energia",
  src.includes("nao tem media anonima"));
t("a nota de animo continua fora do painel coletivo",
  src.includes("A nota do check-in de energia fica de fora DE PROPOSITO"));
t("o painel do gestor mostra o resumo da semana", src.includes("🗒️ Resumo da semana"));
t("o gestor recebe as atas para saber o que ficou sem registro",
  src.includes("atas: rit.atas || []"));
t("o README explica o resumo da semana",
  leia("README.md").includes("### Resumo da semana do gestor"));

secao("Correcao de marcacao (Portaria 671/2021)");
const regAj = [
  { nsr: 1, userId: "u1", tipo: "entrada", ts: "2026-08-03T11:00:00.000Z" },
  { nsr: 2, userId: "u1", tipo: "saida", ts: "2026-08-03T21:00:00.000Z" },
];
const ajBase = { id: "a1", userId: "u1", dia: "2026-08-03", acao: "alterar", tipo: "saida",
  alvoTs: "2026-08-03T21:00:00.000Z", horaNova: "2026-08-03T21:40:00.000Z",
  motivo: "esqueci de bater a saida", status: "pendente" };
const ajAprov = (extra) => m.aplicarAjustes(regAj, [{ ...ajBase, status: "aprovado", ...(extra || {}) }]);

t("pedido pendente nao mexe na jornada", m.aplicarAjustes(regAj, [ajBase]) === regAj);
t("pedido recusado nao mexe na jornada",
  m.aplicarAjustes(regAj, [{ ...ajBase, status: "recusado" }])[1].ts === regAj[1].ts);
const corrigido = ajAprov();
t("aprovado, o horario certo passa a valer no espelho", m.minutosDia(corrigido) === 640);
t("a batida original fica guardada em tsOriginal", corrigido[1].tsOriginal === "2026-08-03T21:00:00.000Z");
t("a marcacao corrigida sai marcada com * no espelho", corrigido[1].ajustada === true);
t("o registro do coletor nao e alterado em lugar nenhum", regAj[1].ts === "2026-08-03T21:00:00.000Z");
const incluida = m.aplicarAjustes([regAj[0]], [{ ...ajBase, acao: "incluir", alvoTs: null,
  horaNova: "2026-08-03T21:00:00.000Z", status: "aprovado" }]);
t("da pra incluir a marcacao que faltou", incluida.length === 2 && m.minutosDia(incluida) === 600);
t("marcacao incluida entra sem NSR (fica fora do AFD)", incluida[1].nsr === null);
t("da pra tirar da jornada a batida repetida", ajAprov({ acao: "excluir" }).length === 1);
t("a jornada tratada sai sempre em ordem de horario",
  incluida.every((r, i, a) => i === 0 || new Date(a[i - 1].ts) <= new Date(r.ts)));
t("dois ajustes aprovados no mesmo dia convivem",
  m.aplicarAjustes(regAj, [{ ...ajBase, status: "aprovado" },
    { ...ajBase, id: "a2", acao: "incluir", alvoTs: null, tipo: "entrada",
      horaNova: "2026-08-03T15:00:00.000Z", status: "aprovado" }]).length === 3);

t("motivo curto demais e barrado", !!m.validarAjuste({ ...ajBase, motivo: "erro" }, regAj));
t("motivo explicado passa", m.validarAjuste(ajBase, regAj) === null);
t("nao da pra pedir correcao de horario que ainda nem aconteceu",
  !!m.validarAjuste({ ...ajBase, horaNova: new Date(Date.now() + 864e5).toISOString() }, regAj));
t("pedido sem acao valida e barrado", !!m.validarAjuste({ ...ajBase, acao: "sumir" }, regAj));
t("alterar sem dizer qual marcacao e barrado", !!m.validarAjuste({ ...ajBase, alvoTs: null }, regAj));
t("incluir marcacao que ja existe e barrado",
  !!m.validarAjuste({ ...ajBase, acao: "incluir", alvoTs: null, horaNova: "2026-08-03T21:00:30.000Z" }, regAj));
t("excluir nao precisa de horario novo",
  m.validarAjuste({ ...ajBase, acao: "excluir", horaNova: null, tipo: null }, regAj) === null);
t("a fila do gestor mostra so o que esta pendente",
  m.ajustesPendentes([ajBase, { ...ajBase, id: "a2", status: "aprovado" }]).length === 1);
t("o pedido vira uma frase curta pro gestor ler", m.resumoAjuste(ajBase).length > 10);
t("as tres acoes possiveis estao declaradas", m.AJUSTE_ACOES.length === 3);

t("o AFD continua saindo das marcacoes brutas, sem ajuste nenhum",
  src.includes("registrosBrutos.filter(r => r.nsr)"));
t("o resto do app usa a jornada ja corrigida",
  src.includes("aplicarAjustes(registrosBrutos, ajustes)"));
t("o colaborador pede a correcao no proprio espelho", src.includes("Pedir corre"));
t("o gestor tem a fila de correcoes no painel", src.includes("SecaoAjustesPonto"));
t("recusar sem explicar e barrado", src.includes("por que est\u00e1 recusando"));
t("cada decisao entra na trilha de auditoria", src.includes('log("ajuste_decidido"'));
t("o diagnostico avisa se a tabela ajustes_ponto nao existir",
  src.includes('nome: "ajustes_ponto"'));
t("o SQL da tabela vem junto no botao Copiar SQL",
  src.includes("create table if not exists public.ajustes_ponto"));
t("so o gestor pode aprovar (RLS)", src.includes("ajustes: so o gestor decide"));
t("o README explica a correcao de ponto",
  leia("README.md").includes("### Corrigir uma marcacao"));

// ══════════════════════════════════════════════════════════════
secao("WhatsApp do convite");
t("celular com DDD ganha o 55 na frente", m.telefoneWhats("(31) 99999-8888") === "5531999998888");
t("aceita o numero digitado so com digitos", m.telefoneWhats("31999998888") === "5531999998888");
t("fixo de 10 digitos tambem vale", m.telefoneWhats("3132223333") === "553132223333");
t("numero que ja veio com 55 nao ganha outro", m.telefoneWhats("5531999998888") === "5531999998888");
t("55 duplicado nao acontece", m.telefoneWhats("+55 (31) 99999-8888") === "5531999998888");
t("zero zero internacional some", m.telefoneWhats("005531999998888") === "5531999998888");
t("numero de fora passa inteiro", m.telefoneWhats("+1 415 555 2671") === "14155552671");
t("numero curto demais e recusado", m.telefoneWhats("99998888") === "");
t("numero comprido demais e recusado", m.telefoneWhats("1234567890123456") === "");
t("campo vazio devolve vazio", m.telefoneWhats("") === "" && m.telefoneWhats(null) === "" && m.telefoneWhats(undefined) === "");
t("letra no meio nao derruba", m.telefoneWhats("31 9 9999-8888 (casa)") === "5531999998888");
t("o DDI padrao e o do Brasil", m.DDI_PADRAO === "55");

t("celular aparece formatado pro gestor conferir", m.telefoneBonito("31999998888") === "(31) 99999-8888");
t("fixo aparece com quatro digitos no meio", m.telefoneBonito("3132223333") === "(31) 3222-3333");
t("numero de fora aparece com o mais", m.telefoneBonito("+1 415 555 2671") === "+14155552671");
t("numero invalido nao vira texto bonito", m.telefoneBonito("123") === "");

t("com numero o link cai na conversa certa", m.linkWhats("31999998888", "oi").startsWith("https://wa.me/5531999998888?text="));
t("sem numero o link so abre o WhatsApp", m.linkWhats("", "oi") === "https://wa.me/?text=oi");
t("numero invalido nao inventa destinatario", m.linkWhats("123", "oi") === "https://wa.me/?text=oi");
t("o texto vai codificado", m.linkWhats("", "a b&c") === "https://wa.me/?text=a%20b%26c");
t("link nunca sai sem https", m.linkWhats("31999998888", "x").startsWith("https://"));

t("o formulario de convite pede o WhatsApp", src.includes("WhatsApp (31) 99999-9999"));
t("o telefone viaja junto do convite pro banco", src.includes("telefone: telefone || null"));
t("o convite lido do banco traz o telefone", src.includes("telefone: r.telefone"));
t("o botao do convite usa o numero cadastrado", src.includes("abrirWhats(c.nome, linkDe(c.token), c.telefone)"));
t("o botao do convite recem-criado tambem", src.includes("abrirWhats(geradoNome, linkGerado, geradoTel)"));
t("a lista avisa quando falta o numero", src.includes("sem WhatsApp cadastrado"));
t("convite nao quebra em banco sem a coluna", src.includes("[row] = await sbInsert(sessao.token, \"convites\", [baseConvite])"));
t("a sala de reuniao aceita chamada do WhatsApp", src.includes("Criar link de chamada"));
t("o README explica o WhatsApp do convite", leia("README.md").includes("### WhatsApp do convite"));

/* ---------- manter conectado (sessao lembrada no aparelho) ---------- */
console.log("\n-- manter conectado --");
m.esquecerSessao();
t("sem nada guardado nao existe sessao lembrada", m.lerSessaoLembrada() === null);
m.gravarSessaoLembrada({ refresh: "rt-1", uid: "u1" });
t("o que foi guardado volta na leitura", (m.lerSessaoLembrada() || {}).refresh === "rt-1");
t("a lembranca sabe de quem ela e", (m.lerSessaoLembrada() || {}).uid === "u1");
m.esquecerSessao();
t("esquecer apaga a lembranca", m.lerSessaoLembrada() === null);
m.gravarSessaoLembrada({ refresh: "rt-2", uid: "u1" });
t("depois de 30 dias a lembranca vence sozinha",
  m.lerSessaoLembrada(Date.now() + (m.LEMBRANCA_DIAS + 1) * 86400000) === null);
t("a lembranca vencida some de vez", m.lerSessaoLembrada() === null);
m.gravarSessaoLembrada({ refresh: "rt-3", uid: "u1" });
t("dentro do prazo a lembranca continua valendo",
  (m.lerSessaoLembrada(Date.now() + (m.LEMBRANCA_DIAS - 1) * 86400000) || {}).refresh === "rt-3");
m.gravarSessaoLembrada({ uid: "u1" });
t("sem refresh_token nao existe lembranca", m.lerSessaoLembrada() === null);
m.esquecerSessao();
t("a lembranca guarda so o refresh, nunca a senha",
  (src.match(/gravarSessaoLembrada\(\{ refresh:/g) || []).length === 2 && src.includes("Nunca guardamos senha no aparelho"));
t("caixa desmarcada nao grava e ainda limpa o aparelho", src.includes("else esquecerSessao();"));
t("a renovacao silenciosa usa o grant_type certo", src.includes("grant_type=refresh_token"));
t("queda de rede nao apaga a lembranca", src.includes("queda de rede nao apaga a lembranca"));
t("a renovacao tem trava contra laco de rede", src.includes("Date.now() - _ultimaRenovacao > 20000"));
t("instabilidade do servidor nao apaga a lembranca", src.includes("sessaoMorta: r.status >= 400 && r.status < 500"));
t("a caixa de manter conectado esta na tela de login", src.includes("Manter conectado neste aparelho"));
t("a caixa ja vem marcada", src.includes("const [lembrar, setLembrar] = useState(true);"));
t("a escolha da caixa chega no login de verdade", src.includes("await onSupabase(e, senha, lembrar);"));
t("sair apaga a lembranca do aparelho", /const sair = \(\) => \{\s*esquecerSessao\(\);/.test(src));
t("link de convite nao entra na sessao de outra pessoa",
  src.includes('if (new URLSearchParams(window.location.search).get("convite")) return false;'));
t("o token de renovacao do convite nao e gravado no aparelho",
  src.includes("setSessao({ token, uid, refresh, lembrar: false });"));
t("o app mostra que esta retomando em vez de piscar o login", src.includes("Retomando sua sess"));
t("o README explica o manter conectado", leia("README.md").includes("### Manter conectado")); 

secao("Telas do funcionario sem termo tecnico");
t("o topo do app nao mostra o nome do servico (Supabase)", !src.includes("conectado ao Supabase"));
t("a recuperacao de senha explica em portugues simples", src.includes("receba por e-mail um link para criar uma nova senha.") && !src.includes("(Supabase Auth)"));

secao("Horário novo desde 02/10/2026 (seg-sex 9h-18h, sábado 8h-12h)");
const ex = (iso) => m.expedienteDoDia(new Date(iso + "T12:00:00"));
t("o marco do horário novo é 02/10/2026", m.HORARIO_NOVO_DESDE === "2026-10-02");
t("quinta 01/10/2026 ainda é o horário ANTIGO (8h-18h, 9h)", ex("2026-10-01").jornadaMin === 540 && ex("2026-10-01").entradaMin === 480);
t("sexta 02/10/2026 já é o NOVO: 9h-18h, jornada de 8h, 1h de almoço",
  ex("2026-10-02").entradaMin === 540 && ex("2026-10-02").saidaMin === 1080 && ex("2026-10-02").jornadaMin === 480 && ex("2026-10-02").intervaloMin === 60);
t("sábado 26/09/2026 (antes) segue 8h-13h, 5h", ex("2026-09-26").saidaMin === 780 && ex("2026-09-26").jornadaMin === 300);
t("sábado 03/10/2026 (depois) é 8h-12h, 4h, sem intervalo",
  ex("2026-10-03").entradaMin === 480 && ex("2026-10-03").saidaMin === 720 && ex("2026-10-03").jornadaMin === 240 && ex("2026-10-03").intervaloMin === 0);
t("domingo continua fechado", ex("2026-10-04").jornadaMin === 0);
t("semana nova soma 44h (5 x 8h + 4h)", 5 * ex("2026-10-05").jornadaMin + ex("2026-10-10").jornadaMin === 44 * 60);
t("feriado nacional continua fechado no horário novo",
  (() => { m.setFeriadosGlobal([{ data: "2026-10-12", nome: "Nossa Senhora Aparecida" }]); const r = ex("2026-10-12").jornadaMin === 0; m.setFeriadosGlobal([{ data: "2026-07-09", nome: "Feriado" }, { data: "2026-08-15", nome: "Assunção (BH)" }, { data: "2026-12-08", nome: "Imaculada (BH)" }, { data: "2026-06-04", nome: "Corpus Christi" }, { data: "2026-12-12", nome: "Aniversário de BH" }]); return r; })());
const at = (iso, hhmm) => new Date(`${iso}T${hhmm}:00`);
t("tolerância de 10 min segue: 9:10 é pontual", m.entradaPontual(at("2026-10-05", "09:10")));
t("9:11 deixa de ser pontual", !m.entradaPontual(at("2026-10-05", "09:11")));
t("9:25 conta 15 min de atraso", m.minutosAtrasoDia(at("2026-10-05", "09:25")) === 15);
t("chegar às 8:50 não é atraso nem crédito de atraso", m.minutosAtrasoDia(at("2026-10-05", "08:50")) === 0);
t("sábado novo: 8:10 pontual, 8:25 conta 15 min", m.entradaPontual(at("2026-10-03", "08:10")) && m.minutosAtrasoDia(at("2026-10-03", "08:25")) === 15);
t("o horário ANTIGO não mudou: 9:10 em 01/10 conta 60 min de atraso", m.minutosAtrasoDia(at("2026-10-01", "09:10")) === 60);
const diaD = (iso, hE, mE, hS, mS) => [
  { userId: "u", tipo: "entrada", ts: `${iso}T${String(hE).padStart(2, "0")}:${String(mE).padStart(2, "0")}:00`, nsr: 1 },
  { userId: "u", tipo: "saida", ts: `${iso}T${String(hS).padStart(2, "0")}:${String(mS).padStart(2, "0")}:00`, nsr: 2 }];
const saldoD = (regs) => m.analisarAssiduidade("u", regs, []).saldoMin;
t("dia novo 9-18 com par único fecha em ZERO", saldoD(diaD("2026-10-05", 9, 0, 18, 0)) === 0);
t("dia novo com almoço batido (9-12/13-18) fecha em ZERO", saldoD([...diaD("2026-10-05", 9, 0, 12, 0), ...diaD("2026-10-05", 13, 0, 18, 0).map(r => ({ ...r, nsr: r.nsr + 2 }))]) === 0);
t("dia novo: saída às 19h gera +60 min no banco", saldoD(diaD("2026-10-05", 9, 0, 19, 0)) === 60);
t("dia novo: entrada às 8h (uma hora antes) gera +60 min", saldoD(diaD("2026-10-05", 8, 0, 18, 0)) === 60);
t("sábado novo 8-12 fecha em ZERO", saldoD(diaD("2026-10-03", 8, 0, 12, 0)) === 0);
t("sábado novo 8-13 gera +60 min", saldoD(diaD("2026-10-03", 8, 0, 13, 0)) === 60);
t("histórico NÃO é recalculado: 01/10 das 8h às 18h segue fechando em zero", saldoD(diaD("2026-10-01", 8, 0, 18, 0)) === 0);
t("histórico NÃO é recalculado: sábado 26/09 das 8h às 13h segue em zero", saldoD(diaD("2026-09-26", 8, 0, 13, 0)) === 0);
t("trabalho no domingo segue virando crédito integral", saldoD(diaD("2026-10-04", 9, 0, 13, 0)) === 240);
t("folga: 1 dia = 8h no novo e 9h no antigo", m.jornadaDiaCheioMin(new Date("2026-10-05T12:00:00")) === 480 && m.jornadaDiaCheioMin(new Date("2026-10-01T12:00:00")) === 540);
t("AEJ usa o código de horário certo antes/depois do marco",
  m.codHorarioDe("2026-10-01T10:00:00") === "H0818" && m.codHorarioDe("2026-10-02T10:00:00") === "H0918" &&
  m.codHorarioDe("2026-09-26T10:00:00") === "H0813" && m.codHorarioDe("2026-10-03T10:00:00") === "H0812");
t("todo código de horário declarado no AEJ tem duração igual à soma dos seus pares",
  m.HORARIOS_CONTRATUAIS.every(h => h.durMin === h.pares.reduce((a, [e, s]) => a + (+s.slice(0, 2) * 60 + +s.slice(2)) - (+e.slice(0, 2) * 60 + +e.slice(2)), 0)));
t("todo código usado por codHorarioDe existe na lista do AEJ",
  ["2026-09-25", "2026-09-26", "2026-10-02", "2026-10-03"].every(d => m.HORARIOS_CONTRATUAIS.some(h => h.cod === m.codHorarioDe(d + "T10:00:00"))));
t("PDF: jornada contratual por competência", m.jornadaContratualTxt("2026-09").includes("9h/dia") && m.jornadaContratualTxt("2026-11") === "8h/dia seg-sex + sabado 4h" && m.jornadaContratualTxt("2026-10").includes("desde 02/10"));
t("o texto da tela não fala mais do horário antigo como atual", !src.includes("Expediente: seg-sex 8:00 às 18:00") && !src.includes("1 folga = 9h (seg-sex)"));
// lembretes de entrada: app e servidor precisam abrir no mesmo horário
const fnSrc = readFileSync("supabase/functions/lembretes-push/index.ts", "utf8");
const trecho = fnSrc.slice(fnSrc.indexOf("const HORARIO_NOVO_DESDE"), fnSrc.indexOf("const etapaDaHora")) + fnSrc.slice(fnSrc.indexOf("const etapaDaHora"), fnSrc.indexOf("/* ---------- reunioes do time"));
const srv = new Function(trecho.replace(/const ETAPAS = \{[\s\S]*?\n\};/, "") + "; return { horaDeAbrir, etapaDaHora };")();
t("servidor: sexta nova abre às 9h (aviso 9h e 10h)", srv.etapaDaHora("2026-10-02", 5, 9) === "ent8" && srv.etapaDaHora("2026-10-02", 5, 10) === "ent9" && srv.etapaDaHora("2026-10-02", 5, 8) === undefined);
t("servidor: sábado novo abre às 8h (aviso 8h e 9h)", srv.etapaDaHora("2026-10-03", 6, 8) === "ent8" && srv.etapaDaHora("2026-10-03", 6, 9) === "ent9");
t("servidor: dia antes do marco segue 8h e 9h", srv.etapaDaHora("2026-10-01", 4, 8) === "ent8" && srv.etapaDaHora("2026-10-01", 4, 9) === "ent9");
t("servidor: almoço segue 12h e 13h", srv.etapaDaHora("2026-10-05", 1, 12) === "alm12" && srv.etapaDaHora("2026-10-05", 1, 13) === "alm13");
t("README manda o agendamento rodar também às 10h", leia("README.md").includes("11,12,13,15,16"));

secao("Auditoria: gravacao com return=minimal (correcao de RLS)");
const gravaAuditoria = src.match(/sbInsert\([^;\n]*"auditoria"[^;\n]*\)/g) || [];
t("o app grava na auditoria em pelo menos 2 lugares (log e auditar)", gravaAuditoria.length >= 2, String(gravaAuditoria.length));
t("TODA gravacao na auditoria usa return=minimal (true)", gravaAuditoria.every(c => c.includes("}], true)")));
t("o sbInsert traduz minimal em Prefer: return=minimal", src.includes('Prefer: minimal ? "return=minimal" : "return=representation"'));
t("nenhuma outra rota grava na auditoria sem passar pelo sbInsert", !/rest\/v1\/auditoria/.test(src.replace(/sbSelect[^\n]*/g, "")));

secao("Data de hoje depois das 21h (horário de Brasília)");
{
  const tzAntes = process.env.TZ, DataReal = globalThis.Date;
  process.env.TZ = "America/Sao_Paulo";
  // relógio parado em 20/10/2026 às 23h30 (horário local); em UTC já é dia 21
  globalThis.Date = class extends DataReal { constructor(...a) { a.length ? super(...a) : super(2026, 9, 20, 23, 30); } };
  const hoje = m.hojeStr();
  const comTzUtc = new globalThis.Date().toISOString().slice(0, 10);
  globalThis.Date = DataReal;
  if (tzAntes === undefined) delete process.env.TZ; else process.env.TZ = tzAntes;
  t("às 23h30 de 20/10 o app ainda diz que hoje é 20/10", hoje === "2026-10-20", hoje);
  t("(prova do problema antigo: toISOString diria 21/10)", comTzUtc === "2026-10-21", comTzUtc);
}


// ==============================================================
secao("Jornada nova desde 02/11/2026 (seg-sex 8h30-18h com 1h almoço e 30min lanche, sábado 8h-12h)");
t("o marco do horário com lanche é 02/11/2026", m.HORARIO_LANCHE_DESDE === "2026-11-02");
t("dias anteriores seguem a regra antiga (01/11 não é horário de lanche)", !m.horarioLanche("2026-11-01"));
t("02/11 em diante já é a regra nova de lanche", m.horarioLanche("2026-11-02"));
const expTerca = m.expedienteDoDia(new Date("2026-11-03T10:00:00"));
t("terça-feira 03/11: entrada 8h30 e saída 18h", expTerca.entradaMin === 510 && expTerca.saidaMin === 1080);
t("terça-feira 03/11: 8h de jornada e 90 min de intervalos (60min almoço + 30min lanche)",
  expTerca.jornadaMin === 480 && expTerca.intervaloMin === 90 && expTerca.almocoMin === 60 && expTerca.lancheMin === 30);
t("rótulo da jornada nova explica a divisão de 8h + 1h almoço + 30min lanche",
  expTerca.rotulo === "8:30–18:00 (8h + 1h almoço + 30min lanche)");
const expSabNov = m.expedienteDoDia(new Date("2026-11-07T10:00:00"));
t("sábado novo 07/11: das 8h às 12h (4h), sem almoço e sem lanche",
  expSabNov.jornadaMin === 240 && expSabNov.entradaMin === 480 && expSabNov.saidaMin === 720 &&
  expSabNov.intervaloMin === 0 && expSabNov.lancheMin === 0 && expSabNov.almocoMin === 0);
t("tolerância de atraso segue 10 min: 8:40 é pontual", m.entradaPontual(new Date("2026-11-03T08:40:00")));
t("8:41 deixa de ser pontual", !m.entradaPontual(new Date("2026-11-03T08:41:00")));
t("8:55 conta 15 min de atraso excedente", m.minutosAtrasoDia(new Date("2026-11-03T08:55:00")) === 15);
t("chegar às 8h25 antes do expediente não gera atraso nem desconto", m.minutosAtrasoDia(new Date("2026-11-03T08:25:00")) === 0);

// Validação da janela do lanche (15h às 17h em dia de semana, nunca sábado)
const vlAntes15 = m.validarJanelaLanche(new Date(2026, 10, 3, 14, 55));
t("lanche às 14h55 é bloqueado com aviso amigável que só começa após 15h",
  !vlAntes15.valido && vlAntes15.msg.includes("depois das 15h"));
const vl15 = m.validarJanelaLanche(new Date(2026, 10, 3, 15, 0));
t("lanche às 15h00 em dia útil é permitido", vl15.valido === true);
const vl16 = m.validarJanelaLanche(new Date(2026, 10, 3, 16, 15));
t("lanche às 16h15 em dia útil é permitido", vl16.valido === true);
const vl17 = m.validarJanelaLanche(new Date(2026, 10, 3, 17, 0));
t("lanche às 17h00 em dia útil é permitido", vl17.valido === true);
const vlDepois17 = m.validarJanelaLanche(new Date(2026, 10, 3, 17, 5));
t("lanche às 17h05 é bloqueado com aviso amigável que termina até 17h",
  !vlDepois17.valido && vlDepois17.msg.includes("até as 17h"));
const vlSabado = m.validarJanelaLanche(new Date(2026, 10, 7, 15, 30));
t("lanche no sábado é bloqueado com aviso de jornada de 4h sem almoço/lanche",
  !vlSabado.valido && vlSabado.msg.includes("sem almoço e sem lanche"));

// Banco de horas com a jornada nova
const diaNov = (iso, hE, mE, hS, mS) => [
  { userId: "u", tipo: "entrada", ts: `${iso}T${String(hE).padStart(2, "0")}:${String(mE).padStart(2, "0")}:00`, nsr: 1 },
  { userId: "u", tipo: "saida", ts: `${iso}T${String(hS).padStart(2, "0")}:${String(mS).padStart(2, "0")}:00`, nsr: 2 }];
const saldoNov = (regs) => m.analisarAssiduidade("u", regs, []).saldoMin;
t("dia novo com par único 8h30-18h fecha em ZERO (desconto dos 90 min de intervalos)",
  saldoNov(diaNov("2026-11-03", 8, 30, 18, 0)) === 0);
const diaComAlmoco = [
  ...diaNov("2026-11-03", 8, 30, 12, 0),
  ...diaNov("2026-11-03", 13, 0, 18, 0).map(r => ({ ...r, nsr: r.nsr + 2 }))
];
t("dia novo com almoço batido (2 pares) desconta 30 min de lanche e fecha em ZERO",
  saldoNov(diaComAlmoco) === 0);
const diaComAlmocoELanche = [
  ...diaNov("2026-11-03", 8, 30, 12, 0),
  ...diaNov("2026-11-03", 13, 0, 16, 0).map(r => ({ ...r, nsr: r.nsr + 2 })),
  ...diaNov("2026-11-03", 16, 30, 18, 0).map(r => ({ ...r, nsr: r.nsr + 4 }))
];
t("dia novo com almoço e lanche batidos (3 pares) fecha em ZERO",
  saldoNov(diaComAlmocoELanche) === 0);
t("dia novo com saída às 19h gera +60 min de horas extras",
  saldoNov(diaNov("2026-11-03", 8, 30, 19, 0)) === 60);
t("dia novo com saída às 17h gera -60 min de débito no banco",
  saldoNov(diaNov("2026-11-03", 8, 30, 17, 0)) === -60);
t("sábado novo 07/11 das 8h às 12h fecha em ZERO",
  saldoNov(diaNov("2026-11-07", 8, 0, 12, 0)) === 0);
t("sábado novo trabalhado até as 13h gera +60 min",
  saldoNov(diaNov("2026-11-07", 8, 0, 13, 0)) === 60);
t("código do horário novo seg-sex no AEJ é H083018",
  m.codHorarioDe("2026-11-03T10:00:00") === "H083018");
t("código do sábado novo no AEJ é H0812",
  m.codHorarioDe("2026-11-07T10:00:00") === "H0812");

// ==============================================================
secao("Assinatura do contracheque pelo gov.br (ITI)");
t("o app traz o botão 'Assinar pelo gov.br'", src.includes("Assinar pelo gov.br"));
t("o app traz o endereço oficial do assinador gov.br", src.includes("https://assinador.iti.gov.br"));
t("o app exibe o passo a passo com os 4 passos pedidos pelo dono",
  src.includes("Entre com sua conta gov.br") &&
  src.includes("Escolha o arquivo baixado") &&
  src.includes("Assine") &&
  src.includes("Volte aqui e envie o arquivo assinado"));
t("o app traz o campo 'Enviar contracheque assinado'", src.includes("Enviar contracheque assinado"));
t("o app traz o link 'Conferir assinatura' apontando para https://validar.iti.gov.br",
  src.includes("https://validar.iti.gov.br") && src.includes("Conferir assinatura"));
t("função sha256Arquivo calcula hash SHA-256 de arquivo/blob", typeof m.sha256Arquivo === "function");
t("o painel do gestor exibe o resumo de quem assinou e quem falta assinar",
  src.includes("Assinaturas do contracheque (gov.br)") && src.includes("pendente(s)"));
t("o painel do gestor traz a coluna de assinatura gov.br na folha",
  src.includes("Assinatura gov.br"));

secao("Jornada de 42h desde 16/12/2026 (fim da escala 6x1, pedido do dono 06/11/2026)");
{
  const seg = m.expedienteDoDia(new Date("2026-12-21T10:00:00")); // segunda
  const ter = m.expedienteDoDia(new Date("2026-12-22T10:00:00"));
  const qua = m.expedienteDoDia(new Date("2026-12-16T10:00:00"));
  const sex = m.expedienteDoDia(new Date("2026-12-18T10:00:00"));
  const sab = m.expedienteDoDia(new Date("2026-12-19T10:00:00"));
  t("segunda: 8h30 às 18h24, 8h24 trabalhadas", seg.entradaMin === 510 && seg.saidaMin === 1104 && seg.jornadaMin === 504 && seg.intervaloMin === 90);
  t("terça: 8h30 às 18h24, 8h24 trabalhadas", ter.entradaMin === 510 && ter.jornadaMin === 504);
  t("quarta a sexta: 8h30 às 18h24, 8h24 trabalhadas", qua.entradaMin === 510 && qua.jornadaMin === 504 && sex.saidaMin === 1104 && sex.jornadaMin === 504);
  t("sábado sem expediente", sab.jornadaMin === 0 && sab.entradaMin === null);
  const semana = ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"].map((d) => m.expedienteDoDia(new Date(d + "T10:00:00")).jornadaMin);
  t("semana cheia sem feriado = 42h", [450, 510, 510, 510, 510].length && ["2027-01-11","2027-01-12","2027-01-13","2027-01-14","2027-01-15","2027-01-16","2027-01-17"].map((d) => m.expedienteDoDia(new Date(d + "T10:00:00")).jornadaMin).reduce((a, b) => a + b, 0) === 42 * 60);
  const sab12 = m.expedienteDoDia(new Date("2026-12-05T10:00:00"));
  const sex12 = m.expedienteDoDia(new Date("2026-12-11T10:00:00"));
  t("até 15/12 continua a jornada antiga (sábado 8h-12h, sexta 8h30)", sab12.jornadaMin === 240 && sex12.entradaMin === 510, JSON.stringify([sab12.jornadaMin, sex12.entradaMin]));
  t("segunda 15/12 ainda é a jornada antiga (8h30, 8h)", m.expedienteDoDia(new Date("2026-12-15T10:00:00")).entradaMin === 510 && m.expedienteDoDia(new Date("2026-12-15T10:00:00")).jornadaMin === 480);
  t("quarta 16/12 já é a jornada nova (8h30) e o sábado 19/12 não tem expediente", m.expedienteDoDia(new Date("2026-12-16T10:00:00")).entradaMin === 510 && m.expedienteDoDia(new Date("2026-12-19T10:00:00")).jornadaMin === 0);
  t("atraso conta a partir das 8h30 na segunda (8h45 = 5 min além da tolerância)", m.minutosAtrasoDia(new Date("2026-12-21T08:45:00")) === 5);
  t("atraso conta a partir das 8h30 na quarta (8h35 dentro da tolerância)", m.minutosAtrasoDia(new Date("2026-12-23T08:35:00")) === 0);
  t("divisor de horas 210 a partir de jan/2027 e 220 em dez/2026", m.divisorHorasDe("2026-12") === 220 && m.divisorHorasDe("2027-01") === 210 && src.includes("(sal / divisorHorasDe(comp))"));
  t("tela explica a jornada nova", src.includes("Sem expediente aos sábados — 42h por semana."));
  t("servidor: segunda nova abre às 8h30 (aviso 8h35 e 9h35)", srv.etapaDaHora("2026-12-21", 1, 8, 35) === "ent8" && srv.etapaDaHora("2026-12-21", 1, 9, 35) === "ent9" && srv.etapaDaHora("2026-12-21", 1, 7, 35) === undefined);
  t("servidor: quarta nova abre às 8h30 (aviso 8h35 e 9h35)", srv.etapaDaHora("2026-12-23", 3, 8, 35) === "ent8" && srv.etapaDaHora("2026-12-23", 3, 9, 35) === "ent9" && srv.etapaDaHora("2026-12-23", 3, 8, 5) === undefined);
  t("servidor: sábado novo não avisa entrada", srv.etapaDaHora("2026-12-19", 6, 8, 5) === undefined);
  t("servidor: dia sem expediente não manda lembrete", fnPush.includes('ignorado: "dia sem expediente"'));
  t("convenção: limite diário 8h25 a partir de 16/12/2026, 8h antes", m.limiteDiarioMinEm("2026-12-16") === 505 && m.limiteDiarioMinEm("2026-12-15") === 480 && !!m.convencaoEm("2026-12-21") && !m.convencaoEm("2026-12-01"));
  t("convenção: a grade nova (8h24) cabe no limite diário", m.expedienteDoDia(new Date("2026-12-21T10:00:00")).jornadaMin <= m.limiteDiarioMinEm("2026-12-21"));
  t("servidor: lembrete de saída 18h14 e 18h30 a partir de 16/12", srv.etapaDaHora("2026-12-21", 1, 18, 14) === "sai1814" && srv.etapaDaHora("2026-12-21", 1, 18, 30) === "sai1830" && srv.etapaDaHora("2026-12-21", 1, 18, 6) === undefined);
  t("servidor: antes de 16/12 continuam 17h50 e 18h06", srv.etapaDaHora("2026-12-14", 1, 17, 50) === "sai1750" && srv.etapaDaHora("2026-12-14", 1, 18, 6) === "sai1806");
  t("banco: migração agenda os avisos de 18h14 e 18h30", readFileSync("supabase/migrations/20261213220000_saida_1824_avisos.sql", "utf8").includes("lembretes-saida-1814") && readFileSync("supabase/migrations/20261213220000_saida_1824_avisos.sql", "utf8").includes("'30 21 * * 1-5'"));
}


{
  secao("Cadastro do colaborador (salário, VT, eSocial, desligamento)");
  const e = m.enderecoDoViaCEP({ logradouro: "Rua A", bairro: "Centro", localidade: "Belo Horizonte", uf: "mg", ibge: "3106200" });
  t("CPF válido e inválido", m.cpfValido("529.982.247-25") && !m.cpfValido("111.111.111-11") && !m.cpfValido("123"));
  t("PIS válido e inválido", m.pisValido("12345678919") && !m.pisValido("12345678911"));
  t("CEP formata", m.fmtCEP("30130010") === "30130-010" && m.cepValido("30130-010") && !m.cepValido("123"));
  t("ViaCEP vira endereço e erro vira null", e.cidade === "Belo Horizonte" && e.uf === "MG" && e.codigoIbge === "3106200" && m.enderecoDoViaCEP({ erro: true }) === null);
  const h = [{ userId: "u", valor: 2000, vigencia: "2026-01-01", criadoEm: "1" }, { userId: "u", valor: 2300, vigencia: "2026-06-16", criadoEm: "2" }];
  t("salário vigente por data", m.salarioVigenteEm(h, "u", "2026-06-15", 0) === 2000 && m.salarioVigenteEm(h, "u", "2026-06-16", 0) === 2300 && m.salarioVigenteEm([], "u", "2026-06-16", 999) === 999);
  t("folha: sem histórico não muda nada", m.salarioDoMes([], "u", "2026-06", 1800) === 1800);
  t("folha: mês inteiro no mesmo valor", m.salarioDoMes(h, "u", "2026-05", 0) === 2000 && m.salarioDoMes(h, "u", "2026-07", 0) === 2300);
  t("folha: mudança no meio do mês faz média por dias", m.salarioDoMes(h, "u", "2026-06", 0) === 2150);
  const base = { hist: h, userId: "u", motivo: "ajuste", salarioAtual: 2300 };
  const red = m.validarAlteracaoSalario({ ...base, valor: 2000, vigencia: "2026-08-01" });
  t("redução sem acordo é bloqueada e cita a lei", !red.ok && red.reducao && /468/.test(red.erro) && /7º/.test(red.erro));
  t("redução com acordo coletivo passa", m.validarAlteracaoSalario({ ...base, valor: 2000, vigencia: "2026-08-01", acordo: true }).ok);
  t("aumento passa", m.validarAlteracaoSalario({ ...base, valor: 2500, vigencia: "2026-08-01" }).ok);
  t("exige motivo e data", !m.validarAlteracaoSalario({ ...base, valor: 2500, vigencia: "2026-08-01", motivo: "" }).ok && !m.validarAlteracaoSalario({ ...base, valor: 2500, vigencia: "" }).ok);
  const vt = m.custoVT([{ valor: 5, ativo: true }, { valor: 5.5, ativo: true }, { valor: 9, ativo: false }], 22);
  t("custo de VT: 10,50 por dia x 22 = 231", vt.porDia === 10.5 && vt.custoMensal === 231 && vt.linhas === 2);
  const dv = m.dividirVT({ salarioBase: 2000, custoMensal: 231 });
  t("VT: colaborador paga no máximo 6% (120) e a empresa o resto (111)", dv.descontoColaborador === 120 && dv.custoEmpresa === 111);
  const dv2 = m.dividirVT({ salarioBase: 2000, custoMensal: 80 });
  t("VT barato: desconta só o custo, empresa 0", dv2.descontoColaborador === 80 && dv2.custoEmpresa === 0);
  t("dependentes IRRF contam só ativos marcados", m.dependentesIRRF([{ irrf: true }, { irrf: true, ativo: false }, { irrf: false }]) === 1);
  t("prazo S-2200: dia anterior, fim de semana antecipa para sexta", m.prazoESocial("S-2200", "2026-11-16") === "2026-11-13");
  t("prazo S-2206: dia 15 do mês seguinte", m.prazoESocial("S-2206", "2026-11-20") === "2026-12-15");
  t("prazo S-2299: 10 dias corridos", m.prazoESocial("S-2299", "2026-11-20") === "2026-11-30");
  // Bordas de VT (Lei 7.418/85, art. 4º: desconto de até 6% do salário básico) e prazos eSocial
  t("VT: limite legal é 6%", m.VT_LIMITE_PCT === 0.06);
  t("VT: dias acima de 31 viram 31 e negativos viram 0", m.custoVT([{ valor: 10 }], 40).dias === 31 && m.custoVT([{ valor: 10 }], -3).custoMensal === 0);
  t("VT: sem linhas não gera custo", m.custoVT([], 22).custoMensal === 0 && m.custoVT(null, 22).linhas === 0);
  const dv3 = m.dividirVT({ salarioBase: 1518, custoMensal: 200 });
  t("VT salário mínimo: 6% de 1518 = 91,08 e empresa paga 108,92", dv3.descontoColaborador === 91.08 && dv3.custoEmpresa === 108.92);
  const dv4 = m.dividirVT({ salarioBase: 0, custoMensal: 150 });
  t("VT sem salário: colaborador não paga nada, empresa paga tudo", dv4.descontoColaborador === 0 && dv4.custoEmpresa === 150);
  t("VT: desconto + empresa sempre fecha o custo", [[1518, 200], [3000, 231], [2000, 80]].every(([s, c]) => { const d = m.dividirVT({ salarioBase: s, custoMensal: c }); return Math.abs(d.descontoColaborador + d.custoEmpresa - c) < 0.005; }));
  t("prazo S-2206 em dezembro vira janeiro do ano seguinte", m.prazoESocial("S-2206", "2026-12-10") === "2027-01-15");
  t("prazo S-2299 caindo no sábado antecipa para sexta", m.prazoESocial("S-2299", "2026-11-25") === "2026-12-04");
  t("prazo de evento desconhecido é nulo", m.prazoESocial("S-9999", "2026-11-20") === null);
  t("desligado: pela ficha ou por inativo", m.estaDesligado({}, { desligadoEm: "2026-11-01" }) && m.estaDesligado({ ativo: false }, null) && !m.estaDesligado({ ativo: true }, {}));
  const falta = m.faltaNoCadastro({ cpf: "" }, {}, []);
  t("lista o que falta no cadastro", falta.includes("CPF") && falta.includes("endereço completo") && falta.includes("contato de emergência"));
  const r = m.resumoESocial("S-2299", { u: { nome: "Ana", cpf: "52998224725", matricula: "7" }, cad: { desligadoEm: "2026-11-20", motivoDesligamento: "pedido_demissao" }, dataFato: "2026-11-20" });
  t("resumo S-2299 traz CPF, prazo e está completo", r.completo && r.texto.includes("529.982.247-25") && r.texto.includes("Prazo de envio") && r.prazo === "2026-11-30");
  const r0 = m.resumoESocial("S-2200", { u: { nome: "Ana", cpf: "" }, cad: {}, dataFato: "2026-11-16" });
  t("resumo S-2200 incompleto aponta o que falta", !r0.completo && r0.faltando.includes("CPF") && r0.texto.includes("FALTA PREENCHER"));
  const rs = m.resumoESocial("S-2206", { u: { id: "u", nome: "Ana", cpf: "52998224725" }, hist: h, novoSalario: 2500, dataFato: "2026-08-01", motivo: "reajuste" });
  t("resumo S-2206 mostra novo e anterior", rs.texto.includes("2.500") && rs.texto.includes("2.300"));
  const ex = [{ userId: "u", tipo: "periodico", status: "realizado", data: "2026-01-10", tipoLabel: "Periódico" }];
  t("ASO em dia", m.asoDoColaborador(ex, "u", new Date("2026-06-01T10:00:00")).situacao === "em_dia");
  t("ASO vencendo em 30 dias", m.asoDoColaborador(ex, "u", new Date("2026-12-20T10:00:00")).situacao === "vencendo");
  t("ASO vencido depois de 12 meses", m.asoDoColaborador(ex, "u", new Date("2027-02-01T10:00:00")).situacao === "vencido");
  t("sem exame avisa", m.asoDoColaborador([], "u").situacao === "sem_exame");
  const mig = readFileSync("supabase/migrations/20261112180000_cadastro_colaborador.sql", "utf8");
  t("migração: toda tabela nova com RLS e sem policy de DELETE", ["colaborador_cadastro", "salario_historico", "vale_transporte_linhas", "dependentes", "esocial_registros"].every((tb) => new RegExp("alter table public\." + tb + " enable row level security").test(mig)) && !/for delete/i.test(mig));
  t("migração embutida no diagnóstico do app", src.includes("create table if not exists public.colaborador_cadastro") && src.includes('nome: "esocial_registros"'));
  t("folha usa salário do mês quando há histórico", src.includes("salarioDoMes(historicoSalario, u.id, comp"));
  t("CEP: CSP libera só o viacep", readFileSync("index.html", "utf8").includes("connect-src 'self' https://bdbxjdkjeeobaxulfqkb.supabase.co https://*.supabase.co https://viacep.com.br;"));
  t("ficha: desligar e mostrar desligados existem", src.includes("Mostrar desligados") && src.includes("Desligar colaborador") && src.includes("Registrar na carteira"));
  t("nenhum log leva CPF/Pix/endereço", !/log\("cadastro_[a-z]+", `[^`]*(pixChave|\.cpf|cpf\))/.test(src));
}

secao("Pausa da tarde pré-assinalada 17h-17h30 e avisos de saída (desde 13/11/2026)");
{
  t("marco da pausa pré-assinalada é 13/11/2026", m.LANCHE_PRE_DESDE === "2026-11-13" && !m.lanchePreAssinalado("2026-11-12") && m.lanchePreAssinalado("2026-11-13"));
  t("antes do marco segue lanche 16-16:30 (H083018)", m.codHorarioDe("2026-11-12T10:00:00") === "H083018");
  t("sexta 13/11: horário contratual com pausa 17-17:30 (H083018P)", m.codHorarioDe("2026-11-13T10:00:00") === "H083018P");
  t("segunda 21/12 e quarta 23/12 (42h): H08301824P", m.codHorarioDe("2026-12-21T10:00:00") === "H08301824P" && m.codHorarioDe("2026-12-23T10:00:00") === "H08301824P");
  t("sábado 14/11 segue H0812 (sem pausa)", m.codHorarioDe("2026-11-14T10:00:00") === "H0812");
  const hP = m.HORARIOS_CONTRATUAIS.find(h => h.cod === "H083018P");
  t("H083018P: pares 8:30-12, 13-17, 17:30-18 (8h)", hP && hP.durMin === 480 && hP.pares[1][1] === "1700" && hP.pares[2][0] === "1730");
  t("pausa batida às 17h10 é aceita", m.validarJanelaLanche(new Date(2026, 10, 13, 17, 10)).valido === true);
  const v16 = m.validarJanelaLanche(new Date(2026, 10, 13, 16, 0));
  t("às 16h avisa que a pausa é pré-assinalada (não trava)", !v16.valido && v16.msg.includes("pré-assinalada"));
  const v1740 = m.validarJanelaLanche(new Date(2026, 10, 13, 17, 40));
  t("às 17h40 avisa que a pausa já terminou", !v1740.valido && v1740.msg.includes("já terminou"));
  t("dia com 2 pares 8:30-12 / 13-18 desconta a pausa e fecha em zero", saldoNov([
    { userId: "u", tipo: "entrada", ts: "2026-11-13T08:30:00", nsr: 1 }, { userId: "u", tipo: "saida", ts: "2026-11-13T12:00:00", nsr: 2 },
    { userId: "u", tipo: "entrada", ts: "2026-11-13T13:00:00", nsr: 3 }, { userId: "u", tipo: "saida", ts: "2026-11-13T18:00:00", nsr: 4 }]) === 0);
  const fs2 = readFileSync("supabase/functions/lembretes-push/index.ts", "utf8");
  const tr = fs2.slice(fs2.indexOf("const HORARIO_NOVO_DESDE"), fs2.indexOf("/* ---------- reunioes do time"));
  const sv = new Function(tr.replace(/const ETAPAS = \{[\s\S]*?\n\};/, "") + "; return { etapaDaHora };")();
  t("servidor: 16h50 e 17h20 avisam a pausa (sexta 13/11)", sv.etapaDaHora("2026-11-13", 5, 16, 50) === "lan1650" && sv.etapaDaHora("2026-11-13", 5, 17, 20) === "lan1720");
  t("servidor: 17h50 e 18h06 avisam a saída", sv.etapaDaHora("2026-11-13", 5, 17, 50) === "sai1750" && sv.etapaDaHora("2026-11-13", 5, 18, 6) === "sai1806");
  t("servidor: antes do marco não há aviso de pausa/saída", sv.etapaDaHora("2026-11-12", 4, 17, 50) === undefined);
  t("servidor: sábado não tem aviso de pausa/saída", sv.etapaDaHora("2026-11-14", 6, 17, 50) === undefined);
  t("servidor: aviso de saída só para quem está com batida ímpar (dentro)", fs2.includes("sai1806") && fs2.includes("cfg.impar ? n % 2 === 0"));
  t("servidor: lembretes contam as batidas reais em marcacoes", fs2.includes('rest("marcacoes?select=usuario_id') && !fs2.includes('rest("registros_ponto'));
  t("servidor: nenhuma marcação é criada pelo lembrete", !/POST[\s\S]{0,80}marcacoes/.test(fs2) && !fs2.includes('"marcacoes?on_conflict'));
  const migP = readFileSync("supabase/migrations/20261112200000_pausa_preassinalada_avisos.sql", "utf8");
  t("migração desliga a saída automática e agenda os avisos da tarde", migP.includes("cron.unschedule('auto-saida-diaria')") && migP.includes("'6 21 * * 1-5'") && migP.includes("'20,50 19,20 * * 1-5'"));
}

// ============================================================
secao("Termo do REP-P e pacote do contador (Portaria 671, Anexo VII)");
{
  const tr = m.termoREPP();
  t("termo do REP-P: tipo REP-P, hash SHA-256 e campos de REP-C como N/A", tr.campos[0][1] === "REP-P" && tr.campos.some(([k, v]) => k === "Algoritmo de hash" && v === "SHA-256") && tr.campos.filter(([, v]) => v === "N/A").length >= 7);
  t("termo do REP-P: sem número do INPI (placeholder zerado) fica 'a preencher'", !tr.completo && tr.faltando.includes("Número de registro no INPI"));
  t("termo do REP-P: signatários vazios aparecem como pendência", tr.faltando.includes("Responsável legal — CPF") && tr.faltando.includes("Responsável técnico — nome"));
  const ok1 = m.termoREPP({ ...m.CONFIG_FISCAL, nrInpi: "12345678901234567" }, { responsavelLegal: { nome: "A", cpf: "1" }, responsavelTecnico: { nome: "B", cpf: "2" } });
  t("termo do REP-P: com INPI e signatários fica completo", ok1.completo && ok1.texto.includes("12345678901234567"));
  t("termo do REP-P: destinatária traz CNPJ formatado", m.fmtCNPJ("41206506000139") === "41.206.506/0001-39" && tr.texto.includes("41.206.506/0001-39"));
  t("termo do REP-P: PDF válido", m.pdfTermoREPP(tr).startsWith("%PDF-1.4") && m.pdfTermoREPP(tr).includes("%%EOF"));
  const us = [{ id: "a", nome: "Ana", matricula: "0010", cpf: "52998224725" }, { id: "b", nome: "Beto", matricula: "0011", cpf: "" }];
  const fp = [
    { userId: "a", competencia: "2026-11-01", salario: 3000, faltas: 100, atrasos: 50, inss: 250, irrf: 0, liquido: 2600, status: "fechada" },
    { userId: "b", competencia: "2026-11-01", salario: 1800, faltas: 0, atrasos: 0, inss: 140, irrf: 0, liquido: 1660, status: "fechada" },
    { userId: "a", competencia: "2026-10-01", salario: 3000, faltas: 0, atrasos: 0, inss: 250, irrf: 0, liquido: 2750, status: "fechada" }];
  const pc = m.pacoteContador({ usuarios: us, folhasPg: fp, comp: "2026-11" });
  t("pacote: só a competência pedida (2 linhas, não 3)", pc.linhas.length === 2 && pc.comp === "2026-11");
  t("pacote: FGTS 8% sobre bruto menos faltas e atrasos (2850 -> 228)", pc.linhas[0][7] === "228");
  t("pacote: total do bruto e do FGTS conferem com a soma", pc.custo.bruto === 4800 && pc.totais[7] === String(m.r2(pc.custo.fgts)).replace(".", ","));
  t("pacote: provisões 13º=1/12 e férias=1/12 do bruto", pc.custo.decimo === 400 && pc.custo.ferias === 400 && pc.custo.tercoFerias === 133.33);
  t("pacote: CSV abre no Excel (Latin-1 + ponto e vírgula) e traz prazos do 13º", [...pc.csv].every((c) => c.charCodeAt(0) <= 255) && pc.csv.includes("Colaborador;") && pc.csv.includes("30/11/2026") && pc.csv.includes("20/12/2026"));
  t("pacote: competência sem folha vem vazia, sem quebrar", m.pacoteContador({ usuarios: us, folhasPg: fp, comp: "2027-01" }).vazio === true);
  const pdfc = m.pdfPacoteContador(pc);
  t("pacote: PDF válido com nome do colaborador", pdfc.startsWith("%PDF-1.4") && pdfc.includes("Ana") && pdfc.includes("%%EOF"));
}

secao("Banco semanal, aviso ao gestor e autoteste do push (t3011)");
{
  const hoje = "2026-07-10";
  const diaNoJan = [...dia(1, 8, 0, 19, 0), ...dia(9, 8, 0, 19, 0)];
  const semRegs = m.resumoBancoSemana("u", [], [], [], hoje);
  t("banco semana: sem marcação diz que não houve movimento", semRegs.texto.includes("não houve movimento") && semRegs.ganhoMin === 0);
  const r9 = m.resumoBancoSemana("u", diaNoJan, [], [], hoje);
  t("banco semana: só conta dias da janela (dia antigo não entra)", r9.ganhoMin === m.analisarAssiduidade("u", dia(9, 8, 0, 19, 0), []).saldoMin);
  const comFolga = m.resumoBancoSemana("u", [], [], [{ userId: "u", status: "aprovada", horas: 2, inicio: "2026-07-08" }], hoje);
  t("banco semana: folga aprovada na janela vira débito", comFolga.folgaMin === 120 && comFolga.liquidoMin === -120 && comFolga.texto.includes("diminuiu 2h00"));
  const folgaAntiga = m.resumoBancoSemana("u", [], [], [{ userId: "u", status: "aprovada", horas: 2, inicio: "2026-07-01" }], hoje);
  t("banco semana: folga de fora da janela não entra", folgaAntiga.folgaMin === 0);
  const folgaPend = m.resumoBancoSemana("u", [], [], [{ userId: "u", status: "pendente", horas: 2, inicio: "2026-07-08" }], hoje);
  t("banco semana: folga pendente não debita", folgaPend.folgaMin === 0);
  t("autoteste push: sem suporte acusa", m.diagnosticoPush({ suporte: false, permissao: "granted", inscrito: true }).ok === false);
  t("autoteste push: bloqueado acusa", m.diagnosticoPush({ suporte: true, permissao: "denied", inscrito: false }).ok === false);
  t("autoteste push: não ativado acusa", m.diagnosticoPush({ suporte: true, permissao: "default", inscrito: false }).ok === false);
  t("autoteste push: permitido sem inscrição acusa", m.diagnosticoPush({ suporte: true, permissao: "granted", inscrito: false }).ok === false);
  t("autoteste push: tudo certo passa", m.diagnosticoPush({ suporte: true, permissao: "granted", inscrito: true }).ok === true);
  const efPath = ARQUIVO.replace(/[^/\\]*$/, "") + "supabase/functions/lembretes-push/index.ts";
  const ef = readFileSync(efPath, "utf8");
  const ini = ef.indexOf('etapa === "gestor_esquecida") {');
  const fim = ef.indexOf("if (!etapa || !ETAPAS[etapa])");
  const ramo = ini > 0 && fim > ini ? ef.slice(ini, fim) : "";
  t("aviso gestor: ramo existe na função de lembretes", ramo.length > 0);
  t("aviso gestor: só avisa, não mexe em marcação (sem 'marcacoes' no ramo)", ramo.length > 0 && !ramo.includes("marcacoes") && !ramo.includes('"PATCH"') && !ramo.includes('"DELETE"'));
  t("aviso gestor: trava por dia e etapa e manda só a gestores", ramo.includes("push_lembretes_log") && ramo.includes('u.tipo === "gestor"'));
  const mig = readFileSync(ARQUIVO.replace(/[^/\\]*$/, "") + "supabase/migrations/20261130120000_lembrete_gestor_batida.sql", "utf8");
  t("aviso gestor: cron 18h40 seg-sex (21h40 UTC) na migração", mig.includes("'40 21 * * 1-5'") && mig.includes("gestor_esquecida"));
  t("aviso gestor: migração não escreve em marcações", !/(insert into|update|delete from)\s+(public\.)?marcacoes/i.test(mig));
  const src2 = readFileSync(ARQUIVO, "utf8");
  t("autoteste: tela de diagnóstico mostra o push", src2.includes('t: "Aviso no celular (push)"') && src2.includes("diagnosticoPush({"));
  t("banco: tela do colaborador mostra o resumo da semana", src2.includes("data-resumo-banco-semana") && src2.includes("resumoBancoSemana(user.id"));
}

// ---------- limites da lei com data de vigência (EC 141/2026) ----------
secao("Lei da jornada com vigência (EC 141/2026)");
{
  t("lei: 44h e 1 dia de repouso até 15/12/2026", m.leiJornadaEm("2026-12-15").semanalMax === 44 && m.leiJornadaEm("2026-12-15").repousoDias === 1);
  t("lei: 42h e 2 dias de repouso de 16/12/2026 a 15/12/2027", m.leiJornadaEm("2026-12-16").semanalMax === 42 && m.leiJornadaEm("2027-12-15").semanalMax === 42 && m.leiJornadaEm("2026-12-16").repousoDias === 2);
  t("lei: 40h a partir de 16/12/2027", m.leiJornadaEm("2027-12-16").semanalMax === 40 && m.leiJornadaEm("2030-01-01").semanalMax === 40);
  t("lei: tabela em ordem de data", m.LEI_JORNADA.every((l, i, a) => i === 0 || a[i - 1].desde < l.desde));
  t("divisor: 220 em nov e dez/2026, 210 em 2027, 200 a partir de jan/2028",
    m.divisorHorasDe("2026-11") === 220 && m.divisorHorasDe("2026-12-01") === 220 && m.divisorHorasDe("2027-06") === 210 && m.divisorHorasDe("2027-12") === 210 && m.divisorHorasDe("2028-01") === 200);
  const av13 = m.avisosLeiJornada("2026-12-13");
  t("vigia: hoje (13/12/2026) não avisa nada, pois 8h24 cabe nas 8h25 da convenção", av13.length === 0, JSON.stringify(av13));
  const av27 = m.avisosLeiJornada("2027-09-01");
  t("vigia: em 09/2027 avisa que o horário de 42h passa das 40h de 16/12/2027", av27.some((a) => a.desde === "2027-12-16" && a.problemas.some((p) => p.includes("42h00") && p.includes("40h"))), JSON.stringify(av27));
  t("vigia: lei de 40h longe demais (antes de ago/2027) ainda não avisa", !m.avisosLeiJornada("2027-01-10").some((a) => a.desde === "2027-12-16"));
  t("vigia: não muda o horário nem os feriados", m.expedienteDoDia(new Date("2026-12-08T10:00:00")).jornadaMin === 0 && m.expedienteDoDia(new Date("2026-12-21T10:00:00")).jornadaMin === 504);
  t("vigia: só lê (não grava nada)", !/sbInsert|sbUpdate|fetch\(/.test(src.slice(src.indexOf("function avisosLeiJornada"), src.indexOf("// Distância em metros"))));
  const diaDez = (d) => [
    { userId: "u", tipo: "entrada", ts: `2026-12-${String(d).padStart(2, "0")}T08:30:00`, nsr: d * 10 + 1 },
    { userId: "u", tipo: "saida", ts: `2026-12-${String(d).padStart(2, "0")}T12:00:00`, nsr: d * 10 + 2 },
    { userId: "u", tipo: "entrada", ts: `2026-12-${String(d).padStart(2, "0")}T13:00:00`, nsr: d * 10 + 3 },
    { userId: "u", tipo: "saida", ts: `2026-12-${String(d).padStart(2, "0")}T16:00:00`, nsr: d * 10 + 4 }];
  const repousoSemana = (dias) => m.alertasConformidade("u", dias.flatMap(diaDez)).filter((a) => a.tipo === "repouso" && a.texto.includes("dia de descanso"));
  t("radar: semana de 21/12/2026 com 6 dias de trabalho acusa os 2 dias de repouso", repousoSemana([21, 22, 23, 24, 26]).length === 0 && repousoSemana([21, 22, 23, 24, 26, 19]).length === 0 && repousoSemana([21, 22, 23, 24, 25, 26]).length === 1);
  t("radar: semana de 07/12/2026 (lei antiga) com 6 dias não acusa repouso de 2 dias", repousoSemana([7, 9, 10, 11, 12, 14]).length === 0 && repousoSemana([1, 2, 3, 4, 5]).length === 0);
  t("cadastro: limite da jornada vem da lei em vigor (não mais 44 fixo)", !src.includes("<= 44)) throw new Error") && src.includes("leiJornadaEm(hojeStr()).semanalMax"));
  t("tela: regras da jornada mostram o horário de 16/12/2026", src.includes("Desde 16/12/2026 (fim da escala 6x1, EC 141/2026): segunda a sexta 8:30 às 18:24"));
}

// ---------- abertura animada (13/12/2026, pedido do Cleiton) ----------
secao("Abertura animada");
{
  const { checarAbertura } = await import("./tools/checarAbertura.mjs");
  for (const c of checarAbertura(new URL("./abertura-do-app.js", import.meta.url))) t("abertura: " + c.nome, c.ok, c.ok ? "" : c.detalhe);
  const html = readFileSync("index.html", "utf8");
  t("abertura: carrega no inicio do <body>", html.indexOf('<script src="abertura-do-app.js"></script>') > html.indexOf("<body>"));
  t("abertura: o service worker guarda o arquivo (abre sem internet)", readFileSync("sw.js", "utf8").includes("'./abertura-do-app.js'"));
}

// ---------- foto de perfil do colaborador (22/12/2026) ----------
secao("Foto de perfil");
{
  const uid = "123e4567-e89b-12d3-a456-426614174000";
  const outro = "123e4567-e89b-12d3-a456-426614174999";
  t("foto: bucket privado proprio, nao o de anexos", m.FOTO_PERFIL.bucket === "fotos-perfil");
  t("foto: caminho sempre na pasta do dono", m.caminhoFotoPerfil(uid, 123) === uid + "/perfil/123.jpg");
  t("foto: caminho do dono aceito", m.fotoPathValido(uid + "/perfil/123.jpg", uid));
  t("foto: caminho de outra pessoa recusado", !m.fotoPathValido(outro + "/perfil/123.jpg", uid));
  t("foto: caminho com travessia recusado", !m.fotoPathValido(uid + "/perfil/../123.jpg", uid) && !m.fotoPathValido("../" + uid + "/perfil/123.jpg", uid));
  t("foto: jpg/png/webp aceitos", !m.validarFotoPerfil({ name: "a.jpg", type: "image/jpeg", size: 1000 }) && !m.validarFotoPerfil({ name: "a.png", type: "image/png", size: 1000 }));
  t("foto: pdf e exe recusados", !!m.validarFotoPerfil({ name: "a.pdf", type: "application/pdf", size: 1000 }) && !!m.validarFotoPerfil({ name: "a.exe", type: "application/x-msdownload", size: 1000 }));
  t("foto: acima de 8 MB recusada", !!m.validarFotoPerfil({ name: "a.jpg", type: "image/jpeg", size: 20 * 1048576 }));
  t("foto: camera (capture) e galeria na tela", src.includes('capture: "user"') && src.includes("Da galeria"));
  t("foto: previa antes de confirmar e remover", src.includes("Usar esta foto") && src.includes("Remover foto"));
  t("foto: avatar com reserva nas iniciais", src.includes("function AvatarFoto") && src.includes("pessoa.avatar"));
  t("foto: grava so pela RPC da propria foto", src.includes('sbRpc(sessao.token, "definir_minha_foto"') && !src.includes("foto_path:"));
  t("foto: sem a migracao, lista busca sem a coluna (nao quebra)", src.includes("criado_em,foto_path&order=nome") && src.includes("/foto_path/.test(e.message"));
  const mig = readFileSync(ARQUIVO.replace(/[^/\\]*$/, "") + "supabase/migrations/20261222213000_foto_perfil_colaborador.sql", "utf8");
  t("foto: migracao cria bucket privado com limite", mig.includes("'fotos-perfil', 'fotos-perfil', false") && mig.includes("2 * 1024 * 1024"));
  t("foto: escrita so na propria pasta (RLS)", mig.includes("(storage.foldername(name))[1] = auth.uid()::text"));
  t("foto: RPC so mexe na linha de quem chamou", mig.includes("update public.usuarios set foto_path = p_path where id = v_uid") && mig.includes("revoke all on function public.definir_minha_foto(text) from public, anon"));
  t("foto: trava impede trocar a foto de outro", mig.includes("so o proprio colaborador troca a sua foto"));
}

// ---------- Sua semana + proximo passo (premium 24/12 noite) ----------
secao("Sua semana e próximo passo (somente leitura)");
{
  // Semana de segunda 21/12/2026 a domingo 27/12/2026; "hoje" = quinta 24/12.
  const reg = (d, h, tipo) => ({ userId: "u", tipo, ts: `2026-12-${d}T${h}:00`, nsr: Number(d) * 100 + Number(h.slice(0, 2)) });
  const semanaRegs = [
    reg("21", "08:30", "entrada"), reg("21", "12:00", "saida"), reg("21", "13:00", "entrada"), reg("21", "18:24", "saida"),
    reg("22", "08:30", "entrada"), // marca impar em dia passado
    // 23 sem marcacao (alerta), 24 hoje aguardando, 25 previsto, 26 sab folga, 27 dom folga
  ];
  const sem = m.resumoSemanaPonto("u", semanaRegs, [], "2026-12-24");
  t("semana: segunda a domingo da semana corrente", sem.inicio === "2026-12-21" && sem.fim === "2026-12-27" && sem.dias.length === 7);
  t("semana: dia completo nao alarma", sem.dias[0].estado === "completo" && !sem.dias[0].alerta && sem.dias[0].quantidade === 4);
  t("semana: marca impar passada alarma", sem.dias[1].estado === "incompleto" && sem.dias[1].alerta);
  t("semana: dia passado sem marcacao alarma", sem.dias[2].estado === "sem_marcacao" && sem.dias[2].alerta);
  t("semana: hoje sem marcacao aguarda, sem alarme", sem.dias[3].estado === "aguardando" && !sem.dias[3].alerta && sem.dias[3].ehHoje);
  t("semana: futuro e previsto, sab/dom sem expediente sao folga", sem.dias[4].estado === "previsto" && sem.dias[5].estado === "folga" && sem.dias[6].estado === "folga");
  t("semana: conta alertas e dias com marcacao", sem.alertas === 2 && sem.diasComMarcacao === 2);
  const semFalta = m.resumoSemanaPonto("u", semanaRegs, [{ userId: "u", data: "2026-12-23", justificada: true, motivo: "atestado" }], "2026-12-24");
  t("semana: falta justificada nao alarma", semFalta.dias[2].estado === "falta_justificada" && !semFalta.dias[2].alerta && semFalta.alertas === 1);
  const semFaltaInj = m.resumoSemanaPonto("u", semanaRegs, [{ userId: "u", data: "2026-12-23", justificada: false, motivo: "sem justificativa" }], "2026-12-24");
  t("semana: falta sem justificativa alarma", semFaltaInj.dias[2].estado === "falta" && semFaltaInj.dias[2].alerta);
  const hojeImpar = m.resumoSemanaPonto("u", [reg("24", "08:30", "entrada")], [], "2026-12-24");
  t("semana: hoje com marca impar e jornada em curso, sem alarme", hojeImpar.dias[3].estado === "em_jornada" && !hojeImpar.dias[3].alerta);
  t("semana: registro de outra pessoa nao entra", m.resumoSemanaPonto("outro", semanaRegs, [], "2026-12-24").diasComMarcacao === 0);
  t("semana: entrada invalida nao quebra", m.resumoSemanaPonto("u", null, null, "2026-12-24").dias.length === 7);
  const expQui = m.expedienteDoDia(new Date("2026-12-24T10:00:00"));
  const p0 = m.proximoPassoPonto({ doDia: [], expediente: expQui, agora: new Date("2026-12-24T07:00:00"), rotuloBatida: "Bater entrada" });
  t("passo leigo: antes do trabalho diz que ainda nao bateu e a hora de comecar", p0.titulo === "Você ainda não bateu o ponto hoje" && p0.texto.includes("08:30") && p0.texto.includes("Bater entrada"));
  const p1 = m.proximoPassoPonto({ doDia: [], expediente: expQui, agora: new Date("2026-12-24T10:00:00"), rotuloBatida: "Bater entrada" });
  t("passo leigo: sem batida em horario de trabalho atenta sem jargao", p1.tom === "atencao" && p1.titulo === "Você ainda não bateu o ponto hoje");
  const p2 = m.proximoPassoPonto({ doDia: [{ tipo: "entrada", ts: "2026-12-24T07:58:00" }], expediente: expQui, agora: new Date("2026-12-24T10:00:00"), rotuloBatida: "Bater saída para o almoço" });
  t("passo leigo: entrou as X, proximo e a saida do almoco", p2.titulo === "Você entrou às 07:58" && p2.texto.includes("Próximo: bater saída para o almoço"));
  const p2b = m.proximoPassoPonto({ doDia: [{ tipo: "entrada", ts: "2026-12-24T08:30:00" }, { tipo: "saida", ts: "2026-12-24T12:00:00" }], expediente: expQui, agora: new Date("2026-12-24T12:30:00"), rotuloBatida: "Bater volta do almoço" });
  t("passo leigo: saiu pro almoco, proximo e a volta", p2b.titulo === "Você saiu às 12:00" && p2b.texto.includes("bater volta do almoço"));
  const p3 = m.proximoPassoPonto({ doDia: [{ tipo: "entrada", ts: "2026-12-24T08:30:00" }, { tipo: "saida", ts: "2026-12-24T18:24:00" }], expediente: expQui, agora: new Date("2026-12-24T19:00:00"), rotuloBatida: "Bater entrada" });
  t("passo leigo: fim do dia fecha sem cobrar nada", p3.titulo === "Pronto, você fechou o dia" && p3.tom === "ok" && p3.texto.includes("18:24"));
  const p4 = m.proximoPassoPonto({ doDia: [], expediente: m.expedienteDoDia(new Date("2026-12-27T10:00:00")), agora: new Date("2026-12-27T10:00:00"), rotuloBatida: "Bater entrada" });
  t("passo leigo: domingo nao cobra batida", p4.titulo === "Hoje não é dia de trabalho" && p4.tom === "neutro");
  t("passo leigo: nenhum jargao nos textos do passo", ![p0, p1, p2, p2b, p3, p4].some(p => /expediente|marca ímpar|jornada|marcação/i.test(p.titulo + " " + p.texto)));
  t("tela: Sua semana clicavel e proximo passo existem", src.includes("data-sua-semana") && src.includes("data-proximo-passo") && src.includes("CartaoSuaSemana") && src.includes("aria-pressed={ativo}"));
  t("login: rotulos visiveis, autocomplete e 16px", src.includes('htmlFor="campo-email"') && src.includes('autoComplete="username"') && src.includes('autoComplete="current-password"') && src.includes("fontSize: 16, minHeight: 52"));
  t("login: erro em caixa com role=alert, sem emoji cru", src.includes('id="erro-login" role="alert"') && !src.includes("🔒 Acesso protegido"));
  const cenaCompleta = m.cenaDiaPonto(sem.dias[0]);
  t("cena dia: completo monta 4 camadas e fecha pacote", cenaCompleta.feitas === 4 && cenaCompleta.progresso === 1 && cenaCompleta.selo === "Dia completo" && cenaCompleta.etapas.every(e => e.estado === "feito"));
  const cenaImpar = m.cenaDiaPonto(sem.dias[1]);
  t("cena dia: marca impar passada alerta na camada que falta", cenaImpar.alerta && cenaImpar.etapas.some(e => e.estado === "alerta") && cenaImpar.selo === "Faltou uma batida");
  const cenaHoje = m.cenaDiaPonto(sem.dias[3]);
  t("cena dia: hoje aguardando nao inventa marcacao", cenaHoje.feitas === 0 && cenaHoje.etapas[0].estado === "atual" && !cenaHoje.alerta);
  const cenaJornada = m.cenaDiaPonto(m.resumoSemanaPonto("u", [reg("24", "08:30", "entrada")], [], "2026-12-24").dias[3]);
  t("cena dia: em jornada encaixa entrada e aponta intervalo", cenaJornada.etapas[0].estado === "feito" && cenaJornada.etapas[1].estado === "atual" && cenaJornada.selo === "Você está trabalhando");
  t("cena dia: entrada invalida nao quebra", m.cenaDiaPonto(null).etapas.length === 4);
  const htmlSemana = readFileSync("index.html", "utf8");
  t("3d padrao: marcador e camadas login/ponto/semana", htmlSemana.includes("EFEITOS-3D-SITES-20261224-2107") && htmlSemana.includes(".pr-ponto-card{") && htmlSemana.includes(".pr-login-card{") && htmlSemana.includes("[data-sua-semana]{") && src.includes('className="pr-login"') && src.includes('className="pr-login-card"'));
  t("3d padrao: reduced-motion desliga fio/tilt e toque sem hover estatico", htmlSemana.includes(".pr-ponto-card::before{display:none}") && htmlSemana.includes("@media (hover:none)") && htmlSemana.includes(".pr-login-card,.pr-login-card:focus-within,.pr-login-card h1,"));
  t("cena criativa: marcador, pilha, anel e pacote no publicado (sem marquee)", htmlSemana.includes("EFEITOS-CRIATIVOS-CENA-20261224-2128") && htmlSemana.includes(".pr-cena-dia{") && htmlSemana.includes(".pr-cena-camada{") && htmlSemana.includes(".pr-cena-pacote.fechado") && src.includes("data-cena-dia") && src.includes("CenaDiaPonto"));
  t("cena criativa: reduced-motion estatico e login com palavra em contorno discreta", htmlSemana.includes(".pr-cena-dia-anel,.pr-cena-camada,.pr-sucesso{animation:none !important}") && htmlSemana.includes('.pr-login-card::before') && htmlSemana.includes('content:"PONTO"') && htmlSemana.includes("clamp(44px,11vw,76px)"));
  // ---------- Facil para leigo + efeito sem exagero (Cleiton 24/12 22:06) ----------
  t("leigo: marcador da rodada no publicado", htmlSemana.includes("FACIL-LEIGO-EFEITO-SEM-EXAGERO-20261224-2206"));
  t("leigo: marquee removida e nada de movimento continuo", !htmlSemana.includes("pr-marquee") && !src.includes("pr-marquee") && !htmlSemana.includes("linear infinite") && !htmlSemana.includes("ease-in-out infinite"));
  t("leigo: frase de hoje no topo, antes do botao e da gaveta da jornada", src.includes("data-hoje-leigo") && src.indexOf("data-hoje-leigo") < src.indexOf("pr-ponto-card") && src.indexOf("pr-ponto-card") < src.indexOf('id="hoje-detalhes"') && src.includes("Ver detalhes da jornada"));
  t("leigo: botao gigante com verbo claro", src.includes("minHeight: 64") && src.includes('"Bater entrada"') && src.includes('"Bater saída para o almoço"') && src.includes('"Bater volta do almoço"') && !src.includes("Registrar ENTRADA") && !src.includes('Registrar Entrada (08:30)'));
  t("leigo: semana nomeada e estados simples", src.includes('["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]') && src.includes('incompleto: "Faltou uma batida"') && src.includes('falta_justificada: "Folga ou falta avisada"') && src.includes('aguardando: "Aguardando você bater"'));
  t("leigo: alerta sem acusar, manda falar com o gestor", src.includes("Faltou uma batida neste dia. Fale com seu gestor para corrigir") && !src.includes("Quantidade ímpar de batidas") && !src.includes("Marca ímpar"));
  t("leigo: login com esqueci visivel e primeiro acesso pelo convite (sem link morto)", src.includes(">Esqueci minha senha</button>") && src.includes("Primeiro acesso?") && src.includes("link de convite que o gestor te mandou") && src.includes("Fale com seu gestor e peça um novo"));
  t("leigo: erro de login diz o que conferir sem revelar conta", src.includes("E-mail ou senha não conferem. Confira se o e-mail está certo, sem espaço no fim"));
  t("leigo: sucesso claro com hora e proximo passo, microfeedback <400ms", src.includes("Pronto! Ponto batido às") && src.includes("Pode fechar a tela") && htmlSemana.includes(".pr-sucesso{animation:prSucesso .35s"));
  t("leigo: fluxo em passos com texto curto", src.includes("Passo 1 de 2") && src.includes("Passo 2 de 2 — confirmar que é você"));
  t("mobile polegar: skip oculto no toque, so foco visivel de teclado", src.includes('className="pr-skip" href="#conteudo"') && src.includes('id="conteudo"') && htmlSemana.includes("MOBILE-POLEGAR-SEM-BOTAO-TOPO-20261224-2228") && htmlSemana.includes("clip-path:inset(50%)") && htmlSemana.includes("pointer-events:none") && htmlSemana.includes(".pr-skip:focus-visible") && !htmlSemana.includes(".pr-skip:focus{"));
  t("mobile polegar: navegacao inferior rotulada e topo sem menu cortado", src.includes('className="pr-mobile-nav no-print"') && src.includes('aria-label="Menu principal do celular"') && src.includes(">Bater ponto</button>") && src.includes(">Horários</button>") && src.includes(">Pedidos</button>") && src.includes('aria-label="Contracheque"') && htmlSemana.includes(".sidebar .menu,.topo-status") && htmlSemana.includes("position:fixed") && htmlSemana.includes("env(safe-area-inset-bottom"));
  t("mobile polegar: alvos grandes e conteudo fora de tras da barra", htmlSemana.includes(".pr-mobile-nav button{min-height:56px") && htmlSemana.includes("calc(112px + env(safe-area-inset-bottom") && htmlSemana.includes(".perfil>button{width:auto !important;min-height:48px") && htmlSemana.includes("#root>div{animation:prSobe .25s ease backwards}") && !htmlSemana.includes("#root>div{animation:prSobe .25s ease both}"));
  t("leigo: cena curta (450ms) e fade do cartao 250ms nao atrasam o toque", htmlSemana.includes("animation:prCenaEncaixa .45s") && htmlSemana.includes(".pr-ponto-card{animation:prSobe .25s"));
  t("css: input 16px tambem no desktop e reduced-motion completo", htmlSemana.includes("select,textarea{font-size:16px}") && htmlSemana.includes("animation-iteration-count:1 !important"));
  // ---------- 3D que funciona no toque + unificacao so gestor (24/12 23:15) ----------
  t("unificacao: gestor e admin veem o botao", m.podeAbrirConteudo({ papel: "gestor" }) && m.podeAbrirConteudo({ papel: "admin" }));
  t("unificacao: funcionario nao ve", !m.podeAbrirConteudo({ papel: "colaborador" }));
  t("unificacao: papel ausente/desconhecido/carregando nao ve (fail-closed)",
    !m.podeAbrirConteudo(null) && !m.podeAbrirConteudo(undefined) && !m.podeAbrirConteudo({}) &&
    !m.podeAbrirConteudo({ papel: "desconhecido" }) && !m.podeAbrirConteudo({ papel: "" }) && !m.podeAbrirConteudo("gestor"));
  t("unificacao: href certo, mesma aba, aviso de login, sem token na URL",
    m.URL_RENOVAR_CONTEUDO === "https://renovar-conteudo.pages.dev/" &&
    src.includes("Abrir Renovar Conteúdo") && src.includes("Pode pedir login de novo") &&
    src.includes("href={URL_RENOVAR_CONTEUDO}") && !src.includes("renovar-conteudo.pages.dev/?") &&
    src.includes("if (!podeAbrirConteudo(user)) return null;"));
  t("unificacao: botao no menu desktop e no Mais do celular (polegar)",
    src.includes('<BotaoAbrirConteudo user={user} variante="menu" />') &&
    src.includes('<BotaoAbrirConteudo user={user} variante="mais" />') &&
    htmlSemana.includes(".pr-mobile-mais .pr-abrir-conteudo-mais{grid-column:1/-1;min-height:60px}"));
  const incCentro = m.inclinacaoToque(150, 100, 300, 200);
  t("tilt toque: centro fica plano", incCentro.rx === 0 && incCentro.ry === 0 && incCentro.luzX === 50);
  const incCanto = m.inclinacaoToque(300, 0, 300, 200);
  t("tilt toque: canto inclina visivel e limitado (6/8 graus)", incCanto.rx === 6 && incCanto.ry === 8 && incCanto.luzX === 100);
  const incFora = m.inclinacaoToque(9999, -9999, 300, 200);
  t("tilt toque: fora do cartao satura sem exagerar", incFora.rx === 6 && incFora.ry === 8);
  t("tilt toque: entrada invalida nao quebra", m.inclinacaoToque("x", 0, 300, 200) === null && m.inclinacaoToque(0, 0, 0, 200) === null);
  t("tilt toque: JS escreve as variaveis e nao luta com o CTA",
    src.includes('el.style.setProperty("--pr-rx"') && src.includes('el.style.setProperty("--pr-ry"') &&
    src.includes('closest("button,a,input,select,textarea,summary') &&
    src.includes("onPointerDown={aplicarInclinacaoCartao}") && src.includes("onPointerCancel={soltarInclinacaoCartao}"));
  t("tilt toque: celular nao zera mais o 3D e rolagem vertical livre",
    htmlSemana.includes("EFEITO-3D-TOQUE-UNIFICACAO-GESTOR-20261224-2315") &&
    !htmlSemana.includes(".pr-ponto-card{transform:none}") &&
    htmlSemana.includes(".pr-ponto-card{touch-action:pan-y;cursor:grab}") &&
    htmlSemana.includes(".pr-ponto-card.pr-inclinando::after{opacity:1}"));
  t("cena toque: passo inicial aponta a etapa atual/alerta ou a ultima feita",
    m.passoInicialCena(cenaHoje) === 0 && m.passoInicialCena(cenaJornada) === 1 &&
    m.passoInicialCena(cenaCompleta) === 3 && m.passoInicialCena(null) === 0);
  t("cena toque: progresso em palavras passo a passo",
    m.textoPassoCena(cenaJornada, 1) === "Passo 2 de 4 — pausa" &&
    m.textoPassoCena(cenaCompleta, 3) === "Passo 4 de 4 — dia completo" &&
    m.textoPassoCena(null, 99) === "Passo 4 de 4 — dia");
  t("cena toque: etapa e botao grande, encaixa/separa e monta ao entrar na tela",
    src.includes('className={"pr-cena-camada estado-" + e.estado + (i <= passo ? " encaixada" : " separada")') &&
    src.includes("IntersectionObserver") && src.includes("aria-pressed={passo === i}") &&
    htmlSemana.includes("button.pr-cena-camada{") && htmlSemana.includes("min-height:60px") &&
    htmlSemana.includes(".pr-cena-dia.montar .pr-cena-camada.encaixada{animation:prCenaEncaixa .45s") &&
    htmlSemana.includes(".pr-cena-camada.separada{"));
  t("cena toque: pacote so fecha dia completo no ultimo passo",
    src.includes('dia.estado === "completo" && passo === 3 ? " fechado"'));
  t("sucesso: encaixe curto 420ms sem atrasar registro, reduced-motion estatico",
    src.includes('className="pr-comprovante"') &&
    htmlSemana.includes(".pr-comprovante{animation:prEncaixaSucesso .42s") &&
    htmlSemana.includes(".pr-cena-dia.montar .pr-cena-camada.encaixada,.pr-cena-dia-titulo,.pr-cena-dia-palavra,.pr-comprovante{animation:none !important}") &&
    htmlSemana.includes(".pr-cena-camada.separada{opacity:.85;filter:none}"));
  // ---------- Efeito pacote etapa 4 espalhado (Cleiton 25/12 00:12) ----------
  const rp = m.resumoPedidosPonto([[{ status: "pendente" }, { status: "aprovada" }], [{ status: "rejeitado" }, { status: "cancelada" }, null], null]);
  t("etapa4 pedidos: resumo conta pendente/respondido e ignora cancelado/invalido",
    rp.pendentes === 1 && rp.respondidos === 2 && rp.total === 3 && m.resumoPedidosPonto(null).total === 0);
  const cpVazio = m.cenaPedidosPonto({ pendentes: 0, respondidos: 0, total: 0 });
  const cpPend = m.cenaPedidosPonto({ pendentes: 2, respondidos: 1, total: 3 });
  const cpResp = m.cenaPedidosPonto({ pendentes: 0, respondidos: 2, total: 2 });
  t("etapa4 pedidos: pedir -> gestor confere -> resposta, selo so tudo respondido",
    cpVazio.etapas[0].estado === "atual" && !cpVazio.fechado &&
    cpPend.etapas[1].estado === "atual" && cpPend.etapas[2].estado === "aguardando" && !cpPend.fechado &&
    cpPend.progressoTexto.includes("2 pedidos esperando o gestor") && cpPend.nota.includes("esperar o gestor responder") &&
    cpResp.fechado && cpResp.selo === "Tudo respondido ✓" && cpResp.etapas.every(e => e.estado === "feito"));
  const chAceito = m.cenaHorariosPonto({ horas: ["08:30", "12:00", "13:00", "18:24"], totalTexto: "160h00", dias: 20, aceito: true });
  const chFalta = m.cenaHorariosPonto({ horas: ["08:30", "12:00", "13:00"], totalTexto: "150h00", dias: 19, aceito: true, incompleto: true, ehHoje: false });
  const chHoje = m.cenaHorariosPonto({ horas: ["08:30"], totalTexto: "0h00", dias: 1, incompleto: true, ehHoje: true });
  const chVazio = m.cenaHorariosPonto({});
  t("etapa4 horarios: entrada/pausa/saida/total, selo so aceito sem falta, falta nomeada sem acusar",
    chAceito.fechado && chAceito.selo === "Mês conferido ✓" && chAceito.etapas[3].detalhe.includes("160h00") &&
    !chFalta.fechado && chFalta.etapas[2].estado === "alerta" && chFalta.nota.includes("Faltou uma batida neste dia. Fale com seu gestor") &&
    chHoje.etapas[1].estado === "atual" && !chHoje.etapas.some(e => e.estado === "alerta") &&
    chVazio.etapas.length === 4 && !chVazio.fechado && chVazio.progressoTexto.includes("Nenhuma batida"));
  const folhaBase = { salario: 3000, faltas: 0, atrasos: 0, inss: 300, irrf: 100, vt: 180, adiantamento: 0, compras: 0, liquido: 2420 };
  const cgAssinado = m.cenaPagamentoPonto({ ...folhaBase, status: "fechada", assinadoEm: "2026-12-10T10:00:00" });
  const cgFaltaAssinar = m.cenaPagamentoPonto({ ...folhaBase, status: "fechada", assinadoEm: null });
  const cgRascunho = m.cenaPagamentoPonto({ ...folhaBase, status: "rascunho", assinadoEm: null });
  t("etapa4 pagamento: bruto/descontos/liquido/assinatura dos valores reais, selo so assinado",
    cgAssinado.fechado && cgAssinado.selo === "Assinado ✓" && cgAssinado.etapas[1].detalhe.includes("580") &&
    cgAssinado.etapas[2].detalhe.includes("2.420") &&
    !cgFaltaAssinar.fechado && cgFaltaAssinar.etapas[3].estado === "atual" && cgFaltaAssinar.selo === "Falta assinar" &&
    !cgRascunho.fechado && cgRascunho.etapas[2].estado === "atual" && cgRascunho.progressoTexto.includes("rascunho") &&
    m.cenaPagamentoPonto(null).etapas.length === 4);
  const hoje2 = m.camadasHojePonto({ nomes: ["Entrada", "Saída almoço", "Volta almoço", "Saída"], feitas: 2 });
  const hojeFim = m.camadasHojePonto({ nomes: ["Entrada", "Saída"], feitas: 9 });
  t("etapa4 hoje: barra/camadas do proximo passo com clamp e completo real",
    hoje2.feitas === 2 && hoje2.pct === 50 && hoje2.proximo === "Volta almoço" && hoje2.etapas[2].estado === "atual" &&
    hoje2.texto === "Você já fez 2 de 4 batidas de hoje" &&
    hojeFim.completo && hojeFim.feitas === 2 && hojeFim.texto.includes("todas as batidas") &&
    m.camadasHojePonto({}).total === 2 && m.camadasHojePonto({ nomes: ["Entrada"], feitas: -3 }).feitas === 0);
  t("etapa4 lugares: login/hoje/sucesso/semana/pedidos/horarios/pagamento/mais no codigo",
    ["login", "hoje", "sucesso", "semana", "mais"].every(l => src.includes('data-etapa4="' + l + '"')) &&
    ["pedidos", "horarios", "pagamento"].every(l => src.includes('id="' + l + '"')) &&
    src.includes("data-etapa4={id}") &&
    src.includes("RelogioCamadasLogin") && src.includes("CamadasHojePonto") && src.includes("PacoteSucessoPonto") &&
    src.includes("CenaEtapa4") && htmlSemana.includes("EFEITO-PACOTE-ETAPA4-ESPALHADO-20261225-0012"));
  t("etapa4 tecnica: encaixe 500ms overshoot, fio 1 passagem 600ms, capitulo mascara 550ms, selo 500ms",
    htmlSemana.includes(".pr-cena-dia.montar .pr-cena-camada.encaixada{animation:prCenaEncaixa .5s cubic-bezier(.2,1.35,.3,1)") &&
    htmlSemana.includes("animation:prFioLuz .6s ease-out .12s 1 backwards") &&
    htmlSemana.includes(".pr-cena-dia-titulo{animation:prMascaraTitulo .55s") &&
    htmlSemana.includes(".pr-cena-pacote.fechado{animation:prPacoteSelo .5s cubic-bezier(.2,1.5,.3,1)") &&
    !htmlSemana.includes("infinite"));
  t("etapa4 login: relogio tocavel com rotulo, Entrar/Esqueci continuam na tela",
    src.includes('aria-label="Relógio em camadas: toque para separar e juntar"') &&
    src.includes('className="pr-login-topo"') && src.includes(">Esqueci minha senha</button>") &&
    htmlSemana.includes(".pr-login-relogio.separado .camada-1{transform:translate(14px,14px)}"));
  t("etapa4 hoje: camadas abaixo do botao grande e so em dia de trabalho",
    src.indexOf("CamadasHojePonto nomes=") > src.indexOf("Toque e arraste o cartão") &&
    src.includes("expHoje.jornadaMin > 0 && <CamadasHojePonto") &&
    src.includes("✓ Ponto guardado") && src.includes("Guardado no celular"));
  t("etapa4 pedidos/horarios/pagamento: estado real ligado e numeros antes da cena",
    src.includes("resumoPedidosPonto([justificativas, atestados, ferias, ajustes, folgas, compras]") &&
    src.includes("Você pede, o gestor confere e a resposta aparece aqui.") &&
    src.indexOf("Saldo do mês") < src.indexOf('id="horarios"') &&
    src.indexOf("LÍQUIDO A RECEBER") < src.indexOf('id="pagamento"'));
  t("etapa4 mais/gestor: gaveta agrupada, hub/link so gestor (fail-closed)",
    src.includes('user.papel === "gestor" && (') && src.includes("Apps · área do gestor") &&
    src.includes('className={"pr-hub-card"') && src.includes("área do gestor") &&
    src.includes("if (!podeAbrirConteudo(user)) return null;") &&
    src.includes('data-gaveta="mais"') && src.includes(">Meu ponto</div>") && src.includes(">Ajuda</div>") &&
    htmlSemana.includes(".pr-gaveta-corpo>*{animation:prMaisSobe .38s"));
  t("etapa4 semana: camada faltando tracejada + nota, dia com selo e levanta no toque",
    htmlSemana.includes(".pr-cena-camada.estado-alerta{border-style:dashed") &&
    src.includes('className="pr-cena-nota-alerta"') && src.includes("pr-semana-dia-selo") &&
    htmlSemana.includes(".pr-semana-dia.ativo{transform:perspective(700px) translate3d(0,-3px,14px) rotateX(4deg)}"));
  t("etapa4 reduced-motion: fio some, animacoes desligam, separada legivel",
    htmlSemana.includes(".pr-etapa4-fio,.pr-login-relogio-fio{display:none !important}") &&
    htmlSemana.includes(".pr-pacote-sucesso-camada,.pr-pacote-sucesso-selo,.pr-pedido-item,.pr-mais-etapa4>*{animation:none !important}") &&
    htmlSemana.includes(".pr-ponto-card button.pr-hoje-camada.separada{opacity:.85;filter:none}"));
  // ---------- Videoclipe sem bug 3D + gavetas (Cleiton 25/12 00:34/00:36) ----------
  t("videoclipe semana: folga/futuro nao sao 'sem batida', selo tem simbolo",
    m.rotuloDiaSemana({ estado: "folga", quantidade: 0 }) === "folga" &&
    m.rotuloDiaSemana({ estado: "previsto", quantidade: 0 }) === "ainda não" &&
    m.rotuloDiaSemana({ estado: "aguardando", quantidade: 0 }) === "bater hoje" &&
    m.rotuloDiaSemana({ estado: "completo", quantidade: 4 }) === "4 batidas" &&
    m.simboloDiaSemana({ estado: "completo" }) === "✓" &&
    m.simboloDiaSemana({ estado: "folga" }) === "–" &&
    !src.includes(': "sem batida"}'));
  t("videoclipe cena: passo generico sem clamp fixo de 4 etapas",
    m.passoInicialCena({ etapas: [{ estado: "feito" }, { estado: "feito" }, { estado: "feito" }], feitas: 3 }) === 2 &&
    m.textoPassoCena({ etapas: [{ nome: "Você pede" }, { nome: "Gestor confere" }, { nome: "Resposta chega" }] }, 2) === "Passo 3 de 3 — resposta chega" &&
    m.inclinacaoToque(300, 200, 300, 200).luzY === 100);
  t("videoclipe bugs CSS: capitulo dentro, separada legivel, fio atras, camadas alinhadas",
    htmlSemana.includes("PONTO-VIDEOCLIP-SEM-BUG-3D-20261225-0034") &&
    htmlSemana.includes(".pr-cena-dia-palavra{top:12px;right:14px") &&
    htmlSemana.includes(".pr-cena-camada.separada{opacity:.84") &&
    htmlSemana.includes(".pr-etapa4-fio{z-index:0}") &&
    htmlSemana.includes("translateZ(calc(var(--i)*3px))") &&
    !htmlSemana.includes("top:-8px"));
  t("videoclipe CTA: feedback de toque por CSS, sem transform inline nem mouse-only",
    src.includes('className={"pr-cta-bater"') &&
    htmlSemana.includes(".pr-ponto-card button.pr-cta-bater:active:not(:disabled)") &&
    !src.includes("onMouseDown={(e) => !batidaRecente"));
  t("videoclipe tilt: um dedo manda, pointer capture e luz X/Y",
    src.includes("el.dataset.prPointerId") && src.includes("setPointerCapture") &&
    src.includes('el.style.setProperty("--pr-luz-y"') &&
    htmlSemana.includes("var(--pr-luz-y,18%)") && htmlSemana.includes(".pr-ponto-card{user-select:none"));
  t("videoclipe passo nao fica velho: cena/hoje sincronizam com estado real",
    src.includes("assinaturaDia") && src.includes("assinaturaCena") && src.includes("assinaturaHoje") &&
    src.includes("setPasso(passoInicialCena(cenaDiaPonto(dia)))"));
  t("videoclipe login: relogio vivo com marcas/segundos, autofocus so ponteiro fino",
    src.includes("pr-login-relogio-marca") && src.includes("pr-login-relogio-segundo") &&
    src.includes("setInterval(() => setAgora(new Date()), 1000)") &&
    src.includes('window.matchMedia("(pointer: fine) and (hover: hover) and (min-width: 821px)").matches') &&
    src.includes('className="pr-login-titulo"'));
  t("videoclipe corte de aba: mascara 450ms, capitulo trocando, sem transform prendendo fixed",
    src.includes('className="pr-corte-aba"') && src.includes("pr-capitulo-aba") &&
    htmlSemana.includes(".pr-corte-aba{position:relative;animation:prCorteAba .45s") &&
    htmlSemana.includes("@keyframes prCorteAba{from{transform:translate3d(14px,0,0)"));
  t("gavetas: componente acessivel (dialogo, Escape, foco preso e volta, fundo fecha)",
    src.includes("function GavetaPonto") && src.includes('role="dialog" aria-modal="true"') &&
    src.includes('e.key === "Escape"') && src.includes("prenderFocoGaveta") &&
    src.includes("botaoRef.current.focus()") && src.includes("e.target === e.currentTarget") &&
    src.includes("✕ Fechar") && src.includes("← Voltar") && src.includes("ReactDOM.createPortal(painelGaveta, document.body)"));
  t("gavetas: hoje/semana/pedidos/horarios/pagamento com secundario dentro",
    ["semana-dia", "hoje-detalhes", "pedidos-mais", "horarios-mais", "horarios-dias", "pagamento-composicao", "pagamento-detalhes"]
      .every((id) => src.includes('id="' + id + '"')) &&
    src.includes("itens.slice(0, 3)") && src.includes("itens.slice(3)") &&
    src.indexOf('id="horarios-mais"') < src.indexOf("Exportar AFD") &&
    src.indexOf("LÍQUIDO A RECEBER") < src.indexOf('id="pagamento-composicao"') &&
    htmlSemana.includes("GAVETAS-ANTI-POLUICAO-20261225-0036"));
  t("gavetas CSS: baixo no celular, lateral no desktop, safe-area, botoes grandes, reduced-motion parado",
    htmlSemana.includes(".pr-gaveta-painel{position:relative;display:flex;flex-direction:column") &&
    htmlSemana.includes("animation:prGavetaSobe .42s") &&
    htmlSemana.includes("animation:prGavetaLateral .42s") &&
    htmlSemana.includes("env(safe-area-inset-bottom,0px)") &&
    htmlSemana.includes(".pr-gaveta-botao{display:flex;align-items:center;gap:12px;width:100%;min-height:60px") &&
    htmlSemana.includes(".pr-gaveta-item{display:flex;align-items:center;width:100%;min-height:56px") &&
    htmlSemana.includes(".pr-gaveta-fundo,.pr-gaveta-painel,.pr-gaveta-corpo>*,.pr-gaveta-item{animation:none !important}"));
  // ---------- Padrao livro vivo v6 no Ponto (Cleiton 25/12 11:37) ----------
  t("v6 paleta: carvao/marfim/teal nos tokens e laranja oficial so acento",
    src.includes('preto: "#0B100F"') && src.includes('branco: "#F6F1E9"') &&
    src.includes('amarelo: "#E85D1F"') && src.includes("PADRAO-LIVRO-VIVO-V6-APROVADO-20261225-1108") &&
    htmlSemana.includes("PADRAO-LIVRO-VIVO-V6-APROVADO-20261225-1108 aplicado ao Ponto") &&
    htmlSemana.includes("--v6-teal:#006766") && htmlSemana.includes("--v6-laranja:#E85D1F"));
  t("v6 CTA marfim: botao principal claro, texto carvao, filete laranja de 3px (sem bloco laranja)",
    src.includes('background: "linear-gradient(180deg, #FFFDF8, #F6F1E9 55%, #E7DCC8)"') &&
    src.includes('color: "#0B100F"') && src.includes("inset 0 -3px 0 #E85D1F") &&
    !src.includes("#ff7a3c") && !src.includes("linear-gradient(180deg, #ff7a3c"));
  t("v6 cena sem banho laranja e capitulo discreto",
    htmlSemana.includes(".pr-cena-dia{color:#F6F1E9") &&
    htmlSemana.includes("linear-gradient(155deg,#122A26,#0B100F 72%)") &&
    htmlSemana.includes(".pr-cena-dia-palavra{-webkit-text-stroke:1px rgba(246,241,233,.10)}") &&
    htmlSemana.includes(".estado-atual .pr-cena-camada-selo{background:#E85D1F"));
  t("v6 relogio marfim/teal, laranja so nos segundos; anel marfim",
    htmlSemana.includes(".pr-login-relogio-minuto{background:#8FC7B8}") &&
    htmlSemana.includes(".pr-login-relogio-segundo{background:#E85D1F}") &&
    src.includes('conic-gradient(#8FC7B8 ') && !src.includes("conic-gradient(#7FD1C0"));
  t("v6 selo do gestor em fluxo, sem sobrepor o texto do botao Conteudo",
    htmlSemana.includes(".pr-abrir-conteudo-selo{position:static;display:inline-block;align-self:flex-start") &&
    htmlSemana.includes(".pr-abrir-conteudo{padding-right:14px") &&
    htmlSemana.includes(".pr-mobile-mais .pr-abrir-conteudo-mais{padding-right:122px}") &&
    src.includes("if (!podeAbrirConteudo(user)) return null;"));
  t("v6 sem movimento continuo novo e reduced-motion estatico",
    !htmlSemana.includes("linear infinite") && !htmlSemana.includes("ease-in-out infinite") &&
    htmlSemana.includes(".pr-cena-dia,.pr-cena-camada,.pr-ponto-card button.pr-hoje-camada{transition:none !important}"));
}

// ============================================================
secao("Rescisão (RESCISAO-2712: valores conferidos à mão)");
{
  const perto = (a, b) => Math.abs(a - b) < 0.011;
  const R = (adm, fim, motivo, aviso, op, sal = 3000) => m.calcRescisao({ salario: sal, admissao: adm, dependentes: 0 }, fim, motivo, aviso, op);
  const p = R("2026-10-04", "2026-12-04", "pedido_demissao", null);
  t("primeiro ano recebe férias proporcionais (2/12 + 1/3)", p.avosFeriasProp === 2 && perto(p.verbas.feriasProp, 500) && perto(p.verbas.tercoFeriasProp, 166.67));
  t("13º conta da admissão, não de janeiro (out e nov = 2/12)", p.avosDecimo === 2 && perto(p.verbas.decimoProp, 500), String(p.avosDecimo));
  t("saldo de 4 dias", perto(p.verbas.saldoSalario, 400));
  t("prazo de pagamento: 10 dias", p.pagarAte === "2026-12-14");
  t("dia 31 não paga 31/30", perto(R("2025-01-01", "2026-12-31", "pedido_demissao").verbas.saldoSalario, 3000));
  t("fevereiro inteiro paga o salário inteiro", perto(R("2025-01-01", "2026-02-28", "pedido_demissao").verbas.saldoSalario, 3000));
  t("admitido no dia 1º e saiu no fim do mesmo mês: salário inteiro", perto(R("2026-07-01", "2026-07-31", "pedido_demissao").verbas.saldoSalario, 3000));
  t("14 dias não viram mês; 15 dias viram", m.avosFerias(new Date(2026, 0, 10), new Date(2026, 1, 23)) === 1 && m.avosFerias(new Date(2026, 0, 10), new Date(2026, 1, 24)) === 2);
  const s = R("2024-03-10", "2026-06-20", "dispensa_sem_justa_causa", "indenizado");
  t("aviso: 2 anos completos = 36 dias", s.diasAviso === 36 && perto(s.verbas.valorAviso, 3600));
  t("aviso indenizado empurra o 13º (até 26/07 = 7/12)", s.avosDecimo === 7 && perto(s.verbas.decimoProp, 1750), String(s.avosDecimo));
  t("aviso indenizado empurra as férias (10/03 a 26/07 = 5/12)", s.avosFeriasProp === 5, String(s.avosFeriasProp));
  t("multa do FGTS é 40% do FGTS estimado, não 100%", perto(s.verbas.multaFgts, m.r2(s.verbas.fgtsEstimado * 0.4)));
  t("multa do FGTS fica fora do valor pago na mão", perto(s.totalProventos, m.r2(2000 + 3600 + 1750 + s.verbas.feriasProp + s.verbas.tercoFeriasProp)));
  t("INSS do 13º é separado do salário", perto(s.verbas.inssRescisao, m.r2(m.calcINSS(2000) + m.calcINSS(1750))));
  const a = R("2024-03-10", "2026-06-20", "acordo_484a", "indenizado");
  t("acordo: aviso pela metade e multa de 20%", perto(a.verbas.valorAviso, 1800) && perto(a.verbas.multaFgts, m.r2(a.verbas.fgtsEstimado * 0.2)));
  const j = R("2024-03-10", "2026-06-20", "dispensa_com_justa_causa", null, { diasFeriasVencidas: 30 });
  t("justa causa: sem 13º e sem férias proporcionais, mas paga as vencidas + 1/3", j.verbas.decimoProp === 0 && j.verbas.feriasProp === 0 && perto(j.verbas.feriasVencidas, 3000) && perto(j.verbas.tercoFeriasVencidas, 1000));
  t("férias vencidas não passam dos períodos completos", R("2026-10-04", "2026-12-04", "pedido_demissao", null, { diasFeriasVencidas: 30 }).verbas.feriasVencidas === 0);
  const d = R("2025-01-01", "2026-12-20", "pedido_demissao", null, { decimoJaPago: 3000 });
  t("13º já pago no ano é descontado, nunca além do devido", perto(d.verbas.descDecimoPago, 3000) && R("2025-01-01", "2026-06-20", "pedido_demissao", null, { decimoJaPago: 9999 }).verbas.descDecimoPago === 1500);
  let erro = ""; try { R("2026-10-04", "2026-09-01", "pedido_demissao"); } catch (e) { erro = e.message; }
  t("desligamento antes da admissão é recusado", /anterior/.test(erro));
  let erro2 = ""; try { R(null, "2026-09-01", "pedido_demissao"); } catch (e) { erro2 = e.message; }
  t("sem admissão no cadastro: pede para preencher", /admiss/.test(erro2));
}

// ============================================================
secao("Tabelas de imposto: desconto simplificado e virada de ano");
t("IRRF usa a dedução mais favorável (simplificada 607,20)", Math.abs(m.deducaoIRRF(500, 0) - 607.2) < 0.001 && Math.abs(m.deducaoIRRF(988.09, 1) - 1177.68) < 0.001);
t("logo acima de 5.000 o imposto começa perto de zero", m.calcIRRF(5000.01, m.calcINSS(5000.01), 0) < 0.02);
t("dezembro/2026 sem aviso; janeiro/2027 avisa tabela antiga", m.avisoTabelaVencida("2026-12") === null && /2027/.test(m.avisoTabelaVencida("2027-01") || ""));
{
  const fonte = readFileSync("ponto-renovar.jsx", "utf8"), pagina = readFileSync("index.html", "utf8");
  t("ao entrar, a tela comeca do topo", fonte.includes("window.scrollTo(0, 0)"));
  // LETRA-MINIMA-2712 (subiu para 12 em 31/12): nada na tela com letra menor que 12 (dono pediu leitura facil)
  const css = pagina.slice(0, pagina.indexOf("__APP_INICIO__"));
  t("nenhuma letra menor que 12 nas telas", !/font-size:\s*(?:[1-9]|10|11)(?:\.\d+)?px/.test(css) && !/fontSize: (?:[1-9]|10|11)(?:\.\d+)?(?![\d.])/.test(fonte));
  t("pessoas e pedidos do painel nao espremem o texto no celular", (fonte.match(/className="pr-linha-quebra" style=\{\{ display: "flex", flexWrap: "wrap"/g) || []).length === 3 && pagina.includes(".pr-linha-quebra>:first-child{min-width:0;flex:1 1 240px}"));
  const cartao = (pagina.match(/\.pr-login-card\{[^}]*\}/) || [""])[0].replace(/\/\*[\s\S]*?\*\//g, "");
  t("cartao da entrada sem 3D que rouba o clique do Entrar", cartao.length > 20 && !cartao.includes("preserve-3d") && !/\.pr-login-card:focus-within\{transform:persp/.test(pagina));
}

// ============================================================
secao("Trava do ponto no banco (TRAVA-PONTO-NO-BANCO-3112)");
{
  // Confere o texto do SQL; o teste de verdade (Postgres em memoria) e o tools/testar-trava-ponto.mjs.
  const tudo = leia('supabase/migrations/20261231120000_trava_ponto.sql');
  const [regras, volta = ""] = tudo.split("---------- COMO VOLTAR ----------");
  t("lembrete do dono no SQL", regras.includes("TRAVA-PONTO-NO-BANCO-3112, pedido do dono, NAO DESFAZER sem perguntar"));
  t("registro de ponto: trava antes de criar e de alterar", /before insert or update on public\.registros_ponto/.test(regras));
  t("registro de ponto: so saida automatica pendente muda", regras.includes("not (old.saida_automatica and not old.saida_confirmada)"));
  t("registro de ponto: pessoa e dia nao trocam", regras.includes("new.usuario_id is distinct from old.usuario_id or new.data is distinct from old.data"));
  t("registro de ponto: politica com WITH CHECK", /alter policy registros_update[\s\S]*?with check \(usuario_id = \(select auth\.uid\(\)\)\)/.test(regras));
  t("gestor, servico e rotinas do banco seguem livres", regras.includes("current_user not in ('authenticated', 'anon')") && regras.includes("if public.is_gestor() then return new; end if;"));
  t("alteracao do gestor no ponto vai para a auditoria", regras.includes("insert into public.auditoria (usuario_id, acao, detalhe)"));
  for (const tab of ["ferias", "solicitacoes_folga", "atestados"])
    t(`pedido de ${tab} nasce pendente`, new RegExp(`before insert on public\\.${tab}\\s+for each row execute function public\\.trava_pedido_pendente`).test(regras));
  t("pedido: recusa status e decisao preenchidos", ["'pendente'", "decidido_por", "decidido_em"].every((x) => regras.includes(x)));
  t("traz o caminho de volta", volta.includes("drop trigger if exists trg_trava_registro_ponto") && volta.includes("create policy registros_update"));
  t("app so grava em registros_ponto pelos dois caminhos liberados", (src.match(/sbUpdate\(sessao\.token, "registros_ponto"/g) || []).length === 2 && !/sb(Insert|Upsert)\([^,]+, "registros_ponto"/.test(src));
}

console.log(`\n${"═".repeat(62)}`);
console.log(falhas.length === 0
  ? `✅ TUDO CERTO — ${ok} testes passaram. Pode publicar.`
  : `❌ ${falhas.length} FALHA(S) de ${ok + falhas.length} testes — NÃO publique:\n   - ${falhas.join("\n   - ")}`);
console.log("═".repeat(62));
process.exit(falhas.length ? 1 : 0);
