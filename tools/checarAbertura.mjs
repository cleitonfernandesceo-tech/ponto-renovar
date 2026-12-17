// Teste da abertura animada (abertura-do-app.js) sem navegador: roda o arquivo numa
// pagina de mentira e confere o comportamento combinado com o Cleiton:
// aparece uma vez por sessao, some sozinha, some no toque, respeita "menos movimento"
// e nunca aparece nas telas que o cliente abre (quando o app tem essas telas).
import { readFileSync } from "node:fs";
import vm from "node:vm";

function paginaDeMentira({ url = "https://app.exemplo/", menosMovimento = false, semSessao = false, sessao } = {}) {
  const u = new URL(url);
  const timers = [];
  const ouvintesDoc = {};
  const no = (tag) => ({
    tag, className: "", innerHTML: "", textContent: "", attrs: {}, filhos: [], parentNode: null, ouvintes: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    appendChild(f) { this.filhos.push(f); f.parentNode = this; return f; },
    removeChild(f) { this.filhos = this.filhos.filter((x) => x !== f); f.parentNode = null; return f; },
    addEventListener(t, fn) { (this.ouvintes[t] ||= []).push(fn); },
  });
  const head = no("head"), body = no("body"), html = no("html");
  const guardado = sessao || new Map();
  const window = {
    location: { href: u.href, pathname: u.pathname, search: u.search },
    sessionStorage: semSessao
      ? { getItem() { throw new Error("bloqueado"); }, setItem() { throw new Error("bloqueado"); } }
      : { getItem: (k) => (guardado.has(k) ? guardado.get(k) : null), setItem: (k, v) => guardado.set(k, String(v)) },
    matchMedia: (q) => ({ matches: menosMovimento && /reduce/.test(q) }),
  };
  const document = {
    head, body, documentElement: html,
    createElement: no,
    addEventListener(t, fn) { (ouvintesDoc[t] ||= []).push(fn); },
    removeEventListener(t, fn) { ouvintesDoc[t] = (ouvintesDoc[t] || []).filter((x) => x !== fn); },
  };
  const setTimeout = (fn, ms) => { const t = { fn, ms, feito: false }; timers.push(t); return t; };
  const clearTimeout = (t) => { if (t) t.feito = true; };
  const correTimers = () => { let t; while ((t = timers.find((x) => !x.feito))) { t.feito = true; t.fn(); } };
  return { window, document, setTimeout, clearTimeout, head, body, timers, correTimers, ouvintesDoc, sessao: guardado };
}

function roda(codigo, pagina) {
  const ctx = { window: pagina.window, document: pagina.document, setTimeout: pagina.setTimeout, clearTimeout: pagina.clearTimeout };
  vm.runInNewContext(codigo, ctx);
}

/** Devolve a lista de checagens: [{ nome, ok, detalhe }]. */
export function checarAbertura(caminho, { telasDoCliente = [], telasDaEquipe = ["https://app.exemplo/"] } = {}) {
  const codigo = readFileSync(caminho, "utf8");
  const res = [];
  const confere = (nome, ok, detalhe = "") => res.push({ nome, ok: !!ok, detalhe });
  const abertura = (p) => p.body.filhos.find((f) => /(^| )ab( |$)/.test(f.className));

  for (const url of telasDaEquipe) {
    const p = paginaDeMentira({ url });
    roda(codigo, p);
    const a = abertura(p);
    confere(`aparece na primeira abertura (${url})`, a, "esperado: a abertura na tela; veio: nada");
    if (!a) continue;
    confere("tem o botao Pular", /class="ab-pular"[^>]*>Pular</.test(a.innerHTML), "esperado: botao Pular");
    confere("o estilo entra junto", p.head.filhos.some((f) => /\.ab\{/.test(f.textContent)), "esperado: um <style> com .ab");
    const relogio = p.timers.find((t) => !t.feito);
    confere("dura no maximo 2,5 s", relogio && relogio.ms >= 1500 && relogio.ms <= 2500, `veio: ${relogio && relogio.ms} ms`);
    p.correTimers();
    confere("some sozinha e limpa o estilo", !abertura(p) && !p.head.filhos.length, "esperado: nada sobrando na pagina");

    const p2 = paginaDeMentira({ url, sessao: p.sessao });
    roda(codigo, p2);
    confere("nao repete na mesma sessao", !abertura(p2), "esperado: nada na segunda vez");

    const p3 = paginaDeMentira({ url });
    roda(codigo, p3);
    const a3 = abertura(p3);
    a3.ouvintes.click[0]();
    confere("um toque encerra", /ab-sai/.test(a3.className), `veio: ${a3.className}`);
    p3.correTimers();
    confere("depois do toque some de vez", !abertura(p3), "esperado: nada sobrando");

    const p4 = paginaDeMentira({ url });
    roda(codigo, p4);
    p4.ouvintesDoc.keydown[0]({ key: "Escape" });
    p4.correTimers();
    confere("a tecla Esc encerra", !abertura(p4), "esperado: nada sobrando");

    const p5 = paginaDeMentira({ url, menosMovimento: true });
    roda(codigo, p5);
    const r5 = p5.timers.find((t) => !t.feito);
    confere("com menos movimento fica so meio segundo", r5 && r5.ms === 500, `veio: ${r5 && r5.ms} ms`);
    confere("o estilo tem o bloco de menos movimento", /prefers-reduced-motion:reduce/.test(p5.head.filhos[0].textContent), "esperado: bloco reduce");

    const p6 = paginaDeMentira({ url, semSessao: true });
    roda(codigo, p6);
    confere("sem memoria da sessao nao mostra (para nao repetir)", !abertura(p6), "esperado: nada");
  }
  for (const url of telasDoCliente) {
    const p = paginaDeMentira({ url });
    roda(codigo, p);
    confere(`nao aparece para o cliente (${url})`, !abertura(p), "esperado: nada na tela do cliente");
  }
  return res;
}
