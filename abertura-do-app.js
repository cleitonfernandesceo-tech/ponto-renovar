/* Abertura do PONTO RENOVAR.
   Abertura animada do app, no mesmo estilo da abertura do Servir Cristo (pedido do Cleiton, 13/12/2026).

   Como funciona, em portugues simples:
   - aparece so na primeira vez que o app abre em cada sessao (fechou o navegador, abre de novo);
   - dura cerca de 1,5 segundo; um toque na tela, o botao "Pular" ou a tecla Esc encerram na hora;
   - quem pediu "menos movimento" no aparelho ve so a marca parada por meio segundo;
   - nao segura o app: ele continua carregando por baixo enquanto a abertura passa;
   - nao baixa nada da internet (a marca e desenhada aqui mesmo), entao nao tem custo nenhum.

   Arquivo gerado pelo mesmo molde nos apps da Renovar. Para mudar so este app, mexa no bloco A abaixo. */
/* efeito 3D cinema - 20/12/2026, pedido do dono (Cleiton), NAO DESFAZER sem perguntar:
   abertura de 1,5 s e com profundidade sutil (so transform/opacity). */
(function () {
  var A = {
    chave: "abertura-ponto-renovar",
    pularSe: null,
    nome: "PONTO RENOVAR",
    lema: "Registro de jornada",
    fonte: "'Oswald',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif",
    fundo: "radial-gradient(700px 500px at 50% 42%,#0f2f33 0%,#04181a 55%,#020c0d 100%)",
    poeira: "radial-gradient(1px 1px at 20% 30%, #fff, transparent),radial-gradient(1px 1px at 70% 20%, #fff, transparent),radial-gradient(1.6px 1.6px at 40% 70%, #FFB27A, transparent),radial-gradient(1px 1px at 85% 65%, #fff, transparent),radial-gradient(1px 1px at 10% 85%, #cfe0ff, transparent),radial-gradient(1.2px 1.2px at 55% 45%, #fff, transparent),radial-gradient(1px 1px at 30% 55%, #cfe0ff, transparent),radial-gradient(1.4px 1.4px at 65% 85%, #FFB27A, transparent)",
    brilho: "rgba(255,90,31,.35)",
    corNome: "linear-gradient(90deg,#ff5a1f,#FFB27A 45%,#e8f4f4 70%)",
    corLema: "#bfe3e3",
    tamanho: 130,
    marca: "<svg class=\"ab-marca\" viewBox=\"0 0 120 120\" role=\"img\" aria-label=\"Ponto Renovar\"><circle class=\"ab-traco\" pathLength=\"1\" cx=\"60\" cy=\"60\" r=\"44\" fill=\"none\" stroke=\"#ff5a1f\" stroke-width=\"8\" transform=\"rotate(-90 60 60)\" style=\"--d:.6s;--t:.05s\"/><path class=\"ab-traco\" pathLength=\"1\" d=\"M60 60V30\" stroke=\"#e8f4f4\" stroke-width=\"8\" stroke-linecap=\"round\" style=\"--d:.3s;--t:.4s\"/><path class=\"ab-minutos\" d=\"M60 60L83 71\" stroke=\"#e8f4f4\" stroke-width=\"8\" stroke-linecap=\"round\"/><circle class=\"ab-centro-relogio\" cx=\"60\" cy=\"60\" r=\"7\" fill=\"#ff5a1f\"/></svg>",
    cssProprio: ".ab-minutos{opacity:0;transform-box:view-box;transform-origin:60px 60px;animation:ab-volta .65s cubic-bezier(.3,0,.2,1) .45s forwards}@keyframes ab-volta{0%{opacity:0;transform:rotate(-360deg)}15%{opacity:1}100%{opacity:1;transform:rotate(0)}}.ab-centro-relogio{opacity:0;transform-box:fill-box;transform-origin:center;animation:ab-acende .3s cubic-bezier(.2,.8,.2,1.4) 1.05s forwards}@keyframes ab-acende{from{opacity:0;transform:scale(0)}to{opacity:1;transform:none}}",
    cssParado: ".ab-minutos,.ab-centro-relogio{opacity:1}",
    duracao: 1500
  };

  var w = window, d = document;
  try {
    if (A.pularSe && A.pularSe(w.location)) return;
    if (w.sessionStorage.getItem(A.chave)) return;
    w.sessionStorage.setItem(A.chave, "1");
  } catch {
    return; // sem como lembrar que ja mostrou: melhor nao mostrar do que repetir a cada tela
  }
  var menos = false;
  try { menos = w.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* aparelho antigo: segue com movimento */ }

  var css =
    ".ab{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;cursor:pointer;" +
    "-webkit-tap-highlight-color:transparent;font-family:" + A.fonte + ";background:" + A.fundo + ";transition:opacity .25s ease,transform .25s ease}" +
    ".ab-sai{opacity:0;transform:scale(1.04);pointer-events:none}" +
    ".ab-centro{position:relative;perspective:600px;text-align:center;padding:0 24px}" +
    ".ab-poeira{position:absolute;inset:-50%;opacity:0;pointer-events:none;background-image:" + A.poeira + ";background-size:340px 340px;" +
    "animation:ab-aparece .9s ease .1s 1 forwards}" +
    ".ab-marca{display:block;margin:0 auto;width:" + A.tamanho + "px;max-width:60vw;height:auto;overflow:visible;filter:drop-shadow(0 0 18px " + A.brilho + ");" +
    "animation:ab-entra .7s cubic-bezier(.2,.8,.2,1) both}" +
    ".ab-traco{stroke-dasharray:1;stroke-dashoffset:1;animation:ab-traca var(--d,.8s) cubic-bezier(.6,0,.2,1) var(--t,0s) forwards}" +
    ".ab-surge{opacity:0;animation:ab-aparece var(--d,.6s) ease var(--t,0s) forwards}" +
    ".ab-nome{margin-top:22px;font-weight:700;font-size:clamp(14px,5.2vw,22px);letter-spacing:.32em;padding-left:.32em;white-space:nowrap;opacity:0;" +
    "background:" + A.corNome + ";-webkit-background-clip:text;background-clip:text;color:transparent;" +
    "animation:ab-nome .6s cubic-bezier(.2,.8,.2,1) .6s forwards}" +
    ".ab-lema{margin-top:10px;font-size:14px;color:" + A.corLema + ";opacity:0;animation:ab-aparece .4s ease .9s forwards}" +
    ".ab-pular{position:absolute;right:20px;background:rgba(255,255,255,.08);color:" + A.corLema + ";" +
    "border:1px solid rgba(255,255,255,.14);border-radius:999px;padding:10px 18px;min-height:52px;min-width:76px;bottom:calc(24px + env(safe-area-inset-bottom));font:inherit;font-size:13px;cursor:pointer}" +
    "@keyframes ab-aparece{from{opacity:0}to{opacity:1}}" +
    "@keyframes ab-deriva{from{transform:translate3d(0,0,0)}to{transform:translate3d(-40px,-20px,0)}}" +
    "@keyframes ab-entra{from{transform:perspective(600px) translateZ(-90px) rotateX(14deg);opacity:0}to{transform:none;opacity:1}}" +
    "@keyframes ab-traca{to{stroke-dashoffset:0}}" +
    "@keyframes ab-nome{from{opacity:0;transform:scale(1.12)}to{opacity:1;transform:none}}" +
    A.cssProprio +
    // quem pede menos movimento: tudo ja no lugar, sem animacao nenhuma
    "@media (prefers-reduced-motion:reduce){.ab,.ab *{animation:none!important;transition:none!important}" +
    ".ab-traco{stroke-dashoffset:0}.ab-surge,.ab-nome,.ab-lema,.ab-poeira,.ab-marca{opacity:1}" + A.cssParado + "}" +
    "@media print{.ab{display:none}}";

  var raiz = d.createElement("div");
  raiz.className = "ab";
  raiz.setAttribute("role", "dialog");
  raiz.setAttribute("aria-label", "Abertura do Ponto Renovar");
  raiz.innerHTML =
    '<div class="ab-poeira" aria-hidden="true"></div>' +
    '<div class="ab-centro">' + A.marca +
    '<div class="ab-nome">' + A.nome + "</div>" +
    '<div class="ab-lema">' + A.lema + "</div></div>" +
    '<button type="button" class="ab-pular">Pular</button>';
  var estilo = d.createElement("style");
  estilo.textContent = css;
  (d.head || d.documentElement).appendChild(estilo);
  (d.body || d.documentElement).appendChild(raiz);

  var saiu = false;
  var relogio;
  function tecla(e) { if (e.key === "Escape") fim(); }
  function fim() {
    if (saiu) return;
    saiu = true;
    clearTimeout(relogio);
    d.removeEventListener("keydown", tecla);
    raiz.className = "ab ab-sai";
    setTimeout(function () {
      if (raiz.parentNode) raiz.parentNode.removeChild(raiz);
      if (estilo.parentNode) estilo.parentNode.removeChild(estilo);
    }, menos ? 0 : 250);
  }
  raiz.addEventListener("click", fim);
  d.addEventListener("keydown", tecla);
  relogio = setTimeout(fim, menos ? 500 : A.duracao);
})();
