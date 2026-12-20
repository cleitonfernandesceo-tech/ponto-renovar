#!/usr/bin/env node
/**
 * Confere o certificado e-CNPJ A1 (.pfx) ANTES de usar (eSocial e assinatura do AFD/AEJ da Portaria 671).
 * Mostra: validade (e quantos dias faltam), se é ICP-Brasil, o CNPJ do certificado e se a chave privada está dentro.
 *
 * Uso:   node tools/checar-certificado-a1.mjs [--pfx caminho.pfx] [--cnpj 00000000000000] [--json]
 * Padrão do .pfx:   C:/renovar/cofre/ecnpj.pfx      (ou a variável PONTO_PFX)
 * Senha do .pfx:    variável PFX_SENHA, ou o arquivo C:/renovar/cofre/ecnpj-senha.txt (uma linha).
 * A senha nunca aparece na tela nem em log: vai para o OpenSSL por variável de ambiente (-passin env:).
 *
 * Saída (código): 0 tudo certo | 2 uso errado | 3 falta .pfx ou senha | 4 .pfx não abre (senha errada/arquivo ruim)
 *                 7 vencido ou ainda não válido | 8 não é ICP-Brasil | 9 CNPJ diferente do --cnpj | 10 sem chave privada
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const opc = (nome) => { const i = args.indexOf(nome); return i >= 0 ? args[i + 1] : null; };
const comJson = args.includes("--json");
if (args.includes("--help") || args.includes("-h")) { console.log("Uso: node tools/checar-certificado-a1.mjs [--pfx caminho.pfx] [--cnpj 14 dígitos] [--json]"); process.exit(2); }
const cnpjEsperado = (opc("--cnpj") || "").replace(/\D/g, "") || null;
if (cnpjEsperado && cnpjEsperado.length !== 14) { console.error("--cnpj precisa ter 14 dígitos."); process.exit(2); }
// barras normais: "\r" em string JS vira retorno de carro (mesmo bug corrigido no assinar-afd-aej.mjs, 10/12/2026)
const pfx = resolve(opc("--pfx") || process.env.PONTO_PFX || "C:/renovar/cofre/ecnpj.pfx");

function sair(codigo, msg, dados = {}) {
  if (comJson) console.log(JSON.stringify({ ok: codigo === 0, codigo, mensagem: msg, ...dados }));
  else console.log((codigo === 0 ? "✅ " : "❌ ") + msg);
  process.exit(codigo);
}

if (!existsSync(pfx)) sair(3, "Certificado não encontrado: " + pfx + " (coloque o .pfx do e-CNPJ A1 no cofre).");
let senha = process.env.PFX_SENHA;
if (!senha) {
  const arqSenha = "C:/renovar/cofre/ecnpj-senha.txt";
  if (existsSync(arqSenha)) senha = readFileSync(arqSenha, "utf8").replace(/[\r\n]+$/, "");
}
if (!senha) sair(3, "Falta a senha do .pfx: defina PFX_SENHA ou grave C:/renovar/cofre/ecnpj-senha.txt (uma linha).");

const openssl = (a, extraEnv = {}) =>
  spawnSync("openssl", a, { encoding: "utf8", env: { ...process.env, ...extraEnv }, windowsHide: true });

const tmp = mkdtempSync(join(tmpdir(), "checa-a1-"));
let info;
try {
  const certPem = join(tmp, "c.pem"), chavePem = join(tmp, "k.pem");
  const abrir = (extra, saida) => {
    const base = ["pkcs12", "-in", pfx, "-passin", "env:PFX_SENHA", ...extra, "-out", saida];
    let r = openssl(base, { PFX_SENHA: senha });
    if (r.status !== 0) r = openssl(["pkcs12", "-legacy", ...base.slice(1)], { PFX_SENHA: senha }); // .pfx antigos (RC2/3DES)
    return r.status === 0;
  };
  if (!abrir(["-nokeys", "-clcerts"], certPem)) sair(4, "Não consegui abrir o .pfx (senha errada ou arquivo inválido).");
  const temChave = abrir(["-nocerts", "-nodes"], chavePem) && /PRIVATE KEY/.test(readFileSync(chavePem, "utf8"));
  try { writeFileSync(chavePem, "apagado"); } catch {}
  const r = openssl(["x509", "-in", certPem, "-noout", "-subject", "-issuer", "-startdate", "-enddate", "-text", "-nameopt", "utf8,sep_comma_plus"]);
  if (r.status !== 0) sair(4, "O .pfx abriu, mas o certificado dentro dele não pôde ser lido.");
  const t = r.stdout;
  const linha = (rot) => ((t.match(new RegExp("^" + rot + "=\\s*(.*)$", "m")) || [])[1] || "").trim();
  const subject = linha("subject"), issuer = linha("issuer");
  const inicio = new Date(linha("notBefore")), fim = new Date(linha("notAfter"));
  // CNPJ: no CN ("RAZAO SOCIAL:14 dígitos") ou no campo ICP-Brasil OID 2.16.76.1.3.3 do SAN
  const cnpj = (subject.match(/CN\s*=\s*[^,+]*?:(\d{14})/) || t.match(/2\.16\.76\.1\.3\.3[^\d]*(\d{14})/) || [])[1] || null;
  const diasRestantes = Math.floor((fim - Date.now()) / 86400000);
  info = { arquivo: pfx, titular: subject, emissor: issuer, validoDe: inicio.toISOString().slice(0, 10), validoAte: fim.toISOString().slice(0, 10),
    diasRestantes, icpBrasil: /ICP-Brasil/i.test(issuer), cnpj, temChave };
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

if (!comJson) {
  console.log("Titular:  " + info.titular);
  console.log("Emissor:  " + info.emissor);
  console.log("Validade: " + info.validoDe + " até " + info.validoAte + " (" + info.diasRestantes + " dias)");
  console.log("CNPJ:     " + (info.cnpj || "não encontrado"));
}
if (Date.now() < new Date(info.validoDe).getTime() || info.diasRestantes < 0) sair(7, "Certificado vencido ou ainda não válido.", info);
if (!info.icpBrasil) sair(8, "O emissor não é da ICP-Brasil: o eSocial e a fiscalização não aceitam.", info);
if (cnpjEsperado && info.cnpj !== cnpjEsperado) sair(9, "O CNPJ do certificado (" + info.cnpj + ") é diferente do esperado.", info);
if (!info.temChave) sair(10, "O .pfx não tem a chave privada: não serve para assinar.", info);
sair(0, "Certificado pronto para usar" + (info.diasRestantes < 30 ? " — ATENÇÃO: vence em " + info.diasRestantes + " dias, renove já." : "."), info);
