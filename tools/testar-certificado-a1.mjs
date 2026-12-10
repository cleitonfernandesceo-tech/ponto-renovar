// Teste do checar-certificado-a1.mjs com certificados FALSOS (autoassinados) criados na hora.
// Nao usa o certificado real nem a senha real. Uso: node tools/testar-certificado-a1.mjs
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const checador = join(aqui, "checar-certificado-a1.mjs");
const dir = mkdtempSync(join(tmpdir(), "teste-a1-"));
const SENHA = "teste123";
let ok = 0, falhas = 0;

function ossl(args) {
  const r = spawnSync("openssl", args, { encoding: "utf8", env: { ...process.env, TSENHA: SENHA } });
  if (r.status !== 0) throw new Error("openssl falhou: " + args.join(" ") + "\n" + r.stderr);
}

function criarPfx(nome, subj, extra = []) {
  const k = join(dir, nome + ".key"), c = join(dir, nome + ".crt"), p = join(dir, nome + ".pfx");
  ossl(["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", k, "-out", c, "-subj", subj, ...extra]);
  ossl(["pkcs12", "-export", "-inkey", k, "-in", c, "-out", p, "-passout", "env:TSENHA"]);
  return p;
}

function checar(pfx, senha, extraArgs = []) {
  const env = { ...process.env, PFX_SENHA: senha };
  const r = spawnSync(process.execPath, [checador, "--pfx", pfx, "--json", ...extraArgs], { encoding: "utf8", env });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch {}
  return { codigo: r.status, json };
}

function esperar(nome, cond, info) {
  if (cond) { ok++; console.log("OK   " + nome); }
  else { falhas++; console.log("FALHA " + nome + " -> " + JSON.stringify(info)); }
}

try {
  const bom = criarPfx("bom", "/CN=EMPRESA TESTE:12345678000199/O=ICP-Brasil", ["-days", "365"]);
  const semIcp = criarPfx("semicp", "/CN=EMPRESA TESTE:12345678000199/O=Outra", ["-days", "365"]);
  const vencido = criarPfx("vencido", "/CN=EMPRESA TESTE:12345678000199/O=ICP-Brasil",
    ["-not_before", "20190101000000Z", "-not_after", "20200101000000Z"]);

  let r = checar(bom, SENHA);
  esperar("certificado bom -> 0", r.codigo === 0 && r.json?.ok === true, r);
  esperar("le o CNPJ", r.json?.cnpj === "12345678000199", r.json);
  esperar("tem chave privada", r.json?.temChave === true, r.json);
  esperar("dias restantes > 300", r.json?.diasRestantes > 300, r.json);

  r = checar(bom, SENHA, ["--cnpj", "12345678000199"]);
  esperar("CNPJ igual -> 0", r.codigo === 0, r);
  r = checar(bom, SENHA, ["--cnpj", "11111111000111"]);
  esperar("CNPJ diferente -> 9", r.codigo === 9, r);
  r = checar(bom, SENHA, ["--cnpj", "123"]);
  esperar("CNPJ invalido -> 2", r.codigo === 2, r);
  r = checar(semIcp, SENHA);
  esperar("sem ICP-Brasil -> 8", r.codigo === 8, r);
  r = checar(vencido, SENHA);
  esperar("vencido -> 7", r.codigo === 7, r);
  r = checar(bom, "senhaerrada");
  esperar("senha errada -> 4", r.codigo === 4, r);
  r = checar(join(dir, "nao-existe.pfx"), SENHA);
  esperar("arquivo ausente -> 3", r.codigo === 3, r);
  // a senha nunca pode aparecer na saida
  const bruto = spawnSync(process.execPath, [checador, "--pfx", bom], { encoding: "utf8", env: { ...process.env, PFX_SENHA: SENHA } });
  esperar("senha nao aparece na saida", !(bruto.stdout + bruto.stderr).includes(SENHA), "vazou");
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${ok} ok, ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
