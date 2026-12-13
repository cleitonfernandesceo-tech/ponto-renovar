/* =========================================================================
   PONTO RENOVAR - vigia mensal das leis e da convenção
   Roda todo dia 1 do mês, às 9h, pelo GitHub Actions (.github/workflows/vigia-leis.yml).
   Lê as fontes oficiais, guarda o que viu (branch "vigia-estado") e, quando
   aparece algo novo, abre um aviso (issue) no GitHub para o gestor.
   NUNCA muda a tabela do app sozinho: a mudança vira um PR em rascunho e só
   vai ao ar com o "pode" do dono.
   Uso: node tools/vigia-leis.mjs <estado.json> [--teste]
   ========================================================================= */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

export const FONTES = [
  /* O Planalto recusa leitura vinda dos servidores do GitHub (fora do Brasil). A Câmara tem dados
     abertos que respondem de qualquer lugar e mostram os projetos sobre a jornada (PEC, PLP, PL). */
  { id: "camara-jornada", nome: "Projetos sobre a jornada de trabalho na Câmara",
    url: "https://dadosabertos.camara.leg.br/api/v2/proposicoes?keywords=jornada%20de%20trabalho&ordem=DESC&ordenarPor=id&itens=30", tipo: "camara" },
  /* A loja é comércio de BH: valem as convenções com a Fecomércio e com o Sindilojas. */
  { id: "sindicato-fecomercio", nome: "Convenção Fecomércio x Comerciários de BH",
    url: "https://comerciariosbh.org.br/bh-fecomercio-mg/", tipo: "pdfs" },
  { id: "sindicato-sindilojas", nome: "Convenção Sindilojas x Comerciários de BH",
    url: "https://comerciariosbh.org.br/bh-sindilojas-bh/", tipo: "pdfs" },
];

/* Só interessa o que mexe em jornada, descanso ou na escala de quem trabalha. */
export const PALAVRAS = /jornada|dura[cç][aã]o do trabalho|6x1|escala|repouso|descanso semanal|horas? extras?|consolida[cç][aã]o das leis do trabalho|CLT|microempresa|empresa de pequeno porte/i;
const PDF_CCT = /conven|cct|aditivo|acordo coletivo/i;

export const semTags = (html) => html
  .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
  .replace(/<br\s*\/?>|<\/(p|tr|li|div|td|h\d)>/gi, "\n")
  .replace(/<[^>]+>/g, " ")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);

/* Lista de leis/emendas: cada linha relevante vira um item. */
export const itensDe = (html) => [...new Set(semTags(html).filter((l) => l.length > 20 && PALAVRAS.test(l)).map((l) => l.slice(0, 300)))];

/* Página do sindicato: cada PDF de convenção ou aditivo vira um item. */
export const pdfsDe = (html, base) => {
  const out = new Set();
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+\.pdf)["']/gi)) {
    let u = m[1];
    try { u = new URL(u, base).href; } catch (e) { continue; }
    if (PDF_CCT.test(decodeURIComponent(u))) out.add(u);
  }
  return [...out];
};

/* Dados abertos da Câmara: cada proposição vira "PEC 8/2025: ementa". */
export const camaraDe = (txt) => {
  try {
    return (JSON.parse(txt).dados || []).map((p) => (p.siglaTipo + " " + p.numero + "/" + p.ano + ": " + String(p.ementa || "").replace(/\s+/g, " ").slice(0, 200)));
  } catch (e) { return []; }
};

export const novidades = (antes, agora) => agora.filter((x) => !antes.includes(x));

export function compara(estado, lidas) {
  const achados = [];
  const novo = {}; // só as fontes atuais; fonte fora do ar mantém o que já tinha
  for (const f of FONTES) {
    const r = lidas[f.id];
    if (!r || r.erro) { achados.push({ fonte: f, erro: r ? r.erro : "não lida" }); if (estado[f.id]) novo[f.id] = estado[f.id]; continue; }
    const itens = f.tipo === "pdfs" ? pdfsDe(r.html, f.url) : f.tipo === "camara" ? camaraDe(r.html) : itensDe(r.html);
    const antes = estado[f.id];
    novo[f.id] = itens;
    if (!antes) continue; // primeira leitura: só guarda
    const n = novidades(antes, itens);
    if (n.length) achados.push({ fonte: f, novos: n });
  }
  return { novo, achados };
}

export function textoDoAviso(achados, hoje) {
  const novos = achados.filter((a) => a.novos);
  const erros = achados.filter((a) => a.erro);
  const linhas = ["O vigia mensal do Ponto Renovar achou novidade nas fontes da lei ou da convenção em " + hoje + ".", ""];
  for (const a of novos) {
    linhas.push("### " + a.fonte.nome, "Fonte: " + a.fonte.url, "");
    for (const n of a.novos.slice(0, 15)) linhas.push("- " + n);
    linhas.push("");
  }
  if (erros.length) {
    linhas.push("Não consegui ler: " + erros.map((e) => e.fonte.nome + " (" + e.erro + ")").join("; "), "");
  }
  linhas.push("Próximo passo: conferir se a novidade muda jornada, limite diário ou descanso. Se mudar, a atualização das tabelas LEI_JORNADA e CONVENCAO_COLETIVA vem em um PR em rascunho, e só vai ao ar com o \"pode\" do dono.",
    "", "Isto é um aviso automático, não é orientação jurídica: o contador confirma.");
  return linhas.join("\n");
}

async function ler(url) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "ponto-renovar-vigia/1.0", Accept: "application/json, text/html" }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) return { erro: "HTTP " + r.status };
    return { html: await r.text() };
  } catch (e) { return { erro: String(e.message || e).slice(0, 80) }; }
}

async function principal() {
  const [arq, flag] = process.argv.slice(2);
  if (flag === "--teste") return autoTeste();
  const estado = arq && existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : {};
  const lidas = {};
  for (const f of FONTES) lidas[f.id] = await ler(f.url);
  const { novo, achados } = compara(estado.fontes || {}, lidas);
  const hoje = new Date().toISOString().slice(0, 10);
  writeFileSync(arq, JSON.stringify({ atualizado_em: hoje, fontes: novo }, null, 2) + "\n");
  const temNovo = achados.some((a) => a.novos);
  const tudoFalhou = achados.filter((a) => a.erro).length === FONTES.length;
  if (temNovo || tudoFalhou) writeFileSync("vigia-aviso.md", textoDoAviso(achados, hoje));
  console.log(JSON.stringify({ novidades: achados.filter((a) => a.novos).map((a) => a.fonte.id), erros: achados.filter((a) => a.erro).map((a) => a.fonte.id + ": " + a.erro), itens: Object.fromEntries(Object.entries(novo).map(([k, v]) => [k, v.length])) }));
}

function autoTeste() {
  let ok = 0, falhas = 0;
  const t = (n, c) => { if (c) ok++; else { falhas++; console.log("FALHOU: " + n); } };
  const emc1 = "<table><tr><td>Emenda Constitucional nº 141, de 2026</td><td>Altera o art. 7º para reduzir a jornada de trabalho</td></tr><tr><td>Emenda nº 140</td><td>Trata de precatórios</td></tr></table>";
  const emc2 = emc1.replace("</table>", "<tr><td>Emenda Constitucional nº 143, de 2027</td><td>Altera a duração do trabalho e o repouso semanal</td></tr></table>");
  t("lista só itens de jornada", itensDe(emc1).length === 1);
  const sind1 = '<a href="/fotos/x_CCT-2026-2027.pdf">CCT</a><a href="/fotos/edital.pdf">edital</a>';
  const sind2 = sind1 + '<a href="/fotos/y_TERMO-ADITIVO-2027.pdf">aditivo</a>';
  t("acha PDFs de convenção e ignora o resto", pdfsDe(sind1, "https://comerciariosbh.org.br/").length === 1);
  const cam1 = JSON.stringify({ dados: [{ siglaTipo: "PLP", numero: 25, ano: 2026, ementa: "Regula a jornada nas microempresas" }] });
  const cam2 = JSON.stringify({ dados: [{ siglaTipo: "PL", numero: 9, ano: 2027, ementa: "Altera a CLT" }, JSON.parse(cam1).dados[0]] });
  t("lê a lista da Câmara", camaraDe(cam1)[0] === "PLP 25/2026: Regula a jornada nas microempresas" && camaraDe("lixo").length === 0);
  const l1 = { "camara-jornada": { html: cam1 }, "sindicato-fecomercio": { html: sind1 }, "sindicato-sindilojas": { html: "" } };
  const r1 = compara({}, l1);
  t("primeira leitura não avisa", r1.achados.length === 0);
  const r2 = compara(r1.novo, { "camara-jornada": { html: cam2 }, "sindicato-fecomercio": { html: sind2 }, "sindicato-sindilojas": { html: "" } });
  t("avisa projeto novo e aditivo novo", r2.achados.length === 2 && r2.achados.every((a) => a.novos.length === 1));
  t("aviso explica o próximo passo e o pode", textoDoAviso(r2.achados, "2027-01-04").includes("\"pode\" do dono"));
  const r3 = compara(r1.novo, { "camara-jornada": { erro: "HTTP 503" }, "sindicato-fecomercio": { html: sind1 }, "sindicato-sindilojas": { html: "" } });
  t("fonte fora do ar vira erro e mantém o estado", r3.achados[0].erro === "HTTP 503" && r3.novo["camara-jornada"].length === 1);
  t("lista de lei em HTML continua funcionando", itensDe(emc2).length === 2);
  console.log(falhas ? falhas + " falha(s)" : "vigia: " + ok + " testes ok");
  if (falhas) process.exit(1);
}

if (import.meta.url === "file://" + process.argv[1]) principal();
