import React, { useState, useEffect, useRef, useMemo } from "react";
/* PONTOS-DE-LUZ-0201 (02/01/2027, pedido do dono, NAO DESFAZER sem perguntar): o efeito de pontos de luz do CRM
   (onda de som) tambem na tela de entrada do Ponto. So enfeite: nao segura clique, nao grava nada, para quando a aba
   some, fica parado para quem reduz movimento e some em aparelho sem WebGL2. NUNCA nas telas de trabalho.
   Copia da peca do CRM (src/pontosDeLuz.js e src/PontosDeLuz.jsx). */
const PONTOS_DE_LUZ = (function () {
// PONTOS-DE-LUZ-CRM-0201 (02/01/2027, pedido do dono: "deixar o CRM mais vivo"). Mesmo EFEITO dos sites
// (Pontos de luz 1.0): cena 3D feita so de pontos, codigo proprio, sem biblioteca e sem arquivo de fora.
// Correcao do dono (02/01/2027): "Nao precisa usar a mesma imagem, apenas os efeitos". Por isso aqui NAO
// tem a Boombox dos sites: o desenho e proprio do CRM (onda de som). Nao trazer de volta sem perguntar.
// Aqui fica so o desenho (cenas + montar). Quem liga na tela e o src/PontosDeLuz.jsx.
// So enfeite: nao guarda nada, nao fala com o servidor.

  /* ── Cores ─────────────────────────────────────────────────────────── */
  const LARANJA = [1, .353, .122], BRASA = [1, .56, .27], CLARO = [.95, .94, .9], MAR = [.34, .62, .6], FRIO = [.22, .38, .4];
  const TAU = Math.PI * 2;
  // Jeitos de mexer (lidos no desenho): 0 parado, 3 luz que pisca, 4 poeira, 5 brilho largo, 6 onda que corre
  const sorte = (s) => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const P = (x, y, z, n, c, b = 1, t = .016, j = 0) => ({ x, y, z, n: n || [0, 0, 0], c: [c[0] * b, c[1] * b, c[2] * b], t, j });
  const mistura = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

  /* ── Cena do CRM: onda de som ──────────────────────────────────────── */
  // 0 silencio (linha fina e fria) · 1 som (barras vivas, onda de luz correndo) · 2 festa (raios de luz em volta)
  function onda(alvo) {
    const R = sorte(7), BARRAS = 41, porBarra = Math.max(20, Math.floor(alvo * .8 / BARRAS)), A = [], B = [], C = [];
    for (let k = 0; k < BARRAS; k++) {
      const u = k / (BARRAS - 1), x = (u - .5) * 3.7, meio = Math.exp(-((u - .5) ** 2) / .075);
      const h = (.1 + .95 * meio) * (.38 + .62 * Math.abs(Math.sin(k * 1.31) * .6 + Math.sin(k * .47 + 1.2) * .4));
      const ang = u * TAU + .4, alcance = .55 + h * 1.15;
      for (let i = 0; i < porBarra; i++) {
        const v = R(), lado = i % 2 ? 1 : -1, ponta = v ** 1.6, cor = mistura(MAR, ponta > .8 ? CLARO : LARANJA, Math.min(1, ponta * 1.25));
        const jx = (R() - .5) * .05, jz = (R() - .5) * .09, t = .012 + R() * .006;
        A.push(P(x + jx * 1.4, (R() - .5) * .022, jz, [x, 0, 0], FRIO, .2 + .16 * meio, t * .9, 0));
        B.push(P(x + jx, lado * v * h, jz, [x, 0, 0], cor, .55 + .55 * ponta, t, ponta > .93 ? 3 : 6));
        const r = .3 + v * alcance, abre = (R() - .5) * .07;
        C.push(P(Math.cos(ang + abre) * r * 1.12, Math.sin(ang + abre) * r * .78, jz * 2, [r, 0, 0], mistura(LARANJA, v > .85 ? CLARO : BRASA, v), .5 + .65 * v, t * 1.05, 6));
      }
    }
    const resto = Math.max(600, alvo - A.length);
    for (let i = 0; i < resto; i++) {
      const a = R() * TAU, d = R(), y = (R() - .5), z = (R() - .5) * 1.6, b = .3 + R() * .5, t = .008 + R() * .008;
      A.push(P(Math.cos(a) * d * 2, y * .5, z, null, FRIO, b * .55, t, 4));
      B.push(P(Math.cos(a) * d * 2.1, y * 2.1, z, null, d > .6 ? BRASA : MAR, b * .7, t, 4));
      C.push(P(Math.cos(a) * (1.1 + d * 1.1), Math.sin(a) * (.8 + d * .75), z, null, d > .5 ? BRASA : CLARO, b * .9, t, d > .8 ? 5 : 4));
    }
    return { estados: [A, B, C], vivo: [0, 1, 1], ext: [4.15, 2.75], cy: 0, giro: .22, incl: .08 };
  }

  const CENAS = { onda };

  /* ── Desenho ───────────────────────────────────────────────────────── */
  const VS = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 a0; layout(location=1) in vec4 n0; layout(location=2) in vec4 c0;
  layout(location=3) in vec3 a1; layout(location=4) in vec4 n1; layout(location=5) in vec4 c1; layout(location=6) in vec4 s;
  uniform float T, M, V, K, PX, CY, ALFA; uniform vec2 ESC, ROT; uniform vec3 DEDO; out vec4 cor; out float halo;
  float bate(float t){ float b=fract(t*1.75); return exp(-b*5.5)+.35*exp(-fract(b+.5)*7.); }
  void jeito(inout vec3 p, vec4 n, inout vec4 c, float vida){
    float j=n.w;
    if(j>.5&&j<1.5){ p+=normalize(n.xyz+1e-4)*(.045*bate(T)+.008*sin(T*31.+s.x*3.))*vida; c.rgb*=1.+.35*bate(T)*vida; }
    else if(j>1.5&&j<2.5){ float f=fract(n.y+T*.22), a=n.x, r=f*1.55+.12; f=pow(f,.9);
      if(n.z>5.){ r+=.55; p=vec3(cos(a)*r,p.y+sin(f*9.-T*3.)*.03,sin(a)*r); } else p+=vec3(n.z*cos(a)*r*.62,sin(a)*r*.62,(s.x-.5)*.3);
      float faixa=pow(.5+.5*cos((r*5.-T*11.)),3.); c.rgb*=(1.-f)*(1.-f)*(.25+1.5*faixa)*vida; }
    else if(j>2.5&&j<3.5){ c.rgb*=.35+.65*step(.5,fract(T*.9))+.2; }
    else if(j>3.5&&j<4.5){ p+=.09*vec3(sin(T*.5+s.x*6.3),sin(T*.37+s.y*6.3),cos(T*.43+s.z*6.3)); c.rgb*=.55+.45*sin(T*1.3+s.w*6.3); }
    else if(j>4.5&&j<5.5){ c.rgb*=.75+.45*bate(T)*vida; }
    else if(j>5.5&&j<6.5){ float w=cos(n.x*9.-T*9.); p.y+=.02*w*vida; c.rgb*=1.+.9*max(0.,w)*vida; }
    else if(j>6.5){ float f=fract(n.x*.55-T*.55); c.rgb*=.22+1.15*pow(1.-f,5.)+.25*pow(1.-fract(f+.5),6.); }
  }
  void main(){
    vec3 p0=a0,p1=a1; vec4 k0=c0,k1=c1; jeito(p0,n0,k0,V); jeito(p1,n1,k1,V);
    float d=s.x*.45, m=clamp((M-d)/.55,0.,1.); m=m*m*(3.-2.*m);
    vec3 p=mix(p0,p1,m); vec4 c=mix(k0,k1,m);
    float voo=sin(m*3.14159); vec3 o=s.yzw-.5; p+=voo*(o*.75+.28*vec3(sin(p.y*3.+T),cos(p.x*3.-T),sin(p.x*2.+p.y*2.))); c.rgb*=1.+voo*.55;
    vec3 n=mix(n0.w>1.5?vec3(0):n0.xyz,n1.w>1.5?vec3(0):n1.xyz,m);
    p.y-=CY; float a=ROT.x,b=ROT.y; mat3 ry=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a)), rx=mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));
    p=rx*ry*p; n=rx*ry*n; float z=7./(7.-p.z), ln=length(n);
    if(ln>.2){ float v=n.z/ln; c.rgb*=smoothstep(-.12,.22,v)*(.72+.95*pow(1.-clamp(v,0.,1.),2.2)); }
    vec2 q=p.xy*z*ESC; vec2 f=q-DEDO.xy; f.x*=ESC.y/ESC.x; float df=dot(f,f); q+=(q-DEDO.xy)*DEDO.z*.55*exp(-df*26.); c.rgb*=1.+DEDO.z*.8*exp(-df*26.);
    gl_Position=vec4(q,0.,1.); halo=c.a>.3?1.:0.;
    float px=c.a*z*PX*(1.+voo*.25); float mi=1.5*K; c.rgb*=halo>.5?1.:min(1.,px*px/(mi*mi)+.25); gl_PointSize=max(px*(halo>.5?1.:2.1),mi); cor=vec4(c.rgb*ALFA,1.);
  }`;
  const FS = `#version 300 es
  precision mediump float; in vec4 cor; in float halo; out vec4 o;
  void main(){ float r=length(gl_PointCoord-.5)*2.; if(r>1.) discard; float a=halo>.5?pow(1.-r,2.2):(smoothstep(.62,.38,r)+.32*pow(1.-r,2.)); o=vec4(cor.rgb*a,a*min(1.,max(cor.r,max(cor.g,cor.b)))); }`;

  function montar(tela, nome, op = {}) {
    const cena = CENAS[nome](op.qtd || 15000), n = Math.min(...cena.estados.map((e) => e.length)), R = sorte(99);
    const ordem = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [ordem[i], ordem[j]] = [ordem[j], ordem[i]]; } // qualquer começo da lista cobre a cena toda
    const dados = cena.estados.map((e) => { const f = new Float32Array(n * 11); ordem.forEach((k, i) => { const p = e[k]; f.set([p.x, p.y, p.z, p.n[0], p.n[1], p.n[2], p.j, p.c[0], p.c[1], p.c[2], p.t], i * 11); }); return f; });
    const sem = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) sem[i] = R();
    const gl = op.sem3d ? null : tela.getContext("webgl2", { alpha: !!op.vazado, premultipliedAlpha: true, antialias: false, powerPreference: "low-power", preserveDrawingBuffer: !!op.guardar });
    const c = { n, usar: n, cena, gl, larg: 0, alt: 0, k: 1 };
    c.medir = (k) => { c.k = k; c.larg = tela.width = Math.max(2, Math.round(tela.clientWidth * k)); c.alt = tela.height = Math.max(2, Math.round(tela.clientHeight * k)); c.px = Math.min(c.larg / cena.ext[0], c.alt / cena.ext[1]); };
    const zoom = (q) => { const z = cena.zoom; if (!z) return 1; const m = q.m * q.m * (3 - 2 * q.m); return z[q.de] + (z[q.para] - z[q.de]) * m; };
    if (gl) {
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); return x; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || "link"); gl.useProgram(pr);
      const u = {}; for (const x of ["T", "M", "V", "K", "PX", "CY", "ALFA", "ESC", "ROT", "DEDO"]) u[x] = gl.getUniformLocation(pr, x);
      const buf = dados.map((d) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; });
      const bs = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bs); gl.bufferData(gl.ARRAY_BUFFER, sem, gl.STATIC_DRAW); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, 0, 0);
      const ligar = (b, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); [[0, 3, 0], [1, 4, 12], [2, 4, 28]].forEach(([i, q, o]) => { gl.enableVertexAttribArray(k + i); gl.vertexAttribPointer(k + i, q, gl.FLOAT, false, 44, o); }); };
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); const f = op.fundo || (window.getComputedStyle(tela.closest(".pontos") || document.body).backgroundColor.match(/[\d.]+/g) || [4, 24, 26]).map(Number); if (op.vazado) gl.clearColor(0, 0, 0, 0); else gl.clearColor(f[0] / 255, f[1] / 255, f[2] / 255, 1); // vazado: fundo transparente, so a luz dos pontos (PONTOS-DE-LUZ-CRM-0201)
      let par = "";
      c.quadro = (q) => { // q: {t, de, para, m, vida, rx, ry, dedo, alfa}
        if (par !== q.de + ">" + q.para) { par = q.de + ">" + q.para; ligar(buf[q.de], 0); ligar(buf[q.para], 3); }
        const px = c.px * zoom(q); gl.viewport(0, 0, c.larg, c.alt); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(u.T, q.t); gl.uniform1f(u.M, q.m); gl.uniform1f(u.V, q.vida); gl.uniform1f(u.K, c.k); gl.uniform1f(u.PX, px * Math.sqrt(n / c.usar)); // menos pontos, pontos maiores: a cena continua cheia
         gl.uniform1f(u.CY, cena.cy); gl.uniform1f(u.ALFA, q.alfa ?? 1);
        gl.uniform2f(u.ESC, 2 * px / c.larg, 2 * px / c.alt); gl.uniform2f(u.ROT, q.ry, (cena.incl ?? .1) + q.rx); gl.uniform3f(u.DEDO, ...(q.dedo || [0, 0, 0]));
        gl.drawArrays(gl.POINTS, 0, c.usar);
      };
    } else {
      const x2 = tela.getContext("2d"); const cf = window.getComputedStyle(tela.closest(".pontos") || document.body).backgroundColor; if (!x2) return null;
      c.quadro = (q) => { // desenho fixo, para aparelho sem WebGL2
        const d = dados[q.m < .5 ? q.de : q.para], a = q.ry, b = (cena.incl ?? .1) + q.rx, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), pass = Math.max(1, Math.ceil(n / 9000)), px = c.px * zoom(q);
        x2.globalCompositeOperation = "source-over"; x2.fillStyle = cf; x2.fillRect(0, 0, c.larg, c.alt); x2.globalCompositeOperation = "lighter";
        for (let i = 0; i < n * 11; i += 11 * pass) {
          const j = d[i + 6]; if (j === 2 || j === 5) continue;
          const gira = (x, y, z) => { const X = x * ca + z * sa, Z = -x * sa + z * ca; return [X, y * cb - Z * sb, y * sb + Z * cb]; };
          const p = gira(d[i], d[i + 1] - cena.cy, d[i + 2]), nn = j > 1.5 ? [0, 0, 0] : gira(d[i + 3], d[i + 4], d[i + 5]), l = Math.hypot(...nn); let f = 1;
          if (l > .2) { const v = nn[2] / l; if (v < 0) continue; f = .72 + .95 * (1 - Math.min(1, v)) ** 2.2; }
          const z = 7 / (7 - p[2]), t = Math.max(1, d[i + 10] * 1.3 * z * px); x2.fillStyle = `rgb(${[7, 8, 9].map((k) => Math.min(255, d[i + k] * f * 255) | 0)})`;
          x2.fillRect(c.larg / 2 + p[0] * z * px - t / 2, c.alt / 2 - p[1] * z * px - t / 2, t, t);
        }
      };
    }
    return c;
  }

  /* ── Comportamento na página ───────────────────────────────────────── */

return { CENAS, montar };

})();

function menosMovimento() {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
}

function temWebGL2() {
  try { return !!document.createElement("canvas").getContext("webgl2"); } catch (e) { return false; }
}

// cena: "onda". estado: 0 = silencio, 1 = som, 2 = festa (raios de luz).
function CenaDePontos({ cena = "onda", estado = 0, altura = 170, estilo }) {
  const tela = useRef(null);
  const alvo = useRef(estado);
  const acordar = useRef(() => {});
  const [pode] = useState(temWebGL2);

  useEffect(() => { alvo.current = estado; acordar.current(); }, [estado]);

  useEffect(() => {
    if (!pode || !tela.current) return undefined;
    let vivo = true;
    let c = null;
    let raf = 0;
    const calmo = menosMovimento();
    const celular = window.innerWidth < 760;
    let de = alvo.current, para = alvo.current, m = 1, vida = 0, t = 0, antes = 0, lento = 0, medidos = 0, soma = 0;
    const pintar = () => c && c.quadro({
      t: calmo ? 0.12 : t, de, para, m,
      vida: calmo ? c.cena.vivo[para] * 0.5 : vida,
      rx: 0, ry: calmo ? -c.cena.giro * 0.7 : Math.sin(t * 0.33 - 0.9) * c.cena.giro,
    });
    const passo = (agora) => {
      raf = 0;
      if (!vivo || !c || document.hidden) return;
      const real = agora - antes;
      const dt = Math.min(0.05, real / 1000 || 0.016);
      antes = agora; t += dt;
      if (m >= 1 && alvo.current !== para) { de = para; para = alvo.current; m = 0; }
      if (m < 1) m = Math.min(1, m + dt / 1.5);
      vida += ((m > 0.6 ? c.cena.vivo[para] : 0) - vida) * Math.min(1, dt * 4);
      pintar();
      // aparelho lento: menos pontos e menos resolucao, em ate 2 degraus
      if (real < 250) { soma += real; if (++medidos === 45) { if (soma / 45 > 27 && lento < 2) { lento++; c.usar = Math.round(c.usar * 0.65); c.medir(Math.max(1, c.k * 0.75)); } medidos = soma = 0; } }
      raf = requestAnimationFrame(passo);
    };
    const andar = () => {
      if (!vivo || !c) return;
      if (calmo) { de = para = alvo.current; m = 1; pintar(); return; }
      if (!raf && !document.hidden) { antes = performance.now(); raf = requestAnimationFrame(passo); }
    };
    acordar.current = andar;
    const medir = () => { if (c) { c.medir(Math.min(window.devicePixelRatio || 1, celular ? 2 : 1.75)); pintar(); } };

    Promise.resolve(PONTOS_DE_LUZ).then(({ montar }) => {
      if (!vivo || !tela.current) return;
      try { c = montar(tela.current, cena, { qtd: celular ? 9000 : 15000, fundo: [0, 0, 0], vazado: true }); } catch (e) { c = null; }
      if (!c || !c.gl) { c = null; return; }
      medir(); andar();
    }).catch(() => {});

    document.addEventListener("visibilitychange", andar);
    window.addEventListener("resize", medir);
    return () => {
      vivo = false;
      acordar.current = () => {};
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", andar);
      window.removeEventListener("resize", medir);
      try { c && c.gl && c.gl.getExtension("WEBGL_lose_context")?.loseContext(); } catch (e) { /* so enfeite */ }
    };
  }, [pode, cena]);

  if (!pode) return null;
  // Tela transparente (vazado): so a luz dos pontos aparece, por cima de qualquer fundo. Nao usar mistura "screen": sobre veu meio transparente ela vira retangulo preto.
  return (
    <canvas
      ref={tela}
      aria-hidden="true"
      className="cena-de-pontos"
      style={{ display: "block", width: "100%", height: altura, pointerEvents: "none", ...estilo }}
    />
  );
}


/* ICONES-3D-0201 (02/01/2027, pedido do dono, NAO DESFAZER sem perguntar): "tem muito icone que nao
   estao premium e com efeito realista como esse trofeu". Todo desenho simples (emoji) que aparece nas
   TELAS do Ponto vira o icone 3D realista da pasta icones3d (Fluent Emoji 3D da Microsoft, licenca MIT).
   So muda o que aparece na tela: texto de PDF, de mensagem e de campo de digitar continua como esta.
   Se a imagem nao carregar, o navegador mostra o desenho antigo. Mesma peca do CRM (src/icones3d.js). */
const TEM_ICONE_3D = new Set("1f331 1f3a5 1f3ae 1f3af 1f3c5 1f3c6 1f3e0 1f464 1f465 1f467 1f468 1f469 1f48e 1f4a1 1f4a7 1f4aa 1f4ac 1f4b0 1f4b3 1f4be 1f4c1 1f4c4 1f4c5 1f4c7 1f4ca 1f4cb 1f4cc 1f4cd 1f4ce 1f4dc 1f4e1 1f4e4 1f4e6 1f4e8 1f4f1 1f4f4 1f4f8 1f50b 1f510 1f512 1f517 1f525 1f5d2 1f607 1f680 1f68c 1f691 1f6aa 1f6cd 1f91d 1f947 1f948 1f949 1f9e9 1f9fe 1fa7a 1faaa 2699 26a0 26d4 2705 270d 2728 2795".split(" "));
const ICONE_3D_PARTE = /((?:[\u2600-\u27BF\u2B50\u2B55]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|\uD83E[\uDD00-\uDFFF])\uFE0F?)/;
const ICONE_3D_TALVEZ = /[\u2600-\u27BF\u2B50\u2B55\uD83C-\uD83E]/;
const SEM_ICONE_3D = new Set(["option", "textarea", "input", "select", "title", "style", "script", "text", "tspan", "noscript"]);
const ESTILO_DO_ICONE_3D = { display: "inline-block", width: "1.22em", height: "1.22em", verticalAlign: "-0.24em", margin: "0 .04em", objectFit: "contain", userSelect: "none" };
function nomeDoIcone3D(desenho) {
  const cods = [];
  for (const letra of String(desenho)) { const c = letra.codePointAt(0); if (c !== 0xfe0f) cods.push(c.toString(16)); }
  return cods.join("-");
}
// Parte um texto: texto comum fica texto; desenho que tem icone 3D vira { icone, desenho }. null = nada a trocar.
function partirEmIcones3D(texto) {
  if (typeof texto !== "string" || !ICONE_3D_TALVEZ.test(texto)) return null;
  const saida = [];
  let trocou = false;
  for (const p of texto.split(ICONE_3D_PARTE)) {
    if (!p) continue;
    const nome = ICONE_3D_PARTE.test(p) && p.length <= 3 ? nomeDoIcone3D(p) : "";
    if (nome && TEM_ICONE_3D.has(nome)) { saida.push({ icone: nome, desenho: p }); trocou = true; }
    else if (typeof saida[saida.length - 1] === "string") saida[saida.length - 1] += p;
    else saida.push(p);
  }
  return trocou ? saida : null;
}
function iconeSeFalhar(ev) { const i = ev.currentTarget; i.style.width = "auto"; i.style.height = "auto"; i.style.verticalAlign = "baseline"; }
// Liga a troca no app inteiro, de uma vez: toda vez que a tela desenha um texto, o desenho simples vira imagem 3D.
(function ligarIcones3D() {
  try {
    if (React.__icones3d) return;
    const criar = React.createElement;
    React.createElement = function (tipo, props, ...filhos) {
      if (typeof tipo !== "string" || SEM_ICONE_3D.has(tipo) || !filhos.length) return criar(tipo, props, ...filhos);
      if (props && (props.dangerouslySetInnerHTML || props.contentEditable || props["data-sem-icone-3d"])) return criar(tipo, props, ...filhos);
      let novos = null;
      for (let i = 0; i < filhos.length; i++) {
        const pedacos = partirEmIcones3D(filhos[i]);
        if (!pedacos) { if (novos) novos.push(filhos[i]); continue; }
        if (!novos) novos = filhos.slice(0, i);
        for (const p of pedacos) novos.push(typeof p === "string" ? p : criar("img", { src: "./icones3d/" + p.icone + ".webp", alt: p.desenho, className: "icone-3d", draggable: false, style: ESTILO_DO_ICONE_3D, onError: iconeSeFalhar }));
      }
      return novos ? criar(tipo, props, ...novos) : criar(tipo, props, ...filhos);
    };
    React.__icones3d = true;
  } catch (e) { /* se nao der para ligar, o app segue com os desenhos antigos */ }
})();

/* ============================================================
   PONTO RENOVAR — Sistema de Ponto Eletrônico (Protótipo)
   Renovar Tech Ltda · arquivo único JSX · sem build pipeline
   Simulados neste protótipo: OAuth Google, persistência
   Reais neste protótipo: biometria nativa via WebAuthn (Face ID/digital), geolocalização,
   regras de férias, banco de horas, feedback engine, auditoria, AFD
   ============================================================ */

const EMPRESA = {
  nome: "Renovar Tech Ltda",
  cnpj: "41.206.506/0001-39",
  endereco: "Rua Antônio de Albuquerque, 145 - Funcionários, Belo Horizonte - MG",
  cep: "30112-010",
  cidade: "Belo Horizonte/MG",
  ramo: "Assistência técnica e comércio de peças e acessórios pra fones e caixas de som bluetooth (JBL, Bose, Harman Kardon)",
};
/* Calendário de expediente (a partir de 02/10/2026 — antes disso vale o horário antigo, ver HORARIO_NOVO_DESDE):
   seg-sex 9:00→18:00 com 1h de intervalo (jornada de 8h por dia)
   sábado  8:00→12:00 (turno único de 4h, sem intervalo)
   domingo e feriado nacional: fechado
   Horário ANTIGO (até 01/10/2026):
   seg-sex 8:00→18:00 com 1h de intervalo (presença 10h − 1h = 9h efetivas; jornada normal 8h,
           o excedente diário vai pro banco de horas · CLT art. 71 exige mínimo de 1h)
   sábado  8:00→13:00 (turno único de 5h, sem intervalo)
   domingo e feriado nacional: empresa fechada (sem cobrança de atraso/falta; trabalho vira crédito integral no banco)
   Feriados vêm da tabela feriados_nacionais no login (FERIADOS_SET, módulo-level pra não replumbar todos os motores). */
/* Jornada contratual da Renovar Tech (confirmada pela gestão em 23/07/2026):
     seg-sex  8:00 → 18:00 com 1 hora de intervalo = 9h de trabalho por dia
     sábado   8:00 → 13:00, turno único = 5h
   Total contratual: 50h por semana.
   ⚠ NOTA JURÍDICA (para o regulamento e o advogado trabalhista): a CF/88 art. 7º XIII
   fixa o limite de 44h semanais. As 6h que excedem devem estar amparadas por acordo de
   compensação/banco de horas ou pagas como extraordinárias. O sistema apenas reflete a
   jornada informada; a validação jurídica do arranjo é externa a ele. */
const EXPEDIENTE = { entradaMin: 8 * 60, saidaMin: 18 * 60, intervaloMin: 60, toleranciaMin: 10 };
// Marco da correção: usado pra sinalizar ao gestor que saldos históricos foram recalculados.
const MUDANCA_INTERVALO = { data: "2026-07-23", de: 120, para: 60, jornadaAntiga: 8 * 60, jornadaNova: 9 * 60 };
const JORNADA_MIN = 9 * 60; // dia cheio do horário ANTIGO (até 01/10/2026); hoje use jornadaDiaCheioMin(dt)
// Horário da loja:
// 1) Até 01/10/2026: seg-sex 8h-18h (9h), sábado 8h-13h (5h)
// 2) De 02/10/2026 a 01/11/2026: seg-sex 9h-18h (8h, 1h almoço), sábado 8h-12h (4h)
// 3) A partir de 02/11/2026 (pedido do dono, 30/10/2026, NÃO DESFAZER):
//    seg-sex: 8h30 às 18h, 1h almoço e 30min lanche da tarde entre 15h e 17h (total 8h trabalhadas)
//    sábado: 8h às 12h (4h), sem almoço e sem lanche
// 4) A partir de 16/12/2026 (fim da escala 6x1, EC 141/2026; grade escolhida pelo dono em 13/12/2026, NÃO DESFAZER):
//    42h semanais, sem expediente de funcionário aos sábados.
//    segunda a sexta: 8h30 às 18h24, 1h almoço + 30min lanche pré-assinalado (8h24 trabalhadas) → 5 × 8h24 = 42h.
//    8h24 cabe no limite diário de 8h25 da convenção do comércio de BH (CONVENCAO_COLETIVA).
//    (Em 06/11/2026 ele tinha pedido seg/ter 7h30–18h com 9h; a convenção não permite 9h, então saiu em 13/12/2026.)
const HORARIO_NOVO_DESDE = "2026-10-02";
const HORARIO_LANCHE_DESDE = "2026-11-02";
const JORNADA_42H_DESDE = "2026-12-16";
const horarioNovo = (dataIso) => String(dataIso) >= HORARIO_NOVO_DESDE;
const horarioLanche = (dataIso) => String(dataIso) >= HORARIO_LANCHE_DESDE;
const jornada42h = (dataIso) => String(dataIso) >= JORNADA_42H_DESDE;
/* ---- Limites da LEI, com data de vigência (separados do horário da empresa) ----
   Quando a lei mudar, acrescente uma linha aqui (a mais nova por último). Nada mais no app
   precisa mudar para o limite valer: o cadastro, o divisor do salário-hora, o radar de
   conformidade e o aviso ao gestor leem desta tabela. O HORÁRIO da Renovar continua em
   expedienteDoDia (decisão do dono); esta tabela só diz o que a lei permite em cada data.
   Fontes oficiais: EC 141/2026 (DOU 16/10/2026) art. 6º e 10; divisores 210/200 no anúncio do
   decreto que regulamenta a EC (MTE, 19/11/2026); 8h diárias na Portaria MTE 2.041/2026. */
const LEI_JORNADA = [
  { desde: "1988-10-05", semanalMax: 44, diariaMax: 8, repousoDias: 1, divisor: 220, base: "CF art. 7º XIII e XV (texto original)" },
  { desde: "2026-12-16", semanalMax: 42, diariaMax: 8, repousoDias: 2, divisor: 210, base: "EC 141/2026, art. 6º I e art. 10 I" },
  { desde: "2027-12-16", semanalMax: 40, diariaMax: 8, repousoDias: 2, divisor: 200, base: "EC 141/2026, art. 6º II" },
];
/* ---- Convenção coletiva do comércio de BH (sindicato dos comerciários x patronal) ----
   Regras da convenção que mexem no ponto, com data de vigência. Valem por cima da lei só onde a lei deixa
   (ex.: a EC 141 art. 7º deixa a convenção ampliar o dia para distribuir as 42h).
   8h25 por dia: informado pelo dono em 13/12/2026 a partir da convenção publicada pelo sindicato dos
   comerciários (comerciariosbh.org.br). O vigia semanal (tools/vigia-leis.mjs) acompanha a página e avisa
   quando sair convenção ou termo aditivo novo. */
const CONVENCAO_COLETIVA = [
  { desde: "2026-12-16", diariaMaxMin: 8 * 60 + 25, fonte: "Convenção do comércio de BH (SECBHR), limite diário na transição da EC 141/2026" },
];
const convencaoEm = (dataIso) => {
  const d = String(dataIso || "").slice(0, 10);
  let atual = null;
  for (const c of CONVENCAO_COLETIVA) if (c.desde <= d) atual = c;
  return atual;
};
// Limite diário de jornada normal no dia: o da lei, ampliado pela convenção quando ela permite.
const limiteDiarioMinEm = (dataIso) => {
  const lei = leiJornadaEm(dataIso).diariaMax * 60;
  const cct = convencaoEm(dataIso);
  return cct ? Math.max(lei, cct.diariaMaxMin) : lei;
};
const leiJornadaEm = (dataIso) => {
  const d = String(dataIso || "").slice(0, 10);
  let atual = LEI_JORNADA[0];
  for (const l of LEI_JORNADA) if (l.desde <= d) atual = l;
  return atual;
};
// 5) A partir de 13/11/2026 (pedido do dono, 12/11/2026, NÃO DESFAZER): o lanche de 30 min de seg-sex
//    passa a ser PRÉ-ASSINALADO das 17h00 às 17h30 (CLT art. 74 §2º e Portaria 671/2021 permitem
//    pré-assinalar o intervalo). O colaborador NÃO precisa bater a pausa nem o retorno; o app avisa às
//    16h50 e 17h20. A SAÍDA NUNCA é marcada pelo sistema (Portaria 671 veda marcação automática):
//    o app só lembra às 17h50 e de novo às 18h06; se esquecer, o gestor ajusta e o colaborador confirma.
const LANCHE_PRE_DESDE = "2026-11-13";
const lanchePreAssinalado = (dataIso) => String(dataIso) >= LANCHE_PRE_DESDE;
let FERIADOS_SET = new Set();
let FERIADOS_NOMES = {};
const setFeriadosGlobal = (lista) => { FERIADOS_SET = new Set(lista.map(f => f.data)); FERIADOS_NOMES = Object.fromEntries(lista.map(f => [f.data, f.nome])); };
const dataISO = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
function expedienteDoDia(dt) {
  const dow = dt.getDay();
  if (dow === 0) return { jornadaMin: 0, entradaMin: null, saidaMin: null, intervaloMin: 0, almocoMin: 0, lancheMin: 0, rotulo: "domingo — fechado" };
  const feriado = FERIADOS_NOMES[dataISO(dt)];
  if (feriado) return { jornadaMin: 0, entradaMin: null, saidaMin: null, intervaloMin: 0, almocoMin: 0, lancheMin: 0, rotulo: `feriado — ${feriado}` };
  const dIso = dataISO(dt);
  const novoLanche = horarioLanche(dIso);
  const novoOut = horarioNovo(dIso);
  if (jornada42h(dIso)) {
    if (dow === 6) return { jornadaMin: 0, entradaMin: null, saidaMin: null, intervaloMin: 0, almocoMin: 0, lancheMin: 0, rotulo: "sábado — sem expediente (5x2 desde 16/12/2026)" };
    return {
      jornadaMin: 8 * 60 + 24,
      entradaMin: 8 * 60 + 30,
      saidaMin: 18 * 60 + 24,
      intervaloMin: 90,
      almocoMin: 60,
      lancheMin: 30,
      rotulo: "8:30–18:24 (8h24 + 1h almoço + 30min lanche)"
    };
  }
  if (dow === 6) return novoOut
    ? { jornadaMin: 4 * 60, entradaMin: 8 * 60, saidaMin: 12 * 60, intervaloMin: 0, almocoMin: 0, lancheMin: 0, rotulo: "sábado 8:00–12:00" }
    : { jornadaMin: 5 * 60, entradaMin: 8 * 60, saidaMin: 13 * 60, intervaloMin: 0, almocoMin: 0, lancheMin: 0, rotulo: "sábado 8:00–13:00" };
  if (novoLanche) return {
    jornadaMin: 8 * 60,
    entradaMin: 8 * 60 + 30, // 8h30 (510 min)
    saidaMin: 18 * 60,       // 18h00 (1080 min)
    intervaloMin: 90,        // 1h de almoço + 30min de lanche
    almocoMin: 60,
    lancheMin: 30,
    rotulo: "8:30–18:00 (8h + 1h almoço + 30min lanche)"
  };
  if (novoOut) return { jornadaMin: 8 * 60, entradaMin: 9 * 60, saidaMin: 18 * 60, intervaloMin: EXPEDIENTE.intervaloMin, almocoMin: 60, lancheMin: 0, rotulo: "9:00–18:00 (8h + 1h de intervalo)" };
  // Jornada contratual de 9h/dia (decisão da empresa): presença 8h→18h menos 1h de intervalo.
  // Fechando em zero o dia normal — sem crédito nem débito automático no banco de horas.
  return { jornadaMin: 9 * 60, entradaMin: 8 * 60, saidaMin: 18 * 60, intervaloMin: EXPEDIENTE.intervaloMin, almocoMin: 60, lancheMin: 0, rotulo: "8:00–18:00 (9h + 1h de intervalo)" };
}
// Validação do intervalo do lanche (só pode começar depois das 15h e terminar até as 17h; sábado não tem lanche)
function validarJanelaLanche(dt = new Date()) {
  const d = new Date(dt);
  if (d.getDay() === 6) {
    if (jornada42h(dataISO(d))) return { valido: false, msg: "Desde 16/12/2026 não há expediente aos sábados." };
    return { valido: false, msg: "Aos sábados a jornada é das 8h às 12h (4 horas), sem almoço e sem lanche." };
  }
  const min = d.getHours() * 60 + d.getMinutes();
  if (lanchePreAssinalado(dataISO(d))) {
    // Pausa pré-assinalada 17h00–17h30: bater é opcional; fora dessa faixa só avisa.
    if (min < 17 * 60) return { valido: false, msg: "A pausa da tarde é pré-assinalada das 17h00 às 17h30 — não precisa bater. Horário atual: " + fmtHora(d) + "." };
    if (min > 17 * 60 + 30) return { valido: false, msg: "A pausa da tarde (17h00 às 17h30) já terminou. Horário atual: " + fmtHora(d) + "." };
    return { valido: true };
  }
  const min15 = 15 * 60; // 15:00
  const min17 = 17 * 60; // 17:00
  if (min < min15) {
    return {
      valido: false,
      msg: "A pausa para o lanche da tarde só pode começar depois das 15h. Horário atual: " + fmtHora(d) + "."
    };
  }
  if (min > min17) {
    return {
      valido: false,
      msg: "A pausa para o lanche da tarde tem que terminar até as 17h. Horário atual: " + fmtHora(d) + "."
    };
  }
  return { valido: true };
}
// Minutos após o horário de entrada do dia (negativo = chegou antes). Dia fechado não tem entrada: devolve 0.
const minutosAposEntrada = (dt) => { const e = expedienteDoDia(dt).entradaMin; return e == null ? 0 : dt.getHours() * 60 + dt.getMinutes() - e; };
// Jornada de um dia cheio de semana (conversão de folga: 1 dia = 8h hoje, 9h no horário antigo)
// Desde 16/12/2026: todo dia de semana vale 8h24 (42h em 5 dias).
const jornadaDiaCheioMin = (dt) => {
  const d = dt || new Date();
  if (jornada42h(dataISO(d))) return 8 * 60 + 24;
  return (horarioNovo(dataISO(d)) ? 8 : 9) * 60;
};
// Dia sem expediente nunca gera atraso
const entradaPontual = (dt) => expedienteDoDia(dt).jornadaMin === 0 ? true : minutosAposEntrada(dt) <= EXPEDIENTE.toleranciaMin;
// FONTE ÚNICA do atraso computável (usada pelo Prêmio E pela folha — nunca duplicar essa regra):
// conta APENAS o excedente da tolerância por ocorrência (8:25 → 15 min). Política da Renovar Tech,
// mais favorável ao empregado que o desconto integral que a CLT art. 58 §1º permitiria — registrar no regulamento.
const minutosAtrasoDia = (dt) => {
  if (expedienteDoDia(dt).jornadaMin === 0) return 0;
  const min = minutosAposEntrada(dt);
  return min > EXPEDIENTE.toleranciaMin ? min - EXPEDIENTE.toleranciaMin : 0;
};

/* Configuração fiscal (Portaria 671/2021)
   ⚠ nrInpi é PLACEHOLDER: o nº real sai do registro do programa no INPI.
   ⚠ A assinatura digital real (.p7s, certificado ICP-Brasil) é etapa externa ao protótipo. */
const CONFIG_FISCAL = {
  tpIdtEmpregador: "1", idtEmpregador: "41206506000139", cnoCaepf: "", caepf: "", cno: "",
  razaoSocial: "Renovar Tech Ltda",
  nrInpi: "00000000000000000", // PLACEHOLDER — substituir pelo nº de registro no INPI
  tpIdtDesenv: "1", idtDesenv: "41206506000139",
  ptrp: { nome: "PONTO RENOVAR", versao: "1.0.0", tpIdtDesenv: "1", idtDesenv: "41206506000139", razaoNome: "Renovar Tech Ltda", email: "dev@renovartech.com.br" },
};
const HORARIOS_CONTRATUAIS = [
  { cod: "H0818", durMin: 540, pares: [["0800", "1200"], ["1300", "1800"]] }, // seg-sex até 01/10/2026: 9h de jornada, intervalo 12-13
  { cod: "H0813", durMin: 300, pares: [["0800", "1300"]] },                    // sábado até 01/10/2026: turno único de 5h
  { cod: "H0918", durMin: 480, pares: [["0900", "1200"], ["1300", "1800"]] }, // seg-sex desde 02/10/2026: 8h de jornada, intervalo 12-13
  { cod: "H0812", durMin: 240, pares: [["0800", "1200"]] },                    // sábado desde 02/10/2026: turno único de 4h
  { cod: "H083018", durMin: 480, pares: [["0830", "1200"], ["1300", "1600"], ["1630", "1800"]] }, // seg-sex desde 02/11/2026: 8h, almoço 12-13 e lanche 16-16:30
  { cod: "H08301824", durMin: 504, pares: [["0830", "1200"], ["1300", "1600"], ["1630", "1824"]] }, // seg-sex desde 16/12/2026: 8h24, almoço 12-13 e lanche 16-16:30
  { cod: "H083018P", durMin: 480, pares: [["0830", "1200"], ["1300", "1700"], ["1730", "1800"]] }, // seg-sex desde 13/11/2026: lanche pré-assinalado 17-17:30
  { cod: "H08301824P", durMin: 504, pares: [["0830", "1200"], ["1300", "1700"], ["1730", "1824"]] }, // seg-sex desde 16/12/2026: lanche pré-assinalado 17-17:30
];
const codHorarioDe = (dt) => {
  const d = new Date(dt), sab = d.getDay() === 6;
  const dIso = dataISO(d);
  const pre = lanchePreAssinalado(dIso) ? "P" : "";
  if (jornada42h(dIso)) return "H08301824" + pre;
  if (pre && !sab) return "H083018P";
  if (horarioLanche(dIso)) return sab ? "H0812" : "H083018";
  if (horarioNovo(dIso)) return sab ? "H0812" : "H0918";
  return sab ? "H0813" : "H0818";
};
// Texto curto da jornada contratual pro cabeçalho dos PDFs; comp = "AAAA-MM". Outubro/2026 tem os dois horários.
const jornadaContratualTxt = (comp) => {
  const c = String(comp || "").slice(0, 7);
  if (c && c < HORARIO_NOVO_DESDE.slice(0, 7)) return "9h/dia seg-sex + sabado 5h";
  if (c === HORARIO_NOVO_DESDE.slice(0, 7)) return "8h/dia seg-sex + sabado 4h (desde 02/10; antes 9h e 5h)";
  if (c === JORNADA_42H_DESDE.slice(0, 7)) return "42h: seg-sex 8h24, sem sabado (desde 16/12; antes 8h/dia + sabado 4h)";
  if (c > JORNADA_42H_DESDE.slice(0, 7)) return "42h: seg-sex 8h24 (8h30-18h24), sem sabado";
  return "8h/dia seg-sex + sabado 4h";
};

/* ============================================================
   SUPABASE — backend real
   Client leve via REST (PostgREST + GoTrue): mesmas chamadas HTTP
   que o supabase-js faz por baixo. Pra migrar pro SDK oficial num
   build próprio: npm i @supabase/supabase-js e troque os helpers.
   A chave abaixo é a PUBLISHABLE (pública por design) — a segurança
   vem do RLS já configurado no banco.
   ============================================================ */
const SUPA = {
  url: "https://bdbxjdkjeeobaxulfqkb.supabase.co",
  anonKey: "sb_publishable_8oqs0Oa4Rk95YzsXvPlFhA_xppfWWim",
};

/* ============================================================
   FÉRIAS — FRACIONAMENTO (CLT art. 134 §1º), validação travada:
   no máximo 3 períodos por período aquisitivo; um deles com no mínimo 14 dias
   corridos; os demais com no mínimo 5 dias corridos cada.
   ============================================================ */
const FRAC = { maxPeriodos: 3, minMaior: 14, minDemais: 5, totalAnual: 30 };

// Período aquisitivo: ciclo de 12 meses contado da admissão (CLT art. 130).
function periodoAquisitivo(admissao, dataInicio) {
  const adm = dataLocal(admissao), ini = dataLocal(dataInicio);
  let ciclo = 0, comeco = addMeses(adm, 12);   // 1º aquisitivo completo
  while (addMeses(comeco, 12) <= ini) { comeco = addMeses(comeco, 12); ciclo++; }
  return { ciclo, inicio: comeco, fim: addMeses(comeco, 12) };
}

/* Valida o conjunto (períodos já existentes + o novo) contra o art. 134 §1º.
   Recebe as férias em dias; devolve { ok, msg }. */
function validarFracionamento(periodosExistentes, novoDias, totalJaUsado) {
  const todos = [...periodosExistentes, novoDias];
  if (todos.length > FRAC.maxPeriodos) {
    return { ok: false, msg: `A CLT (art. 134 §1º) permite no máximo ${FRAC.maxPeriodos} períodos de férias por período aquisitivo. Você já tem ${periodosExistentes.length} agendado(s)/aprovado(s) neste ciclo.` };
  }
  if (novoDias < FRAC.minDemais) {
    return { ok: false, msg: `Cada período fracionado precisa ter no mínimo ${FRAC.minDemais} dias corridos (CLT art. 134 §1º). Você pediu ${novoDias} dia(s).` };
  }
  if (totalJaUsado + novoDias > FRAC.totalAnual) {
    return { ok: false, msg: `O total de férias do período aquisitivo é de ${FRAC.totalAnual} dias. Você já tem ${totalJaUsado} dia(s) neste ciclo e pediu mais ${novoDias}.` };
  }
  // Se este é o último período possível (ou já fecha os 30 dias), algum deles precisa ter ≥14 dias
  const fechaCiclo = todos.length === FRAC.maxPeriodos || totalJaUsado + novoDias === FRAC.totalAnual;
  if (fechaCiclo && !todos.some(d => d >= FRAC.minMaior)) {
    const restante = FRAC.totalAnual - totalJaUsado;
    return { ok: false, msg: `Um dos períodos precisa ter no mínimo ${FRAC.minMaior} dias corridos (CLT art. 134 §1º), e nenhum dos seus tem. Neste pedido você ainda pode usar até ${restante} dia(s) — escolha ${FRAC.minMaior} ou mais.` };
  }
  // Se ainda restarem dias mas nenhum período longo foi usado, avisa que o próximo terá de ser ≥14
  const restanteDepois = FRAC.totalAnual - (totalJaUsado + novoDias);
  if (!todos.some(d => d >= FRAC.minMaior) && restanteDepois < FRAC.minMaior) {
    return { ok: false, msg: `Com ${novoDias} dia(s) agora, sobrariam ${restanteDepois} dia(s) — não seria mais possível cumprir a exigência de um período com ${FRAC.minMaior}+ dias (CLT art. 134 §1º). Aumente este período.` };
  }
  return { ok: true, aviso: !todos.some(d => d >= FRAC.minMaior) ? `Atenção: nenhum período tem ${FRAC.minMaior}+ dias ainda — um dos próximos precisará ter, por exigência da CLT.` : null };
}

/* Impacto histórico da correção (intervalo 2h→1h E jornada 8h→9h, aplicadas juntas):
     • dias com UM par de marcações: 600−120−480 = 0 antes; 600−60−540 = 0 agora → nada muda;
     • dias com o almoço batido (4 marcações): 540−0−480 = +60 antes; 540−0−540 = 0 agora
       → o crédito de 1h/dia que existia era indevido (a jornada real sempre foi de 9h).
   Quantificamos aqui pra o gestor revisar decisões tomadas com o saldo inflado. */
function impactoMudancaIntervalo(userId, registros) {
  const corte = new Date(MUDANCA_INTERVALO.data + "T00:00:00");
  let diasAfetados = 0, minutosDiferenca = 0;
  Object.values(agruparPorDia(registros, userId)).forEach(regs => {
    const dt = new Date(regs[0].ts);
    if (dt >= corte) return;
    const exp = expedienteDoDia(dt);
    if (exp.jornadaMin === 0 || exp.intervaloMin === 0) return; // sábado/domingo/feriado não mudaram
    const min = minutosDia(regs);
    const pares = Math.min(regs.filter(r => r.tipo === "entrada").length, regs.filter(r => r.tipo === "saida").length);
    const saldoAntigo = min - (pares <= 1 ? MUDANCA_INTERVALO.de : 0) - MUDANCA_INTERVALO.jornadaAntiga;
    const saldoNovo = min - (pares <= 1 ? MUDANCA_INTERVALO.para : 0) - exp.jornadaMin;
    const dif = saldoNovo - saldoAntigo;
    if (dif !== 0) { diasAfetados++; minutosDiferenca += dif; }
  });
  return { diasAfetados, minutosDiferenca };
}


/* ============================================================
   MENSAGENS DE ERRO AMIGÁVEIS
   O PostgREST/Supabase responde em inglês e em JSON (ex.:
   {"code":"42501","message":"new row violates row-level security policy"}).
   Isso não pode chegar ao colaborador. Aqui traduzimos para linguagem clara,
   dizendo o que houve E o que fazer — o detalhe técnico vai só pro console.
   ============================================================ */
const REGRAS_ERRO = [
  // --- autenticação ---
  [/invalid login credentials|invalid_grant/i, "E-mail ou senha não conferem. Confira se o e-mail está certo, sem espaço no fim, e se a senha foi digitada do jeito certo. Esqueceu a senha? Toque em \u201cEsqueci minha senha\u201d logo abaixo do botão Entrar."],
  [/email not confirmed/i, "Seu e-mail ainda não foi confirmado. Procure a mensagem de confirmação na caixa de entrada (e no spam)."],
  [/user already registered|already been registered/i, "Já existe uma conta com este e-mail. Use 'Entrar' ou recupere a senha."],
  [/password should be at least|weak.?password/i, "A senha precisa ter pelo menos 8 caracteres. Escolha uma senha mais forte."],
  [/pwned|leaked|compromised/i, "Esta senha aparece em vazamentos públicos e não pode ser usada. Escolha outra."],
  [/for security purposes|rate limit|too many requests|429/i, "Muitas tentativas seguidas. Aguarde alguns instantes e tente de novo."],
  [/sess(ã|a)o (inv(á|a)lida|expirou|expirada)|jwt (expired|invalid)|token.*expired/i, "Sua sessão expirou. Entre novamente pra continuar."],
  // Falha de ENVIO de e-mail no servidor de auth: o Supabase devolve 500/unexpected_failure,
  // a conta NAO e criada e a msg vem em ingles. Antes caia na mensagem generica e a pessoa
  // achava que era erro dela. Agora diz o que houve e quem resolve: o remetente SMTP do projeto.
  [/error sending|could not send email|gomail|smtp|verify a domain/i, "A conta não pôde ser criada porque o servidor não conseguiu enviar o e-mail de confirmação. Não é erro seu: avise o gestor pra conferir o remetente de e-mail SMTP do projeto no Supabase."],
  // --- permissão e integridade (PostgREST) ---
  [/row-level security|42501|permission denied|insufficient_privilege/i, "Você não tem permissão pra fazer isso. Se acredita que deveria ter, fale com o gestor."],
  [/duplicate key|23505|already exists/i, "Este registro já existe — provavelmente já foi salvo. Atualize a tela pra conferir."],
  [/violates foreign key|23503/i, "Não foi possível salvar: um dado relacionado não existe mais. Recarregue a página e tente de novo."],
  [/violates check constraint|23514/i, "Algum valor informado está fora do permitido. Revise os campos e tente de novo."],
  [/not-null|23502/i, "Faltou preencher um campo obrigatório."],
  [/invalid input syntax|22P02/i, "Um dos valores informados está em formato inválido. Revise os campos."],
  // --- rede e servidor ---
  [/failed to fetch|networkerror|network request failed|load failed|sem conex(ã|a)o/i, "Sem conexão com a internet. Verifique sua rede — se você bateu o ponto, ele fica salvo e será enviado sozinho quando a conexão voltar."],
  [/tempo esgotado|timeout|abort/i, "O servidor demorou pra responder. Tente de novo em alguns segundos."],
  [/(^|\D)5\d\d(\D|$)|service unavailable|bad gateway/i, "O servidor está indisponível no momento. Aguarde alguns minutos e tente de novo."],
  [/payload too large|413|file too large/i, "Arquivo grande demais. O limite é 8 MB."],
  // --- estrutura do banco ---
  // Tabela que o app usa e que ainda nao existe no Supabase: PostgREST responde 404
  // com PGRST205. Antes caia na regra generica de 404 e o colaborador lia "Recurso nao
  // encontrado", sem saber o que fazer. Agora a mensagem diz o que falta e quem resolve.
  [/pgrst205|could not find the table|schema cache|42P01|relation .* does not exist/i, "Esta parte do app precisa de uma tabela que ainda não foi criada no banco. Avise o gestor: em Painel do gestor, no Diagnóstico do sistema, está o SQL pronto pra criar as tabelas que faltam."],
  [/(^|\D)404(\D|$)|not found/i, "Recurso não encontrado. Se o problema continuar, avise o gestor."],
  // --- storage ---
  [/bucket|storage/i, "Não foi possível enviar o arquivo agora. Tente de novo em instantes."],
];

function mensagemAmigavel(erro, contexto = "") {
  const bruto = typeof erro === "string" ? erro : (erro?.message || "");
  if (bruto) console.warn(`[erro técnico]${contexto ? " " + contexto + ":" : ""}`, bruto);
  // Mensagens que o próprio app escreve (já em português) passam direto.
  // Detecção explícita: acento OU palavra funcional do português — não adianta heurística
  // genérica de "parece frase", porque erro em inglês também parece frase.
  const temMarcadorPT = /[áàâãéêíóôõúüçÁÀÂÃÉÊÍÓÔÕÚÜÇ]/.test(bruto)
    || /\b(n(ã|a)o|voc(ê|e)|pra|para|informe|escolha|aguarde|tente|preencha|confira|saldo|senha|hor(á|a)rio|arquivo|campo|gestor|dias?|minutos?|conclu(í|i)|dispon(í|i)vel|inv(á|a)lid[ao])\b/i.test(bruto);
  const pareceTecnico = /^supabase \d|^upload falhou|\{"code"|"message":|violates|null value in column|unexpected token|is not a function|undefined|cannot read/i.test(bruto);
  const jaAmigavel = bruto && temMarcadorPT && !pareceTecnico;
  for (const [re, msg] of REGRAS_ERRO) if (re.test(bruto)) return msg;
  if (jaAmigavel) return bruto;
  return `Não foi possível concluir${contexto ? " " + contexto : " a ação"}. Tente de novo — se continuar, avise o gestor.`;
}

/* ============================================================
   GEOLOCALIZAÇÃO: diagnóstico honesto e recuperação
   O navegador devolve um código de erro que dizia tudo e era descartado:
   1 = permissão negada · 2 = posição indisponível · 3 = tempo esgotado.
   Cada um pede uma orientação diferente pro colaborador.
   ============================================================ */
const GEO_MOTIVOS = {
  permissao_negada: {
    titulo: "Permissão de localização negada",
    msg: "Seu navegador está bloqueando o acesso à localização deste site.",
    comoResolver: "No iPhone (Safari): toque em 'aA' na barra de endereço → Configurações do Site → Localização → Permitir. No Android (Chrome): toque no cadeado 🔒 ao lado do endereço → Permissões → Localização → Permitir. Depois volte aqui e toque em 'Tentar de novo'.",
  },
  indisponivel: {
    titulo: "GPS sem sinal",
    msg: "A permissão está liberada, mas o aparelho não conseguiu obter a posição.",
    comoResolver: "Costuma acontecer dentro de prédios, subsolo ou com o GPS desligado. Ative a localização do aparelho, chegue perto de uma janela ou saia por alguns segundos e tente de novo.",
  },
  timeout: {
    titulo: "Tempo esgotado ao localizar",
    msg: "O aparelho demorou demais pra encontrar a posição.",
    comoResolver: "Sinal fraco de GPS. Tente de novo — na segunda tentativa o app já usa um modo mais rápido e menos preciso.",
  },
  contexto_inseguro: {
    titulo: "Conexão não segura",
    msg: "Os navegadores só liberam localização em páginas HTTPS.",
    comoResolver: "Abra o app pelo endereço oficial com https:// (não por arquivo local nem http://). Avise o gestor se o link estiver errado.",
  },
  sem_suporte: {
    titulo: "Sem suporte a localização",
    msg: "Este navegador não oferece geolocalização.",
    comoResolver: "Use o navegador padrão do celular (Safari no iPhone, Chrome no Android) atualizado.",
  },
};
const codigoGeoParaMotivo = (err) => {
  if (!err) return "indisponivel";
  if (err.code === 1) return "permissao_negada";
  if (err.code === 3) return "timeout";
  return "indisponivel";
};
// Tenta em duas etapas: alta precisão (rápido) e, se falhar, precisão baixa com mais tempo.
// Sem isso, GPS de prédio fechado falha muito mais do que precisaria.
function obterLocalizacao() {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && !window.isSecureContext) return resolve({ lat: null, lng: null, motivo: "contexto_inseguro" });
    if (!navigator.geolocation) return resolve({ lat: null, lng: null, motivo: "sem_suporte" });
    const sucesso = (p) => resolve({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), precisao: Math.round(p.coords.accuracy) });
    navigator.geolocation.getCurrentPosition(
      sucesso,
      (e1) => {
        if (e1.code === 1) return resolve({ lat: null, lng: null, motivo: "permissao_negada" }); // negou: insistir não adianta
        navigator.geolocation.getCurrentPosition( // 2ª tentativa: mais tolerante
          sucesso,
          (e2) => resolve({ lat: null, lng: null, motivo: codigoGeoParaMotivo(e2) }),
          { timeout: 20000, enableHighAccuracy: false, maximumAge: 60000 },
        );
      },
      { timeout: 8000, enableHighAccuracy: true, maximumAge: 0 },
    );
  });
}
// Estado da permissão (quando o navegador suporta): permite avisar ANTES de tentar
async function permissaoGeo() {
  try { return (await navigator.permissions?.query({ name: "geolocation" }))?.state ?? null; } catch { return null; }
}

/* ============================================================
   FILA OFFLINE DE BATIDAS — IndexedDB (offline-first)
   O app roda no celular do colaborador, que perde sinal (elevador, subsolo, 4G ruim).
   A batida NUNCA pode se perder: se o envio falha, ela entra numa fila persistente e
   é reenviada sozinha quando a conexão volta.

   Persistência: IndexedDB (offline-first, sobrevive a reinício do navegador/celular).
   Fallback: localStorage (navegadores muito antigos) e memória (último recurso).

   Idempotência: cada batida carrega um UUID gerado no cliente (cliente_uuid).
   O banco tem índice único nessa coluna, então reenvio repetido não cria duplicata.

   Background Sync: Service Worker registra 'sync' event para reenviar mesmo
   com o app fechado (quando o navegador suporta Background Sync API).
   ============================================================ */

// --- IndexedDB wrapper para a fila offline ---
const IDB_NAME = 'PontoRenovarDB';
const IDB_VERSION = 1;
const IDB_STORE_FILA = 'fila_batidas';
const IDB_STORE_META = 'metadados';

let _idbReady = null;
let _filaMemoria = [];

function idbAbrir() {
  if (_idbReady) return _idbReady;
  _idbReady = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      resolve(null); // IndexedDB não suportado
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = (ev) => {
      const db = ev.target.result;
      if (!db.objectStoreNames.contains(IDB_STORE_FILA)) {
        const store = db.createObjectStore(IDB_STORE_FILA, { keyPath: 'cliente_uuid' });
        store.createIndex('criadoEm', 'criadoEm', { unique: false });
        store.createIndex('tentativas', 'tentativas', { unique: false });
      }
      if (!db.objectStoreNames.contains(IDB_STORE_META)) {
        db.createObjectStore(IDB_STORE_META, { keyPath: 'chave' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      console.warn('[IndexedDB] Falha ao abrir, usando fallback:', req.error);
      resolve(null);
    };
  });
  return _idbReady;
}

async function idbLerTodos() {
  const db = await idbAbrir();
  if (!db) return _filaMemoria;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_FILA, 'readonly');
    const store = tx.objectStore(IDB_STORE_FILA);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => {
      console.warn('[IndexedDB] Erro ao ler fila:', req.error);
      resolve(_filaMemoria);
    };
  });
}

async function idbGravarTodos(itens) {
  _filaMemoria = itens; // fallback em memória sempre atualizado
  const db = await idbAbrir();
  if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_FILA, 'readwrite');
    const store = tx.objectStore(IDB_STORE_FILA);
    // Limpa e regrava tudo (simples e confiável para fila pequena)
    const clearReq = store.clear();
    clearReq.onsuccess = () => {
      for (const item of itens) {
        store.put(item);
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => {
      console.warn('[IndexedDB] Erro ao gravar fila:', tx.error);
      resolve(); // não trava o app
    };
  });
}

async function idbAdicionar(item) {
  _filaMemoria.push(item);
  const db = await idbAbrir();
  if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_FILA, 'readwrite');
    const store = tx.objectStore(IDB_STORE_FILA);
    store.put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => {
      console.warn('[IndexedDB] Erro ao adicionar:', tx.error);
      resolve();
    };
  });
}

async function idbRemover(uuid) {
  _filaMemoria = _filaMemoria.filter(i => i.cliente_uuid !== uuid);
  const db = await idbAbrir();
  if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_FILA, 'readwrite');
    const store = tx.objectStore(IDB_STORE_FILA);
    store.delete(uuid);
    tx.oncomplete = () => resolve();
    tx.onerror = () => {
      console.warn('[IndexedDB] Erro ao remover:', tx.error);
      resolve();
    };
  });
}

async function idbAtualizar(uuid, patch) {
  const item = _filaMemoria.find(i => i.cliente_uuid === uuid);
  if (item) Object.assign(item, patch);
  const db = await idbAbrir();
  if (!db) return;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_FILA, 'readwrite');
    const store = tx.objectStore(IDB_STORE_FILA);
    const getReq = store.get(uuid);
    getReq.onsuccess = () => {
      const existing = getReq.result;
      if (existing) {
        store.put({ ...existing, ...patch });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => {
      console.warn('[IndexedDB] Erro ao atualizar:', tx.error);
      resolve();
    };
  });
}

// API pública (mesma interface do localStorage antigo)
async function lerFila() {
  return await idbLerTodos();
}

async function gravarFila(itens) {
  await idbGravarTodos(itens);
}

const enfileirar = async (item) => {
  await idbAdicionar(item);
  return await lerFila();
};

const removerDaFila = async (uuid) => {
  await idbRemover(uuid);
  return await lerFila();
};

const atualizarItemFila = async (uuid, patch) => {
  await idbAtualizar(uuid, patch);
  return await lerFila();
};

// Erro de rede (não de regra de negócio) = candidato à fila
const ehFalhaDeRede = (e) =>
  e instanceof TypeError || /failed to fetch|networkerror|tempo esgotado|load failed|network request failed/i.test(e?.message || "");

// Inicializa IndexedDB ao carregar o módulo (não bloqueia)
idbAbrir().catch(() => { /* falha silenciosa, usa memória */ });

/* Sessão expirada: o JWT do Supabase vence (1h por padrão). Sem tratamento, o app
   passava a falhar com erros crus. Agora existe um aviso claro e logout controlado. */
let _aoExpirarSessao = null;
const registrarHandlerSessao = (fn) => { _aoExpirarSessao = fn; };
function jwtExpiraEm(token) {
  try {
    const p = JSON.parse(atob(String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    return p.exp ? p.exp * 1000 : null;
  } catch { return null; }
}

/* ---------- "manter conectado": a sessao lembrada no proprio aparelho ----------
   O access_token do Supabase vive 1 hora e o app nao guardava nada em lugar
   nenhum. Na pratica, quem recarregava a pagina — ou so fechava a aba — tinha
   que digitar e-mail e senha de novo. Num app de ponto, aberto quatro vezes por
   dia no celular, esse era o maior atrito do sistema inteiro.
   Agora, e SO se a pessoa marcar a caixa na tela de login, guardamos aqui no
   aparelho o refresh_token do Supabase (e exatamente o que o SDK oficial faz).
   Regras da casa:
   - caixa desmarcada nao grava nada e ainda apaga o que houvesse gravado;
   - a lembranca vence sozinha depois de 30 dias;
   - sair() apaga, e o servidor recusar a renovacao tambem apaga;
   - o refresh_token do Supabase e rotativo: cada renovacao devolve um novo e
     queima o anterior, entao sempre regravamos o que voltou.
   Nunca guardamos senha no aparelho, e o access_token continua so na memoria. */
const SESSAO_KEY = "pontorenovar.sessao.v1";
const LEMBRANCA_DIAS = 30;
let _sessaoMemoria = null;
let _ultimaRenovacao = 0;   // trava: nunca renovar duas vezes em menos de 20s, pra nao virar laco
let _storageOk = null;
function storageDisponivel() {
  if (_storageOk !== null) return _storageOk;
  try {
    const k = "__t"; window.localStorage.setItem(k, "1"); window.localStorage.removeItem(k);
    _storageOk = true;
  } catch { _storageOk = false; }
  return _storageOk;
}

function gravarSessaoLembrada(dados) {
  const pacote = { ...dados, salvoEm: Date.now() };
  _sessaoMemoria = pacote;
  if (storageDisponivel()) {
    try { window.localStorage.setItem(SESSAO_KEY, JSON.stringify(pacote)); } catch { /* cota cheia: segue em memoria */ }
  }
  return pacote;
}

function esquecerSessao() {
  _sessaoMemoria = null;
  if (!storageDisponivel()) return;
  try { window.localStorage.removeItem(SESSAO_KEY); } catch {}
}

function lerSessaoLembrada(agora = Date.now()) {
  let d = _sessaoMemoria;
  if (storageDisponivel()) {
    try { d = JSON.parse(window.localStorage.getItem(SESSAO_KEY) || "null"); } catch { d = null; }
  }
  if (!d || typeof d.refresh !== "string" || !d.refresh.trim()) return null;
  if (agora - Number(d.salvoEm || 0) > LEMBRANCA_DIAS * 86400000) { esquecerSessao(); return null; }
  return d;
}

async function sbFetch(token, path, { method = "GET", body, headers = {} } = {}) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000); // request pendurada não pode parecer travamento de tela
  try {
    const r = await fetch(`${SUPA.url}${path}`, {
      method,
      headers: { apikey: SUPA.anonKey, Authorization: `Bearer ${token || SUPA.anonKey}`, "Content-Type": "application/json", ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    if (!r.ok) {
      const txt = await r.text();
      if (r.status === 401 && /jwt|token|expired/i.test(txt)) {
        if (_aoExpirarSessao) _aoExpirarSessao();
        throw Object.assign(new Error("Sua sessão expirou. Entre novamente pra continuar."), { sessaoExpirada: true });
      }
      throw new Error(`Supabase ${r.status}: ${txt}`);
    }
    // return=minimal responde 201 com corpo VAZIO (não 204) — corpo vazio é sucesso, nunca erro de parse
    const texto = await r.text();
    if (!texto) return null;
    try { return JSON.parse(texto); } catch { return texto; }
  } catch (e) {
    if (e.name === "AbortError") throw new Error(`Tempo esgotado (12s) em ${method} ${path.split("?")[0]} — o banco pode estar com lock ou a rede instável.`);
    throw e;
  } finally { clearTimeout(timer); }
}
const sbSelect = (t, tab, q = "select=*") => sbFetch(t, `/rest/v1/${tab}?${q}`);
const sbInsert = (t, tab, rows, minimal = false) => sbFetch(t, `/rest/v1/${tab}`, { method: "POST", body: rows, headers: { Prefer: minimal ? "return=minimal" : "return=representation" } });
const sbUpsert = (t, tab, rows, conflict, ignoreDup = false) => sbFetch(t, `/rest/v1/${tab}?on_conflict=${conflict}`, { method: "POST", body: rows, headers: { Prefer: `resolution=${ignoreDup ? "ignore" : "merge"}-duplicates,return=representation` } });
const sbUpdate = (t, tab, filtro, patch) => sbFetch(t, `/rest/v1/${tab}?${filtro}`, { method: "PATCH", body: patch, headers: { Prefer: "return=representation" } });
// Upload pro bucket privado "anexos" com path {uid}/{timestamp}_{nome} (padrão das policies via storage.foldername).
// POST cria objeto novo (o path é sempre único pelo timestamp); PUT é pra sobrescrever path existente.
async function sbUpload(token, uid, file) {
  const problema = validarArquivo(file); // tipo e tamanho conferidos antes de qualquer upload
  if (problema) throw new Error(problema);
  const nomeLimpo = nomeArquivoSeguro(file.name.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
  const path = `${uid}/${Date.now()}_${nomeLimpo}`;
  const r = await fetch(`${SUPA.url}/storage/v1/object/anexos/${path}`, {
    method: "POST",
    headers: { apikey: SUPA.anonKey, Authorization: `Bearer ${token}`, "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  if (!r.ok) throw new Error(`Upload falhou (${r.status}): ${await r.text()}`);
  return path; // gravado em anexo_url; leitura via URL assinada (gestor/dono, conforme policies)
}
// O bucket "anexos" e privado: pra abrir um arquivo o app pede uma URL assinada,
// que vale poucos minutos. Assim o link nao pode ser repassado por engano nem
// indexado, e a leitura continua valendo as policies (dono da pasta ou gestor).
async function sbUrlAssinada(token, path, segundos = 120, bucket = "anexos") {
  const r = await fetch(`${SUPA.url}/storage/v1/object/sign/${bucket}/${path}`, {
    method: "POST",
    headers: { apikey: SUPA.anonKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: segundos }),
  });
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${await r.text()}`);
  const d = await r.json();
  const rel = d.signedURL || d.signedUrl;
  if (!rel) throw new Error("O servidor não devolveu o link do arquivo.");
  return `${SUPA.url}/storage/v1${rel.startsWith("/") ? "" : "/"}${rel}`;
}

// Foto de perfil: sobe o JPEG ja reduzido pro bucket privado "fotos-perfil".
// O caminho e sempre da pasta do dono; a policy do bucket recusa o resto.
async function sbUploadFotoPerfil(token, path, blob) {
  const r = await fetch(SUPA.url + "/storage/v1/object/" + FOTO_PERFIL.bucket + "/" + path, {
    method: "POST",
    headers: { apikey: SUPA.anonKey, Authorization: "Bearer " + token, "Content-Type": "image/jpeg", "x-upsert": "false" },
    body: blob,
  });
  if (!r.ok) {
    const txt = await r.text();
    if (/bucket not found/i.test(txt)) throw new Error("A foto de perfil ainda não foi ligada no sistema. Peça ao gestor para aplicar a atualização (foto de perfil) e tente de novo.");
    throw new Error("Upload da foto falhou (" + r.status + "): " + txt);
  }
  return path;
}
// Apaga a foto antiga depois da troca (melhor esforco: se falhar, a nova ja vale).
async function sbApagarFotoPerfil(token, path) {
  const r = await fetch(SUPA.url + "/storage/v1/object/" + FOTO_PERFIL.bucket, {
    method: "DELETE",
    headers: { apikey: SUPA.anonKey, Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: [path] }),
  });
  if (!r.ok) throw new Error("Não foi possível apagar a foto antiga (" + r.status + ").");
}

const sbRpc = (t, fn, args) => sbFetch(t, `/rest/v1/rpc/${fn}`, { method: "POST", body: args });
async function sbSignUp(email, password) {
  const r = await fetch(`${SUPA.url}/auth/v1/signup`, {
    method: "POST", headers: { apikey: SUPA.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.msg || j.error || `Falha no cadastro (HTTP ${r.status})`);
  return j; // com confirmação de e-mail desativada: { access_token, user }; ativada: só { user }
}
// Chamada às Edge Functions do Supabase (rodam no servidor; service_role fica lá, nunca aqui)
async function sbFuncao(token, nome, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const r = await fetch(`${SUPA.url}/functions/v1/${nome}`, {
      method: "POST",
      headers: { apikey: SUPA.anonKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body), signal: ctrl.signal,
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.erro || `Falha no servidor de verificação (HTTP ${r.status}).`);
    return j;
  } catch (e) {
    if (e.name === "AbortError") throw new Error("O servidor de verificação não respondeu (20s).");
    throw e;
  } finally { clearTimeout(timer); }
}

/* ============================================================
   BIOMETRIA NATIVA VIA WEBAUTHN (Face ID / digital do próprio aparelho — BYOD)
   O dado biométrico NUNCA sai do sensor do dispositivo: o aparelho faz a checagem
   localmente e devolve só uma assinatura criptográfica. Guardamos apenas
   credential ID + chave PÚBLICA + contador.
   ============================================================ */
const bufToB64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlToBuf = (s) => {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0)).buffer;
};
const randomChallenge = () => crypto.getRandomValues(new Uint8Array(32));

const bioSuportado = () => typeof window !== "undefined" && !!window.PublicKeyCredential;
const bioContextoSeguro = () => typeof window !== "undefined" && window.isSecureContext;
// Diagnóstico único usado em toda a UI — mensagens honestas, sem promessa falsa
function bioDiagnostico() {
  if (!bioSuportado()) return { ok: false, motivo: "sem_suporte", msg: "Este navegador/dispositivo não suporta WebAuthn (biometria nativa). Use o navegador padrão do celular (Safari no iOS, Chrome no Android) atualizado." };
  if (!bioContextoSeguro()) return { ok: false, motivo: "inseguro", msg: "A biometria exige conexão segura (HTTPS). Abrindo o app por HTTP ou por arquivo local, o navegador bloqueia o Face ID/digital por segurança." };
  return { ok: true };
}
async function bioPlataformaDisponivel() {
  try { return await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.() ?? false; }
  catch { return false; }
}

// Cadastro da credencial (navigator.credentials.create)
async function bioRegistrar(user, token, demo) {
  const d = bioDiagnostico();
  if (!d.ok) throw new Error(d.msg);
  // Challenge vem do BACKEND (anti-replay). Em modo demo não há backend: usa local.
  let challengeBytes;
  if (demo) challengeBytes = randomChallenge();
  else {
    const { challenge } = await sbFuncao(token, "verificar-biometria", { acao: "challenge", tipo: "create" });
    challengeBytes = new Uint8Array(b64urlToBuf(challenge));
  }
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: challengeBytes,
      rp: { name: "PONTO RENOVAR", id: window.location.hostname },
      user: { id: new TextEncoder().encode(user.id), name: user.email || user.nome, displayName: user.nome },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
      timeout: 60000,
      attestation: "none", // não pedimos atestado do fabricante: menos dado pessoal trafegando
    },
  });
  if (!cred) throw new Error("O cadastro da biometria foi cancelado.");
  let chavePublica = null, algoritmo = null;
  try { const pk = cred.response.getPublicKey?.(); if (pk) chavePublica = bufToB64url(pk); } catch {}
  try { algoritmo = cred.response.getPublicKeyAlgorithm?.() ?? null; } catch {}
  if (!chavePublica && !demo) {
    throw new Error("Seu navegador não expôs a chave pública da credencial, então a validação no servidor não seria possível. Atualize o navegador do celular e tente de novo.");
  }
  return { credentialId: bufToB64url(cred.rawId), chavePublica, algoritmo };
}

// Verificação no momento da batida (navigator.credentials.get)
async function bioVerificar(credenciais, token, demo) {
  const d = bioDiagnostico();
  if (!d.ok) throw Object.assign(new Error(d.msg), { motivo: d.motivo });
  if (!credenciais.length) throw Object.assign(new Error("Você ainda não cadastrou a biometria neste aparelho. Abra 🔐 LGPD → Biometria pra configurar."), { motivo: "sem_credencial" });
  // 1) desafio gerado NO SERVIDOR (validade 2 min, uso único) — impede replay
  let challengeBytes;
  if (demo) challengeBytes = randomChallenge();
  else {
    try {
      const { challenge } = await sbFuncao(token, "verificar-biometria", { acao: "challenge", tipo: "get" });
      challengeBytes = new Uint8Array(b64urlToBuf(challenge));
    } catch (e) { throw Object.assign(new Error(`Não foi possível falar com o servidor de verificação. ${mensagemAmigavel(e)}`), { motivo: "servidor_indisponivel" }); }
  }
  try {
    const asrt = await navigator.credentials.get({
      publicKey: {
        challenge: challengeBytes,
        rpId: window.location.hostname,
        allowCredentials: credenciais.map(c => ({ type: "public-key", id: b64urlToBuf(c.credentialId), transports: ["internal"] })),
        userVerification: "required", // exige Face ID/digital/PIN — não aceita só presença
        timeout: 60000,
      },
    });
    if (!asrt) throw new Error("Verificação cancelada.");
    const credentialId = bufToB64url(asrt.rawId);
    // 2) modo demo: sem backend, fica só a checagem local do aparelho (rotulada com honestidade)
    if (demo) return { credentialId, metodo: "webauthn_local" };
    // 3) VALIDAÇÃO CRIPTOGRÁFICA NO SERVIDOR: challenge, origem, rpIdHash, flags, assinatura e signCount
    const resp = await sbFuncao(token, "verificar-biometria", {
      acao: "verificar",
      credentialId,
      clientDataJSON: bufToB64url(asrt.response.clientDataJSON),
      authenticatorData: bufToB64url(asrt.response.authenticatorData),
      signature: bufToB64url(asrt.response.signature),
    });
    if (!resp.aprovado) {
      throw Object.assign(new Error(resp.erro || "O servidor não aprovou a verificação biométrica."), { motivo: resp.alertaClone ? "clone" : "servidor_rejeitou" });
    }
    return { credentialId, metodo: "webauthn_servidor", origemFixada: !!resp.origemFixada };
  } catch (e) {
    if (e.name === "NotAllowedError") throw Object.assign(new Error("Biometria não confirmada (cancelada ou tempo esgotado). Tente de novo."), { motivo: "cancelado" });
    if (e.motivo) throw e;
    const bruto = String(e?.message || e || "");
     if (/failed to fetch|load failed|network ?error|ERR_INTERNET_DISCONNECTED|networkrequest/i.test(bruto)) {
        throw Object.assign(new Error("Sem conexão com o servidor. Verifique sua internet e tente de novo."), { motivo: "rede" });
     }
     throw Object.assign(new Error(`A verificação biométrica não pôde ser concluída. ${mensagemAmigavel(e)} [ref: ${e && e.name} - ${bruto.slice(0,140)}]`), { motivo: "erro" });
  }
}

const mapCred = (r) => ({ id: r.id, userId: r.usuario_id, credentialId: r.credential_id, dispositivo: r.dispositivo, criadoEm: r.criado_em, ultimoUso: r.ultimo_uso });

async function sbResetSenha(email) {
  // Método nativo do Supabase Auth: envia e-mail de recuperação. redirectTo volta pro próprio app.
  const r = await fetch(`${SUPA.url}/auth/v1/recover`, {
    method: "POST", headers: { apikey: SUPA.anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, redirect_to: typeof window !== "undefined" ? window.location.origin + window.location.pathname : undefined }),
  });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.msg || j.error_description || "Não foi possível enviar o e-mail de recuperação."); }
  return true; // Supabase sempre responde ok pra não revelar se o e-mail existe
}

async function sbLogin(email, password) {
  const r = await fetch(`${SUPA.url}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: SUPA.anonKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error_description || j.msg || "Falha no login");
  return j; // { access_token, user: { id, email } }
}

/* Renovacao silenciosa: troca o refresh_token por um access_token novo. E o
   mesmo endereco do login, so muda o grant_type. Se o Supabase recusar (token
   ja usado, senha trocada, sessao revogada no painel) a marca sessaoMorta avisa
   quem chamou que a lembranca acabou — diferente de uma queda de rede, em que a
   lembranca continua valendo pra proxima tentativa. */
async function sbRenovarSessao(refreshToken) {
  const r = await fetch(`${SUPA.url}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: SUPA.anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  const j = await r.json().catch(() => ({}));
 /* sessaoMorta so quando o proprio Supabase recusa (4xx). Erro de servidor
     (5xx) ou queda de rede nao apagam a lembranca: e so tentar de novo. */
  if (!r.ok || !j.access_token) throw Object.assign(new Error(j.error_description || j.msg || "Não foi possível retomar sua sessão."), { sessaoMorta: r.status >= 400 && r.status < 500 });
  return j; // { access_token, refresh_token, user }
}

/* Mapas linha do banco ↔ formato interno do app */
// Data de HOJE no relógio do aparelho. toISOString() usa o horário de Londres e, depois das 21h em Brasília, devolvia o dia seguinte.
const hojeStr = () => dataISO(new Date());

/* ============================================================
   SANITIZAÇÃO E VALIDAÇÃO DE ENTRADAS
   O React já escapa tudo que renderiza (não usamos innerHTML em lugar nenhum),
   então XSS por renderização não se aplica. Estas funções cuidam do resto:
   limitam tamanho, removem caracteres de controle/invisíveis usados em ataques
   de homoglifo e injeção, e validam formato antes de gravar no banco.
   ============================================================ */
const LIMITES = { nome: 80, email: 120, cargo: 60, texto: 2000, obs: 300, dispositivo: 60, valorMax: 1000000 };
function limparTexto(v, max = LIMITES.texto) {
  if (v === null || v === undefined) return "";
  return String(v)
    .replace(/[\u0000-\u001F\u007F]/g, " ")     // caracteres de controle
    .replace(/[\u200B-\u200F\u2028-\u202E\uFEFF]/g, "") // invisíveis / bidi override
    .trim()
    .slice(0, max);
}
const emailValido = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim()) && String(v).length <= LIMITES.email;
const uuidValido = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ""));
const dataValida = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) && !isNaN(new Date(v + "T12:00:00"));
function numeroValido(v, { min = 0, max = LIMITES.valorMax } = {}) {
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}
// Uploads: tipo e tamanho conferidos ANTES de subir pro Storage
const UPLOAD = { maxBytes: 8 * 1024 * 1024, tipos: ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"] };
function validarArquivo(file) {
  if (!file) return "Nenhum arquivo selecionado.";
  if (file.size > UPLOAD.maxBytes) return `Arquivo muito grande (${(file.size / 1048576).toFixed(1)} MB). O limite é 8 MB.`;
  const tipo = (file.type || "").toLowerCase();
  const extOk = /\.(jpe?g|png|webp|heic|pdf)$/i.test(file.name || "");
  if (!UPLOAD.tipos.includes(tipo) && !extOk) return "Formato não aceito. Envie imagem (JPG, PNG, WEBP, HEIC) ou PDF.";
  return null;
}
// nome de arquivo seguro pro Storage (evita path traversal e caracteres estranhos)
const nomeArquivoSeguro = (nome) => String(nome || "arquivo")
  .replace(/[\/\\]/g, "_").replace(/\.{2,}/g, ".").replace(/[^\w.\-]/g, "_").slice(0, 80);
/* ---------- foto de perfil do colaborador ----------
   Cada pessoa coloca a propria foto (camera ou galeria). A imagem e cortada
   em quadrado e reduzida no aparelho (512px, JPEG) antes de subir: isso
   tambem apaga os metadados da foto original (localizacao, aparelho).
   Guardada no bucket PRIVADO "fotos-perfil", na pasta do proprio dono
   ({uid}/perfil/{timestamp}.jpg); o caminho fica em usuarios.foto_path.
   Quem ve: so quem esta logado no app (URL assinada). Quem troca: so o
   dono, via RPC definir_minha_foto (migracao 20261222213000). Sem a
   migracao aplicada, o app segue com as iniciais e avisa em portugues. */
const FOTO_PERFIL = { bucket: "fotos-perfil", maxBytes: 8 * 1024 * 1024, lado: 512,
  tipos: ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif"] };
function validarFotoPerfil(file) {
  if (!file) return "Nenhuma foto selecionada.";
  if (file.size > FOTO_PERFIL.maxBytes) return "Foto muito grande (" + (file.size / 1048576).toFixed(1) + " MB). O limite é 8 MB.";
  const tipo = (file.type || "").toLowerCase();
  const extOk = /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name || "");
  if (!FOTO_PERFIL.tipos.includes(tipo) && !extOk) return "Formato não aceito. Envie uma foto JPG, PNG ou WEBP.";
  return null;
}
const caminhoFotoPerfil = (uid, ts) => uid + "/perfil/" + ts + ".jpg";
function fotoPathValido(path, uid) {
  return uuidValido(uid) && typeof path === "string" &&
    new RegExp("^" + uid + "/perfil/[0-9]+\\.jpg$").test(path);
}

const mapMarc = (r) => ({ nsr: r.nsr, userId: r.usuario_id, tipo: r.tipo, ts: r.ts, lat: r.lat, lng: r.lng, foto: null, facialOk: !!r.facial_ok, metodo: r.metodo_verificacao || null, offline: !!r.offline, criadoEm: r.criado_em || null, geoStatus: r.geo_status || null });
const mapFalta = (r) => ({ id: r.id, userId: r.usuario_id, data: r.data, justificada: !!r.justificada, motivo: r.motivo });
const mapJust = (r) => ({ id: r.id, userId: r.usuario_id, data: r.criado_em, texto: r.descricao, anexo: r.anexo_url ? { nome: r.anexo_url.split("/").pop().replace(/^\d+_/, ""), path: r.anexo_url } : null, status: r.status });
const mapAte = (r) => ({ id: r.id, userId: r.usuario_id, data: r.criado_em, nome: r.anexo_url ? r.anexo_url.split("/").pop().replace(/^\d+_/, "") : "atestado", path: r.anexo_url, preview: null, obs: r.cid, status: r.status });
const mapFer = (r) => ({ id: r.id, userId: r.usuario_id, inicio: r.data_inicio, dias: r.dias, status: r.status });
const mapLog = (r) => ({ ts: r.ts, userId: r.usuario_id || "sistema", acao: r.acao, detalhe: r.detalhe });
const mapLocal = (r) => ({ id: r.id, nome: r.nome, latitude: r.latitude, longitude: r.longitude, raio: r.raio_metros, ativo: r.ativo });
const mapConvite = (r) => ({ id: r.id, token: r.token, nome: r.nome, email: r.email, cargo: r.cargo, tipo: r.tipo, usado: r.usado, expiraEm: r.expira_em, dataAdmissao: r.data_admissao, telefone: r.telefone || "" });
const mapFolga = (r) => ({ id: r.id, userId: r.usuario_id, horas: +r.horas_solicitadas, dataFolga: r.data_folga_pretendida, status: r.status, decididoEm: r.decidido_em });
/* Saldo do banco de horas: apurado nas marcações − debitado em folgas aprovadas */
function saldoBanco(userId, registros, faltas, folgas) {
  const apurado = analisarAssiduidade(userId, registros, faltas).saldoMin;
  const debitado = folgas.filter(f => f.userId === userId && f.status === "aprovada").reduce((s, f) => s + Math.round(f.horas * 60), 0);
  return { apurado, debitado, disponivel: apurado - debitado };
}
/* Resumo dos ultimos 7 dias do banco de horas. Mesma conta do saldo, nos dois
   pontos: hoje e o fim do dia anterior a janela. So le o passado, nao muda
   nenhum dia antigo. Folga aprovada dentro da janela conta como debito. */
function resumoBancoSemana(userId, registros, faltas, folgas, hojeIso, dias = 7) {
  const fmt = (m) => `${m < 0 ? "-" : ""}${Math.floor(Math.abs(m) / 60)}h${String(Math.abs(m) % 60).padStart(2, "0")}`;
  const d = new Date(hojeIso + "T12:00:00");
  d.setDate(d.getDate() - dias);
  const corte = dataISO(d);
  const regsAntes = registros.filter(r => dataISO(new Date(r.ts)) <= corte);
  const ganhoMin = analisarAssiduidade(userId, registros, []).saldoMin - analisarAssiduidade(userId, regsAntes, []).saldoMin;
  const folgaMin = folgas
    .filter(f => f.userId === userId && f.status === "aprovada" && dataISO(dataLocal(f.inicio)) > corte && dataISO(dataLocal(f.inicio)) <= hojeIso)
    .reduce((s, f) => s + Math.round(f.horas * 60), 0);
  const liquidoMin = ganhoMin - folgaMin;
  const saldoAtual = saldoBanco(userId, registros, faltas, folgas).disponivel;
  const texto = ganhoMin === 0 && folgaMin === 0
    ? `Nos últimos ${dias} dias não houve movimento no banco de horas.`
    : `Nos últimos ${dias} dias o banco ${liquidoMin >= 0 ? "cresceu" : "diminuiu"} ${fmt(Math.abs(liquidoMin))}` +
      ` (marcações ${fmt(ganhoMin)}, folgas usadas ${fmt(folgaMin)}). Saldo disponível: ${fmt(saldoAtual)}.`;
  return { corte, ganhoMin, folgaMin, liquidoMin, saldoAtual, texto };
}
/* Autoteste do aviso no celular: diz o que o app consegue ver deste aparelho. */
function diagnosticoPush({ suporte, permissao, inscrito }) {
  if (!suporte) return { ok: false, msg: "este aparelho ou navegador não permite aviso do celular" };
  if (permissao === "denied") return { ok: false, msg: "aviso bloqueado nas configurações do navegador" };
  if (permissao !== "granted") return { ok: false, msg: "ainda não ativado: toque em Ativar lembretes" };
  if (!inscrito) return { ok: false, msg: "permitido, mas sem inscrição neste aparelho: abra o app de novo" };
  return { ok: true, msg: "ativo neste aparelho" };
}
/* ---- Radar de conformidade da jornada -------------------------------------
   Varre as marcações e aponta os limites legais que mais geram passivo:
   interjornada de 11h (CLT art. 66), 2h de extras no dia (CLT art. 59),
   extras acima do contratual na semana (CF art. 7º XIII), intervalo
   intrajornada (CLT art. 71), 7 dias seguidos sem repouso (CLT art. 67) e
   dia sem par entrada/saída (CLT art. 74 §2º). É informativo: não bloqueia
   marcação nenhuma e não substitui a análise do contador/jurídico. */
const CONF = { interjornada: 11 * 60, extrasDia: 2 * 60, extrasSemana: 2 * 60, intervalo: 60, seguidos: 6 };
// Minutos produtivos do dia: presença menos o intervalo descontado (mesma regra do banco de horas)
function produtivasDoDia(regs, exp) {
  const pares = Math.min(regs.filter((r) => r.tipo === "entrada").length, regs.filter((r) => r.tipo === "saida").length);
  const desconto = exp.intervaloMin > 0
    ? (pares <= 1 ? exp.intervaloMin : (pares === 2 && exp.lancheMin ? exp.lancheMin : 0))
    : 0;
  return { pares, min: minutosDia(regs) - desconto };
}
function alertasConformidade(userId, registros) {
  const dias = agruparPorDia(registros, userId);
  const chaves = Object.keys(dias).sort((a, b) => new Date(dias[a][0].ts) - new Date(dias[b][0].ts));
  const alertas = [], semanas = {};
  let seq = 0, anterior = null;
  chaves.forEach((k, idx) => {
    const regs = dias[k];
    const dt = new Date(regs[0].ts);
    const exp = expedienteDoDia(dt);
    const info = produtivasDoDia(regs, exp);
    const min = info.min, iso = dataISO(dt);
    const add = (tipo, texto, base) => alertas.push({ userId, data: iso, dia: k, tipo, texto, base });
    const ent = regs.filter((r) => r.tipo === "entrada").map((r) => new Date(r.ts));
    const sai = regs.filter((r) => r.tipo === "saida").map((r) => new Date(r.ts));
    if (ent.length !== sai.length) add("marcacao", ent.length + " entrada(s) e " + sai.length + " saída(s): dia sem par completo", "CLT art. 74 §2º");
    if (exp.jornadaMin > 0 && min - exp.jornadaMin > CONF.extrasDia) add("extras", hmm(min - exp.jornadaMin) + " de horas extras no dia", "CLT art. 59: limite de 2h por dia");
    if (exp.jornadaMin === 0 && min > 0) add("repouso", hmm(min) + " trabalhados em " + String(exp.rotulo).replace(" — fechado", ""), "CLT art. 67 e 70: compensar ou pagar em dobro");
    if (info.pares >= 2 && min > 6 * 60 && ent[1] && sai[0]) {
      const pausa = Math.round((ent[1] - sai[0]) / 60000);
      if (pausa < CONF.intervalo) add("intervalo", "intervalo de " + pausa + " min em jornada de " + hmm(min), "CLT art. 71: mínimo de 1h acima de 6h");
    }
    if (idx > 0) {
      const saiAnt = dias[chaves[idx - 1]].filter((r) => r.tipo === "saida").map((r) => new Date(r.ts)).pop();
      if (saiAnt && ent[0]) {
        const descanso = Math.round((ent[0] - saiAnt) / 60000);
        if (descanso > 0 && descanso < CONF.interjornada) add("interjornada", hmm(descanso) + " entre a saída de " + chaves[idx - 1] + " e a entrada deste dia", "CLT art. 66: mínimo de 11h");
      }
    }
    const meiaNoite = new Date(iso + "T00:00:00");
    seq = anterior && Math.round((meiaNoite - anterior) / 86400000) === 1 ? seq + 1 : 1;
    anterior = meiaNoite;
    if (seq === CONF.seguidos + 1) add("repouso", seq + "º dia seguido de trabalho, sem repouso semanal", "CLT art. 67: 1 dia de descanso a cada 7");
    const sem = chaveSemana(dt);
    semanas[sem] = semanas[sem] || { min: 0, prev: 0, diasComTrabalho: 0 };
    semanas[sem].min += min;
    semanas[sem].prev += exp.jornadaMin;
    if (min > 0) semanas[sem].diasComTrabalho++;
  });
  Object.keys(semanas).forEach((ini) => {
    const s = semanas[ini];
    // Repouso semanal: a lei do dia em que a semana termina diz quantos dias de descanso são devidos (2 desde 16/12/2026).
    const fimSem = new Date(ini + "T00:00:00"); fimSem.setDate(fimSem.getDate() + 6);
    const lei = leiJornadaEm(dataISO(fimSem));
    if (lei.repousoDias >= 2 && ini >= LEI_JORNADA.find((l) => l.repousoDias >= 2).desde && 7 - s.diasComTrabalho < lei.repousoDias) alertas.push({
      userId, data: ini, dia: "semana de " + fmtData(ini), tipo: "repouso",
      texto: s.diasComTrabalho + " dias com trabalho: sobrou " + (7 - s.diasComTrabalho) + " dia de descanso, a lei pede " + lei.repousoDias,
      base: lei.base + ": 2 dias de repouso por semana (regime diferente só por acordo ou convenção coletiva)",
    });
    if (s.min - s.prev > CONF.extrasSemana) alertas.push({
      userId, data: ini, dia: "semana de " + fmtData(ini), tipo: "semana",
      texto: hmm(s.min - s.prev) + " além do contratual na semana (" + hmm(s.min) + " trabalhados)",
      base: "CF art. 7º XIII e CLT art. 59: banco de horas ou pagamento como extra",
    });
  });
  return alertas.sort((a, b) => (a.data < b.data ? -1 : 1));
}
/* Vigia da lei sobre o HORÁRIO programado: para cada limite da tabela LEI_JORNADA que já vale ou começa em
   até `antecedenciaDias`, soma a semana programada (expedienteDoDia, sem feriados) a partir da data do limite e
   avisa se passa do máximo semanal, do máximo diário ou se sobra menos descanso do que a lei pede.
   Só avisa: não muda horário nenhum. A troca do horário é decisão do dono, com o contador. */
function avisosLeiJornada(hojeIso, antecedenciaDias = 120) {
  const hoje = String(hojeIso || "").slice(0, 10);
  const limite = new Date(hoje + "T00:00:00"); limite.setDate(limite.getDate() + antecedenciaDias);
  const ate = dataISO(limite);
  const salvaFeriados = FERIADOS_NOMES; FERIADOS_NOMES = {};
  const avisos = [];
  try {
    LEI_JORNADA.forEach((lei, i) => {
      const proxima = LEI_JORNADA[i + 1];
      if (lei.desde > ate) return;                          // começa muito longe ainda
      if (proxima && proxima.desde <= hoje) return;          // já foi substituída
      const ini = lei.desde > hoje ? lei.desde : hoje;
      // primeira segunda-feira a partir do início, para medir uma semana cheia
      const d0 = new Date(ini + "T00:00:00"); while (d0.getDay() !== 1) d0.setDate(d0.getDate() + 1);
      // Só contam os dias que caem nesta lei; uma semana que atravessa a troca de lei não é somada.
      let semanaMin = 0, diasComExpediente = 0, diasDaLei = 0, excessoDia = null;
      for (let k = 0; k < 7; k++) {
        const dia = new Date(d0); dia.setDate(d0.getDate() + k);
        const iso = dataISO(dia);
        if (leiJornadaEm(iso).desde !== lei.desde) continue;
        diasDaLei++;
        const j = expedienteDoDia(dia).jornadaMin;
        semanaMin += j; if (j > 0) diasComExpediente++;
        const limDia = limiteDiarioMinEm(iso);
        if (j > limDia && (!excessoDia || j > excessoDia.j)) excessoDia = { j, limDia, cct: !!convencaoEm(iso) };
      }
      const semanaCheia = diasDaLei === 7;
      const problemas = [];
      if (semanaCheia && semanaMin > lei.semanalMax * 60) problemas.push("o horário programado soma " + hmm(semanaMin) + " por semana e a lei permite " + lei.semanalMax + "h");
      if (excessoDia) problemas.push("há dia com " + hmm(excessoDia.j) + " de trabalho e o limite é " + hmm(excessoDia.limDia) + " por dia" + (excessoDia.cct ? " pela convenção" : "") + " (acima disso só pagando como extra)");
      if (semanaCheia && 7 - diasComExpediente < lei.repousoDias) problemas.push("sobram " + (7 - diasComExpediente) + " dia(s) de descanso e a lei pede " + lei.repousoDias);
      if (problemas.length) avisos.push({ desde: lei.desde, jaVale: lei.desde <= hoje, base: lei.base, problemas });
    });
  } finally { FERIADOS_NOMES = salvaFeriados; }
  return avisos;
}
// Distância em metros entre dois pontos (fórmula de Haversine)
function haversineM(lat1, lon1, lat2, lon2) {
  const R = 6371000, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
/* ============================================================
   FOLHA DE PAGAMENTO 2026 — conferência gerencial
   Fontes: INSS Portaria Interministerial MPS/MF (vigência jan/2026);
   IRRF: Art. 3º da Lei 9.250/1995 alterado pela Lei 15.270/2025 (Reforma da Renda).
   Valores conferidos em fontes contábeis (Contabilizei, CRC) em 17/07/2026.
   ⚠ Editar aqui quando as tabelas mudarem (reajuste anual).
   ============================================================ */
const TABELAS_2026 = {
  inss: { // progressivo por faixa; teto de desconto R$ 988,09
    faixas: [
      { ate: 1621.00, aliq: 0.075 },
      { ate: 2902.84, aliq: 0.09 },
      { ate: 4354.27, aliq: 0.12 },
      { ate: 8475.55, aliq: 0.14 },
    ],
  },
  irrf: { // tabela de incidência mensal (mesma de mai/2025)
    faixas: [
      { ate: 2428.80, aliq: 0, deduz: 0 },
      { ate: 2826.65, aliq: 0.075, deduz: 182.16 },
      { ate: 3751.05, aliq: 0.15, deduz: 394.16 },
      { ate: 4664.68, aliq: 0.225, deduz: 675.49 },
      { ate: Infinity, aliq: 0.275, deduz: 908.73 },
    ],
    porDependente: 189.59,
    simplificado: 607.20, // desconto simplificado mensal (25% da 1ª faixa): vale quando é melhor que INSS + dependentes
    // Camada da Lei 15.270/2025 sobre o RENDIMENTO TRIBUTÁVEL mensal:
    reforma: { isentoAte: 5000.00, reducaoAte: 7350.00, a: 978.62, b: 0.133145 }, // redução = a − b×rendimento
  },
  fgtsPatronal: 0.08, // encargo do empregador (não desconta do colaborador; só vai na guia)
  divisorHoras: 220,  // salário-hora = salário/220 (CLT, jornada 44h semanais)
};
// Divisor do salário-hora pela lei vigente no dia 1º da competência (tabela LEI_JORNADA): 220 até nov/2026,
// 210 de jan/2027 a dez/2027 (42h) e 200 a partir de jan/2028 (40h). O mês da mudança (dez) fica com o
// divisor maior: a maior parte do mês foi da jornada antiga e o desconto de atraso fica menor, mais favorável ao colaborador.
const divisorHorasDe = (comp) => (/^\d{4}-\d{2}/.test(String(comp || "")) ? leiJornadaEm(String(comp).slice(0, 7) + "-01").divisor : TABELAS_2026.divisorHoras);
const r2 = (v) => Math.round((+v + Number.EPSILON) * 100) / 100;
const brl = (v) => (+v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function calcINSS(base) {
  let total = 0, piso = 0;
  for (const f of TABELAS_2026.inss.faixas) {
    if (base <= piso) break;
    total += (Math.min(base, f.ate) - piso) * f.aliq;
    piso = f.ate;
  }
  return r2(total);
}

// Dedução do mês: a maior entre a legal (INSS + dependentes) e a simplificada. A mais favorável ao colaborador.
const deducaoIRRF = (inss, dependentes) => Math.max((+inss || 0) + (+dependentes || 0) * TABELAS_2026.irrf.porDependente, TABELAS_2026.irrf.simplificado);
// As tabelas acima são de 2026. Virou o ano sem trocar a tabela: a tela da folha avisa, em vez de calcular calada.
const ANO_TABELAS = 2026;
const avisoTabelaVencida = (comp) => {
  const ano = +String(comp || "").slice(0, 4);
  return ano > ANO_TABELAS ? `As tabelas de INSS e imposto de renda do app ainda são de ${ANO_TABELAS}. Antes de fechar a folha de ${ano}, confira os valores com o contador e peça a atualização do app.` : null;
};
function calcIRRF(rendimentoTributavel, inss, dependentes) {
  const T = TABELAS_2026.irrf;
  const base = Math.max(0, rendimentoTributavel - deducaoIRRF(inss, dependentes));
  const fx = T.faixas.find(f => base <= f.ate);
  const tradicional = Math.max(0, base * fx.aliq - fx.deduz);
  // Reforma da Renda: isenção total até 5 mil; redução linear até 7.350 (sobre o rendimento tributável)
  const R = T.reforma;
  if (rendimentoTributavel <= R.isentoAte) return 0;
  if (rendimentoTributavel <= R.reducaoAte) {
    const reducao = Math.max(0, R.a - R.b * rendimentoTributavel);
    return r2(Math.max(0, tradicional - reducao));
  }
  return r2(tradicional);
}

/* ============================================================
RESCISAO - calculo de verbas trabalhistas (conferencia gerencial)
Base: CLT arts. 477, 478, 487; Lei 12.506/2011 (aviso proporcional);
Lei 8.036/90 art. 18 par.1 (multa FGTS 40%); CLT art. 484-A (acordo).
Aviso: calculo simplificado de apoio a decisao do gestor - nao substitui
o TRCT oficial, a homologacao (quando exigida) nem o calculo definitivo
do contador, que tem acesso ao extrato real de depositos do FGTS.
============================================================ */
const MOTIVOS_RESCISAO = {
   dispensa_sem_justa_causa: { label: "Dispensa sem justa causa", avisoDevido: true, multaFgts: 1, direitoFeriasProp: true, direito13Prop: true, saqueFgts: true, saqueFgtsPct: 1, seguroDesemprego: true },
   dispensa_com_justa_causa: { label: "Dispensa por justa causa", avisoDevido: false, multaFgts: 0, direitoFeriasProp: false, direito13Prop: false, saqueFgts: false, saqueFgtsPct: 0, seguroDesemprego: false },
   pedido_demissao: { label: "Pedido de demissao (a pedido do colaborador)", avisoDevido: false, multaFgts: 0, direitoFeriasProp: true, direito13Prop: true, saqueFgts: false, saqueFgtsPct: 0, seguroDesemprego: false },
   acordo_484a: { label: "Acordo (CLT art. 484-A)", avisoDevido: true, multaFgts: 0.5, direitoFeriasProp: true, direito13Prop: true, saqueFgts: true, saqueFgtsPct: 0.8, seguroDesemprego: false },
   termino_experiencia: { label: "Termino de contrato de experiencia", avisoDevido: false, multaFgts: 0, direitoFeriasProp: true, direito13Prop: true, saqueFgts: true, saqueFgtsPct: 1, seguroDesemprego: false },
};
function diasAvisoPrevio(mesesServico) {
   const anosCompletos = Math.floor(mesesServico / 12);
   return Math.min(90, 30 + anosCompletos * 3);
}
/* RESCISAO-2712: contas refeitas em 27/12/2026 (testes na secao "Rescisao" do testes.mjs).
   Avos: cada mes contado da admissao (ferias) ou do calendario (13o) vale 1/12; sobra de 15 dias ou mais conta como mes. */
const diasEntreInclusivo = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 86400000) + 1;
function mesesCompletosAte(inicio, fim) { // fim conta como dia trabalhado
   const depois = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate() + 1);
   let n = 0;
   while (addMeses(inicio, n + 1) <= depois) n++;
   return n;
}
function avosFerias(inicio, fim) {
   if (fim < inicio) return 0;
   const n = mesesCompletosAte(inicio, fim);
   const resto = diasEntreInclusivo(addMeses(inicio, n), fim);
   return n + (resto >= 15 ? 1 : 0);
}
function avos13(inicio, fim) {
   let n = 0;
   for (let d = new Date(inicio.getFullYear(), inicio.getMonth(), 1); d <= fim; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      if (diasEntreInclusivo(d > inicio ? d : inicio, ultimo < fim ? ultimo : fim) >= 15) n++;
   }
   return n;
}
function calcRescisao(u, dataDesligStr, motivoKey, avisoTipo, { diasFeriasVencidas = 0, decimoJaPago = 0 } = {}) {
   const motivo = MOTIVOS_RESCISAO[motivoKey];
   if (!motivo) throw new Error("Motivo de desligamento invalido.");
   const sal = +u.salario || 0;
   const meiaNoite = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
   const dataDeslig = meiaNoite(dataLocal(dataDesligStr));
   const adm = meiaNoite(dataLocal(u.admissao));
   if (!u.admissao || isNaN(adm)) throw new Error("Preencha a data de admissão no cadastro antes de calcular a rescisão.");
   if (dataDeslig < adm) throw new Error("A data de desligamento é anterior à admissão.");
   // Saldo: mes comercial de 30 dias (dia 31 nao paga a mais; mes inteiro paga o salario inteiro).
   const iniMes = new Date(dataDeslig.getFullYear(), dataDeslig.getMonth(), 1);
   const ultimoDia = new Date(dataDeslig.getFullYear(), dataDeslig.getMonth() + 1, 0).getDate();
   const mesInteiro = adm <= iniMes && dataDeslig.getDate() === ultimoDia;
   const diasSaldo = mesInteiro ? 30 : Math.min(30, diasEntreInclusivo(adm > iniMes ? adm : iniMes, dataDeslig));
   const saldoSalario = r2((sal / 30) * diasSaldo);
   const mesesServico = mesesCompletosAte(adm, dataDeslig);
   const diasAviso = motivo.avisoDevido ? diasAvisoPrevio(mesesServico) : 0;
   const avisoIndenizado = motivo.avisoDevido && avisoTipo === "indenizado";
   // Acordo (art. 484-A, I, "a"): o aviso indenizado e pago pela metade.
   const diasAvisoPagos = avisoIndenizado ? (motivoKey === "acordo_484a" ? diasAviso / 2 : diasAviso) : 0;
   const valorAviso = r2((sal / 30) * diasAvisoPagos);
   // Aviso indenizado conta como tempo de servico (CLT art. 487 par.1): empurra o fim do contrato para o 13o e as ferias.
   const fimProjetado = new Date(dataDeslig.getFullYear(), dataDeslig.getMonth(), dataDeslig.getDate() + Math.floor(diasAvisoPagos));
   const iniAno = new Date(dataDeslig.getFullYear(), 0, 1);
   const avosDecimo = motivo.direito13Prop ? avos13(adm > iniAno ? adm : iniAno, fimProjetado) : 0;
   const decimoProp = r2((sal / 12) * avosDecimo);
   const descDecimoPago = Math.min(decimoProp, r2(Math.max(0, +decimoJaPago || 0)));
   const periodosCompletos = Math.floor(mesesServico / 12);
   const avosFeriasProp = motivo.direitoFeriasProp ? avosFerias(addMeses(adm, periodosCompletos * 12), fimProjetado) : 0;
   const feriasProp = r2((sal / 12) * avosFeriasProp);
   const tercoFeriasProp = r2(feriasProp / 3);
   // Ferias vencidas sao devidas em qualquer motivo, ate na justa causa. Quem informa os dias e o gestor.
   const diasVencidas = Math.max(0, Math.min(periodosCompletos * 30, +diasFeriasVencidas || 0));
   const feriasVencidas = r2((sal / 30) * diasVencidas);
   const tercoFeriasVencidas = r2(feriasVencidas / 3);
   // FGTS estimado: salarios + 13os do periodo + aviso indenizado. O valor certo e o do extrato.
   const avosHistoricos = adm < iniAno ? avos13(adm, new Date(dataDeslig.getFullYear() - 1, 11, 31)) : 0;
   const fgtsEstimado = r2(TABELAS_2026.fgtsPatronal * (sal * (diasEntreInclusivo(adm, dataDeslig) / 365.25) * 12 + (sal / 12) * avosHistoricos + decimoProp + valorAviso));
   const multaFgts = r2(fgtsEstimado * 0.4 * (motivo.multaFgts || 0));
   // INSS e imposto do 13o sao separados do salario. Aviso e ferias indenizados nao entram na base.
   const dep = +u.dependentes || 0;
   const inssSaldo = calcINSS(saldoSalario), inss13 = calcINSS(decimoProp);
   const inssRescisao = r2(inssSaldo + inss13);
   const irrfRescisao = r2(calcIRRF(saldoSalario, inssSaldo, dep) + calcIRRF(decimoProp, inss13, dep));
   // A multa do FGTS e depositada na conta do FGTS, nao entra no valor pago na mao.
   const totalProventos = r2(saldoSalario + valorAviso + decimoProp + feriasProp + tercoFeriasProp + feriasVencidas + tercoFeriasVencidas);
   const totalDescontos = r2(inssRescisao + irrfRescisao + descDecimoPago);
   const liquido = r2(totalProventos - totalDescontos);
   return {
      motivo: motivoKey, motivoLabel: motivo.label, mesesServico, diasAviso, avisoIndenizado, avosDecimo, avosFeriasProp, periodosCompletos,
      pagarAte: dataISO(new Date(dataDeslig.getFullYear(), dataDeslig.getMonth(), dataDeslig.getDate() + 10)), // CLT art. 477 par.6
      verbas: { saldoSalario, valorAviso, decimoProp, feriasProp, tercoFeriasProp, feriasVencidas, tercoFeriasVencidas, descDecimoPago, fgtsEstimado, multaFgts, inssRescisao, irrfRescisao },
      totalProventos, totalDescontos, liquido, custoEmpresa: r2(totalProventos - descDecimoPago + multaFgts),
      direitos: { saqueFgts: !!motivo.saqueFgts, saqueFgtsPct: motivo.saqueFgtsPct ?? (motivo.saqueFgts ? 1 : 0), seguroDesemprego: !!motivo.seguroDesemprego },
   };
}
const AVISO_RESCISAO = "Cálculo de apoio à decisão do gestor (CLT arts. 477, 478 e 487, Lei 12.506/2011 e Lei 8.036/90, art. 18, § 1º). Informe as férias vencidas e o 13º já pago no ano. Não calcula o desconto de aviso não cumprido no pedido de demissão. Não substitui o TRCT oficial, a homologação (quando exigida) nem o cálculo definitivo do contador com o extrato real do FGTS.";
/* --------- custo real da equipe: encargos e provisoes ---------
   O liquido do holerite nao e o que a empresa gasta. Alem do bruto entram FGTS,
   provisao de 13o e de ferias com 1/3 e - fora do Simples - INSS patronal, RAT
   e terceiros. O regime e escolhido na tela porque muda tudo: no Simples
   Nacional a parte patronal do INSS ja esta dentro do DAS, entao somar 20% ali
   inventaria um custo que a empresa nao tem. Numeros de apoio: quem fecha a
   apuracao e a contabilidade. */
const REGIMES_EMPRESA = {
  simples: { label: "Simples Nacional — INSS patronal já vai no DAS", inssPatronal: 0, rat: 0, terceiros: 0 },
  normal: { label: "Lucro presumido ou real — INSS patronal por fora", inssPatronal: 0.2, rat: 0.02, terceiros: 0.058 },
};
function custoDaEquipe(folhas = [], regimeKey = "simples") {
  const reg = REGIMES_EMPRESA[regimeKey] || REGIMES_EMPRESA.simples;
  const soma = (campo) => r2(folhas.reduce((s, f) => s + (+f[campo] || 0), 0));
  const bruto = soma("salario");
  const aliquotaPatronal = TABELAS_2026.fgtsPatronal + reg.inssPatronal + reg.rat + reg.terceiros;
  const fgts = r2(bruto * TABELAS_2026.fgtsPatronal);
  const inssPatronal = r2(bruto * reg.inssPatronal);
  const rat = r2(bruto * reg.rat);
  const terceiros = r2(bruto * reg.terceiros);
  const encargos = r2(fgts + inssPatronal + rat + terceiros);
  // Provisao mensal: 1/12 do bruto pro 13o, 1/12 pras ferias e 1/36 pro terco.
  const decimo = r2(bruto / 12);
  const ferias = r2(bruto / 12);
  const tercoFerias = r2(bruto / 36);
  const encargosProvisao = r2((decimo + ferias + tercoFerias) * aliquotaPatronal);
  const provisoes = r2(decimo + ferias + tercoFerias + encargosProvisao);
  return {
    pessoas: folhas.length, regime: regimeKey, regimeLabel: reg.label,
    bruto, liquido: soma("liquido"), inssRetido: soma("inss"), irrfRetido: soma("irrf"),
    fgts, inssPatronal, rat, terceiros, encargos,
    decimo, ferias, tercoFerias, encargosProvisao, provisoes,
    custoCaixa: r2(bruto + encargos), custoTotal: r2(bruto + encargos + provisoes),
  };
}
const TIPOS_EXAME = { admissional: "Admissional", periodico: "Periódico", retorno_trabalho: "Retorno ao trabalho", mudanca_funcao: "Mudança de função", demissional: "Demissional" };
const RESULTADOS_EXAME = { apto: "Apto", apto_com_restricao: "Apto com restricao", inapto: "Inapto" };
/* --------- recrutamento, documentos e agendamento de exame ---------
   Curriculo e documentos vao pro bucket privado "anexos", igual aos atestados.
   Candidato nao tem login, entao o arquivo dele fica na pasta do gestor que subiu. */
const STATUS_CANDIDATO = { recebido: "Currículo recebido", entrevista: "Em entrevista", aprovado: "Aprovado", contratado: "Contratado", reprovado: "Não seguiu" };
const ORDEM_CANDIDATO = ["recebido", "entrevista", "aprovado", "contratado", "reprovado"];
const TIPOS_DOCUMENTO = { curriculo: "Currículo", identidade: "RG ou CNH", cpf: "CPF", ctps: "Carteira de trabalho", residencia: "Comprovante de residência", contrato: "Contrato assinado", aso: "ASO do exame", dependentes: "Documento de dependente", outro: "Outro documento" };
// Pasta de admissao: o minimo que a empresa precisa guardar de cada contratacao.
const DOCS_ADMISSAO = ["identidade", "cpf", "ctps", "residencia", "contrato"];
const STATUS_EXAME = { agendado: "Agendado", realizado: "Realizado" };

const mesmaComp = (dataStr, comp) => (dataStr || "").slice(0, 7) === comp.slice(0, 7);
// Chave da semana (segunda-feira) pra apurar o DSR perdido: 1 falta injustificada = perde o DSR daquela semana
const chaveSemana = (dt) => { const d = new Date(dt); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dataISO(d); };

function calcularFolhaColaborador(u, comp, registros, faltas, adiantamentos, compras, historicoSalario) {
  // Com historico de salario (tabela salario_historico), vale o salario vigente em cada dia do mes. Sem historico, nada muda.
  const salContratual = Array.isArray(historicoSalario) ? salarioDoMes(historicoSalario, u.id, comp, +u.salario || 0) : (+u.salario || 0);
  // Admissão no meio da competência: o mês é proporcional aos dias de vínculo (salário/30 × dias),
  // prática padrão da folha brasileira. Sem isso, quem entrou no dia 16 recebia mês cheio.
  const [anoC, mesC] = comp.split("-").map(Number);
  const ultimoDiaMes = new Date(anoC, mesC, 0).getDate();
  const adm = u.admissao ? dataLocal(u.admissao) : null;
  let diasProporcionais = 30, proporcional = false;
  if (adm && adm.getFullYear() === anoC && adm.getMonth() + 1 === mesC && adm.getDate() > 1) {
    // Mês comercial de 30 dias (convenção da folha brasileira): dias de vínculo contados
    // da admissão até o fim do mês, com teto de 30 — em mês de 31 dias não paga a mais.
    diasProporcionais = Math.min(30, ultimoDiaMes - adm.getDate() + 1);
    proporcional = true;
  }
  const sal = proporcional ? r2(salContratual / 30 * diasProporcionais) : salContratual;
  // Faltas injustificadas do mês (só dias com expediente): salário/30 por dia + DSR da semana (CLT art. 64/65 + Lei 605/49)
  const faltasMes = faltas.filter(f => f.userId === u.id && !f.justificada && mesmaComp(f.data, comp) && expedienteDoDia(dataLocal(f.data)).jornadaMin > 0);
  const diasFaltas = faltasMes.length;
  const semanasComFalta = new Set(faltasMes.map(f => chaveSemana(dataLocal(f.data)))).size;
  const descFaltas = r2((sal / 30) * (diasFaltas + semanasComFalta));
  // Atrasos: tolerância de 10min/dia, desconto SÓ sobre o excedente, a salário/220 por hora
  // (minutosAtrasoDia é a mesma função do Prêmio R1 — módulos nunca divergem)
  let atrasoMin = 0;
  Object.values(agruparPorDia(registros.filter(r => mesmaComp(r.ts, comp)), u.id)).forEach(regs => {
    const ent = regs.find(r => r.tipo === "entrada");
    if (ent) atrasoMin += minutosAtrasoDia(new Date(ent.ts));
  });
  const horasAtraso = r2(atrasoMin / 60);
  const descAtrasos = r2((sal / divisorHorasDe(comp)) * horasAtraso);
  // Rendimento tributável do mês = salário − faltas − atrasos
  const rendimento = Math.max(0, r2(sal - descFaltas - descAtrasos));
  const inss = calcINSS(rendimento);
  const irrf = calcIRRF(rendimento, inss, +u.dependentes || 0);
  const vt = u.vtAtivo ? r2(Math.min(0.06 * sal, +u.vtValor || 0)) : 0; // min(6% do bruto, custo do VT) — Lei 7.418/85
  const adiant = r2(adiantamentos.filter(a => a.userId === u.id && a.status === "pendente" && mesmaComp(a.competenciaDesconto, comp)).reduce((s, a) => s + (+a.valor || 0), 0));
  // Compras na empresa: so entra quando a lista de compras foi passada (tabela existe no banco).
  // Sem a lista, a linha da folha continua exatamente como era (coluna desconto_compras nem e enviada).
  const comCompras = Array.isArray(compras);
  // A parcela de compras nunca deixa o liquido negativo (o que sobrar nao e cobrado nesse mes).
  const restoAntesCompras = r2(sal - descFaltas - descAtrasos - inss - irrf - vt - adiant);
  const descCompras = comCompras ? Math.min(descontoComprasDoMes(compras, u.id, comp), Math.max(0, restoAntesCompras)) : 0;
  const liquido = r2(restoAntesCompras - descCompras);
  return {
    proporcional, diasProporcionais, salarioContratual: salContratual,
    row: {
      salario_bruto: sal, desconto_inss: inss, desconto_irrf: irrf, desconto_vale_transporte: vt,
      desconto_faltas: descFaltas, desconto_atrasos: descAtrasos, desconto_adiantamento: adiant,
      ...(comCompras ? { desconto_compras: descCompras } : {}),
      valor_liquido: liquido, dias_faltas_nao_justificadas: diasFaltas, horas_atraso_total: horasAtraso, status: "rascunho",
    },
  };
}

const mapFolhaPg = (r) => ({
  id: r.id, userId: r.usuario_id, competencia: (r.competencia || "").slice(0, 10),
  salario: +r.salario_bruto, inss: +r.desconto_inss, irrf: +r.desconto_irrf, vt: +r.desconto_vale_transporte,
  faltas: +r.desconto_faltas, atrasos: +r.desconto_atrasos, adiantamento: +r.desconto_adiantamento,
  compras: +r.desconto_compras || 0,
  liquido: +r.valor_liquido, diasFaltas: r.dias_faltas_nao_justificadas, horasAtraso: +r.horas_atraso_total,
  status: r.status, fechadoEm: r.fechado_em,
  assinadoEm: r.assinado_em || null,
  assinaturaSha256: r.assinatura_sha256 || null,
  arquivoAssinadoUrl: r.arquivo_assinado_url || null,
});
const mapAdiant = (r) => ({ id: r.id, userId: r.usuario_id, valor: +r.valor, dataSolicitacao: r.data_solicitacao, competenciaDesconto: (r.competencia_desconto || "").slice(0, 10), status: r.status, observacao: r.observacao });

/* ---------- Compras do colaborador (desconto em folha, 1x a 3x) ----------
   O colaborador compra um produto da empresa e paga em ate 3 parcelas, descontadas
   nos meses SEGUINTES a compra. Desconto em salario so e valido com autorizacao do
   empregado (CLT art. 462; Sumula 342 do TST), por isso a parcela so entra na folha
   quando a compra esta APROVADA pelo gestor E o colaborador deu o aceite
   (aceiteEm). Quem registra a propria compra ja da o aceite; quando o gestor lanca
   no nome do colaborador, o desconto espera o colaborador confirmar. */
const COMPRA_MAX_PARCELAS = 3;
const COMPRA_STATUS = { pendente: "Esperando o gestor", aprovada: "Aprovada", recusada: "Recusada", cancelada: "Cancelada" };
// "2026-11-15" (ou "2026-11") + n meses -> "AAAA-MM-01"
const compMais = (comp, n) => {
  const [a, m] = String(comp).slice(0, 7).split("-").map(Number);
  const t = a * 12 + (m - 1) + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}-01`;
};
const primeiraCompDaCompra = (dataCompra) => compMais(dataCompra, 1);
const mapCompra = (r) => ({
  id: r.id, userId: r.usuario_id, lancadoPor: r.lancado_por, descricao: r.descricao || "",
  valor: +r.valor_total || 0, data: (r.data_compra || "").slice(0, 10), parcelas: +r.parcelas || 1,
  primeiraComp: (r.primeira_competencia || "").slice(0, 10), status: r.status || "pendente",
  aceiteEm: r.aceite_colaborador_em || null, resposta: r.resposta || "",
  decididoEm: r.decidido_em || null, criadoEm: r.criado_em || null,
});
// Devolve o texto do erro (em portugues simples) ou null se estiver tudo certo.
function validarCompra(d) {
  const desc = limparTexto(d.descricao, 120);
  if (desc.length < 3) return "Escreva o que foi comprado (pelo menos 3 letras).";
  const valor = numeroValido(d.valor, { min: 0.01, max: 100000 });
  if (valor === null) return "Digite o valor total da compra (maior que zero).";
  if (!dataValida(d.data)) return "Escolha a data da compra.";
  const par = Number(d.parcelas);
  if (!Number.isInteger(par) || par < 1 || par > COMPRA_MAX_PARCELAS) return "Dá para dividir em 1x, 2x ou 3x.";
  if (d.primeiraComp && !/^\d{4}-\d{2}-01$/.test(String(d.primeiraComp))) return "Escolha o mês do primeiro desconto.";
  if (d.primeiraComp && d.primeiraComp <= String(d.data).slice(0, 7) + "-01") return "O primeiro desconto precisa ser em um mês depois da compra.";
  if (valor / par < 0.01) return "Parcela muito pequena. Use menos parcelas.";
  return null;
}
// Parcelas em centavos exatos: as primeiras iguais, a ultima fecha a conta.
function parcelasDaCompra(c) {
  const n = Math.min(COMPRA_MAX_PARCELAS, Math.max(1, +c.parcelas || 1));
  const cents = Math.round((+c.valor || 0) * 100);
  const base = Math.floor(cents / n);
  const primeira = c.primeiraComp || primeiraCompDaCompra(c.data);
  return Array.from({ length: n }, (_, i) => ({
    n: i + 1, de: n, comp: compMais(primeira, i),
    valor: (i < n - 1 ? base : cents - base * (n - 1)) / 100,
  }));
}
// So desconta se o gestor aprovou E o colaborador autorizou.
const compraDescontavel = (c) => c.status === "aprovada" && !!c.aceiteEm;
function descontoComprasDoMes(compras, userId, comp) {
  const alvo = String(comp).slice(0, 7);
  return r2((compras || []).filter((c) => c.userId === userId && compraDescontavel(c))
    .reduce((s, c) => s + parcelasDaCompra(c).filter((p) => p.comp.slice(0, 7) === alvo).reduce((a, p) => a + p.valor, 0), 0));
}
// Compras do mes, com o detalhe de cada parcela (pro holerite mostrar o que e cada desconto).
function comprasDoMes(compras, userId, comp) {
  const alvo = String(comp).slice(0, 7);
  return (compras || []).filter((c) => c.userId === userId && compraDescontavel(c))
    .flatMap((c) => parcelasDaCompra(c).filter((p) => p.comp.slice(0, 7) === alvo).map((p) => ({ compra: c, ...p })));
}
const textoParcelas = (c) => {
  const ps = parcelasDaCompra(c);
  return ps.length === 1 ? `1x de ${brl(ps[0].valor)}` : `${ps.length}x de ${brl(ps[0].valor)}${ps[ps.length - 1].valor !== ps[0].valor ? " (a última " + brl(ps[ps.length - 1].valor) + ")" : ""}`;
};
const mapRescisao = (r) => ({ id: r.id, userId: r.usuario_id, dataDeslig: (r.data_desligamento || "").slice(0, 10), motivo: r.motivo, motivoLabel: MOTIVOS_RESCISAO[r.motivo]?.label || r.motivo, avisoTipo: r.aviso_tipo, calculo: r.calculo || null, totalProventos: +r.total_proventos || 0, totalDescontos: +r.total_descontos || 0, liquido: +r.valor_liquido || 0, status: r.status, criadoEm: r.criado_em, confirmadoEm: r.confirmado_em });
const mapExame = (r) => ({ id: r.id, userId: r.usuario_id, tipo: r.tipo, tipoLabel: TIPOS_EXAME[r.tipo] || r.tipo, data: (r.data_exame || "").slice(0, 10), resultado: r.resultado, resultadoLabel: r.resultado ? (RESULTADOS_EXAME[r.resultado] || r.resultado) : null, clinica: r.clinica, anexo: r.anexo_url ? { nome: r.anexo_url.split("/").pop().replace(/^\d+_/, ""), path: r.anexo_url } : null, observacao: r.observacao, status: r.status || "realizado", dataPrevista: (r.data_prevista || "").slice(0, 10), criadoEm: r.criado_em });
const mapGuia = (r) => ({ id: r.id, competencia: (r.competencia || "").slice(0, 10), tipo: r.tipo, valor: +r.valor_total, vencimento: r.vencimento, status: r.status, pagoEm: (r.pago_em || "").slice(0, 10), linhaDigitavel: r.linha_digitavel || "", valorPago: r.valor_pago == null ? null : +r.valor_pago, comprovante: r.comprovante_url ? { nome: r.comprovante_url.split("/").pop().replace(/^\d+_/, ""), path: r.comprovante_url } : null, observacao: r.observacao || "" });
const mapCandidato = (r) => ({ id: r.id, nome: r.nome, email: r.email || "", telefone: r.telefone || "", cargo: r.cargo || "", origem: r.origem || "", status: r.status || "recebido", statusLabel: STATUS_CANDIDATO[r.status] || r.status, curriculo: r.curriculo_url ? { nome: r.curriculo_url.split("/").pop().replace(/^\d+_/, ""), path: r.curriculo_url } : null, observacao: r.observacao || "", contratadoUserId: r.contratado_usuario_id || null, criadoEm: r.criado_em, atualizadoEm: r.atualizado_em });
const mapDocumento = (r) => ({ id: r.id, userId: r.usuario_id || null, candidatoId: r.candidato_id || null, tipo: r.tipo, tipoLabel: TIPOS_DOCUMENTO[r.tipo] || r.tipo, arquivo: { nome: r.nome_original || String(r.arquivo_url).split("/").pop().replace(/^\d+_/, ""), path: r.arquivo_url }, observacao: r.observacao || "", criadoEm: r.criado_em });

const mapConsImagem = (r) => ({ userId: r.usuario_id, cftvCiente: !!r.cftv_ciente, autorizada: !!r.imagem_autorizada, atualizadoEm: r.atualizado_em });

/* Aceites com trilha de data/hora. tipo 'conduta' -> referencia = versao do codigo;
   tipo 'espelho' -> referencia = competencia AAAA-MM. status: 'aceito' | 'contestado'. */
const mapAceite = (r) => ({ userId: r.usuario_id, tipo: r.tipo, ref: r.referencia, status: r.status, obs: r.observacao || '', em: r.criado_em });

const mapUser = (r, consentiu) => ({
  id: r.id, nome: r.nome, email: r.email, cpf: r.cpf, papel: r.tipo, cargo: r.cargo, matricula: r.matricula, ativo: r.ativo,
  admissao: r.data_admissao || "2020-01-01",
  salario: +r.salario_bruto || 0, vtAtivo: !!r.vale_transporte_ativo, vtValor: +r.vale_transporte_valor_mensal || 0, dependentes: r.dependentes_irrf || 0, // preenchidos só pro gestor (view usuarios_remuneracao)
  avatar: (r.nome || "?").split(" ").filter(Boolean).map(p => p[0]).slice(0, 2).join("").toUpperCase(),
  fotoPath: r.foto_path || null, fotoUrl: null,
  consentimentoLGPD: !!consentiu,
});

const hoje = new Date();
const d = (offsetDias, h = 8, m = 0) => {
  const x = new Date(hoje); x.setDate(x.getDate() + offsetDias); x.setHours(h, m, 0, 0); return x;
};
const iso = (dt) => dt.toISOString();

// CPFs FICTÍCIOS de teste (dígitos verificadores válidos, não associados a pessoas reais — em produção a empresa cadastra os CPFs reais)
const USUARIOS_SEED = [
  { id: "u1", nome: "Cleiton Fernandes", email: "cleiton@renovartech.com.br", cpf: "52784193691", papel: "gestor", admissao: "2019-03-01", avatar: "CF", consentimentoLGPD: true, salario: 8000, vtAtivo: false, vtValor: 0, dependentes: 2 },
  { id: "u2", nome: "Marina Souza", email: "marina@renovartech.com.br", cpf: "31865924709", papel: "colaborador", admissao: "2023-05-10", avatar: "MS", consentimentoLGPD: true, salario: 3200, vtAtivo: true, vtValor: 240, dependentes: 1 },
  { id: "u3", nome: "Rafael Lima", email: "rafael@renovartech.com.br", cpf: "74219563873", papel: "colaborador", admissao: "2024-11-01", avatar: "RL", consentimentoLGPD: true, salario: 2400, vtAtivo: true, vtValor: 220, dependentes: 0 },
  { id: "u4", nome: "Juliana Prates", email: "juliana@renovartech.com.br", cpf: "61938475291", papel: "colaborador", admissao: "2025-12-01", avatar: "JP", consentimentoLGPD: false, salario: 1800, vtAtivo: false, vtValor: 0, dependentes: 0 },
];

// Histórico seed: Marina pontual, Rafael com atrasos recorrentes
/* Consentimentos de imagem no modo demonstracao: Rafael NAO autorizou - serve pra
   mostrar como o gestor enxerga quem nao pode aparecer em foto/video. */
const CONS_IMAGEM_SEED = [
  { userId: "u1", cftvCiente: true, autorizada: true, atualizadoEm: iso(d(-120)) },
  { userId: "u2", cftvCiente: true, autorizada: true, atualizadoEm: iso(d(-90)) },
  { userId: "u3", cftvCiente: true, autorizada: false, atualizadoEm: iso(d(-45)) },
];

/* Versao vigente do codigo de conduta. Se o texto mudar, subir a versao faz o app
   pedir um novo aceite - o aceite anterior continua guardado no historico. */
const CONDUTA_VERSAO = '2026.1';
const compDe = (dt) => dataISO(dt).slice(0, 7);
const compAtual = () => compDe(new Date());
const rotuloComp = (c) => { const p = String(c || '').split('-'); return p[1] ? p[1] + '/' + p[0] : String(c || ''); };

/* Modo demonstracao: Marina conferiu o espelho do mes; Rafael contestou (mostra pro
   gestor como aparece uma divergencia aberta) e Juliana ainda nao aceitou a conduta. */
const ACEITES_SEED = [
  { userId: 'u1', tipo: 'conduta', ref: CONDUTA_VERSAO, status: 'aceito', obs: '', em: iso(d(-100)) },
  { userId: 'u2', tipo: 'conduta', ref: CONDUTA_VERSAO, status: 'aceito', obs: '', em: iso(d(-80)) },
  { userId: 'u3', tipo: 'conduta', ref: CONDUTA_VERSAO, status: 'aceito', obs: '', em: iso(d(-60)) },
  { userId: 'u2', tipo: 'espelho', ref: compAtual(), status: 'aceito', obs: '', em: iso(d(-2)) },
  { userId: 'u3', tipo: 'espelho', ref: compAtual(), status: 'contestado', obs: 'A saída do dia 20 foi preenchida pelo sistema; saí às 18h20.', em: iso(d(-1)) },
];

/* Folhas de pagamento no modo demonstracao: Marina com contracheque assinado pelo gov.br
   (com data, hash SHA-256 e arquivo), Rafael com assinatura pendente (falta assinar). */
const FOLHAS_PG_SEED = [
  {
    id: "fpg-demo-1", userId: "u2", competencia: "2026-10-01",
    salario: 3200, inss: 270.60, irrf: 0, vt: 192,
    faltas: 0, atrasos: 0, adiantamento: 0, liquido: 2737.40,
    diasFaltas: 0, horasAtraso: 0, status: "fechada", fechadoEm: iso(d(-2)),
    assinadoEm: iso(d(-1, 16, 30)),
    assinaturaSha256: "3d4f8a9b1c2e5d6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f",
    arquivoAssinadoUrl: "u2/contracheque_assinado_2026-10.pdf"
  },
  {
    id: "fpg-demo-2", userId: "u3", competencia: "2026-10-01",
    salario: 2400, inss: 194.60, irrf: 0, vt: 144,
    faltas: 160, atrasos: 30, adiantamento: 0, liquido: 1871.40,
    diasFaltas: 1, horasAtraso: 0.5, status: "fechada", fechadoEm: iso(d(-2)),
    assinadoEm: null, assinaturaSha256: null, arquivoAssinadoUrl: null
  }
];

const REGISTROS_SEED = [];
let NSR = 1;
const pushDia = (uid, off, entradaH, entradaM, saidaH, saidaM, falta = false) => {
  if (falta) return;
  REGISTROS_SEED.push(
    { nsr: NSR++, userId: uid, tipo: "entrada", ts: iso(d(off, entradaH, entradaM)), lat: -19.9245, lng: -43.9352, foto: null, facialOk: true },
    { nsr: NSR++, userId: uid, tipo: "saida", ts: iso(d(off, saidaH, saidaM)), lat: -19.9245, lng: -43.9352, foto: null, facialOk: true },
  );
};
for (let i = 10; i >= 1; i--) {
  pushDia("u2", -i, 7, 58, 18, 6);                       // Marina: sempre pontual, expediente cheio 8-18
  pushDia("u3", -i, i % 3 === 0 ? 8 : 8, i % 3 === 0 ? 40 : (i % 2 === 0 ? 25 : 2), 18, 0, i === 4); // Rafael: atrasos e 1 falta
}

/* Um pedido de correcao ja aberto no modo demonstracao: o gestor abre o app e
   ve a fila funcionando, sem precisar de dado real nenhum. */
const AJUSTES_SEED = (() => {
  const alvo = REGISTROS_SEED.filter((r) => r.userId === "u3" && r.tipo === "saida").slice(-1)[0];
  if (!alvo) return [];
  return [{
    id: "aj-demo-1", userId: "u3", solicitanteId: "u3", dia: dataISO(new Date(alvo.ts)),
    acao: "alterar", tipo: "saida", alvoTs: alvo.ts,
    horaNova: iso(new Date(new Date(alvo.ts).getTime() + 42 * 60000)),
    motivo: "Fiquei fechando o inventário e só lembrei de bater o ponto depois. O horário certo é o corrigido.",
    status: "pendente", resposta: "", decididoPor: null, decididoEm: null, criadoEm: iso(new Date()),
  }];
})();

const FALTAS_SEED = [{ userId: "u3", data: iso(d(-4)), motivo: "sem justificativa" }];

// Data pura (DATE, sem hora): formata direto da string — new Date("YYYY-MM-DD") é UTC 00:00
// e retrocede 1 dia no fuso local (UTC-3), o clássico off-by-one.
const fmtData = (s) => {
  if (typeof s === "string" && /^\d{4}-\d{2}-\d{2}/.test(s) && s.length === 10) {
    const [a, m, d] = s.split("-");
    return `${d}/${m}/${a}`;
  }
  return new Date(s).toLocaleDateString("pt-BR");
};
// Parsing pra CÁLCULO: data pura vira meio-dia LOCAL (imune a fuso e horário de verão)
const dataLocal = (s) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T12:00:00") : new Date(s));
const fmtHora = (s) => new Date(s).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const fmtDataHora = (s) => `${fmtData(s)} ${fmtHora(s)}`;
const mesesEntre = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
// Soma meses com precisão de DIA (mesesEntre compara só mês do calendário e libera até 29 dias antes do prazo real)
const addMeses = (dt, n) => {
  const x = new Date(dt);
  const dia = x.getDate();
  x.setMonth(x.getMonth() + n);
  if (x.getDate() < dia) x.setDate(0); // clamp: 31/jul + 2m vira 30/set, não 01/out
  x.setHours(0, 0, 0, 0);
  return x;
};
const minutosDia = (regs) => {
  let total = 0;
  const ent = regs.filter(r => r.tipo === "entrada").map(r => new Date(r.ts));
  const sai = regs.filter(r => r.tipo === "saida").map(r => new Date(r.ts));
  for (let i = 0; i < Math.min(ent.length, sai.length); i++) total += Math.max(0, (sai[i] - ent[i]) / 60000);
  return Math.round(total);
};
const fmtMin = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
const hmm = (min) => `${min < 0 ? "-" : ""}${Math.floor(Math.abs(min) / 60)}h${String(Math.abs(min) % 60).padStart(2, "0")}`;

function agruparPorDia(registros, userId) {
  const dias = {};
  registros.filter(r => r.userId === userId).forEach(r => {
    const k = new Date(r.ts).toLocaleDateString("pt-BR");
    (dias[k] = dias[k] || []).push(r);
  });
  // ORDENAÇÃO OBRIGATÓRIA: os motores identificam a primeira entrada do dia por posição
  // (regs.find(tipo === "entrada")) e pareiam entrada[i] com saída[i]. Se as marcações
  // chegarem do banco em ordem decrescente, a "primeira entrada" viraria a volta do almoço —
  // gerando atraso fantasma, perda de prêmio e desconto indevido na folha.
  // Ordenar aqui torna todo o sistema imune à ordem em que os dados são carregados.
  Object.values(dias).forEach(regs => regs.sort((a, b) => new Date(a.ts) - new Date(b.ts)));
  return dias;
}

/* ---------- leitura da semana e proximo passo (somente leitura) ----------
   Nao cria regra nem recalcula jornada: so organiza o que ja existe
   (registros, faltas e expedienteDoDia) pra tela responder em um olhar
   "como foi minha semana?" e "qual e o proximo passo?". Dia futuro e
   "previsto", hoje sem batida e "aguardando" (ainda da tempo), dia passado
   de expediente sem marcacao ou com marca impar vira alerta visual.
   Falta justificada nao alarma; falta sem justificativa, sim. */
function resumoSemanaPonto(userId, registros, faltas, hoje) {
  const base = hoje instanceof Date ? new Date(hoje) : dataLocal(hoje || dataISO(new Date()));
  base.setHours(12, 0, 0, 0);
  const segunda = new Date(base);
  segunda.setDate(base.getDate() - ((base.getDay() + 6) % 7));
  const hojeIso = dataISO(base);
  const regs = (Array.isArray(registros) ? registros : [])
    .filter((r) => r && r.userId === userId && r.ts && !isNaN(new Date(r.ts).getTime()))
    .slice().sort((a, b) => new Date(a.ts) - new Date(b.ts));
  const faltaDoDia = (iso) => (Array.isArray(faltas) ? faltas : []).find((f) => {
    if (!f || f.userId !== userId || !f.data) return false;
    const d = /^\d{4}-\d{2}-\d{2}$/.test(String(f.data)) ? String(f.data) : dataISO(new Date(f.data));
    return d === iso;
  }) || null;
  const rotulos = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
  const dias = Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(segunda); dt.setDate(segunda.getDate() + i);
    const iso = dataISO(dt);
    const exp = expedienteDoDia(dt);
    const doDia = regs.filter((r) => dataISO(new Date(r.ts)) === iso);
    const falta = faltaDoDia(iso);
    const futuro = iso > hojeIso, ehHoje = iso === hojeIso;
    let estado, alerta = false;
    if (exp.jornadaMin === 0 && doDia.length === 0) estado = "folga";
    else if (doDia.length === 0 && falta) { estado = falta.justificada ? "falta_justificada" : "falta"; alerta = !falta.justificada && !futuro; }
    else if (doDia.length === 0) { estado = futuro ? "previsto" : ehHoje ? "aguardando" : "sem_marcacao"; alerta = estado === "sem_marcacao"; }
    else if (doDia.length % 2 === 1) { estado = ehHoje ? "em_jornada" : "incompleto"; alerta = estado === "incompleto"; }
    else estado = "completo";
    return {
      data: iso, rotulo: rotulos[i], diaMes: dt.getDate(), ehHoje, futuro,
      expediente: exp.rotulo, jornadaMin: exp.jornadaMin,
      marcacoes: doDia.map((r) => ({ tipo: r.tipo, hora: fmtHora(r.ts) })),
      quantidade: doDia.length, minutosRegistrados: minutosDia(doDia),
      estado, alerta,
      faltaMotivo: falta ? (falta.motivo || "") : "",
    };
  });
  return {
    inicio: dias[0].data, fim: dias[6].data, hoje: hojeIso, dias,
    diasComMarcacao: dias.filter((d) => d.quantidade > 0).length,
    alertas: dias.filter((d) => d.alerta).length,
    minutosRegistrados: dias.reduce((s, d) => s + d.minutosRegistrados, 0),
  };
}

/* Proximo passo derivado do estado atual, sem inventar regra: usa o rotulo
   da batida que a tela ja calculou e o expediente do dia. */
function proximoPassoPonto({ doDia = [], expediente, agora, rotuloBatida } = {}) {
  const exp = expediente || expedienteDoDia(agora || new Date());
  const lista = Array.isArray(doDia) ? doDia : [];
  const rotulo = rotuloBatida || (lista.length % 2 === 0 ? "Bater entrada" : "Bater saída");
  const proximo = "Próximo: " + rotulo.charAt(0).toLowerCase() + rotulo.slice(1) + ".";
  if (!exp || exp.jornadaMin === 0)
    return { titulo: "Hoje não é dia de trabalho", texto: "Você não precisa bater o ponto hoje. Se precisar mesmo assim, o botão continua aqui embaixo.", tom: "neutro" };
  const minAgora = agora ? agora.getHours() * 60 + agora.getMinutes() : null;
  if (lista.length === 0) {
    if (minAgora != null && exp.entradaMin != null && minAgora < exp.entradaMin)
      return { titulo: "Você ainda não bateu o ponto hoje", texto: "O trabalho começa às " + fmtMin(exp.entradaMin) + ". Quando você chegar, toque no botão grande \u201c" + rotulo + "\u201d.", tom: "neutro" };
    return { titulo: "Você ainda não bateu o ponto hoje", texto: "Toque no botão grande \u201c" + rotulo + "\u201d para começar o dia.", tom: "atencao" };
  }
  const ultima = lista[lista.length - 1];
  const horaUltima = fmtHora(ultima.ts);
  if (lista.length % 2 === 1)
    return { titulo: (ultima.tipo === "saida" ? "Você saiu às " : "Você entrou às ") + horaUltima, texto: proximo + " Toque no botão grande quando for a hora.", tom: "ok" };
  if (exp.saidaMin != null && new Date(ultima.ts).getHours() * 60 + new Date(ultima.ts).getMinutes() >= exp.saidaMin - 30)
    return { titulo: "Pronto, você fechou o dia", texto: "Sua última batida foi às " + horaUltima + ". Não precisa fazer mais nada hoje.", tom: "ok" };
  return { titulo: (ultima.tipo === "saida" ? "Você saiu às " : "Você entrou às ") + horaUltima, texto: proximo + " Toque no botão grande quando voltar.", tom: "neutro" };
}


/* EFEITOS-CRIATIVOS-CENA-20261224-2128: cena do dia montando em camadas
   (entrada -> intervalo -> saida -> dia fechado), derivada somente do
   estado que resumoSemanaPonto ja calculou. Nao inventa marcacao, nao
   recalcula jornada, nao grava nada: e leitura visual do dia real. */
function cenaDiaPonto(dia) {
  const d = dia || {};
  const q = Number(d.quantidade) || 0;
  const estado = d.estado || "aguardando";
  const horas = Array.isArray(d.marcacoes) ? d.marcacoes.map((m) => m && m.hora).filter(Boolean) : [];
  const base = [
    { id: "entrada", numero: "01", nome: "Entrada", detalhe: horas[0] ? "Você bateu às " + horas[0] : "Ainda não bateu" },
    { id: "intervalo", numero: "02", nome: "Pausa", detalhe: horas[1] && horas[2] ? "Saiu " + horas[1] + " e voltou " + horas[2] : q === 2 && estado === "completo" ? "Sem pausa batida neste dia" : horas[1] ? "Saiu às " + horas[1] + ", ainda não voltou" : "A pausa do meio do dia" },
    { id: "saida", numero: "03", nome: "Saída", detalhe: horas.length >= 4 ? "Você bateu às " + horas[horas.length - 1] : q === 2 && estado === "completo" ? "Você bateu às " + horas[1] : "A última batida do dia" },
    { id: "fechado", numero: "04", nome: "Dia completo", detalhe: estado === "completo" ? "Todas as batidas feitas" : "Completa quando bater a saída" },
  ];
  let estados;
  if (estado === "completo") estados = ["feito", "feito", "feito", "feito"];
  else if (estado === "folga" || estado === "previsto") estados = ["previsto", "previsto", "previsto", "previsto"];
  else if (estado === "falta" || estado === "falta_justificada") estados = [d.alerta ? "alerta" : "previsto", "previsto", "previsto", "previsto"];
  else if (q === 0) estados = [d.alerta ? "alerta" : "atual", "aguardando", "aguardando", "aguardando"];
  else if (q === 1) estados = ["feito", estado === "incompleto" ? "alerta" : "atual", "aguardando", "aguardando"];
  else if (q === 2) estados = ["feito", "feito", "atual", "aguardando"];
  else if (q === 3) estados = ["feito", "feito", estado === "incompleto" ? "alerta" : "atual", "aguardando"];
  else estados = ["feito", "feito", "feito", q % 2 === 1 ? "atual" : "feito"];
  const etapas = base.map((e, i) => ({ ...e, estado: estados[i] }));
  const feitas = etapas.filter((e) => e.estado === "feito").length;
  const selo = estado === "completo" ? "Dia completo"
    : d.alerta ? "Faltou uma batida"
    : estado === "em_jornada" ? "Você está trabalhando"
    : estado === "folga" ? "Folga"
    : estado === "previsto" ? "Ainda não chegou"
    : estado === "falta_justificada" ? "Falta avisada"
    : "Aguardando";
  return { etapas, feitas, progresso: feitas / etapas.length, selo, alerta: !!d.alerta };
}


/* EFEITO-3D-TOQUE-UNIFICACAO-GESTOR-20261224-2315 (Cleiton 24/12 23:15:
   "os efeitos 3d nao estao funcionando"). Causa provada no codigo anterior:
   (1) @media (hover:none) zerava o transform do cartao/relogio/botao, ou
   seja, no celular o 3D era desligado por regra; (2) as variaveis
   --pr-rx/--pr-ry do tilt nunca eram escritas por JS, entao nem no desktop
   o cartao inclinava; (3) a cena do dia animava uma vez na montagem, antes
   da pessoa rolar ate ela, com rotateX de 5 graus. Correcao: inclinacao por
   toque/arrasto (touch-action pan-y, rolagem vertical livre), cena que monta
   ao entrar na tela e a cada toque numa etapa, e botao de unificacao
   Ponto -> Renovar Conteudo somente para gestor/admin (fail-closed). */
const URL_RENOVAR_CONTEUDO = "https://renovar-conteudo.pages.dev/";
function podeAbrirConteudo(user) {
  return !!user && (user.papel === "gestor" || user.papel === "admin");
}
function inclinacaoToque(x, y, largura, altura) {
  const nums = [x, y, largura, altura].map(Number);
  if (nums.some((n) => !Number.isFinite(n)) || largura <= 0 || altura <= 0) return null;
  const px = Math.min(1, Math.max(0, x / largura));
  const py = Math.min(1, Math.max(0, y / altura));
  const r2d = (n) => Math.round(n * 100) / 100;
  return { rx: r2d((0.5 - py) * 12), ry: r2d((px - 0.5) * 16), luzX: Math.round(px * 100), luzY: Math.round(py * 100) };
}
function passoInicialCena(cena) {
  const etapas = cena && Array.isArray(cena.etapas) ? cena.etapas : [];
  if (!etapas.length) return 0;
  const atual = etapas.findIndex((e) => e && (e.estado === "atual" || e.estado === "alerta"));
  if (atual >= 0) return Math.min(etapas.length - 1, atual);
  const feitas = Number(cena && cena.feitas) || 0;
  return Math.min(etapas.length - 1, Math.max(0, feitas - 1));
}
function textoPassoCena(cena, passo) {
  const etapas = cena && Array.isArray(cena.etapas) ? cena.etapas : [];
  const total = etapas.length || 4;
  const p = Math.min(total - 1, Math.max(0, Number(passo) || 0));
  const nome = (etapas[p] && etapas[p].nome) || "dia";
  return "Passo " + (p + 1) + " de " + total + " — " + nome.charAt(0).toLowerCase() + nome.slice(1);
}
/* Rotulo curto do dia na semana pelo estado REAL (bug 25/12: folga, feriado e
   dia futuro apareciam como "sem batida", acusando quem nao devia nada). */
function rotuloDiaSemana(dia) {
  if (!dia) return "";
  if (dia.quantidade) return dia.quantidade + (dia.quantidade === 1 ? " batida" : " batidas");
  return { folga: "folga", previsto: "ainda não", aguardando: "bater hoje", em_jornada: "trabalhando",
    falta: "conferir", falta_justificada: "avisada", incompleto: "conferir", sem_marcacao: "conferir",
    completo: "completo" }[dia.estado] || "conferir";
}
function simboloDiaSemana(dia) {
  if (!dia) return "";
  if (dia.estado === "completo") return "✓";
  if (dia.alerta) return "!";
  return { folga: "–", previsto: "·", aguardando: "◔", em_jornada: "◑", falta_justificada: "–" }[dia.estado] || "○";
}

/* EFEITO-PACOTE-ETAPA4-ESPALHADO-20261225-0012 (Cleiton 25/12 00:12: efeitos
   do Conteudo ficaram bons, colocar no Ponto em mais lugares e mais
   elaborados como o diagnostico etapa 4). Etapa 4 aqui e linguagem de
   conclusao: camadas em perspectiva encaixando (350-550ms, overshoot
   controlado), fio de luz numa passagem so, palavra do capitulo com
   mascara <=600ms, progresso em palavras e pacote que so fecha com selo
   quando o estado REAL esta completo. Camada faltando aparece nomeada,
   sem inventar batida/valor/fluxo e sem acusar ninguem. Os motores abaixo
   so leem estado que a tela ja calculou: nao gravam, nao recalculam
   jornada/folha, nao mudam regra de ponto. */
function resumoPedidosPonto(listas) {
  const respondido = (st) => /^(aprovad|recusad|rejeitad)/.test(String(st || ""));
  let pendentes = 0, respondidos = 0;
  (Array.isArray(listas) ? listas : []).forEach((lista) => {
    (Array.isArray(lista) ? lista : []).forEach((item) => {
      if (!item) return;
      if (item.status === "pendente") pendentes++;
      else if (respondido(item.status)) respondidos++;
    });
  });
  return { pendentes, respondidos, total: pendentes + respondidos };
}
function cenaPedidosPonto(resumo) {
  const r = resumo || { pendentes: 0, respondidos: 0, total: 0 };
  const pend = Number(r.pendentes) || 0, resp = Number(r.respondidos) || 0, total = pend + resp;
  const tudoRespondido = total > 0 && pend === 0 && resp > 0;
  const etapas = [
    { id: "pedir", numero: "01", nome: "Você pede", estado: total > 0 ? "feito" : "atual",
      detalhe: total > 0 ? "Você já fez " + total + (total === 1 ? " pedido" : " pedidos") + " por aqui" : "Escolha abaixo o que você precisa" },
    { id: "gestor", numero: "02", nome: "Gestor confere", estado: pend > 0 ? "atual" : resp > 0 ? "feito" : "aguardando",
      detalhe: pend > 0 ? pend + (pend === 1 ? " pedido esperando" : " pedidos esperando") + " o gestor olhar" : resp > 0 ? "O gestor já olhou" : "Depois do pedido, o gestor confere" },
    { id: "resposta", numero: "03", nome: "Resposta chega", estado: tudoRespondido ? "feito" : pend > 0 ? "aguardando" : "aguardando",
      detalhe: tudoRespondido ? "Tudo respondido — veja em cada pedido" : pend > 0 ? "Ainda não chegou: quando o gestor responder, aparece aqui" : "A resposta aparece no próprio pedido" },
  ];
  return {
    etapas, feitas: etapas.filter((e) => e.estado === "feito").length,
    progressoTexto: tudoRespondido ? "Tudo respondido" : pend > 0 ? pend + (pend === 1 ? " pedido esperando o gestor" : " pedidos esperando o gestor") : "Nenhum pedido ainda — escolha abaixo",
    selo: tudoRespondido ? "Tudo respondido ✓" : pend > 0 ? "Esperando o gestor" : "Comece por um pedido",
    fechado: tudoRespondido,
    nota: pend > 0 ? "Você não precisa fazer nada agora: é só esperar o gestor responder." : "",
  };
}
function cenaHorariosPonto({ horas = [], totalTexto = "", dias = 0, aceito = false, incompleto = false, ehHoje = false } = {}) {
  const hs = (Array.isArray(horas) ? horas : []).filter(Boolean);
  const q = hs.length;
  const faltaBatida = q % 2 === 1 && incompleto && !ehHoje;
  const emDia = q % 2 === 1 && ehHoje;
  const saidaFeita = q >= 2 && q % 2 === 0;
  const etapas = [
    { id: "entrada", numero: "01", nome: "Entrada", estado: q >= 1 ? "feito" : "aguardando",
      detalhe: q >= 1 ? "Último dia com batida: você bateu às " + hs[0] : "Nenhuma batida neste mês ainda" },
    { id: "pausa", numero: "02", nome: "Pausa", estado: q >= 3 ? "feito" : q === 2 ? "feito" : emDia ? "atual" : faltaBatida ? "alerta" : "aguardando",
      detalhe: q >= 3 ? "Saiu " + hs[1] + " e voltou " + hs[2] : q === 2 ? "Sem pausa batida neste dia" : emDia ? "A pausa do meio do dia" : "A pausa do meio do dia" },
    { id: "saida", numero: "03", nome: "Saída", estado: saidaFeita ? "feito" : faltaBatida ? "alerta" : emDia ? "aguardando" : "aguardando",
      detalhe: saidaFeita ? "Você bateu às " + hs[q - 1] : faltaBatida ? "Faltou uma batida neste dia. Fale com seu gestor para corrigir." : emDia ? "A última batida do dia, quando você sair" : "A última batida do dia" },
    { id: "total", numero: "04", nome: "Total do mês", estado: aceito && !faltaBatida ? "feito" : faltaBatida ? "aguardando" : q >= 1 ? "atual" : "aguardando",
      detalhe: q >= 1 ? totalTexto + " trabalhadas em " + dias + (dias === 1 ? " dia" : " dias") + " — confira na tabela acima" : "O total aparece quando houver batida" },
  ];
  const fechado = !!aceito && !faltaBatida && q >= 2;
  return {
    etapas, feitas: etapas.filter((e) => e.estado === "feito").length,
    progressoTexto: fechado ? "Mês conferido e aceito" : faltaBatida ? "Faltou uma batida — fale com seu gestor" : q === 0 ? "Nenhuma batida neste mês ainda" : "Confira os horários e aceite no fim da tela",
    selo: fechado ? "Mês conferido ✓" : faltaBatida ? "Faltou uma batida" : "Confira seus horários",
    fechado,
    nota: faltaBatida ? "Faltou uma batida neste dia. Fale com seu gestor para corrigir — ele acerta o horário com você." : "",
  };
}
function cenaPagamentoPonto(f) {
  const folha = f || {};
  const descontos = ["faltas", "atrasos", "inss", "irrf", "vt", "adiantamento", "compras"]
    .reduce((soma, campo) => soma + (Number(folha[campo]) || 0), 0);
  const fechada = folha.status === "fechada";
  const assinado = !!folha.assinadoEm;
  const etapas = [
    { id: "bruto", numero: "01", nome: "Salário bruto", estado: "feito", detalhe: brl(folha.salario) + " antes dos descontos" },
    { id: "descontos", numero: "02", nome: "Descontos", estado: "feito", detalhe: descontos > 0 ? "Saíram " + brl(descontos) + " — o detalhe está na tabela acima" : "Nenhum desconto neste mês" },
    { id: "liquido", numero: "03", nome: "Líquido a receber", estado: fechada ? "feito" : "atual", detalhe: brl(folha.liquido) + (fechada ? " fechado pelo gestor" : " ainda em rascunho, pode mudar") },
    { id: "assinatura", numero: "04", nome: "Assinatura", estado: assinado ? "feito" : fechada ? "atual" : "aguardando",
      detalhe: assinado ? "Você já assinou pelo gov.br" : fechada ? "Falta assinar — o botão fica logo abaixo" : "Assina depois que o gestor fechar o mês" },
  ];
  return {
    etapas, feitas: etapas.filter((e) => e.estado === "feito").length,
    progressoTexto: assinado ? "Contracheque assinado" : fechada ? "Mês fechado — falta só assinar" : "Ainda é rascunho: os valores podem mudar",
    selo: assinado ? "Assinado ✓" : fechada ? "Falta assinar" : "Rascunho do mês",
    fechado: assinado && fechada,
    nota: "",
  };
}
function camadasHojePonto({ nomes = [], feitas = 0 } = {}) {
  const lista = (Array.isArray(nomes) && nomes.length ? nomes : ["Entrada", "Saída"]).slice(0, 6);
  const feitasOk = Math.min(lista.length, Math.max(0, Number(feitas) || 0));
  const completo = feitasOk >= lista.length;
  const etapas = lista.map((nome, i) => ({
    id: "hoje-" + i, numero: "0" + (i + 1), nome,
    estado: i < feitasOk ? "feito" : i === feitasOk ? "atual" : "aguardando",
  }));
  return {
    etapas, feitas: feitasOk, total: lista.length, completo,
    pct: Math.round((feitasOk / lista.length) * 100),
    proximo: completo ? "" : lista[feitasOk],
    texto: completo ? "Você fez todas as batidas de hoje ✓" : "Você já fez " + feitasOk + " de " + lista.length + " batidas de hoje",
  };
}

/* ---------- correcao de marcacao (Portaria 671/2021) ----------------------
   A marcacao original nunca e apagada nem reescrita: ela e o registro fiel do
   coletor e continua indo inteira pro AFD. O que existe aqui e um PEDIDO de
   ajuste, que passa pelo gestor. A jornada tratada -- espelho, banco de horas,
   premio, folha e AEJ -- e montada aplicando por cima somente os ajustes
   APROVADOS, e cada marcacao mexida carrega tsOriginal e ajustada, pro app
   conseguir mostrar o "antes" do lado do "depois".
   Sem isso quem esquecia de bater a saida ficava com o espelho errado pra
   sempre: o app nao tinha nenhum caminho de correcao. */
const AJUSTE_ACOES = ["incluir", "alterar", "excluir"];
const AJUSTE_MOTIVO_MIN = 10;
const mapAjuste = (r) => ({
  id: r.id, userId: r.usuario_id, solicitanteId: r.solicitante_id, dia: r.dia, acao: r.acao,
  tipo: r.tipo || null, alvoTs: r.marcacao_ts || null, horaNova: r.hora_nova || null,
  motivo: r.motivo || "", status: r.status || "pendente", resposta: r.resposta || "",
  decididoPor: r.decidido_por || null, decididoEm: r.decidido_em || null, criadoEm: r.criado_em || null,
});
const chaveMarcacao = (userId, ts) => String(userId) + "|" + new Date(ts).getTime();

function aplicarAjustes(registros, ajustes) {
  const base = Array.isArray(registros) ? registros : [];
  const aprovados = (Array.isArray(ajustes) ? ajustes : []).filter((a) => a && a.status === "aprovado");
  if (aprovados.length === 0) return base;
  const excluir = new Set();
  const alterar = new Map();
  const incluir = [];
  aprovados.forEach((a) => {
    if (a.acao === "excluir" && a.alvoTs) excluir.add(chaveMarcacao(a.userId, a.alvoTs));
    else if (a.acao === "alterar" && a.alvoTs && a.horaNova) alterar.set(chaveMarcacao(a.userId, a.alvoTs), a);
    else if (a.acao === "incluir" && a.horaNova && a.tipo) incluir.push({
      nsr: null, userId: a.userId, tipo: a.tipo, ts: new Date(a.horaNova).toISOString(),
      lat: null, lng: null, foto: null, facialOk: false, metodo: "ajuste_aprovado",
      ajustada: true, ajusteId: a.id || null,
    });
  });
  const saida = [];
  base.forEach((r) => {
    if (!r || !r.ts) { saida.push(r); return; }
    const k = chaveMarcacao(r.userId, r.ts);
    if (excluir.has(k)) return;
    const a = alterar.get(k);
    if (!a) { saida.push(r); return; }
    saida.push({ ...r, ts: new Date(a.horaNova).toISOString(), tipo: a.tipo || r.tipo,
      tsOriginal: r.tsOriginal || r.ts, ajustada: true, ajusteId: a.id || null });
  });
  return saida.concat(incluir).sort((x, y) => new Date(x.ts) - new Date(y.ts));
}

/* Guarda de entrada: roda igual no formulario do colaborador e antes de gravar. */
function validarAjuste(pedido, registros) {
  const p = pedido || {};
  if (!AJUSTE_ACOES.includes(p.acao)) return "Escolha o que precisa ser corrigido nesse dia.";
  if (limparTexto(p.motivo, LIMITES.obs).trim().length < AJUSTE_MOTIVO_MIN) return "Explique o motivo com pelo menos " + AJUSTE_MOTIVO_MIN + " caracteres — quem aprova precisa entender o que houve.";
  if (p.acao !== "incluir" && !p.alvoTs) return "Escolha qual marcação do dia deve ser corrigida.";
  if (p.acao !== "excluir") {
    if (p.tipo !== "entrada" && p.tipo !== "saida") return "Diga se a marcação é de entrada ou de saída.";
    const t = new Date(p.horaNova);
    if (!p.horaNova || isNaN(t.getTime())) return "Informe o horário no formato HH:MM.";
    if (t.getTime() - Date.now() > 60000) return "Não dá pra pedir correção de um horário que ainda nem aconteceu.";
  }
  if (p.acao === "incluir") {
    const repetida = (registros || []).some((r) => r && r.userId === p.userId && r.tipo === p.tipo && Math.abs(new Date(r.ts) - new Date(p.horaNova)) < 60000);
    if (repetida) return "Já existe uma marcação desse tipo nesse horário.";
  }
  return null;
}

const ajustesPendentes = (ajustes) => (Array.isArray(ajustes) ? ajustes : []).filter((a) => a && a.status === "pendente");

/* Frase curta do pedido, usada na fila do gestor, no espelho e na auditoria. */
function resumoAjuste(a) {
  if (!a) return "";
  const h = (v) => (v ? new Date(v).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "--:--");
  const rot = a.tipo === "saida" ? "saída" : "entrada";
  if (a.acao === "incluir") return "incluir " + rot + " às " + h(a.horaNova);
  if (a.acao === "excluir") return "apagar a marcação das " + h(a.alvoTs);
  return "mudar a marcação das " + h(a.alvoTs) + " para " + rot + " às " + h(a.horaNova);
}

function analisarAssiduidade(userId, registros, faltas) {
  const dias = agruparPorDia(registros, userId);
  let atrasos = 0, diasTrab = 0, saldoMin = 0;
  Object.values(dias).forEach(regs => {
    const exp = expedienteDoDia(new Date(regs[0].ts));
    if (exp.jornadaMin > 0) diasTrab++; // domingo/feriado trabalhado não conta como dia de expediente
    const ent = regs.find(r => r.tipo === "entrada");
    if (exp.jornadaMin > 0 && ent && !entradaPontual(new Date(ent.ts))) atrasos++; // tolerância de 10min sobre as 8:00 (CLT art. 58 §1º)
    // Desconto do intervalo: só em dia com intervalo previsto (seg-sex) e batida em par único que o engloba;
    // sábado (turno único) e dom/feriado não têm intervalo. Dia fechado: tudo trabalhado vira crédito.
    const pares = Math.min(regs.filter(r => r.tipo === "entrada").length, regs.filter(r => r.tipo === "saida").length);
    const descontoIntervalo = exp.intervaloMin > 0
      ? (pares <= 1 ? exp.intervaloMin : (pares === 2 && exp.lancheMin ? exp.lancheMin : 0))
      : 0;
    saldoMin += minutosDia(regs) - descontoIntervalo - exp.jornadaMin;
  });
  const nFaltas = faltas.filter(f => f.userId === userId && !f.justificada).length;
  return { atrasos, faltas: nFaltas, diasTrab, saldoMin };
}

function gerarFeedback(user, registros, faltas) {
  const a = analisarAssiduidade(user.id, registros, faltas);
  const fb = [];
  if (a.atrasos >= 3) fb.push({
    tipo: "alerta", tema: "pontualidade", titulo: `${a.atrasos} atrasos nos últimos ${a.diasTrab} dias trabalhados`,
    msg: `${user.nome.split(" ")[0]}, notamos atrasos recorrentes. Pequenos ajustes na rotina da manhã têm impacto direto no seu banco de horas e na operação da equipe. Que tal definir um horário-âncora 30min antes da entrada?`,
  });
  if (a.faltas >= 1) fb.push({
    tipo: "alerta", tema: "produtividade", titulo: `${a.faltas} falta(s) sem justificativa no período`,
    msg: "Faltas sem justificativa impactam banco de horas e podem gerar desconto (CLT art. 473 lista as ausências legais). Se houve imprevisto, registre a justificativa ou envie atestado — o fluxo leva 2 minutos.",
  });
  if (a.atrasos === 0 && a.faltas === 0 && a.diasTrab >= 5) fb.push({
    tipo: "elogio", tema: "lideranca", titulo: "Assiduidade exemplar 🏆",
    msg: `${user.nome.split(" ")[0]}, ${a.diasTrab} dias sem nenhum atraso ou falta e saldo positivo de ${hmm(a.saldoMin)} no banco de horas. Consistência é o que separa profissionais fora da curva — continue assim.`,
  });
  if (fb.length === 0) fb.push({
    tipo: "neutro", tema: "produtividade", titulo: "Tudo em dia",
    msg: "Sem pendências relevantes no período. Continue mantendo o ritmo.",
  });
  return { analise: a, feedbacks: fb };
}

/* ============================================================
   PRÊMIO PERFORMANCE — elegibilidade (CLT art. 457 §4º)
   Prêmio = liberalidade por desempenho superior, condicionada a
   critérios objetivos, prospectivos e divulgados. NÃO é desconto
   de salário/comissão contratual (vedado pelo art. 462).
   Faltas justificadas (atestado aceito / ausências legais do
   art. 473) NUNCA contam contra o colaborador.
   ============================================================ */
// toleranciaMin herdada do EXPEDIENTE: fonte ÚNICA da tolerância de atraso (CLT art. 58 §1º)
// — mudar em EXPEDIENTE.toleranciaMin propaga pra pontualidade, gamificação, assiduidade, prêmio E folha.
const PREMIO = { limiteAtrasoMin: 60, limiteFaltas: 2, toleranciaMin: EXPEDIENTE.toleranciaMin, bonusPontualidade: 0.10 };

const REGRAS_PREMIO = [
  { id: "R1", corte: true, titulo: "Atrasos até 60 min no mês", desc: `Soma dos minutos de atraso na entrada deve ficar em até ${PREMIO.limiteAtrasoMin} min no mês — contando, em cada ocorrência, apenas os minutos que EXCEDEM a tolerância de ${PREMIO.toleranciaMin} min (ex.: chegar 8:25 soma 15 min, não 25). Acima do limite, o prêmio do mês não é devido, mesmo com meta batida.` },
  { id: "R2", corte: true, titulo: "Menos de 2 faltas injustificadas", desc: "Duas ou mais faltas sem atestado ou documento aceito no mês tornam o prêmio do mês não devido. Faltas com atestado aceito e ausências legais (CLT art. 473) não contam." },
  { id: "R3", corte: true, titulo: "Meta individual atingida (≥100%)", desc: "O prêmio é calculado sobre o atingimento da meta do mês: 100% paga o prêmio integral; 110% e 120% destravam multiplicadores de 1,15x e 1,3x." },
  { id: "R4", corte: true, titulo: "Documentação em até 48h", desc: "Justificativas e atestados devem ser enviados no sistema em até 48h da ocorrência. Documento aceito neutraliza a falta pra fins do prêmio." },
  { id: "R5", corte: true, titulo: "Espelho de ponto íntegro", desc: "Todas as marcações do mês com pares entrada/saída completos ou regularizados até o fechamento. Marcação pendente sem regularização suspende a apuração até resolver." },
  { id: "R6", corte: false, titulo: "Bônus pontualidade perfeita (+10%)", desc: "Mês sem nenhum atraso (zero minutos acumulados) adiciona 10% ao valor do prêmio. Incentivo positivo — não reduz nada de quem não atingir." },
];

function elegibilidadePremio(userId, registros, faltas) {
  const agora = new Date();
  const mesmoMes = (s) => { const dt = dataLocal(s); return dt.getMonth() === agora.getMonth() && dt.getFullYear() === agora.getFullYear(); };
  let atrasoMin = 0;
  Object.values(agruparPorDia(registros, userId)).forEach(regs => {
    const ent = regs.find(r => r.tipo === "entrada");
    if (!ent || !mesmoMes(ent.ts)) return;
    atrasoMin += minutosAtrasoDia(new Date(ent.ts)); // função compartilhada com a folha — mesma régua por construção
  });
  // Falta lançada em domingo/feriado não pode punir: não havia expediente pra faltar.
  // Mesma regra da folha e da gamificação — os três motores usam a mesma peneira.
  const faltasInj = faltas.filter(f => f.userId === userId && !f.justificada && mesmoMes(f.data)
    && expedienteDoDia(dataLocal(f.data)).jornadaMin > 0).length;
  const medidores = [
    { id: "R1", label: "Atrasos acumulados no mês", valor: atrasoMin, limite: PREMIO.limiteAtrasoMin, unidade: " min", regraTexto: `perde o prêmio acima de ${PREMIO.limiteAtrasoMin} min`, estourou: atrasoMin > PREMIO.limiteAtrasoMin },
    { id: "R2", label: "Faltas injustificadas no mês", valor: faltasInj, limite: PREMIO.limiteFaltas, unidade: "", regraTexto: `perde o prêmio com ${PREMIO.limiteFaltas} ou mais`, estourou: faltasInj >= PREMIO.limiteFaltas },
  ];
  const bonusPontualidade = atrasoMin === 0;
  return { atrasoMin, faltasInj, medidores, elegivel: !medidores.some(m => m.estourou), bonusPontualidade };
}

const corMedidor = (pct) => (pct >= 1 ? C.vermelho : pct >= 0.7 ? C.amarelo : C.verde);

/* ============================================================
   GAMIFICAÇÃO — sistema de pontos
   Regras transparentes e apenas sobre métricas positivas/neutras
   (faltas justificadas e atestados NUNCA pontuam negativo nem
   aparecem — só a ausência de falta injustificada pontua).
   ============================================================ */
const GAME = {
  ptsDiaPontual: 10,        // entrada dentro da tolerância (até 08:10)
  ptsBonusStreak: 5,        // bônus por dia pontual a partir do 3º dia consecutivo
  marcosStreak: { 5: 30, 10: 75, 20: 200 },  // marcos de sequência (pagos 1x por sequência)
  ptsMesSemFalta: 50,       // mês corrente sem falta injustificada
  ptsMetaAssiduidade: 200,  // meta de assiduidade do mês = critérios R1+R2 do Prêmio ok no fechamento
};

const NIVEIS = [
  { nome: "Bronze",   min: 0,   icone: "🥉", cor: "#CD7F32" },
  { nome: "Prata",    min: 200, icone: "🥈", cor: "#C0C0C0" },
  { nome: "Ouro",     min: 450, icone: "🥇", cor: "#FFD600" },
  { nome: "Diamante", min: 800, icone: "💎", cor: "#7FDBFF" },
];

function nivelDe(pontos) {
  const idx = NIVEIS.map(n => n.min <= pontos).lastIndexOf(true);
  const atual = NIVEIS[idx];
  const proximo = NIVEIS[idx + 1] || null;
  const progresso = proximo ? (pontos - atual.min) / (proximo.min - atual.min) : 1;
  return { atual, proximo, progresso, faltam: proximo ? proximo.min - pontos : 0 };
}

function calcularGamificacao(userId, registros, faltas) {
  const eventos = Object.values(agruparPorDia(registros, userId)).map(regs => {
    const ent = regs.find(r => r.tipo === "entrada");
    if (!ent) return null;
    const dt = new Date(ent.ts);
    if (expedienteDoDia(dt).jornadaMin === 0) return null; // dom/feriado: fora da régua de pontualidade
    return { data: dt, pontual: entradaPontual(dt) };
  }).filter(Boolean);
  faltas.filter(f => f.userId === userId && !f.justificada && expedienteDoDia(new Date(f.data + (f.data.length === 10 ? "T12:00:00" : ""))).jornadaMin > 0)
    .forEach(f => eventos.push({ data: new Date(f.data), pontual: false, falta: true }));
  eventos.sort((a, b) => a.data - b.data);

  let streak = 0, melhorStreak = 0, ptsPontual = 0, ptsStreak = 0, ptsMarcos = 0;
  const marcosBatidos = [];
  eventos.forEach(e => {
    if (e.falta || !e.pontual) { streak = 0; return; }
    streak++;
    melhorStreak = Math.max(melhorStreak, streak);
    ptsPontual += GAME.ptsDiaPontual;
    if (streak >= 3) ptsStreak += GAME.ptsBonusStreak;
    if (GAME.marcosStreak[streak]) { ptsMarcos += GAME.marcosStreak[streak]; marcosBatidos.push(streak); }
  });

  const eleg = elegibilidadePremio(userId, registros, faltas);
  const temDias = eventos.some(e => !e.falta);
  const mesSemFalta = temDias && eleg.faltasInj === 0;
  const metaAssiduidade = temDias && eleg.elegivel; // apuração parcial; consolida no fechamento do mês

  const linhas = [
    { label: `Dias com entrada pontual (${GAME.ptsDiaPontual} pts/dia)`, pts: ptsPontual },
    { label: `Bônus de sequência (+${GAME.ptsBonusStreak}/dia a partir do 3º dia seguido)`, pts: ptsStreak },
    { label: `Marcos de sequência batidos${marcosBatidos.length ? ` (${marcosBatidos.map(m => m + " dias").join(", ")})` : ""}`, pts: ptsMarcos },
    { label: "Mês corrente sem falta injustificada", pts: mesSemFalta ? GAME.ptsMesSemFalta : 0 },
    { label: "Meta de assiduidade do mês (projetado — consolida no fechamento)", pts: metaAssiduidade ? GAME.ptsMetaAssiduidade : 0, projetado: true },
  ];
  const diasTrab = eventos.filter(e => !e.falta).length;
  const diasPontuais = ptsPontual / GAME.ptsDiaPontual;
  return { total: linhas.reduce((s, l) => s + l.pts, 0), linhas, streak, melhorStreak, mesSemFalta, metaAssiduidade, diasTrab, diasPontuais };
}

/* ---------- Badges / conquistas ----------
   Cada badge define uma métrica {valor, alvo}; conquistada quando valor >= alvo.
   Só métricas positivas — nada de expor faltas ou atestados. */
const BADGES = [
  { id: "b1", icone: "🌱", nome: "Primeira batida", desc: "Registrou o primeiro ponto no sistema", m: (g) => ({ valor: g.diasTrab, alvo: 1 }) },
  { id: "b2", icone: "⏰", nome: "Aquecendo", desc: "3 dias seguidos sem atraso", m: (g) => ({ valor: g.melhorStreak, alvo: 3 }) },
  { id: "b3", icone: "🔥", nome: "7 dias sem atraso", desc: "Uma semana inteira de pontualidade", m: (g) => ({ valor: g.melhorStreak, alvo: 7 }) },
  { id: "b4", icone: "🚀", nome: "15 dias de streak", desc: "Quinzena impecável", m: (g) => ({ valor: g.melhorStreak, alvo: 15 }) },
  { id: "b5", icone: "🏔", nome: "30 dias de streak", desc: "Um mês inteiro de sequência — elite", m: (g) => ({ valor: g.melhorStreak, alvo: 30 }) },
  { id: "b6", icone: "✨", nome: "Mês perfeito", desc: "Mês dentro da meta de assiduidade e sem nenhum atraso", m: (g) => ({ valor: g.metaAssiduidade && g.diasTrab >= 5 && g.diasPontuais === g.diasTrab ? 1 : 0, alvo: 1 }) },
  { id: "b7", icone: "🎯", nome: "Sempre no horário", desc: "100% das entradas pontuais com 10+ dias trabalhados", m: (g) => ({ valor: g.diasTrab >= 10 && g.diasPontuais === g.diasTrab ? 1 : 0, alvo: 1, progresso: g.diasTrab ? g.diasPontuais / Math.max(10, g.diasTrab) : 0 }) },
  { id: "b8", icone: "🥇", nome: "Clube dos 500", desc: "Acumulou 500 pontos", m: (g) => ({ valor: g.total, alvo: 500 }) },
  { id: "b9", icone: "💎", nome: "Elite Diamante", desc: "Alcançou o nível Diamante", m: (g) => ({ valor: g.total, alvo: NIVEIS[3].min }) },
];

function calcularBadges(g) {
  return BADGES.map(b => {
    const { valor, alvo, progresso } = b.m(g);
    const pct = progresso !== undefined ? progresso : Math.min(1, alvo ? valor / alvo : 0);
    return { ...b, valor, alvo, pct, conquistada: valor >= alvo };
  });
}


/* ============================================================
   GERADOR FISCAL — AFD (leiaute 003) e AEJ (leiaute 001)
   Portaria MTP 671/2021 · transcrito do módulo afd-aej-generator.js
   ============================================================ */
const CRLF = "\r\n";
const padA = (v, len) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").slice(0, len).padEnd(len, " ");
const padN = (v, len) => String(v ?? "").replace(/\D/g, "").slice(-len).padStart(len, "0");
const soDigitos = (v) => String(v ?? "").replace(/\D/g, "");
const fmtDfis = (dt) => {
  if (typeof dt === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dt)) return dt;
  const x = new Date(dt);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
const fmtDH = (dt) => {
  const x = new Date(dt);
  const off = -x.getTimezoneOffset();
  const zz = `${off >= 0 ? "+" : "-"}${String(Math.floor(Math.abs(off) / 60)).padStart(2, "0")}${String(Math.abs(off) % 60).padStart(2, "0")}`;
  return `${fmtDfis(x)}T${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}:00${zz}`;
};
const fmtHfis = (hhmm) => soDigitos(hhmm).padStart(4, "0").slice(0, 4);

// CRC-16/KERMIT (CCITT-TRUE) — registros tipos 1 a 5 do AFD. Vetor oficial: "123456789" → "2189"
function crc16Kermit(str) {
  let crc = 0x0000;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) & 0xff;
    for (let j = 0; j < 8; j++) crc = crc & 1 ? (crc >>> 1) ^ 0x8408 : crc >>> 1;
  }
  return (crc & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}
async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function sha256Arquivo(fileOuBlob) {
  const buf = await fileOuBlob.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// Hash SHA-256 da marcação individual para o comprovante (Portaria 671/2021 art. 79 inc. VIII)
// Inclui NSR, tipo, timestamp, userId e hash anterior (cadeia) — o hash anterior vem do armazenamento local ou do banco.
async function hashMarcacao(reg, hashAnterior = "") {
  // Formato: NSR(9) + tipo(1: E/S) + timestamp(ISO) + userId + hashAnterior
  const tipoChar = reg.tipo === "entrada" ? "E" : "S";
  const nsr = String(reg.nsr || 0).padStart(9, "0");
  const base = nsr + tipoChar + (reg.ts || "") + (reg.userId || "") + hashAnterior;
  return sha256Hex(base);
}

async function gerarAFDReal(config, marcacoes, eventos = []) {
  const linhas = [];
  const datas = marcacoes.map((m) => new Date(m.tsMarcacao));
  const dataIni = datas.length ? new Date(Math.min(...datas)) : new Date();
  const dataFim = datas.length ? new Date(Math.max(...datas)) : new Date();
  // Tipo 1 · Cabeçalho (302 posições)
  let cab = padN("0", 9) + "1" + padN(config.tpIdtEmpregador, 1) + padN(config.idtEmpregador, 14) +
    padN(config.cnoCaepf || "0", 14) + padA(config.razaoSocial, 150) + padN(config.nrInpi, 17) +
    fmtDfis(dataIni) + fmtDfis(dataFim) + fmtDH(new Date()) + "003" +
    padN(config.tpIdtDesenv, 1) + padN(config.idtDesenv, 14) + padA("", 30);
  cab += crc16Kermit(cab);
  linhas.push(cab);
  // Tipo 6 · Eventos sensíveis
  for (const e of eventos) linhas.push(padN(e.nsr, 9) + "6" + fmtDH(e.ts) + padN(e.tipo, 2));
  // Tipo 7 · Marcações REP-P com cadeia SHA-256
  let hashAnterior = "";
  for (const m of [...marcacoes].sort((a, b) => a.nsr - b.nsr)) {
    const campos1a7 = padN(m.nsr, 9) + "7" + fmtDH(m.tsMarcacao) + padN(soDigitos(m.cpf), 12) +
      fmtDH(m.tsGravacao || m.tsMarcacao) + padN(m.coletor || "02", 2) + (m.offline ? "1" : "0");
    const hash = await sha256Hex(campos1a7 + hashAnterior);
    linhas.push(campos1a7 + hash);
    hashAnterior = hash;
  }
  // Tipo 9 · Trailer + assinatura
  const qtd = (t) => padN(linhas.filter((l) => l[9] === t).length, 9);
  linhas.push(padN("999999999", 9) + qtd("2") + qtd("3") + qtd("4") + qtd("5") + qtd("6") + qtd("7") + "9");
  linhas.push(padA("ASSINATURA_DIGITAL_EM_ARQUIVO_P7S", 100));
  return { conteudo: linhas.join(CRLF) + CRLF, nomeArquivo: `AFD${soDigitos(config.nrInpi)}${soDigitos(config.idtEmpregador)}REP_P.txt` };
}

function gerarAEJReal(config, vinculos, horarios, marcacoes, ausencias, periodo) {
  const L = [];
  const j = (...campos) => campos.join("|");
  L.push(j("01", config.tpIdtEmpregador, soDigitos(config.idtEmpregador), soDigitos(config.caepf || ""), soDigitos(config.cno || ""), config.razaoSocial, fmtDfis(periodo.ini), fmtDfis(periodo.fim), fmtDH(new Date()), "001"));
  L.push(j("02", "1", "3", padN(config.nrInpi, 17)));
  for (const v of vinculos) L.push(j("03", v.id, padN(soDigitos(v.cpf), 11), v.nome));
  for (const h of horarios) L.push(j("04", h.cod, h.durMin, ...h.pares.flat().map(fmtHfis)));
  for (const m of marcacoes) {
    L.push(j("05", m.vinculoId, fmtDH(m.ts), "1", m.tpMarc, padN(m.seq, 3), m.fonte || "O",
      m.tpMarc === "E" && m.seq === 1 ? (m.codHor || horarios[0]?.cod || "") : "",
      m.tpMarc === "D" || m.fonte === "I" ? (m.motivo || "ajuste") : ""));
  }
  for (const v of vinculos.filter((v) => v.matEsocial)) L.push(j("06", v.id, v.matEsocial));
  for (const a of ausencias) L.push(j("07", a.vinculoId, a.tipo, fmtDfis(a.data), a.tipo === "3" ? String(a.qtMinutos ?? 0) : "", a.tipo === "3" ? String(a.tipoMovBH ?? "1") : ""));
  const p = config.ptrp;
  L.push(j("08", p.nome, p.versao, p.tpIdtDesenv, soDigitos(p.idtDesenv), p.razaoNome, p.email));
  const q = (t) => String(L.filter((l) => l.startsWith(t + "|")).length);
  L.push(j("99", q("01"), q("02"), q("03"), q("04"), q("05"), q("06"), q("07"), q("08")));
  L.push(padA("ASSINATURA_DIGITAL_EM_ARQUIVO_P7S", 100));
  return { conteudo: L.join(CRLF) + CRLF, nomeArquivo: `AEJ_${soDigitos(config.idtEmpregador)}_${fmtDfis(periodo.ini)}_${fmtDfis(periodo.fim)}.txt` };
}

// Download em ISO 8859-1, conforme o leiaute (não UTF-8)
/* ================== PDF de verdade, sem biblioteca externa ==================
   Monta um A4 (uma pagina por colaborador) usando as fontes base do formato
   (Helvetica/Helvetica-Bold + WinAnsiEncoding). E o mesmo desenho do recibo de
   pagamento de salario que sai dos sistemas de contabilidade: da pra imprimir,
   arquivar e mandar pro contador sem depender de nada instalado. */
const PDF_W = 595, PDF_H = 842;
const PDF_MAP = { "–": "-", "—": "-", "‘": "'", "’": "'", "“": "'", "”": "'", "•": "-", "…": "..." };
const pdfEsc = (s) => String(s == null ? "" : s).split("").map((ch) => {
  const c = ch.charCodeAt(0);
  if (ch === "(" || ch === ")" || ch === "\\") return "\\" + ch;
  if (c < 32) return " ";
  if (c < 127) return ch;
  if (c <= 255) return "\\" + c.toString(8).padStart(3, "0");
  return PDF_MAP[ch] || "";
}).join("");
const pdfLargura = (s, size, bold) => {
  let w = 0;
  for (const ch of String(s == null ? "" : s)) {
    let u;
    if (ch >= "0" && ch <= "9") u = 556;
    else if (" .,:;|'".indexOf(ch) >= 0) u = 278;
    else if ("()[]-/".indexOf(ch) >= 0) u = 333;
    else if (ch === "%") u = 889;
    else if ("ijlt".indexOf(ch) >= 0) u = 255;
    else if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) u = bold ? 722 : 667;
    else u = bold ? 580 : 545;
    w += u;
  }
  return (w * (size || 9)) / 1000;
};
function pdfPagina() {
  const ops = [];
  const api = {
    txt(x, y, t, size, bold) { ops.push(`BT /${bold ? "F2" : "F1"} ${size || 9} Tf 1 0 0 1 ${r2(x)} ${r2(PDF_H - y)} Tm (${pdfEsc(t)}) Tj ET`); return api; },
    dir(x, y, t, size, bold) { return api.txt(x - pdfLargura(t, size, bold), y, t, size, bold); },
    centro(x, y, t, size, bold) { return api.txt(x - pdfLargura(t, size, bold) / 2, y, t, size, bold); },
    linha(x1, y1, x2, y2, esp) { ops.push(`${esp || 0.6} w ${r2(x1)} ${r2(PDF_H - y1)} m ${r2(x2)} ${r2(PDF_H - y2)} l S`); return api; },
    caixa(x, y, w, h, esp) { ops.push(`${esp || 0.6} w ${r2(x)} ${r2(PDF_H - y - h)} ${r2(w)} ${r2(h)} re S`); return api; },
    fundo(x, y, w, h, cinza) { ops.push(`${cinza == null ? 0.9 : cinza} g ${r2(x)} ${r2(PDF_H - y - h)} ${r2(w)} ${r2(h)} re f 0 g`); return api; },
    conteudo() { return ops.join("\n"); },
  };
  return api;
}
function pdfArquivo(paginas) {
  const objs = [
    "<</Type/Catalog/Pages 2 0 R>>",
    "",
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica/Encoding/WinAnsiEncoding>>",
    "<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold/Encoding/WinAnsiEncoding>>",
  ];
  const kids = [];
  paginas.forEach((c, i) => {
    const pag = 5 + i * 2;
    kids.push(`${pag} 0 R`);
    objs.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PDF_W} ${PDF_H}]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${pag + 1} 0 R>>`);
    objs.push(`<</Length ${c.length}>>\nstream\n${c}\nendstream`);
  });
  objs[1] = `<</Type/Pages/Kids[${kids.join(" ")}]/Count ${paginas.length}>>`;
  let pdf = "%PDF-1.4\n";
  const offs = [];
  objs.forEach((o, i) => { offs.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const inicioXref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("");
  pdf += `trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${inicioXref}\n%%EOF`;
  return pdf;
}
function baixarPDF(conteudo, nome) {
  const bytes = new Uint8Array(conteudo.length);
  for (let i = 0; i < conteudo.length; i++) bytes[i] = conteudo.charCodeAt(i) & 255;
  const blob = new Blob([bytes], { type: "application/pdf" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
/* Recibo de pagamento de salario: identificacao das partes, verbas com codigo e
   referencia, totais, bases de INSS/FGTS/IRRF e linha de assinatura (CLT art. 464). */
function pdfReciboFolha(f, u, compISO) {
  const p = pdfPagina();
  const x0 = 36, x1 = 559, larg = x1 - x0;
  const cDesc = x0 + 46, cRef = 352, cVenc = 458, cDesconto = x1 - 6;
  const comp = (compISO || "").slice(0, 7);
  const mes = comp.slice(5, 7), ano = comp.slice(0, 4);
  const bruto = +f.salario || 0;
  const base = r2(bruto - (+f.faltas || 0) - (+f.atrasos || 0));
  const fgts = r2(base * TABELAS_2026.fgtsPatronal);
  const dep = +u?.dependentes || 0;
  const baseIrrf = r2(Math.max(0, base - deducaoIRRF(f.inss, dep)));
  const dias = +u?.salario > 0 ? Math.min(30, Math.max(1, Math.round(bruto / (+u.salario / 30)))) : 30;
  const pct = (v) => (base > 0 ? `${((v / base) * 100).toFixed(2).replace(".", ",")}%` : "");
  const linhas = [
    { cod: "0001", d: "SALARIO BASE", ref: `${dias} dias`, venc: bruto },
    { cod: "0550", d: "FALTAS E DSR", ref: `${f.diasFaltas || 0} dia(s)`, dsc: +f.faltas || 0 },
    { cod: "0551", d: "ATRASOS ACIMA DA TOLERANCIA", ref: hmm(Math.round((+f.horasAtraso || 0) * 60)), dsc: +f.atrasos || 0 },
    { cod: "0941", d: "ADIANTAMENTO SALARIAL", ref: "", dsc: +f.adiantamento || 0 },
    { cod: "0945", d: "COMPRAS NA EMPRESA (AUTORIZADO)", ref: "", dsc: +f.compras || 0 },
    { cod: "0950", d: "VALE-TRANSPORTE", ref: "6,00%", dsc: +f.vt || 0 },
    { cod: "0998", d: "INSS SOBRE SALARIO", ref: pct(+f.inss || 0), dsc: +f.inss || 0 },
    { cod: "0999", d: "IRRF SOBRE SALARIO", ref: "", dsc: +f.irrf || 0 },
  ].filter((l) => l.cod === "0001" || l.venc || l.dsc);
  const totVenc = r2(linhas.reduce((s, l) => s + (l.venc || 0), 0));
  const totDsc = r2(linhas.reduce((s, l) => s + (l.dsc || 0), 0));
  // cabecalho: empregador + titulo + competencia
  p.caixa(x0, 34, larg, 58);
  p.txt(x0 + 8, 50, EMPRESA.nome, 11, true);
  p.txt(x0 + 8, 63, `CNPJ ${EMPRESA.cnpj}`, 8);
  p.txt(x0 + 8, 74, `${EMPRESA.endereco} - CEP ${EMPRESA.cep}`, 7.5);
  p.txt(x0 + 8, 85, EMPRESA.ramo.slice(0, 92), 7);
  p.dir(x1 - 8, 50, "RECIBO DE PAGAMENTO DE SALARIO", 10.5, true);
  p.dir(x1 - 8, 65, `Competencia ${mes}/${ano}`, 9.5, true);
  p.dir(x1 - 8, 77, `Emitido em ${fmtDataHora(new Date())}`, 7.5);
  p.dir(x1 - 8, 88, f.status === "fechada" ? "FOLHA FECHADA" : "RASCUNHO - CONFERENCIA", 7.5, true);
  // identificacao do colaborador
  p.caixa(x0, 98, larg, 52);
  p.linha(x0, 124, x1, 124, 0.4);
  const campo = (x, y, rot, val, size) => { p.txt(x, y, rot, 6.5); p.txt(x, y + 11, val || "-", size || 9); };
  campo(x0 + 8, 108, "MATRICULA", u?.matricula);
  campo(x0 + 88, 108, "NOME DO COLABORADOR", u?.nome, 9.5);
  campo(x0 + 340, 108, "CPF", u?.cpf);
  campo(x0 + 430, 108, "ADMISSAO", u?.admissao ? fmtData(u.admissao) : "-");
  campo(x0 + 8, 134, "FUNCAO", u?.cargo || "-");
  campo(x0 + 200, 134, "JORNADA CONTRATUAL", jornadaContratualTxt(comp));
  campo(x0 + 340, 134, "DEPENDENTES IRRF", String(dep));
  campo(x0 + 430, 134, "DIAS TRABALHADOS", `${dias}`);
  // tabela de verbas
  let y = 162;
  p.fundo(x0, y, larg, 15);
  p.caixa(x0, y, larg, 15);
  p.txt(x0 + 6, y + 10.5, "COD", 7.5, true);
  p.txt(cDesc, y + 10.5, "DESCRICAO", 7.5, true);
  p.dir(cRef, y + 10.5, "REFERENCIA", 7.5, true);
  p.dir(cVenc, y + 10.5, "VENCIMENTOS", 7.5, true);
  p.dir(cDesconto, y + 10.5, "DESCONTOS", 7.5, true);
  y += 15;
  const yIni = y;
  linhas.forEach((l) => {
    y += 14;
    p.txt(x0 + 6, y, l.cod, 8.5);
    p.txt(cDesc, y, l.d, 8.5);
    p.dir(cRef, y, l.ref || "", 8.5);
    if (l.venc) p.dir(cVenc, y, brl(l.venc), 8.5);
    if (l.dsc) p.dir(cDesconto, y, brl(l.dsc), 8.5);
  });
  const yFim = Math.max(y + 6, yIni + 250);
  p.caixa(x0, yIni, larg, yFim - yIni);
  p.linha(cRef + 6, yIni, cRef + 6, yFim, 0.4);
  p.linha(cVenc + 6, yIni, cVenc + 6, yFim, 0.4);
  // totais
  let yt = yFim;
  p.fundo(x0, yt, larg, 16);
  p.caixa(x0, yt, larg, 16);
  p.txt(cDesc, yt + 11, "TOTAIS DO MES", 8, true);
  p.dir(cVenc, yt + 11, brl(totVenc), 9, true);
  p.dir(cDesconto, yt + 11, brl(totDsc), 9, true);
  yt += 16;
  p.caixa(x0, yt, larg, 22);
  p.txt(cDesc, yt + 15, "VALOR LIQUIDO A RECEBER", 10, true);
  p.dir(cDesconto, yt + 15, brl(f.liquido), 13, true);
  // bases de calculo
  yt += 32;
  p.caixa(x0, yt, larg, 34);
  const bases = [
    ["SALARIO CONTRATUAL", brl(+u?.salario || bruto)],
    ["BASE INSS", brl(base)],
    ["BASE FGTS", brl(base)],
    ["FGTS DO MES (8%)", brl(fgts)],
    ["BASE IRRF", brl(baseIrrf)],
  ];
  bases.forEach((b, i) => {
    const x = x0 + 8 + i * (larg / bases.length);
    p.txt(x, yt + 12, b[0], 6.5);
    p.txt(x, yt + 25, b[1], 9, true);
  });
  // declaracao e assinatura
  yt += 52;
  p.txt(x0, yt, "Declaro ter recebido a importancia liquida discriminada neste recibo, referente ao meu salario do mes acima.", 8.5);
  yt += 44;
  p.linha(x0 + 10, yt, x0 + 250, yt, 0.7);
  p.txt(x0 + 10, yt + 11, "Assinatura do colaborador", 7.5);
  p.linha(x0 + 300, yt, x1, yt, 0.7);
  p.txt(x0 + 300, yt + 11, `${EMPRESA.cidade}, ____ de _______________ de ${ano}`, 7.5);
  // rodape
  p.txt(x0, PDF_H - 54, "Documento gerencial gerado pelo Ponto Renovar a partir das marcacoes do periodo.", 7);
  p.txt(x0, PDF_H - 44, "Nao substitui a folha oficial do contador (eSocial, guias e obrigacoes acessorias). Tabelas 2026: INSS Portaria MPS/MF e IRRF Lei 15.270/2025.", 7);
  p.txt(x0, PDF_H - 34, `${EMPRESA.nome} - CNPJ ${EMPRESA.cnpj}`, 7);
  return p.conteudo();
}

/* Espelho de ponto em PDF: marcacoes do mes, jornada prevista, saldo, legenda das
   ressalvas e o aceite eletronico do colaborador (quando houver). Multipagina. */
function pdfEspelhoPonto(u, dias, comp, aceite) {
  const x0 = 36, x1 = 559, larg = x1 - x0;
  const cData = x0 + 6, cExp = x0 + 62, cMarc = x0 + 152, cTrab = 404, cPrev = 470, cSaldo = x1 - 6;
  const itens = Object.entries(dias).map(([dia, regs]) => {
    const dt = new Date(regs[0].ts);
    const exp = expedienteDoDia(dt);
    const min = minutosDia(regs);
    const pares = Math.min(regs.filter((r) => r.tipo === "entrada").length, regs.filter((r) => r.tipo === "saida").length);
    const desc = exp.intervaloMin > 0
      ? (pares <= 1 ? exp.intervaloMin : (pares === 2 && exp.lancheMin ? exp.lancheMin : 0))
      : 0;
    const rot = exp.jornadaMin === 0 ? (exp.rotulo.indexOf("feriado") === 0 ? "FERIADO" : (dt.getDay() === 6 ? "SABADO SEM EXPEDIENTE" : "DOMINGO")) : jornada42h(dataISO(dt)) ? "SEG-SEX 8:30-18:24" : (exp.jornadaMin <= 300 ? (horarioNovo(dataISO(dt)) ? "SABADO 8-12h" : "SABADO 8-13h") : (horarioLanche(dataISO(dt)) ? "SEG-SEX 8:30-18h" : (horarioNovo(dataISO(dt)) ? "SEG-SEX 9-18h" : "SEG-SEX 8-18h")));
    const marcas = regs.map((r) => fmtHora(r.ts)
      + (r.ajustada ? "*" : r.automatica ? "A" : "")
      + (r.metodo === "sem_verificacao" ? "!" : "")
      + (r.offline ? "F" : "")
      + (r.geoStatus === "dispensado_por_falha" ? "G" : "")).join("  ");
    return { dia, dt, rot, min, prev: exp.jornadaMin, saldo: min - desc - exp.jornadaMin, marcas };
  }).sort((a, b) => a.dt - b.dt);
  const somaTrab = itens.reduce((s, i) => s + i.min, 0);
  const somaPrev = itens.reduce((s, i) => s + i.prev, 0);
  const somaSaldo = itens.reduce((s, i) => s + i.saldo, 0);
  const todos = Object.values(dias).reduce((ac, v) => ac.concat(v), []);
  const legenda = [];
  if (todos.some((r) => r && r.ajustada)) legenda.push("*  horario corrigido com justificativa (marcacao original preservada na auditoria)");
  if (todos.some((r) => r && r.automatica)) legenda.push("A  saida preenchida automaticamente pelo sistema no fim do expediente");
  if (todos.some((r) => r && r.metodo === "sem_verificacao")) legenda.push("!  batida registrada sem verificacao biometrica do aparelho");
  if (todos.some((r) => r && r.offline)) legenda.push("F  registrada sem rede - horario do proprio aparelho");
  if (todos.some((r) => r && r.geoStatus === "dispensado_por_falha")) legenda.push("G  registrada sem localizacao, com justificativa do colaborador");
  if (!legenda.length) legenda.push("Nenhuma marcacao com ressalva neste periodo.");
  const paginas = [];
  let p = null, y = 0;
  const cabecalho = () => {
    p = pdfPagina();
    p.caixa(x0, 34, larg, 58);
    p.txt(x0 + 8, 50, EMPRESA.nome, 11, true);
    p.txt(x0 + 8, 63, "CNPJ " + EMPRESA.cnpj, 8);
    p.txt(x0 + 8, 74, EMPRESA.endereco + " - CEP " + EMPRESA.cep, 7.5);
    p.txt(x0 + 8, 85, "Controle de jornada - CLT art. 74 e Portaria MTP 671/2021", 7);
    p.dir(x1 - 8, 50, "ESPELHO DE PONTO", 10.5, true);
    p.dir(x1 - 8, 65, "Competencia " + rotuloComp(comp), 9.5, true);
    p.dir(x1 - 8, 77, "Emitido em " + fmtDataHora(new Date()), 7.5);
    p.dir(x1 - 8, 88, "Pagina " + (paginas.length + 1), 7.5);
    p.caixa(x0, 98, larg, 52);
    p.linha(x0, 124, x1, 124, 0.4);
    const campo = (x, yy, rt, val, size) => { p.txt(x, yy, rt, 6.5); p.txt(x, yy + 11, val || "-", size || 9); };
    campo(x0 + 8, 108, "MATRICULA", u && u.matricula);
    campo(x0 + 88, 108, "NOME DO COLABORADOR", u && u.nome, 9.5);
    campo(x0 + 340, 108, "CPF", u && u.cpf);
    campo(x0 + 430, 108, "ADMISSAO", u && u.admissao ? fmtData(u.admissao) : "-");
    campo(x0 + 8, 134, "FUNCAO", (u && u.cargo) || "-");
    campo(x0 + 200, 134, "JORNADA CONTRATUAL", jornadaContratualTxt(comp));
    campo(x0 + 430, 134, "DIAS COM MARCACAO", String(itens.length));
    y = 160;
    p.fundo(x0, y, larg, 16, 0.88);
    p.caixa(x0, y, larg, 16);
    p.txt(cData, y + 11, "DATA", 7.5, true);
    p.txt(cExp, y + 11, "EXPEDIENTE", 7.5, true);
    p.txt(cMarc, y + 11, "MARCACOES", 7.5, true);
    p.dir(cTrab, y + 11, "TRABALHADO", 7.5, true);
    p.dir(cPrev, y + 11, "PREVISTO", 7.5, true);
    p.dir(cSaldo, y + 11, "SALDO", 7.5, true);
    y += 16;
  };
  itens.forEach((it) => {
    if (!p || y > 700) { if (p) paginas.push(p.conteudo()); cabecalho(); }
    p.txt(cData, y + 9.5, it.dia, 8);
    p.txt(cExp, y + 9.5, it.rot, 7);
    p.txt(cMarc, y + 9.5, it.marcas, 8);
    p.dir(cTrab, y + 9.5, hmm(it.min), 8);
    p.dir(cPrev, y + 9.5, hmm(it.prev), 8);
    p.dir(cSaldo, y + 9.5, hmm(it.saldo), 8, true);
    p.linha(x0, y + 13, x1, y + 13, 0.3);
    y += 13.5;
  });
  if (!p) { cabecalho(); p.txt(cData, y + 12, "Nenhuma marcacao registrada nesta competencia.", 8.5); y += 20; }
  if (y > 600) { paginas.push(p.conteudo()); cabecalho(); }
  p.fundo(x0, y, larg, 18, 0.88);
  p.caixa(x0, y, larg, 18);
  p.txt(cData, y + 12, "TOTAIS DO PERIODO", 8, true);
  p.dir(cTrab, y + 12, hmm(somaTrab), 9, true);
  p.dir(cPrev, y + 12, hmm(somaPrev), 9, true);
  p.dir(cSaldo, y + 12, hmm(somaSaldo), 9, true);
  y += 32;
  p.txt(x0, y, "LEGENDA DAS MARCACOES", 7, true);
  y += 11;
  legenda.forEach((l) => { p.txt(x0, y, l, 7); y += 10; });
  y += 6;
  p.caixa(x0, y, larg, 64);
  p.txt(x0 + 8, y + 14, "CONFERENCIA DO COLABORADOR", 7, true);
  if (aceite) {
    p.txt(x0 + 8, y + 29, aceite.status === "aceito"
      ? "Espelho conferido e ACEITO em " + fmtDataHora(aceite.em) + " pelo proprio colaborador, no aplicativo."
      : "Espelho CONTESTADO em " + fmtDataHora(aceite.em) + " pelo colaborador, no aplicativo.", 8.5);
    if (aceite.obs) p.txt(x0 + 8, y + 42, ("Observacao: " + aceite.obs).slice(0, 120), 7.5);
    p.txt(x0 + 8, y + 56, "O aceite eletronico registra a ciencia do colaborador; nao convalida erro nem impede correcao posterior.", 7);
  } else {
    p.txt(x0 + 8, y + 29, "Sem aceite eletronico registrado para esta competencia - conferir e assinar abaixo.", 8);
    p.linha(x0 + 10, y + 50, x0 + 250, y + 50, 0.7);
    p.txt(x0 + 10, y + 60, "Assinatura do colaborador", 6.5);
    p.linha(x0 + 300, y + 50, x1 - 10, y + 50, 0.7);
    p.txt(x0 + 300, y + 60, EMPRESA.cidade + ", ____ de _______________ de " + String(comp).slice(0, 4), 6.5);
  }
  p.txt(x0, PDF_H - 54, "Documento gerado pelo Ponto Renovar a partir das marcacoes originais do periodo.", 7);
  p.txt(x0, PDF_H - 44, "Correcoes de horario ficam registradas com justificativa, autor e data na auditoria do sistema.", 7);
  p.txt(x0, PDF_H - 34, EMPRESA.nome + " - CNPJ " + EMPRESA.cnpj, 7);
  paginas.push(p.conteudo());
  return pdfArquivo(paginas);
}

function baixarArquivo(conteudo, nome) {
  const bytes = new Uint8Array([...conteudo].map((c) => Math.min(c.charCodeAt(0), 255)));
  const blob = new Blob([bytes], { type: "text/plain;charset=ISO-8859-1" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  URL.revokeObjectURL(a.href);
}


/* ---------- notificacao real no aparelho ----------
   No iPhone o construtor new Notification() não existe (nem instalado): só o
   service worker consegue exibir aviso do sistema. Por isso tentamos primeiro
   o registration.showNotification e caímos pro construtor no desktop. */
const TELAS_ATALHO = ["ponto", "espelho", "banco", "holerite", "ferias", "time"];

function telaInicial() {
  try {
    const t = new URLSearchParams(window.location.search).get("ir");
    return TELAS_ATALHO.indexOf(t) >= 0 ? t : "ponto";
  } catch { return "ponto"; }
}

async function notificarAparelho(titulo, corpo, marca) {
  const opcoes = {
    body: corpo,
    tag: marca || "ponto-renovar",
    lang: "pt-BR",
    icon: "icon-192.png",
    badge: "icon-192.png",
    data: { url: "./" },
  };
  try {
    if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(titulo, opcoes);
        return "aparelho";
      }
    }
  } catch {}
  try { new Notification(titulo, opcoes); return "janela"; } catch {}
  return "nenhum";
}

function appInstalado() {
  try {
    if (window.__APP_PWA && typeof window.__APP_PWA.instalado === "boolean") return window.__APP_PWA.instalado;
    if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) return true;
    if (window.navigator && window.navigator.standalone === true) return true;
  } catch {}
  return false;
}

function legendaLembretes(status, instalado) {
  if (status === "granted") return "chegam como aviso do celular \u2714 \u2014 push de servidor: chega mesmo com o app fechado.";
  if (status === "denied") return "aviso do celular bloqueado nas configura\u00e7\u00f5es do navegador \u2014 o lembrete continua aparecendo dentro do app.";
  if (status === "unsupported") return instalado
    ? "este aparelho n\u00e3o permite aviso do sistema \u2014 o lembrete aparece dentro do app."
    : "adicione o app \u00e0 tela de in\u00edcio para receber aviso do celular; sem isso o lembrete s\u00f3 aparece dentro do app.";
  return "toque em Ativar para receber aviso do celular; sem isso o lembrete s\u00f3 aparece dentro do app.";
}

/* ================= Momentos: a frase certa na hora certa =================
   Bater ponto e obrigacao; abrir o app com gosto, nao. Uma linha curta na
   chegada, outra na saida, e um recado decente no primeiro e no ultimo dia
   de casa custam zero de banco de dados e mudam o jeito que o app soa.

   Regra que nao se quebra: NADA de sorteio a cada render. A frase sai do
   dia do ano somado ao nome da pessoa, entao ela le a MESMA frase o dia
   inteiro e uma diferente amanha. Com Math.random() a frase ficaria
   piscando a cada tique do relogio, que roda de segundo em segundo. */
const FRASES_CHEGADA = [
  "Comece pelo mais fácil — o resto engrena depois.",
  "Chegou, já é meio caminho: o dia rende mais quando começa sem correria.",
  "Um dia de cada vez, e hoje é este.",
  "Antes de tudo, respire fundo uma vez. Agora sim.",
  "Feito é melhor que perfeito.",
  "Time que chega junto entrega junto.",
  "Comece devagar que o ritmo vem sozinho.",
  "O que sai daqui vira o serviço de alguém lá fora.",
  "Hoje também dá pra aprender alguma coisa nova.",
  "Sua presença conta mais do que parece por aqui.",
];
const FRASES_SAIDA = [
  "Encerrado. O que ficou pra amanhã pode esperar — descanse.",
  "Bom descanso. Amanhã o assunto continua.",
  "Fechou o dia. Desligue de verdade: o expediente acabou.",
  "Obrigado pelo dia de hoje. Vá com calma na volta.",
  "O trabalho fica, você vai.",
  "Dia cumprido. Aproveite o resto dele com quem você gosta.",
  "Ponto batido, consciência tranquila. Até amanhã!",
  "Descansar também é parte do trabalho.",
  "Fim de expediente: guarde energia pra amanhã.",
  "Vá bem. E chegue bem.",
];
const FRASES_BOAS_VINDAS = [
  "Que bom ter você aqui. Pergunte tudo o que precisar — ninguém nasce sabendo o caminho da casa.",
  "Bem-vindo(a) ao time. Comece no seu ritmo: os primeiros dias são pra entender, não pra correr.",
  "Sua chegada fecha uma lacuna no serviço e abre uma cadeira na equipe. Seja bem-vindo(a)!",
  "A partir de hoje você faz parte disso. Conte com a gente.",
  "Aqui o ponto é simples: registre a jornada e o resto a gente combina conversando.",
  "Feliz começo. Que este seja um lugar onde você cresça.",
];
/* Desligamento nao pede frase motivacional — pede respeito e sobriedade.
   Estas linhas sao SUGESTAO pro gestor copiar, nunca envio automatico. */
const FRASES_DESPEDIDA = [
  "Obrigado pelo tempo e pelo trabalho dedicados à empresa. Desejamos sucesso no próximo passo.",
  "O ciclo aqui se encerra e o respeito fica. Boa sorte no que vem.",
  "Agradecemos cada dia trabalhado. As portas seguem abertas pro futuro.",
  "Toda passagem deixa marca. Obrigado pela sua, e sucesso adiante.",
  "Fica o reconhecimento pelo trabalho entregue. Desejamos o melhor daqui pra frente.",
  "Obrigado por ter feito parte do time. Que o próximo caminho seja bom.",
];

function diaDoAno(dt) {
  const d = dt || new Date();
  const ini = new Date(d.getFullYear(), 0, 1);
  return Math.floor((d.getTime() - ini.getTime()) / 86400000);
}
function sementeTexto(txt) {
  const t = String(txt || "");
  let s = 7;
  for (let i = 0; i < t.length; i++) s = (s * 31 + t.charCodeAt(i)) % 100003;
  return s;
}
/* Determinista: mesma pessoa + mesmo dia = mesma frase, sempre. */
function fraseDoDia(lista, chave, dt) {
  if (!lista || !lista.length) return "";
  return lista[(diaDoAno(dt) + sementeTexto(chave)) % lista.length];
}
function saudacaoDaHora(dt) {
  const h = (dt || new Date()).getHours();
  if (h < 5) return "Boa madrugada";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}
function primeiroNome(nome) {
  const p = String(nome || "").trim().split(/\s+/);
  return p[0] || "";
}

/* ================= Hidratacao e pausas =================
   Onde o dado fica: SO no aparelho (localStorage). Quantos copos alguem bebeu
   nao e dado de jornada, nao vira coluna no banco e nao aparece pro gestor —
   isso seria vigiar saude alheia. Se a pessoa limpar o navegador, o contador
   zera, e esta tudo bem: e um empurraozinho, nao registro legal.
   Nao e recomendacao medica. A meta usa a referencia popular de 8 copos e da
   pra ajustar no proprio cartao; quem tem restricao medica ajusta ou ignora. */
const AGUA_META_PADRAO = 8;
const AGUA_COPO_ML = 250;
const AGUA_INTERVALO_MIN = 90;
const DICAS_PAUSA = [
  "Olhe pra algo distante por 20 segundos — descansa a vista da tela.",
  "Levante e ande um pouco: o corpo cobra caro cada hora sentado.",
  "Solte os ombros e gire o pescoço devagar, sem forçar.",
  "Se der, coma algo de verdade no intervalo — café não é almoço.",
  "Confira a postura: pés no chão, costas apoiadas.",
];
function aguaChaveDoDia(userId, dt) {
  const d = dt || new Date();
  const dia = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  return "pr_agua_" + (userId || "anon") + "_" + dia;
}
function aguaLer(userId, dt) {
  try {
    const v = parseInt(localStorage.getItem(aguaChaveDoDia(userId, dt)) || "0", 10);
    return v > 0 ? v : 0;
  } catch { return 0; }
}
function aguaGravar(userId, copos, dt) {
  const v = copos > 0 ? copos : 0;
  try { localStorage.setItem(aguaChaveDoDia(userId, dt), String(v)); } catch {}
  return v;
}
/* Meta escolhida pela pessoa (some junto se ela limpar o navegador). */
function aguaLerMeta(userId) {
  try {
    const v = parseInt(localStorage.getItem("pr_agua_meta_" + (userId || "anon")) || "0", 10);
    return v >= 4 && v <= 16 ? v : AGUA_META_PADRAO;
  } catch { return AGUA_META_PADRAO; }
}
function aguaGravarMeta(userId, meta) {
  const v = meta < 4 ? 4 : (meta > 16 ? 16 : meta);
  try { localStorage.setItem("pr_agua_meta_" + (userId || "anon"), String(v)); } catch {}
  return v;
}

/* ---------- Rituais do time: reuniões, pauta e combinados ----------
   O calendário é determinístico: a mesma data devolve sempre as mesmas
   reuniões, sem sorteio e sem consultar o banco. Assim o aviso funciona
   offline e todo mundo vê exatamente o mesmo horário e a mesma pauta. */
const RITUAL_QUINZENAL_PARIDADE = 0; // semanas ISO pares levam a quinzenal

const RITUAIS = [
  {
    id: "semanal",
    icone: "🗓️",
    nome: "Planejamento da semana",
    quando: "toda segunda-feira",
    inicio: "09:15",
    duracaoMin: 45,
    resumo: "Começa pelas pessoas e só depois pelas tarefas: energia, metas e dependências.",
    blocos: [
      { min: 10, tipo: "energia", titulo: "Check-in de energia",
        detalhe: "Cada um dá uma nota de 1 a 10 para o próprio ânimo e explica o motivo em uma frase. Os outros pensam em como aliviar a carga desse colega na semana." },
      { min: 25, tipo: "metas", titulo: "Metas da semana",
        detalhe: "Definição das metas e divisão exata das tarefas no gerenciador que a equipe usa (Trello, Notion e afins). Aqui se responde: o que entreguei na semana passada e no que vou focar agora." },
      { min: 10, tipo: "acoes", titulo: "Dependências",
        detalhe: "O que eu preciso que você me entregue para conseguir avançar? Cada dependência vira um combinado com dono e prazo." },
    ],
  },
  {
    id: "quinzenal",
    icone: "🧩",
    nome: "Resolução de problemas · 3 Pilares",
    quando: "uma segunda sim, outra não",
    inicio: "14:00",
    duracaoMin: 60,
    resumo: "O time escolhe o maior gargalo dos últimos 15 dias e ataca ele por três ângulos.",
    blocos: [
      { min: 10, tipo: "gargalo", titulo: "Escolher o gargalo",
        detalhe: "Qual foi o maior travamento operacional dos últimos 15 dias? Escolham um só, o que mais doeu." },
      { min: 15, tipo: "criativo", titulo: "Pilar Criativo",
        detalhe: "Quem assume este papel propõe saídas sem filtro, inclusive as improváveis. Ninguém critica nesta etapa." },
      { min: 15, tipo: "pratico", titulo: "Pilar Prático",
        detalhe: "Quem assume este papel traduz as ideias em passos possíveis: quem faz, com o quê e em quanto tempo." },
      { min: 10, tipo: "critico", titulo: "Pilar Crítico",
        detalhe: "Quem assume este papel procura onde o plano quebra: risco, custo, efeito colateral, o que já falhou antes." },
      { min: 10, tipo: "acoes", titulo: "Decisão definitiva",
        detalhe: "A solução escolhida vira combinados com dono e prazo. Sem dono e sem data, não foi decidido." },
    ],
  },
  {
    id: "mensal",
    icone: "📊",
    nome: "Retrospectiva do mês",
    quando: "última sexta-feira do mês",
    inicio: "15:00",
    duracaoMin: 60,
    resumo: "Metade do tempo nos números, metade no reconhecimento de quem fez os números acontecerem.",
    blocos: [
      { min: 30, tipo: "numeros", titulo: "Análise fria dos números",
        detalhe: "Resultados coletivos do mês que passou, sem justificativa e sem defesa: o que os dados mostram." },
      { min: 30, tipo: "elogios", titulo: "Elogios profissionais direcionados",
        detalhe: "Cada um reconhece um colega por algo concreto: quero reconhecer fulano por ter resolvido o problema X, isso salvou nosso prazo." },
    ],
  },
];

/* Semana ISO: é ela que sustenta a regra "uma segunda sim, outra não". */
function semanaISO(dt) {
  const a = new Date(Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate()));
  const dia = a.getUTCDay() || 7;
  a.setUTCDate(a.getUTCDate() + 4 - dia);
  const ini = new Date(Date.UTC(a.getUTCFullYear(), 0, 1));
  return Math.ceil(((a - ini) / 86400000 + 1) / 7);
}

function ultimaSextaDoMes(dt) {
  const d = new Date(dt.getFullYear(), dt.getMonth() + 1, 0);
  while (d.getDay() !== 5) d.setDate(d.getDate() - 1);
  return d;
}

function ritualPorId(id) { return RITUAIS.filter((r) => r.id === id)[0] || null; }

/* Reuniões de uma data. Dia sem expediente (domingo ou feriado) não tem
   reunião: o app não chama ninguém para trabalhar em dia de folga. */
function reunioesDoDia(dt) {
  const out = [];
  try {
    const exp = expedienteDoDia(dt);
    if (!exp || !exp.jornadaMin) return out;
  } catch { return out; }
  if (dt.getDay() === 1) {
    out.push(ritualPorId("semanal"));
    if (semanaISO(dt) % 2 === RITUAL_QUINZENAL_PARIDADE) out.push(ritualPorId("quinzenal"));
  }
  const us = ultimaSextaDoMes(dt);
  if (us.getMonth() === dt.getMonth() && us.getDate() === dt.getDate()) out.push(ritualPorId("mensal"));
  return out.filter(Boolean);
}

/* Primeira data com reunião a partir de "base". Olhando 21 dias para frente
   o aviso de sexta já enxerga a segunda, sem depender de feriado nenhum. */
function proximasReunioes(base, dias) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const limite = dias || 21;
  for (let i = 0; i < limite; i++) {
    const lista = reunioesDoDia(d);
    if (lista.length) return { data: new Date(d), reunioes: lista };
    d.setDate(d.getDate() + 1);
  }
  return null;
}

function inicioEmMinutos(hhmm) {
  const p = String(hhmm || "").split(":");
  return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
}

const DIAS_POR_EXTENSO = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/* Rótulo honesto: na sexta o aviso diz "segunda-feira, 10/08", não "amanhã". */
function rotuloDiaReuniao(alvo, base) {
  const a = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const b = new Date(alvo.getFullYear(), alvo.getMonth(), alvo.getDate());
  const dif = Math.round((b - a) / 86400000);
  if (dif === 0) return "hoje";
  if (dif === 1) return "amanhã";
  return DIAS_POR_EXTENSO[b.getDay()] + ", " + String(b.getDate()).padStart(2, "0") + "/" + String(b.getMonth() + 1).padStart(2, "0");
}

function textoAvisoReuniao(ritual, rotulo, assuntos) {
  const extra = (assuntos || []).filter(Boolean);
  /* Com tres assuntos, "a e b e c" fica ruim de ler na tela de bloqueio. */
  const lista = extra.length > 1
    ? extra.slice(0, -1).join(", ") + " e " + extra[extra.length - 1]
    : extra.join("");
  return ritual.nome + " " + rotulo + " às " + ritual.inicio + " (" + ritual.duracaoMin + " min). Pauta: " + ritual.blocos.map((b) => b.titulo).join(" · ") + "."
    + (extra.length ? " Já na mesa: " + lista + "." : "");
}

/* Guarda no próprio aparelho (localStorage), como a hidratação. Hoje só o
   check-in de energia PARA aqui: combinados, respostas das três perguntas e
   atas já sobem para o banco quando as tabelas opcionais existem, e este
   armazenamento passou a ser a rede de segurança de quem está sem tabela ou
   sem internet. A nota de ânimo continua fora do banco de propósito — humor
   de pessoa virando histórico consultável muda a nota, não o humor. */
const RIT_PREFIXO = "pr_ritual_";
function ritLer(chave, padrao) {
  try {
    const v = localStorage.getItem(RIT_PREFIXO + chave);
    if (v === null || v === undefined) return padrao;
    const o = JSON.parse(v);
    return o === null || o === undefined ? padrao : o;
  } catch { return padrao; }
}
function ritGravar(chave, valor) {
  try { localStorage.setItem(RIT_PREFIXO + chave, JSON.stringify(valor)); } catch {}
  return valor;
}

/* Combinados: o que foi acordado vira tarefa com dono e prazo. Sem dono e
   sem data não é combinado, é conversa. */
function acoesLer(userId) {
  const l = ritLer("acoes_" + (userId || "anon"), []);
  return Array.isArray(l) ? l : [];
}
function acoesGravar(userId, lista) {
  return ritGravar("acoes_" + (userId || "anon"), (lista || []).slice(0, 200));
}
function acaoNova(texto, dono, prazo, origem) {
  return {
    id: "a" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    texto: String(texto || "").trim().slice(0, 280),
    dono: String(dono || "").trim().slice(0, 80),
    prazo: String(prazo || "").slice(0, 10),
    origem: String(origem || "").slice(0, 40),
    criadoEm: new Date().toISOString(),
    feito: false,
    feitoEm: "",
  };
}
function acoesAbertas(lista) { return (lista || []).filter((a) => a && !a.feito); }
function acoesAtrasadas(lista, hojeIso) { return acoesAbertas(lista).filter((a) => a.prazo && a.prazo < hojeIso); }
function acoesConcluidasDesde(lista, iso) { return (lista || []).filter((a) => a && a.feito && a.feitoEm && a.feitoEm >= iso); }

/* ---------- Numeros da retrospectiva do mes --------------------------------
   Regra de ouro daqui: sai time, nao sai pessoa. Estas funcoes devolvem soma
   e media do grupo e nunca uma lista de quem chegou tarde ou de quem faltou.
   Retrospectiva com nome de atrasado no telao deixa de ser retrospectiva e
   vira tribunal - e no mes seguinte ninguem mais fala a verdade na reuniao.
   Quando o mes nao tem marcacao nenhuma, `vazio` volta true pra tela poder
   dizer "ainda nao ha dados" em vez de exibir uma parede de zeros.
   `compDe` e `compAtual` ja existem la em cima, na parte do holerite: mes de
   competencia e o mesmo conceito nos dois lugares, entao nao se duplica. */
function compAnterior(comp) {
  const p = String(comp || "").split("-");
  const ano = parseInt(p[0], 10);
  const mes = parseInt(p[1], 10);
  if (!ano || !mes || mes < 1 || mes > 12) return "";
  return compDe(new Date(ano, mes - 2, 15)); // dia 15 evita virada de fuso
}

const MESES_EXTENSO = ["janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function compExtenso(comp) {
  const p = String(comp || "").split("-");
  const m = parseInt(p[1], 10);
  return MESES_EXTENSO[m - 1] ? MESES_EXTENSO[m - 1] + " de " + p[0] : String(comp || "");
}

function numerosDoMes(usuarios, registros, faltas, acoes, comp) {
  const mes = String(comp || "").slice(0, 7);
  const ativos = (usuarios || []).filter((u) => u && u.ativo !== false);
  const regsMes = (registros || []).filter((r) => r && r.ts && dataISO(new Date(r.ts)).slice(0, 7) === mes);
  const faltasMes = (faltas || []).filter((f) => f && String(f.data || "").slice(0, 7) === mes);
  let diasTrab = 0, saldoMin = 0, atrasos = 0, faltasN = 0, trabalhadoMin = 0;
  ativos.forEach((u) => {
    const a = analisarAssiduidade(u.id, regsMes, faltasMes);
    diasTrab += a.diasTrab;
    saldoMin += a.saldoMin;
    atrasos += a.atrasos;
    faltasN += a.faltas;
    const dias = agruparPorDia(regsMes, u.id);
    Object.keys(dias).forEach((k) => { trabalhadoMin += minutosDia(dias[k]); });
  });
  const noMes = (iso) => String(iso || "").slice(0, 7) === mes;
  const lista = acoes || [];
  const criados = lista.filter((a) => a && noMes(a.criadoEm)).length;
  const feitos = lista.filter((a) => a && a.feito && noMes(a.feitoEm)).length;
  return {
    mes,
    pessoas: ativos.length,
    diasTrab,
    trabalhadoMin,
    saldoMin,
    atrasos,
    faltas: faltasN,
    // Pontualidade do grupo, em percentual de dias de expediente sem atraso.
    pontualidadePct: diasTrab > 0 ? Math.round(((diasTrab - atrasos) / diasTrab) * 100) : 0,
    combCriados: criados,
    combFeitos: feitos,
    combAbertos: acoesAbertas(lista).length,
    // Quanto do que foi combinado no mes realmente fechou. E o unico numero
    // aqui que fala de compromisso, e ainda assim fala do time inteiro.
    combFechamentoPct: criados > 0 ? Math.round((feitos / criados) * 100) : 0,
    vazio: diasTrab === 0 && criados === 0 && feitos === 0,
  };
}

/* Media do proprio check-in de energia no mes. Fica de fora do painel
   coletivo de proposito: a nota de animo e de quem escreveu. */
function energiaMediaMes(userId, comp) {
  const mes = String(comp || "").slice(0, 7);
  const l = energiaLer(userId).filter((e) => e && String(e.data || "").slice(0, 7) === mes);
  if (!l.length) return null;
  const soma = l.reduce((acc, e) => acc + (parseInt(e.nota, 10) || 0), 0);
  return { media: Math.round((soma / l.length) * 10) / 10, registros: l.length };
}

/* ---------- combinados no banco (tabela opcional) ----------
   A primeira versao guardava combinado so no aparelho de quem escreveu, e
   por isso o colega nunca via a tarefa que sobrou pra ele. Com a tabela
   `combinados` criada, o app le e grava no Supabase; sem ela tudo continua
   no localStorage, igual antes. Tabela que falta nao pode quebrar tela. */
function mapCombinado(r) {
  return {
    id: r.id,
    texto: r.texto || "",
    dono: r.dono_nome || "",
    donoId: r.dono_id || "",
    prazo: r.prazo || "",
    origem: r.origem || "",
    feito: !!r.feito,
    feitoEm: r.feito_em || "",
    criadoEm: r.criado_em || "",
    criadoPor: r.criado_por || "",
  };
}
async function combinadosBaixar(token) {
  const linhas = await sbSelect(token, "combinados", "select=*&order=criado_em.desc&limit=300");
  return (linhas || []).map(mapCombinado);
}
async function combinadoInserir(token, autorId, acao, donoId) {
  const linhas = await sbInsert(token, "combinados", [{
    texto: acao.texto,
    dono_id: donoId || null,
    dono_nome: acao.dono || null,
    prazo: acao.prazo || null,
    origem: acao.origem || null,
    criado_por: autorId,
  }]);
  return mapCombinado((linhas && linhas[0]) || {});
}
function combinadoMarcar(token, id, feito) {
  const patch = { feito: !!feito, feito_em: feito ? new Date().toISOString() : null };
  return sbUpdate(token, "combinados", "id=eq." + encodeURIComponent(id), patch);
}

/* Ajuste do time mora numa tabela chave/valor: o gestor grava uma vez e todo
   mundo enxerga o mesmo. Hoje guarda os enderecos das salas (geral e um por
   ritual) e a semente usada para sugerir endereco. Antes isso ficava no
   localStorage do gestor, ou seja, ninguem mais via. */
async function configBaixar(token) {
  const linhas = await sbSelect(token, "config_time", "select=chave,valor");
  const o = {};
  (linhas || []).forEach((r) => { o[r.chave] = r.valor || ""; });
  return o;
}
function configGravar(token, userId, chave, valor) {
  const linha = { chave, valor: valor || "", atualizado_por: userId || null, atualizado_em: new Date().toISOString() };
  return sbUpsert(token, "config_time", [linha], "chave");
}

/* ---------- mural de conquistas e circulo de elogios (tabelas opcionais) ----------
   Vitoria que ninguem conta vira rotina esquecida, e elogio que fica so na
   cabeca nao chega em ninguem. As tabelas `conquistas` e `elogios` deixam os
   dois visiveis pro time inteiro. Sem elas nada quebra: o mural volta pro
   aparelho de quem escreveu e a tela avisa isso com todas as letras.
   Regra que nao muda: nada daqui vira ponto de premio nem de gamificacao.
   Reconhecimento que vale nota deixa de ser reconhecimento e vira meta. */
function ritVazio() {
  return {
    conquistas: [], conquistasNoBanco: false,
    elogios: [], elogiosNoBanco: false,
    motivadores: [], motivaNoBanco: false,
    anjo: null, anjoNoBanco: false,
    atas: [], atasNoBanco: false,
    respostas: [], respostasNoBanco: false,
  };
}
function conquistaNova(texto, tipo, autor, autorId) {
  return {
    id: "c" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    texto: String(texto || "").trim().slice(0, 400),
    tipo: tipo === "superacao" ? "superacao" : "vitoria",
    autor: String(autor || "").trim().slice(0, 80),
    autorId: autorId || "",
    criadoEm: new Date().toISOString(),
  };
}
function conquistasLer(userId) {
  const l = ritLer("conquistas_" + (userId || "anon"), []);
  return Array.isArray(l) ? l : [];
}
function conquistasGravar(userId, lista) {
  return ritGravar("conquistas_" + (userId || "anon"), (lista || []).slice(0, 120));
}
function mapConquista(r) {
  return {
    id: r.id,
    texto: r.texto || "",
    tipo: r.tipo === "superacao" ? "superacao" : "vitoria",
    autor: r.autor_nome || "",
    autorId: r.autor_id || "",
    criadoEm: r.criado_em || "",
  };
}
async function conquistasBaixar(token) {
  const linhas = await sbSelect(token, "conquistas", "select=*&order=criado_em.desc&limit=60");
  return (linhas || []).map(mapConquista);
}
async function conquistaInserir(token, autorId, autorNome, item) {
  const linhas = await sbInsert(token, "conquistas", [{
    texto: item.texto,
    tipo: item.tipo,
    autor_id: autorId,
    autor_nome: autorNome || null,
  }]);
  return mapConquista((linhas && linhas[0]) || {});
}

function elogioNovo(texto, de, deId, para, paraId, origem) {
  return {
    id: "e" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    texto: String(texto || "").trim().slice(0, 300),
    de: String(de || "").trim().slice(0, 80),
    deId: deId || "",
    para: String(para || "").trim().slice(0, 80),
    paraId: paraId || "",
    origem: String(origem || "").slice(0, 40),
    criadoEm: new Date().toISOString(),
  };
}
function elogiosLer(userId) {
  const l = ritLer("elogios_" + (userId || "anon"), []);
  return Array.isArray(l) ? l : [];
}
function elogiosGravar(userId, lista) {
  return ritGravar("elogios_" + (userId || "anon"), (lista || []).slice(0, 120));
}
function mapElogio(r) {
  return {
    id: r.id,
    texto: r.texto || "",
    de: r.de_nome || "",
    deId: r.de_id || "",
    para: r.para_nome || "",
    paraId: r.para_id || "",
    origem: r.origem || "",
    criadoEm: r.criado_em || "",
  };
}
async function elogiosBaixar(token) {
  const linhas = await sbSelect(token, "elogios", "select=*&order=criado_em.desc&limit=80");
  return (linhas || []).map(mapElogio);
}
async function elogioInserir(token, deId, deNome, item) {
  const linhas = await sbInsert(token, "elogios", [{
    texto: item.texto,
    de_id: deId,
    de_nome: deNome || null,
    para_id: item.paraId,
    para_nome: item.para || null,
    origem: item.origem || null,
  }]);
  return mapElogio((linhas && linhas[0]) || {});
}
/* ---------- o que me motiva (tabela opcional) ----------
   Tres fatores que fazem a pessoa querer trabalhar, escritos por ela mesma.
   Diferente da nota de animo, isto nasceu pra ser conversado com a lideranca:
   por isso existe um botao separado de compartilhar e a tela diz, antes de
   qualquer coisa, quem vai ler. Enquanto ninguem aperta o botao o texto fica
   so no aparelho. Compartilhar de novo com os campos vazios desfaz. */
function motivaLer(userId) {
  const l = ritLer("motiva_" + (userId || "anon"), ["", "", ""]);
  return Array.isArray(l) ? [l[0] || "", l[1] || "", l[2] || ""] : ["", "", ""];
}
function motivaGravar(userId, fatores) {
  const f = fatores || [];
  return ritGravar("motiva_" + (userId || "anon"), [f[0] || "", f[1] || "", f[2] || ""]);
}
function mapMotivador(r) {
  return {
    userId: r.usuario_id || "",
    nome: r.nome || "",
    fatores: [r.fator_1, r.fator_2, r.fator_3].map((x) => String(x || "").trim()).filter(Boolean),
    atualizadoEm: r.atualizado_em || "",
  };
}
async function motivadoresBaixar(token) {
  const linhas = await sbSelect(token, "motivadores", "select=*&order=atualizado_em.desc");
  return (linhas || []).map(mapMotivador);
}
function motivadorGravar(token, userId, nome, fatores) {
  const f = (fatores || []).map((x) => String(x || "").trim().slice(0, 160));
  return sbUpsert(token, "motivadores", [{
    usuario_id: userId,
    nome: nome || null,
    fator_1: f[0] || null,
    fator_2: f[1] || null,
    fator_3: f[2] || null,
    atualizado_em: new Date().toISOString(),
  }], "usuario_id");
}

/* ---------- dinamica do anjo (tabelas opcionais) ----------
   Cada pessoa cuida em silencio de um colega por uma ou duas semanas: reparar
   no que falta, elogiar, dar suporte. Presente caro fica de fora de proposito,
   o combinado e sobre atencao e nao sobre dinheiro.
   O sorteio embaralha a lista e roda uma casa: assim ninguem tira a si mesmo e
   todo mundo e cuidado por alguem, sem precisar sortear de novo ate dar certo
   (que e justamente o que trava quando o time e pequeno). */
const ANJO_DIAS_PADRAO = 14; // uma a duas semanas: mais que isso o time cansa
/* ---------- telefone: abrir a conversa certa no WhatsApp ----------
   O botao de convite abria o WhatsApp sem destinatario e o gestor tinha de
   procurar a pessoa na mao. Guardando o numero junto do convite, o link ja
   cai na conversa certa. Numero brasileiro pode ser digitado sem o 55 que a
   gente completa; numero de fora precisa vir com o DDI inteiro. Devolve ""
   quando nao da pra confiar no que foi digitado - ai o botao volta a abrir
   o WhatsApp sem destinatario, como era antes, em vez de errar a pessoa. */
const DDI_PADRAO = "55";
function telefoneWhats(bruto) {
  const txt = String(bruto == null ? "" : bruto).trim();
  /* "+" ou "00" na frente e a pessoa dizendo que o DDI ja veio junto. Sem isso,
     11 digitos sao um celular brasileiro sem o 55 - o caso comum aqui dentro. */
  const jaTemDDI = txt.slice(0, 1) === "+" || txt.slice(0, 2) === "00";
  const so = txt.replace(/[^0-9]/g, "");
  if (!so) return "";
  const n = so.slice(0, 2) === "00" ? so.slice(2) : so;
  const ehBrasil = n.slice(0, 2) === DDI_PADRAO && (n.length === 12 || n.length === 13);
  if (jaTemDDI) return ehBrasil ? n : (n.length >= 8 && n.length <= 15 ? n : "");
  if (n.length === 10 || n.length === 11) return DDI_PADRAO + n;
  if (ehBrasil) return n;
  if (n.length >= 12 && n.length <= 15) return n;
  return "";
}
function telefoneBonito(bruto) {
  const n = telefoneWhats(bruto);
  if (!n) return "";
  if (n.slice(0, 2) === DDI_PADRAO && (n.length === 12 || n.length === 13)) {
    const resto = n.slice(4);
    const corte = resto.length === 9 ? 5 : 4;
    return "(" + n.slice(2, 4) + ") " + resto.slice(0, corte) + "-" + resto.slice(corte);
  }
  return "+" + n;
}
function linkWhats(telefone, texto) {
  const n = telefoneWhats(telefone);
  const t = encodeURIComponent(String(texto == null ? "" : texto));
  return n ? "https://wa.me/" + n + "?text=" + t : "https://wa.me/?text=" + t;
}

function sortearAnjos(ids, aleatorio) {
  const u = [];
  (ids || []).forEach((x) => { if (x && u.indexOf(x) < 0) u.push(x); });
  if (u.length < 2) return [];
  const r = typeof aleatorio === "function" ? aleatorio : Math.random;
  for (let i = u.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = u[i]; u[i] = u[j]; u[j] = t;
  }
  return u.map((anjo, i) => ({ anjo, protegido: u[(i + 1) % u.length] }));
}
function anjoPeriodoPadrao(hoje) {
  const ini = hoje instanceof Date ? hoje : new Date();
  const fim = new Date(ini.getTime());
  fim.setDate(fim.getDate() + ANJO_DIAS_PADRAO - 1);
  return { inicio: dataISO(ini), fim: dataISO(fim) };
}
function anjoLer(userId) {
  const o = ritLer("anjo_" + (userId || "anon"), null);
  return o && o.inicio ? o : null;
}
function anjoGravar(userId, dados) {
  return ritGravar("anjo_" + (userId || "anon"), dados);
}
function mapAnjoRodada(r) {
  return { id: r.id, inicio: r.inicio || "", fim: r.fim || "", criadoPor: r.criado_por || "" };
}
async function anjoRodadaAtual(token, hojeIso) {
  const linhas = await sbSelect(token, "anjo_rodada", "select=*&fim=gte." + hojeIso + "&order=inicio.desc&limit=1");
  const r = (linhas || [])[0];
  return r ? mapAnjoRodada(r) : null;
}
/* A policy de leitura do anjo_par so devolve a linha de quem esta perguntando:
   e o banco, e nao a tela, que guarda o segredo de quem cuida de quem. */
async function anjoProtegidoDaRodada(token, rodadaId) {
  const linhas = await sbSelect(token, "anjo_par", "select=protegido_nome&rodada_id=eq." + rodadaId + "&limit=1");
  const r = (linhas || [])[0];
  return r ? (r.protegido_nome || "") : "";
}
async function anjoSortear(token, gestorId, pessoas, inicio, fim) {
  const linhas = await sbInsert(token, "anjo_rodada", [{ inicio, fim, criado_por: gestorId }]);
  const rodada = mapAnjoRodada((linhas && linhas[0]) || {});
  const nomes = {};
  (pessoas || []).forEach((p) => { nomes[p.id] = p.nome; });
  const pares = sortearAnjos((pessoas || []).map((p) => p.id));
  if (!pares.length) throw new Error("Precisa de pelo menos duas pessoas ativas pra sortear.");
  await sbInsert(token, "anjo_par", pares.map((p) => ({
    rodada_id: rodada.id,
    anjo_id: p.anjo,
    protegido_id: p.protegido,
    protegido_nome: nomes[p.protegido] || null,
  })), true); // return=minimal: nem quem sorteia recebe os pares de volta
  return rodada;
}
/* ---------- ata automatica da reuniao (tabela opcional) ----------
   Combinado sem registro morre na semana seguinte: ninguem lembra quem ficou
   de fazer o que, e a reuniao vira teatro. A ata amarra cada rodada de
   roteiro a um dia, um ritual e a lista de combinados que nasceram ali.
   Ela e montada pelo proprio app, sem ninguem digitar resumo.
   Participante aqui NAO e controle de presenca: o app so olha quem bateu
   ponto naquele dia pra saber quem estava trabalhando. Nao existe chamada,
   nao existe falta de reuniao e nada disso encosta em premio ou avaliacao. */
function ataNova(ritual, diaIso, participantes, combinados, numeros, autor, autorId, respostas) {
  return {
    id: "t" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36),
    data: String(diaIso || "").slice(0, 10),
    ritualId: String((ritual && ritual.id) || "").slice(0, 30),
    ritualNome: String((ritual && ritual.nome) || "").slice(0, 80),
    participantes: (participantes || []).slice(0, 40).map((p) => String(p || "").slice(0, 80)),
    combinados: (combinados || []).slice(0, 40).map((c) => ({
      texto: String((c && c.texto) || "").slice(0, 280),
      dono: String((c && c.dono) || "").slice(0, 80),
      prazo: String((c && c.prazo) || "").slice(0, 10),
    })),
    respostas: (respostas || []).slice(0, 40).map((x) => ({
      autor: String((x && x.autor) || "").slice(0, 80),
      entreguei: String((x && x.entreguei) || "").slice(0, 500),
      foco: String((x && x.foco) || "").slice(0, 500),
      impedimento: String((x && x.impedimento) || "").slice(0, 500),
      /* Guardado dentro da propria resposta, sem coluna nova no banco: ata que
         nao mostra repeticao deixa o mesmo travamento parecer novidade. */
      travado: !!(x && x.travado),
    })),
    numeros: numeros || null,
    autor: String(autor || "").trim().slice(0, 80),
    autorId: autorId || "",
    criadoEm: new Date().toISOString(),
  };
}
function atasLer(userId) {
  const l = ritLer("atas_" + (userId || "anon"), []);
  return Array.isArray(l) ? l : [];
}
function atasGravar(userId, lista) {
  return ritGravar("atas_" + (userId || "anon"), (lista || []).slice(0, 60));
}
/* Quem estava trabalhando no dia, pela marcacao de ponto que ja existe.
   E uma inferencia, nao uma lista de chamada - por isso a tela diz isso. */
function participantesDoDia(usuarios, registros, diaIso) {
  const ativos = (usuarios || []).filter((u) => u && u.ativo !== false);
  const bateram = {};
  (registros || []).forEach((r) => {
    if (r && r.ts && dataISO(new Date(r.ts)) === diaIso) bateram[r.userId] = true;
  });
  return ativos.filter((u) => bateram[u.id]).map((u) => u.nome);
}
/* Os combinados que nasceram naquela reuniao: mesmo dia e mesma origem. */
function combinadosDaReuniao(acoes, ritualNome, diaIso) {
  return (acoes || []).filter((a) => a && a.origem === ritualNome
    && String(a.criadoEm || "").slice(0, 10) === diaIso);
}
function mapAta(r) {
  return {
    id: r.id,
    data: r.data || "",
    ritualId: r.ritual_id || "",
    ritualNome: r.ritual_nome || "",
    participantes: Array.isArray(r.participantes) ? r.participantes : [],
    combinados: Array.isArray(r.combinados) ? r.combinados : [],
    respostas: Array.isArray(r.respostas) ? r.respostas : [],
    numeros: r.numeros || null,
    autor: r.autor_nome || "",
    autorId: r.autor_id || "",
    criadoEm: r.criado_em || "",
  };
}
async function atasBaixar(token) {
  const linhas = await sbSelect(token, "atas", "select=*&order=data.desc&limit=60");
  return (linhas || []).map(mapAta);
}
async function ataInserir(token, autorId, autorNome, ata) {
  const linhas = await sbInsert(token, "atas", [{
    data: ata.data,
    ritual_id: ata.ritualId,
    ritual_nome: ata.ritualNome,
    participantes: ata.participantes,
    combinados: ata.combinados,
    respostas: ata.respostas || [],
    numeros: ata.numeros,
    autor_id: autorId,
    autor_nome: autorNome || null,
  }]);
  return mapAta((linhas && linhas[0]) || {});
}

/* Videochamada: o app nao hospeda video. Ele guarda o endereco da sala, abre
   em aba nova e mostra quem ja entrou. So aceita https para nao virar porta
   de entrada para qualquer endereco que alguem cole aqui. */
function salaValida(url) {
  try { return new URL(String(url || "")).protocol === "https:"; } catch { return false; }
}
function salaLer() { const v = ritLer("sala", ""); return typeof v === "string" && salaValida(v) ? v : ""; }
function salaGravar(url) {
  const v = String(url || "").trim();
  return ritGravar("sala", salaValida(v) ? v : "");
}
function abrirSala(url) {
  if (!salaValida(url)) return false;
  try { window.open(url, "_blank", "noopener,noreferrer"); return true; } catch { return false; }
}

/* Uma sala por ritual. Planejamento da semana e retrospectiva do mes quase
   sempre acontecem em salas diferentes, e obrigar o time a lembrar qual link
   vale hoje e o jeito mais barato de fazer alguem entrar no lugar errado.
   Ritual sem sala propria cai no link geral, que era o comportamento antigo. */
const SALAS_RITUAIS = ["semanal", "quinzenal", "mensal"];
const SALA_CHAVE_BANCO = { geral: "sala_video", semanal: "sala_semanal", quinzenal: "sala_quinzenal", mensal: "sala_mensal" };
/* Sem batida nova nesse tempo a pessoa sumiu da sala. Curto de proposito:
   presenca velha na tela e pior que presenca nenhuma. */
const PRESENCA_MIN = 8;

function chaveSalaNoBanco(qual) {
  return SALA_CHAVE_BANCO[String(qual || "")] || "";
}
function salaDoRitual(salas, ritualId) {
  const s = salas || {};
  const propria = String(s[String(ritualId || "")] || "").trim();
  if (salaValida(propria)) return propria;
  const geral = String(s.geral || "").trim();
  return salaValida(geral) ? geral : "";
}
function salasLer() {
  const guardado = ritLer("salas", null);
  const o = guardado && typeof guardado === "object" ? guardado : {};
  const saida = { geral: salaLer() };
  SALAS_RITUAIS.forEach((k) => {
    const v = String(o[k] || "").trim();
    saida[k] = salaValida(v) ? v : "";
  });
  return saida;
}
function salasGravar(mapa) {
  const o = mapa || {};
  const limpo = {};
  SALAS_RITUAIS.forEach((k) => {
    const v = String(o[k] || "").trim();
    limpo[k] = salaValida(v) ? v : "";
  });
  ritGravar("salas", limpo);
  if (Object.prototype.hasOwnProperty.call(o, "geral")) salaGravar(o.geral);
  return salasLer();
}

/* O app nao cria a sala: ele monta um endereco dificil de adivinhar a partir
   de uma semente sorteada uma unica vez e guardada no ajuste do time. Sala com
   nome obvio e sala onde estranho entra. Se o gestor preferir Meet ou Zoom,
   e so colar o link e ignorar a sugestao. */
function enderecoSalaSugerido(semente, ritualId) {
  const s = String(semente || "").replace(/[^a-z0-9]/gi, "").toLowerCase();
  if (s.length < 10) return "";
  const r = String(ritualId || "").replace(/[^a-z0-9]/gi, "").toLowerCase() || "time";
  return "https://meet.jit.si/renovar-" + r + "-" + s.slice(0, 18);
}
function sortearSementeSala() {
  const letras = "abcdefghijkmnopqrstuvwxyz23456789";
  let s = "";
  try {
    const c = typeof crypto !== "undefined" ? crypto : null;
    if (c && c.getRandomValues) {
      const b = new Uint8Array(24);
      c.getRandomValues(b);
      for (let i = 0; i < b.length; i++) s += letras[b[i] % letras.length];
    }
  } catch { s = ""; }
  while (s.length < 24) s += letras[Math.floor(Math.random() * letras.length)];
  return s.slice(0, 24);
}

/* Presenca na chamada. Cada aparelho bate a propria presenca de tempos em
   tempos enquanto a sala esta aberta, e o cartao mostra quem ja entrou. Serve
   para ninguem cair numa sala vazia achando que se atrasou. Nada disso vira
   ficha de frequencia: linha sem batida recente some sozinha da tela e o app
   nunca conta quem faltou na chamada. */
function mapPresenca(r) {
  return {
    usuarioId: r.usuario_id || "",
    nome: r.nome || "",
    ritualId: r.ritual_id || "",
    dia: r.dia || "",
    vistoEm: r.visto_em || "",
  };
}
async function presencaBaixar(token, diaIso) {
  const linhas = await sbSelect(token, "presenca_chamada",
    "select=*&dia=eq." + String(diaIso || "").slice(0, 10) + "&order=visto_em.asc&limit=80");
  return (linhas || []).map(mapPresenca);
}
function presencaBater(token, userId, nome, diaIso, ritualId) {
  return sbUpsert(token, "presenca_chamada", [{
    usuario_id: userId,
    nome: String(nome || "").slice(0, 80) || null,
    dia: String(diaIso || "").slice(0, 10),
    ritual_id: String(ritualId || "").slice(0, 30),
    visto_em: new Date().toISOString(),
  }], "usuario_id,dia,ritual_id");
}
/* Quem esta na sala agora, do mais antigo para o mais novo: quem chegou
   primeiro aparece primeiro, que e a ordem que a pessoa espera ver. */
function presencaAtiva(linhas, ritualId, diaIso, agoraMs, minutos) {
  const limite = (minutos || PRESENCA_MIN) * 60000;
  const t = typeof agoraMs === "number" && isFinite(agoraMs) ? agoraMs : Date.now();
  const visto = {};
  (linhas || []).forEach((l) => {
    if (!l) return;
    if (String(l.dia || "") !== String(diaIso || "")) return;
    if (String(l.ritualId || "") !== String(ritualId || "")) return;
    const q = Date.parse(String(l.vistoEm || ""));
    if (!isFinite(q) || t - q > limite) return;
    const id = String(l.usuarioId || "");
    if (!id) return;
    if (!visto[id] || q > visto[id].vistoEm) visto[id] = { usuarioId: id, nome: String(l.nome || ""), vistoEm: q };
  });
  return Object.keys(visto).map((k) => visto[k]).sort((a, b) => a.vistoEm - b.vistoEm);
}
function textoPresenca(presentes, meuId) {
  const lista = (presentes || []).filter(Boolean);
  const outros = lista.filter((p) => String(p.usuarioId) !== String(meuId || ""))
    .map((p) => String(p.nome || "").trim() || "alguém do time");
  const euDentro = lista.filter((p) => String(p.usuarioId) === String(meuId || "")).length > 0;
  if (!outros.length) return euDentro ? "Você é a única pessoa na sala agora." : "Ninguém entrou na sala ainda.";
  const nomes = outros.length > 1
    ? outros.slice(0, -1).join(", ") + " e " + outros[outros.length - 1]
    : outros[0];
  return nomes + (outros.length > 1 ? " já estão na sala." : " já está na sala.");
}

/* Trava de aviso: uma notificação por pessoa, por reunião e por etapa —
   a mesma ideia do push_lembretes_log que o servidor já usa. */
function avisoJaDado(userId, diaIso, ritualId, etapa) {
  return ritLer("aviso_" + (userId || "anon") + "_" + diaIso + "_" + ritualId + "_" + etapa, false) === true;
}
function marcarAviso(userId, diaIso, ritualId, etapa) {
  return ritGravar("aviso_" + (userId || "anon") + "_" + diaIso + "_" + ritualId + "_" + etapa, true);
}

/* Check-in de energia: nota de 1 a 10 do próprio ânimo, com motivo opcional. */
function energiaLer(userId) {
  const l = ritLer("energia_" + (userId || "anon"), []);
  return Array.isArray(l) ? l : [];
}
function energiaGravar(userId, diaIso, nota, motivo, ajuda) {
  const l = energiaLer(userId).filter((e) => e && e.data !== diaIso);
  l.push({ data: diaIso, nota: Math.max(1, Math.min(10, parseInt(nota, 10) || 0)), motivo: String(motivo || "").trim().slice(0, 280), ajuda: String(ajuda || "").trim().slice(0, 280) });
  l.sort((a, b) => String(a.data).localeCompare(String(b.data)));
  return ritGravar("energia_" + (userId || "anon"), l.slice(-26));
}
function corEnergia(n) { return n >= 8 ? C.verde : n >= 5 ? C.amarelo : C.vermelho; }

/* As três perguntas do planejamento, uma resposta por semana. */
function respostasLer(userId, diaIso) { const o = ritLer("resp_" + (userId || "anon") + "_" + diaIso, null); return o && typeof o === "object" ? o : { entreguei: "", foco: "", impedimento: "" }; }
function respostasGravar(userId, diaIso, o) { return ritGravar("resp_" + (userId || "anon") + "_" + diaIso, { entreguei: String(o.entreguei || "").slice(0, 500), foco: String(o.foco || "").slice(0, 500), impedimento: String(o.impedimento || "").slice(0, 500) }); }

/* As tres perguntas no banco (tabela opcional respostas). Isto e conteudo de
   trabalho, nao diario pessoal: o proprio ritual manda dizer em voz alta o que
   entreguei, no que vou focar e onde travei. Por isso o time inteiro le. A nota
   de energia continua FORA daqui, so no aparelho de quem deu a nota - animo de
   pessoa virando historico consultavel muda a nota, nao o animo. */
function mapResposta(r) {
  return {
    id: r.id,
    data: r.data || "",
    ritualId: r.ritual_id || "",
    entreguei: r.entreguei || "",
    foco: r.foco || "",
    impedimento: r.impedimento || "",
    autor: r.autor_nome || "",
    autorId: r.autor_id || "",
    atualizadoEm: r.atualizado_em || "",
  };
}
async function respostasBaixar(token) {
  const linhas = await sbSelect(token, "respostas", "select=*&order=data.desc&limit=200");
  return (linhas || []).map(mapResposta);
}
function respostaSubir(token, autorId, autorNome, diaIso, ritualId, o) {
  return sbUpsert(token, "respostas", [{
    autor_id: autorId,
    autor_nome: autorNome || null,
    data: String(diaIso || "").slice(0, 10),
    ritual_id: String(ritualId || "").slice(0, 30),
    entreguei: String((o && o.entreguei) || "").slice(0, 500),
    foco: String((o && o.foco) || "").slice(0, 500),
    impedimento: String((o && o.impedimento) || "").slice(0, 500),
    atualizado_em: new Date().toISOString(),
  }], "autor_id,data,ritual_id");
}
/* O que o time respondeu para aquela reuniao. Resposta antiga de ritual que
   nao gravou id entra tambem, senao o historico do aparelho ficava invisivel. */
function respostasDoDia(lista, diaIso, ritualId) {
  return (lista || []).filter((r) => r && r.data === diaIso
    && (!ritualId || !r.ritualId || r.ritualId === ritualId));
}
function respostaVazia(r) {
  return !String((r && r.entreguei) || "").trim()
    && !String((r && r.foco) || "").trim()
    && !String((r && r.impedimento) || "").trim();
}
/* Quem pediu ajuda. Isto e pauta, nao ficha: sobe para o inicio da reuniao
   para o impedimento nao aparecer so no dia do prazo estourado. */
function impedimentosDoDia(lista, diaIso, ritualId) {
  return respostasDoDia(lista, diaIso, ritualId)
    .filter((r) => String(r.impedimento || "").trim())
    .map((r) => ({ autor: r.autor || "alguem do time", autorId: r.autorId || "", texto: String(r.impedimento).trim() }));
}
/* Combinado que vence ate o dia da reuniao (ou ja venceu) e o assunto mais
   concreto que existe para levar para a pauta. */
function combinadosNaPauta(acoes, diaIso) {
  return acoesAbertas(acoes || [])
    .filter((a) => a && a.prazo && String(a.prazo).slice(0, 10) <= diaIso);
}
/* Os assuntos previstos, em frase curta, para os dois avisos. Aqui NAO entra o
   texto do impedimento nem nome de ninguem: aviso de celular aparece na tela de
   bloqueio, e pedido de ajuda e assunto de reuniao, nao de tela de bloqueio. */
function assuntosDaReuniao(ritual, respostas, acoes, diaIso) {
  const fora = [];
  const imp = impedimentosDoDia(respostas, diaIso, ritual && ritual.id).length;
  const venc = combinadosNaPauta(acoes, diaIso).length;
  /* Repetido da reuniao passada entra como assunto separado: e a diferenca
     entre "temos pedidos de ajuda" e "temos pedido de ajuda que nao andou". */
  const trav = impedimentosTravados(respostas, ritual && ritual.id, diaIso).length;
  if (imp) fora.push(imp + (imp > 1 ? " pedidos de ajuda" : " pedido de ajuda"));
  if (trav) fora.push(trav + (trav > 1 ? " repetidos da reunião passada" : " repetido da reunião passada"));
  if (venc) fora.push(venc + (venc > 1 ? " combinados vencendo" : " combinado vencendo"));
  return fora;
}

/* ---------- impedimento que nao anda ----------
   Perguntar "tem impedimento?" toda semana e facil. O que corroi um time e o
   impedimento que a pessoa repete na reuniao seguinte e ninguem move. Quando
   isso acontece quase nunca e falta de esforco: falta uma decisao que a pessoa
   sozinha nao pode tomar. Por isso o app marca o ASSUNTO travado, nunca a
   pessoa, e oferece a unica saida honesta - virar combinado com dono e prazo. */
function chaveAutorResposta(r) {
  return String((r && (r.autorId || r.autor)) || "").trim().toLowerCase();
}
/* Dia da ocorrencia anterior do MESMO ritual. O limite de 45 dias cobre o
   mensal com folga e evita varrer o ano inteiro quando o ritual nao existe. */
function reuniaoAnteriorDoRitual(ritualId, diaIso, dias) {
  const iso = String(diaIso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !ritualId) return "";
  const base = dataLocal(iso);
  if (!base || isNaN(base.getTime())) return "";
  const limite = dias || 45;
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  for (let i = 0; i < limite; i++) {
    d.setDate(d.getDate() - 1);
    if (reunioesDoDia(d).some((r) => r && r.id === ritualId)) return dataISO(d);
  }
  return "";
}
/* O dia de reuniao que vale para olhar agora: hoje, se hoje tem esse ritual;
   senao a ultima vez que ele aconteceu. E assim que uma terca-feira consegue
   falar do que travou na segunda, em vez de mostrar tela vazia. */
function ocorrenciaRitualAteHoje(ritualId, diaIso, dias) {
  const iso = String(diaIso || "").slice(0, 10);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? dataLocal(iso) : null;
  if (d && !isNaN(d.getTime()) && reunioesDoDia(d).some((r) => r && r.id === ritualId)) return iso;
  return reuniaoAnteriorDoRitual(ritualId, diaIso, dias);
}
/* Mesma pessoa pediu ajuda na reuniao passada deste ritual e pediu de novo
   agora. Comparar por pessoa, e nao por texto, e de proposito: quem esta
   travado raramente descreve o problema com as mesmas palavras duas vezes. */
function impedimentosTravados(respostas, ritualId, diaIso, diaAnteriorIso) {
  const ant = diaAnteriorIso || reuniaoAnteriorDoRitual(ritualId, diaIso);
  if (!ant) return [];
  const antes = respostasDoDia(respostas, ant, ritualId).filter((r) => String(r.impedimento || "").trim());
  if (!antes.length) return [];
  return respostasDoDia(respostas, diaIso, ritualId)
    .filter((r) => String(r.impedimento || "").trim())
    .map((r) => {
      const par = antes.filter((x) => chaveAutorResposta(x) === chaveAutorResposta(r))[0];
      if (!par) return null;
      return {
        autor: r.autor || "alguem do time",
        autorId: r.autorId || "",
        texto: String(r.impedimento).trim(),
        anterior: String(par.impedimento).trim(),
        desde: ant,
      };
    })
    .filter(Boolean);
}
/* Os pedidos de ajuda do dia, cada um sabendo se ja veio da reuniao passada. */
function impedimentosComHistorico(respostas, ritualId, diaIso) {
  const trav = {};
  impedimentosTravados(respostas, ritualId, diaIso).forEach((x) => { trav[chaveAutorResposta(x)] = x; });
  return impedimentosDoDia(respostas, diaIso, ritualId).map((x) => {
    const t = trav[chaveAutorResposta(x)];
    return {
      autor: x.autor,
      autorId: x.autorId || "",
      texto: x.texto,
      travado: !!t,
      anterior: t ? t.anterior : "",
      desde: t ? t.desde : "",
    };
  });
}
/* Acompanhamento COLETIVO dos combinados. Nao tem nome, nao tem ranking e nao
   tem nada por pessoa: o gestor precisa saber se o time esta afogado, nao quem
   esta devendo. Quem ficou com o que continua visivel so no roteiro, onde o
   proprio time olha junto. Numero por pessoa aqui viraria placar, e placar de
   tarefa atrasada e o caminho mais curto para o time parar de pedir ajuda. */
function acompanhamentoCombinados(acoes, respostas, hojeIso) {
  const abertas = acoesAbertas(acoes);
  const comPrazo = abertas.filter((a) => String(a.prazo || "").trim());
  const atrasados = comPrazo.filter((a) => String(a.prazo).slice(0, 10) < hojeIso);
  const vencemHoje = comPrazo.filter((a) => String(a.prazo).slice(0, 10) === hojeIso);
  let atrasoMaiorDias = 0;
  const ref = /^\d{4}-\d{2}-\d{2}$/.test(String(hojeIso || "")) ? dataLocal(hojeIso) : null;
  if (ref) {
    atrasados.forEach((a) => {
      const d = dataLocal(String(a.prazo).slice(0, 10));
      const dif = Math.round((ref - d) / 86400000);
      if (dif > atrasoMaiorDias) atrasoMaiorDias = dif;
    });
  }
  const travados = RITUAIS.reduce((soma, r) => {
    const dia = ocorrenciaRitualAteHoje(r.id, hojeIso);
    return soma + (dia ? impedimentosTravados(respostas, r.id, dia).length : 0);
  }, 0);
  return {
    abertos: abertas.length,
    semPrazo: abertas.length - comPrazo.length,
    semDono: abertas.filter((a) => !String(a.dono || "").trim()).length,
    atrasados: atrasados.length,
    vencemHoje: vencemHoje.length,
    atrasoMaiorDias,
    travados,
    vazio: abertas.length === 0 && travados === 0,
  };
}

/* ---------- resumo da semana do gestor ----------
   Junta num lugar so o que estava espalhado por quatro telas: quais rituais
   aconteceram nos ultimos sete dias, quantas pessoas escreveram as tres
   perguntas, qual reuniao ficou sem ata e o que os combinados estao dizendo.
   A nota do check-in de energia fica de fora DE PROPOSITO. A tela de quem
   responde promete que o gestor nao le a nota de animo, e time de tres pessoas
   nao tem media anonima: qualquer numero ali entregaria a pessoa. Resumo que
   quebra promessa feita ao colaborador nao e resumo, e vigilancia. */
const RESUMO_JANELA_DIAS = 7;

/* Ocorrencias de ritual dentro da janela que termina em hojeIso, da mais
   recente para a mais antiga. Dia sem expediente nao gera reuniao, entao
   feriado nao vira "reuniao que o time faltou". */
function rituaisDaJanela(hojeIso, dias) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(hojeIso || ""))) return [];
  const fim = dataLocal(hojeIso);
  const janela = dias > 0 ? dias : RESUMO_JANELA_DIAS;
  const out = [];
  for (let i = 0; i < janela; i++) {
    const d = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate() - i);
    reunioesDoDia(d).forEach((r) => { if (r) out.push({ ritual: r, data: dataISO(d) }); });
  }
  return out;
}

/* Quantas PESSOAS escreveram alguma das tres perguntas naquele dia. Conta
   gente, e nao linha: a mesma pessoa respondendo duas vezes continua sendo um. */
function autoresQueResponderam(respostas, diaIso, ritualId) {
  const vistos = {};
  respostasDoDia(respostas, diaIso, ritualId)
    .filter((r) => !respostaVazia(r))
    .forEach((r) => { vistos[chaveAutorResposta(r)] = true; });
  return Object.keys(vistos).length;
}

/* Ata daquele dia. Ata antiga pode nao ter ritualId gravado; nesse caso a data
   sozinha ja vale, para versao velha nao aparecer como reuniao sem ata. */
function temAtaDaReuniao(atas, diaIso, ritualId) {
  return (atas || []).some((a) => a
    && String(a.data || "").slice(0, 10) === diaIso
    && (!a.ritualId || !ritualId || a.ritualId === ritualId));
}

/* Uma frase so, a mais urgente. Painel que acende cinco alarmes de uma vez
   vira papel de parede e o gestor para de olhar; por isso aqui sai no maximo
   um "comece por aqui", na ordem que respeita quem pediu ajuda primeiro. */
function prioridadeDaSemana(r) {
  const c = (r && r.combinados) || {};
  if (c.travados > 0) return {
    chave: "travado",
    titulo: "Comece pelo pedido de ajuda que voltou",
    texto: "Alguém levantou a mesma dificuldade em duas reuniões seguidas e nada mudou no meio. Antes de cobrar prazo, pergunte o que travou.",
  };
  if (r.semRegistro > 0) return {
    chave: "sem-registro",
    titulo: "Teve reunião sem nada escrito",
    texto: "O ritual aconteceu na agenda, mas ninguém registrou entrega, foco ou impedimento. Ou a reunião não rolou, ou rolou e não virou combinado nenhum.",
  };
  if (c.atrasados > 0) return {
    chave: "atrasado",
    titulo: "Tem prazo estourado esperando conversa",
    texto: "Combinado vencido costuma ser sinal de escopo maior do que o tempo, e não de desleixo. Vale renegociar a data em vez de repetir a cobrança.",
  };
  if (c.semDono + c.semPrazo > 0) return {
    chave: "sem-dono",
    titulo: "Tem combinado sem dono ou sem data",
    texto: "Combinado que não diz quem faz e até quando some sozinho. Fechar isso na próxima reunião custa dois minutos.",
  };
  if (r.semAta > 0) return {
    chave: "sem-ata",
    titulo: "Teve reunião que ninguém encerrou no app",
    texto: "A ata sai pronta quando alguém clica em encerrar. Sem esse clique, o que foi combinado fica só na memória de quem estava na sala.",
  };
  if (r.encontros === 0) return {
    chave: "sem-encontro",
    titulo: "Nenhum ritual caiu nesta janela",
    texto: "Não houve reunião prevista nos últimos dias. Nada a fazer aqui.",
  };
  return null;
}

/* O resumo em si. Devolve numero e frase juntos para a tela nao ter que
   reinterpretar nada, e devolve a lista de rituais para o gestor ver dia a dia. */
function resumoDaSemana(acoes, respostas, atas, usuarios, hojeIso, dias) {
  const time = (usuarios || []).filter((u) => u && u.papel !== "gestor").length;
  const janela = dias > 0 ? dias : RESUMO_JANELA_DIAS;
  const rituais = rituaisDaJanela(hojeIso, janela).map((o) => {
    const responderam = autoresQueResponderam(respostas, o.data, o.ritual.id);
    return {
      id: o.ritual.id,
      icone: o.ritual.icone,
      nome: o.ritual.nome,
      data: o.data,
      responderam,
      time,
      semRegistro: responderam === 0,
      semAta: !temAtaDaReuniao(atas, o.data, o.ritual.id),
    };
  });
  const valido = /^\d{4}-\d{2}-\d{2}$/.test(String(hojeIso || ""));
  let inicio = "";
  if (valido) {
    const f = dataLocal(hojeIso);
    inicio = dataISO(new Date(f.getFullYear(), f.getMonth(), f.getDate() - (janela - 1)));
  }
  const combinados = acompanhamentoCombinados(acoes, respostas, hojeIso);
  const base = {
    inicio,
    fim: valido ? hojeIso : "",
    dias: janela,
    rituais,
    encontros: rituais.length,
    semRegistro: rituais.filter((r) => r.semRegistro).length,
    semAta: rituais.filter((r) => !r.semRegistro && r.semAta).length,
    combinados,
  };
  base.vazio = base.encontros === 0 && combinados.vazio;
  base.prioridade = prioridadeDaSemana(base);
  return base;
}

/* ---------- push de servidor: o aviso chega com o app FECHADO ----------
   A chave publica VAPID abaixo diz ao navegador QUEM pode mandar aviso pra
   este aparelho; a privada mora so nos segredos do Supabase. A inscricao do
   navegador (endpoint + chaves) vai pra tabela push_inscricoes, e a Edge
   Function lembretes-push percorre essa lista nos horarios de batida.
   Sem inscricao, o lembrete volta a depender do app aberto. */
const VAPID_PUBLICA = "BNN_ZavXeLShPczVpCz0WWFXR77-IoZ4qgJ7bGDjN92NMU5aIwnoAJVsCELo1n7vYha6fF8B_BRpIAgpTV_2Z5M";

function b64UrlParaBytes(txt) {
  const b64 = (txt + "=".repeat((4 - txt.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function bytesParaB64Url(buffer) {
  const bytes = new Uint8Array(buffer);
  let txt = "";
  for (let i = 0; i < bytes.length; i++) txt += String.fromCharCode(bytes[i]);
  return btoa(txt).split("+").join("-").split("/").join("_").replace(/=+$/, "");
}

/* Grava (ou atualiza) a inscricao deste aparelho. Devolve um rotulo curto pra
   log: ok, demo, sem-sessao, sem-suporte, sem-permissao, sem-chaves ou erro. */
async function registrarPush(token, uid, demo) {
  if (demo) return "demo";
  if (!token || !uid) return "sem-sessao";
  try {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return "sem-suporte";
    if (typeof window === "undefined" || !("PushManager" in window)) return "sem-suporte";
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return "sem-permissao";
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !reg.pushManager) return "sem-suporte";
    let insc = await reg.pushManager.getSubscription();
    // se a chave VAPID mudou, a inscricao antiga nao serve mais
    if (insc && insc.options && insc.options.applicationServerKey) {
      if (bytesParaB64Url(insc.options.applicationServerKey) !== VAPID_PUBLICA) {
        try { await insc.unsubscribe(); } catch {}
        insc = null;
      }
    }
    if (!insc) {
      insc = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64UrlParaBytes(VAPID_PUBLICA) });
    }
    const dados = insc.toJSON ? insc.toJSON() : {};
    const chaves = dados.keys || {};
    if (!insc.endpoint || !chaves.p256dh || !chaves.auth) return "sem-chaves";
    await sbUpsert(token, "push_inscricoes", [{
      usuario_id: uid,
      endpoint: insc.endpoint,
      p256dh: chaves.p256dh,
      auth: chaves.auth,
      aparelho: appInstalado() ? "app na tela de inicio" : "navegador",
      visto_em: new Date().toISOString(),
      falhas: 0
    }], "endpoint");
    return "ok";
  } catch (e) {
    console.warn("[push]", e && e.message);
    return "erro";
  }
}

/* ---------- agenda do RH: o que vence nos proximos dias ----------
   Funcao PURA: recebe as listas e a data de referencia e devolve os itens
   ordenados. Nao consulta o banco e nao grava nada - so calcula prazos que
   o dono da loja costuma perder de vista.
   Bases legais usadas: CLT art. 130/134/137 (ferias e periodo concessivo),
   CLT art. 135 (aviso de 30 dias), CLT art. 168 e NR-7 (exames ocupacionais),
   CLT art. 445 par. unico e 451 (contrato de experiencia). */
const AGENDA_JANELA_DIAS = 120;      // olha 4 meses pra frente
const AGENDA_PCMSO_MESES = 12;       // periodicidade padrao do exame periodico
const AGENDA_MAX_FERIAS_POR_PESSOA = 2;
const EXAMES_QUE_VALEM_COMO_CLINICO = ["admissional", "periodico", "retorno_trabalho", "mudanca_funcao"];

function agendaRH({ usuarios = [], exames = [], ferias = [], hoje = new Date() } = {}) {
  const ref = dataLocal(dataISO(hoje));
  const dias = (dt) => Math.round((dataLocal(dataISO(dt)) - ref) / 86400000);
  const itens = [];
  const juntar = (quando, item) => {
    const d = dias(quando);
    if (d > AGENDA_JANELA_DIAS) return null;
    const reg = { ...item, data: dataISO(quando), dias: d, atrasado: d < 0 };
    itens.push(reg);
    return reg;
  };

  usuarios.filter((u) => u && u.ativo !== false && u.papel !== "gestor").forEach((u) => {
    /* 1) exames ocupacionais */
    const meus = exames.filter((e) => e.userId === u.id && e.data && EXAMES_QUE_VALEM_COMO_CLINICO.indexOf(e.tipo) >= 0);
    const ultimo = meus.slice().sort((a, b) => (a.data < b.data ? 1 : -1))[0];
    if (!ultimo && u.admissao) {
      juntar(dataLocal(u.admissao), {
        assunto: "exame", quem: u.nome, userId: u.id,
        titulo: "Exame admissional não registrado no sistema",
        base: "CLT art. 168, I e NR-7 — o admissional é feito ANTES do início do trabalho",
      });
    } else if (ultimo) {
      juntar(addMeses(dataLocal(ultimo.data), AGENDA_PCMSO_MESES), {
        assunto: "exame", quem: u.nome, userId: u.id,
        titulo: "Exame periódico a vencer",
        detalhe: "último exame clínico em " + fmtData(ultimo.data) + " (" + (ultimo.tipoLabel || ultimo.tipo) + ")",
        base: "NR-7 — a periodicidade real é a do PCMSO da empresa; confirme com o médico do trabalho",
      });
    }

    /* 2) ferias: periodo concessivo (12 meses depois do aquisitivo fechar) */
    if (u.admissao) {
      const minhas = ferias.filter((f) => f.userId === u.id && f.status !== "rejeitada" && f.inicio);
      const pendentes = [];
      let fimAquis = addMeses(dataLocal(u.admissao), 12);
      let guarda = 0;
      while (fimAquis <= ref && guarda++ < 60) {
        const limite = addMeses(fimAquis, 12);
        const gozados = minhas
          .filter((f) => { const i = dataLocal(f.inicio); return i >= fimAquis && i < addMeses(limite, 2); })
          .reduce((s, f) => s + (+f.dias || 0), 0);
        if (gozados < 30) {
          pendentes.push({ limite, gozados, aquisitivoFecha: fimAquis });
        }
        fimAquis = addMeses(fimAquis, 12);
      }
      pendentes
        .sort((a, b) => a.limite - b.limite)
        .slice(0, AGENDA_MAX_FERIAS_POR_PESSOA)
        .forEach((p) => juntar(p.limite, {
          assunto: "ferias", quem: u.nome, userId: u.id,
          titulo: p.gozados > 0
            ? "Faltam " + (30 - p.gozados) + " dia(s) de férias do período que fechou em " + fmtData(dataISO(p.aquisitivoFecha))
            : "Férias do período que fechou em " + fmtData(dataISO(p.aquisitivoFecha)) + " ainda não concedidas",
          base: "CLT art. 134 — conceder dentro dos 12 meses seguintes; passado o prazo, o pagamento é em dobro (art. 137)",
        }));

      /* 3) aviso de ferias com 30 dias de antecedencia */
      minhas
        .filter((f) => f.status === "aprovada" && dataLocal(f.inicio) > ref)
        .forEach((f) => juntar(new Date(dataLocal(f.inicio).getTime() - 30 * 86400000), {
          assunto: "aviso", quem: u.nome, userId: u.id,
          titulo: "Entregar o aviso de férias (início em " + fmtData(f.inicio) + ")",
          base: "CLT art. 135 — aviso por escrito com pelo menos 30 dias de antecedência",
        }));

      /* 4) contrato de experiencia (so pra quem entrou ha pouco) */
      const naCasa = -dias(dataLocal(u.admissao));
      if (naCasa >= 0 && naCasa <= 120) {
        juntar(addMeses(dataLocal(u.admissao), 3), {
          assunto: "experiencia", quem: u.nome, userId: u.id,
          titulo: "Se o contrato for de experiência, ele chega ao limite de 90 dias",
          detalhe: "admissão em " + fmtData(u.admissao) + " · " + naCasa + " dia(s) de casa",
          base: "CLT art. 445, parágrafo único (máx. 90 dias) e art. 451 — a prorrogação é única e precisa ocorrer antes do fim do 1º período",
        });
      }
    }
  });

  itens.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : String(a.quem).localeCompare(String(b.quem))));
  return itens;
}

function urgenciaAgenda(item) {
  if (item.atrasado) return "atrasado";
  if (item.dias <= 30) return "perto";
  return "tranquilo";
}

function prazoEmPalavras(d) {
  if (d < -1) return "atrasado há " + (-d) + " dias";
  if (d === -1) return "venceu ontem";
  if (d === 0) return "vence hoje";
  if (d === 1) return "vence amanhã";
  return "faltam " + d + " dias";
}

/* Agendamento automatico de exames (NR-7 / PCMSO).
   Admissional antes do primeiro dia, periodico na periodicidade do PCMSO e
   demissional junto do desligamento. Esta funcao e pura: calcula o que precisa
   existir e ainda nao existe. Quem grava e o gestor, com um clique. */
const ESOCIAL_JANELA_DIAS = 120;
function examesQueFaltam({ usuarios = [], exames = [], rescisoes = [], hoje = new Date() } = {}) {
  const ref = dataLocal(dataISO(hoje));
  const pend = [];
  const aberto = (uid, tipo) => exames.some((e) => e.userId === uid && e.tipo === tipo && e.status === "agendado");
  usuarios.forEach((u) => {
    if (u.ativo === false) return;
    const clinicos = exames.filter((e) => e.userId === u.id && e.status !== "agendado" && e.data && EXAMES_QUE_VALEM_COMO_CLINICO.includes(e.tipo));
    if (clinicos.length === 0) {
      if (!u.admissao || aberto(u.id, "admissional")) return;
      const d = dataLocal(u.admissao);
      pend.push({ userId: u.id, quem: u.nome, tipo: "admissional", tipoLabel: TIPOS_EXAME.admissional, data: dataISO(d < ref ? ref : d), motivo: "nenhum exame clinico registrado" });
      return;
    }
    if (aberto(u.id, "periodico")) return;
    const ultimo = clinicos.slice().sort((a, b) => (a.data < b.data ? 1 : -1))[0];
    const proximo = addMeses(dataLocal(ultimo.data), AGENDA_PCMSO_MESES);
    if (Math.round((proximo - ref) / 86400000) > AGENDA_JANELA_DIAS) return;
    pend.push({ userId: u.id, quem: u.nome, tipo: "periodico", tipoLabel: TIPOS_EXAME.periodico, data: dataISO(proximo < ref ? ref : proximo), motivo: "ultimo exame clinico em " + ultimo.data });
  });
  rescisoes.forEach((r) => {
    if (!r.dataDeslig || aberto(r.userId, "demissional")) return;
    if (exames.some((e) => e.userId === r.userId && e.tipo === "demissional" && e.status !== "agendado")) return;
    if (pend.some((p) => p.userId === r.userId && p.tipo === "demissional")) return;
    const u = usuarios.find((x) => x.id === r.userId);
    pend.push({ userId: r.userId, quem: u ? u.nome : "colaborador", tipo: "demissional", tipoLabel: TIPOS_EXAME.demissional, data: r.dataDeslig, motivo: "desligamento em " + r.dataDeslig });
  });
  return pend;
}

/* eSocial: a carteira digital e assinada quando o S-2200 e transmitido e a baixa
   acontece com o S-2299. O envio e feito pela contabilidade (ou pelo gestor no
   portal) - o app nao transmite nada. Aqui ele so mostra o que esta em aberto e
   o prazo de cada evento, pra nenhum vencer sem ninguem ver. */
/* Linha digitavel: 48 numeros nas guias de arrecadacao (DARF, GPS, FGTS) e 47 num
   boleto comum. Agrupar em blocos ajuda a conferir numero por numero. */
const agruparLinhaDigitavel = (v) => {
  const so = String(v || "").replace(/\D/g, "");
  const passo = so.length === 48 ? 12 : 4;
  const partes = [];
  for (let i = 0; i < so.length; i += passo) partes.push(so.slice(i, i + passo));
  return partes.join(" ");
};

const EVENTOS_ESOCIAL = {
  S2200: { codigo: "S-2200", nome: "Admissao do trabalhador", base: "enviar ate o dia imediatamente anterior ao inicio das atividades - e o evento que assina a carteira digital" },
  S2206: { codigo: "S-2206", nome: "Alteracao de contrato (salario)", base: "enviar ate o dia 15 do mes seguinte a alteracao e antes da folha da competencia" },
  S2299: { codigo: "S-2299", nome: "Desligamento", base: "enviar ate 10 dias corridos do desligamento - e o evento que da baixa na carteira" },
  S2230: { codigo: "S-2230", nome: "Afastamento temporario", base: "atestado acima de 3 dias: ate o dia 15 do mes seguinte (acidente de trabalho e imediato)" },
  S1200: { codigo: "S-1200 / S-1210", nome: "Remuneracao e pagamentos", base: "fechamento mensal: ate o dia 15 do mes seguinte a competencia" },
};
function eventosESocial({ usuarios = [], rescisoes = [], atestados = [], folhasPg = [], hoje = new Date() } = {}) {
  const ref = dataLocal(dataISO(hoje));
  const dias = (dt) => Math.round((dt - ref) / 86400000);
  const dia15 = (d) => { const b = dataLocal(String(d).slice(0, 10)); return new Date(b.getFullYear(), b.getMonth() + 1, 15); };
  const itens = [];
  const juntar = (chave, prazo, extra) => {
    const d = dias(prazo);
    itens.push({ ...EVENTOS_ESOCIAL[chave], chave, prazo: dataISO(prazo), dias: d, atrasado: d < 0, ...extra });
  };
  usuarios.forEach((u) => {
    if (!u.admissao || dias(dataLocal(u.admissao)) < -ESOCIAL_JANELA_DIAS) return;
    juntar("S2200", new Date(dataLocal(u.admissao).getTime() - 86400000), { quem: u.nome, userId: u.id, detalhe: "admissao em " + fmtData(u.admissao) });
  });
  rescisoes.forEach((r) => {
    if (!r.dataDeslig || dias(dataLocal(r.dataDeslig)) < -ESOCIAL_JANELA_DIAS) return;
    const u = usuarios.find((x) => x.id === r.userId);
    juntar("S2299", new Date(dataLocal(r.dataDeslig).getTime() + 10 * 86400000), { quem: u ? u.nome : "colaborador", userId: r.userId, detalhe: "desligamento em " + fmtData(r.dataDeslig) + (r.status === "confirmado" ? "" : " (rascunho)") });
  });
  atestados.forEach((a) => {
    if (a.status !== "aprovado" || !a.data) return;
    const d = String(a.data).slice(0, 10);
    if (dias(dataLocal(d)) < -ESOCIAL_JANELA_DIAS) return;
    const u = usuarios.find((x) => x.id === a.userId);
    juntar("S2230", dia15(d), { quem: u ? u.nome : "colaborador", userId: a.userId, detalhe: "atestado de " + fmtData(d) + " - confira os dias no documento" });
  });
  Array.from(new Set(folhasPg.filter((f) => f.status === "fechada").map((f) => f.competencia))).forEach((c) => {
    const qtd = folhasPg.filter((f) => f.competencia === c && f.status === "fechada").length;
    juntar("S1200", dia15(c), { quem: qtd + " colaborador(es)", detalhe: "folha fechada da competencia " + rotuloComp(c) });
  });
  itens.sort((a, b) => (a.prazo < b.prazo ? -1 : a.prazo > b.prazo ? 1 : 0));
  return itens;
}

function MedidorPremio({ m }) {
  const pct = Math.min(1, m.limite ? m.valor / m.limite : 0);
  const cor = m.estourou ? C.vermelho : corMedidor(pct);
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
        <span>{m.label}</span>
        <b style={{ color: cor }}>{m.valor}{m.unidade} / {m.limite}{m.unidade}</b>
      </div>
      <div style={{ background: "#0f2f33", borderRadius: 999, height: 10, marginTop: 6, overflow: "hidden" }}>
        <div style={{ width: `${pct * 100}%`, background: cor, height: "100%", transition: "width .4s" }} />
      </div>
      <div style={{ fontSize: 12, color: m.estourou ? C.vermelho : C.cinza, marginTop: 4 }}>
        {m.estourou ? `⛔ Limite ultrapassado — ${m.regraTexto}` : pct >= 0.7 ? `⚠️ Atenção: você está a ${m.limite - m.valor}${m.unidade || ""} do limite (${m.regraTexto})` : `Regra: ${m.regraTexto}`}
      </div>
    </div>
  );
}

/* ============================================================
   CADASTRO COMPLETO DO COLABORADOR (ficha, salario com historico, vale-transporte,
   dependentes, carteira digital/eSocial e desligamento)
   So funcoes puras aqui: testadas em testes.mjs, sem rede e sem tela.
   Fontes: CF art. 7o VI e CLT art. 468 (salario nao reduz sem acordo/convencao coletiva);
   Lei 7.418/85 e Decreto 95.247/87 (VT: desconto de ate 6% do salario basico);
   eSocial S-2200/S-2206/S-2299 (gov.br/esocial, Manual de Orientacao e Manual Web Geral).
   ============================================================ */
const VT_LIMITE_PCT = 0.06;
const VT_DIAS_PADRAO = 22;
const ESTADO_CIVIL = { solteiro: "Solteiro(a)", casado: "Casado(a)", uniao_estavel: "União estável", separado: "Separado(a)", divorciado: "Divorciado(a)", viuvo: "Viúvo(a)" };
const GRAU_INSTRUCAO = { fundamental: "Ensino fundamental", medio: "Ensino médio", superior: "Ensino superior", pos: "Pós-graduação", outro: "Outro" };
const RACA_COR = { branca: "Branca", preta: "Preta", parda: "Parda", amarela: "Amarela", indigena: "Indígena", nao_informada: "Prefiro não informar" };
const PIX_TIPOS = { cpf: "CPF", celular: "Celular", email: "E-mail", aleatoria: "Chave aleatória" };
const PARENTESCO_DEP = { filho: "Filho(a)", conjuge: "Cônjuge", outro: "Outro" };
const MOTIVOS_DESLIGAMENTO = { ...Object.fromEntries(Object.entries(MOTIVOS_RESCISAO).map(([k, v]) => [k, v.label])), outro: "Outro motivo (descreva)" };
const GUARDA_DOCUMENTOS_TXT = "Nada é apagado: a lei manda guardar ponto, folha e documentos do colaborador por anos depois que ele sai (a prescrição trabalhista é de 2 anos após o desligamento, limitada a 5 anos para trás — CLT art. 11; o FGTS e a Previdência também prescrevem em 5 anos — Lei 8.036/90 art. 23 e Decreto 3.048/99 art. 225 §5º, que manda guardar até a prescrição). Por segurança o sistema guarda tudo e só esconde o desligado das listas.";

const cpfValido = (v) => {
  const c = soDigitos(v);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = (base, peso) => { let s = 0; for (let i = 0; i < base.length; i++) s += +base[i] * (peso - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(c.slice(0, 9), 10) === +c[9] && dv(c.slice(0, 10), 11) === +c[10];
};
const fmtCPF = (v) => { const c = soDigitos(v).slice(0, 11); return c.length === 11 ? `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}` : c; };
const pisValido = (v) => {
  const c = soDigitos(v);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const pesos = [3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const s = pesos.reduce((a, p, i) => a + p * +c[i], 0);
  const r = 11 - (s % 11);
  return (r >= 10 ? 0 : r) === +c[10];
};
const cepValido = (v) => soDigitos(v).length === 8;
const fmtCEP = (v) => { const c = soDigitos(v).slice(0, 8); return c.length > 5 ? `${c.slice(0, 5)}-${c.slice(5)}` : c; };

/* Resposta do ViaCEP -> campos da ficha. Devolve null se o CEP nao existe. */
function enderecoDoViaCEP(j) {
  if (!j || typeof j !== "object" || j.erro) return null;
  return {
    logradouro: limparTexto(j.logradouro || "", 120), bairro: limparTexto(j.bairro || "", 80),
    cidade: limparTexto(j.localidade || "", 80), uf: String(j.uf || "").toUpperCase().slice(0, 2),
    codigoIbge: soDigitos(j.ibge || "").slice(0, 7),
  };
}

const salHistOrdenado = (hist, userId) => (hist || []).filter((h) => h.userId === userId)
  .sort((a, b) => (a.vigencia < b.vigencia ? 1 : a.vigencia > b.vigencia ? -1 : String(b.criadoEm || "") > String(a.criadoEm || "") ? 1 : -1));

/* Salario vigente numa data (a ultima alteracao com vigencia <= data). Sem historico: devolve o plano B. */
function salarioVigenteEm(hist, userId, dataIso, fallback = 0) {
  const h = salHistOrdenado(hist, userId).find((x) => String(x.vigencia).slice(0, 10) <= dataIso);
  return h ? +h.valor : fallback;
}

/* Salario do mes para a folha. Se o salario mudou no meio do mes, vale cada valor pelos dias em que
   esteve vigente (mes comercial de 30 dias, igual ao resto da folha). Sem historico, nada muda. */
function salarioDoMes(hist, userId, comp, fallback = 0) {
  if (!salHistOrdenado(hist, userId).length) return fallback;
  const [a, m] = String(comp).split("-").map(Number);
  const ultimo = new Date(a, m, 0).getDate();
  const dd = (n) => `${String(comp).slice(0, 7)}-${String(Math.min(n, ultimo)).padStart(2, "0")}`;
  let soma = 0;
  for (let dia = 1; dia <= 30; dia++) soma += salarioVigenteEm(hist, userId, dd(dia), fallback);
  return r2(soma / 30);
}

/* Regras de uma alteracao de salario. Reducao sem acordo/convencao coletiva = bloqueado (CF art. 7o VI, CLT art. 468). */
function validarAlteracaoSalario({ hist = [], userId, valor, vigencia, motivo, acordo = false, salarioAtual = 0 }) {
  const v = +valor;
  if (!(v > 0) || v > LIMITES.valorMax) return { ok: false, erro: "Informe o novo salário (maior que zero)." };
  if (!dataValida(vigencia)) return { ok: false, erro: "Informe a data em que o novo salário começa a valer." };
  if (String(motivo || "").trim().length < 3) return { ok: false, erro: "Diga o motivo (ex.: reajuste anual, promoção)." };
  const anterior = salarioVigenteEm(hist, userId, vigencia, +salarioAtual || 0);
  const reducao = anterior > 0 && v < anterior;
  if (reducao && !acordo) {
    return { ok: false, reducao: true, anterior, erro: `Não pode reduzir o salário (de ${brl(anterior)} para ${brl(v)}). A lei proíbe, salvo acordo ou convenção coletiva com o sindicato (CF art. 7º, VI · CLT art. 468). Se existe esse acordo, marque a caixinha e guarde o documento.` };
  }
  const aviso = reducao ? "Redução com acordo/convenção coletiva: guarde o documento assinado junto da pasta do colaborador." : (v === anterior ? "O valor é igual ao salário que já valia nessa data." : null);
  return { ok: true, reducao, anterior, aviso };
}

/* Vale-transporte: linhas de ida e volta x dias do mes. O colaborador paga ate 6% do salario base;
   o que passar disso e custo da empresa. */
function custoVT(linhas = [], dias = VT_DIAS_PADRAO) {
  const ativas = (linhas || []).filter((l) => l && l.ativo !== false);
  const porDia = r2(ativas.reduce((s, l) => s + (+l.valor || 0), 0));
  const d = Math.max(0, Math.min(31, Math.floor(+dias || 0)));
  return { linhas: ativas.length, porDia, dias: d, custoMensal: r2(porDia * d) };
}
function dividirVT({ salarioBase = 0, custoMensal = 0 }) {
  const limite = r2(VT_LIMITE_PCT * (+salarioBase || 0));
  const descontoColaborador = r2(Math.min(limite, +custoMensal || 0));
  return { limite, descontoColaborador, custoEmpresa: r2((+custoMensal || 0) - descontoColaborador) };
}

const dependentesIRRF = (deps = []) => (deps || []).filter((d) => d && d.ativo !== false && d.irrf).length;

/* Prazo de envio ao eSocial (manuais oficiais): S-2200 ate o dia anterior ao inicio; S-2206 ate o dia 15 do mes seguinte;
   S-2299 ate 10 dias corridos depois do desligamento. Se cair em fim de semana, antecipa para sexta. */
function prazoESocial(evento, dataFato) {
  const b = dataLocal(String(dataFato).slice(0, 10));
  let p;
  if (evento === "S-2200") p = new Date(b.getFullYear(), b.getMonth(), b.getDate() - 1);
  else if (evento === "S-2206") p = new Date(b.getFullYear(), b.getMonth() + 1, 15);
  else if (evento === "S-2299") p = new Date(b.getFullYear(), b.getMonth(), b.getDate() + 10);
  else return null;
  while (p.getDay() === 0 || p.getDay() === 6) p = new Date(p.getFullYear(), p.getMonth(), p.getDate() - 1);
  return dataISO(p);
}

const mapCadastro = (r) => ({
  userId: r.usuario_id, nascimento: r.data_nascimento || "", sexo: r.sexo || "", racaCor: r.raca_cor || "", estadoCivil: r.estado_civil || "", grauInstrucao: r.grau_instrucao || "",
  pis: r.pis_nis || "", cbo: r.cbo || "", jornadaHoras: r.jornada_horas_semana == null ? "" : +r.jornada_horas_semana, jornadaTexto: r.jornada_descricao || "",
  cep: r.cep || "", logradouro: r.logradouro || "", numero: r.numero || "", complemento: r.complemento || "", bairro: r.bairro || "", cidade: r.cidade || "", uf: r.uf || "", codigoIbge: r.codigo_ibge || "",
  banco: r.banco || "", agencia: r.agencia || "", conta: r.conta || "", pixTipo: r.pix_tipo || "", pixChave: r.pix_chave || "",
  emergNome: r.emergencia_nome || "", emergParentesco: r.emergencia_parentesco || "", emergTelefone: r.emergencia_telefone || "",
  vtDias: r.vt_dias_mes == null ? VT_DIAS_PADRAO : +r.vt_dias_mes, desligadoEm: r.desligado_em || "", motivoDesligamento: r.motivo_desligamento || "",
});
const mapSalHist = (r) => ({ id: r.id, userId: r.usuario_id, valor: +r.valor, vigencia: String(r.vigencia || "").slice(0, 10), motivo: r.motivo || "", acordo: !!r.acordo_coletivo, por: r.alterado_por, criadoEm: r.criado_em });
const mapVtLinha = (r) => ({ id: r.id, userId: r.usuario_id, sentido: r.sentido, linha: r.linha, valor: +r.valor_passagem, ativo: r.ativo !== false });
const mapDependente = (r) => ({ id: r.id, userId: r.usuario_id, nome: r.nome, parentesco: r.parentesco, nascimento: String(r.data_nascimento || "").slice(0, 10), cpf: r.cpf || "", irrf: !!r.irrf, salarioFamilia: !!r.salario_familia, ativo: r.ativo !== false });
const mapEsocialReg = (r) => ({ id: r.id, userId: r.usuario_id, evento: r.evento, dataFato: String(r.data_fato || "").slice(0, 10), descricao: r.descricao || "", status: r.status, recibo: r.recibo || "", enviadoEm: r.enviado_em || "" });

/* Colaborador cuja ficha diz que saiu: some das listas normais (mas o cadastro e o historico ficam guardados). */
const estaDesligado = (u, cad) => !!(cad && cad.desligadoEm) || u?.ativo === false;

/* O que ainda falta no cadastro (so o essencial). Devolve lista de textos simples. */
function faltaNoCadastro(u, cad, deps = []) {
  const f = [];
  const c = cad || {};
  if (!cpfValido(u?.cpf)) f.push("CPF");
  if (!c.nascimento) f.push("data de nascimento");
  if (!c.sexo) f.push("sexo");
  if (!c.estadoCivil) f.push("estado civil");
  if (!c.grauInstrucao) f.push("escolaridade");
  if (!cepValido(c.cep) || !c.logradouro || !c.numero) f.push("endereço completo");
  if (!c.cbo) f.push("CBO (código da função)");
  if (!c.jornadaHoras) f.push("jornada semanal");
  if (!(c.pixChave || (c.banco && c.conta))) f.push("Pix ou conta para pagamento");
  if (!c.emergNome || !c.emergTelefone) f.push("contato de emergência");
  (deps || []).filter((d) => d.ativo !== false && d.irrf && !cpfValido(d.cpf)).forEach((d) => f.push(`CPF do dependente ${d.nome}`));
  return f;
}

const dataDiaAntes = (iso) => { const b = dataLocal(String(iso).slice(0, 10)); return dataISO(new Date(b.getFullYear(), b.getMonth(), b.getDate() - 1)); };

/* "Registrar na carteira": monta o resumo pronto para copiar no eSocial ou mandar ao contador.
   O app NAO envia nada sozinho (envio direto exige certificado digital A1 do CNPJ: fica documentado e desligado). */
function resumoESocial(evento, { u, cad, deps = [], hist = [], dataFato, novoSalario, motivo, empresaCnpj = "" } = {}) {
  const c = cad || {};
  const linhas = [];
  const add = (rotulo, valor, obrigatorio = true) => linhas.push({ rotulo, valor: valor == null || valor === "" ? "" : String(valor), falta: obrigatorio && (valor == null || valor === "") });
  const cpf = cpfValido(u?.cpf) ? fmtCPF(u?.cpf) : "";
  const endereco = [c.logradouro, c.numero, c.complemento, c.bairro].filter(Boolean).join(", ");
  const sal = novoSalario != null ? +novoSalario : salarioVigenteEm(hist, u?.id, dataFato || hojeStr(), +u?.salario || 0);
  const nomeEv = { "S-2200": "Admissão do trabalhador (assina a carteira digital)", "S-2206": "Alteração de contrato de trabalho (muda o salário na carteira)", "S-2299": "Desligamento (dá baixa na carteira)" }[evento] || evento;
  add("CPF", cpf); add("Nome completo", u?.nome || "");
  if (evento === "S-2200") {
    const fato = dataFato || (u?.admissao || "").slice(0, 10);
    add("Data de nascimento", c.nascimento ? fmtData(c.nascimento) : ""); add("Sexo", c.sexo === "F" ? "Feminino" : c.sexo === "M" ? "Masculino" : "");
    add("Raça/cor", RACA_COR[c.racaCor] || ""); add("Estado civil", ESTADO_CIVIL[c.estadoCivil] || ""); add("Grau de instrução", GRAU_INSTRUCAO[c.grauInstrucao] || "");
    add("Nacionalidade", "Brasileira (confirme se for outra)", false);
    add("CEP", cepValido(c.cep) ? fmtCEP(c.cep) : ""); add("Endereço", endereco); add("Município", c.cidade ? `${c.cidade}/${c.uf}${c.codigoIbge ? ` (IBGE ${c.codigoIbge})` : ""}` : "");
    add("PIS/NIS (se tiver)", c.pis ? soDigitos(c.pis) : "", false);
    add("Matrícula", u?.matricula || "", false); add("Regime", "CLT · Previdência: Regime Geral (INSS)"); add("Tipo de contrato", "Prazo indeterminado (ou experiência, se for o caso)");
    add("Data de admissão", fato ? fmtData(fato) : ""); add("Cargo/função", u?.cargo || ""); add("CBO", c.cbo || "");
    add("Salário mensal", sal > 0 ? brl(sal) : ""); add("Jornada semanal (horas)", c.jornadaHoras || ""); add("Descrição da jornada", c.jornadaTexto || "", false);
    (deps || []).filter((d) => d.ativo !== false).forEach((d) => add(`Dependente: ${d.nome}`, `${PARENTESCO_DEP[d.parentesco] || d.parentesco} · nasc. ${fmtData(d.nascimento)} · CPF ${fmtCPF(d.cpf) || "(falta)"} · IRRF: ${d.irrf ? "sim" : "não"} · salário-família: ${d.salarioFamilia ? "sim" : "não"}`, false));
    return montarResumo(evento, nomeEv, fato, linhas, empresaCnpj);
  }
  if (evento === "S-2206") {
    const fato = dataFato || hojeStr();
    const antes = salarioVigenteEm(hist, u?.id, dataDiaAntes(fato), 0);
    add("Matrícula", u?.matricula || "", false); add("Data da alteração (vale a partir de)", fato ? fmtData(fato) : "");
    add("Novo salário mensal", sal > 0 ? brl(sal) : ""); add("Salário anterior", antes > 0 ? brl(antes) : "", false); add("Motivo", motivo || "", false);
    add("Importante", "No eSocial, a alteração repete os demais dados do contrato (cargo, jornada, CBO) — confira se continuam iguais.", false);
    return montarResumo(evento, nomeEv, fato, linhas, empresaCnpj);
  }
  if (evento === "S-2299") {
    const fato = dataFato || c.desligadoEm;
    add("Matrícula", u?.matricula || "", false); add("Data do desligamento", fato ? fmtData(fato) : "");
    add("Motivo", c.motivoDesligamento || motivo || ""); add("Aviso", "Se houve aviso prévio, informe o tipo e as datas.", false);
    add("Verbas", "Valores da rescisão: use o cálculo da seção Rescisão (conferir com o contador).", false);
    return montarResumo(evento, nomeEv, fato, linhas, empresaCnpj);
  }
  return null;
}
function montarResumo(evento, titulo, dataFato, linhas, empresaCnpj) {
  const prazo = dataFato ? prazoESocial(evento, dataFato) : null;
  const faltando = linhas.filter((l) => l.falta).map((l) => l.rotulo);
  const texto = [
    `RESUMO PARA O eSOCIAL — evento ${evento}: ${titulo}`,
    empresaCnpj ? `Empresa: ${empresaCnpj}` : null,
    prazo ? `Prazo de envio: até ${fmtData(prazo)}` : null,
    "",
    ...linhas.map((l) => `${l.rotulo}: ${l.valor || "(FALTA PREENCHER)"}`),
    "",
    "Gerado pelo Ponto Renovar. Confira com o contador antes de enviar.",
  ].filter((x) => x !== null).join("\n");
  return { evento, titulo, dataFato, prazo, linhas, faltando, completo: faltando.length === 0, texto };
}

/* ASO (atestado de saúde ocupacional): validade a partir do último exame realizado.
   Regra geral do exame periódico: 12 meses (NR-7); o médico do trabalho pode definir 24 meses
   em casos específicos — por isso o aviso é sempre "confirme com o médico". */
const ASO_VALIDADE_MESES = 12;
const ASO_AVISO_DIAS = 30;
function asoDoColaborador(exames = [], userId, hoje = new Date()) {
  const feitos = (exames || []).filter((e) => e.userId === userId && e.status !== "agendado" && e.data && e.tipo !== "demissional")
    .sort((a, b) => (a.data < b.data ? 1 : -1));
  const agendado = (exames || []).filter((e) => e.userId === userId && e.status === "agendado" && e.dataPrevista).sort((a, b) => (a.dataPrevista > b.dataPrevista ? 1 : -1))[0] || null;
  if (!feitos.length) return { ultimo: null, validade: null, dias: null, situacao: "sem_exame", agendado };
  const ultimo = feitos[0];
  const v = addMeses(dataLocal(ultimo.data), ASO_VALIDADE_MESES);
  const validade = dataISO(v);
  const ref = dataLocal(dataISO(hoje));
  const dias = Math.round((v - ref) / 86400000);
  return { ultimo, validade, dias, situacao: dias < 0 ? "vencido" : dias <= ASO_AVISO_DIAS ? "vencendo" : "em_dia", agendado };
}

/* --------- Termo de responsabilidade do REP-P (Portaria MTP 671/2021, art. 78 e Anexo VII) ---------
   Modelo pronto para o dono revisar e assinar. O app NAO assina por ninguem: so monta o texto do Anexo VII
   com os dados que ja existem (CONFIG_FISCAL) e lista o que falta (numero do INPI, nomes e CPF dos signatarios).
   Os signatarios sao o responsavel legal e o responsavel tecnico da empresa DESENVOLVEDORA (aqui, a propria
   Renovar Tech, que tambem e a empresa usuaria). Deve ficar disponivel para a Inspecao do Trabalho. */
function termoREPP(cfg = CONFIG_FISCAL, extra = {}) {
  const nr = soDigitos(cfg.nrInpi || "");
  const inpiOk = nr.length > 0 && !/^0+$/.test(nr);
  const legal = extra.responsavelLegal || {}, tec = extra.responsavelTecnico || {};
  const campos = [
    ["Tipo do REP/PTRP", "REP-P"],
    ["Marca do equipamento", "N/A"], ["Modelo do equipamento", "N/A"], ["Certificado de conformidade", "N/A"], ["Número de fabricação", "N/A"],
    ["Número de registro no INPI", inpiOk ? nr : ""],
    ["Identificador do programa", cfg.ptrp?.nome || ""],
    ["Versão do programa", extra.versao || cfg.ptrp?.versao || ""],
    ["Assinatura eletrônica (somente REP-C)", "N/A"], ["Chave pública", "N/A"], ["Algoritmo de criptografia assimétrica", "N/A"],
    ["Algoritmo de hash", "SHA-256"],
  ];
  const destinataria = [["Razão social", cfg.razaoSocial || ""], ["CNPJ", fmtCNPJ(cfg.idtEmpregador)]];
  const assinantes = [
    ["Responsável legal — nome", legal.nome || ""], ["Responsável legal — CPF", legal.cpf || ""],
    ["Responsável técnico — nome", tec.nome || ""], ["Responsável técnico — CPF", tec.cpf || ""],
  ];
  const faltando = [...campos, ...assinantes].filter(([, v]) => !v).map(([k]) => k);
  const intro = `Na qualidade de responsável técnico e de responsável legal da empresa ${cfg.razaoSocial || ""} (CNPJ ${fmtCNPJ(cfg.idtDesenv)}), os signatários abaixo, em atenção ao art. 78 da Portaria MTP nº 671/2021, atestam e declaram que o programa identificado abaixo está em conformidade com a Portaria MTP nº 671/2021.`;
  const fecho = "Declaramos ainda que estamos cientes das consequências legais, cíveis e criminais quanto à falsa declaração, falso atestado e falsidade ideológica. Reiteramos ao usuário que este documento deve ficar disponível para pronta apresentação à Inspeção do Trabalho.";
  const texto = ["ATESTADO TÉCNICO E TERMO DE RESPONSABILIDADE (Anexo VII da Portaria MTP 671/2021)", "", intro, "",
    ...campos.map(([k, v]) => `${k}: ${v || "(PREENCHER)"}`), "", fecho, "", "Empresa/pessoa destinatária:",
    ...destinataria.map(([k, v]) => `${k}: ${v}`), "", ...assinantes.map(([k, v]) => `${k}: ${v || "(PREENCHER)"}`)].join("\n");
  return { intro, campos, destinataria, assinantes, fecho, faltando, completo: faltando.length === 0, texto };
}
function fmtCNPJ(v) {
  const d = soDigitos(v || "");
  return d.length === 14 ? `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` : String(v || "");
}
function pdfTermoREPP(t) {
  const p = pdfPagina();
  const x0 = 48, larg = 499;
  let y = 56;
  const quebra = (s, size, bold) => {
    const out = []; let atual = "";
    for (const pal of String(s).split(" ")) {
      const tent = atual ? atual + " " + pal : pal;
      if (pdfLargura(tent, size, bold) > larg && atual) { out.push(atual); atual = pal; } else atual = tent;
    }
    if (atual) out.push(atual);
    return out;
  };
  p.centro(297.5, y, "ATESTADO TÉCNICO E TERMO DE RESPONSABILIDADE", 13, true); y += 16;
  p.centro(297.5, y, "Anexo VII da Portaria MTP nº 671/2021", 9); y += 26;
  for (const l of quebra(t.intro, 10)) { p.txt(x0, y, l, 10); y += 14; }
  y += 8;
  for (const [k, v] of t.campos) { p.txt(x0, y, k + ":", 9.5, true); p.txt(x0 + 210, y, v || "(PREENCHER)", 9.5); y += 14; }
  y += 8;
  for (const l of quebra(t.fecho, 9.5)) { p.txt(x0, y, l, 9.5); y += 13; }
  y += 12;
  p.txt(x0, y, "Empresa/pessoa destinatária", 10, true); y += 15;
  for (const [k, v] of t.destinataria) { p.txt(x0, y, k + ":", 9.5, true); p.txt(x0 + 210, y, v, 9.5); y += 14; }
  y += 40;
  for (const [i, [nome, cpf]] of [[t.assinantes[0], t.assinantes[1]], [t.assinantes[2], t.assinantes[3]]].entries()) {
    p.linha(x0 + 20, y, x0 + 260, y); p.txt(x0 + 20, y + 12, "Responsável " + (i === 0 ? "legal" : "técnico") + ": " + (nome[1] || "____________________"), 9);
    p.txt(x0 + 20, y + 25, "CPF: " + (cpf[1] || "______________"), 9); y += 60;
  }
  p.txt(x0, 790, "Gerado pelo Ponto Renovar. Modelo para revisão e assinatura do responsável; não vale sem assinatura.", 7);
  return pdfArquivo([p.conteudo()]);
}

/* --------- Pacote do contador (uma competencia) ---------
   Junta numa so planilha (CSV em Latin-1 como as outras planilhas do app, abre direto no Excel) e num PDF o que a contabilidade pede:
   folha por pessoa (bruto, INSS, IRRF, FGTS, liquido), provisao de 13o e ferias e os prazos legais.
   Tudo vem da folha ja calculada no app (folhasPg); nada novo e inventado aqui. */
function pacoteContador({ usuarios = [], folhasPg = [], comp = "", regime = "simples" } = {}) {
  const c7 = String(comp).slice(0, 7);
  const doMes = (folhasPg || []).filter((f) => String(f.competencia || "").slice(0, 7) === c7);
  const nome = (id) => (usuarios.find((u) => u.id === id) || {}).nome || "";
  const aliq = TABELAS_2026.fgtsPatronal;
  const cab = ["Competencia", "Matricula", "Colaborador", "CPF", "Bruto", "Faltas+Atrasos", "BaseFGTS", "FGTS 8%", "INSS retido", "IRRF retido", "Liquido", "Prov 13o", "Prov ferias", "Prov 1/3 ferias", "Status"];
  const n = (v) => String(r2(+v || 0)).replace(".", ",");
  const linhas = doMes.map((f) => {
    const u = usuarios.find((x) => x.id === f.userId) || {};
    const bruto = +f.salario || 0;
    const base = r2(bruto - (+f.faltas || 0) - (+f.atrasos || 0));
    return [c7, u.matricula || "", nome(f.userId), u.cpf ? fmtCPF(u.cpf) : "", n(bruto), n((+f.faltas || 0) + (+f.atrasos || 0)), n(base), n(base * aliq),
      n(f.inss), n(f.irrf), n(f.liquido), n(bruto / 12), n(bruto / 12), n(bruto / 36), f.status || ""];
  });
  const custo = custoDaEquipe(doMes, regime);
  const totais = ["TOTAL", "", `${doMes.length} pessoa(s)`, "", n(custo.bruto), "", "", n(custo.fgts), n(custo.inssRetido), n(custo.irrfRetido), n(custo.liquido), n(custo.decimo), n(custo.ferias), n(custo.tercoFerias), ""];
  const ano = c7.slice(0, 4), mes = +c7.slice(5, 7);
  const notas = [
    "FGTS: recolher até o dia 20 do mês seguinte (guia pelo Conectividade Social/eSocial).",
    "INSS e IRRF retidos: entram na DCTFWeb/guia DARF pelo eSocial; confirme vencimentos com o contador.",
    `13º salário: 1ª parcela até 30/11/${ano}; 2ª parcela até 20/12/${ano}; FGTS do 13º vai na guia de dezembro (Lei 4.749/65).`,
    "Férias: pagar até 2 dias antes do início do gozo, com o terço constitucional (CLT art. 145).",
    "Provisões: 1/12 do bruto para o 13º, 1/12 para férias e 1/36 para o terço (valor para guardar, não para pagar agora).",
    ...(mes === 11 || mes === 12 ? [`Atenção: competência ${String(mes).padStart(2, "0")}/${ano} tem prazo de 13º salário.`] : []),
    "Conferência gerencial. Não substitui a folha oficial do contador.",
  ];
  const csv = [cab, ...linhas, totais].map((l) => l.join(";")).join("\r\n") + "\r\n\r\n" + notas.join("\r\n") + "\r\n";
  return { comp: c7, cab, linhas, totais, custo, notas, csv, vazio: doMes.length === 0 };
}
function pdfPacoteContador(pc, empresa = EMPRESA) {
  const p = pdfPagina();
  const x0 = 36;
  p.txt(x0, 50, "PACOTE DO CONTADOR — " + rotuloComp(pc.comp), 13, true);
  p.txt(x0, 64, `${empresa.nome} · CNPJ ${empresa.cnpj}`, 9);
  const colunas = [["Colaborador", 36, 0], ["Bruto", 190, 1], ["FGTS", 245, 1], ["INSS", 295, 1], ["IRRF", 345, 1], ["Líquido", 400, 1], ["Prov.13º", 455, 1], ["Prov.Fér+1/3", 523, 1]];
  let y = 90;
  p.fundo(x0, y - 11, 523, 15, 0.88);
  for (const [t, x, d] of colunas) d ? p.dir(x + 38, y, t, 8, true) : p.txt(x, y, t, 8, true);
  y += 15;
  const val = (s) => String(s);
  for (const l of pc.linhas) {
    p.txt(36, y, String(l[2]).slice(0, 30), 8.5);
    [[4, 190], [7, 245], [8, 295], [9, 345], [10, 400], [11, 455]].forEach(([i, x]) => p.dir(x + 38, y, val(l[i]), 8.5));
    p.dir(523 + 38, y, val(String((+l[12].replace(",", ".") + +l[13].replace(",", ".")).toFixed(2)).replace(".", ",")), 8.5);
    y += 13;
  }
  p.linha(x0, y - 8, 559, y - 8);
  const T = pc.totais;
  p.txt(36, y + 4, "TOTAL", 8.5, true);
  [[4, 190], [7, 245], [8, 295], [9, 345], [10, 400], [11, 455]].forEach(([i, x]) => p.dir(x + 38, y + 4, val(T[i]), 8.5, true));
  y += 34;
  p.txt(x0, y, "Custo da equipe no mês", 10, true); y += 14;
  const c = pc.custo;
  for (const [k, v] of [["Bruto", c.bruto], ["Encargos (FGTS" + (c.inssPatronal ? "+INSS patronal+RAT+terceiros" : "") + ")", c.encargos], ["Provisões (13º + férias + 1/3 + encargos)", c.provisoes], ["Custo total com provisões", c.custoTotal]]) {
    p.txt(x0, y, k, 9); p.dir(400, y, brl(v), 9); y += 13;
  }
  y += 10;
  p.txt(x0, y, "Prazos e observações", 10, true); y += 14;
  for (const nota of pc.notas) { p.txt(x0, y, "• " + nota.slice(0, 120), 8); y += 12; }
  return pdfArquivo([p.conteudo()]);
}

/* ================= UI base ================= */
/* Paleta "alta performance" v2 — azul-marinho (base), laranja neon (ações/destaque),
   marrom escuro (superfícies secundárias: inputs/painéis internos), branco (texto).
   As chaves mantêm os nomes antigos pra não tocar o arquivo inteiro:
   preto=fundo navy · carvao=card navy · grafite=marrom secundário · amarelo=LARANJA de destaque */
/* Contrastes recalculados na auditoria de 24/12/2026 (WCAG 2.1 AA — mínimo 4.5
   para texto normal, 3.0 para texto grande/UI):
   branco/fundo 16,23 · branco/card 14,43 · cinza/card 11,83 · laranja/card 5,20 ·
   verde/card 7,02 · vermelho/card 5,86 · texto escuro sobre botão laranja 6,27
   (base do gradiente 4,80). Contorno de controle bordaForte #40757a/card 3,12
   (antes #2f5558 = 1,98, abaixo dos 3,0 de UI essencial).
   O vermelho anterior (#E5484D) reprovava em AA (4.05 no card) — trocado por #F87171. */
/* Paleta. As chaves antigas seguem valendo em todas as telas: o que mudou e
   que "grafite" deixou de ser marrom (era um tom terroso, provavel engano de
   digitacao) e virou o azul-ardosia do tema; e entraram tokens de borda,
   sombra e vidro pra nao ficar cor solta espalhada pelo arquivo. */
/* PADRAO-CINEMA-1812 (excecao registrada) aproximado do PADRAO-LIVRO-VIVO-V6-APROVADO-20261225-1108
   (Cleiton 25/12 11:37, "usando esse padrao novo melhore a estetica"): carvao #0B100F e
   marfim #F6F1E9 ganham presenca, teal #006766 segue a cena, laranja oficial #E85D1F
   vira acento pequeno (filete do botao principal, segundo do relogio, selo atual).
   Identidade cinema aprovada preservada: fundo escuro, relogio, camadas e pacote. */
const C = { preto: "#0B100F", carvao: "#101915", grafite: "#16241F", amarelo: "#E85D1F", vermelho: "#F87171", verde: "#35C26E", cinza: "#D6CDB8", branco: "#F6F1E9", azul: "#4C9AFF", dourado: "#F5C36B", borda: "#22332C", bordaForte: "#4A7D74", vidro: "rgba(255,255,255,0.04)", sombra: "0 10px 28px rgba(0,0,0,0.30)", sombraForte: "0 18px 44px rgba(0,0,0,0.45)",
  /* Camada de relevo. Um lugar so pra definir "3D": luz no topo (como se a luz
     viesse de cima), corte escuro no pe, e duas sombras de distancia diferente
     — perto pra dar contato e longe pra dar altura. Mudar aqui muda o app todo. */
  luzTopo: "inset 0 1px 0 rgba(255,255,255,0.10)",
  sombra3d: "inset 0 1px 0 rgba(255,255,255,0.10), inset 0 -1px 0 rgba(0,0,0,0.30), 0 2px 4px rgba(0,0,0,0.20), 0 14px 30px -10px rgba(0,0,0,0.52)",
  sombra3dForte: "inset 0 1px 0 rgba(255,255,255,0.14), inset 0 -2px 0 rgba(0,0,0,0.34), 0 4px 10px rgba(0,0,0,0.26), 0 28px 60px -16px rgba(0,0,0,0.64)",
  brilhoLaranja: "0 0 0 1px rgba(232,93,31,0.22), 0 10px 26px -10px rgba(232,93,31,0.30)",
  vidroForte: "rgba(255,255,255,0.075)",
  agua: "#38BDF8", menta: "#8FC7B8" };
/* Estilos base. Mexer aqui muda o app todo de uma vez: cartao, botao e campo
   ganharam profundidade (degrade sutil + sombra) e canto um pouco mais macio. */
const S = {
  /* isolation:isolate faz deste div um contexto proprio de empilhamento. Sem isso
     o brilho animado (#root>div::before, z-index -1 na folha de estilo global)
     ficaria ATRAS deste fundo opaco e ninguem veria nada. */
  app: { minHeight: "100vh", isolation: "isolate", background: "radial-gradient(1100px 520px at 50% -8%, rgba(0,103,102,0.34), transparent 60%), radial-gradient(900px 460px at 92% 4%, rgba(246,241,233,0.055), transparent 62%), radial-gradient(820px 520px at 4% 96%, rgba(0,103,102,0.20), transparent 64%), linear-gradient(180deg, #12211C, " + C.preto + " 58%, #0B100F), " + C.preto, color: C.branco, fontFamily: "-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',system-ui,sans-serif" },
  display: { fontFamily: "'Oswald','Arial Narrow',-apple-system,'Segoe UI',system-ui,sans-serif", textTransform: "uppercase", letterSpacing: "0.02em", fontWeight: 700 },
  card: { borderRadius: 20, background: "linear-gradient(180deg, rgba(246,241,233,0.070), rgba(246,241,233,0.014) 44%, rgba(0,0,0,0.14)), " + C.carvao, border: "1px solid " + C.borda, padding: 20, boxShadow: C.sombra3d },
  btn: { background: "linear-gradient(180deg, #FFFDF8, #F6F1E9 55%, #E7DCC8)", color: "#0B100F", fontWeight: 800, border: "1px solid rgba(0,103,102,0.45)", borderRadius: 14, padding: "12px 20px", cursor: "pointer", fontSize: 15, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -3px 0 #E85D1F, 0 10px 24px -8px rgba(2,12,11,0.55), 0 18px 36px -16px rgba(0,103,102,0.55)" },
  btnGhost: { background: "linear-gradient(180deg, " + C.vidroForte + ", rgba(255,255,255,0.015))", color: C.branco, border: "1px solid " + C.bordaForte, borderRadius: 14, padding: "10px 16px", cursor: "pointer", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.07), 0 8px 18px -10px rgba(0,0,0,0.60)" },
  input: { background: C.grafite, border: "1px solid " + C.bordaForte, borderRadius: 14, padding: "12px 14px", color: C.branco, width: "100%", fontSize: 15, boxShadow: "inset 0 2px 6px rgba(2,12,11,0.28)" },
  tag: (bg, fg) => ({ background: bg, color: fg || "#111", borderRadius: 999, padding: "3px 10px", fontSize: 12, fontWeight: 700, letterSpacing: "0.03em", display: "inline-block" }),
  /* Cartao de destaque: mais alto que um card comum. */
  heroi: { position: "relative", overflow: "hidden", borderRadius: 22, padding: 28, background: "radial-gradient(90% 120% at 88% 0%, rgba(246,241,233,0.07), transparent 55%), linear-gradient(180deg, rgba(0,103,102,0.20), rgba(246,241,233,0.012) 46%, rgba(0,0,0,0.16)), " + C.carvao, border: "1px solid " + C.bordaForte, boxShadow: C.sombra3dForte },
  /* Etiqueta redonda de apoio (contadores, status curtos). */
  pilula: { display: "inline-flex", alignItems: "center", gap: 6, borderRadius: 999, padding: "5px 12px", fontSize: 12, fontWeight: 700, color: C.branco, background: C.vidroForte, border: "1px solid " + C.bordaForte, boxShadow: C.luzTopo },
};


/* Avatar com foto de perfil e reserva nas iniciais: sem foto, com a foto
   vencida ou se o link assinado falhar, mostra as iniciais de sempre. */
const _fotoUrlCache = new Map();
function AvatarFoto({ pessoa, token, tamanho }) {
  const t = tamanho || 36;
  const [url, setUrl] = useState((pessoa && pessoa.fotoUrl) || null);
  const [falhou, setFalhou] = useState(false);
  const path = (pessoa && pessoa.fotoPath) || null;
  const fotoUrl = (pessoa && pessoa.fotoUrl) || null;
  useEffect(() => {
    let vivo = true;
    setFalhou(false);
    if (fotoUrl) { setUrl(fotoUrl); return; }
    if (!path || !token) { setUrl(null); return; }
    const cache = _fotoUrlCache.get(path);
    if (cache && cache.exp > Date.now()) { setUrl(cache.url); return; }
    sbUrlAssinada(token, path, 3600, FOTO_PERFIL.bucket)
      .then((u) => { _fotoUrlCache.set(path, { url: u, exp: Date.now() + 3300000 }); if (vivo) setUrl(u); })
      .catch(() => { if (vivo) setUrl(null); });
    return () => { vivo = false; };
  }, [path, token, fotoUrl]);
  const base = { width: t, height: t, borderRadius: "50%", background: C.grafite, color: C.branco, border: "1px solid " + C.bordaForte, boxSizing: "border-box",
    display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800,
    fontSize: Math.max(12, Math.round(t * 0.38)), flexShrink: 0, overflow: "hidden" };
  if (url && !falhou) return React.createElement("img", { src: url, alt: "Foto de " + ((pessoa && pessoa.nome) || "colaborador"),
    width: t, height: t, onError: () => setFalhou(true), style: { ...base, objectFit: "cover" } });
  return React.createElement("div", { style: base, "aria-hidden": "true" }, (pessoa && pessoa.avatar) || "?");
}

/* Corta no centro, reduz pra 512px e gera JPEG novo (sem metadados). */
async function redimensionarFotoPerfil(file) {
  let bmp = null;
  try { bmp = await createImageBitmap(file); } catch { bmp = null; }
  if (!bmp) {
    const url = URL.createObjectURL(file);
    try {
      bmp = await new Promise((res, rej) => { const im = new Image();
        im.onload = () => res(im); im.onerror = rej; im.src = url; });
    } catch { throw new Error("Não consegui abrir essa foto neste aparelho. Tente uma foto JPG ou PNG da galeria."); }
    finally { URL.revokeObjectURL(url); }
  }
  const w = bmp.width, h = bmp.height, lado = Math.min(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = FOTO_PERFIL.lado; canvas.height = FOTO_PERFIL.lado;
  canvas.getContext("2d").drawImage(bmp, (w - lado) / 2, (h - lado) / 2, lado, lado, 0, 0, FOTO_PERFIL.lado, FOTO_PERFIL.lado);
  if (bmp.close) bmp.close();
  const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.85));
  if (!blob) throw new Error("Não consegui preparar a foto. Tente de novo.");
  return blob;
}

/* Editor da propria foto (Meu cadastro): camera ou galeria, previa antes de
   confirmar, trocar e remover. Ninguem edita a foto de outra pessoa aqui. */
function EditorFotoPerfil({ user, token, demo, onSalvarFoto }) {
  const [previa, setPrevia] = useState(null); // { file, url }
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const escolher = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const problema = validarFotoPerfil(file);
    if (problema) { setMsg({ ok: false, txt: problema }); return; }
    setMsg(null);
    setPrevia({ file, url: URL.createObjectURL(file) });
  };
  const roda = async (fn, ok) => {
    setOcupado(true); setMsg(null);
    try { await fn(); setPrevia(null); setMsg({ ok: true, txt: ok }); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e, "ao salvar a foto") }); }
    finally { setOcupado(false); }
  };
  const temFoto = !!(user.fotoPath || user.fotoUrl);
  const rotulo = { ...S.btnGhost, display: "inline-flex", alignItems: "center", cursor: "pointer", fontSize: 13, padding: "12px 16px", minHeight: 44, boxSizing: "border-box" };
  return React.createElement("div", { style: { display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", margin: "12px 0 4px" } },
    React.createElement(AvatarFoto, { pessoa: previa ? { ...user, fotoUrl: previa.url, fotoPath: null } : user, token, tamanho: 72 }),
    React.createElement("div", { style: { flex: 1, minWidth: 220 } },
      React.createElement("div", { style: { ...S.display, fontSize: 14, color: C.branco } }, "Minha foto de perfil"),
      React.createElement("p", { style: { fontSize: 12.5, color: C.cinza, margin: "4px 0 8px", lineHeight: 1.55 } },
        "Só a equipe logada no app vê a sua foto. Você pode trocar ou remover quando quiser." +
        (demo ? " Na demonstração ela fica só neste aparelho." : "")),
      React.createElement("div", { style: { display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" } },
        React.createElement("label", { style: rotulo }, "Tirar foto",
          React.createElement("input", { type: "file", accept: "image/*", capture: "user", onChange: escolher, style: { display: "none" }, "aria-label": "Tirar foto de perfil com a câmera" })),
        React.createElement("label", { style: rotulo }, "Da galeria",
          React.createElement("input", { type: "file", accept: "image/jpeg,image/png,image/webp,image/heic,image/heif", onChange: escolher, style: { display: "none" }, "aria-label": "Escolher foto de perfil da galeria" })),
        previa && React.createElement("button", { style: { ...S.btn, padding: "8px 16px", fontSize: 13, opacity: ocupado ? 0.6 : 1 },
          disabled: ocupado, onClick: () => roda(() => onSalvarFoto(previa.file, previa.url), "Pronto! Sua foto foi salva.") },
          ocupado ? "Salvando…" : "Usar esta foto"),
        previa && React.createElement("button", { style: { ...S.btnGhost, padding: "8px 14px", fontSize: 13 },
          disabled: ocupado, onClick: () => setPrevia(null) }, "Cancelar"),
        !previa && temFoto && React.createElement("button", { style: { ...S.btnGhost, padding: "8px 14px", fontSize: 13, color: C.vermelho },
          disabled: ocupado, onClick: () => roda(() => onSalvarFoto(null, null), "Foto removida. Voltaram as suas iniciais.") },
          ocupado ? "Removendo…" : "Remover foto")),
      msg && React.createElement("div", { role: "status", style: { fontSize: 13, marginTop: 8, color: msg.ok ? C.verde : C.vermelho } }, msg.txt)));
}

const Badge = ({ st }) => {
  const map = { pendente: [C.amarelo, "#111", "PENDENTE"], aprovado: [C.verde, C.preto, "APROVADO"], aprovada: [C.verde, C.preto, "APROVADA"], recusado: [C.vermelho, C.preto, "RECUSADO"], rejeitado: [C.vermelho, C.preto, "REJEITADO"], rejeitada: [C.vermelho, C.preto, "REJEITADA"] };
  const [bg, fg, tx] = map[st] || map.pendente;
  return <span style={S.tag(bg, fg)}>{tx}</span>;
};

/* Estado vazio padronizado: ícone opcional, título, descrição e ação opcional.
   Mantém o visual consistente em todo o app (tamanho, cor, espaçamento). */
function EmptyState({ icone, titulo, descricao, acao }) {
  return (
    <div style={{ textAlign: "center", padding: "24px 16px", color: C.cinza }}>
      {icone && <div style={{ fontSize: 36, marginBottom: 10, opacity: 0.6 }} aria-hidden="true">{icone}</div>}
      {titulo && <div style={{ ...S.display, fontSize: 15, color: C.branco, marginBottom: 6 }}>{titulo}</div>}
      {descricao && <p style={{ fontSize: 13, lineHeight: 1.6, margin: 0 }}>{descricao}</p>}
      {acao && <div style={{ marginTop: 16 }}>{acao}</div>}
    </div>
  );
}

function BiometriaCheck({ credenciais, onAprovado, onSemVerificacao, onIrConfigurar, token, demo }) {
  const [estado, setEstado] = useState("pronto"); // pronto | verificando | erro
  const [erro, setErro] = useState(null);
  const [motivo, setMotivo] = useState(null);
  const diag = bioDiagnostico();
  const semCredencial = credenciais.length === 0;

  const verificar = async () => {
    setEstado("verificando"); setErro(null); setMotivo(null);
    try {
      const r = await bioVerificar(credenciais, token, demo);
      onAprovado({ ok: true, metodo: r.metodo, credentialId: r.credentialId });
    } catch (e) {
      setErro(mensagemAmigavel(e, "a verificação")); setMotivo(e.motivo || "erro"); setEstado("erro");
    }
  };

  // Bloqueios de ambiente: não adianta nem tentar — explica e oferece o caminho controlado
  if (!diag.ok || semCredencial) {
    const m = semCredencial
      ? "Você ainda não configurou a biometria neste aparelho."
      : diag.msg;
    return (
      <div style={{ marginTop: 16, textAlign: "left", background: C.grafite, borderRadius: 12, padding: 16 }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>Verificação de identidade indisponível</div>
        <p style={{ fontSize: 13, color: C.branco, marginTop: 8, lineHeight: 1.6 }}>{m}</p>
        <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
          {semCredencial && diag.ok && <button style={{ ...S.btn, padding: "10px 16px", fontSize: 13 }} onClick={onIrConfigurar}>Configurar biometria agora</button>}
          <button style={{ ...S.btnGhost, padding: "10px 16px", fontSize: 13 }} onClick={() => onSemVerificacao(semCredencial ? "sem_credencial" : diag.motivo)}>
            Registrar ponto sem verificação
          </button>
        </div>
        <p style={{ fontSize: 12, color: C.cinza, marginTop: 10, lineHeight: 1.5 }}>
          A batida sem verificação <b>é registrada normalmente</b> (sua jornada não fica prejudicada), mas fica <b>sinalizada pro gestor</b> no espelho e na trilha de auditoria como "sem verificação biométrica".
        </p>
      </div>
    );
  }

  return (
    <div role="group" aria-label="Verificação de identidade" style={{ marginTop: 16, textAlign: "center" }}>
      <div style={{ fontSize: 46 }} aria-hidden="true">🔒</div>
      <p style={{ fontSize: 14, color: C.branco, marginTop: 6 }}>Confirme sua identidade com <b>Face ID / digital do seu aparelho</b></p>
      <p style={{ fontSize: 12, color: C.cinza, marginTop: 4, lineHeight: 1.5 }}>A checagem acontece no próprio celular — a empresa não recebe nem guarda sua face ou digital. {demo ? "(modo demonstração: sem validação no servidor)" : "A assinatura é validada no servidor antes do ponto ser gravado."}</p>
      <button aria-label="Confirmar identidade com a biometria do aparelho e registrar o ponto" style={{ ...S.btn, marginTop: 14, fontSize: 16, padding: "14px 28px", opacity: estado === "verificando" ? 0.6 : 1 }} disabled={estado === "verificando"} onClick={verificar}>
        {estado === "verificando" ? "⏳ Aguardando biometria…" : "Verificar e registrar ponto"}
      </button>
      {erro && (
        <div style={{ marginTop: 14, textAlign: "left", background: C.grafite, borderRadius: 10, padding: 14 }}>
          <p style={{ fontSize: 13, color: C.vermelho, lineHeight: 1.55 }}>{erro}</p>
          <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
            <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 12 }} onClick={verificar}>Tentar de novo</button>
            <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 12 }} onClick={() => onSemVerificacao(motivo)}>Registrar sem verificação</button>
          </div>
          <p style={{ fontSize: 12, color: C.cinza, marginTop: 8 }}>Registrar sem verificação não bloqueia sua jornada, mas fica sinalizado pro gestor.</p>
        </div>
      )}
    </div>
  );
}

function CameraCapture({ onCapture, onSkip }) {
  const videoRef = useRef(null);
  const [erro, setErro] = useState(null);
  const [stream, setStream] = useState(null);
  useEffect(() => {
    let st;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "user" } })
      .then(s => { st = s; setStream(s); if (videoRef.current) videoRef.current.srcObject = s; })
      .catch(() => setErro("Câmera indisponível ou permissão negada. Você pode registrar sem foto (será marcado no log)."));
    return () => st?.getTracks().forEach(t => t.stop());
  }, []);
  const capturar = () => {
    const v = videoRef.current;
    const cv = document.createElement("canvas");
    cv.width = v.videoWidth || 480; cv.height = v.videoHeight || 360;
    cv.getContext("2d").drawImage(v, 0, 0);
    stream?.getTracks().forEach(t => t.stop());
    onCapture(cv.toDataURL("image/jpeg", 0.7));
  };
  return (
    <div style={{ textAlign: "center" }}>
      {erro ? <p style={{ color: C.vermelho, fontSize: 14 }}>{erro}</p> : (
        <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", maxWidth: 380, borderRadius: 12, border: `2px solid ${C.amarelo}` }} />
      )}
      <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 14 }}>
        {!erro && <button style={S.btn} onClick={capturar}>📸 Capturar e validar</button>}
        <button style={S.btnGhost} onClick={onSkip}>Registrar sem foto</button>
      </div>
      <p style={{ fontSize: 12, color: C.cinza, marginTop: 10 }}>Reconhecimento facial: neste protótipo a validação é simulada — a foto fica vinculada ao registro. Em produção: AWS Rekognition / FaceIO.</p>
    </div>
  );
}

/* ================= App ================= */
/* ═══════════════════════════════════════════════════════════════
   REDE DE SEGURANÇA — se algum pedaço da tela quebrar, o app mostra um
   aviso legível em vez de ficar com a tela branca. O erro fica só na
   memória do aparelho (nada é enviado pra ninguém) e as batidas já
   gravadas não são afetadas.
   ═══════════════════════════════════════════════════════════════ */
function descreveErro(erro) {
  if (!erro) return "erro desconhecido";
  const nome = erro.name || "Erro";
  const msg = erro.message || String(erro);
  return nome + " - " + msg;
}

class RedeDeSeguranca extends React.Component {
  constructor(props) {
    super(props);
    this.state = { erro: null };
    this.copiar = this.copiar.bind(this);
  }
  static getDerivedStateFromError(erro) { return { erro: erro }; }
  componentDidCatch(erro, info) {
    try { console.error("Ponto Renovar — a tela quebrou:", erro, info && info.componentStack); } catch (e) {}
  }
  copiar() {
    const texto = [
      "Ponto Renovar — falha na tela",
      "quando: " + new Date().toLocaleString("pt-BR"),
      "versão do app: " + ((typeof window !== "undefined" && window.__APP_VERSAO) || "não informada"),
      "erro: " + descreveErro(this.state.erro),
    ].join("\n");
    try { navigator.clipboard.writeText(texto); } catch (e) {}
  }
  render() {
    if (!this.state.erro) return this.props.children;
    return (
      <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", padding: 18 }}>
        <div style={{ ...S.card, maxWidth: 420, borderLeft: "4px solid " + C.amarelo }}>
          <div style={{ ...S.display, fontSize: 18, color: C.branco }}>A tela travou</div>
          <p style={{ fontSize: 13.5, color: C.branco, lineHeight: 1.6, margin: "10px 0 0" }}>
            Deu um problema ao montar esta parte do app. <b>Suas batidas já registradas continuam salvas</b> — nada foi perdido.
          </p>
          <p style={{ fontSize: 12.5, color: C.cinza, lineHeight: 1.6, margin: "8px 0 0" }}>
            Recarregue para voltar. Se travar de novo, copie os detalhes e mande pro gestor — assim dá pra corrigir a causa.
          </p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
            <button style={{ ...S.btn }} onClick={() => { try { window.location.reload(); } catch (e) {} }}>Recarregar o app</button>
            <button style={{ ...S.btnGhost, fontSize: 12.5 }} onClick={this.copiar}>Copiar detalhes</button>
          </div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "12px 0 0", lineHeight: 1.5, wordBreak: "break-word" }}>
            [ref: {descreveErro(this.state.erro)}]
          </p>
        </div>
      </div>
    );
  }
}

/* O App exportado é só a casca protegida: quem monta as telas é o AppInterno. */
export default function App() {
  return (
    <RedeDeSeguranca>
      <AppInterno />
    </RedeDeSeguranca>
  );
}

function AppInterno() {
  const [demo, setDemo] = useState(false);
  const [sessao, setSessao] = useState(null); // { token, uid }
  const [user, setUser] = useState(null);
  // Entrou ou saiu: a tela começa do topo (no celular ela herdava a rolagem do login e abria no meio).
  useEffect(() => { try { window.scrollTo(0, 0); } catch (e) { /* sem rolagem */ } }, [user?.id]);
  const [usuarios, setUsuarios] = useState([]);
  const [registrosBrutos, setRegistros] = useState([]);
  const [ajustes, setAjustes] = useState([]);
  /* registros = jornada TRATADA: as marcacoes do coletor com os ajustes ja
     aprovados aplicados por cima. registrosBrutos e o que o relogio gravou e
     e ele que vai pro AFD, intocado. Toda a tela usa a versao tratada. */
  const registros = useMemo(() => aplicarAjustes(registrosBrutos, ajustes), [registrosBrutos, ajustes]);
  const [faltas, setFaltas] = useState([]);
  const [justificativas, setJustificativas] = useState([]);
  const [atestados, setAtestados] = useState([]);
  const [ferias, setFerias] = useState([]);
  const [logs, setLogs] = useState([]);
  const [locais, setLocais] = useState([]);
  const [bloqueioGeo, setBloqueioGeo] = useState(null);
  const [convites, setConvites] = useState([]);
  const [folgas, setFolgas] = useState([]);
  const [feriados, setFeriados] = useState([]);
  const [saidasPend, setSaidasPend] = useState([]); // registros_ponto com saida_automatica e sem confirmação
  const [folhasPg, setFolhasPg] = useState([]);
  const [adiantamentos, setAdiantamentos] = useState([]);
  // Compras do colaborador: tabela opcional (compras_colaborador). comprasNoBanco = a tabela existe.
  const [compras, setCompras] = useState([]);
  const [comprasNoBanco, setComprasNoBanco] = useState(false);
  // Cadastro completo do colaborador: tabelas opcionais. cadastroNoBanco = a migração foi aplicada.
  const [cadastros, setCadastros] = useState([]);
  const [salHist, setSalHist] = useState([]);
  const [vtLinhas, setVtLinhas] = useState([]);
  const [dependentes, setDependentes] = useState([]);
  const [esocialRegs, setEsocialRegs] = useState([]);
  const [cadastroNoBanco, setCadastroNoBanco] = useState(false);
  const [guias, setGuias] = useState([]);
   const [rescisoes, setRescisoes] = useState([]);
   const [examesOcupacionais, setExamesOcupacionais] = useState([]);
  const [candidatos, setCandidatos] = useState([]); // recrutamento: curriculo e etapas
  const [documentosRH, setDocumentosRH] = useState([]); // pasta de documentos por pessoa
  const [rankingUsuarios, setRankingUsuarios] = useState([]); // nomes públicos p/ ranking de gamificação (todos veem)
  const [credenciais, setCredenciais] = useState([]); // credenciais WebAuthn (dados públicos)
  const [consImagem, setConsImagem] = useState([]); // termo de imagem: ciência do CFTV + autorização pra divulgação
  const [aceites, setAceites] = useState([]); // aceites do codigo de conduta e do espelho mensal
  /* Combinados e link da sala: tabelas opcionais. Enquanto elas nao existirem
     no banco, acoesNoBanco fica falso e tudo continua no localStorage. */
  const [acoes, setAcoes] = useState([]);
  const [acoesNoBanco, setAcoesNoBanco] = useState(false);
  const [salas, setSalas] = useState(() => salasLer());
  const [semente, setSemente] = useState("");
  /* Presenca na chamada: tabela opcional. Sem ela o botao de entrar continua
     funcionando, so nao aparece quem ja esta la dentro. */
  const [presencas, setPresencas] = useState([]);
  const [presencaNoBanco, setPresencaNoBanco] = useState(false);
  const batidaSala = useRef(null);
  /* Mural, elogios, motivadores e anjo tambem moram em tabelas opcionais. Um
     objeto so guarda a lista e o "isto esta no banco?" de cada ritual, entao
     nenhuma tela precisa perguntar de onde o dado veio. */
  const [rit, setRit] = useState(() => ritVazio());
  const mudarRit = (p) => setRit((r) => ({ ...r, ...p }));
  const [sessaoExpirada, setSessaoExpirada] = useState(false);
  /* Se existe sessao lembrada neste aparelho, o app ja nasce tentando retomar
     ela — assim ninguem ve a tela de login piscar antes de entrar. Link de
     convite tem prioridade: quem esta criando conta nao pode cair na sessao de
     outra pessoa que usou o mesmo celular. */
  const [restaurando, setRestaurando] = useState(() => {
    try { if (new URLSearchParams(window.location.search).get("convite")) return false; } catch {}
    return !!lerSessaoLembrada();
  });
  const [carregandoSecundarios, setCarregandoSecundarios] = useState(false);
  const [aviso, setAviso] = useState(null); // { tipo: "erro"|"ok", texto }
  const avisar = (texto, tipo = "erro") => setAviso({ tipo, texto });
  const [fila, setFila] = useState([]);
  const [enviandoFila, setEnviandoFila] = useState(false);
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [lembrete, setLembrete] = useState(null);
  const [notifStatus, setNotifStatus] = useState(typeof Notification !== "undefined" ? Notification.permission : "unsupported");
  const lembretesDisparados = useRef({});
  // Último hash da marcação para cadeia SHA-256 no comprovante (Portaria 671/2021 art. 79 inc. VIII)
  const ultimoHashMarcacao = useRef("");
  const [conviteToken] = useState(() => { try { return new URLSearchParams(window.location.search).get("convite"); } catch { return null; } });
  const [tela, setTela] = useState(telaInicial);
  const [maisAberto, setMaisAberto] = useState(false); // menu do colaborador: so 4 itens + "Mais"
  const [fluxoPonto, setFluxoPonto] = useState(null);
  const [geo, setGeo] = useState(null);
  const [comprovante, setComprovante] = useState(null);
  const [relogio, setRelogio] = useState(new Date());
  const [salvando, setSalvando] = useState(false);
  const [erroDados, setErroDados] = useState(null);
  /* O service worker avisa quando acabou de baixar uma versao nova do app
     (ATUALIZACAO_PRONTA) ou quando o Background Sync disparou (SINCRONIZAR_FILA_OFFLINE).
     Nao recarregamos sozinhos: quem esta batendo ponto nao pode ter a tela trocada
     no meio - quem escolhe a hora e o usuario. */
  const [atualizacaoPronta, setAtualizacaoPronta] = useState(false);
  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const ouvir = (ev) => {
      if (!ev.data || !ev.data.tipo) return;
      if (ev.data.tipo === "ATUALIZACAO_PRONTA") setAtualizacaoPronta(true);
      if (ev.data.tipo === "SINCRONIZAR_FILA_OFFLINE") {
        // Background Sync disparou: envia a fila se houver sessão ativa
        if (sessao?.token && !demo) {
          enviarFila(false).catch(() => { /* falha silenciosa: app tentará de novo depois */ });
        }
      }
    };
    navigator.serviceWorker.addEventListener("message", ouvir);
    return () => navigator.serviceWorker.removeEventListener("message", ouvir);
  }, [sessao, demo]);

  /* Este tick nao serve pra mostrar as horas (quem mostra e o componente do
     relogio, que se atualiza sozinho): ele so mantem frescas as contas que
     olham o "agora" durante o render. 20s em vez de 1s = 20x menos re-render. */
  useEffect(() => { const t = setInterval(() => setRelogio(new Date()), 20000); return () => clearInterval(t); }, []);

  const log = (acao, detalhe) => {
    setLogs(l => [{ ts: iso(new Date()), userId: user?.id || "anon", acao, detalhe }, ...l]);
    if (!demo && sessao) sbInsert(sessao.token, "auditoria", [{ usuario_id: user?.id ?? null, acao, detalhe }], true).catch(e => console.warn("[auditoria]", e.message));
  };

  // Auditoria crítica (confirmação/correção de saída automática e afins): AGUARDADA, com 1 retry.
  // Diferente do log() comum, aqui a falha não é engolida — quem chamar decide como reagir.
  const auditar = async (acao, detalhe) => {
    setLogs(l => [{ ts: iso(new Date()), userId: user?.id || "anon", acao, detalhe }, ...l]);
    if (demo || !sessao) return;
    try {
      await sbInsert(sessao.token, "auditoria", [{ usuario_id: user?.id ?? null, acao, detalhe }], true);
    } catch (e1) {
      await new Promise(r => setTimeout(r, 800)); // retry único após falha transitória
      await sbInsert(sessao.token, "auditoria", [{ usuario_id: user?.id ?? null, acao, detalhe }], true);
    }
  };

  /* ---------- login ---------- */
  /* Abrir sessao e o mesmo trabalho vindo do login com senha ou da renovacao
     silenciosa, entao os dois caminhos passam por aqui. */
  const abrirSessao = async (auth, lembrar) => {
    const token = auth.access_token, uid = auth.user.id;
    const [perfis, consents] = await Promise.all([
      sbSelect(token, "usuarios", `select=*&id=eq.${uid}`),
      sbSelect(token, "consentimentos_lgpd", `select=*&usuario_id=eq.${uid}`),
    ]);
    if (!perfis.length) throw new Error("Perfil não encontrado na tabela usuarios.");
    if (perfis[0].ativo === false) throw new Error("Usuário inativo. Fale com o RH.");
    const perfil = mapUser(perfis[0], consents[0]?.aceito);
    if (lembrar && auth.refresh_token) gravarSessaoLembrada({ refresh: auth.refresh_token, uid });
    else esquecerSessao();
    setSessao({ token, uid, refresh: auth.refresh_token || null, lembrar: !!lembrar });
    setUser(perfil);
    await carregarDados(token, perfil);
    setTela(telaInicial());   // respeita o atalho ./?ir=<tela> da tela de inicio
  };

  /* A tela de login manda junto o "manter conectado". Quem nao marcou entra
     igual antes e nada fica gravado no aparelho. */
  const entrarSupabase = async (email, senha, lembrar = false) => {
    const auth = await sbLogin(email, senha); // lança erro se credencial inválida
    await abrirSessao(auth, lembrar);
  };

  /* Carregamento em DUAS FASES.
     Antes: 18 consultas antes de mostrar qualquer coisa — o colaborador esperava a folha de
     pagamento e a auditoria carregarem só pra bater o ponto.
     Agora: fase 1 traz o essencial pra registrar ponto e libera a tela; o resto (relatórios,
     folha, auditoria, gestão) chega em segundo plano, com indicador discreto. */
  const carregarDados = async (token, perfil) => {
    setErroDados(null);
    try {
      // ---------- FASE 1: o mínimo pra bater ponto ----------
      const [us, marcs, cons, locs, fds, rps, creds] = await Promise.all([
        // Colunas explícitas: as de remuneração foram revogadas de "authenticated" no banco
        // e só chegam ao gestor pela view usuarios_remuneracao (carregada na fase 2).
        // foto_path entra com a migracao da foto de perfil; sem ela, busca sem a coluna (iniciais)
        sbSelect(token, "usuarios", "select=id,nome,email,cpf,cargo,tipo,matricula,data_admissao,ativo,criado_em,foto_path&order=nome")
          .catch((e) => { if (/foto_path/.test(e.message || "")) return sbSelect(token, "usuarios", "select=id,nome,email,cpf,cargo,tipo,matricula,data_admissao,ativo,criado_em&order=nome"); throw e; }),
        sbSelect(token, "marcacoes", "select=*&order=nsr.desc&limit=400"), // fase 1: recentes bastam pra abrir a tela; a fase 2 completa o histórico
        sbSelect(token, "consentimentos_lgpd", "select=*"),
        sbSelect(token, "locais_trabalho", "select=*&order=criado_em"),
        sbSelect(token, "feriados_nacionais", "select=*&order=data"),
        sbSelect(token, "registros_ponto", "select=*&saida_automatica=eq.true&order=data.desc"),
        sbSelect(token, "credenciais_biometricas", "select=*&order=criado_em.desc"),
      ]);
      const consentDe = (uid) => cons.find(c => c.usuario_id === uid)?.aceito;
      setUsuarios(us.map(u => mapUser(u, consentDe(u.id))));
      setFeriadosGlobal(fds);
      setFeriados(fds);
      // Marcações com override de saída corrigida: espelho/banco usam o horário corrigido,
      // mas o AFD preserva o timestamp original (tsOriginal) — marcação fiscal é imutável.
      let regsMap = marcs.map(r => ({ ...mapMarc(r), automatica: !!r.automatica }));
      rps.filter(rp => rp.editado_manualmente && rp.saida).forEach(rp => {
        const doDiaSaidas = regsMap.filter(x => x.userId === rp.usuario_id && x.tipo === "saida" && dataISO(new Date(x.ts)) === rp.data);
        const ultima = doDiaSaidas[doDiaSaidas.length - 1];
        if (ultima) { ultima.tsOriginal = ultima.tsOriginal || ultima.ts; ultima.ts = `${rp.data}T${rp.saida}`; ultima.ajustada = true; }
      });
      setRegistros(regsMap);
      setSaidasPend(rps.map(rp => ({ id: rp.id, userId: rp.usuario_id, data: rp.data, saida: (rp.saida || "").slice(0, 5), confirmada: !!rp.saida_confirmada })));
      setLocais(locs.map(mapLocal));
      setCredenciais(creds.map(mapCred));
      setCarregandoSecundarios(true);

      // ---------- FASE 2: complementos (não bloqueiam a tela de ponto) ----------
      (async () => {
        try {
          const [marcsCompleto, flts, justs, ates, fers, auds, convs, flgs, fpgs, adts, gfs, rkg, remun, rescs, exms] = await Promise.all([
            sbSelect(token, "marcacoes", "select=*&order=nsr"), // histórico completo: AFD/AEJ e relatórios exigem o período inteiro
            sbSelect(token, "faltas", "select=*&order=data"),
            sbSelect(token, "justificativas", "select=*&order=criado_em.desc"),
            sbSelect(token, "atestados", "select=*&order=criado_em.desc"),
            sbSelect(token, "ferias", "select=*&order=criado_em.desc"),
            perfil.papel === "gestor" ? sbSelect(token, "auditoria", "select=*&order=ts.desc&limit=300") : Promise.resolve([]),
            perfil.papel === "gestor" ? sbSelect(token, "convites", "select=*&order=criado_em.desc") : Promise.resolve([]),
            sbSelect(token, "solicitacoes_folga", "select=*&order=criado_em.desc"),
            sbSelect(token, "folha_pagamento", "select=*&order=competencia.desc"), // RLS entrega só a própria folha ao colaborador
            sbSelect(token, "adiantamentos_salariais", "select=*&order=criado_em.desc"),
            perfil.papel === "gestor" ? sbSelect(token, "guias_fiscais", "select=*&order=competencia.desc") : Promise.resolve([]),
            sbSelect(token, "ranking_pontos_publico", "select=*"),
            perfil.papel === "gestor" ? sbSelect(token, "usuarios_remuneracao", "select=*") : Promise.resolve([]),
             sbSelect(token, "rescisoes", "select=*&order=criado_em.desc"),
             sbSelect(token, "exames_ocupacionais", "select=*&order=criado_em.desc"),
          ]);
          // Substitui o recorte da fase 1 pelo histórico completo, preservando batidas
          // que ainda estão na fila (sem NSR) e correções de saída já aplicadas em memória.
          setRegistros(atuais => {
            const pendentes = atuais.filter(r => r.pendente);
            const ajustes = new Map(atuais.filter(r => r.ajustada && r.nsr).map(r => [r.nsr, r]));
            const completos = marcsCompleto.map(r => {
              const base = { ...mapMarc(r), automatica: !!r.automatica };
              const aj = ajustes.get(base.nsr);
              return aj ? { ...base, ts: aj.ts, tsOriginal: aj.tsOriginal, ajustada: true } : base;
            });
            return [...completos, ...pendentes];
          });
          setFaltas(flts.map(mapFalta));
          setJustificativas(justs.map(mapJust));
          setAtestados(ates.map(mapAte));
          setFerias(fers.map(mapFer));
          setLogs(auds.map(mapLog));
          setConvites(convs.map(mapConvite));
          setFolgas(flgs.map(mapFolga));
          setFolhasPg(fpgs.map(mapFolhaPg));
          setAdiantamentos(adts.map(mapAdiant));
          setGuias(gfs.map(mapGuia));
           setRescisoes(rescs.map(mapRescisao));
           setExamesOcupacionais(exms.map(mapExame));
          setRankingUsuarios(rkg.map(r => ({ id: r.id, nome: r.nome, papel: r.tipo, pontos: +r.pontos_total || 0, streak: +r.streak_atual || 0 })));
          // Remuneração só existe na memória do gestor; pro colaborador a lista vem vazia.
          if (remun.length) setUsuarios(us => us.map(u => {
            const r = remun.find(x => x.id === u.id);
            return r ? { ...u, salario: +r.salario_bruto || 0, vtAtivo: !!r.vale_transporte_ativo, vtValor: +r.vale_transporte_valor_mensal || 0, dependentes: r.dependentes_irrf || 0 } : u;
          }));
        } catch (e) {
          console.warn("[fase 2]", e.message);
          setErroDados(`${mensagemAmigavel(e, "ao carregar dados complementares")} O registro de ponto funciona normalmente.`);
        } finally { setCarregandoSecundarios(false); }
      })();
      // Termo de imagem: tabela opcional (consentimentos_imagem). Se ainda nao existir no
      // banco, o carregamento principal nao pode quebrar por causa disso.
      (async () => {
        try {
          const rows = await sbSelect(token, "consentimentos_imagem", "select=*");
          setConsImagem(rows.map(mapConsImagem));
        } catch (e) { console.warn("[termo de imagem]", e.message); }
      })();
      // Aceites (codigo de conduta e espelho mensal): tabela opcional (aceites).
      // Enquanto nao existir no banco, o app segue funcionando sem trilha de aceite.
      (async () => {
        try {
          const rows = await sbSelect(token, "aceites", "select=*");
          setAceites(rows.map(mapAceite));
        } catch (e) { console.warn("[aceites]", e.message); }
      })();
      // Correcoes de ponto: tabela opcional (ajustes_ponto). Sem ela o app roda
      // igual, so que sem o caminho de correcao.
      (async () => {
        try {
          const rows = await sbSelect(token, "ajustes_ponto", "select=*&order=criado_em.desc");
          setAjustes(rows.map(mapAjuste));
        } catch (e) { console.warn("[ajustes de ponto]", e.message); }
      })();
      // Compras do colaborador: tabela opcional (compras_colaborador). Sem ela a tela
      // de compras avisa que ainda nao esta ligada e a folha segue como sempre foi.
      (async () => {
        try {
          const rows = await sbSelect(token, "compras_colaborador", "select=*&order=criado_em.desc");
          setCompras(rows.map(mapCompra));
          setComprasNoBanco(true);
        } catch (e) { console.warn("[compras]", e.message); setComprasNoBanco(false); }
      })();
      // Cadastro completo (colaborador_cadastro e tabelas irmas). Cada colaborador so recebe as
      // proprias linhas (RLS); o gestor recebe todas. Sem a migracao o app segue como sempre.
      (async () => {
        try {
          const rows = await sbSelect(token, "colaborador_cadastro", "select=*");
          setCadastros(rows.map(mapCadastro));
          setCadastroNoBanco(true);
        } catch (e) { console.warn("[cadastro]", e.message); setCadastroNoBanco(false); return; }
        const outras = [["salario_historico", setSalHist, mapSalHist, "&order=vigencia.desc"], ["vale_transporte_linhas", setVtLinhas, mapVtLinha, ""],
          ["dependentes", setDependentes, mapDependente, ""], ["esocial_registros", setEsocialRegs, mapEsocialReg, "&order=data_fato.desc"]];
        for (const [tab, setar, mapa, ordem] of outras) {
          try { const rows = await sbSelect(token, tab, "select=*" + ordem); setar(rows.map(mapa)); }
          catch (e) { console.warn("[cadastro/" + tab + "]", e.message); }
        }
      })();
      // Combinados das reunioes: tabela opcional (combinados). Sem ela o app
      // volta pro caderno local do aparelho, que foi como a primeira versao saiu.
      (async () => {
        try {
          setAcoes(await combinadosBaixar(token));
          setAcoesNoBanco(true);
        } catch (e) {
          console.warn("[combinados]", e.message);
          setAcoes(acoesLer(perfil.id));
          setAcoesNoBanco(false);
        }
      })();
      // Link da sala de videochamada: tabela opcional (config_time). O gestor
      // grava uma vez e o time inteiro passa a ver o mesmo link.
      (async () => {
        try {
          const cfg = await configBaixar(token);
          const temSala = !!cfg.sala_video || SALAS_RITUAIS.filter((k) => cfg[chaveSalaNoBanco(k)]).length > 0;
          if (temSala) {
            const mapa = { geral: cfg.sala_video || "" };
            SALAS_RITUAIS.forEach((k) => { mapa[k] = cfg[chaveSalaNoBanco(k)] || ""; });
            setSalas(salasGravar(mapa));
          }
          if (cfg.sala_semente) setSemente(String(cfg.sala_semente));
        } catch (e) { console.warn("[config do time]", e.message); }
      })();
      // Mural, elogios, motivadores e anjo: tabelas opcionais tambem. Cada uma
      // cai sozinha pro aparelho se nao existir - uma nao derruba as outras.
      (async () => {
        try {
          mudarRit({ conquistas: await conquistasBaixar(token), conquistasNoBanco: true });
        } catch (e) {
          console.warn("[conquistas]", e.message);
          mudarRit({ conquistas: conquistasLer(perfil.id), conquistasNoBanco: false });
        }
      })();
      (async () => {
        try {
          mudarRit({ elogios: await elogiosBaixar(token), elogiosNoBanco: true });
        } catch (e) {
          console.warn("[elogios]", e.message);
          mudarRit({ elogios: elogiosLer(perfil.id), elogiosNoBanco: false });
        }
      })();
      (async () => {
        try {
          mudarRit({ motivadores: await motivadoresBaixar(token), motivaNoBanco: true });
        } catch (e) { console.warn("[motivadores]", e.message); }
      })();
      // O par do anjo vem numa consulta separada: a policy so devolve a linha
      // de quem esta perguntando, entao ninguem baixa a lista dos outros.
      (async () => {
        try {
          const rodada = await anjoRodadaAtual(token, dataISO(new Date()));
          if (!rodada) { mudarRit({ anjo: null, anjoNoBanco: true }); return; }
          const protegido = await anjoProtegidoDaRodada(token, rodada.id);
          mudarRit({ anjo: { inicio: rodada.inicio, fim: rodada.fim, protegido }, anjoNoBanco: true });
        } catch (e) {
          console.warn("[anjo]", e.message);
          mudarRit({ anjo: anjoLer(perfil.id), anjoNoBanco: false });
        }
      })();
      // Atas das reunioes: tabela opcional (atas). Sem ela a ata do dia fica
      // no aparelho de quem encerrou a reuniao, e a tela avisa isso.
      (async () => {
        try {
          mudarRit({ atas: await atasBaixar(token), atasNoBanco: true });
        } catch (e) {
          console.warn("[atas]", e.message);
          mudarRit({ atas: atasLer(perfil.id), atasNoBanco: false });
        }
      })();
      // As tres perguntas: tabela opcional (respostas). Sem ela cada pessoa ve
      // somente a propria resposta, guardada no proprio aparelho.
      (async () => {
        try {
          mudarRit({ respostas: await respostasBaixar(token), respostasNoBanco: true });
        } catch (e) {
          console.warn("[respostas]", e.message);
          mudarRit({ respostas: [], respostasNoBanco: false });
        }
      })();
      // Recrutamento e documentos: tabelas opcionais (candidatos, documentos_rh).
      // Sem elas o painel mostra o aviso com o SQL, e o resto do app nao sente.
      (async () => {
        try {
          const rows = await sbSelect(token, "candidatos", "select=*&order=criado_em.desc");
          setCandidatos(rows.map(mapCandidato));
        } catch (e) { console.warn("[candidatos]", e.message); }
      })();
      (async () => {
        try {
          const rows = await sbSelect(token, "documentos_rh", "select=*&order=criado_em.desc");
          setDocumentosRH(rows.map(mapDocumento));
        } catch (e) { console.warn("[documentos rh]", e.message); }
      })();
    } catch (e) {
      setErroDados(mensagemAmigavel(e, "ao carregar seus dados"));
    }
  };

  const concluirConvite = async (conv, senha) => {
    // 1) cria a conta (ou reaproveita se já existir e a senha bater)
    let token, uid, refresh = null;   // refresh fica so na memoria: convite nao tem caixa de "manter conectado"
    try {
      const cad = await sbSignUp(conv.email, senha);
      token = cad.access_token; uid = cad.user?.id; refresh = cad.refresh_token || null;
    } catch (e) {
      if (!/already|registered|exists/i.test(e.message)) throw e; // conta já existe → tenta logar com a senha informada
    }
    if (!token) {
      try { const lg = await sbLogin(conv.email, senha); token = lg.access_token; uid = lg.user.id; refresh = lg.refresh_token || null; }
      catch (e) {
        if (/confirm/i.test(e.message)) throw new Error("Conta criada, mas o projeto exige confirmação de e-mail. Confirme pelo link enviado ao seu e-mail e abra este convite de novo pra concluir.");
        throw e;
      }
    }
    // 2) resgata o convite (function SECURITY DEFINER valida, aplica nome/cargo/tipo e marca usado=true, tudo atômico)
    await sbRpc(token, "resgatar_convite", { p_token: conv.token });
    // 3) entra no app como um login normal
    const [perfis, consents] = await Promise.all([
      sbSelect(token, "usuarios", `select=*&id=eq.${uid}`),
      sbSelect(token, "consentimentos_lgpd", `select=*&usuario_id=eq.${uid}`),
    ]);
    const perfil = mapUser(perfis[0], consents[0]?.aceito);
    setSessao({ token, uid, refresh, lembrar: false });
    setUser(perfil);
    await carregarDados(token, perfil);
    try { window.history.replaceState({}, "", window.location.pathname); } catch {}
    setTela("ponto");
  };

  /* ---------- CRUD de colaboradores e convites (gestor) ---------- */
  const criarConvite = async (dados) => {
    const nome = limparTexto(dados.nome, LIMITES.nome);
    const email = limparTexto(dados.email, LIMITES.email).toLowerCase();
    const cargo = limparTexto(dados.cargo, LIMITES.cargo);
    const telefone = telefoneWhats(dados.telefone);
    if (nome.length < 2) throw new Error("Informe o nome completo do colaborador.");
    if (!emailValido(email)) throw new Error("E-mail inválido.");
    if (!dataValida(dados.dataAdmissao)) throw new Error("Data de admissão inválida.");
    if (!["colaborador", "gestor"].includes(dados.tipo)) throw new Error("Tipo de acesso inválido.");
    dados = { ...dados, nome, email, cargo, telefone };
    if (demo) {
      const c = { id: Date.now(), token: crypto.randomUUID(), ...dados, dataAdmissao: dados.dataAdmissao, usado: false, expiraEm: iso(d(7)) };
      setConvites(cs => [c, ...cs]); return c;
    }
    /* A coluna telefone e opcional: em banco que ainda nao rodou o ALTER o insert
       volta 400 falando dela. Nesse caso grava o convite sem o numero em vez de
       deixar o gestor sem conseguir convidar ninguem. */
    const baseConvite = { nome, email, cargo: cargo || null, tipo: dados.tipo, data_admissao: dados.dataAdmissao, criado_por: user.id };
    let row;
    try { [row] = await sbInsert(sessao.token, "convites", [{ ...baseConvite, telefone: telefone || null }]); }
    catch (e) { if (!/telefone/i.test(e && e.message ? e.message : "")) throw e; [row] = await sbInsert(sessao.token, "convites", [baseConvite]); }
    const c = mapConvite(row);
    setConvites(cs => [c, ...cs]);
    try {
      await auditar("convite_criado", `${user.nome} criou convite ${c.tipo === "gestor" ? "de GESTOR (acesso total)" : "de colaborador"} pra ${nome} <${email}> · admissão ${fmtData(dados.dataAdmissao)} · expira ${fmtData(c.expiraEm)}`);
    } catch (e) { setErroDados(`Convite criado, mas a trilha de auditoria falhou (${mensagemAmigavel(e)}).`); }
    return c;
  };

  const salvarUsuario = async (id, patch) => {
    if (!uuidValido(id) && !demo) throw new Error("Identificador de usuário inválido.");
    const p = { ...patch };
    if (p.nome !== undefined) { p.nome = limparTexto(p.nome, LIMITES.nome); if (p.nome.length < 2) throw new Error("Nome inválido."); }
    if (p.cargo !== undefined) p.cargo = limparTexto(p.cargo, LIMITES.cargo) || null;
    if (p.tipo !== undefined && !["colaborador", "gestor"].includes(p.tipo)) throw new Error("Tipo de acesso inválido.");
    if (p.data_admissao !== undefined && !dataValida(p.data_admissao)) throw new Error("Data de admissão inválida.");
    for (const campo of ["salario_bruto", "vale_transporte_valor_mensal"]) {
      if (p[campo] !== undefined) { const n = numeroValido(p[campo]); if (n === null) throw new Error("Valor monetário inválido."); p[campo] = n; }
    }
    if (p.dependentes_irrf !== undefined) { const n = numeroValido(p.dependentes_irrf, { min: 0, max: 20 }); if (n === null) throw new Error("Número de dependentes inválido."); p.dependentes_irrf = Math.floor(n); }
    patch = p;
    // Trilha ANTES → DEPOIS: sem isso, a auditoria dizia só "campo salário alterado",
    // sem permitir saber se foi de 3.000 pra 3.500 ou pra 30.000.
    const antes = usuarios.find(u => u.id === id) || {};
    const rotulos = { nome: "nome", cargo: "cargo", tipo: "papel de acesso", data_admissao: "admissão",
      salario_bruto: "salário bruto", vale_transporte_ativo: "VT ativo", vale_transporte_valor_mensal: "valor do VT",
      dependentes_irrf: "dependentes IRRF", ativo: "situação" };
    const atual = { nome: antes.nome, cargo: antes.cargo, tipo: antes.papel, data_admissao: (antes.admissao || "").slice(0, 10),
      salario_bruto: antes.salario, vale_transporte_ativo: antes.vtAtivo, vale_transporte_valor_mensal: antes.vtValor,
      dependentes_irrf: antes.dependentes, ativo: antes.ativo };
    const fmtVal = (k, v) => v === undefined || v === null || v === "" ? "(vazio)"
      : /salario|valor_mensal/.test(k) ? brl(v) : typeof v === "boolean" ? (v ? "sim" : "não") : String(v);
    const mudancas = Object.keys(patch)
      .filter(k => String(atual[k] ?? "") !== String(patch[k] ?? ""))
      .map(k => `${rotulos[k] || k}: ${fmtVal(k, atual[k])} → ${fmtVal(k, patch[k])}`);

    if (!demo) await sbUpdate(sessao.token, "usuarios", `id=eq.${id}`, patch);
    setUsuarios(us => us.map(u => u.id === id ? { ...u, nome: patch.nome ?? u.nome, cargo: patch.cargo ?? u.cargo, papel: patch.tipo ?? u.papel, ativo: patch.ativo ?? u.ativo, admissao: patch.data_admissao ?? u.admissao, salario: patch.salario_bruto ?? u.salario, vtAtivo: patch.vale_transporte_ativo ?? u.vtAtivo, vtValor: patch.vale_transporte_valor_mensal ?? u.vtValor, dependentes: patch.dependentes_irrf ?? u.dependentes } : u));
    if (mudancas.length) {
      const sensiveis = ["salario_bruto", "tipo", "ativo", "data_admissao", "vale_transporte_valor_mensal", "dependentes_irrf"];
      const critica = Object.keys(patch).some(k => sensiveis.includes(k));
      const texto = `Cadastro de ${antes.nome || id} alterado por ${user.nome} — ${mudancas.join(" · ")}`;
      if (critica) { try { await auditar("cadastro_alterado", texto); } catch (e) { setErroDados(`Alteração salva, mas a trilha de auditoria falhou (${mensagemAmigavel(e)}) — avise o gestor.`); } }
      else log("equipe", texto);
    }
  };

  const entrarDemo = (u) => {
    setDemo(true);
    setUsuarios(USUARIOS_SEED);
    setRegistros(REGISTROS_SEED);
    setAjustes(AJUSTES_SEED);
    setFaltas(FALTAS_SEED.map((f, i) => ({ id: `fd${i}`, ...f, justificada: false })));
    setJustificativas([{ id: 1, userId: "u3", data: iso(d(-2)), texto: "Trânsito parado na Av. Cristiano Machado por acidente.", anexo: null, status: "pendente" }]);
    setAtestados([]); setFerias([]); setLocais([]); setFolgas([]); setSaidasPend([]);
    setFolhasPg(FOLHAS_PG_SEED); setAdiantamentos([]); setCompras([]); setComprasNoBanco(false); setCadastros([]); setSalHist([]); setVtLinhas([]); setDependentes([]); setEsocialRegs([]); setCadastroNoBanco(false); setGuias([]); setCredenciais([]);
    setConsImagem(CONS_IMAGEM_SEED); setAceites(ACEITES_SEED);
    setRankingUsuarios(USUARIOS_SEED.map(u => { const gg = calcularGamificacao(u.id, REGISTROS_SEED, FALTAS_SEED.map((f, i) => ({ id: i, ...f, justificada: false }))); return { id: u.id, nome: u.nome, papel: u.papel, pontos: gg.total, streak: gg.streak }; }));
    const fdsDemo = [{ data: "2026-01-01", nome: "Confraternização Universal" }, { data: "2026-09-07", nome: "Independência do Brasil" }, { data: "2026-12-25", nome: "Natal" }];
    setFeriadosGlobal(fdsDemo); setFeriados(fdsDemo);
    setLogs([{ ts: iso(new Date()), userId: "sistema", acao: "boot", detalhe: "Modo demonstração (dados locais, nada é persistido)" }]);
    setUser(u); setTela(telaInicial());
  };

  const sair = () => {
    esquecerSessao();   // sair e sair de verdade: o aparelho nao guarda mais nada
    setUser(null); setSessao(null); setDemo(false);
    setAcoes([]); setAcoesNoBanco(false); setRit(ritVazio());
    setUsuarios([]); setRegistros([]); setAjustes([]); setFaltas([]); setJustificativas([]); setAtestados([]); setFerias([]); setLogs([]);
    setFluxoPonto(null); setComprovante(null);
  };

  /* ---------- sincronização pós-batida: gamificação + prêmio ---------- */
  const sincronizarDerivados = async (uid, regs, flts) => {
    if (demo || !sessao) return;
    try {
      const g = calcularGamificacao(uid, regs, flts);
      await sbUpsert(sessao.token, "gamificacao_estado",
        [{ usuario_id: uid, pontos_total: g.total, streak_atual: g.streak, streak_recorde: g.melhorStreak, atualizado_em: iso(new Date()) }], "usuario_id");
      const conquistadas = calcularBadges(g).filter(b => b.conquistada).map(b => ({ usuario_id: uid, badge_id: b.id }));
      if (conquistadas.length) await sbUpsert(sessao.token, "badges_conquistadas", conquistadas, "usuario_id,badge_id", true);
      const e = elegibilidadePremio(uid, regs, flts);
      const mesRef = hojeStr().slice(0, 8) + "01";
      const motivo = e.elegivel ? null : e.medidores.filter(m => m.estourou).map(m => `${m.label}: ${m.valor}${m.unidade}`).join("; ");
      const linha = { usuario_id: uid, mes_referencia: mesRef, elegivel: e.elegivel, minutos_atraso_mes: e.atrasoMin, faltas_injustificadas_mes: e.faltasInj, motivo_perda: motivo, atualizado_em: iso(new Date()) };
      const existente = await sbSelect(sessao.token, "premio_performance", `select=id&usuario_id=eq.${uid}&mes_referencia=eq.${mesRef}`);
      if (existente.length) await sbUpdate(sessao.token, "premio_performance", `id=eq.${existente[0].id}`, linha);
      else await sbInsert(sessao.token, "premio_performance", [linha]);
    } catch (e) { console.warn("[sync derivados]", e.message); }
  };

  /* ---------- fluxo de batida ---------- */
  const iniciarBatida = async () => {
    if (!user.consentimentoLGPD) { setTela("lgpd"); setBloqueioGeo({ motivo: "lgpd", msg: "Antes da primeira batida é necessário aceitar o Termo de Consentimento LGPD. Você foi levado pra aba 🔐 LGPD." }); return; }
    setBloqueioGeo(null);
    setFluxoPonto("geo");
    const ativos = locais.filter(l => l.ativo);
    const g = await obterLocalizacao();

    // --- Sem posição ---
    if (g.lat == null) {
      const info = GEO_MOTIVOS[g.motivo] || GEO_MOTIVOS.indisponivel;
      setGeo({ lat: null, lng: null, erro: info.titulo, motivo: g.motivo });
      if (ativos.length === 0) {
        // Não há cerca configurada: a localização é opcional — segue e registra o porquê
        setFluxoPonto("biometria");
        return;
      }
      // Há cerca configurada: não dá pra confirmar o local. Explica, oferece nova tentativa
      // e (sem travar o trabalhador) permite registrar com justificativa, sinalizado ao gestor.
      setBloqueioGeo({ motivo: g.motivo, titulo: info.titulo, msg: info.msg, comoResolver: info.comoResolver, permiteDispensa: true });
      setFluxoPonto(null);
      log("batida_bloqueada", `Sem localização (${g.motivo}) com cerca configurada`);
      return;
    }

    // --- Com posição ---
    if (ativos.length === 0) { setGeo({ ...g, status: "sem_geofence" }); setFluxoPonto("biometria"); return; }
    const dists = ativos.map(l => ({ l, d: haversineM(g.lat, g.lng, l.latitude, l.longitude) })).sort((a, b) => a.d - b.d);
    const maisPerto = dists[0];
    if (maisPerto.d <= maisPerto.l.raio + (g.precisao || 0) * 0.5) { // tolera metade da margem de erro do GPS
      setGeo({ ...g, local: maisPerto.l.nome, dist: Math.round(maisPerto.d), raio: maisPerto.l.raio, status: "ok_dentro_raio" });
      setFluxoPonto("biometria");
    } else {
      setBloqueioGeo({
        motivo: "fora_do_raio", titulo: "Fora da área de trabalho",
        msg: `Você está a ${Math.round(maisPerto.d)} metros de "${maisPerto.l.nome}" — o máximo permitido é ${maisPerto.l.raio} metros (margem do GPS: ±${g.precisao || "?"} m).`,
        comoResolver: "Aproxime-se do local de trabalho e toque em 'Tentar de novo'. Se você já está no local, o GPS pode estar impreciso dentro do prédio — chegue perto de uma janela e tente outra vez.",
        permiteDispensa: false,
      });
      setFluxoPonto(null);
      log("batida_bloqueada", `Fora do raio: ${Math.round(maisPerto.d)}m de "${maisPerto.l.nome}" (raio ${maisPerto.l.raio}m)`);
    }
  };

  // Saída controlada: colaborador presente cujo GPS falhou não pode ficar impedido de bater ponto.
  // Registra com justificativa obrigatória e sinaliza pro gestor.
  const registrarSemLocalizacao = (justificativa) => {
    const just = limparTexto(justificativa, LIMITES.obs);
    if (just.length < 5) throw new Error("Descreva em poucas palavras por que não foi possível obter a localização (mínimo 5 caracteres).");
    setGeo(g => ({ ...(g || {}), lat: null, lng: null, status: "dispensado_por_falha", justificativa: just }));
    setBloqueioGeo(null);
    setFluxoPonto("biometria");
  };


  /* ---------- locais de trabalho (gestor) ---------- */
  const criarLocal = (nome, raio) => new Promise((resolve, reject) => {
    const nomeLimpo = limparTexto(nome, LIMITES.nome);
    if (nomeLimpo.length < 2) return reject(new Error("Dê um nome ao local (mínimo 2 caracteres)."));
    const raioNum = numeroValido(raio, { min: 10, max: 5000 });
    if (raioNum === null) return reject(new Error("Raio inválido — use um valor entre 10 e 5000 metros."));
    if (!navigator.geolocation) return reject(new Error("Sem suporte a geolocalização neste navegador."));
    navigator.geolocation.getCurrentPosition(async (p) => {
      try {
        const linha = { nome: nomeLimpo, latitude: +p.coords.latitude.toFixed(6), longitude: +p.coords.longitude.toFixed(6), raio_metros: Math.round(raioNum), ativo: true, criado_por: user.id };
        if (demo) {
          setLocais(ls => [...ls, { id: Date.now(), ...linha, raio: linha.raio_metros }]);
        } else {
          const [row] = await sbInsert(sessao.token, "locais_trabalho", [linha]);
          setLocais(ls => [...ls, mapLocal(row)]);
        }
        auditar("local_criado", `${user.nome} criou o local "${linha.nome}" — raio ${linha.raio_metros}m, coordenadas ${linha.latitude},${linha.longitude} (±${Math.round(p.coords.accuracy)}m na captura)`).catch(e => console.warn("[auditoria local]", e.message));
        resolve(Math.round(p.coords.accuracy));
      } catch (e) { reject(e); }
    }, () => reject(new Error("Não foi possível obter sua posição. Confira se a localização do aparelho está ligada e permitida para este app e tente de novo.")), { enableHighAccuracy: true, timeout: 10000 });
  });

  const desativarLocal = async (id) => {
    try {
      if (!demo) await sbUpdate(sessao.token, "locais_trabalho", `id=eq.${id}`, { ativo: false }); // update em vez de delete: preserva histórico
      setLocais(ls => ls.map(l => l.id === id ? { ...l, ativo: false } : l));
      const loc = locais.find(l => l.id === id);
      auditar("local_desativado", `${user.nome} desativou o local "${loc?.nome || id}" (raio ${loc?.raio || "?"}m) — batidas deixam de exigir esse perímetro`).catch(e => console.warn("[auditoria local]", e.message));
    } catch (e) { avisar(mensagemAmigavel(e, "ao desativar o local")); }
  };

  // verificacao: { ok: true, metodo: "webauthn" } | { ok: false, metodo: "sem_verificacao", motivo }
  const concluirBatida = async (verificacao) => {
    const v = verificacao && typeof verificacao === "object" ? verificacao : { ok: false, metodo: "sem_verificacao", motivo: "nao_informado" };
    const doDia = agruparPorDia(registros, user.id)[new Date().toLocaleDateString("pt-BR")] || [];
    const tipo = doDia.length % 2 === 0 ? "entrada" : "saida";
    setSalvando(true);
    try {
      let reg;
      if (demo) {
        const nsr = registros.reduce((m, r) => Math.max(m, r.nsr), 0) + 1;
        reg = { nsr, userId: user.id, tipo, ts: iso(new Date()), lat: geo?.lat, lng: geo?.lng, foto: null, facialOk: v.ok, metodo: v.metodo, geoStatus: geo?.status };
        reg.hashSha256 = await hashMarcacao(reg, ultimoHashMarcacao.current);
        ultimoHashMarcacao.current = reg.hashSha256;
      } else {
        // ts NÃO é enviado no caminho ONLINE de propósito: quem carimba a hora é o banco
        // (default now()) — o relógio do aparelho é falsificável.
        const clienteUuid = crypto.randomUUID();
        const payload = {
          cliente_uuid: clienteUuid, usuario_id: user.id, tipo, lat: geo?.lat ?? null, lng: geo?.lng ?? null,
          precisao_m: geo?.precisao ?? null, facial_ok: v.ok, metodo_verificacao: v.metodo, coletor: "02", offline: false,
          geo_status: geo?.status || (geo?.lat != null ? "ok_dentro_raio" : (geo?.motivo || "indisponivel")),
          geo_justificativa: geo?.justificativa || null,
        };
        let row = null;
        try {
          if (!navigator.onLine) throw new TypeError("Sem conexão"); // atalho: nem tenta se o SO diz que está offline
          [row] = await sbInsert(sessao.token, "marcacoes", payload && [payload]);
        } catch (eEnvio) {
          if (!ehFalhaDeRede(eEnvio)) throw eEnvio; // erro de regra/permissão continua sendo erro de verdade
          // ---- SEM REDE: a batida entra na fila com a hora do APARELHO e a marca offline ----
          const tsLocal = iso(new Date());
          await enfileirar({ ...payload, ts: tsLocal, offline: true, cliente_uuid: clienteUuid, criadoEm: tsLocal, tentativas: 0, ultimoErro: null });
          setFila(await lerFila());
          // Registra background sync para envio automático quando a rede voltar (mesmo com app fechado)
          if ('serviceWorker' in navigator && 'sync' in (await navigator.serviceWorker.ready)) {
            navigator.serviceWorker.ready.then(reg => reg.sync.register('ponto-renovar-sync')).catch(() => { /* Background Sync não suportado */ });
          }
          const regPend = { nsr: null, pendente: true, clienteUuid, userId: user.id, tipo, ts: tsLocal, lat: geo?.lat, lng: geo?.lng, facialOk: v.ok, metodo: v.metodo, offline: true };
          regPend.hashSha256 = await hashMarcacao(regPend, ultimoHashMarcacao.current);
          ultimoHashMarcacao.current = regPend.hashSha256;
          setRegistros(rs => [...rs, regPend]);
          setLembrete(null);
          setComprovante(regPend);
          setFluxoPonto("comprovante");
          log("batida", `Batida ${tipo} registrada SEM REDE (na fila, será enviada automaticamente) · ${tsLocal}`);
          setSalvando(false);
          return;
        }
        reg = { ...mapMarc(row), metodo: v.metodo };
        reg.hashSha256 = await hashMarcacao(reg, ultimoHashMarcacao.current);
        ultimoHashMarcacao.current = reg.hashSha256;
        // Divergência entre relógio do aparelho e do servidor: registra na auditoria (não bloqueia).
        const desvioSeg = Math.round(Math.abs(new Date(row.ts).getTime() - Date.now()) / 1000);
        if (desvioSeg > 120) {
          console.warn("[relógio] desvio de", desvioSeg, "s entre aparelho e servidor");
          auditar("relogio_divergente", `Relógio do aparelho difere ${desvioSeg}s do servidor na batida NSR ${row.nsr} (o horário gravado é o do servidor)`).catch(() => {});
        }
        // atualiza o último uso da credencial (telemetria, não bloqueia a batida)
        if (v.ok && v.credentialId) {
          const cred = credenciais.find(c => c.credentialId === v.credentialId);
          if (cred) sbUpdate(sessao.token, "credenciais_biometricas", `id=eq.${cred.id}`, { ultimo_uso: iso(new Date()), contador: v.contador || 0 }).catch(e => console.warn("[cred ultimo_uso]", e.message));
        }
      }
      const novos = [...registros, reg];
      setRegistros(novos);
      if (geo?.status === "dispensado_por_falha") {
        auditar("batida_sem_localizacao", `Batida ${tipo} registrada SEM localização (${geo?.motivo || "falha de GPS"}) · justificativa do colaborador: ${geo.justificativa}`).catch(() => {});
      }
      log("batida", `NSR ${reg.nsr} · ${tipo} · geo ${geo?.lat ?? "—"},${geo?.lng ?? "—"}${geo?.status === "dispensado_por_falha" ? " (SEM localização — justificada)" : ""} · identidade: ${v.metodo === "webauthn_servidor" ? "biometria validada no servidor (WebAuthn, assinatura conferida)" : v.metodo === "webauthn_local" ? "biometria conferida localmente (demo)" : `SEM verificação biométrica (${v.motivo || "n/d"})`}`);
      if (!demo && tipo === "entrada") {
        const pontual = entradaPontual(new Date(reg.ts));
        if (pontual) {
          const g = calcularGamificacao(user.id, novos, faltas);
          const pts = GAME.ptsDiaPontual + (g.streak >= 3 ? GAME.ptsBonusStreak : 0) + (GAME.marcosStreak[g.streak] || 0);
          sbInsert(sessao.token, "gamificacao_extrato", [{ usuario_id: user.id, data: hojeStr(), pontos: pts, motivo: `Entrada pontual${g.streak >= 3 ? ` · streak ${g.streak} dias` : ""}${GAME.marcosStreak[g.streak] ? " · marco batido" : ""}` }]).catch(e => console.warn("[gamificacao_extrato]", e.message));
        }
      }
      sincronizarDerivados(user.id, novos, faltas);
      setLembrete(null); // a batida resolve o lembrete pendente
      setComprovante(reg);
      setFluxoPonto("comprovante");
    } catch (e) {
      avisar(mensagemAmigavel(e, "ao registrar a batida"));
      setFluxoPonto(null);
    } finally { setSalvando(false); }
  };

  /* ---------- justificativas / atestados / férias ---------- */
  const enviarJustificativa = async (texto, arquivo) => {
    if (demo) {
      setJustificativas(j => [{ id: Date.now(), userId: user.id, data: iso(new Date()), texto, anexo: arquivo ? { nome: arquivo.name } : null, status: "pendente" }, ...j]);
    } else {
      const path = arquivo ? await sbUpload(sessao.token, user.id, arquivo) : null; // upload real no bucket "anexos"
      const [row] = await sbInsert(sessao.token, "justificativas", [{ usuario_id: user.id, data: hojeStr(), tipo: "atraso", descricao: limparTexto(texto, LIMITES.texto), anexo_url: path }]);
      setJustificativas(j => [mapJust(row), ...j]);
    }
    log("justificativa", "Nova justificativa de atraso enviada" + (arquivo ? " (com anexo no Storage)" : ""));
  };

  const enviarAtestado = async (arquivo, obs, preview) => {
    if (demo) {
      setAtestados(a => [{ id: Date.now(), userId: user.id, data: iso(new Date()), nome: arquivo.name, preview, obs, status: "pendente" }, ...a]);
    } else {
      const path = await sbUpload(sessao.token, user.id, arquivo); // upload real no bucket "anexos"
      const [row] = await sbInsert(sessao.token, "atestados", [{ usuario_id: user.id, data_inicio: hojeStr(), data_fim: hojeStr(), cid: limparTexto(obs, LIMITES.obs) || null, anexo_url: path }]);
      setAtestados(a => [{ ...mapAte(row), preview }, ...a]);
    }
    log("atestado", `Atestado enviado: ${arquivo.name}`);
  };

  const agendarFerias = (inicio, dias) => {
    const adm = dataLocal(user.admissao);
    const agora = new Date();
    const liberaAquisitivo = addMeses(adm, 12);
    if (agora < liberaAquisitivo) return { ok: false, msg: `Você completa 12 meses de empresa em ${fmtData(liberaAquisitivo)}. Agendamento liberado a partir dessa data (CLT art. 130: período aquisitivo).` };
    const ini = new Date(inicio + "T00:00:00");
    const minInicio = addMeses(agora, 5); // 5 meses contados DIA a DIA a partir de hoje
    if (ini < minInicio) {
      const diasFaltando = Math.ceil((minInicio - ini) / 86400000);
      return { ok: false, msg: `Antecedência mínima de 5 meses: a data mais próxima que você pode solicitar é ${fmtData(minInicio)} (a escolhida está ${diasFaltando} dia(s) antes). Contexto: o mínimo legal de aviso é 30 dias (CLT art. 135), mas a política interna da Renovar Tech é mais restritiva e prevalece.` };
    }
    // ---- CLT art. 134 §1º: fracionamento (bloqueio duro) ----
    const nDias = Math.floor(+dias);
    if (!Number.isFinite(nDias) || nDias < 1) return { ok: false, msg: "Informe quantos dias de férias você quer tirar." };
    const aq = periodoAquisitivo(user.admissao, inicio);
    const doCiclo = ferias.filter(f => f.userId === user.id && f.status !== "rejeitado" && f.status !== "rejeitada"
      && (() => { const p = periodoAquisitivo(user.admissao, f.inicio); return p.ciclo === aq.ciclo; })());
    const vf = validarFracionamento(doCiclo.map(f => +f.dias), nDias, doCiclo.reduce((s, f) => s + (+f.dias || 0), 0));
    if (!vf.ok) return { ok: false, msg: vf.msg };

    (async () => {
      try {
        if (demo) {
          setFerias(x => [{ id: Date.now(), userId: user.id, inicio, dias: +dias, status: "pendente" }, ...x]);
        } else {
          const fim = new Date(ini); fim.setDate(fim.getDate() + (+dias) - 1);
          const [row] = await sbInsert(sessao.token, "ferias", [{ usuario_id: user.id, data_inicio: inicio, data_fim: dataISO(fim), dias: +dias }]);
          setFerias(x => [mapFer(row), ...x]);
        }
        log("ferias", `Solicitação: ${dias} dias a partir de ${fmtData(ini)}`);
      } catch (e) { avisar(mensagemAmigavel(e, "ao solicitar férias")); }
    })();
    const inicioDt = dataLocal(inicio);
    const avisoInicio = [5, 6, 0].includes(inicioDt.getDay())
      ? " ⚠️ A CLT (art. 134 §3º) proíbe iniciar férias nos 2 dias que antecedem feriado ou repouso semanal — a data escolhida cai numa sexta/sábado/domingo. Combine com o gestor antes de aprovar."
      : "";
    return { ok: true, msg: `Solicitação enviada pra aprovação do gestor (período ${doCiclo.length + 1} de até ${FRAC.maxPeriodos} neste ciclo aquisitivo).${vf.aviso ? " " + vf.aviso : ""} Lembrete: o aviso legal mínimo ao empregador é de 30 dias (CLT art. 135); a regra interna de 5 meses é mais restritiva e prevalece.${avisoInicio}` };
  };

  /* ---------- saída automática: confirmar / corrigir ---------- */
  const confirmarSaida = async (id) => {
    const pend = saidasPend.find(x => x.id === id);
    if (!demo) await sbUpdate(sessao.token, "registros_ponto", `id=eq.${id}`, { saida_confirmada: true }); // erro sobe pro banner tratar
    setSaidasPend(sp => sp.map(x => x.id === id ? { ...x, confirmada: true } : x));
    try {
      await auditar("saida_auto", `Saída automática #${id} (${pend ? fmtData(pend.data + "T12:00:00") + " " + pend.saida : ""}) CONFIRMADA pelo colaborador`);
    } catch (eAud) {
      setErroDados(`Confirmação salva, mas o registro na trilha de auditoria falhou (${mensagemAmigavel(eAud)}) — avise o gestor.`);
    }
  };

  const corrigirSaida = async (id, novaSaida, justificativa) => {
    if (!/^\d{2}:\d{2}$/.test(novaSaida)) throw new Error("Informe o horário no formato HH:MM.");
    if (!justificativa || justificativa.trim().length < 5) throw new Error("A justificativa é obrigatória (mínimo 5 caracteres).");
    const pend = saidasPend.find(x => x.id === id);
    const patch = { saida: `${novaSaida}:00`, saida_confirmada: true, editado_manualmente: true, justificativa_edicao: limparTexto(justificativa, LIMITES.obs) };
    if (!demo) await sbUpdate(sessao.token, "registros_ponto", `id=eq.${id}`, patch);
    setSaidasPend(sp => sp.map(x => x.id === id ? { ...x, saida: novaSaida, confirmada: true } : x));
    // aplica o override em memória (espelho/banco); AFD mantém tsOriginal
    if (pend) setRegistros(rs => {
      const copia = rs.map(r => ({ ...r }));
      const saidasDia = copia.filter(x => x.userId === pend.userId && x.tipo === "saida" && dataISO(new Date(x.tsOriginal || x.ts)) === pend.data);
      const ultima = saidasDia[saidasDia.length - 1];
      if (ultima) { ultima.tsOriginal = ultima.tsOriginal || ultima.ts; ultima.ts = `${pend.data}T${novaSaida}:00`; ultima.ajustada = true; }
      return copia;
    });
    try {
      await auditar("saida_auto_corrigida", `Saída automática #${id} (${pend ? fmtData(pend.data + "T12:00:00") : ""}) — horário automático original: ${pend?.saida || "?"} · horário corrigido: ${novaSaida} · justificativa: ${justificativa.trim()}`);
    } catch (eAud) {
      setErroDados(`Correção salva, mas o registro na trilha de auditoria falhou (${mensagemAmigavel(eAud)}) — avise o gestor.`);
    }
  };

  /* ---------- lembretes de batida (enquanto o app estiver aberto) ---------- */
  const pedirPermissaoNotif = async () => {
    try { const p = await Notification.requestPermission(); setNotifStatus(p);
      if (p === "granted") registrarPush(sessao?.token, user?.id, demo); } catch { setNotifStatus("denied"); }
  };
  useEffect(() => {
    if (!user || user.papel === "gestor" && false) return; // lembretes valem pra todos os logados
    const checar = () => {
      const agora = new Date();
      const exp = expedienteDoDia(agora);
      if (exp.jornadaMin === 0) return; // domingo/feriado: sem lembrete
      const chaveDia = dataISO(agora);
      const fired = (lembretesDisparados.current[chaveDia] = lembretesDisparados.current[chaveDia] || new Set());
      const doDia = registros.filter(r => r.userId === user.id && new Date(r.ts).toLocaleDateString("pt-BR") === agora.toLocaleDateString("pt-BR"));
      const total = doDia.length;
      const h = agora.getHours(), dow = agora.getDay();
      const disparar = (id, titulo, corpo) => {
        if (fired.has(id)) return;
        fired.add(id);
        setLembrete({ id, titulo, corpo });
        if (notifStatus === "granted") notificarAparelho(titulo, corpo, id + "-" + chaveDia);
      };
      const abre = Math.floor(exp.entradaMin / 60); // 9h em dia de semana, 8h no sábado (desde 02/10/2026)
      if (h === abre && total === 0) disparar("ent8", "⏰ Hora de bater o ponto", `Seu expediente começou às ${abre}:00 — registre sua entrada.`);
      if (h === abre + 1 && total === 0) disparar("ent9", "⏰ Entrada ainda não registrada", `Já passa das ${abre + 1}:00 e sua entrada de hoje não foi registrada.`);
      if (dow >= 1 && dow <= 5) { // almoço só seg-sex (sábado é turno único)
        if (h === 12 && total === 1) disparar("alm12", "🍽 Saída pro almoço", "Lembre de registrar a saída pro intervalo.");
        if (h === 13 && total === 2) disparar("alm13", "🍽 Volta do almoço", "Lembre de registrar o retorno do intervalo.");
      }
    };
    checar();
    const t = setInterval(checar, 60000); // verifica a cada minuto se a batida correspondente já aconteceu
    return () => clearInterval(t);
  }, [user, registros, notifStatus, demo]);
  /* Inscreve o aparelho no push de servidor. Roda no login e quando a
     permissao de aviso muda; se o navegador trocar a inscricao sozinho, a
     proxima abertura do app regrava. */
  useEffect(() => {
    if (!user || demo || notifStatus !== "granted") return;
    registrarPush(sessao?.token, user.id, demo);
  }, [user, sessao, notifStatus, demo]);

  /* ---------- combinados das reunioes ----------
     Com a tabela no banco o combinado vale pro time todo; sem ela cai de
     volta pro aparelho. As duas rotas devolvem a mesma lista pra tela, entao
     nenhuma parte da UI precisa saber onde o dado foi parar. */
  const criarCombinado = async (acao) => {
    if (demo || !acoesNoBanco) {
      const lista = [acao].concat(acoes);
      if (!demo) acoesGravar(user.id, lista);
      setAcoes(lista);
      return;
    }
    const alvo = usuarios.filter((u) => u.nome === acao.dono)[0];
    const salva = await combinadoInserir(sessao.token, user.id, acao, alvo ? alvo.id : null);
    setAcoes((l) => [salva].concat(l));
  };
  const alternarCombinado = async (id) => {
    const alvo = acoes.filter((a) => a.id === id)[0];
    if (!alvo) return;
    const feito = !alvo.feito;
    const feitoEm = feito ? new Date().toISOString() : "";
    if (!demo && acoesNoBanco) await combinadoMarcar(sessao.token, id, feito);
    const lista = acoes.map((a) => (a.id === id ? { ...a, feito, feitoEm } : a));
    if (!demo && !acoesNoBanco) acoesGravar(user.id, lista);
    setAcoes(lista);
  };
  /* Sala de videochamada: o gestor grava e a frase de volta diz, sem enfeite,
     se o time inteiro passou a enxergar ou se ficou so neste aparelho. */
  /* Quem esta na sala agora. Tabela opcional (presenca_chamada): se ela nao
     existir o app so deixa de mostrar a lista, e o botao de entrar continua
     igual. So pergunta em dia de reuniao, para nao bater no banco a toa. */
  useEffect(() => {
    if (demo || !sessao || !sessao.token || !user) return;
    if (!reunioesDoDia(new Date()).length) return;
    let vivo = true;
    let timer = null;
    let avisou = false;
    const puxar = async () => {
      try {
        const lista = await presencaBaixar(sessao.token, dataISO(new Date()));
        if (!vivo) return;
        setPresencas(lista);
        setPresencaNoBanco(true);
      } catch (e) {
        if (!vivo) return;
        if (!avisou) { avisou = true; console.warn("[presenca]", e.message); }
        setPresencaNoBanco(false);
        if (timer) { clearInterval(timer); timer = null; }
      }
    };
    puxar();
    timer = setInterval(puxar, 60000);
    return () => { vivo = false; if (timer) clearInterval(timer); };
  }, [demo, sessao && sessao.token, user && user.id]);

  /* Salas de videochamada. Cada ritual pode ter a sua; o campo geral e a
     reserva de quem nao tem. A frase de volta diz, sem enfeite, se o time
     inteiro passou a enxergar ou se ficou so neste aparelho. */
  const salvarSalas = async (mapa, sementeNova) => {
    const antes = mapa || {};
    const invalidos = Object.keys(antes)
      .filter((k) => String(antes[k] || "").trim() && !salaValida(String(antes[k]).trim()));
    const limpo = salasGravar(antes);
    setSalas(limpo);
    if (invalidos.length) return "Endereço inválido: " + invalidos.length + " campo(s) não foram salvos.";
    if (demo) return "Demonstração: nada é gravado de verdade.";
    try {
      await configGravar(sessao.token, user.id, "sala_video", limpo.geral || "");
      for (const k of SALAS_RITUAIS) {
        await configGravar(sessao.token, user.id, chaveSalaNoBanco(k), limpo[k] || "");
      }
      if (sementeNova) {
        await configGravar(sessao.token, user.id, "sala_semente", sementeNova);
        setSemente(sementeNova);
      }
      return "Salas salvas — o time inteiro passa a ver os mesmos endereços.";
    } catch (e) {
      return "Salvo só neste aparelho. " + mensagemAmigavel(e, "ao gravar no banco");
    }
  };

  /* Entrar na sala: abre a chamada e passa a bater a propria presenca a cada
     quatro minutos enquanto esta aba continuar aberta, no maximo por duas
     horas. Fechou a aba, a batida para, e em oito minutos a pessoa some da
     lista sozinha. Isto e para o time saber quem ja chegou, nunca para virar
     controle de frequencia: o app nao guarda quem faltou na chamada. */
  const entrarNaSala = (ritualId, url) => {
    const abriu = abrirSala(url);
    if (demo || !sessao || !sessao.token || !user) return abriu;
    const diaIso = dataISO(new Date());
    let restam = 30;
    const parar = () => {
      if (batidaSala.current) { clearInterval(batidaSala.current); batidaSala.current = null; }
    };
    const bater = async () => {
      try {
        await presencaBater(sessao.token, user.id, user.nome, diaIso, ritualId);
        setPresencaNoBanco(true);
        setPresencas((lista) => (lista || [])
          .filter((x) => !(String(x.usuarioId) === String(user.id) && x.ritualId === ritualId && x.dia === diaIso))
          .concat([{ usuarioId: user.id, nome: user.nome, ritualId, dia: diaIso, vistoEm: new Date().toISOString() }]));
      } catch (e) {
        console.warn("[presenca]", e.message);
        setPresencaNoBanco(false);
        parar();
        return;
      }
      if (--restam <= 0) parar();
    };
    parar();
    bater();
    batidaSala.current = setInterval(bater, 240000);
    return abriu;
  };

  /* ---------- rituais do time: mural, elogios, motivadores e anjo ----------
     Mesma ideia dos combinados: com a tabela no banco o registro vale pro time
     inteiro; sem ela cai pro aparelho de quem escreveu. Quem chama daqui de
     dentro nao precisa saber a diferenca. */
  const publicarConquista = async (texto, tipo) => {
    const item = conquistaNova(texto, tipo, user.nome, user.id);
    if (demo || !rit.conquistasNoBanco) {
      const lista = [item].concat(rit.conquistas);
      if (!demo) conquistasGravar(user.id, lista);
      mudarRit({ conquistas: lista });
      return;
    }
    const salva = await conquistaInserir(sessao.token, user.id, user.nome, item);
    setRit((r) => ({ ...r, conquistas: [salva].concat(r.conquistas) }));
  };
  const registrarElogio = async (alvo, texto) => {
    const item = elogioNovo(texto, user.nome, user.id, alvo.nome, alvo.id, "circulo");
    if (demo || !rit.elogiosNoBanco) {
      const lista = [item].concat(rit.elogios);
      if (!demo) elogiosGravar(user.id, lista);
      mudarRit({ elogios: lista });
      return;
    }
    const salvo = await elogioInserir(sessao.token, user.id, user.nome, item);
    setRit((r) => ({ ...r, elogios: [salvo].concat(r.elogios) }));
  };
  /* Guardar e compartilhar sao coisas diferentes de proposito: o texto so sobe
     pro banco quando a pessoa aperta o botao que avisa que a lideranca le. */
  const salvarMotivadores = async (fatores, compartilhar) => {
    motivaGravar(user.id, fatores);
    if (!compartilhar) return "Guardado só neste aparelho.";
    if (demo) return "Demonstração: nada é gravado de verdade.";
    try {
      await motivadorGravar(sessao.token, user.id, user.nome, fatores);
      const limpos = (fatores || []).map((x) => String(x || "").trim()).filter(Boolean);
      setRit((r) => ({
        ...r,
        motivaNoBanco: true,
        motivadores: r.motivadores.filter((m) => m.userId !== user.id).concat(
          limpos.length ? [{ userId: user.id, nome: user.nome, fatores: limpos, atualizadoEm: new Date().toISOString() }] : []),
      }));
      return limpos.length ? "Compartilhado com a liderança." : "Compartilhamento desfeito.";
    } catch (e) {
      return "Guardado só neste aparelho: " + mensagemAmigavel(e, "ao gravar no banco");
    }
  };
  /* O gestor abre a rodada; o sorteio acontece aqui e sobe sem devolver a
     lista. Depois o app pergunta de volta so o par de quem esta logado. */
  const sortearAnjoRodada = async (inicio, fim) => {
    if (!inicio || !fim || fim < inicio) return "Confira as datas: o fim não pode ser antes do início.";
    const ativos = usuarios.filter((u) => u && u.ativo !== false);
    if (ativos.length < 2) return "Precisa de pelo menos duas pessoas ativas pra sortear.";
    if (demo || !rit.anjoNoBanco) {
      const pares = sortearAnjos(ativos.map((u) => u.id));
      const meu = pares.filter((p) => p.anjo === user.id)[0];
      const alvo = meu ? ativos.filter((u) => u.id === meu.protegido)[0] : null;
      const dados = { inicio, fim, protegido: alvo ? alvo.nome : "" };
      if (!demo) anjoGravar(user.id, dados);
      mudarRit({ anjo: dados });
      return demo ? "Demonstração: o sorteio ficou só nesta tela." : "Sorteio feito só neste aparelho: as tabelas do anjo ainda não existem no banco.";
    }
    await anjoSortear(sessao.token, user.id, ativos, inicio, fim);
    const rodada = await anjoRodadaAtual(sessao.token, dataISO(new Date()));
    const protegido = rodada ? await anjoProtegidoDaRodada(sessao.token, rodada.id) : "";
    mudarRit({ anjo: rodada ? { inicio: rodada.inicio, fim: rodada.fim, protegido } : null });
    return "Rodada aberta. Cada pessoa enxerga só quem ela cuida.";
  };
  /* As tres perguntas. Guarda sempre no aparelho primeiro - se o banco estiver
     fora, a pessoa nao perde o texto que acabou de escrever - e depois tenta
     subir. O retorno e a frase que a tela mostra, sem enfeite. */
  const responderPerguntas = async (ritualId, resp) => {
    const diaIso = dataISO(new Date());
    respostasGravar(user.id, diaIso, resp);
    if (demo) return "Demonstração: nada é gravado de verdade.";
    if (!rit.respostasNoBanco) return "Guardado só neste aparelho: a tabela respostas ainda não existe no banco.";
    try {
      await respostaSubir(sessao.token, user.id, user.nome, diaIso, ritualId, resp);
      const minha = {
        id: user.id + "_" + diaIso + "_" + ritualId,
        data: diaIso, ritualId: ritualId,
        entreguei: String(resp.entreguei || ""), foco: String(resp.foco || ""),
        impedimento: String(resp.impedimento || ""),
        autor: user.nome, autorId: user.id, atualizadoEm: new Date().toISOString(),
      };
      setRit((r) => ({
        ...r,
        respostas: (r.respostas || []).filter((x) => !(x.autorId === user.id && x.data === diaIso && x.ritualId === ritualId)).concat([minha]),
      }));
      return "O time já vê suas respostas.";
    } catch (e) {
      return "Guardado só neste aparelho: " + mensagemAmigavel(e, "ao enviar suas respostas");
    }
  };
  /* A ata sai pronta do proprio app: ele ja sabe o ritual, o dia, quem bateu
     ponto e quais combinados nasceram naquela reuniao. Ninguem digita resumo,
     porque resumo digitado a mao e a primeira coisa que o time abandona. */
  const gerarAta = async (ritual, diaIso) => {
    const participantes = participantesDoDia(usuarios, registros, diaIso);
    const combinados = combinadosDaReuniao(acoes, ritual.nome, diaIso);
    const numeros = ritual.id === "mensal"
      ? numerosDoMes(usuarios, registros, faltas, acoes, compAnterior(compDe(new Date())))
      : null;
    /* A ata leva o que o time respondeu naquele dia: sem isso ela viraria uma
       lista de tarefas sem contexto, e em dois meses ninguem lembra o porque. */
    const respostas = respostasDoDia(rit.respostas || [], diaIso, ritual.id);
    /* Marca quem ja tinha pedido a mesma ajuda na reuniao anterior deste
       ritual. Sem isso a ata de cada mes parece um problema novo. */
    const travados = {};
    impedimentosTravados(rit.respostas || [], ritual.id, diaIso).forEach((x) => { travados[chaveAutorResposta(x)] = true; });
    const respostasAta = respostas.map((r) => ({ ...r, travado: !!travados[chaveAutorResposta(r)] }));
    const nova = ataNova(ritual, diaIso, participantes, combinados, numeros, user.nome, user.id, respostasAta);
    if (demo || !rit.atasNoBanco) {
      if (!demo) atasGravar(user.id, [nova].concat(rit.atas || []));
      mudarRit({ atas: [nova].concat(rit.atas || []) });
      return;
    }
    const gravada = await ataInserir(sessao.token, user.id, user.nome, nova);
    mudarRit({ atas: [gravada].concat((rit.atas || []).filter((a) => a.id !== gravada.id)) });
  };
  /* ---------- banco de horas → folga ---------- */
  const solicitarFolga = async (horas, dataFolga) => {
    const h = +horas;
    if (!h || h <= 0) throw new Error("Informe uma quantidade de horas válida.");
    const sb = saldoBanco(user.id, registros, faltas, folgas);
    const pendentesMin = folgas.filter(f => f.userId === user.id && f.status === "pendente").reduce((s, f) => s + f.horas * 60, 0);
    if (h * 60 > sb.disponivel - pendentesMin) throw new Error(`Saldo insuficiente: você tem ${hmm(sb.disponivel)} disponíveis${pendentesMin ? ` (com ${hmm(pendentesMin)} já em solicitações pendentes)` : ""}.`);
    if (!dataFolga || new Date(dataFolga + "T00:00:00") <= new Date()) throw new Error("Escolha uma data futura pra folga.");
    if (demo) {
      setFolgas(fs => [{ id: Date.now(), userId: user.id, horas: h, dataFolga, status: "pendente" }, ...fs]);
    } else {
      const [row] = await sbInsert(sessao.token, "solicitacoes_folga", [{ usuario_id: user.id, horas_solicitadas: h, data_folga_pretendida: dataFolga, criado_por: user.id }]);
      setFolgas(fs => [mapFolga(row), ...fs]);
    }
    log("folga", `Solicitou converter ${h}h do banco em folga em ${fmtData(dataFolga + "T00:00:00")}`);
  };

  /* ---------- assinar contracheque pelo gov.br ---------- */
  const assinarContrachequeGovBr = async (folhaId, arquivo, hash) => {
    const agoraIso = new Date().toISOString();
    if (demo) {
      const pathDemo = `${user.id}/${arquivo.name}`;
      setFolhasPg(fps => fps.map(f => f.id === folhaId ? { ...f, assinadoEm: agoraIso, assinaturaSha256: hash, arquivoAssinadoUrl: pathDemo } : f));
      log("contracheque", `${user.nome} assinou o contracheque pelo gov.br (modo demonstração)`);
      return { ok: true, assinadoEm: agoraIso, hash, path: pathDemo };
    }
    const path = await sbUpload(sessao.token, user.id, arquivo);
    // 31/10/2026: grava so pela funcao do banco (assinar_contracheque), que mexe apenas
    // nos campos da assinatura. O colaborador nunca pode editar valores da folha.
    await sbRpc(sessao.token, "assinar_contracheque", { p_folha_id: folhaId, p_sha256: hash, p_arquivo: path });
    setFolhasPg(fps => fps.map(f => f.id === folhaId ? { ...f, assinadoEm: agoraIso, assinaturaSha256: hash, arquivoAssinadoUrl: path } : f));
    try {
      await auditar("contracheque_assinado_govbr", `${user.nome} assinou o contracheque pelo gov.br (SHA-256: ${hash})`);
    } catch (e) { console.warn("[auditoria folha]", e.message); }
    return { ok: true, assinadoEm: agoraIso, hash, path };
  };

  const decidirFolga = async (id, aprovar) => {
    const f = folgas.find(x => x.id === id);
    if (!f) return;
    if (aprovar) {
      const sb = saldoBanco(f.userId, registros, faltas, folgas);
      if (f.horas * 60 > sb.disponivel) { avisar(`Saldo insuficiente do colaborador: disponível ${hmm(sb.disponivel)}, solicitado ${hmm(f.horas * 60)}. Rejeite ou aguarde mais saldo.`); return; }
    }
    const patch = { status: aprovar ? "aprovada" : "rejeitada", decidido_por: user.id, decidido_em: iso(new Date()) };
    try {
      if (!demo) await sbUpdate(sessao.token, "solicitacoes_folga", `id=eq.${id}`, patch);
      setFolgas(fs => fs.map(x => x.id === id ? { ...x, status: patch.status, decididoEm: patch.decidido_em } : x));
      const nomeCol = usuarios.find(u => u.id === f.userId)?.nome || f.userId;
      try { await auditar("folga_decidida", `${user.nome} ${aprovar ? "APROVOU" : "REJEITOU"} folga de ${nomeCol}: ${hmm(f.horas * 60)} em ${fmtData(f.dataFolga + "T12:00:00")}${aprovar ? " — horas debitadas do banco" : ""}`); }
      catch (e) { console.warn("[auditoria folga]", e.message); }
    } catch (e) { avisar(mensagemAmigavel(e, "ao decidir a solicitação")); }
  };

  /* ---------- fila offline: envio automático quando a rede volta ---------- */
  const enviarFila = async (silencioso = true) => {
    if (demo || !sessao?.token || enviandoFila) return;
    const pendentes = await lerFila();
    if (!pendentes.length) return;
    setEnviandoFila(true);
    let enviados = 0, falhas = 0;
    for (const item of pendentes) {
      const { criadoEm, tentativas, ultimoErro, ...payload } = item;
      try {
        const [row] = await sbInsert(sessao.token, "marcacoes", [payload]);
        await removerDaFila(item.cliente_uuid);
        enviados++;
        // troca a marcação provisória pela definitiva (com NSR real do banco)
        setRegistros(rs => rs.map(r => r.clienteUuid === item.cliente_uuid ? { ...mapMarc(row), metodo: payload.metodo_verificacao, offline: true } : r));
        auditar("batida_offline_sincronizada", `Batida ${payload.tipo} de ${fmtData(payload.ts)} ${fmtHora(payload.ts)} (registrada sem rede) sincronizada · NSR ${row.nsr}`).catch(() => {});
      } catch (e) {
        // 409/23505 = já existe no banco (reenvio de algo que na verdade passou): tira da fila
        if (/duplicate key|23505|409/i.test(e.message || "")) { await removerDaFila(item.cliente_uuid); enviados++; continue; }
        if (e.sessaoExpirada) { falhas++; break; }
        falhas++;
        await atualizarItemFila(item.cliente_uuid, { tentativas: (item.tentativas || 0) + 1, ultimoErro: e.message });
        if (!ehFalhaDeRede(e)) continue; // erro permanente: mantém na fila e sinaliza
        break; // ainda sem rede: para e tenta de novo depois
      }
    }
    setFila(await lerFila());
    setEnviandoFila(false);
    if (enviados && !silencioso) setErroDados(null);
    return { enviados, falhas };
  };

  useEffect(() => {
    (async () => { setFila(await lerFila()); })();
    const aoVoltar = () => { setOnline(true); enviarFila(); };
    const aoCair = () => setOnline(false);
    window.addEventListener("online", aoVoltar);
    window.addEventListener("offline", aoCair);
    const t = setInterval(() => { if (navigator.onLine) enviarFila(); }, 45000); // rede pode voltar sem disparar evento
    return () => { window.removeEventListener("online", aoVoltar); window.removeEventListener("offline", aoCair); clearInterval(t); };
  }, [sessao, demo, enviandoFila]);

  // tenta esvaziar a fila assim que a sessão fica pronta (ex.: app reaberto depois de um dia sem rede)
  useEffect(() => { if (sessao?.token && !demo) enviarFila(); }, [sessao, demo]);

  /* ---------- sessao: renova sozinha e so avisa quando nao da mais ----------
     Antes o app so sabia dizer "sessao expirada" quando o token de 1 hora
     vencia, mesmo com a pessoa usando a tela naquele instante. Agora, se temos
     refresh_token, ele e trocado por um token novo dois minutos antes de vencer
     e ninguem percebe nada. O aviso continua existindo pra quando o Supabase
     recusar a renovacao: senha trocada, sessao revogada no painel, conta
     desativada. */
  useEffect(() => {
    registrarHandlerSessao(() => setSessaoExpirada(true));
    if (demo || !sessao?.token) return;
    const exp = jwtExpiraEm(sessao.token);
    if (!exp) return;
    let vivo = true, renovando = false;
    const checar = async () => {
      if (!vivo || Date.now() < exp - 120000) return;
      if (sessao.refresh && !renovando && Date.now() - _ultimaRenovacao > 20000) {
        renovando = true; _ultimaRenovacao = Date.now();
        try {
          const novo = await sbRenovarSessao(sessao.refresh);
          if (!vivo) return;
          if (sessao.lembrar && novo.refresh_token) gravarSessaoLembrada({ refresh: novo.refresh_token, uid: sessao.uid });
          setSessao((s) => ({ ...s, token: novo.access_token, refresh: novo.refresh_token || s.refresh }));
          return;
        } catch (e) {
          if (e?.sessaoMorta) esquecerSessao();   // queda de rede nao apaga a lembranca
        } finally { renovando = false; }
      }
      if (vivo && Date.now() >= exp - 5000) setSessaoExpirada(true);
    };
    checar();
    const t = setInterval(checar, 30000);
    return () => { vivo = false; clearInterval(t); };
  }, [sessao, demo]);

  /* ---------- "manter conectado": retoma a sessao ao abrir o app ---------- */
  useEffect(() => {
    if (!restaurando) return;
    const lembrada = lerSessaoLembrada();
    if (!lembrada) { setRestaurando(false); return; }
    let vivo = true;
    (async () => {
      try {
        const auth = await sbRenovarSessao(lembrada.refresh);
        if (!vivo) return;
        try { await abrirSessao(auth, true); }
        catch (e) { esquecerSessao(); throw e; }   // perfil sumiu ou usuario inativo
      } catch (e) {
        if (e?.sessaoMorta) esquecerSessao();      // sem rede: guarda pra proxima tentativa
      } finally {
        if (vivo) setRestaurando(false);
      }
    })();
    return () => { vivo = false; };
  }, []);

  /* ---------- biometria WebAuthn ---------- */
  const cadastrarBiometria = async (rotuloDispositivo) => {
    const { credentialId, chavePublica, algoritmo } = await bioRegistrar(user, sessao?.token, demo);
    const linha = { usuario_id: user.id, credential_id: credentialId, chave_publica: chavePublica, algoritmo, dispositivo: limparTexto(rotuloDispositivo, LIMITES.dispositivo) || "Aparelho pessoal" };
    if (demo) setCredenciais(cs => [mapCred({ id: `c${Date.now()}`, ...linha, criado_em: iso(new Date()) }), ...cs]);
    else { const [row] = await sbInsert(sessao.token, "credenciais_biometricas", [linha]); setCredenciais(cs => [mapCred(row), ...cs]); }
    try { await auditar("biometria", `Credencial biométrica cadastrada (${linha.dispositivo}) · id ${credentialId.slice(0, 12)}…`); }
    catch (e) { console.warn("[auditoria biometria]", e.message); }
  };

  const removerBiometria = async (id) => {
    const c = credenciais.find(x => x.id === id);
    if (!demo) await sbFetch(sessao.token, `/rest/v1/credenciais_biometricas?id=eq.${id}`, { method: "DELETE", headers: { Prefer: "return=minimal" } });
    setCredenciais(cs => cs.filter(x => x.id !== id));
    try { await auditar("biometria", `Credencial biométrica removida (${c?.dispositivo || id})`); } catch (e) { console.warn("[auditoria biometria]", e.message); }
  };

  /* ---------- folha de pagamento (gestor) ---------- */
  const gerarFolha = async (comp) => {
    const fimComp = new Date(+comp.slice(0, 4), +comp.slice(5, 7), 0, 23, 59);
    const alvo = usuarios.filter(u => u.ativo !== false && (u.salario || 0) > 0
      && (!u.admissao || dataLocal(u.admissao) <= fimComp)); // admitido depois do mês não entra na folha
    if (!alvo.length) throw new Error("Nenhum colaborador ativo com salário cadastrado — preencha os salários na seção Equipe.");
    const jaFechadas = folhasPg.filter(f => f.competencia === comp && f.status === "fechada").map(f => f.userId);
    const linhas = alvo.filter(u => !jaFechadas.includes(u.id)).map(u => {
      const r = calcularFolhaColaborador(u, comp, registros, faltas, adiantamentos, (comprasNoBanco || demo) ? compras : undefined, (cadastroNoBanco || demo) ? salHist : undefined);
      if (r.proporcional) log("folha", `${u.nome}: salário proporcional à admissão (${r.diasProporcionais}/30 dias) — ${brl(r.row.salario_bruto)} de ${brl(r.salarioContratual)}`);
      return { usuario_id: u.id, competencia: comp, ...r.row };
    });
    if (!linhas.length) throw new Error("Todas as folhas dessa competência já estão fechadas.");
    if (demo) {
      setFolhasPg(fs => [...fs.filter(f => !(f.competencia === comp && f.status === "rascunho")), ...linhas.map((l, i) => mapFolhaPg({ id: `d${Date.now()}${i}`, ...l }))]);
    } else {
      const rows = await sbUpsert(sessao.token, "folha_pagamento", linhas, "usuario_id,competencia");
      setFolhasPg(fs => [...fs.filter(f => !(f.competencia === comp && f.status === "rascunho")), ...rows.map(mapFolhaPg)]);
    }
    const totalBruto = linhas.reduce((s, l) => s + (+l.salario_bruto || 0), 0);
    const totalLiq = linhas.reduce((s, l) => s + (+l.valor_liquido || 0), 0);
    try {
      await auditar("folha_gerada", `${user.nome} gerou a folha de ${comp.slice(0, 7)} (rascunho) pra ${linhas.length} colaborador(es) · bruto ${brl(totalBruto)} · líquido ${brl(totalLiq)}${jaFechadas.length ? ` · ${jaFechadas.length} já fechada(s) preservada(s)` : ""}`);
    } catch (e) { console.warn("[auditoria folha_gerada]", e.message); }
    return linhas.length;
  };

  const editarFolha = async (id, patchNums) => {
    const f = folhasPg.find(x => x.id === id);
    if (!f || f.status === "fechada") return;
    const novo = { ...f, ...patchNums };
    const liquido = r2(novo.salario - novo.faltas - novo.atrasos - novo.inss - novo.irrf - novo.vt - novo.adiantamento - (novo.compras || 0));
    const patch = {
      salario_bruto: novo.salario,
      desconto_inss: novo.inss, desconto_irrf: novo.irrf, desconto_vale_transporte: novo.vt,
      desconto_faltas: novo.faltas, desconto_atrasos: novo.atrasos, desconto_adiantamento: novo.adiantamento,
      valor_liquido: liquido,
    };
    if (!demo) await sbUpdate(sessao.token, "folha_pagamento", `id=eq.${id}`, patch);
    setFolhasPg(fs => fs.map(x => x.id === id ? { ...novo, liquido } : x));
    const nomeCol = usuarios.find(u => u.id === f.userId)?.nome || f.userId;
    const difs = Object.keys(patchNums)
      .filter(k => r2(+f[k] || 0) !== r2(+patchNums[k] || 0))
      .map(k => `${k}: ${brl(f[k])} → ${brl(patchNums[k])}`);
    try {
      await auditar("folha_ajustada", `${user.nome} ajustou manualmente a folha de ${nomeCol} (${f.competencia.slice(0, 7)}) — ${difs.join(" · ") || "sem alteração de valores"} · líquido: ${brl(f.liquido)} → ${brl(liquido)}`);
    } catch (e) { setErroDados(`Ajuste salvo, mas a trilha de auditoria falhou (${mensagemAmigavel(e)}).`); }
  };

  const fecharFolha = async (comp) => {
    const abertas = folhasPg.filter(f => f.competencia === comp && f.status === "rascunho");
    if (!abertas.length) throw new Error("Não há rascunho pra fechar nessa competência.");
    const agora = iso(new Date());
    if (!demo) {
      await sbUpdate(sessao.token, "folha_pagamento", `competencia=eq.${comp}&status=eq.rascunho`, { status: "fechada", fechado_em: agora });
      await sbUpdate(sessao.token, "adiantamentos_salariais", `competencia_desconto=eq.${comp}&status=eq.pendente`, { status: "descontado" });
    }
    setFolhasPg(fs => fs.map(f => f.competencia === comp && f.status === "rascunho" ? { ...f, status: "fechada", fechadoEm: agora } : f));
    setAdiantamentos(as => as.map(a => a.competenciaDesconto === comp && a.status === "pendente" ? { ...a, status: "descontado" } : a));
    // Guias fiscais automáticas da competência (vencimento dia 20 do mês seguinte)
    const todas = folhasPg.filter(f => f.competencia === comp).map(f => f.status === "rascunho" ? { ...f, status: "fechada" } : f);
    const [ano, mes] = comp.split("-").map(Number);
    const venc = `${mes === 12 ? ano + 1 : ano}-${String(mes === 12 ? 1 : mes + 1).padStart(2, "0")}-20`;
    const totais = [
      ["GPS/INSS retido", r2(todas.reduce((s, f) => s + f.inss, 0))],
      ["DARF IRRF retido", r2(todas.reduce((s, f) => s + f.irrf, 0))],
      ["FGTS (8% patronal)", r2(todas.reduce((s, f) => s + f.salario * TABELAS_2026.fgtsPatronal, 0))],
    ].filter(([, v]) => v > 0);
    const novas = totais.filter(([tipo]) => !guias.some(g => g.competencia === comp && g.tipo === tipo))
      .map(([tipo, valor]) => ({ competencia: comp, tipo, valor_total: valor, vencimento: venc }));
    if (novas.length) {
      if (demo) setGuias(gs => [...gs, ...novas.map((g, i) => mapGuia({ id: `g${Date.now()}${i}`, ...g, status: "gerada" }))]);
      else { const rows = await sbInsert(sessao.token, "guias_fiscais", novas); setGuias(gs => [...gs, ...rows.map(mapGuia)]); }
    }
    try { await auditar("folha_fechada", `Folha ${comp.slice(0, 7)} FECHADA (${abertas.length} colaborador(es)) · guias geradas: ${novas.map(n => `${n.tipo} ${brl(n.valor_total)}`).join(" · ") || "nenhuma nova"}`); }
    catch (e) { setErroDados(`Folha fechada, mas o registro na trilha de auditoria falhou (${mensagemAmigavel(e)}).`); }
  };

  const criarAdiantamento = async (dados) => {
    const valor = numeroValido(dados.valor, { min: 0.01 });
    if (valor === null) throw new Error("Informe um valor válido (maior que zero).");
    if (!dataValida(dados.competenciaDesconto)) throw new Error("Informe a competência do desconto.");
    if (!uuidValido(dados.userId) && !demo) throw new Error("Colaborador inválido.");
    const linha = { usuario_id: dados.userId, valor, competencia_desconto: dados.competenciaDesconto, observacao: limparTexto(dados.observacao, LIMITES.obs) || null };
    if (demo) setAdiantamentos(as => [mapAdiant({ id: `a${Date.now()}`, ...linha, status: "pendente", data_solicitacao: hojeStr() }), ...as]);
    else { const [row] = await sbInsert(sessao.token, "adiantamentos_salariais", [linha]); setAdiantamentos(as => [mapAdiant(row), ...as]); }
    const nomeCol = usuarios.find(u => u.id === dados.userId)?.nome || dados.userId;
    try { await auditar("adiantamento_criado", `${user.nome} registrou adiantamento de ${brl(valor)} pra ${nomeCol} · desconto em ${dados.competenciaDesconto.slice(0, 7)}${linha.observacao ? ` · ${linha.observacao}` : ""}`); }
    catch (e) { console.warn("[auditoria adiantamento]", e.message); }
  };

  const cancelarAdiantamento = async (id) => {
    const a = adiantamentos.find(x => x.id === id);
    if (!a || a.status !== "pendente") return;
    if (!demo) await sbUpdate(sessao.token, "adiantamentos_salariais", `id=eq.${id}`, { status: "cancelado" });
    setAdiantamentos(as => as.map(x => x.id === id ? { ...x, status: "cancelado" } : x));
    const nomeC = usuarios.find(u => u.id === a.userId)?.nome || a.userId;
    try { await auditar("adiantamento_cancelado", `${user.nome} cancelou adiantamento de ${brl(a.valor)} de ${nomeC} (competência ${a.competenciaDesconto.slice(0, 7)})`); }
    catch (e) { console.warn("[auditoria adiantamento]", e.message); }
  };

  /* ---------- cadastro completo do colaborador ---------- */
  // Tabelas opcionais (colaborador_cadastro, salario_historico, vale_transporte_linhas, dependentes,
  // esocial_registros). Sem a migração o app roda como sempre rodou; as telas novas só avisam.
  const CAMPOS_CADASTRO = { nascimento: "data_nascimento", sexo: "sexo", racaCor: "raca_cor", estadoCivil: "estado_civil", grauInstrucao: "grau_instrucao",
    pis: "pis_nis", cbo: "cbo", jornadaHoras: "jornada_horas_semana", jornadaTexto: "jornada_descricao", cep: "cep", logradouro: "logradouro", numero: "numero",
    complemento: "complemento", bairro: "bairro", cidade: "cidade", uf: "uf", codigoIbge: "codigo_ibge", banco: "banco", agencia: "agencia", conta: "conta",
    pixTipo: "pix_tipo", pixChave: "pix_chave", emergNome: "emergencia_nome", emergParentesco: "emergencia_parentesco", emergTelefone: "emergencia_telefone", vtDias: "vt_dias_mes" };
  const CAMPOS_DO_PROPRIO = ["cep", "logradouro", "numero", "complemento", "bairro", "cidade", "uf", "codigoIbge", "banco", "agencia", "conta", "pixTipo", "pixChave", "emergNome", "emergParentesco", "emergTelefone"];
  const exigeCadastro = () => { if (!demo && !cadastroNoBanco) throw new Error("O cadastro completo ainda não foi ligado no banco. Peça ao gestor para aplicar a atualização (cadastro do colaborador)."); };
  const soGestor = () => { if (user.papel !== "gestor") throw new Error("Só o gestor faz essa alteração."); };

  const salvarCadastro = async (userId, campos) => {
    const proprio = userId === user.id;
    if (!proprio && user.papel !== "gestor") throw new Error("Você só altera o seu próprio cadastro.");
    exigeCadastro();
    const patch = {};
    for (const [k, v] of Object.entries(campos)) {
      if (!(k in CAMPOS_CADASTRO)) continue;
      if (user.papel !== "gestor" && !CAMPOS_DO_PROPRIO.includes(k)) continue;
      patch[k] = v;
    }
    if (patch.pis && !pisValido(patch.pis)) throw new Error("PIS/NIS inválido. Confira os 11 números.");
    if (patch.cep && !cepValido(patch.cep)) throw new Error("CEP inválido. São 8 números.");
    if (patch.uf && !/^[A-Za-z]{2}$/.test(patch.uf)) throw new Error("Estado inválido (use a sigla, ex.: MG).");
    if (patch.cbo && soDigitos(patch.cbo).length !== 6) throw new Error("O CBO tem 6 números.");
    if (patch.nascimento && !dataValida(patch.nascimento)) throw new Error("Data de nascimento inválida.");
    if (patch.jornadaHoras !== undefined && patch.jornadaHoras !== "") {
      const maxLei = leiJornadaEm(hojeStr()).semanalMax;
      if (!(+patch.jornadaHoras > 0 && +patch.jornadaHoras <= maxLei)) throw new Error("Jornada semanal deve ficar entre 1 e " + maxLei + " horas (limite da lei em vigor hoje).");
    }
    if (patch.pixTipo === "cpf" && patch.pixChave && !cpfValido(patch.pixChave)) throw new Error("A chave Pix (CPF) não é um CPF válido.");
    const linha = { usuario_id: userId, atualizado_em: iso(new Date()) };
    for (const [k, v] of Object.entries(patch)) {
      const col = CAMPOS_CADASTRO[k];
      let x = v;
      if (["pis", "cep", "cbo", "codigoIbge"].includes(k)) x = soDigitos(v) || null;
      else if (k === "uf") x = String(v || "").toUpperCase() || null;
      else if (k === "jornadaHoras" || k === "vtDias") x = v === "" || v == null ? null : +v;
      else if (k === "pixChave" && patch.pixTipo === "cpf") x = soDigitos(v) || null;
      else if (typeof v === "string") x = limparTexto(v, 200) || null;
      linha[col] = x === "" ? null : x;
    }
    const existe = cadastros.some(c => c.userId === userId);
    let salvo = { ...linha };
    if (!demo) {
      if (existe) { const r = await sbUpdate(sessao.token, "colaborador_cadastro", `usuario_id=eq.${userId}`, linha); if (Array.isArray(r) && r[0]) salvo = r[0]; }
      else { const r = await sbInsert(sessao.token, "colaborador_cadastro", [linha]); if (Array.isArray(r) && r[0]) salvo = r[0]; }
    }
    setCadastros(cs => existe ? cs.map(c => c.userId === userId ? { ...c, ...mapCadastro({ ...CAMPOS_REVERSOS(c), ...salvo }) } : c) : [...cs, mapCadastro(salvo)]);
    // Auditoria só com os NOMES dos campos: CPF, Pix, endereço e telefones nunca vão para o log.
    log("cadastro_ficha", `Ficha de ${usuarios.find(u => u.id === userId)?.nome || "colaborador"} atualizada por ${user.nome} (campos: ${Object.keys(patch).join(", ") || "nenhum"})`);
  };
  const CAMPOS_REVERSOS = (c) => ({ usuario_id: c.userId, data_nascimento: c.nascimento || null, sexo: c.sexo || null, raca_cor: c.racaCor || null, estado_civil: c.estadoCivil || null,
    grau_instrucao: c.grauInstrucao || null, pis_nis: c.pis || null, cbo: c.cbo || null, jornada_horas_semana: c.jornadaHoras === "" ? null : c.jornadaHoras, jornada_descricao: c.jornadaTexto || null,
    cep: c.cep || null, logradouro: c.logradouro || null, numero: c.numero || null, complemento: c.complemento || null, bairro: c.bairro || null, cidade: c.cidade || null, uf: c.uf || null,
    codigo_ibge: c.codigoIbge || null, banco: c.banco || null, agencia: c.agencia || null, conta: c.conta || null, pix_tipo: c.pixTipo || null, pix_chave: c.pixChave || null,
    emergencia_nome: c.emergNome || null, emergencia_parentesco: c.emergParentesco || null, emergencia_telefone: c.emergTelefone || null, vt_dias_mes: c.vtDias,
    desligado_em: c.desligadoEm || null, motivo_desligamento: c.motivoDesligamento || null });

  // CPF mora na tabela de usuários (já existia): só o gestor altera, com validação.
  const salvarCpf = async (userId, cpf) => {
    soGestor();
    const c = soDigitos(cpf);
    if (!cpfValido(c)) throw new Error("CPF inválido. Confira os 11 números.");
    if (!demo) await sbUpdate(sessao.token, "usuarios", `id=eq.${userId}`, { cpf: c });
    setUsuarios(us => us.map(u => u.id === userId ? { ...u, cpf: c } : u));
    log("cadastro_cpf", `CPF de ${usuarios.find(x => x.id === userId)?.nome || "colaborador"} atualizado por ${user.nome}`);
  };

  // Pendência de carteira (eSocial): fica "pendente" até o gestor confirmar que enviou.
  const criarPendenciaESocial = async (userId, evento, dataFato, descricao) => {
    if (!demo && !cadastroNoBanco) return null;
    const ja = esocialRegs.find(r => r.userId === userId && r.evento === evento && r.dataFato === dataFato);
    if (ja) return ja;
    const linha = { usuario_id: userId, evento, data_fato: dataFato, descricao: limparTexto(descricao || "", 200) || null, status: "pendente" };
    let salvo = { ...linha, id: "local-" + Date.now() };
    if (!demo) { try { const r = await sbInsert(sessao.token, "esocial_registros", [linha]); if (Array.isArray(r) && r[0]) salvo = r[0]; } catch (e) { console.warn("[esocial]", e.message); return null; } }
    const novo = mapEsocialReg(salvo);
    setEsocialRegs(rs => [novo, ...rs]);
    return novo;
  };
  const confirmarESocial = async (id, recibo) => {
    soGestor(); exigeCadastro();
    const agora = iso(new Date());
    const patch = { status: "enviado", recibo: limparTexto(recibo || "", 60) || null, enviado_em: agora, enviado_por: user.id };
    if (!demo) await sbUpdate(sessao.token, "esocial_registros", `id=eq.${id}`, patch);
    setEsocialRegs(rs => rs.map(r => r.id === id ? { ...r, status: "enviado", recibo: patch.recibo || "", enviadoEm: agora } : r));
    const r = esocialRegs.find(x => x.id === id);
    log("esocial_enviado", `${r?.evento || "eSocial"} de ${usuarios.find(u => u.id === r?.userId)?.nome || "colaborador"} marcado como enviado por ${user.nome}`);
  };
  const registrarNaCarteira = async (userId, evento, dataFato, descricao) => { soGestor(); exigeCadastro(); return criarPendenciaESocial(userId, evento, dataFato, descricao); };

  // Salário com histórico. Reduzir é bloqueado (CF art. 7º VI / CLT art. 468) salvo acordo/convenção coletiva marcado.
  const lancarSalario = async (userId, { valor, vigencia, motivo, acordo }) => {
    soGestor(); exigeCadastro();
    const u = usuarios.find(x => x.id === userId);
    if (!u) throw new Error("Colaborador não encontrado.");
    const v = validarAlteracaoSalario({ hist: salHist, userId, valor, vigencia, motivo, acordo: !!acordo, salarioAtual: u.salario });
    if (!v.ok) throw new Error(v.erro);
    if (folhaDoMesFechada(userId, vigencia.slice(0, 7) + "-01") && vigencia.slice(0, 7) <= hojeStr().slice(0, 7)) throw new Error("A folha desse mês já foi fechada. Escolha uma data de início em um mês ainda aberto.");
    const agora = iso(new Date());
    const novasLinhas = [];
    // Primeira vez: guarda o salário que já valia como ponto de partida, para a folha antiga não mudar.
    if (!salHist.some(h => h.userId === userId) && +u.salario > 0) novasLinhas.push({ usuario_id: userId, valor: +u.salario, vigencia: (u.admissao || "2020-01-01").slice(0, 10), motivo: "Salário que já valia antes deste histórico", acordo_coletivo: false, alterado_por: user.id });
    novasLinhas.push({ usuario_id: userId, valor: numeroValido(valor, { min: 0.01, max: 1000000 }), vigencia, motivo: limparTexto(motivo, 200), acordo_coletivo: !!acordo, alterado_por: user.id });
    let salvas = novasLinhas.map((l, i) => ({ ...l, id: "local-" + Date.now() + i, criado_em: agora }));
    if (!demo) { const r = await sbInsert(sessao.token, "salario_historico", novasLinhas); if (Array.isArray(r) && r.length) salvas = r; }
    const novasH = salvas.map(mapSalHist);
    const histNovo = [...novasH, ...salHist];
    setSalHist(histNovo);
    // O salário "de hoje" também vai para o cadastro de sempre (usuarios.salario_bruto), que a folha e os relatórios já usam.
    const vigente = salarioVigenteEm(histNovo, userId, hojeStr(), +u.salario || 0);
    if (vigente !== +u.salario) await salvarUsuario(userId, { salario_bruto: vigente });
    await auditar("salario_historico", `Salário de ${u.nome}: ${brl(+u.salario || 0)} → ${brl(+valor)} a partir de ${fmtData(vigencia)} (${limparTexto(motivo, 80)})${v.reducao ? " · redução com acordo/convenção coletiva" : ""} · por ${user.nome}`);
    if (+valor !== +u.salario) await criarPendenciaESocial(userId, "S-2206", vigencia, `Alteração salarial a partir de ${fmtData(vigencia)}`);
  };

  // Vale-transporte: linhas de ônibus (ida/volta) + dias por mês. O custo mensal sincroniza com o cadastro de sempre.
  const sincronizarVT = async (userId, linhas, dias) => {
    const c = custoVT(linhas, dias);
    await salvarUsuario(userId, { vale_transporte_ativo: c.linhas > 0, vale_transporte_valor_mensal: c.custoMensal });
  };
  const adicionarLinhaVT = async (userId, { sentido, linha, valor }) => {
    soGestor(); exigeCadastro();
    const nome = limparTexto(linha, 60);
    const v = numeroValido(valor, { min: 0.01, max: 200 });
    if (!["ida", "volta"].includes(sentido) || !nome || v === null) throw new Error("Informe a linha (nome ou número) e o valor da passagem.");
    const l = { usuario_id: userId, sentido, linha: nome, valor_passagem: v, ativo: true };
    let salvo = { ...l, id: "local-" + Date.now() };
    if (!demo) { const r = await sbInsert(sessao.token, "vale_transporte_linhas", [l]); if (Array.isArray(r) && r[0]) salvo = r[0]; }
    const todas = [...vtLinhas, mapVtLinha(salvo)];
    setVtLinhas(todas);
    const dias = cadastros.find(c => c.userId === userId)?.vtDias ?? VT_DIAS_PADRAO;
    await sincronizarVT(userId, todas.filter(x => x.userId === userId), dias);
  };
  const removerLinhaVT = async (id) => {
    soGestor(); exigeCadastro();
    const alvo = vtLinhas.find(x => x.id === id); if (!alvo) return;
    if (!demo) await sbUpdate(sessao.token, "vale_transporte_linhas", `id=eq.${id}`, { ativo: false });
    const todas = vtLinhas.map(x => x.id === id ? { ...x, ativo: false } : x);
    setVtLinhas(todas);
    const dias = cadastros.find(c => c.userId === alvo.userId)?.vtDias ?? VT_DIAS_PADRAO;
    await sincronizarVT(alvo.userId, todas.filter(x => x.userId === alvo.userId), dias);
  };
  const mudarDiasVT = async (userId, dias) => {
    soGestor();
    const n = numeroValido(dias, { min: 0, max: 31 });
    if (n === null) throw new Error("Dias por mês: número de 0 a 31.");
    await salvarCadastro(userId, { vtDias: Math.floor(n) });
    await sincronizarVT(userId, vtLinhas.filter(x => x.userId === userId), Math.floor(n));
  };

  // Dependentes (salário-família e IRRF). O número de dependentes do IRRF sincroniza com o cadastro de sempre.
  const salvarDependente = async (userId, d) => {
    soGestor(); exigeCadastro();
    const nome = limparTexto(d.nome, 100);
    if (nome.length < 2) throw new Error("Informe o nome do dependente.");
    if (!PARENTESCO_DEP[d.parentesco]) throw new Error("Escolha o parentesco.");
    if (!dataValida(d.nascimento)) throw new Error("Informe a data de nascimento do dependente.");
    if (d.cpf && !cpfValido(d.cpf)) throw new Error("CPF do dependente inválido.");
    const linha = { usuario_id: userId, nome, parentesco: d.parentesco, data_nascimento: d.nascimento, cpf: soDigitos(d.cpf) || null, irrf: !!d.irrf, salario_familia: !!d.salarioFamilia, ativo: true };
    let salvo = { ...linha, id: "local-" + Date.now() };
    if (!demo) { const r = await sbInsert(sessao.token, "dependentes", [linha]); if (Array.isArray(r) && r[0]) salvo = r[0]; }
    const todos = [...dependentes, mapDependente(salvo)];
    setDependentes(todos);
    await salvarUsuario(userId, { dependentes_irrf: dependentesIRRF(todos.filter(x => x.userId === userId)) });
  };
  const removerDependente = async (id) => {
    soGestor(); exigeCadastro();
    const alvo = dependentes.find(x => x.id === id); if (!alvo) return;
    if (!demo) await sbUpdate(sessao.token, "dependentes", `id=eq.${id}`, { ativo: false });
    const todos = dependentes.map(x => x.id === id ? { ...x, ativo: false } : x);
    setDependentes(todos);
    await salvarUsuario(alvo.userId, { dependentes_irrf: dependentesIRRF(todos.filter(x => x.userId === alvo.userId)) });
  };

  // Desligar: marca data e motivo, esconde das listas. NADA é apagado (cadastro, ponto, folha e histórico ficam guardados).
  const desligarColaborador = async (userId, { data, motivo, detalhe }) => {
    soGestor(); exigeCadastro();
    if (userId === user.id) throw new Error("Você não pode desligar a si mesmo.");
    if (!dataValida(data)) throw new Error("Informe a data do desligamento.");
    if (!MOTIVOS_DESLIGAMENTO[motivo]) throw new Error("Escolha o motivo do desligamento.");
    const texto = motivo === "outro" ? limparTexto(detalhe || "", 150) : MOTIVOS_DESLIGAMENTO[motivo];
    if (!texto || texto.length < 3) throw new Error("Descreva o motivo.");
    await salvarCadastro(userId, {});
    const patch = { desligado_em: data, motivo_desligamento: texto, atualizado_em: iso(new Date()) };
    if (!demo) await sbUpdate(sessao.token, "colaborador_cadastro", `usuario_id=eq.${userId}`, patch);
    setCadastros(cs => cs.map(c => c.userId === userId ? { ...c, desligadoEm: data, motivoDesligamento: texto } : c));
    await salvarUsuario(userId, { ativo: false });
    await auditar("colaborador_desligado", `${usuarios.find(u => u.id === userId)?.nome || "Colaborador"} desligado em ${fmtData(data)} (${texto}) por ${user.nome}. Nada foi apagado.`);
    await criarPendenciaESocial(userId, "S-2299", data, `Desligamento em ${fmtData(data)}`);
  };
  const reativarColaborador = async (userId) => {
    soGestor(); exigeCadastro();
    const patch = { desligado_em: null, motivo_desligamento: null, atualizado_em: iso(new Date()) };
    if (!demo) await sbUpdate(sessao.token, "colaborador_cadastro", `usuario_id=eq.${userId}`, patch);
    setCadastros(cs => cs.map(c => c.userId === userId ? { ...c, desligadoEm: "", motivoDesligamento: "" } : c));
    await salvarUsuario(userId, { ativo: true });
    await auditar("colaborador_reativado", `${usuarios.find(u => u.id === userId)?.nome || "Colaborador"} reativado por ${user.nome}.`);
  };

  /* ---------- compras do colaborador (desconto em folha em ate 3x) ---------- */
  const folhaDoMesFechada = (userId, comp) => folhasPg.some(f => f.userId === userId && f.competencia.slice(0, 7) === comp.slice(0, 7) && f.status === "fechada");

  const registrarCompra = async (dados) => {
    const alvoId = dados.userId || user.id;
    const proprio = alvoId === user.id;
    if (!proprio && user.papel !== "gestor") throw new Error("Só o gestor lança compra no nome de outra pessoa.");
    if (!demo && !comprasNoBanco) throw new Error("As compras ainda não foram ligadas no sistema. Fale com o gestor.");
    const primeiraComp = dados.primeiraComp || primeiraCompDaCompra(dados.data);
    const erro = validarCompra({ ...dados, primeiraComp });
    if (erro) throw new Error(erro);
    if (proprio && !dados.autorizo) throw new Error("Marque a caixinha: você autoriza descontar na folha.");
    const parcelas = Number(dados.parcelas);
    if (parcelasDaCompra({ valor: dados.valor, parcelas, primeiraComp, data: dados.data }).some(p => folhaDoMesFechada(alvoId, p.comp)))
      throw new Error("A folha de um desses meses já foi fechada. Escolha um mês mais à frente para o primeiro desconto.");
    const agora = iso(new Date());
    const aprovada = user.papel === "gestor" && !!dados.aprovar;
    const linha = {
      usuario_id: alvoId, lancado_por: user.id, descricao: limparTexto(dados.descricao, 120),
      valor_total: numeroValido(dados.valor, { min: 0.01, max: 100000 }), data_compra: dados.data, parcelas,
      primeira_competencia: primeiraComp, status: aprovada ? "aprovada" : "pendente",
      aceite_colaborador_em: proprio ? agora : null,
    };
    let salvo = { ...linha, id: "local-" + Date.now(), criado_em: agora, decidido_em: aprovada ? agora : null };
    if (!demo) { const r = await sbInsert(sessao.token, "compras_colaborador", [linha]); if (Array.isArray(r) && r[0]) salvo = r[0]; }
    const nova = mapCompra(salvo);
    setCompras(cs => [nova, ...cs]);
    const nomeCol = usuarios.find(u => u.id === alvoId)?.nome || "colaborador";
    try { await auditar("compra_registrada", `${user.nome} registrou compra de ${nomeCol}: ${nova.descricao} · ${brl(nova.valor)} em ${nova.parcelas}x · 1º desconto ${nova.primeiraComp.slice(0, 7)} · ${proprio ? "autorizada pelo próprio colaborador" : "lançada pelo gestor, aguardando o aceite do colaborador"}${aprovada ? " · já aprovada" : ""}`); }
    catch (e) { console.warn("[auditoria compra]", e.message); }
    return nova;
  };

  const decidirCompra = async (id, aprovar, resposta, novaComp) => {
    if (user.papel !== "gestor") throw new Error("Só o gestor aprova compras.");
    const c = compras.find(x => x.id === id);
    if (!c || c.status !== "pendente") throw new Error("Essa compra não está mais esperando. Atualize a página.");
    const texto = limparTexto(resposta || "", LIMITES.obs).trim();
    if (!aprovar && texto.length < 5) throw new Error("Escreva em uma linha por que está recusando — a pessoa precisa saber.");
    const comp = novaComp || c.primeiraComp;
    if (aprovar) {
      const erro = validarCompra({ descricao: c.descricao, valor: c.valor, data: c.data, parcelas: c.parcelas, primeiraComp: comp });
      if (erro) throw new Error(erro);
      if (parcelasDaCompra({ ...c, primeiraComp: comp }).some(p => folhaDoMesFechada(c.userId, p.comp)))
        throw new Error("A folha de um desses meses já foi fechada. Escolha um mês mais à frente para o primeiro desconto.");
    }
    const status = aprovar ? "aprovada" : "recusada";
    const patch = { status, resposta: texto || null, ...(aprovar && comp !== c.primeiraComp ? { primeira_competencia: comp } : {}) };
    if (!demo) await sbUpdate(sessao.token, "compras_colaborador", "id=eq." + id, patch);
    const agora = iso(new Date());
    setCompras(cs => cs.map(x => x.id === id ? { ...x, status, resposta: texto, decididoEm: agora, primeiraComp: aprovar ? comp : x.primeiraComp } : x));
    const nomeCol = usuarios.find(u => u.id === c.userId)?.nome || "colaborador";
    try { await auditar(aprovar ? "compra_aprovada" : "compra_recusada", `${user.nome} ${aprovar ? "APROVOU" : "RECUSOU"} a compra de ${nomeCol}: ${c.descricao} · ${brl(c.valor)} em ${c.parcelas}x${aprovar ? ` · 1º desconto ${comp.slice(0, 7)}${c.aceiteEm ? "" : " · só desconta depois do aceite do colaborador"}` : ` — ${texto}`}`); }
    catch (e) { console.warn("[auditoria compra]", e.message); }
  };

  const aceitarCompra = async (id) => {
    const c = compras.find(x => x.id === id);
    if (!c || c.userId !== user.id || c.aceiteEm) throw new Error("Não achei essa compra para confirmar.");
    const agora = iso(new Date());
    if (!demo) await sbUpdate(sessao.token, "compras_colaborador", "id=eq." + id, { aceite_colaborador_em: agora });
    setCompras(cs => cs.map(x => x.id === id ? { ...x, aceiteEm: agora } : x));
    try { await auditar("compra_aceite", `${user.nome} autorizou descontar na folha a compra: ${c.descricao} · ${brl(c.valor)} em ${c.parcelas}x`); }
    catch (e) { console.warn("[auditoria compra]", e.message); }
  };

  const cancelarCompra = async (id) => {
    const c = compras.find(x => x.id === id);
    if (!c || !["pendente", "aprovada"].includes(c.status)) throw new Error("Essa compra já está encerrada.");
    const gestor = user.papel === "gestor";
    if (!gestor && !(c.userId === user.id && c.status === "pendente")) throw new Error("Depois de aprovada, só o gestor cancela.");
    if (!demo) await sbUpdate(sessao.token, "compras_colaborador", "id=eq." + id, { status: "cancelada" });
    setCompras(cs => cs.map(x => x.id === id ? { ...x, status: "cancelada" } : x));
    const nomeCol = usuarios.find(u => u.id === c.userId)?.nome || "colaborador";
    try { await auditar("compra_cancelada", `${user.nome} cancelou a compra de ${nomeCol}: ${c.descricao} · ${brl(c.valor)} (parcelas de meses já fechados continuam descontadas)`); }
    catch (e) { console.warn("[auditoria compra]", e.message); }
  };

  /* ---------- rescisao e exames ocupacionais (gestor) ---------- */
   const criarRescisao = async (dados) => {
      if (!uuidValido(dados.userId) && !demo) throw new Error("Colaborador invalido.");
      if (!dataValida(dados.dataDeslig)) throw new Error("Data de desligamento invalida.");
      if (!MOTIVOS_RESCISAO[dados.motivo]) throw new Error("Motivo de desligamento invalido.");
      const u = usuarios.find(x => x.id === dados.userId);
      if (!u) throw new Error("Colaborador nao encontrado.");
      const motivoInfo = MOTIVOS_RESCISAO[dados.motivo];
      const avisoTipo = motivoInfo.avisoDevido ? (dados.avisoTipo === "indenizado" ? "indenizado" : "trabalhado") : null;
      const calc = calcRescisao(u, dados.dataDeslig, dados.motivo, avisoTipo, { diasFeriasVencidas: dados.diasFeriasVencidas, decimoJaPago: dados.decimoJaPago });
      const linha = {
         usuario_id: u.id, data_desligamento: dados.dataDeslig, motivo: dados.motivo, aviso_tipo: avisoTipo,
         calculo: calc, total_proventos: calc.totalProventos, total_descontos: calc.totalDescontos, valor_liquido: calc.liquido,
         status: "rascunho", criado_por: user.id,
      };
      let novo;
      if (demo) novo = mapRescisao({ id: `r${Date.now()}`, ...linha, criado_em: iso(new Date()) });
      else { const [row] = await sbInsert(sessao.token, "rescisoes", [linha]); novo = mapRescisao(row); }
      setRescisoes(rs => [novo, ...rs]);
      try { await auditar("rescisao_criada", `${user.nome} calculou rescisao de ${u.nome} - motivo: ${motivoInfo.label} - desligamento ${fmtData(dados.dataDeslig)} - liquido estimado ${brl(calc.liquido)} (rascunho)`); }
      catch (e) { setErroDados(`Calculo salvo, mas a trilha de auditoria falhou (${mensagemAmigavel(e)}).`); }
      // O demissional entra na agenda sozinho: a NR-7 exige ASO no desligamento.
      await agendarExameAuto({ userId: u.id, tipo: "demissional", data: dados.dataDeslig, observacao: "Agendado automaticamente pela rescisao" });
      return novo;
   };
   
   const confirmarRescisao = async (id) => {
      const r = rescisoes.find(x => x.id === id);
      if (!r || r.status !== "rascunho") return;
      const agora = iso(new Date());
      if (!demo) await sbUpdate(sessao.token, "rescisoes", `id=eq.${id}`, { status: "confirmado", confirmado_em: agora });
      setRescisoes(rs => rs.map(x => x.id === id ? { ...x, status: "confirmado", confirmadoEm: agora } : x));
      try { await salvarUsuario(r.userId, { ativo: false }); } catch (e) { setErroDados(`Rescisao confirmada, mas a desativacao do cadastro falhou (${mensagemAmigavel(e)}) - desative manualmente em Equipe.`); }
      const nomeCol = usuarios.find(u => u.id === r.userId)?.nome || r.userId;
      try { await auditar("rescisao_confirmada", `${user.nome} CONFIRMOU a rescisao de ${nomeCol} - liquido ${brl(r.liquido)} - colaborador desativado`); }
      catch (e) { setErroDados(`Rescisao confirmada, mas a trilha de auditoria falhou (${mensagemAmigavel(e)}).`); }
   };
   
   const criarExame = async (dados) => {
      if (!uuidValido(dados.userId) && !demo) throw new Error("Colaborador invalido.");
      if (!TIPOS_EXAME[dados.tipo]) throw new Error("Tipo de exame invalido.");
      if (!dataValida(dados.data)) throw new Error("Data do exame invalida.");
      if (dados.resultado && !RESULTADOS_EXAME[dados.resultado]) throw new Error("Resultado de exame invalido.");
      const clinica = limparTexto(dados.clinica, LIMITES.nome) || null;
      const observacao = limparTexto(dados.observacao, LIMITES.obs) || null;
      const path = dados.anexo ? await sbUpload(sessao.token, dados.userId, dados.anexo) : null;
      const linha = { usuario_id: dados.userId, tipo: dados.tipo, data_exame: dados.data, resultado: dados.resultado || null, clinica, anexo_url: path, observacao, criado_por: user.id };
      let novo;
      if (demo) novo = mapExame({ id: `ex${Date.now()}`, ...linha, criado_em: iso(new Date()) });
      else { const [row] = await sbInsert(sessao.token, "exames_ocupacionais", [linha]); novo = mapExame(row); }
      setExamesOcupacionais(ex => [novo, ...ex]);
      const nomeCol = usuarios.find(u => u.id === dados.userId)?.nome || dados.userId;
      try { await auditar("exame_ocupacional_criado", `${user.nome} registrou exame ${TIPOS_EXAME[dados.tipo]} de ${nomeCol}${dados.resultado ? ` - resultado: ${RESULTADOS_EXAME[dados.resultado]}` : " - resultado pendente"}`); }
      catch (e) { setErroDados(`Exame registrado, mas a trilha de auditoria falhou (${mensagemAmigavel(e)}).`); }
      // Exame clinico lancado: o proximo periodico ja nasce agendado (PCMSO).
      if (EXAMES_QUE_VALEM_COMO_CLINICO.includes(dados.tipo) && dados.resultado && dados.resultado !== "inapto") {
         await agendarExameAuto({ userId: dados.userId, tipo: "periodico", data: dataISO(addMeses(dataLocal(dados.data), AGENDA_PCMSO_MESES)), observacao: "Proximo periodico agendado automaticamente (PCMSO)" });
      }
      return novo;
   };
   
   /* ---------- recrutamento, documentos e agenda de exame ---------- */
   // O curriculo e os documentos vao pro bucket privado. O candidato nao tem
   // login, entao o arquivo dele fica na pasta do gestor que subiu — e so o
   // gestor abre. Documento nunca e apagado por aqui: some do painel, fica no banco.
   const registrarDocumento = async (dados) => {
     if (!dados.tipo || !TIPOS_DOCUMENTO[dados.tipo]) throw new Error("Escolha o tipo do documento.");
     if (!dados.userId && !dados.candidatoId) throw new Error("Escolha de quem é o documento.");
     const path = dados.path || (dados.arquivo ? await sbUpload(sessao.token, user.id, dados.arquivo) : null);
     if (!path) throw new Error("Anexe o arquivo do documento.");
     const linha = { usuario_id: dados.userId || null, candidato_id: dados.candidatoId || null, tipo: dados.tipo, arquivo_url: path, nome_original: (dados.nomeOriginal || dados.arquivo?.name || "").slice(0, 180) || null, observacao: limparTexto(dados.observacao, LIMITES.obs) || null, criado_por: user.id };
     let novo;
     if (demo) novo = mapDocumento({ id: `d${Date.now()}`, ...linha, criado_em: iso(new Date()) });
     else { const [row] = await sbInsert(sessao.token, "documentos_rh", [linha]); novo = mapDocumento(row); }
     setDocumentosRH((ds) => [novo, ...ds]);
     const dono = dados.userId ? (usuarios.find((u) => u.id === dados.userId)?.nome || "colaborador") : (candidatos.find((c) => c.id === dados.candidatoId)?.nome || "candidato");
     try { await auditar("documento_anexado", `${user.nome} anexou ${TIPOS_DOCUMENTO[dados.tipo]} de ${dono}`); }
     catch (e) { console.warn("[auditoria documento]", e.message); }
     return novo;
   };

   const abrirDocumento = async (path) => {
     if (demo) throw new Error("Na demonstração os arquivos são fictícios: não há nada pra abrir.");
     const url = await sbUrlAssinada(sessao.token, path);
     window.open(url, "_blank", "noopener,noreferrer");
   };

   const criarCandidato = async (dados) => {
     const nome = limparTexto(dados.nome, LIMITES.nome);
     if (!nome || nome.length < 2) throw new Error("Informe o nome do candidato.");
     const email = limparTexto(dados.email, LIMITES.email).toLowerCase();
     if (email && !emailValido(email)) throw new Error("E-mail do candidato inválido.");
     const path = dados.curriculo ? await sbUpload(sessao.token, user.id, dados.curriculo) : null;
     const linha = { nome, email: email || null, telefone: limparTexto(dados.telefone, 40) || null, cargo: limparTexto(dados.cargo, LIMITES.cargo) || null, origem: limparTexto(dados.origem, LIMITES.cargo) || null, status: "recebido", curriculo_url: path, observacao: limparTexto(dados.observacao, LIMITES.obs) || null, criado_por: user.id };
     let novo;
     if (demo) novo = mapCandidato({ id: `c${Date.now()}`, ...linha, criado_em: iso(new Date()), atualizado_em: iso(new Date()) });
     else { const [row] = await sbInsert(sessao.token, "candidatos", [linha]); novo = mapCandidato(row); }
     setCandidatos((cs) => [novo, ...cs]);
     if (path) { try { await registrarDocumento({ candidatoId: novo.id, tipo: "curriculo", path, nomeOriginal: dados.curriculo.name }); } catch (e) { console.warn("[curriculo na pasta]", e.message); } }
     try { await auditar("candidato_criado", `${user.nome} cadastrou o candidato ${nome}${linha.cargo ? " para " + linha.cargo : ""}${path ? " com currículo anexado" : " sem currículo"}`); }
     catch (e) { console.warn("[auditoria candidato]", e.message); }
     return novo;
   };

   const mudarStatusCandidato = async (id, status) => {
     if (!STATUS_CANDIDATO[status]) throw new Error("Etapa inválida.");
     const agora = iso(new Date());
     if (!demo) await sbUpdate(sessao.token, "candidatos", `id=eq.${id}`, { status, atualizado_em: agora });
     setCandidatos((cs) => cs.map((c) => c.id === id ? { ...c, status, statusLabel: STATUS_CANDIDATO[status], atualizadoEm: agora } : c));
     const c = candidatos.find((x) => x.id === id);
     try { await auditar("candidato_etapa", `${user.nome} moveu ${c?.nome || id} para ${STATUS_CANDIDATO[status]}`); }
     catch (e) { console.warn("[auditoria etapa]", e.message); }
   };

   // Contratar = criar o convite ja com os dados do candidato. O acesso nasce
   // quando a pessoa usa o convite e escolhe a propria senha: o app nunca
   // cria conta por ela nem guarda senha de ninguem.
   const contratarCandidato = async (cand, dados) => {
     const conv = await criarConvite({ nome: cand.nome, email: dados.email || cand.email, cargo: dados.cargo || cand.cargo, tipo: "colaborador", dataAdmissao: dados.dataAdmissao });
     await mudarStatusCandidato(cand.id, "contratado");
     return conv;
   };

   // Exame agendado: data prevista, sem resultado. Vira realizado quando o ASO chega.
   const agendarExame = async (dados) => {
     if (!uuidValido(dados.userId) && !demo) throw new Error("Colaborador inválido.");
     if (!TIPOS_EXAME[dados.tipo]) throw new Error("Tipo de exame inválido.");
     if (!dataValida(dados.data)) throw new Error("Data prevista inválida.");
     const linha = { usuario_id: dados.userId, tipo: dados.tipo, data_exame: dados.data, data_prevista: dados.data, status: "agendado", resultado: null, clinica: limparTexto(dados.clinica, LIMITES.nome) || null, observacao: limparTexto(dados.observacao, LIMITES.obs) || null, criado_por: user.id };
     let novo;
     if (demo) novo = mapExame({ id: `ex${Date.now()}`, ...linha, criado_em: iso(new Date()) });
     else { const [row] = await sbInsert(sessao.token, "exames_ocupacionais", [linha]); novo = mapExame(row); }
     setExamesOcupacionais((es) => [novo, ...es]);
     const nomeCol = usuarios.find((u) => u.id === dados.userId)?.nome || dados.userId;
     try { await auditar("exame_agendado", `${user.nome} agendou exame ${TIPOS_EXAME[dados.tipo]} de ${nomeCol} para ${fmtData(dados.data)}${linha.clinica ? " na " + linha.clinica : ""}`); }
     catch (e) { console.warn("[auditoria exame agendado]", e.message); }
     return novo;
   };

   // Agendamento automatico: so cria se ainda nao existir um exame do mesmo tipo em aberto.
   const agendarExameAuto = async (dados) => {
      const { ignorarId, ...linha } = dados;
      const jaTem = examesOcupacionais.some((e) => e.id !== ignorarId && e.userId === linha.userId && e.tipo === linha.tipo && e.status === "agendado");
      if (jaTem) return null;
      try { return await agendarExame(linha); } catch (e) { console.warn("[exame automatico]", e.message); return null; }
   };
   const concluirExame = async (id, dados) => {
     if (!dataValida(dados.data)) throw new Error("Informe a data em que o exame foi feito.");
     if (!RESULTADOS_EXAME[dados.resultado]) throw new Error("Informe o resultado do exame.");
     const path = dados.anexo ? await sbUpload(sessao.token, user.id, dados.anexo) : null;
     const patch = { status: "realizado", data_exame: dados.data, resultado: dados.resultado };
     if (path) patch.anexo_url = path;
     if (!demo) await sbUpdate(sessao.token, "exames_ocupacionais", `id=eq.${id}`, patch);
     setExamesOcupacionais((es) => es.map((e) => e.id === id ? { ...e, status: "realizado", data: dados.data, resultado: dados.resultado, resultadoLabel: RESULTADOS_EXAME[dados.resultado], anexo: path ? { nome: dados.anexo.name, path } : e.anexo } : e));
     const ex = examesOcupacionais.find((e) => e.id === id);
     if (ex?.userId && path) { try { await registrarDocumento({ userId: ex.userId, tipo: "aso", path, nomeOriginal: dados.anexo.name }); } catch (e) { console.warn("[aso na pasta]", e.message); } }
     const nomeCol = usuarios.find((u) => u.id === ex?.userId)?.nome || "colaborador";
     try { await auditar("exame_concluido", `${user.nome} lançou o resultado do exame ${ex?.tipoLabel || ""} de ${nomeCol}: ${RESULTADOS_EXAME[dados.resultado]}`); }
     catch (e) { console.warn("[auditoria exame concluido]", e.message); }
     // Fechou um exame clinico: o proximo periodico ja nasce agendado (PCMSO).
     if (ex && EXAMES_QUE_VALEM_COMO_CLINICO.includes(ex.tipo) && dados.resultado !== "inapto") {
        await agendarExameAuto({ userId: ex.userId, tipo: "periodico", data: dataISO(addMeses(dataLocal(dados.data), AGENDA_PCMSO_MESES)), observacao: "Proximo periodico agendado automaticamente (PCMSO)", ignorarId: id });
     }
   };

   // A guia nao e paga aqui dentro: o pagamento acontece no banco ou com a
   // contabilidade. O app guarda a prova (data, valor e comprovante).
   const registrarPagamentoGuia = async (id, dados) => {
     const g = guias.find((x) => x.id === id);
     if (!dataValida(dados.pagoEm)) throw new Error("Informe a data do pagamento.");
     const valor = numeroValido(dados.valorPago, { min: 0.01 });
     if (valor === null) throw new Error("Informe o valor pago (maior que zero).");
     const path = dados.comprovante ? await sbUpload(sessao.token, user.id, dados.comprovante) : null;
     const patch = { status: "paga", pago_em: dados.pagoEm, valor_pago: valor, observacao: limparTexto(dados.observacao, LIMITES.obs) || null };
     if (path) patch.comprovante_url = path;
     if (!demo) await sbUpdate(sessao.token, "guias_fiscais", `id=eq.${id}`, patch);
     setGuias((gs) => gs.map((x) => x.id === id ? { ...x, status: "paga", pagoEm: dados.pagoEm, valorPago: valor, observacao: patch.observacao || "", comprovante: path ? { nome: dados.comprovante.name, path } : x.comprovante } : x));
     try { await auditar("guia_paga", `${user.nome} registrou o pagamento da guia ${g?.tipo || id} de ${brl(valor)} em ${fmtData(dados.pagoEm)}${path ? " com comprovante anexado" : " sem comprovante"}`); }
     catch (e) { console.warn("[auditoria pagamento guia]", e.message); }
   };
   // A linha digitavel vem da guia emitida no eSocial/DCTFWeb/Conectividade Social.
   // O app guarda o numero e deixa copiar: o pagamento acontece no banco, com o gestor.
   const salvarLinhaGuia = async (id, valor) => {
      const so = String(valor || "").replace(/\D/g, "");
      if (so && so.length !== 47 && so.length !== 48) throw new Error("A linha digitável tem 47 números (boleto) ou 48 (guia de arrecadação). Confira e tente de novo.");
      const g = guias.find((x) => x.id === id);
      if (!demo) await sbUpdate(sessao.token, "guias_fiscais", `id=eq.${id}`, { linha_digitavel: so || null });
      setGuias((gs) => gs.map((x) => x.id === id ? { ...x, linhaDigitavel: so } : x));
      try { await auditar("guia_linha_salva", `${user.nome} ${so ? "guardou" : "apagou"} a linha digitável da guia ${g?.tipo || id}`); }
      catch (e) { console.warn("[auditoria linha da guia]", e.message); }
   };
   /* ---------- aprovações do gestor ---------- */
  const decidir = async (categoria, id, aprovar) => {
    const mapa = {
      "Justificativas": { tabela: "justificativas", setLista: setJustificativas, lista: justificativas, status: aprovar ? "aprovada" : "rejeitada" },
      "Atestados": { tabela: "atestados", setLista: setAtestados, lista: atestados, status: aprovar ? "aprovado" : "rejeitado" },
      "Férias": { tabela: "ferias", setLista: setFerias, lista: ferias, status: aprovar ? "aprovado" : "rejeitado" },
    };
    const m = mapa[categoria];
    if (!m) return;
    const registro = m.lista.find(i => i.id === id); // o item decidido (pra saber DE QUEM é)
    try {
      if (!demo) await sbUpdate(sessao.token, m.tabela, `id=eq.${id}`, { status: m.status });
      m.setLista(l => l.map(i => i.id === id ? { ...i, status: m.status } : i));
      const alvo = usuarios.find(u => u.id === registro?.userId)?.nome || "colaborador";
      try { await auditar("aprovacao", `${user.nome} ${m.status === "aprovada" || m.status === "aprovado" ? "APROVOU" : "REJEITOU"} ${categoria} de ${alvo} (#${id})`); }
      catch (e) { console.warn("[auditoria aprovacao]", e.message); }
    } catch (e) { avisar(mensagemAmigavel(e, "ao atualizar")); }
  };

  /* ---------- LGPD ---------- */
  const consentir = async (aceito) => {
    try {
      if (!demo) await sbUpsert(sessao.token, "consentimentos_lgpd", [{ usuario_id: user.id, aceito, atualizado_em: iso(new Date()) }], "usuario_id");
      setUser(u => ({ ...u, consentimentoLGPD: aceito }));
      setUsuarios(us => us.map(u => u.id === user.id ? { ...u, consentimentoLGPD: aceito } : u));
      log("lgpd", aceito ? "Consentimento registrado" : "Consentimento revogado");
    } catch (e) { avisar(mensagemAmigavel(e, "ao registrar o consentimento")); }
  };

  /* ---------- foto de perfil (a propria; ninguem troca a de outro) ---------- */
  const salvarFotoPerfil = async (file, previewUrl) => {
    const aplicar = (patch) => {
      setUser((u) => ({ ...u, ...patch }));
      setUsuarios((us) => us.map((u) => u.id === user.id ? { ...u, ...patch } : u));
    };
    if (demo) { aplicar({ fotoPath: null, fotoUrl: file ? previewUrl : null }); return; }
    const antiga = user.fotoPath || null;
    if (!file) {
      await sbRpc(sessao.token, "definir_minha_foto", { p_path: null });
      if (antiga) sbApagarFotoPerfil(sessao.token, antiga).catch(() => {});
      aplicar({ fotoPath: null, fotoUrl: null });
      log("perfil", "Foto de perfil removida");
      return;
    }
    const problema = validarFotoPerfil(file);
    if (problema) throw new Error(problema);
    const blob = await redimensionarFotoPerfil(file);
    const path = caminhoFotoPerfil(user.id, Date.now());
    await sbUploadFotoPerfil(sessao.token, path, blob);
    try {
      await sbRpc(sessao.token, "definir_minha_foto", { p_path: path });
    } catch (e) {
      sbApagarFotoPerfil(sessao.token, path).catch(() => {});
      if (/definir_minha_foto|foto_path|PGRST|404/.test(e.message || ""))
        throw new Error("A foto de perfil ainda não foi ligada no sistema. Peça ao gestor para aplicar a atualização (foto de perfil) e tente de novo.");
      throw e;
    }
    if (antiga && antiga !== path) sbApagarFotoPerfil(sessao.token, antiga).catch(() => {});
    aplicar({ fotoPath: path, fotoUrl: previewUrl || null });
    log("perfil", "Foto de perfil atualizada");
  };

  const salvarConsImagem = async (cftvCiente, autorizada) => {
    const agora = iso(new Date());
    if (!demo) await sbUpsert(sessao.token, "consentimentos_imagem", [{ usuario_id: user.id, cftv_ciente: cftvCiente, imagem_autorizada: autorizada, atualizado_em: agora }], "usuario_id");
    setConsImagem((cs) => [...cs.filter((c) => c.userId !== user.id), { userId: user.id, cftvCiente, autorizada, atualizadoEm: agora }]);
    log("lgpd", `Termo de imagem: CFTV ${cftvCiente ? "ciente" : "sem ciência"} · divulgação ${autorizada ? "AUTORIZADA" : "NÃO autorizada"}`);
  };

  /* ---------- correcao de ponto ---------- */
  const nomeDeUsuario = (id) => (usuarios.find((u) => u.id === id) || {}).nome || "colaborador";

  const pedirAjuste = async (pedido) => {
    const erro = validarAjuste(pedido, registrosBrutos);
    if (erro) throw new Error(erro);
    const agora = iso(new Date());
    const linha = {
      usuario_id: pedido.userId,
      solicitante_id: user.id,
      dia: pedido.dia,
      acao: pedido.acao,
      tipo: pedido.acao === "excluir" ? null : pedido.tipo,
      marcacao_ts: pedido.alvoTs || null,
      hora_nova: pedido.acao === "excluir" ? null : new Date(pedido.horaNova).toISOString(),
      motivo: limparTexto(pedido.motivo, LIMITES.obs),
      status: "pendente",
      criado_em: agora,
    };
    let salvo = { ...linha, id: "local-" + Date.now() };
    if (!demo) {
      const r = await sbInsert(sessao.token, "ajustes_ponto", [linha]);
      if (Array.isArray(r) && r[0]) salvo = r[0];
    }
    const novo = mapAjuste(salvo);
    setAjustes((as) => [novo, ...as]);
    log("ajuste_pedido", "Correção de ponto pedida para " + fmtData(pedido.dia + "T12:00:00") + " (" + nomeDeUsuario(pedido.userId) + "): " + resumoAjuste(novo) + " — " + novo.motivo);
    return novo;
  };

  const decidirAjuste = async (id, status, resposta) => {
    const texto = limparTexto(resposta || "", LIMITES.obs).trim();
    if (status === "recusado" && texto.length < 5) throw new Error("Diga em uma linha por que está recusando — o colaborador precisa saber o motivo.");
    const alvo = ajustes.find((a) => a.id === id);
    if (!alvo) throw new Error("Esse pedido não está mais na fila. Atualize a página.");
    const agora = iso(new Date());
    if (!demo) await sbUpdate(sessao.token, "ajustes_ponto", "id=eq." + id, { status, resposta: texto || null, decidido_por: user.id, decidido_em: agora });
    setAjustes((as) => as.map((a) => (a.id === id ? { ...a, status, resposta: texto, decididoPor: user.id, decididoEm: agora } : a)));
    log("ajuste_decidido", "Correção de ponto de " + nomeDeUsuario(alvo.userId) + " em " + fmtData(alvo.dia + "T12:00:00") + " (" + resumoAjuste(alvo) + "): " + status.toUpperCase() + (texto ? " — " + texto : ""));
  };

  const salvarAceite = async (tipo, ref, status, obs) => {
    const agora = iso(new Date());
    if (!demo) await sbUpsert(sessao.token, 'aceites', [{ usuario_id: user.id, tipo, referencia: ref, status, observacao: obs || null, criado_em: agora }], 'usuario_id,tipo,referencia');
    setAceites((as) => [...as.filter((a) => !(a.userId === user.id && a.tipo === tipo && a.ref === ref)), { userId: user.id, tipo, ref, status, obs: obs || '', em: agora }]);
    log('aceite', tipo === 'conduta'
      ? `Código de conduta aceito (versão ${ref})`
      : `Espelho de ${rotuloComp(ref)}: ${status === 'aceito' ? 'conferido e aceito' : 'CONTESTADO'}${obs ? ' — ' + obs : ''}`);
  };

  /* ---------- exportações fiscais ---------- */
  const cpfDe = (userId) => usuarios.find(u => u.id === userId)?.cpf || "";

  const exportarAFD = async () => {
    // Portaria 671: em batida offline, tsMarcacao (quando bateu) difere de tsGravacao (quando gravou).
    const marcacoes = registrosBrutos.filter(r => r.nsr).map(r => ({
      nsr: r.nsr, cpf: cpfDe(r.userId),
      tsMarcacao: r.tsOriginal || r.ts,
      tsGravacao: r.criadoEm || r.tsOriginal || r.ts,
      coletor: "02", offline: !!r.offline,
    }));
    const { conteudo, nomeArquivo } = await gerarAFDReal(CONFIG_FISCAL, marcacoes);
    baixarArquivo(conteudo, nomeArquivo);
    log("export", `AFD gerado (leiaute 003): ${nomeArquivo} · ${marcacoes.length} marcações tipo 7 com cadeia SHA-256`);
  };

  const exportarAEJ = () => {
    const vinculos = usuarios.map((u, i) => ({ id: i + 1, cpf: u.cpf, nome: u.nome }));
    const vincDe = (userId) => vinculos[usuarios.findIndex(u => u.id === userId)]?.id;
    const marcacoesAej = [];
    usuarios.forEach(u => {
      const dias = agruparPorDia(registros, u.id);
      Object.values(dias).forEach(regs => {
        let seqE = 0, seqS = 0;
        [...regs].sort((a, b) => new Date(a.ts) - new Date(b.ts)).forEach(r => {
          const seq = r.tipo === "entrada" ? ++seqE : ++seqS;
          marcacoesAej.push({ vinculoId: vincDe(u.id), ts: r.ts, tpMarc: r.tipo === "entrada" ? "E" : "S", seq, fonte: r.ajustada ? "I" : "O", codHor: codHorarioDe(r.ts), motivo: r.ajustada ? "Saída automática corrigida com justificativa" : "" });
        });
      });
    });
    const ausencias = [
      ...faltas.filter(f => !f.justificada).map(f => ({ vinculoId: vincDe(f.userId), tipo: "2", data: f.data })),
      ...folgas.filter(f => f.status === "aprovada").map(f => ({ vinculoId: vincDe(f.userId), tipo: "3", data: f.dataFolga, qtMinutos: Math.round(f.horas * 60), tipoMovBH: 2 })), // compensação do BH
    ];
    const ts = registros.map(r => new Date(r.ts));
    const periodo = { ini: ts.length ? new Date(Math.min(...ts)) : new Date(), fim: ts.length ? new Date(Math.max(...ts)) : new Date() };
    const { conteudo, nomeArquivo } = gerarAEJReal(CONFIG_FISCAL, vinculos, HORARIOS_CONTRATUAIS, marcacoesAej, ausencias, periodo);
    baixarArquivo(conteudo, nomeArquivo);
    log("export", `AEJ gerado (leiaute 001): ${nomeArquivo} · ${vinculos.length} vínculos · ${marcacoesAej.length} marcações`);
  };

  if (!user && conviteToken) return <TelaConvite token={conviteToken} onConcluir={concluirConvite} onVoltar={() => { try { window.history.replaceState({}, "", window.location.pathname); } catch {} window.location.reload(); }} />;
  if (!user && restaurando) return (
    <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, maxWidth: 380, boxSizing: "border-box", textAlign: "center", padding: 30 }}>
        <div style={{ fontSize: 34 }}>⏳</div>
        <div style={{ ...S.display, fontSize: 18, color: C.branco, marginTop: 10 }}>Retomando sua sessão</div>
        <p style={{ fontSize: 13, color: C.cinza, marginTop: 8, lineHeight: 1.6 }}>Um instante — você deixou este aparelho conectado.</p>
      </div>
    </div>
  );
  if (!user) return <Login onSupabase={entrarSupabase} onDemo={entrarDemo} onReset={(email) => sbResetSenha(email)} />;

  if (sessaoExpirada) return (
    <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, maxWidth: 420, boxSizing: "border-box", textAlign: "center", padding: 30 }}>
        <div aria-hidden="true" style={{ width: 44, height: 4, borderRadius: 999, background: C.amarelo, margin: "0 auto 16px" }} />
        <div style={{ ...S.display, fontSize: 20, color: C.branco, marginTop: 8 }}>Sessão expirada</div>
        <p style={{ fontSize: 13.5, color: C.branco, marginTop: 10, lineHeight: 1.6 }}>
          Por segurança, o acesso expira depois de um tempo de inatividade. Entre de novo pra continuar — nada do que você registrou foi perdido.
        </p>
        <button style={{ ...S.btn, width: "100%", marginTop: 18 }} onClick={() => { setSessaoExpirada(false); sair(); }}>Entrar novamente</button>
      </div>
    </div>
  );

  // Gate LGPD: colaborador sem consentimento registrado vê o termo ANTES de qualquer tela (primeiro acesso).
  // Gestor não coleta biometria/geo pra si, então não é bloqueado.
  if (user.papel !== "gestor" && !user.consentimentoLGPD) return <GateConsentimentoLGPD user={user} onAceitar={() => consentir(true)} onSair={sair} />;

  /* Menu enxuto (pedido do dono, 11/11/2026): o colaborador ve so o essencial; nada foi removido, o resto esta em
     "Meus pedidos" (justificar, atestado, ferias, banco de horas, compras) e em "Mais". */
  const PEDIDOS_TELAS = [["justificar", "Explicar uma falta"], ["atestados", "Enviar atestado"], ["ferias", "Férias"], ["banco", "Banco de horas"], ["compras", "Minhas compras"]];
  const MAIS_TELAS = [["cadastro", "Meu cadastro"], ["premio", "Prêmio"], ["game", "Meus pontos"], ["time", "Nosso time"], ["feedback", "Meu feedback"], ["lgpd", "LGPD"]];
  const emPedidos = tela === "pedidos" || PEDIDOS_TELAS.some(([k]) => k === tela);
  const emMais = MAIS_TELAS.some(([k]) => k === tela);
  const menu = [
    ["ponto", "Bater ponto"], ["espelho", "Meus horários"], ["pedidos", "Meus pedidos"], ["holerite", "Contracheque"],
    ...(user.papel === "gestor" ? [["gestor", "Painel do gestor"]] : []),
  ];
  const capituloAba = { ponto: "Hoje", espelho: "Horários", pedidos: "Pedidos", holerite: "Pagamento",
    gestor: "Gestor", justificar: "Pedidos", atestados: "Pedidos", ferias: "Pedidos", banco: "Pedidos",
    compras: "Pedidos", cadastro: "Meu ponto", premio: "Meu ponto", game: "Meu ponto", time: "Meu ponto",
    feedback: "Ajuda", lgpd: "Ajuda" }[tela] || "Ponto Renovar";
  const fecharMais = () => {
    setMaisAberto(false);
    setTimeout(() => {
      const b = document.querySelector('.pr-mobile-nav button[aria-haspopup="dialog"]');
      if (b) b.focus();
    }, 0);
  };
  const irPara = (k) => { setTela(k); setMaisAberto(false); };

  return (
    <div style={S.app}>
      <a className="pr-skip" href="#conteudo">Pular para o conteúdo</a>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&family=Inter:wght@400;600;700&display=swap');
        @media print { .no-print { display:none!important } body { background:#fff } }
        /* Campos de largura total contam a borda e o espaço interno dentro dos 100%; sem isto passam da tela no celular. */
        input[style*="width: 100%"], select[style*="width: 100%"], textarea[style*="width: 100%"] { box-sizing: border-box; max-width: 100%; }
        /* ---- Toques de app: sem realce cinza ao tocar e sem atraso de 300ms ---- */
        html { -webkit-text-size-adjust: 100%; scroll-behavior: smooth; }
        button, a, [role="button"] { -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
        /* ---- Responsivo: o celular e o aparelho principal (batida com biometria e no telefone) ---- */
        @media (max-width: 820px) {
          .layout { flex-direction: column !important; min-height: 100dvh; }
          /* barra do app: fica grudada no topo, com vidro fosco */
          .sidebar {
            box-sizing: border-box;
            position: sticky; top: 0; z-index: 60;
            width: 100% !important; border-right: none !important;
            border-bottom: 1px solid rgba(255,255,255,.09) !important;
            padding: calc(env(safe-area-inset-top, 0px) + 10px) 12px 0 !important;
            background: rgba(16,26,40,.86);
            -webkit-backdrop-filter: saturate(180%) blur(14px);
            backdrop-filter: saturate(180%) blur(14px);
            box-shadow: 0 10px 26px -16px rgba(0,0,0,.95);
            display: grid !important;
            grid-template-columns: auto 1fr auto;
            grid-template-areas: "logo status perfil" "menu menu menu";
            align-items: center; column-gap: 10px;
          }
          .sidebar > * { min-width: 0; }
          .topo-logo { grid-area: logo; font-size: 17px !important; line-height: 1.05 !important; }
          .topo-logo br { display: none; }
          .topo-logo span { margin-left: 4px; }
          .topo-empresa { display: none !important; }
          .topo-status { grid-area: status; margin-top: 0 !important; overflow: hidden; text-align: center; }
          .topo-status span { font-size: 12px !important; white-space: nowrap; }
          .perfil { grid-area: perfil; margin-top: 0 !important; border-top: none !important; padding-top: 0 !important; display: flex; align-items: center; gap: 8px; }
          .perfil > div:first-child > div:last-child { display: none; }
          .perfil > div:first-child > div:first-child { width: 44px !important; height: 44px !important; font-size: 14px; }
          .perfil > button { width: auto !important; min-height: 44px !important; padding: 0 12px !important; font-size: 12px !important; }
          /* o menu vira uma fita de atalhos que rola de lado, em vez de ocupar a tela toda */
          .sidebar .menu {
            grid-area: menu; flex-direction: row !important; flex-wrap: nowrap !important;
            overflow-x: auto; overscroll-behavior-x: contain; scroll-snap-type: x proximity;
            -webkit-overflow-scrolling: touch;
            gap: 8px !important; margin: 10px -12px 0 !important; padding: 2px 12px 10px !important;
            scrollbar-width: none;
            -webkit-mask-image: linear-gradient(90deg, #000 0, #000 calc(100% - 26px), transparent 100%);
            mask-image: linear-gradient(90deg, #000 0, #000 calc(100% - 26px), transparent 100%);
          }
          .sidebar .menu::-webkit-scrollbar { display: none; }
          .sidebar .menu button {
            flex: 0 0 auto !important; min-width: 0 !important; width: auto !important;
            white-space: nowrap; padding: 0 14px !important; min-height: 48px !important;
            font-size: 13px !important; border-radius: 999px !important;
            scroll-snap-align: center; text-align: center !important;
          }
          .sidebar .rodape-empresa { display: none; }
          .conteudo { padding: 14px 12px calc(24px + env(safe-area-inset-bottom, 0px)) !important; max-width: 100% !important; overflow-wrap: anywhere; }
          .conteudo * { min-width: 0; }
          .conteudo h1 { font-size: 20px !important; line-height: 1.15 !important; }
          .conteudo h2 { font-size: 16px !important; }
          .conteudo img, .conteudo canvas, .conteudo svg, .conteudo video { max-width: 100%; height: auto; }
          /* nenhuma grade de duas colunas cabe num celular: viram uma coluna sozinhas */
          .conteudo div[style*="grid-template-columns"] { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)) !important; }
          .conteudo div[style*="grid-template-columns"] > * { min-width: 0; }
          table { font-size: 12px !important; }
          /* tabela larga rola de lado (como as demais) em vez de quebrar palavra no meio ("COLAB ORADO R") */
          .conteudo table { display: block; max-width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; }
          .conteudo th, .conteudo td { overflow-wrap: normal; word-break: normal; }
          /* campos de largura fixa dentro de linhas que quebram: ocupam a linha inteira em vez de ficarem desalinhados */
          .conteudo input:not([type="checkbox"]):not([type="radio"]):not([type="file"]), .conteudo select { flex-grow: 1; max-width: 100%; }
        }
        @media (max-width: 380px) {
          .topo-status { display: none !important; }
          .topo-logo { font-size: 16px !important; }
          .sidebar .menu button { font-size: 12.5px !important; padding: 0 12px !important; }
          .conteudo { padding-left: 10px !important; padding-right: 10px !important; }
        }
        @media (max-height: 480px) and (orientation: landscape) {
          .sidebar { position: static !important; }
        }
        /* tabelas largas (folha, espelho) rolam em vez de estourar a tela */
        .rolagem-x { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        /* Área de toque: WCAG 2.2 (2.5.8) pede 24x24 CSS px; iOS recomenda 44 e Android 48.
           Botões pequenos do painel ficavam em ~22px de altura — difícil de acertar no celular. */
        button, select, input[type="checkbox"], input[type="file"] + label, label > input[type="checkbox"] {
          min-height: 44px;
        }
        input[type="checkbox"] { min-width: 22px; width: 22px; height: 22px; }
        @media (max-width: 820px) {
          button { min-height: 48px; }         /* alvo confortável no celular */
          input, select { min-height: 46px; font-size: 16px !important; } /* 16px evita zoom automático no iOS */
        }
        /* foco visível para navegação por teclado (acessibilidade) */
        button:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible {
          outline: 3px solid #ffb38a; outline-offset: 2px; border-radius: 6px;
        }`}</style>
      <div className="layout" style={{ display: "flex", minHeight: "100vh" }}>
        <aside className="no-print sidebar" style={{ width: 230, background: C.carvao, borderRight: "1px solid rgba(191,227,227,.18)", padding: 18, flexShrink: 0 }}>
          <div className="topo-logo" style={{ ...S.display, fontSize: 22, color: C.branco, lineHeight: 1 }}>PONTO<br /><span style={{ color: C.menta }}>RENOVAR</span></div>
          <div className="topo-empresa" style={{ fontSize: 12, color: C.cinza, marginTop: 6 }}>{EMPRESA.nome}</div>
          <div className="topo-status" style={{ marginTop: 8 }}>
            {demo
              ? <span style={S.tag(C.grafite, C.cinza)}>modo de demonstração</span>
              : <span style={S.tag(C.grafite, C.verde)}>● conectado</span>}
          </div>
          <div className="menu" role="navigation" aria-label="Menu principal" style={{ marginTop: 18, display: "flex", flexDirection: "column", gap: 6 }}>
            {menu.map(([k, label]) => { const ativo = k === "pedidos" ? emPedidos : tela === k; return (
              <button key={k} onClick={() => setTela(k)} style={{ ...S.btnGhost, textAlign: "left", background: ativo ? C.grafite : "transparent", borderColor: ativo ? C.bordaForte : "#2f5558" }}>{label}</button>
            ); })}
            <BotaoAbrirConteudo user={user} variante="menu" />
            <button aria-expanded={maisAberto || emMais} onClick={() => setMaisAberto((v) => !v)} style={{ ...S.btnGhost, textAlign: "left", background: "transparent", borderColor: "#2f5558", color: C.cinza }}>{(maisAberto || emMais) ? "▾ Mais" : "▸ Mais"}</button>
            {(maisAberto || emMais) && MAIS_TELAS.map(([k, label], i) => (
              <span key={k} style={{ display: "contents" }}>
                {(i === 0 || i === 4) && <span aria-hidden="true" style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: C.cinza, padding: "8px 4px 0" }}>{i === 0 ? "Meu ponto" : "Ajuda"}</span>}
                <button onClick={() => setTela(k)} style={{ ...S.btnGhost, textAlign: "left", fontSize: 13, background: tela === k ? C.grafite : "transparent", borderColor: tela === k ? C.bordaForte : "#2f5558" }}>{label}</button>
              </span>
            ))}
          </div>
          <div className="perfil" style={{ marginTop: 26, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 14 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <AvatarFoto pessoa={user} token={sessao?.token} tamanho={44} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{user.nome}</div>
                <div style={{ fontSize: 12, color: C.cinza }}>{user.papel === "gestor" ? "Gestor" : "Colaborador"}{user.matricula ? ` · ${user.matricula}` : ""}</div>
              </div>
            </div>
            <button style={{ ...S.btnGhost, marginTop: 12, width: "100%", fontSize: 13 }} aria-label="Sair da conta" onClick={sair}>Sair</button>
            <div className="rodape-empresa" style={{ marginTop: 14, fontSize: 12, color: C.cinza, lineHeight: 1.6, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
              <b style={{ color: C.branco }}>{EMPRESA.nome}</b><br />
              CNPJ {EMPRESA.cnpj}<br />
              {EMPRESA.endereco}<br />
              CEP {EMPRESA.cep}
            </div>
          </div>
        </aside>
        <main id="conteudo" tabIndex={-1} className="conteudo" role="main" style={{ flex: 1, padding: 28, maxWidth: 980 }}>
          {erroDados && <div role="alert" style={{ ...S.card, marginBottom: 14, padding: 12, borderLeft: `4px solid ${C.vermelho}`, fontSize: 13 }}>⚠️ {erroDados} <button style={{ ...S.btnGhost, marginLeft: 10, padding: "4px 10px", fontSize: 12 }} onClick={() => carregarDados(sessao?.token, user)}>Tentar de novo</button></div>}
          <div aria-live="polite" aria-atomic="false" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            {fila.length > 0 ? `${fila.length} batidas aguardando envio.` : ""}
            {sessaoExpirada ? "Sessão expirada." : ""}
            {erroDados || ""}
          </div>
          {aviso && (
            <div role="alert" style={{ ...S.card, marginBottom: 14, padding: 12, borderLeft: `4px solid ${aviso.tipo === "ok" ? C.verde : C.vermelho}`, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: 1, fontSize: 13, lineHeight: 1.55 }}>{aviso.tipo === "ok" ? "✔" : "⚠️"} {aviso.texto}</div>
              <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => setAviso(null)} aria-label="Fechar aviso">Fechar</button>
            </div>
          )}
          {atualizacaoPronta && (
            <div style={{ ...S.card, marginBottom: 14, padding: 12, borderLeft: "4px solid " + C.azul, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: 1, fontSize: 13, lineHeight: 1.55 }}>Uma versão nova do app já está pronta neste aparelho.</div>
              <button style={{ ...S.btn, padding: "6px 14px", fontSize: 12 }} onClick={() => window.location.reload()}>Atualizar agora</button>
              <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => setAtualizacaoPronta(false)} aria-label="Adiar atualização">Depois</button>
            </div>
          )}
          {carregandoSecundarios && (
            <div style={{ ...S.card, marginBottom: 14, padding: 9, fontSize: 12, color: C.cinza, display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: "50%", background: C.amarelo, opacity: 0.8 }} />
              Carregando relatórios, folha e histórico em segundo plano — você já pode bater o ponto normalmente.
            </div>
          )}
          {(fila.length > 0 || !online) && (
            <div style={{ ...S.card, marginBottom: 14, padding: 12, borderLeft: `4px solid ${fila.length ? C.amarelo : C.cinza}` }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <div style={{ flex: 1, fontSize: 13, lineHeight: 1.55 }}>
                  {!online && <div style={{ color: C.branco, fontWeight: 700 }}>📴 Sem conexão no momento</div>}
                  {fila.length > 0 ? (
                    <>
                      <b>{fila.length} batida(s) aguardando envio.</b> Elas <b>já estão registradas</b> com o horário do momento em que você bateu — vão pro servidor sozinhas assim que a rede voltar.
                      {!storageDisponivel() && <div style={{ color: C.vermelho, marginTop: 4 }}>⚠️ Este navegador bloqueia o armazenamento local: mantenha o app aberto até a fila esvaziar, senão as batidas pendentes se perdem.</div>}
                      {fila.some(i => i.tentativas > 2) && <div style={{ color: C.cinza, marginTop: 4, fontSize: 12 }}>Motivo da última falha: {mensagemAmigavel(fila.find(i => i.ultimoErro)?.ultimoErro)}</div>}
                    </>
                  ) : <span style={{ color: C.cinza }}>Nenhuma batida pendente.</span>}
                </div>
                {fila.length > 0 && (
                  <button style={{ ...S.btn, padding: "7px 14px", fontSize: 12, opacity: enviandoFila ? 0.6 : 1 }} disabled={enviandoFila} onClick={() => enviarFila(false)}>
                    {enviandoFila ? "⏳ Enviando…" : "Tentar enviar agora"}
                  </button>
                )}
              </div>
              {fila.length > 0 && (
                <div style={{ marginTop: 8, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 8 }}>
                  {fila.slice(0, 4).map(i => (
                    <div key={i.cliente_uuid} style={{ fontSize: 12, color: C.cinza, padding: "3px 0" }}>
                      ⏳ {i.tipo === "entrada" ? "Entrada" : "Saída"} · {fmtData(i.ts)} às {fmtHora(i.ts)}{i.tentativas ? ` · ${i.tentativas} tentativa(s)` : ""}
                    </div>
                  ))}
                  {fila.length > 4 && <div style={{ fontSize: 12, color: C.cinza }}>+ {fila.length - 4} outra(s)</div>}
                </div>
              )}
            </div>
          )}
          {lembrete && (
            <div style={{ ...S.card, marginBottom: 14, padding: 12, borderLeft: `4px solid ${C.dourado}`, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ flex: 1, fontSize: 13 }}><b>{lembrete.titulo}</b> — {lembrete.corpo}</div>
              <button style={{ ...S.btn, padding: "6px 14px", fontSize: 12 }} onClick={() => { setLembrete(null); setTela("ponto"); }}>Bater ponto</button>
              <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => setLembrete(null)}>Dispensar</button>
            </div>
          )}
          {saidasPend.some(p => p.userId === user.id && !p.confirmada) && (
            <BannerSaidasAuto pendencias={saidasPend.filter(p => p.userId === user.id && !p.confirmada)} onConfirmar={confirmarSaida} onCorrigir={corrigirSaida} />
          )}
          {salvando && <div style={{ ...S.card, marginBottom: 14, padding: 10, fontSize: 13, color: C.cinza }}>⏳ Salvando no banco…</div>}
          <div key={tela} className="pr-corte-aba" data-videoclip={tela}>
          <span className="pr-capitulo-aba" aria-hidden="true">{capituloAba}</span>
          {PEDIDOS_TELAS.some(([k]) => k === tela) && <button className="no-print" style={{ ...S.btnGhost, marginBottom: 12, padding: "6px 12px", fontSize: 12, minHeight: 48 }} onClick={() => setTela("pedidos")}>← Meus pedidos</button>}
          {tela === "pedidos" && <TelaPedidos itens={PEDIDOS_TELAS} onIr={setTela} resumo={resumoPedidosPonto([justificativas, atestados, ferias, ajustes, folgas, compras].map((lista) => (lista || []).filter((x) => x && x.userId === user.id)))} />}
          {tela === "ponto" && <TelaPonto {...{ user, relogio, registros, faltas, fluxoPonto, setFluxoPonto, geo, comprovante, iniciarBatida, concluirBatida, locais, bloqueioGeo, notifStatus, onPedirNotif: pedirPermissaoNotif, credenciais: credenciais.filter(c => c.userId === user.id), onIrConfigurar: () => setTela("lgpd"), onAbrirRoteiro: () => setTela("time"), acoes, onAlternarCombinado: alternarCombinado, token: sessao?.token, demo, onRegistrarSemLocalizacao: registrarSemLocalizacao, respostas: rit.respostas || [], salas, presencas, presencaNoBanco, onEntrarSala: entrarNaSala }} />}
          {tela === "espelho" && <TelaEspelho user={user} registros={registros} exportarAFD={exportarAFD} exportarAEJ={exportarAEJ} aceites={aceites} onAceitar={salvarAceite} ajustes={ajustes.filter((a) => a.userId === user.id)} onPedirAjuste={pedirAjuste} />}
          {tela === "justificar" && <TelaJustificar {...{ user, justificativas, onEnviar: enviarJustificativa }} />}
          {tela === "atestados" && <TelaAtestados {...{ user, atestados, onEnviar: enviarAtestado }} />}
          {tela === "ferias" && <TelaFerias {...{ user, ferias, agendarFerias }} />}
          {tela === "banco" && <TelaBanco {...{ user, registros, faltas, folgas, onSolicitar: solicitarFolga }} />}
          {tela === "cadastro" && <TelaMeuCadastro user={user} cadastro={cadastros.find(c => c.userId === user.id) || null} noBanco={cadastroNoBanco} demo={demo} onSalvar={salvarCadastro} token={sessao?.token} onSalvarFoto={salvarFotoPerfil} />}
          {tela === "holerite" && <TelaHolerite user={user} vtCustoMensal={custoVT(vtLinhas.filter(l => l.userId === user.id), cadastros.find(c => c.userId === user.id)?.vtDias ?? VT_DIAS_PADRAO).custoMensal} folhasPg={folhasPg.filter(f => f.userId === user.id)} adiantamentos={adiantamentos.filter(a => a.userId === user.id)} compras={compras.filter(c => c.userId === user.id)} onAssinarFolha={assinarContrachequeGovBr} />}
          {tela === "compras" && <TelaCompras {...{ user, compras, noBanco: comprasNoBanco, demo, onRegistrar: registrarCompra, onAceitar: aceitarCompra, onCancelar: cancelarCompra }} folhasPg={folhasPg.filter(f => f.userId === user.id)} />}
          {tela === "premio" && <TelaPremio user={user} registros={registros} faltas={faltas} />}
          {tela === "game" && <TelaGame user={user} registros={registros} faltas={faltas} rankingUsuarios={rankingUsuarios} />}
          {tela === "time" && <TelaTime user={user} usuarios={usuarios} acoes={acoes} onCriar={criarCombinado} onAlternar={alternarCombinado} acoesNoBanco={acoesNoBanco} salas={salas} onSalvarSalas={salvarSalas} semente={semente} registros={registros} faltas={faltas} onGerarAta={gerarAta} rit={rit} onConquista={publicarConquista} onElogio={registrarElogio} onMotivadores={salvarMotivadores} onSortearAnjo={sortearAnjoRodada} onResponder={responderPerguntas} />}
          {tela === "feedback" && <TelaFeedback user={user} registros={registros} faltas={faltas} />}
          {tela === "lgpd" && <TelaLGPD user={user} onConsentir={consentir} credenciais={credenciais.filter(c => c.userId === user.id)} onCadastrarBio={cadastrarBiometria} onRemoverBio={removerBiometria} imagem={consImagem.find((c) => c.userId === user.id)} onSalvarImagem={salvarConsImagem} aceiteConduta={aceites.find((a) => a.userId === user.id && a.tipo === "conduta")} onAceitar={salvarAceite} />}
          {tela === "gestor" && user.papel === "gestor" && (
            /* acesso pelo papel real do usuário autenticado (tipo=gestor no banco, garantido por RLS) — sem senha extra */
            <TelaGestor {...{ acoes, respostas: rit.respostas || [], atas: rit.atas || [], usuarios, registros, faltas, justificativas, atestados, ferias, logs, decidir, locais, onCriarLocal: criarLocal, onDesativarLocal: desativarLocal, convites, onCriarConvite: criarConvite, onSalvarUsuario: salvarUsuario, gestorId: user.id, token: sessao?.token, folgas, onDecidirFolga: decidirFolga, folhasPg, adiantamentos, guias, onGerarFolha: gerarFolha, onEditarFolha: editarFolha, onFecharFolha: fecharFolha, onCriarAdiant: criarAdiantamento, onCancelarAdiant: cancelarAdiantamento, compras, comprasNoBanco, onRegistrarCompra: registrarCompra, onDecidirCompra: decidirCompra, onCancelarCompra: cancelarCompra, rescisoes, examesOcupacionais, onCriarRescisao: criarRescisao, onConfirmarRescisao: confirmarRescisao, onCriarExame: criarExame, onAgendarExame: agendarExame, onConcluirExame: concluirExame, candidatos, documentosRH, onCriarCandidato: criarCandidato, onMudarStatusCandidato: mudarStatusCandidato, onContratarCandidato: contratarCandidato, onAnexarDocumento: registrarDocumento, onAbrirArquivo: abrirDocumento, onRegistrarPagamentoGuia: registrarPagamentoGuia, onSalvarLinhaGuia: salvarLinhaGuia, consImagem, aceites, ajustes, onDecidirAjuste: decidirAjuste, demo, cadastrosPack: { cadastros, salHist, vtLinhas, dependentes, esocialRegs, cadastroNoBanco: cadastroNoBanco || demo, cadHandlers: { salvarCadastro, salvarCpf, lancarSalario, adicionarLinhaVT, removerLinhaVT, mudarDiasVT, salvarDependente, removerDependente, desligarColaborador, reativarColaborador, registrarNaCarteira, confirmarESocial } } }} />
          )}
          </div>
        </main>
      </div>
      {/* Celular: navegacao embaixo, na zona do polegar. O topo fica so com
          logo + Sair; nada de menu horizontal cortado nem botao inalcançavel. */}
      {maisAberto && (
        <div className="pr-gaveta-fundo pr-mais-fundo no-print" data-gaveta-aberta="mais"
          onMouseDown={(e) => { if (e.target === e.currentTarget) fecharMais(); }}>
          <section className="pr-gaveta-painel pr-mobile-mais pr-mais-etapa4" role="dialog" aria-modal="true"
            aria-label="Mais opções" data-etapa4="mais" data-gaveta="mais"
            onKeyDown={(e) => {
              if (e.key === "Escape") { e.preventDefault(); fecharMais(); }
              else prenderFocoGaveta(e, e.currentTarget);
            }}>
            <span className="pr-gaveta-alca" aria-hidden="true" />
            <div className="pr-gaveta-topo">
              <h2 className="pr-gaveta-titulo">Mais</h2>
              <button type="button" className="pr-gaveta-fechar" autoFocus onClick={fecharMais} aria-label="Fechar Mais">✕ Fechar</button>
            </div>
            <div className="pr-gaveta-corpo">
              {user.papel === "gestor" && (
                <>
                  <div className="pr-gaveta-grupo" aria-hidden="true">Gestor</div>
                  <button type="button" className={"pr-hub-card" + (tela === "gestor" ? " ativo" : "")} style={{ "--i": 0 }} onClick={() => irPara("gestor")}>
                    <span>Painel do gestor</span><small>Equipe, pedidos e folha</small>
                  </button>
                  <div className="pr-gaveta-grupo" aria-hidden="true">Apps · área do gestor</div>
                  <BotaoAbrirConteudo user={user} variante="mais" />
                </>
              )}
              <div className="pr-gaveta-grupo" aria-hidden="true">Meu ponto</div>
              {MAIS_TELAS.slice(0, 4).map(([k, label], i) => (
                <button key={k} type="button" className={"pr-gaveta-item" + (tela === k ? " ativo" : "")} style={{ "--i": i + 2 }} onClick={() => irPara(k)}>{label}</button>
              ))}
              <div className="pr-gaveta-grupo" aria-hidden="true">Ajuda</div>
              {MAIS_TELAS.slice(4).map(([k, label], i) => (
                <button key={k} type="button" className={"pr-gaveta-item" + (tela === k ? " ativo" : "")} style={{ "--i": i + 6 }} onClick={() => irPara(k)}>{label}</button>
              ))}
            </div>
            <button type="button" className="pr-gaveta-voltar" onClick={fecharMais}>← Voltar</button>
          </section>
        </div>
      )}
      <nav className="pr-mobile-nav no-print" aria-label="Menu principal do celular">
        <button type="button" className={tela === "ponto" ? "ativo" : ""} aria-current={tela === "ponto" ? "page" : undefined} onClick={() => { setTela("ponto"); setMaisAberto(false); }}>Bater ponto</button>
        <button type="button" className={tela === "espelho" ? "ativo" : ""} aria-current={tela === "espelho" ? "page" : undefined} onClick={() => { setTela("espelho"); setMaisAberto(false); }}>Horários</button>
        <button type="button" className={emPedidos ? "ativo" : ""} aria-current={emPedidos ? "page" : undefined} onClick={() => { setTela("pedidos"); setMaisAberto(false); }}>Pedidos</button>
        <button type="button" className={tela === "holerite" ? "ativo" : ""} aria-current={tela === "holerite" ? "page" : undefined} aria-label="Contracheque" onClick={() => { setTela("holerite"); setMaisAberto(false); }}>Pagamento</button>
        <button type="button" className={(maisAberto || emMais || tela === "gestor") ? "ativo" : ""} aria-expanded={maisAberto} aria-haspopup="dialog" onClick={() => setMaisAberto((v) => !v)}>Mais</button>
      </nav>
    </div>
  );
}

/* ================= Telas ================= */
function BannerSaidasAuto({ pendencias, onConfirmar, onCorrigir }) {
  const [corrigindo, setCorrigindo] = useState(null); // { id, hora, just }
  const [erro, setErro] = useState(null);
  const [salvandoId, setSalvandoId] = useState(null);
  const confirmar = async (id) => {
    if (salvandoId) return;
    setSalvandoId(id); setErro(null);
    try { await onConfirmar(id); }
    catch (e) { setErro(mensagemAmigavel(e, "ao confirmar")); }
    finally { setSalvandoId(null); }
  };
  const salvarCorrecao = async () => {
    if (salvandoId) return;
    setSalvandoId(corrigindo.id); setErro(null);
    try { await onCorrigir(corrigindo.id, corrigindo.hora, corrigindo.just); setCorrigindo(null); }
    catch (e) { setErro(mensagemAmigavel(e)); }
    finally { setSalvandoId(null); }
  };
  return (
    <div style={{ ...S.card, marginBottom: 14, borderLeft: `4px solid ${C.dourado}` }}>
      <div style={{ ...S.display, fontSize: 14, color: C.branco }}>⚠️ Saída preenchida automaticamente — confirme ou corrija</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 0" }}>Você não registrou a saída nesses dias e o sistema preencheu o horário oficial de fechamento. Confirmar (ou corrigir com justificativa) evita disputa sobre um horário que foi apenas estimado.</p>
      {pendencias.map(p => (
        <div key={p.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "9px 0" }}>
          {corrigindo?.id === p.id ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontSize: 13 }}><b>{fmtData(p.data + "T12:00:00")}</b> — saía real:</span>
              <input type="time" style={{ ...S.input, width: 120 }} value={corrigindo.hora} onChange={e => setCorrigindo({ ...corrigindo, hora: e.target.value })} />
              <input style={{ ...S.input, width: 260 }} placeholder="Justificativa (obrigatória)" value={corrigindo.just} onChange={e => setCorrigindo({ ...corrigindo, just: e.target.value })} />
              <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: salvandoId ? 0.6 : 1 }} disabled={!!salvandoId} onClick={salvarCorrecao}>{salvandoId === corrigindo.id ? "⏳ Salvando…" : "Salvar correção"}</button>
              <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => { setCorrigindo(null); setErro(null); }}>Cancelar</button>
            </div>
          ) : (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span style={{ fontSize: 13 }}><b>{fmtData(p.data + "T12:00:00")}</b> — saída automática registrada às <b>{p.saida}</b></span>
              <span style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                <button style={{ ...S.btnGhost, borderColor: C.verde, color: C.verde, padding: "6px 12px", fontSize: 12, opacity: salvandoId ? 0.6 : 1 }} disabled={!!salvandoId} onClick={() => confirmar(p.id)}>{salvandoId === p.id ? "⏳ Salvando…" : "✔ Confirmar horário"}</button>
                <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} aria-label="Corrigir horário da saída automática" onClick={() => setCorrigindo({ id: p.id, hora: p.saida, just: "" })}>✎ Corrigir</button>
              </span>
            </div>
          )}
        </div>
      ))}
      {erro && <p style={{ fontSize: 12, color: C.vermelho, marginTop: 6 }}>{erro}</p>}
    </div>
  );
}

function TelaConvite({ token, onConcluir, onVoltar }) {
  const [conv, setConv] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    (async () => {
      try {
        // Busca por RPC com o token exato: a view pública foi revogada porque permitia
        // a qualquer anônimo LISTAR todos os convites pendentes (nome, e-mail, tipo e token).
        if (!uuidValido(token)) throw new Error("Link de convite inválido.");
        const rows = await sbRpc(null, "convite_por_token", { p_token: token });
        if (!rows.length) setErro("Convite não encontrado, já utilizado ou expirado. Peça um novo link ao gestor.");
        else setConv(mapConvite(rows[0]));
      } catch (e) { setErro(mensagemAmigavel(e, "ao verificar o convite")); }
      finally { setCarregando(false); }
    })();
  }, [token]);
  const concluir = async () => {
    if (enviando) return;
    if (senha.length < 8) { setErro("A senha precisa ter no mínimo 8 caracteres."); return; }
    if (senha !== senha2) { setErro("As senhas não conferem."); return; }
    setEnviando(true); setErro(null);
    try { await onConcluir(conv, senha); }
    catch (e) { setErro(mensagemAmigavel(e)); }
    finally { setEnviando(false); }
  };
  const rotuloConvite = { display: "block", textAlign: "left", fontSize: 13, fontWeight: 700, color: C.branco, margin: "14px 0 6px" };
  const campoConvite = { ...S.input, fontSize: 16, minHeight: 52, boxSizing: "border-box" };
  return (
    <div className="pr-login" style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box" }}>
      <main className="pr-login-card" style={{ ...S.card, width: 460, maxWidth: "100%", boxSizing: "border-box", padding: "clamp(24px, 6vw, 40px)", borderRadius: 24 }}>
        <div aria-hidden="true" style={{ width: 44, height: 4, borderRadius: 999, background: C.amarelo, marginBottom: 18 }} />
        <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: C.cinza }}>Renovar Tech · Jornada</div>
        <h1 className="pr-login-titulo" style={{ ...S.display, fontSize: "clamp(30px, 9vw, 40px)", color: C.branco, lineHeight: 1.02, margin: "8px 0 0" }}>PONTO <span style={{ color: C.menta }}>RENOVAR</span></h1>
        <p style={{ fontSize: 14, color: C.cinza, margin: "10px 0 0", lineHeight: 1.55 }}>Convite para criar sua conta.</p>
        {carregando && <p role="status" style={{ color: C.cinza, marginTop: 24, fontSize: 14 }}>Verificando convite…</p>}
        {!carregando && conv && (
          <div style={{ marginTop: 20 }}>
            <CartaoBoasVindas nome={conv.nome} />
            <div style={{ background: C.grafite, border: "1px solid " + C.borda, borderRadius: 14, padding: 14, fontSize: 14, lineHeight: 1.8, marginTop: 14 }}>
              <b>{conv.nome}</b><br />
              {conv.email}<br />
              {conv.cargo && <>{conv.cargo}<br /></>}
              {conv.dataAdmissao && <>Admissão: {fmtData(conv.dataAdmissao)}<br /></>}
              {conv.tipo === "gestor" ? "Gestor" : "Colaborador"} · expira em {fmtData(conv.expiraEm)}
            </div>
            <label htmlFor="convite-senha" style={rotuloConvite}>Crie uma senha</label>
            <input id="convite-senha" name="new-password" autoComplete="new-password" type="password" style={campoConvite} placeholder="Mínimo 8 caracteres" value={senha} onChange={e => { setSenha(e.target.value); setErro(null); }} />
            <label htmlFor="convite-senha2" style={rotuloConvite}>Repita a senha</label>
            <input id="convite-senha2" name="new-password-confirm" autoComplete="new-password" type="password" style={campoConvite} placeholder="Repita a senha" value={senha2} onChange={e => { setSenha2(e.target.value); setErro(null); }} onKeyDown={e => e.key === "Enter" && concluir()} />
            <button style={{ ...S.btn, marginTop: 16, width: "100%", minHeight: 52, fontSize: 15, opacity: enviando ? 0.6 : 1 }} disabled={enviando} onClick={concluir}>
              {enviando ? "Criando conta…" : "Criar minha conta e entrar"}
            </button>
          </div>
        )}
        {erro && <p role="alert" style={{ color: C.branco, background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.55)", borderRadius: 12, padding: "12px 14px", fontSize: 13.5, margin: "16px 0 0", lineHeight: 1.55 }}>{erro}</p>}
        <button style={{ ...S.btnGhost, fontSize: 13, width: "100%", minHeight: 48, marginTop: 16 }} onClick={onVoltar}>Ir para o login normal</button>
      </main>
    </div>
  );
}

/* Backoff local de login. IMPORTANTE (honestidade): isto é uma barreira de USABILIDADE
   contra tentativa manual repetida — some se a página for recarregada e não protege
   contra ataque direto à API. A proteção real contra força bruta é do lado do servidor:
   os limites nativos do Supabase Auth (por IP/e-mail) + "Leaked password protection". */
const _tentativasLogin = { n: 0, bloqueadoAte: 0 };

function Login({ onSupabase, onDemo, onReset }) {
  /* Modo PRODUÇÃO por padrão: login real por e-mail + senha, sem contas pré-listadas
     (não expor e-mails da equipe numa página pública). Demonstração fica discreta, opt-in. */
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [mostrarDemo, setMostrarDemo] = useState(false);
  const [lembrar, setLembrar] = useState(true);   // padrao ligado: e um app de celular, aberto varias vezes por dia
  const [segundosBloqueio, setSegundosBloqueio] = useState(Math.max(0, Math.ceil((_tentativasLogin.bloqueadoAte - Date.now()) / 1000)));
  useEffect(() => {
    if (segundosBloqueio <= 0) return;
    const t = setInterval(() => setSegundosBloqueio(s => (s <= 1 ? 0 : s - 1)), 1000);
    return () => clearInterval(t);
  }, [segundosBloqueio]);
  const [modoReset, setModoReset] = useState(false);
  const [msgReset, setMsgReset] = useState(null);
  const enviarReset = async () => {
    const e = email.trim().toLowerCase();
    if (!e) { setMsgReset({ ok: false, txt: "Informe seu e-mail acima pra receber o link de redefinição." }); return; }
    setCarregando(true); setMsgReset(null);
    try { await onReset(e); setMsgReset({ ok: true, txt: `Se houver conta para ${e}, enviamos um link de redefinição. Confira seu e-mail (inclusive spam).` }); }
    catch (err) { setMsgReset({ ok: false, txt: mensagemAmigavel(err) }); }
    finally { setCarregando(false); }
  };
  const entrar = async () => {
    const e = limparTexto(email, LIMITES.email).toLowerCase();
    if (!e || !senha) { setErro("Falta preencher: digite seu e-mail e sua senha."); return; }
    if (!emailValido(e)) { setErro("Esse e-mail parece incompleto. Confira se tem @ e tente de novo."); return; }
    if (segundosBloqueio > 0) return;
    setCarregando(true); setErro(null);
    try {
      await onSupabase(e, senha, lembrar);
      _tentativasLogin.n = 0; _tentativasLogin.bloqueadoAte = 0;
    } catch (err) {
      _tentativasLogin.n += 1;
      if (_tentativasLogin.n >= 3) {
        // 3ª falha: 15s · 4ª: 30s · 5ª: 60s … teto de 5 min
        const espera = Math.min(15 * Math.pow(2, _tentativasLogin.n - 3), 300);
        _tentativasLogin.bloqueadoAte = Date.now() + espera * 1000;
        setSegundosBloqueio(espera);
      }
      const rede = err instanceof TypeError || /fetch|network/i.test(err.message);
      setErro(rede
        ? "Não foi possível conectar ao servidor. Verifique sua internet e tente de novo. (Se estiver abrindo o arquivo dentro de um preview, use o endereço publicado.)"
        : mensagemAmigavel(err, "ao entrar"));
    } finally { setCarregando(false); }
  };
  const rotuloCampo = { display: "block", textAlign: "left", fontSize: 13, fontWeight: 700, color: C.branco, marginBottom: 6 };
  const campoLogin = { ...S.input, fontSize: 16, minHeight: 52, boxSizing: "border-box" };
  return (
    <div className="pr-login" style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box" }}>
      <main className="pr-login-card" style={{ ...S.card, width: 460, maxWidth: "100%", boxSizing: "border-box", padding: "clamp(24px, 6vw, 40px)", borderRadius: 24 }}>
        {/* PONTOS-DE-LUZ-0201: onda em silencio que acorda quando a pessoa digita a senha */}
        <CenaDePontos cena="onda" estado={senha ? 1 : 0} altura="clamp(110px, 32vw, 160px)" estilo={{ marginBottom: 8 }} />
        <div aria-hidden="true" style={{ width: 44, height: 4, borderRadius: 999, background: C.amarelo, marginBottom: 18 }} />
        <div className="pr-login-topo">
          <div className="pr-login-topo-texto">
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.14em", textTransform: "uppercase", color: C.cinza }}>Renovar Tech · Jornada</div>
            <h1 style={{ ...S.display, fontSize: "clamp(30px, 9vw, 40px)", color: C.branco, lineHeight: 1.02, margin: "8px 0 0" }}>PONTO <span style={{ color: C.menta }}>RENOVAR</span></h1>
            <p style={{ fontSize: 14, color: C.cinza, margin: "10px 0 0", lineHeight: 1.55 }}>Entre para bater seu ponto e ver seus horários.</p>
          </div>
          <RelogioCamadasLogin />
        </div>
        <div style={{ marginTop: 26, display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label htmlFor="campo-email" style={rotuloCampo}>Seu e-mail</label>
            <input id="campo-email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false}
              style={campoLogin} type="email" placeholder="voce@renovartech.com.br" value={email}
              autoFocus={typeof window !== "undefined" && window.matchMedia("(pointer: fine) and (hover: hover) and (min-width: 821px)").matches}
              aria-invalid={!!erro} aria-describedby={erro ? "erro-login" : undefined}
              onChange={e => { setEmail(e.target.value); setErro(null); }} onKeyDown={e => e.key === "Enter" && entrar()} />
          </div>
          <div>
            <label htmlFor="campo-senha" style={rotuloCampo}>Senha</label>
            <input id="campo-senha" name="password" autoComplete="current-password" type="password" style={campoLogin} placeholder="Sua senha" value={senha}
              aria-invalid={!!erro} aria-describedby={erro ? "erro-login" : undefined}
              onChange={e => { setSenha(e.target.value); setErro(null); }} onKeyDown={e => e.key === "Enter" && entrar()} />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: C.cinza, textAlign: "left", cursor: "pointer", minHeight: 44 }}>
            <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} aria-label="Manter conectado neste aparelho"
              style={{ width: 22, height: 22, flex: "0 0 auto", accentColor: C.menta, cursor: "pointer" }} />
            <span>Manter conectado neste aparelho <span style={{ opacity: 0.75 }}>— desmarque se for um computador compartilhado</span></span>
          </label>
          <button style={{ ...S.btn, width: "100%", minHeight: 56, fontSize: 17, opacity: carregando || segundosBloqueio > 0 ? 0.6 : 1 }} disabled={carregando || segundosBloqueio > 0} onClick={entrar}>
            {carregando ? "Entrando…" : segundosBloqueio > 0 ? `Aguarde ${segundosBloqueio}s` : "Entrar"}
          </button>
          {segundosBloqueio > 0 && <p style={{ fontSize: 12.5, color: C.cinza, lineHeight: 1.55, margin: 0 }}>Muitas tentativas seguidas. Espere o contador zerar — se esqueceu a senha, use o link abaixo.</p>}
          {!modoReset ? (
            <button style={{ background: "none", border: "none", color: C.branco, fontSize: 15, fontWeight: 700, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, minHeight: 48, padding: "10px 4px", alignSelf: "flex-start" }} onClick={() => { setModoReset(true); setMsgReset(null); }}>Esqueci minha senha</button>
          ) : (
            <div style={{ padding: 14, background: C.grafite, border: "1px solid " + C.borda, borderRadius: 14 }}>
              <div style={{ fontSize: 13, color: C.branco, fontWeight: 700, marginBottom: 4 }}>Redefinir senha</div>
              <div style={{ fontSize: 12.5, color: C.cinza, lineHeight: 1.55, marginBottom: 10 }}>Digite seu e-mail no campo acima e receba por e-mail um link para criar uma nova senha.</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button style={{ ...S.btn, flex: 1, minHeight: 48, padding: "10px 14px", fontSize: 13.5, opacity: carregando ? 0.6 : 1 }} disabled={carregando} onClick={enviarReset}>{carregando ? "Enviando…" : "Enviar link de redefinição"}</button>
                <button style={{ ...S.btnGhost, minHeight: 48, padding: "10px 14px", fontSize: 13.5 }} onClick={() => { setModoReset(false); setMsgReset(null); }}>Cancelar</button>
              </div>
              {msgReset && <p role="status" style={{ fontSize: 13, color: msgReset.ok ? C.verde : C.vermelho, margin: "10px 0 0", lineHeight: 1.55 }}>{msgReset.txt}</p>}
            </div>
          )}
        </div>
        <div style={{ marginTop: 4, padding: "12px 14px", background: "rgba(255,255,255,0.03)", border: "1px solid " + C.borda, borderRadius: 12 }}>
          <b style={{ fontSize: 14, color: C.branco }}>Primeiro acesso?</b>
          <p style={{ fontSize: 13.5, color: C.cinza, lineHeight: 1.55, margin: "4px 0 0" }}>Você entra pelo link de convite que o gestor te mandou — é nele que você cria sua senha. Não recebeu, ou o link venceu? Fale com seu gestor e peça um novo.</p>
        </div>
        {erro && <p id="erro-login" role="alert" style={{ color: C.branco, background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.55)", borderRadius: 12, padding: "12px 14px", fontSize: 13.5, margin: "16px 0 0", lineHeight: 1.55 }}>{erro}</p>}
        <p style={{ fontSize: 12, color: C.cinza, margin: "16px 0 0", lineHeight: 1.55 }}>Sua senha é só sua: ninguém da empresa consegue ver ela.</p>
        <div style={{ marginTop: 16, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 12 }}>
          {!mostrarDemo ? (
            <button style={{ background: "none", border: "none", color: C.cinza, fontSize: 13, cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3, minHeight: 44, padding: "10px 4px" }} onClick={() => setMostrarDemo(true)}>
              Ver como funciona, com dados de mentira
            </button>
          ) : (
            <div>
              <div style={{ fontSize: 12.5, color: C.cinza, marginBottom: 10 }}>Dados de mentira, só para conhecer. Nada é gravado de verdade:</div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {USUARIOS_SEED.map(u => (
                  <button key={u.id} style={{ ...S.btnGhost, minHeight: 48, fontSize: 13, padding: "10px 14px" }} onClick={() => onDemo(u)}>
                    {u.nome.split(" ")[0]}{u.papel === "gestor" ? " (gestor)" : ""}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        <div style={{ fontSize: 12, color: C.cinza, marginTop: 16, lineHeight: 1.65, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 12 }}>
          <b style={{ color: C.branco }}>{EMPRESA.nome}</b> · CNPJ {EMPRESA.cnpj}<br />
          {EMPRESA.endereco} · CEP {EMPRESA.cep}<br />
          {EMPRESA.ramo}
        </div>
      </main>
    </div>
  );
}

/* Relogio com vida propria. Antes o horario ficava no estado do topo do app,
   entao o app INTEIRO era redesenhado 1x por segundo - em celular fraco e isso
   que da a sensacao de travamento. Agora so este pedacinho pisca a cada
   segundo; o resto da tela redesenha a cada 20 segundos. */
/* ================= Pecas visuais com relevo =================
   O app e escuro e chapado por natureza. Estas pecas dao volume sem imagem
   nenhuma: tudo e gradiente, sombra interna e sombra externa — ou seja, zero
   download extra, nada pra CSP barrar e funciona offline igual. */

/* Anel de progresso com conic-gradient: um circulo pintado ate X graus e um
   disco escuro por cima deixando so a borda a mostra. Mais leve que SVG. */
function AnelProgresso({ pct, tamanho, espessura, cor, children }) {
  const t = tamanho || 210;
  const e = espessura || 11;
  const p = Math.max(0, Math.min(100, pct || 0));
  const cc = cor || C.amarelo;
  return (
    <div className="pr-anel" style={{ position: "relative", width: t, height: t, margin: "0 auto", borderRadius: "50%", background: `conic-gradient(from -90deg, ${cc} ${p * 3.6}deg, rgba(255,255,255,0.055) 0deg)`, boxShadow: `0 0 0 1px ${C.borda}, 0 22px 44px -20px rgba(0,0,0,0.8)` }}>
      <div style={{ position: "absolute", top: e, right: e, bottom: e, left: e, borderRadius: "50%", background: `radial-gradient(130% 130% at 50% 0%, ${C.grafite}, ${C.preto})`, boxShadow: "inset 0 3px 12px rgba(0,0,0,0.6), inset 0 -1px 0 rgba(255,255,255,0.05)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3 }}>
        {children}
      </div>
    </div>
  );
}

/* Cartao do momento: chegou, esta em jornada ou encerrou o dia. */
function CartaoMomento({ nome, doDia }) {
  const agora = new Date();
  const lista = doDia || [];
  const ult = lista.reduce((m, r) => (!m || new Date(r.ts).getTime() > new Date(m.ts).getTime() ? r : m), null);
  const fase = !ult ? "chegada" : (ult.tipo === "entrada" ? "jornada" : "saida");
  const pn = primeiroNome(nome);
  const cor = fase === "saida" ? C.azul : (fase === "jornada" ? C.verde : C.dourado);
  /* Ponto de estado em vez de emoji: le em qualquer horario e nao vira aviso cru. */
  const titulo = fase === "chegada"
    ? `${saudacaoDaHora(agora)}${pn ? ", " + pn : ""}!`
    : fase === "jornada"
      ? `Você entrou às ${fmtHora(ult.ts)}`
      : `Você saiu às ${fmtHora(ult.ts)}`;
  const frase = fase === "saida"
    ? fraseDoDia(FRASES_SAIDA, nome, agora)
    : fase === "jornada"
      ? fraseDoDia(DICAS_PAUSA, nome + "|pausa", agora)
      : fraseDoDia(FRASES_CHEGADA, nome, agora);
  return (
    <div className="pr-relevo" style={{ ...S.card, marginTop: 12, padding: 14, display: "flex", gap: 14, alignItems: "center", borderLeft: `3px solid ${cor}` }}>
      <div className="pr-medalha" aria-hidden="true" style={{ background: C.grafite, border: "1px solid " + C.bordaForte }}><span style={{ width: 14, height: 14, borderRadius: "50%", background: cor, boxShadow: "0 0 0 5px rgba(255,255,255,0.05)" }} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ ...S.display, fontSize: 16, color: C.branco }}>{titulo}</div>
        <p style={{ fontSize: 13, color: C.branco, margin: "4px 0 0", lineHeight: 1.6 }}>{frase}</p>
      </div>
    </div>
  );
}

/* Hidratacao e pausa. Contador do dia guardado SO no aparelho; o aviso do
   celular sai do proprio app e nada disso chega ao gestor nem ao servidor. */
/* ================= Detalhe recolhido =================
   Aviso legal e explicacao longa nao podem sumir: protegem a empresa e
   informam quem quiser ler. Mas nao precisam gritar em toda abertura de
   tela. Ficam atras de um toque, no <details> nativo do HTML - acessivel,
   sem estado, funciona com teclado e ate com JS quebrado. */
function Detalhes({ titulo, children }) {
  return (
    <details className="pr-detalhes">
      <summary>{titulo}</summary>
      <div className="pr-detalhes-corpo">{children}</div>
    </details>
  );
}

function CartaoBemEstar({ userId }) {
  const [meta, setMeta] = useState(() => aguaLerMeta(userId));
  const [copos, setCopos] = useState(() => aguaLer(userId));
  useEffect(() => { setMeta(aguaLerMeta(userId)); setCopos(aguaLer(userId)); }, [userId]);
  useEffect(() => {
    const t = setInterval(() => {
      const hr = new Date().getHours();
      if (hr < 8 || hr >= 18) return;
      if (aguaLer(userId) >= aguaLerMeta(userId)) return;
      try {
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          notificarAparelho("Hora de beber \u00e1gua \uD83D\uDCA7", "Um copo agora e o dia rende melhor. Toque pra marcar no app.", "agua");
        }
      } catch {}
    }, AGUA_INTERVALO_MIN * 60000);
    return () => clearInterval(t);
  }, [userId]);
  const hr = new Date().getHours();
  const esperado = hr <= 8 ? 0 : Math.min(meta, Math.round(((hr - 8) / 10) * meta));
  const atrasado = copos < esperado;
  const pct = meta > 0 ? Math.min(100, (copos / meta) * 100) : 0;
  /* Nada de texto embaixo da barra: o cartao inteiro se explica pelos copos. */
  return (
    <div className="pr-relevo" style={{ ...S.card, padding: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ ...S.display, fontSize: 14, color: C.agua }}>💧 Hidratação de hoje</div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }} title="Meta de copos por dia">
          <button style={{ ...S.btnGhost, width: 44, minHeight: 44, padding: 0, fontSize: 16, lineHeight: 1 }} aria-label="Diminuir a meta de copos" onClick={() => setMeta(aguaGravarMeta(userId, meta - 1))}>−</button>
          <span style={{ fontSize: 12, color: C.cinza, minWidth: 62, textAlign: "center" }}>meta {meta} copos</span>
          <button style={{ ...S.btnGhost, width: 44, minHeight: 44, padding: 0, fontSize: 16, lineHeight: 1 }} aria-label="Aumentar a meta de copos" onClick={() => setMeta(aguaGravarMeta(userId, meta + 1))}>+</button>
        </div>
      </div>
      <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 14 }}>
        {Array.from({ length: meta }, (_, i) => (
          <button key={i} className="pr-copo" aria-pressed={i < copos} aria-label={`Marcar ${i + 1} copo(s) de \u00e1gua`}
            onClick={() => setCopos(aguaGravar(userId, i < copos ? i : i + 1))}
            style={{ width: 36, height: 44, borderRadius: "6px 6px 11px 11px", cursor: "pointer", border: "1px solid " + (i < copos ? C.agua : C.bordaForte),
              background: i < copos ? "linear-gradient(180deg, rgba(56,189,248,0.30), #0EA5E9)" : "linear-gradient(180deg, rgba(255,255,255,0.05), rgba(0,0,0,0.20))",
              boxShadow: i < copos ? "inset 0 1px 0 rgba(255,255,255,0.55), 0 8px 16px -8px rgba(56,189,248,0.85)" : "inset 0 1px 0 rgba(255,255,255,0.06), inset 0 -2px 6px rgba(0,0,0,0.35)" }} />
        ))}
      </div>
      <div style={{ textAlign: "right", fontSize: 12, color: atrasado ? C.agua : C.cinza, marginTop: 12 }}>{copos * AGUA_COPO_ML} / {meta * AGUA_COPO_ML} ml</div>
      <div style={{ background: "rgba(255,255,255,0.06)", borderRadius: 999, height: 7, marginTop: 6, overflow: "hidden", boxShadow: "inset 0 1px 3px rgba(0,0,0,0.55)" }}>
        <div style={{ width: pct + "%", height: "100%", borderRadius: 999, background: "linear-gradient(90deg, #0EA5E9, " + C.agua + ")", boxShadow: "0 0 14px rgba(56,189,248,0.65)" }} />
      </div>
    </div>
  );
}

/* Primeiro contato de quem foi contratado: a tela do convite. */
function CartaoBoasVindas({ nome }) {
  const pn = primeiroNome(nome);
  return (
    <div className="pr-relevo" style={{ marginTop: 16, borderRadius: 16, padding: 16, background: "linear-gradient(180deg, rgba(0,103,102,0.30), rgba(0,103,102,0.08))", border: "1px solid " + C.bordaForte, boxShadow: C.sombra3d }}>
      <div style={{ ...S.display, fontSize: 16, color: C.branco }}>Bem-vindo(a){pn ? ", " + pn : ""}!</div>
      <p style={{ fontSize: 13, color: C.branco, margin: "6px 0 0", lineHeight: 1.65 }}>{fraseDoDia(FRASES_BOAS_VINDAS, nome, new Date())}</p>
    </div>
  );
}

/* Desligamento: o app nao manda nada pra ninguem. Oferece um texto sobrio pro
   gestor copiar e enviar do jeito dele. Despedida e conversa de pessoa. */
function CartaoDespedida({ usuarios = [], rescisoes = [] }) {
  const [copiado, setCopiado] = useState(null);
  const nomeDe = (id) => (usuarios.find((u) => u.id === id) || {}).nome || id;
  const recentes = rescisoes.slice().sort((a, b) => String(b.dataDeslig).localeCompare(String(a.dataDeslig))).slice(0, 3);
  if (!recentes.length) return null;
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🤝 Mensagem de despedida (sugestão)</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        O sistema não envia nada por conta própria. Se fizer sentido, copie o texto e mande você mesmo — desligamento é conversa de pessoa, não de software.
      </p>
      {recentes.map((r) => {
        const nm = nomeDe(r.userId);
        const txt = primeiroNome(nm) + ", " + fraseDoDia(FRASES_DESPEDIDA, nm, new Date());
        return (
          <div key={r.id} style={{ borderTop: "1px solid " + C.borda, padding: "10px 0", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <b style={{ fontSize: 13.5 }}>{nm}</b>
              <p style={{ fontSize: 12.5, color: C.branco, margin: "4px 0 0", lineHeight: 1.6 }}>{txt}</p>
            </div>
            <button style={{ ...S.btnGhost, padding: "7px 12px", fontSize: 12 }} onClick={async () => {
              try { await navigator.clipboard.writeText(txt); setCopiado(r.id); } catch { setCopiado("erro"); }
            }}>{copiado === r.id ? "\u2714 Copiada" : "Copiar"}</button>
          </div>
        );
      })}
      {copiado === "erro" && <p style={{ fontSize: 12, color: C.vermelho, margin: "8px 0 0" }}>Não foi possível copiar neste navegador — selecione o texto na mão.</p>}
    </div>
  );
}

function RelogioVivo() {
  const [agora, setAgora] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  /* Quanto do expediente de hoje ja passou. Sem prop nenhuma de proposito: o
     componente se resolve sozinho e o pai nao redesenha por causa do relogio. */
  const exp = expedienteDoDia(agora);
  const minAgora = agora.getHours() * 60 + agora.getMinutes();
  const temJanela = exp.entradaMin != null && exp.saidaMin != null && exp.saidaMin > exp.entradaMin;
  const pct = temJanela ? ((minAgora - exp.entradaMin) / (exp.saidaMin - exp.entradaMin)) * 100 : 0;
  const hh = (m) => String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0");
  const legenda = !temJanela
    ? "hoje você não trabalha"
    : minAgora < exp.entradaMin
      ? "come\u00e7a \u00e0s " + hh(exp.entradaMin)
      : minAgora >= exp.saidaMin
        ? "o dia de trabalho acabou"
        : "faltam " + hh(exp.saidaMin - minAgora) + " pra " + hh(exp.saidaMin);
  const corAnel = !temJanela ? C.cinza : (pct >= 100 ? C.verde : C.menta);
  return (
    <>
      <AnelProgresso pct={pct} tamanho={typeof window !== "undefined" && window.matchMedia("(max-width: 820px)").matches ? 132 : 176} espessura={11} cor={corAnel}>
        <div className="pr-relogio" style={{ ...S.display, fontSize: 31, color: C.branco, lineHeight: 1, whiteSpace: "nowrap" }}>{agora.toLocaleTimeString("pt-BR")}</div>
        <div style={{ fontSize: 12, color: C.cinza, letterSpacing: "0.04em" }}>{legenda}</div>
      </AnelProgresso>
      <div style={{ color: C.cinza, marginTop: 10, fontSize: 14 }}>{agora.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}</div>
    </>
  );
}

/* Sua semana: leitura dos ultimos 7 dias da semana corrente (seg a dom),
   clicavel dia a dia. Somente leitura: nao grava, nao corrige, nao inventa
   saldo. Alerta visual so onde o helper marcou (dia passado sem marcacao,
   marca impar ou falta sem justificativa). */

/* Cena criativa do dia (EFEITOS-CRIATIVOS-CENA-20261224-2128): selecionar
   um dia na semana remonta a pilha entrada/intervalo/saida/fechado com anel
   de progresso e selo do estado real. Somente leitura, abaixo do botao de
   bater ponto: utilidade primeiro, cena sem atrapalhar a batida. */
/* Botao de unificacao Ponto -> Renovar Conteudo (Cleiton 24/12 23:15):
   aparece SOMENTE para gestor/admin pelo papel real; funcionario, papel
   desconhecido, carregando ou erro nao renderizam nada (fail-closed, nao e
   CSS escondendo). Mesma aba, sem compartilhar sessao/token: o outro app
   pode pedir login de novo, e o texto avisa isso. */

/* Gaveta anti-poluicao (Cleiton 25/12 00:36): tela limpa so com estado
   essencial + acao principal; botoes secundarios e detalhes moram aqui.
   Celular: sobe de baixo como pacote videoclipe (300-450ms); desktop: lateral.
   Fundo escurecido fecha no toque fora, Escape fecha, foco preso dentro e
   volta pro botao que abriu, rolagem dentro da gaveta (overscroll contido),
   safe-area, fechar/voltar grandes. Nunca esconde bater ponto, estado de
   hoje, proximo passo, alerta importante nem valor principal. */
function prenderFocoGaveta(e, painel) {
  if (e.key !== "Tab" || !painel) return;
  const focaveis = [...painel.querySelectorAll("button:not([disabled]),a[href],input:not([disabled]),select,textarea,[tabindex]:not([tabindex='-1'])")]
    .filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (!focaveis.length) return;
  const primeiro = focaveis[0], ultimo = focaveis[focaveis.length - 1];
  if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
  else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
}
function GavetaPonto({ id, titulo, rotulo, descricao, children }) {
  const [aberta, setAberta] = useState(false);
  const botaoRef = useRef(null);
  const painelRef = useRef(null);
  const fechar = () => {
    setAberta(false);
    setTimeout(() => { if (botaoRef.current) botaoRef.current.focus(); }, 0);
  };
  useEffect(() => {
    if (!aberta) return;
    const alvo = painelRef.current && painelRef.current.querySelector(".pr-gaveta-fechar");
    if (alvo) alvo.focus();
    const tecla = (e) => {
      if (e.key === "Escape") { e.preventDefault(); fechar(); }
      else prenderFocoGaveta(e, painelRef.current);
    };
    document.addEventListener("keydown", tecla, true);
    return () => document.removeEventListener("keydown", tecla, true);
  }, [aberta]);
  const painelGaveta = aberta ? (
        <div className="pr-gaveta-fundo" data-gaveta-aberta={id}
          onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
          <section ref={painelRef} className="pr-gaveta-painel" role="dialog" aria-modal="true"
            aria-labelledby={"gaveta-titulo-" + id}>
            <span className="pr-gaveta-alca" aria-hidden="true" />
            <div className="pr-gaveta-topo">
              <h2 id={"gaveta-titulo-" + id} className="pr-gaveta-titulo">{titulo}</h2>
              <button type="button" className="pr-gaveta-fechar" onClick={fechar} aria-label={"Fechar " + titulo}>✕ Fechar</button>
            </div>
            <div className="pr-gaveta-corpo">{children}</div>
            <button type="button" className="pr-gaveta-voltar" onClick={fechar}>← Voltar</button>
          </section>
        </div>
  ) : null;
  return (
    <>
      <button ref={botaoRef} type="button" className="pr-gaveta-botao" data-gaveta={id}
        aria-haspopup="dialog" aria-expanded={aberta} onClick={() => setAberta(true)}>
        <span className="pr-gaveta-botao-icone" aria-hidden="true">▤</span>
        <span className="pr-gaveta-botao-texto"><b>{rotulo}</b>{descricao ? <small>{descricao}</small> : null}</span>
        <span className="pr-gaveta-botao-seta" aria-hidden="true">›</span>
      </button>
      {painelGaveta && (typeof document !== "undefined" && typeof ReactDOM !== "undefined" && ReactDOM.createPortal
        ? ReactDOM.createPortal(painelGaveta, document.body) : painelGaveta)}
    </>
  );
}

function BotaoAbrirConteudo({ user, variante }) {
  if (!podeAbrirConteudo(user)) return null;
  return (
    <a className={"pr-abrir-conteudo pr-abrir-conteudo-" + (variante || "menu")} style={{ "--i": 1 }} href={URL_RENOVAR_CONTEUDO}>
      <span>Abrir Renovar Conteúdo</span>
      <small>Pode pedir login de novo</small>
      <span className="pr-abrir-conteudo-selo" aria-hidden="true">área do gestor</span>
    </a>
  );
}

/* Inclinacao do cartao Hoje no toque/arrasto e no mouse. Nunca luta com o
   botao de bater ponto nem com campo/link (alvo interativo = nao inclina),
   nao bloqueia a rolagem vertical (touch-action: pan-y no CSS; rolar gera
   pointercancel e o cartao volta suave) e respeita reduced-motion. */
function aplicarInclinacaoCartao(e) {
  const el = e.currentTarget;
  if (e.target && e.target.closest && e.target.closest("button,a,input,select,textarea,summary,[role='button']")) return;
  if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (e.type === "pointermove" && e.pointerType !== "mouse" && !e.buttons) return;
  /* Um dedo so manda: segundo toque nao sobrescreve nem solta a inclinacao. */
  const dono = el.dataset.prPointerId;
  if (e.type === "pointerdown") {
    if (dono != null && dono !== "" && dono !== String(e.pointerId)) return;
    el.dataset.prPointerId = String(e.pointerId);
    try { el.setPointerCapture(e.pointerId); } catch { /* navegador antigo: segue sem capture */ }
  } else if (dono != null && dono !== "" && dono !== String(e.pointerId)) return;
  const r = el.getBoundingClientRect();
  const inc = inclinacaoToque(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
  if (!inc) return;
  el.classList.add("pr-inclinando");
  el.style.setProperty("--pr-rx", inc.rx + "deg");
  el.style.setProperty("--pr-ry", inc.ry + "deg");
  el.style.setProperty("--pr-luz-x", inc.luzX + "%");
  el.style.setProperty("--pr-luz-y", inc.luzY + "%");
}
function soltarInclinacaoCartao(e) {
  const el = e.currentTarget;
  const dono = el.dataset.prPointerId;
  if (e && e.pointerId != null && dono != null && dono !== "" && dono !== String(e.pointerId)) return;
  delete el.dataset.prPointerId;
  el.classList.remove("pr-inclinando");
  el.style.setProperty("--pr-rx", "0deg");
  el.style.setProperty("--pr-ry", "0deg");
}

/* Cena do dia que FUNCIONA no toque: monta camada a camada quando entra na
   tela (IntersectionObserver, uma vez por dia) e cada etapa e um botao
   grande: tocar encaixa ate aquela parte e separa as seguintes, com o
   progresso em palavras ("Passo 2 de 4 — pausa") e a palavra do capitulo
   trocando. O selo de cada camada continua sendo o estado real do dia;
   tocar so muda a leitura, nao grava nem inventa marcacao. O pacote so
   fecha em dia completo e no ultimo passo. */
function CenaDiaPonto({ dia, nomeEstado }) {
  const cena = cenaDiaPonto(dia);
  const graus = Math.round(cena.progresso * 360);
  const [passo, setPasso] = useState(() => passoInicialCena(cena));
  const [tocou, setTocou] = useState(false);
  const [montar, setMontar] = useState(false);
  const raizRef = useRef(null);
  const assinaturaDia = dia.data + "|" + cena.feitas + "|" + cena.etapas.map((e) => e.estado + ":" + e.detalhe).join("|");
  const assinaturaAnterior = useRef(assinaturaDia);
  useEffect(() => {
    if (assinaturaAnterior.current === assinaturaDia) return;
    assinaturaAnterior.current = assinaturaDia;
    setPasso(passoInicialCena(cenaDiaPonto(dia)));
    setTocou(false);
  }, [assinaturaDia]);
  useEffect(() => {
    const el = raizRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setMontar(true); return; }
    const obs = new IntersectionObserver((entradas) => {
      if (entradas.some((en) => en.isIntersecting)) { setMontar(true); obs.disconnect(); }
    }, { threshold: 0.3 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const etapaAtual = cena.etapas[passo] || cena.etapas[0];
  return (
    <div ref={raizRef} className={"pr-cena-dia pr-etapa4-semana pr-videoclip-cena" + (montar ? " montar" : "") + (tocou ? " tocou" : "")} data-cena-dia data-etapa4="semana"
      aria-label={"Cena do dia: " + nomeEstado}>
      {montar && <div className="pr-etapa4-fio" aria-hidden="true" />}
      <div key={"palavra-" + passo} className="pr-cena-dia-palavra" aria-hidden="true">{etapaAtual.nome}</div>
      <div className="pr-cena-dia-topo">
        <div>
          <div className="pr-cena-dia-eyebrow">Como foi o dia, passo a passo</div>
          <div key={"titulo-" + passo} className="pr-cena-dia-titulo">{nomeEstado}</div>
        </div>
        <div className="pr-cena-dia-anel" role="img"
          aria-label={cena.feitas + " de 4 partes do dia prontas"}
          style={{ background: "conic-gradient(#8FC7B8 " + graus + "deg, rgba(246,241,233,.14) " + graus + "deg)" }}>
          <span>{cena.feitas} de 4</span>
        </div>
      </div>
      <div className="pr-cena-progresso" aria-live="polite">
        <b>{textoPassoCena(cena, passo)}</b>
        <span>Toque numa parte para montar o dia</span>
        <span className="pr-cena-progresso-barra" aria-hidden="true">
          {cena.etapas.map((e, i) => <i key={e.id} className={i <= passo ? "cheio" : ""} />)}
        </span>
      </div>
      <div className="pr-cena-dia-pilha">
        {cena.etapas.map((e, i) => (
          <button key={e.id} type="button" aria-pressed={passo === i}
            aria-label={"Passo " + (i + 1) + " de 4: " + e.nome + ". " + e.detalhe}
            onClick={() => { setPasso(i); setTocou(true); setMontar(true); }}
            className={"pr-cena-camada estado-" + e.estado + (i <= passo ? " encaixada" : " separada") + (i === passo ? " passo-atual" : "")}
            style={{ "--i": i }}>
            <span className="pr-cena-camada-numero">{e.numero}</span>
            <span className="pr-cena-camada-texto"><b>{e.nome}</b><small>{e.detalhe}</small></span>
            <span className="pr-cena-camada-selo">
              {e.estado === "feito" ? "✓ pronto" : e.estado === "atual" ? "agora" : e.estado === "alerta" ? "faltou" : e.estado === "previsto" ? "ainda não" : "esperando"}
            </span>
          </button>
        ))}
        <div className={"pr-cena-pacote" + (dia.estado === "completo" && passo === 3 ? " fechado" : "")} aria-hidden="true">
          <span className="pr-cena-pacote-tampa" />
          <b>{cena.selo}</b>
          <small>entrada · pausa · saída</small>
        </div>
      </div>
      {dia.alerta && <p className="pr-cena-nota-alerta">Faltou uma batida neste dia. Fale com seu gestor para corrigir — ele acerta o horário com você.</p>}
    </div>
  );
}

/* Cena etapa 4 generica (pedidos/horarios/pagamento): mesma linguagem da
   cena da semana — camadas encaixando no toque, fio de luz 1 passagem ao
   entrar na tela, palavra do capitulo com mascara, progresso em palavras
   e pacote que so fecha com selo no estado real completo (cena.fechado,
   calculado pelo motor puro de cada tela). Tocar so muda a leitura. */
function CenaEtapa4({ id, eyebrow, titulo, cena }) {
  const etapas = cena && Array.isArray(cena.etapas) ? cena.etapas : [];
  const feitas = etapas.filter((e) => e.estado === "feito").length;
  const graus = etapas.length ? Math.round((feitas / etapas.length) * 360) : 0;
  const [passo, setPasso] = useState(() => passoInicialCena({ etapas, feitas }));
  const [tocou, setTocou] = useState(false);
  const assinaturaCena = id + "|" + feitas + "|" + (cena && cena.fechado ? "fechado" : "aberto") + "|" +
    etapas.map((e) => e.estado + ":" + e.detalhe).join("|");
  const assinaturaAnterior = useRef(assinaturaCena);
  useEffect(() => {
    if (assinaturaAnterior.current === assinaturaCena) return;
    assinaturaAnterior.current = assinaturaCena;
    setPasso(passoInicialCena({ etapas, feitas }));
    setTocou(false);
  }, [assinaturaCena]);
  const [montar, setMontar] = useState(false);
  const raizRef = useRef(null);
  useEffect(() => {
    const el = raizRef.current;
    if (!el || typeof IntersectionObserver === "undefined") { setMontar(true); return; }
    const obs = new IntersectionObserver((entradas) => {
      if (entradas.some((en) => en.isIntersecting)) { setMontar(true); obs.disconnect(); }
    }, { threshold: 0.25 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  const etapaAtual = etapas[passo] || etapas[0] || { nome: "" };
  const seloCamada = (e) => e.estado === "feito" ? "✓ pronto" : e.estado === "atual" ? "agora" : e.estado === "alerta" ? "faltou" : e.estado === "previsto" ? "ainda não" : "esperando";
  return (
    <div ref={raizRef} className={"pr-cena-dia pr-etapa4 pr-videoclip-cena" + (montar ? " montar" : "") + (tocou ? " tocou" : "")} data-etapa4={id}
      aria-label={titulo + ": " + (cena ? cena.progressoTexto : "")}>
      {montar && <div className="pr-etapa4-fio" aria-hidden="true" />}
      <div key={"palavra-" + passo} className="pr-cena-dia-palavra" aria-hidden="true">{etapaAtual.nome}</div>
      <div className="pr-cena-dia-topo">
        <div>
          <div className="pr-cena-dia-eyebrow">{eyebrow}</div>
          <div key={"titulo-" + passo} className="pr-cena-dia-titulo">{titulo}</div>
        </div>
        <div className="pr-cena-dia-anel" role="img"
          aria-label={feitas + " de " + etapas.length + " partes prontas"}
          style={{ background: "conic-gradient(#8FC7B8 " + graus + "deg, rgba(246,241,233,.14) " + graus + "deg)" }}>
          <span>{feitas} de {etapas.length}</span>
        </div>
      </div>
      <div className="pr-cena-progresso" aria-live="polite">
        <b>{cena ? cena.progressoTexto : ""}</b>
        <span>Passo {passo + 1} de {etapas.length} — toque numa parte para montar</span>
        <span className="pr-cena-progresso-barra" aria-hidden="true">
          {etapas.map((e, i) => <i key={e.id} className={i <= passo ? "cheio" : ""} />)}
        </span>
      </div>
      <div className="pr-cena-dia-pilha">
        {etapas.map((e, i) => (
          <button key={e.id} type="button" aria-pressed={passo === i}
            aria-label={"Passo " + (i + 1) + " de " + etapas.length + ": " + e.nome + ". " + e.detalhe}
            onClick={() => { setPasso(i); setTocou(true); setMontar(true); }}
            className={"pr-cena-camada estado-" + e.estado + (i <= passo ? " encaixada" : " separada") + (i === passo ? " passo-atual" : "")}
            style={{ "--i": i }}>
            <span className="pr-cena-camada-numero">{e.numero}</span>
            <span className="pr-cena-camada-texto"><b>{e.nome}</b><small>{e.detalhe}</small></span>
            <span className="pr-cena-camada-selo">{seloCamada(e)}</span>
          </button>
        ))}
        <div className={"pr-cena-pacote" + (cena && cena.fechado && passo === etapas.length - 1 ? " fechado" : "")} aria-hidden="true">
          <span className="pr-cena-pacote-tampa" />
          <b>{cena ? cena.selo : ""}</b>
          <small>{etapas.map((e) => e.nome.toLowerCase()).join(" · ")}</small>
        </div>
      </div>
      {cena && cena.nota && <p className="pr-cena-nota-alerta">{cena.nota}</p>}
    </div>
  );
}

/* Hoje: barra do dia + camadas do proximo passo, abaixo do botao grande
   (nunca empurra a batida pra fora da primeira dobra). Tocar numa camada
   separa/encaixa a leitura; o estado continua sendo o das batidas reais. */
function CamadasHojePonto({ nomes, feitas }) {
  const cena = camadasHojePonto({ nomes, feitas });
  const [passo, setPasso] = useState(null);
  const assinaturaHoje = (nomes || []).join("|") + "#" + feitas;
  useEffect(() => { setPasso(null); }, [assinaturaHoje]);
  const passoAtual = passo == null ? Math.min(cena.total - 1, Math.max(0, cena.feitas)) : passo;
  return (
    <div className="pr-hoje-camadas pr-videoclip-cena" data-etapa4="hoje" data-videoclip="hoje">
      <div className="pr-hoje-camadas-topo" aria-live="polite">
        <b>{cena.texto}</b>
        {!cena.completo && <span>Próxima: {cena.proximo.toLowerCase()}</span>}
      </div>
      <div className="pr-hoje-barra" role="img" aria-label={cena.feitas + " de " + cena.total + " batidas de hoje feitas"}>
        <i style={{ width: cena.pct + "%" }} />
      </div>
      <div className="pr-hoje-pilha">
        {cena.etapas.map((e, i) => (
          <button key={e.id} type="button" aria-pressed={passoAtual === i}
            aria-label={e.nome + ": " + (e.estado === "feito" ? "já bateu" : e.estado === "atual" ? "é a próxima batida" : "ainda não chegou")}
            onClick={() => setPasso(i)}
            className={"pr-hoje-camada estado-" + e.estado + (i <= passoAtual ? " encaixada" : " separada")}
            style={{ "--i": i }}>
            <span className="pr-hoje-camada-numero">{e.numero}</span>
            <span className="pr-hoje-camada-nome">{e.nome}</span>
            <span className="pr-hoje-camada-selo">{e.estado === "feito" ? "✓" : e.estado === "atual" ? "agora" : "depois"}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* Login: relogio em camadas de luz ao lado do titulo. Decorativo e leve:
   nao atrasa Entrar/Esqueci (nenhum JS segurando a tela), toque separa e
   junta as camadas, ponteiros mostram a hora de verdade. */
function RelogioCamadasLogin() {
  const [separado, setSeparado] = useState(false);
  const [agora, setAgora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAgora(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const grauHora = ((agora.getHours() % 12) + agora.getMinutes() / 60) * 30;
  const grauMinuto = (agora.getMinutes() + agora.getSeconds() / 60) * 6;
  const grauSegundo = agora.getSeconds() * 6;
  return (
    <button type="button" data-etapa4="login"
      className={"pr-login-relogio" + (separado ? " separado" : "")}
      aria-pressed={separado}
      aria-label="Relógio em camadas: toque para separar e juntar"
      onClick={() => setSeparado((v) => !v)}>
      <span className="pr-login-relogio-camada camada-1" aria-hidden="true" />
      <span className="pr-login-relogio-camada camada-2" aria-hidden="true" />
      <span className="pr-login-relogio-face" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className={"pr-login-relogio-marca" + (i % 3 === 0 ? " marca-forte" : "")}
            style={{ transform: "rotate(" + (i * 30) + "deg)" }}><i /></span>
        ))}
        <span className="pr-login-relogio-hora" style={{ transform: "rotate(" + grauHora + "deg)" }} />
        <span className="pr-login-relogio-minuto" style={{ transform: "rotate(" + grauMinuto + "deg)" }} />
        <span className="pr-login-relogio-segundo" style={{ transform: "rotate(" + grauSegundo + "deg)" }} />
        <span className="pr-login-relogio-centro" />
      </span>
      <span className="pr-login-relogio-fio" aria-hidden="true" />
    </button>
  );
}

/* Sucesso da batida: pacote fecha com selo em cima do comprovante. E so
   visual, depois do registro gravado: nao atrasa nada nem esconde texto. */
function PacoteSucessoPonto({ pendente }) {
  return (
    <div className={"pr-pacote-sucesso" + (pendente ? " pendente" : "")} data-etapa4="sucesso" aria-hidden="true">
      <span className="pr-pacote-sucesso-camada camada-1" />
      <span className="pr-pacote-sucesso-camada camada-2" />
      <span className="pr-pacote-sucesso-camada camada-3" />
      <span className="pr-pacote-sucesso-selo">{pendente ? "Guardado no celular" : "✓ Ponto guardado"}</span>
      <span className="pr-etapa4-fio" />
    </div>
  );
}

function CartaoSuaSemana({ user, registros, faltas }) {
  const [selecionado, setSelecionado] = useState(null);
  if (!Array.isArray(registros)) return (
    <section data-sua-semana style={{ ...S.card, padding: 18 }} aria-label="Sua semana">
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>Sua semana</div>
      <p role="alert" style={{ fontSize: 13, color: C.cinza, lineHeight: 1.6, margin: "8px 0 0" }}>Não foi possível carregar suas marcações agora. Suas batidas registradas não foram afetadas — feche e abra o app para tentar de novo.</p>
    </section>
  );
  const semana = resumoSemanaPonto(user.id, registros, faltas || [], new Date());
  const dia = semana.dias.find((d) => d.data === selecionado) || semana.dias.find((d) => d.ehHoje) || semana.dias[0];
  const nomeEstado = { completo: "Completo", incompleto: "Faltou uma batida", sem_marcacao: "Nenhuma batida", aguardando: "Aguardando você bater", em_jornada: "Você está trabalhando", folga: "Folga", previsto: "Ainda não chegou", falta: "Falta sem aviso", falta_justificada: "Folga ou falta avisada" };
  const nomeDia = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];
  const corEstado = (d) => d.alerta ? C.vermelho : d.estado === "completo" || d.estado === "em_jornada" ? C.verde : d.estado === "aguardando" ? C.dourado : C.cinza;
  const dataLonga = dataLocal(dia.data).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" });
  return (
    <section data-sua-semana className="pr-semana-cena-card" style={{ ...S.card, padding: 14 }} aria-label="Sua semana">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: C.cinza }}>Toque num dia para ver os horários</div>
          <div style={{ ...S.display, fontSize: 18, color: C.branco, marginTop: 2 }}>Sua semana</div>
        </div>
        <div style={{ fontSize: 12.5, color: semana.alertas ? C.vermelho : C.cinza, fontWeight: 700 }}>
          {semana.alertas ? semana.alertas + (semana.alertas === 1 ? " dia para conferir" : " dias para conferir") : semana.diasComMarcacao + (semana.diasComMarcacao === 1 ? " dia com ponto batido" : " dias com ponto batido")}
        </div>
      </div>
      <div role="group" aria-label="Dias da semana" className="pr-semana-dias">
        {semana.dias.map((d, iDia) => {
          const ativo = d.data === dia.data;
          return (
            <button key={d.data} type="button" aria-pressed={ativo} className={"pr-semana-dia estado-" + d.estado + (ativo ? " ativo" : "")}
              aria-label={`${dataLocal(d.data).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })}: ${nomeEstado[d.estado]}${d.quantidade ? ", " + d.quantidade + " marcação(ões)" : ""}`}
              onClick={() => setSelecionado(d.data)}
              style={{ minHeight: 74, minWidth: 0, padding: "7px 1px", borderRadius: 14, cursor: "pointer", lineHeight: 1.15,
                background: ativo ? C.grafite : "rgba(255,255,255,0.025)",
                border: "1px solid " + (ativo ? C.bordaForte : C.borda),
                boxShadow: ativo ? C.luzTopo : "none", color: C.branco }}>
              <span style={{ display: "block", fontSize: 12, fontWeight: 700, lineHeight: 1.15, color: d.ehHoje ? C.menta : C.cinza }}>{nomeDia[iDia]}{d.ehHoje ? <span style={{ display: "block", fontSize: 12 }}>hoje</span> : null}</span>
              <span style={{ display: "block", ...S.display, fontSize: 18, lineHeight: 1.15, marginTop: 2 }}>{d.diaMes}</span>
              <span aria-hidden="true" className="pr-semana-dia-selo" style={{ background: corEstado(d) }}>{simboloDiaSemana(d)}</span>
              <span style={{ display: "block", fontSize: 12, letterSpacing: "-.03em", color: C.cinza, marginTop: 3, lineHeight: 1.15 }}>{rotuloDiaSemana(d)}</span>
            </button>
          );
        })}
      </div>
      <CenaDiaPonto key={dia.data} dia={dia} nomeEstado={nomeEstado[dia.estado]} />
      <GavetaPonto id="semana-dia" titulo={"Detalhes de " + dataLonga} rotulo="Ver detalhes do dia"
        descricao={nomeEstado[dia.estado] + " · horário de trabalho: " + dia.expediente}>
      <div aria-live="polite" style={{ marginTop: 14, background: "rgba(255,255,255,0.03)", border: "1px solid " + C.borda, borderLeft: "3px solid " + corEstado(dia), borderRadius: 14, padding: "12px 14px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "baseline" }}>
          <b style={{ fontSize: 14 }}>{dataLonga.charAt(0).toUpperCase() + dataLonga.slice(1)}{dia.ehHoje ? " · hoje" : ""}</b>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: corEstado(dia) }}>{nomeEstado[dia.estado]}</span>
        </div>
        <div style={{ fontSize: 13, color: C.cinza, marginTop: 3 }}>Horário de trabalho: {dia.expediente}</div>
        {dia.marcacoes.length === 0
          ? <p style={{ fontSize: 13, color: C.cinza, lineHeight: 1.6, margin: "8px 0 0" }}>
              {dia.estado === "folga" ? "Folga: você não precisava bater o ponto neste dia." : dia.estado === "previsto" ? "Este dia ainda não chegou. Nada para fazer agora." : dia.estado === "aguardando" ? "Você ainda não bateu o ponto hoje. O botão grande fica no começo da tela." : dia.estado === "falta_justificada" ? "Folga ou falta avisada neste dia. Nada para fazer." : dia.faltaMotivo ? "Faltou uma batida neste dia. Fale com seu gestor para corrigir." : "Faltou uma batida neste dia. Fale com seu gestor para corrigir."}
            </p>
          : <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 5 }}>
              {dia.marcacoes.map((mk, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13.5 }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                    <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: mk.tipo === "entrada" ? C.verde : C.vermelho }} />
                    {mk.tipo === "entrada" ? "Entrada" : "Saída"}
                  </span>
                  <b>{mk.hora}</b>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, color: C.cinza, borderTop: "1px solid " + C.borda, paddingTop: 7, marginTop: 3 }}>
                <span>Tempo entre a primeira e a última batida</span><span>{hmm(dia.minutosRegistrados)}</span>
              </div>
              {dia.alerta && <p style={{ fontSize: 14, color: C.vermelho, lineHeight: 1.55, margin: "6px 0 0" }}>Faltou uma batida neste dia. Fale com seu gestor para corrigir — ele acerta o horário com você.</p>}
            </div>}
      </div>
      <p style={{ fontSize: 12, color: C.cinza, lineHeight: 1.55, margin: "10px 0 0" }}>Aqui você só vê os horários já batidos. Se algum estiver errado, fale com seu gestor para corrigir.</p>
      </GavetaPonto>
    </section>
  );
}

function TelaPonto({ user, relogio, registros, faltas, fluxoPonto, setFluxoPonto, geo, comprovante, iniciarBatida, concluirBatida, locais, bloqueioGeo, notifStatus, onPedirNotif, credenciais = [], onIrConfigurar, token, demo, onRegistrarSemLocalizacao, onAbrirRoteiro, acoes, onAlternarCombinado, respostas = [],
  salas = {}, presencas = [], presencaNoBanco = false, onEntrarSala }) {
  // Trava anti-duplicidade: 60s de espera após uma batida (evita duplo toque e registro repetido)
  const ultima = registros.filter(r => r.userId === user.id).reduce((m, r) => Math.max(m, new Date(r.ts).getTime()), 0);
  const [batidaRecente, setBatidaRecente] = useState(0);
  const [dispensando, setDispensando] = useState(false);
  const [justGeo, setJustGeo] = useState("");
  const [erroDispensa, setErroDispensa] = useState(null);
  const [permGeo, setPermGeo] = useState(null);
  useEffect(() => { permissaoGeo().then(setPermGeo); }, [fluxoPonto]);
  useEffect(() => {
    const calc = () => setBatidaRecente(Math.max(0, 60 - Math.floor((Date.now() - ultima) / 1000)));
    calc();
    const t = setInterval(calc, 1000);
    return () => clearInterval(t);
  }, [ultima]);
  const temLocais = locais.some(l => l.ativo);
  const doDia = agruparPorDia(registros, user.id)[new Date().toLocaleDateString("pt-BR")] || [];
  const proxTipo = doDia.length % 2 === 0 ? "ENTRADA" : "SAÍDA";
  const expHoje = expedienteDoDia(new Date());
  const temLancheHoje = expHoje.lancheMin > 0;
  const lanchePreHoje = temLancheHoje && lanchePreAssinalado(dataISO(new Date()));
  const [avisoLanche, setAvisoLanche] = useState(null);
  /* Jornada e lembretes moram na gaveta "Ver detalhes da jornada" (25/12):
     tela limpa, botao de bater ponto na primeira dobra, detalhe a um toque. */

  let rotuloBatida = proxTipo === "ENTRADA" ? "Bater entrada" : "Bater saída";
  if (temLancheHoje) {
    const rotulosSequenciais = [
      "Bater entrada",
      "Bater saída para o almoço",
      "Bater volta do almoço",
      "Bater saída para o lanche",
      "Bater volta do lanche",
      "Bater saída"
    ];
    rotuloBatida = rotulosSequenciais[doDia.length] || `Registrar ${proxTipo}`;
    // Pausa da tarde pré-assinalada (17h–17h30): depois do retorno do almoço a próxima batida é a saída final.
    if (lanchePreHoje && doDia.length === 3) rotuloBatida = "Bater saída";
  } else if (expHoje.entradaMin != null && expHoje.jornadaMin <= 240) {
    if (doDia.length === 0) rotuloBatida = "Bater entrada";
    else if (doDia.length === 1) rotuloBatida = "Bater saída";
  }

  const acionarBatidaPrincipal = () => {
    setAvisoLanche(null);
    // 31/10/2026: o ponto registra SEMPRE o horario real (nunca trava a batida).
    // Fora da janela do lanche (15h-17h) so mostra um aviso.
    if (temLancheHoje && !lanchePreHoje && (doDia.length === 3 || doDia.length === 4)) {
      const v = validarJanelaLanche(new Date());
      if (!v.valido) setAvisoLanche(v.msg);
    }
    iniciarBatida();
  };


  const a = analisarAssiduidade(user.id, registros, faltas);
  const eleg = elegibilidadePremio(user.id, registros, faltas);
  const nomesHoje = temLancheHoje
    ? (lanchePreHoje ? ["Entrada", "Saída almoço", "Volta almoço", "Saída"] : ["Entrada", "Saída almoço", "Volta almoço", "Saída lanche", "Volta lanche", "Saída"])
    : expHoje.almocoMin > 0 ? ["Entrada", "Saída almoço", "Volta almoço", "Saída"] : ["Entrada", "Saída"];
  const passo = proximoPassoPonto({ doDia, expediente: expHoje, agora: new Date(), rotuloBatida });
  const corPasso = passo.tom === "ok" ? C.verde : passo.tom === "atencao" ? C.dourado : C.bordaForte;
  const emAlerta = eleg.medidores.filter(m => m.estourou || (m.limite && m.valor / m.limite >= 0.7));
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: "clamp(26px, 4vw, 34px)", lineHeight: 1.05, margin: 0 }}>Bater ponto</h1>
      <div data-hoje-leigo role="status" style={{ marginTop: 10, background: "rgba(255,255,255,0.03)", border: "1px solid " + C.borda, borderLeft: "4px solid " + corPasso, borderRadius: 14, padding: "12px 14px" }}>
        <div style={{ fontSize: 20, fontWeight: 800, color: C.branco, lineHeight: 1.3 }}>{passo.titulo}</div>
        <p style={{ fontSize: 16, color: C.cinza, lineHeight: 1.5, margin: "4px 0 0" }}>{passo.texto}</p>
      </div>
      {bloqueioGeo && (
        <div role="alert" style={{ ...S.card, marginTop: 14, padding: 16, borderLeft: `4px solid ${C.vermelho}`, textAlign: "left" }}>
          <div style={{ ...S.display, fontSize: 16, color: C.branco }}>{bloqueioGeo.titulo || "Localização indisponível"}</div>
          <p style={{ fontSize: 13.5, color: C.branco, marginTop: 8, lineHeight: 1.6 }}>{bloqueioGeo.msg}</p>
          {bloqueioGeo.comoResolver && (
            <div style={{ background: C.grafite, borderRadius: 8, padding: 12, marginTop: 10, fontSize: 12.5, color: C.branco, lineHeight: 1.6 }}>
              <b style={{ color: C.branco }}>Como resolver:</b> {bloqueioGeo.comoResolver}
            </div>
          )}
          <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
            <button style={{ ...S.btn, padding: "9px 16px", fontSize: 13 }} onClick={iniciarBatida}>Tentar de novo</button>
            {bloqueioGeo.permiteDispensa && !dispensando && (
              <button style={{ ...S.btnGhost, padding: "9px 16px", fontSize: 13 }} onClick={() => setDispensando(true)}>Registrar sem localização</button>
            )}
          </div>
          {dispensando && (
            <div style={{ marginTop: 12, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 12 }}>
              <p style={{ fontSize: 12.5, color: C.branco, lineHeight: 1.6 }}>
                Sua jornada não pode ficar sem registro por falha de GPS. Explique rapidamente o motivo — a batida será registrada
                <b> sem localização e sinalizada pro gestor</b>, com sua justificativa na trilha de auditoria.
              </p>
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                <input style={{ ...S.input, flex: 1, minWidth: 200 }} placeholder="Ex: estou na oficina, sem sinal de GPS" value={justGeo} onChange={e => setJustGeo(e.target.value)} aria-label="Justificativa para registrar sem localização" />
                <button style={{ ...S.btn, padding: "9px 16px", fontSize: 13 }} onClick={() => {
                  try { onRegistrarSemLocalizacao(justGeo); setDispensando(false); setJustGeo(""); setErroDispensa(null); }
                  catch (e) { setErroDispensa(mensagemAmigavel(e)); }
                }}>Continuar</button>
                <button style={{ ...S.btnGhost, padding: "9px 14px", fontSize: 13 }} onClick={() => { setDispensando(false); setErroDispensa(null); }}>Cancelar</button>
              </div>
              {erroDispensa && <p style={{ fontSize: 12.5, color: C.vermelho, marginTop: 8 }}>{erroDispensa}</p>}
            </div>
          )}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: 16, marginTop: 14 }}>
        <div className="pr-ponto-card" style={{ ...S.card, textAlign: "center", padding: 22 }}
          onPointerDown={aplicarInclinacaoCartao} onPointerMove={aplicarInclinacaoCartao}
          onPointerUp={soltarInclinacaoCartao} onPointerCancel={soltarInclinacaoCartao}
          onPointerLeave={soltarInclinacaoCartao}>
          <RelogioVivo />
          {!fluxoPonto && (
            <div>
              <button type="button" className={"pr-cta-bater" + (batidaRecente ? " aguardando" : "")}
                style={{
                  ...S.btn,
                  display: "block",
                  width: "100%",
                  maxWidth: 460,
                  minHeight: 64,
                  margin: "16px auto 0",
                  fontSize: 20,
                  fontWeight: 800,
                  padding: "16px 20px",
                  opacity: batidaRecente ? 0.45 : 1,
                  boxShadow: batidaRecente
                    ? "inset 0 2px 6px rgba(0,0,0,0.25), 0 4px 12px rgba(0,0,0,0.35)"
                    : "inset 0 1px 0 rgba(255,255,255,0.85), inset 0 -3px 0 #E85D1F, 0 10px 24px -8px rgba(0,0,0,0.55), 0 18px 36px -16px rgba(0,103,102,0.55)"
                }}
                disabled={!!batidaRecente}
                onClick={acionarBatidaPrincipal}
                aria-label={batidaRecente ? `Aguarde ${batidaRecente} segundos para registrar novamente` : `${rotuloBatida} agora`}
              >
                {batidaRecente ? `Aguarde ${batidaRecente}s` : rotuloBatida}
              </button>
              <p aria-hidden="true" style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0" }}>Toque e arraste o cartão de leve para inclinar</p>
              {expHoje.jornadaMin > 0 && <CamadasHojePonto nomes={nomesHoje} feitas={doDia.length} />}
              {avisoLanche && (
                <div role="alert" style={{ marginTop: 14, background: "#3A1A1A", border: "1px solid " + C.vermelho, borderRadius: 10, padding: 12, textAlign: "left" }}>
                  <div style={{ color: C.branco, fontWeight: 700, fontSize: 13.5 }}>Ponto registrado — lembrete do lanche</div>
                  <p style={{ color: C.branco, fontSize: 12.5, margin: "4px 0 0", lineHeight: 1.5 }}>{avisoLanche}</p>
                </div>
              )}
            </div>
          )}
          {batidaRecente > 0 && <p style={{ fontSize: 12, color: C.cinza, marginTop: 10 }}>Você acabou de bater o ponto. O botão espera um pouco para não bater duas vezes sem querer.</p>}
          {fluxoPonto === "geo" && (
            <div style={{ marginTop: 20 }}>
              <p style={{ color: C.cinza, fontSize: 13, fontWeight: 700, margin: 0 }}>Passo 1 de 2</p>
              <p style={{ color: C.branco, fontSize: 16, fontWeight: 700, marginTop: 4 }}>Procurando onde você está…</p>
              <p style={{ color: C.cinza, fontSize: 12, marginTop: 4 }}>Se o celular perguntar, toque em "Permitir". Dentro de prédio pode demorar alguns segundos — não feche a tela.</p>
            </div>
          )}
          {fluxoPonto === "biometria" && (
            <div style={{ marginTop: 20 }}>
              <p style={{ color: C.cinza, fontSize: 13, fontWeight: 700, margin: 0 }}>Passo 2 de 2 — confirmar que é você</p>
              <p style={{ fontSize: 14, color: geo?.erro ? C.vermelho : C.verde, marginTop: 6 }}>
                {geo?.erro ? geo.erro : geo?.local
                  ? `Você está no local certo (${geo.local}).`
                  : "Localização encontrada."}
              </p>
              <BiometriaCheck
                credenciais={credenciais}
                onAprovado={concluirBatida}
                onSemVerificacao={(motivo) => concluirBatida({ ok: false, metodo: "sem_verificacao", motivo })}
                onIrConfigurar={onIrConfigurar}
                token={token}
                demo={demo}
              />
            </div>
          )}
          {fluxoPonto === "comprovante" && comprovante && (
            <div className="pr-comprovante" style={{ marginTop: 20, background: C.grafite, borderRadius: 12, padding: 18, textAlign: "left" }}>
              <div className="pr-sucesso" role="status" style={{ ...S.display, color: comprovante.pendente ? C.dourado : C.verde, fontSize: 20, lineHeight: 1.3 }}>
                {comprovante.pendente ? "⏳ Ponto guardado no celular" : "✓ Pronto! Ponto batido às " + fmtHora(comprovante.ts)}
              </div>
              <PacoteSucessoPonto pendente={!!comprovante.pendente} />
              <p style={{ fontSize: 15, color: C.branco, lineHeight: 1.55, margin: "6px 0 0" }}>{comprovante.pendente ? "Sem internet agora: seu horário já ficou guardado e vai sozinho quando a rede voltar. Não precisa bater de novo." : "Pode fechar a tela. Quando for a próxima batida, o botão grande já mostra o que fazer."}</p>
              <div style={{ ...S.display, color: C.cinza, fontSize: 13, marginTop: 10 }}>Comprovante do seu ponto (guarde se precisar)</div>
              {comprovante.pendente && (
                <div style={{ fontSize: 12, color: C.branco, background: "#3A2A08", borderRadius: 8, padding: 10, marginTop: 8, lineHeight: 1.55 }}>
                  Sua batida foi salva <b>neste aparelho</b> com o horário de agora e será enviada automaticamente quando a rede voltar.
                  O NSR (número sequencial oficial) é gerado no envio.
                </div>
              )}
              <div style={{ fontSize: 13, marginTop: 8, lineHeight: 1.7 }}>
                NSR: <b>{String(comprovante.nsr).padStart(9, "0")}</b><br />
                {EMPRESA.nome} · CNPJ {EMPRESA.cnpj}<br />
                Local: {EMPRESA.endereco}<br />
                Colaborador: {user.nome}{cpfValido(user.cpf) ? ` · CPF ${fmtCPF(user.cpf)}` : ""}<br />
                Programa (REP-P): {CONFIG_FISCAL.ptrp.nome} {CONFIG_FISCAL.ptrp.versao} · INPI {/^0*$/.test(CONFIG_FISCAL.nrInpi) ? "registro em andamento" : CONFIG_FISCAL.nrInpi}<br />
                Marcação: <b>{comprovante.tipo.toUpperCase()}</b> em {fmtDataHora(comprovante.ts)}<br />
                Geo: {comprovante.lat != null ? `${comprovante.lat}, ${comprovante.lng}` : (comprovante.geoStatus === "dispensado_por_falha" ? "sem localização (justificada)" : comprovante.geoStatus === "sem_geofence" ? "não exigida" : "indisponível")}{geo?.local ? ` · dentro do raio de "${geo.local}"` : ""} · Identidade: {comprovante.metodo === "webauthn_servidor" ? "biometria validada no servidor" : comprovante.metodo === "webauthn_local" ? "biometria conferida localmente (demo)" : "sem verificação biométrica"}<br />
                Hash SHA-256: <b style={{ fontFamily: "monospace", fontSize: 12 }}>{comprovante.hashSha256 ? comprovante.hashSha256.substring(0, 16) + "…" : "—"}</b>{comprovante.hashSha256 && <span title={comprovante.hashSha256} style={{ cursor: "help", marginLeft: 4 }}>ⓘ</span>}
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 12 }} className="no-print">
                <button style={S.btnGhost} aria-label="Imprimir comprovante do ponto" onClick={() => window.print()}>🖨 Imprimir comprovante</button>
                <button style={{ ...S.btn, minHeight: 52, fontSize: 16, padding: "12px 22px" }} onClick={() => setFluxoPonto(null)}>Entendi, fechar</button>
              </div>
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ ...S.card, padding: 18 }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: C.cinza }}>Hoje</div>
            <div style={{ fontSize: 13, color: C.cinza, marginTop: 3 }}>Horário de trabalho: {expHoje.rotulo}</div>
            <div data-proximo-passo hidden aria-hidden="true" />
            {doDia.length === 0 ? <p style={{ fontSize: 13.5, color: C.cinza, lineHeight: 1.6, margin: "12px 0 0" }}>Você ainda não bateu o ponto hoje. Quando bater, o horário aparece aqui na hora.</p> :
              doDia.map((r, idx) => {
                let etapaNome = r.tipo;
                if (temLancheHoje) {
                  const etapas = ["Entrada (início)", "Saída para almoço", "Retorno do almoço", "Início do lanche", "Fim do lanche", "Saída final"];
                  etapaNome = etapas[idx] || (r.tipo === "entrada" ? "Entrada extra" : "Saída extra");
                } else if (expHoje.almocoMin > 0) {
                  const etapas = ["Entrada", "Saída almoço", "Retorno almoço", "Saída final"];
                  etapaNome = etapas[idx] || (r.tipo === "entrada" ? "Entrada extra" : "Saída extra");
                }
                return (
                  <div key={r.nsr} style={{ fontSize: 13.5, marginTop: 6, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: "50%", background: r.tipo === "entrada" ? C.verde : C.vermelho }} /><b>{etapaNome}</b></span>
                    <span style={{ color: C.branco }}>{fmtHora(r.ts)}</span>
                  </div>
                );
              })}
          </div>
          <CartaoSuaSemana user={user} registros={registros} faltas={faltas} />
          <div style={{ ...S.card, padding: 18 }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.12em", textTransform: "uppercase", color: C.cinza }}>Suas horas a mais ou a menos (10 dias)</div>
            <div style={{ ...S.display, fontSize: 30, color: a.saldoMin >= 0 ? C.verde : C.vermelho }}>{hmm(a.saldoMin)}</div>
            <div style={{ fontSize: 13, color: C.cinza }}>{a.atrasos} {a.atrasos === 1 ? "atraso" : "atrasos"} · {a.faltas} {a.faltas === 1 ? "falta" : "faltas"}</div>
          </div>
          <CartaoBemEstar userId={user.id} />
      <CartaoCombinados acoes={acoes} onAlternar={onAlternarCombinado} onAbrirRoteiro={onAbrirRoteiro} />
        </div>
      </div>
      <GavetaPonto id="hoje-detalhes" titulo="Detalhes da jornada" rotulo="Ver detalhes da jornada"
        descricao="Horários de trabalho e avisos de lembrete">
        <div style={{ fontSize: 15, lineHeight: 1.65 }}>
<p style={{ fontSize: 15, color: C.branco, margin: 0, lineHeight: 1.65 }}>
          {lanchePreHoje && "Pausa da tarde pré-assinalada das 17h00 às 17h30 — não precisa bater a pausa nem o retorno. Avisamos às 16h50 e 17h20; lembre de bater a saída às " + (jornada42h(dataISO(new Date())) ? "18h24 (aviso às 18h14)" : "18h (aviso às 17h50)") + ". "}
          {jornada42h(dataISO(new Date()))
            ? "Segunda a sexta das 8h30 às 18h24 (8h24 trabalhadas), com 1h de almoço e 30min de lanche da tarde das 17h às 17h30. Sem expediente aos sábados — 42h por semana."
            : horarioLanche(dataISO(new Date()))
            ? "A partir de 16/12/2026 (fim da escala 6x1): segunda a sexta das 8h30 às 18h24 e sem expediente aos sábados (42h por semana). Até 15/12 vigora: segunda a sexta das 8h30 às 18h00 (1h de almoço e 30min de lanche da tarde entre 15h e 17h — total 8h trabalhadas por dia); Sábado das 8h às 12h (4h, sem almoço e sem lanche)."
            : "A partir de 02/11/2026: segunda a sexta das 8h30 às 18h00 (1h de almoço e 30min de lanche da tarde entre 15h e 17h — total 8h trabalhadas por dia); Sábado das 8h às 12h (4h, sem almoço e sem lanche). Até 01/11 vigora: seg-sex 9h às 18h; sáb 8h às 12h."}
        </p>
        </div>
      {(notifStatus === "default" || notifStatus === "unsupported") && (
        <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
          {notifStatus === "default"
            ? <button style={{ ...S.btnGhost, fontSize: 12, padding: "8px 14px" }} onClick={onPedirNotif}>Ativar aviso de lembrete no celular</button>
            : !appInstalado() && <span style={{ fontSize: 12, color: C.cinza }}>Para receber aviso do celular, adicione o app à tela de início.</span>}
        </div>
      )}
      {(notifStatus === "denied" || notifStatus === "unsupported") && (
        <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0" }}>
          {legendaLembretes(notifStatus, appInstalado())}
        </p>
      )}
      </GavetaPonto>
      <CartaoMomento nome={user.nome} doDia={doDia} />
      <CartaoReuniao user={user} doDia={doDia} onAbrirRoteiro={onAbrirRoteiro} acoes={acoes} respostas={respostas}
        salas={salas} presencas={presencas} presencaNoBanco={presencaNoBanco} onEntrarSala={onEntrarSala} />
      {!temLocais && (
        <p style={{ fontSize: 12.5, color: C.cinza, margin: "10px 0 0", lineHeight: 1.55 }}>O gestor ainda não cadastrou o local de trabalho. Pode bater o ponto do mesmo jeito.</p>
      )}
      {permGeo === "denied" && (
        <div style={{ ...S.card, marginTop: 12, padding: 14, borderLeft: `4px solid ${C.dourado}`, textAlign: "left" }}>
          <div style={{ fontSize: 14, color: C.branco, fontWeight: 700 }}>Localização bloqueada neste navegador</div>
          <p style={{ fontSize: 12.5, color: C.branco, marginTop: 6, lineHeight: 1.6 }}>{GEO_MOTIVOS.permissao_negada.comoResolver}</p>
        </div>
      )}
      {emAlerta.length > 0 && (
        <div style={{ ...S.card, marginTop: 14, padding: 14, borderLeft: `4px solid ${eleg.elegivel ? C.dourado : C.vermelho}`, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span aria-hidden="true" style={{ width: 12, height: 12, borderRadius: "50%", background: eleg.elegivel ? C.dourado : C.vermelho, flex: "0 0 auto" }} />
          <div style={{ flex: 1, fontSize: 13 }}>
            <b>{eleg.elegivel ? "Atenção ao Prêmio Performance:" : "Prêmio Performance deste mês não elegível:"}</b>{" "}
            {emAlerta.map(m => `${m.label.toLowerCase()}: ${m.valor}${m.unidade} de ${m.limite}${m.unidade}`).join(" · ")}
            {eleg.elegivel && " — ainda dá pra segurar dentro do limite até o fechamento."}
          </div>
        </div>
      )}
    </div>
  );
}

/* Central de pedidos do colaborador: um lugar so para tudo o que ele pede ou envia. */
function TelaPedidos({ itens, onIr, resumo }) {
  const descricoes = {
    justificar: "Faltou ou atrasou? Conte o motivo aqui.",
    atestados: "Mande a foto ou o arquivo do atestado.",
    ferias: "Peça suas férias e veja a resposta.",
    banco: "Veja suas horas a mais e peça folga.",
    compras: "Veja o que comprou na empresa e as parcelas.",
  };
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Meus pedidos</h1>
      <p style={{ fontSize: 15, color: C.cinza, margin: "6px 0 4px", lineHeight: 1.5 }}>Você pede, o gestor confere e a resposta aparece aqui.</p>
      <CenaEtapa4 id="pedidos" eyebrow="Como anda seu pedido" titulo="Pedir, conferir, responder" cena={cenaPedidosPonto(resumo)} />
      <p style={{ fontSize: 15, fontWeight: 700, color: C.branco, margin: "18px 0 10px" }}>Escolha o que você precisa:</p>
      <div style={{ display: "grid", gap: 10 }}>
        {itens.slice(0, 3).map(([k, label], i) => (
          <button key={k} className="pr-pedido-item" style={{ ...S.card, textAlign: "left", cursor: "pointer", color: C.branco, padding: "16px 18px", "--i": i }} onClick={() => onIr(k)}>
            <span className="pr-pedido-item-texto"><b>{label}</b><small>{descricoes[k] || ""}</small></span>
            <span className="pr-pedido-item-seta" aria-hidden="true">›</span>
          </button>
        ))}
        <GavetaPonto id="pedidos-mais" titulo="Mais ações" rotulo="Mais ações"
          descricao="Banco de horas e minhas compras">
          <div style={{ display: "grid", gap: 10 }}>
            {itens.slice(3).map(([k, label], i) => (
              <button key={k} className="pr-pedido-item pr-gaveta-acao" style={{ ...S.card, textAlign: "left", cursor: "pointer", color: C.branco, padding: "16px 18px", "--i": i + 3, minHeight: 60 }} onClick={() => onIr(k)}>
                <span className="pr-pedido-item-texto"><b>{label}</b><small>{descricoes[k] || ""}</small></span>
                <span className="pr-pedido-item-seta" aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        </GavetaPonto>
      </div>
    </div>
  );
}
function TelaEspelho({ user, registros, exportarAFD, exportarAEJ, aceites = [], onAceitar, ajustes = [], onPedirAjuste }) {
  const [pedindo, setPedindo] = useState(null); // { dia, regs }
  const todosDias = agruparPorDia(registros, user.id);
  // O espelho e o aceite sao MENSAIS: lista as competencias com marcacao, mais recente primeiro.
  const comps = Array.from(new Set(Object.values(todosDias).map((regs) => compDe(new Date(regs[0].ts))))).sort().reverse();
  const [comp, setComp] = useState(comps[0] || compAtual());
  const chaveComps = comps.join(",");
  useEffect(() => { if (comps.length && comps.indexOf(comp) < 0) setComp(comps[0]); }, [chaveComps]);
  const dias = {};
  Object.entries(todosDias).forEach(([dia, regs]) => { if (compDe(new Date(regs[0].ts)) === comp) dias[dia] = regs; });
  const aceite = aceites.find((a) => a.userId === user.id && a.tipo === "espelho" && a.ref === comp);
  const totais = Object.values(dias).reduce((ac, regs) => {
    const exp = expedienteDoDia(new Date(regs[0].ts));
    const min = minutosDia(regs);
    const pares = Math.min(regs.filter((r) => r.tipo === "entrada").length, regs.filter((r) => r.tipo === "saida").length);
    const desc = exp.intervaloMin > 0
      ? (pares <= 1 ? exp.intervaloMin : (pares === 2 && exp.lancheMin ? exp.lancheMin : 0))
      : 0;
    return { dias: ac.dias + 1, trab: ac.trab + Math.max(0, min - desc), prev: ac.prev + exp.jornadaMin, saldo: ac.saldo + (min - desc - exp.jornadaMin) };
  }, { dias: 0, trab: 0, prev: 0, saldo: 0 });
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Espelho de ponto</h1>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }} className="no-print">
          <select style={{ ...S.input, width: "auto", padding: "10px 12px", fontSize: 14 }} value={comp} onChange={(e) => setComp(e.target.value)}>
            {(comps.length ? comps : [comp]).map((c) => <option key={c} value={c}>{rotuloComp(c)}</option>)}
          </select>
          <button style={S.btn} onClick={() => baixarPDF(pdfEspelhoPonto(user, dias, comp, aceite), `espelho-${comp}.pdf`)}>🖨 Espelho em PDF</button>
        </div>
      </div>
      <div style={{ ...S.card, marginTop: 14, display: "flex", gap: 22, flexWrap: "wrap" }}>
        {[["Dias com marcação", String(totais.dias)], ["Trabalhado", hmm(totais.trab)], ["Previsto", hmm(totais.prev)], ["Saldo do mês", hmm(totais.saldo)]].map(([rot, val]) => (
          <div key={rot}>
            <div style={{ fontSize: 12, color: C.cinza }}>{rot}</div>
            <div style={{ ...S.display, fontSize: 20, color: rot === "Saldo do mês" ? (totais.saldo >= 0 ? C.verde : C.vermelho) : C.branco }}>{val}</div>
          </div>
        ))}
      </div>
      <div className="no-print" style={{ marginTop: 12 }}>
        <GavetaPonto id="horarios-dias" titulo="Dias do mês" rotulo="Ver dias do mês"
          descricao="Marcações de cada dia, saldo e pedir correção">
      <div style={{ ...S.card, marginTop: 14 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead><tr style={{ color: C.cinza, textAlign: "left" }}><th style={{ padding: 8 }}>Data</th><th>Marcações</th><th>Trabalhado</th><th>Saldo do dia</th><th className="no-print"></th></tr></thead>
          <tbody>
            {Object.entries(dias).map(([dia, regs]) => {
              const exp = expedienteDoDia(new Date(regs[0].ts));
              const min = minutosDia(regs);
              const pares = Math.min(regs.filter(r => r.tipo === "entrada").length, regs.filter(r => r.tipo === "saida").length);
              const desc = exp.intervaloMin > 0
                ? (pares <= 1 ? exp.intervaloMin : (pares === 2 && exp.lancheMin ? exp.lancheMin : 0))
                : 0;
              const saldo = min - desc - exp.jornadaMin;
              return (
                <tr key={dia} style={{ borderTop: "1px solid rgba(191,227,227,.18)" }}>
                  <td style={{ padding: 8, fontWeight: 700 }}>{dia} <span style={{ fontSize: 12, color: C.cinza, fontWeight: 400 }}>{exp.rotulo}</span></td>
                  <td>{regs.map(r => fmtHora(r.ts) + (r.ajustada ? "*" : r.automatica ? "ᴬ" : "") + (r.metodo === "sem_verificacao" ? "⚠" : "") + (r.pendente ? "⏳" : r.offline ? "ᶠ" : "") + (r.geoStatus === "dispensado_por_falha" ? "📍" : "")).join(" · ")}</td>
                  <td>{hmm(Math.max(0, min - desc))}</td>
                  <td style={{ color: saldo >= 0 ? C.verde : C.vermelho, fontWeight: 700 }}>{hmm(saldo)}</td>
                  <td className="no-print" style={{ textAlign: "right" }}>
                    {(() => {
                      const doDia = ajustes.filter((a) => a.dia === dataISO(new Date(regs[0].ts)));
                      const pend = doDia.find((a) => a.status === "pendente");
                      if (pend) return <span style={{ ...S.tag(C.amarelo, "#04181a"), fontSize: 12 }} title={pend.motivo}>em análise</span>;
                      const recusado = doDia.find((a) => a.status === "recusado");
                      return (
                        <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                          {recusado && <span style={{ ...S.tag(C.vermelho, C.preto), fontSize: 12 }} title={recusado.resposta || "sem resposta"}>recusado</span>}
                          <button style={{ ...S.btnGhost, padding: "5px 10px", fontSize: 12 }} onClick={() => setPedindo({ dia: dataISO(new Date(regs[0].ts)), regs })}>Pedir correção</button>
                        </span>
                      );
                    })()}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {pedindo && (
          <FormAjustePonto
            dia={pedindo.dia}
            regs={pedindo.regs}
            userId={user.id}
            onCancelar={() => setPedindo(null)}
            onEnviar={async (p) => { await onPedirAjuste(p); setPedindo(null); }}
          />
        )}
        {ajustes.length > 0 && (
          <div className="no-print" style={{ marginTop: 14, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
            <div style={{ fontSize: 12, color: C.cinza, marginBottom: 6 }}>Seus pedidos de correção</div>
            {ajustes.slice(0, 8).map((a) => (
              <div key={a.id} style={{ fontSize: 12, color: "#bfe3e3", padding: "5px 0", borderTop: "1px solid #0a2427", lineHeight: 1.6 }}>
                {fmtData(a.dia + "T12:00:00")} · {resumoAjuste(a)} · <b style={{ color: a.status === "aprovado" ? C.verde : a.status === "recusado" ? C.vermelho : C.amarelo }}>{a.status}</b>
                {a.resposta ? " — " + a.resposta : ""}
              </div>
            ))}
          </div>
        )}
        {(() => {
          const todosRegs = Object.values(dias).reduce((ac, v) => ac.concat(v), []);
          const marcas = [
            { s: "ᴬ", d: "saída preenchida automaticamente pelo sistema", tem: todosRegs.some(r => r && r.automatica) },
            { s: "*", d: "horário corrigido com justificativa", tem: todosRegs.some(r => r && r.ajustada) },
            { s: "⚠", d: "batida sem verificação biométrica", tem: todosRegs.some(r => r && r.metodo === "sem_verificacao") },
            { s: "⏳", d: "aguardando envio ao servidor", tem: todosRegs.some(r => r && r.pendente) },
            { s: "ᶠ", d: "registrada sem rede (horário do aparelho)", tem: todosRegs.some(r => r && r.offline) },
            { s: "📍", d: "registrada sem localização, com justificativa", tem: todosRegs.some(r => r && r.geoStatus === "dispensado_por_falha") },
          ].filter(m => m.tem);
          return (
            <div style={{ fontSize: 12, color: C.cinza, marginTop: 10 }}>
              {marcas.length > 0 && <p style={{ margin: "0 0 6px" }}>Legenda: {marcas.map(m => m.s + " = " + m.d).join(" · ")}</p>}
              <Detalhes titulo="Regras da jornada"><p style={{ margin: 0 }}>Horário de hoje: {expedienteDoDia(new Date()).rotulo}. Desde 16/12/2026 (fim da escala 6x1, EC 141/2026): segunda a sexta 8:30 às 18:24, sem expediente aos sábados (42h por semana). De 02/11 a 15/12/2026: seg-sex 8:30 às 18:00 e sábado 8:00 às 12:00. De 02/10 a 01/11/2026: seg-sex 9:00 às 18:00 e sábado 8:00 às 12:00. Até 01/10/2026: seg-sex 8:00 às 18:00 e sábado 8:00 às 13:00. Domingos e feriados: fechado. Com um único par entrada/saída no dia, a 1h de intervalo é descontada da presença. Horas além da jornada do dia entram no banco de horas (acordo individual escrito, CLT art. 59 §5º) ou são pagas como extra com adicional mínimo de 50%.</p></Detalhes>
            </div>
          );
        })()}
      </div>
        </GavetaPonto>
      </div>
      <div className="no-print" style={{ marginTop: 12 }}>
        <GavetaPonto id="horarios-mais" titulo="Mais ações e regras" rotulo="Mais ações"
          descricao="Exportar arquivos e regras da jornada">
          <div style={{ display: "grid", gap: 10 }}>
            <button className="pr-gaveta-acao" style={{ ...S.btnGhost, minHeight: 56, fontSize: 15, textAlign: "left" }} onClick={exportarAFD}>⬇ Exportar AFD (leiaute 003)</button>
            <button className="pr-gaveta-acao" style={{ ...S.btnGhost, minHeight: 56, fontSize: 15, textAlign: "left" }} onClick={exportarAEJ}>⬇ Exportar AEJ (leiaute 001)</button>
          </div>
      <div style={{ ...S.card, marginTop: 14, padding: 14, borderLeft: "4px solid " + C.bordaForte, textAlign: "left" }}>
        <div style={{ fontSize: 13, color: C.branco, fontWeight: 700 }}>Jornada de trabalho</div>
        <p style={{ fontSize: 12, color: C.branco, margin: "4px 0 0", lineHeight: 1.5 }}>
          A partir de 02/11/2026: segunda a sexta das 8h30 às 18h00 (com 1h de almoço e 30min de lanche da tarde das 15h às 17h — total 8h trabalhadas); sábado das 8h às 12h (4h, sem almoço e sem lanche). Dias anteriores seguem as regras contratuais da época sem recalcular o passado.
        </p>
      </div>
        </GavetaPonto>
      </div>
      {(() => {
        const chaves = Object.keys(dias);
        const ultimoDia = chaves.length ? dias[chaves[chaves.length - 1]] : [];
        const ultimoIso = ultimoDia.length ? dataISO(new Date(ultimoDia[0].ts)) : "";
        return (
          <CenaEtapa4 id="horarios" eyebrow="Seu mês em camadas" titulo="Entrada, pausa, saída, total"
            cena={cenaHorariosPonto({
              horas: ultimoDia.map((r) => fmtHora(r.ts)),
              totalTexto: hmm(totais.trab), dias: totais.dias,
              aceito: !!aceite, incompleto: ultimoDia.length % 2 === 1,
              ehHoje: ultimoIso === dataISO(new Date()),
            })} />
        );
      })()}
      {onAceitar && <ConfereEspelho comp={comp} aceite={aceite} onAceitar={onAceitar} />}
    </div>
  );
}

/* Aceite mensal do espelho de ponto: prova datada de que o colaborador conferiu as
   proprias marcacoes. Contestar exige descrever a divergencia, que chega ao gestor.
   O aceite e ciencia - nao convalida erro nem impede correcao depois (CLT art. 9º). */
/* Pedido de correcao de marcacao. Mora dentro do espelho, na linha do dia
   errado, porque e olhando o espelho que a pessoa percebe o problema. */
function FormAjustePonto({ dia, regs = [], userId, onCancelar, onEnviar }) {
  const [acao, setAcao] = useState(regs.length ? "alterar" : "incluir");
  const [tipo, setTipo] = useState("saida");
  const [alvo, setAlvo] = useState((regs[0] || {}).ts || "");
  const [hora, setHora] = useState("18:00");
  const [motivo, setMotivo] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState(null);
  const montar = () => ({
    userId, dia, acao,
    tipo: acao === "excluir" ? null : tipo,
    alvoTs: acao === "incluir" ? null : alvo,
    horaNova: acao === "excluir" ? null : dia + "T" + hora + ":00",
    motivo,
  });
  const enviar = async () => {
    if (salvando) return;
    const p = montar();
    const e = validarAjuste(p, regs);
    if (e) { setErro(e); return; }
    setSalvando(true); setErro(null);
    try { await onEnviar(p); }
    catch (ex) { setErro(mensagemAmigavel(ex, "ao enviar o pedido de correção")); }
    finally { setSalvando(false); }
  };
  const rotulo = { incluir: "Faltou uma marcação", alterar: "O horário está errado", excluir: "Essa marcação não deveria existir" };
  return (
    <div className="no-print" style={{ ...S.card, marginTop: 14, borderLeft: "4px solid " + C.amarelo }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>✎ Pedir correção — {fmtData(dia + "T12:00:00")}</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 12px", lineHeight: 1.6 }}>
        A marcação original continua guardada do jeito que o relógio gravou. O gestor
        aprova ou recusa, e só depois disso a correção passa a valer no seu espelho e no banco de horas.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 10 }}>
        {AJUSTE_ACOES.map((a) => (
          <button key={a} onClick={() => setAcao(a)} disabled={a !== "incluir" && regs.length === 0}
            style={{ ...(acao === a ? S.btn : S.btnGhost), padding: "8px 12px", fontSize: 12, opacity: a !== "incluir" && regs.length === 0 ? 0.4 : 1 }}>
            {rotulo[a]}
          </button>
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {acao !== "incluir" && (
          <label style={{ fontSize: 12, color: C.cinza }}>Qual marcação
            <select style={{ ...S.input, padding: "10px 12px", fontSize: 14 }} value={alvo} onChange={(e) => setAlvo(e.target.value)}>
              {regs.map((r) => <option key={r.ts} value={r.ts}>{fmtHora(r.ts)} · {r.tipo}</option>)}
            </select>
          </label>
        )}
        {acao !== "excluir" && (
          <label style={{ fontSize: 12, color: C.cinza }}>É entrada ou saída
            <select style={{ ...S.input, padding: "10px 12px", fontSize: 14 }} value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option value="entrada">entrada</option>
              <option value="saida">saída</option>
            </select>
          </label>
        )}
        {acao !== "excluir" && (
          <label style={{ fontSize: 12, color: C.cinza }}>Horário certo
            <input type="time" style={{ ...S.input, padding: "10px 12px", fontSize: 14 }} value={hora} onChange={(e) => setHora(e.target.value)} />
          </label>
        )}
      </div>
      <textarea style={{ ...S.input, marginTop: 10, minHeight: 76, fontSize: 14 }} maxLength={LIMITES.obs} value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        placeholder="O que aconteceu? Ex.: fiquei atendendo cliente e só lembrei de bater o ponto no dia seguinte." />
      {erro && <p style={{ fontSize: 12, color: C.vermelho, marginTop: 8 }}>{erro}</p>}
      <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
        <button style={{ ...S.btn, padding: "10px 16px", fontSize: 13 }} disabled={salvando} onClick={enviar}>{salvando ? "⏳…" : "Enviar pedido"}</button>
        <button style={{ ...S.btnGhost, padding: "10px 16px", fontSize: 13 }} onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
  );
}

function ConfereEspelho({ comp, aceite, onAceitar }) {
  const [modo, setModo] = useState(null);
  const [obs, setObs] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => { setModo(null); setObs(""); setMsg(null); }, [comp]);
  const enviar = async (status) => {
    if (status === "contestado" && obs.trim().length < 10) { setMsg({ ok: false, txt: "Descreva a divergência com pelo menos 10 caracteres — o gestor precisa saber o que corrigir." }); return; }
    setSalvando(true); setMsg(null);
    try {
      await onAceitar("espelho", comp, status, status === "contestado" ? obs.trim() : "");
      setModo(null); setObs("");
      setMsg({ ok: true, txt: status === "aceito" ? "Conferência registrada com data e hora." : "Divergência registrada — ela aparece no painel do gestor." });
    } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e, "ao registrar a conferência do espelho") }); }
    finally { setSalvando(false); }
  };
  const jaAceito = aceite && aceite.status === "aceito";
  return (
    <div style={{ ...S.card, marginTop: 14, borderLeft: `4px solid ${aceite ? (jaAceito ? C.verde : C.vermelho) : C.amarelo}` }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>✔ Conferência do espelho de {rotuloComp(comp)}</div>
      {aceite ? (
        <p style={{ fontSize: 13, color: jaAceito ? C.verde : C.vermelho, margin: "8px 0 0", lineHeight: 1.6 }}>
          {jaAceito ? "Você conferiu e aceitou este espelho" : "Você registrou uma divergência neste espelho"} em {fmtDataHora(aceite.em)}.
          {aceite.obs ? <span style={{ color: C.cinza }}> Divergência apontada: {aceite.obs}</span> : null}
        </p>
      ) : (
        <p style={{ fontSize: 13, color: C.cinza, margin: "8px 0 0", lineHeight: 1.6 }}>Confira as marcações acima. Se estiver tudo certo, registre o aceite; se algo estiver errado, aponte a divergência.</p>
      )}
      {modo === "contestar" && (
        <textarea style={{ ...S.input, marginTop: 10, minHeight: 70, fontSize: 14 }} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="Ex.: no dia 12 a saída foi lançada pelo sistema; saí às 18h10." />
      )}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
        {modo === "contestar" ? (
          <>
            <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: salvando ? 0.6 : 1 }} disabled={salvando} onClick={() => enviar("contestado")}>{salvando ? "⏳…" : "Enviar divergência"}</button>
            <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => { setModo(null); setObs(""); }}>Cancelar</button>
          </>
        ) : (
          <>
            <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: salvando ? 0.6 : 1 }} disabled={salvando} onClick={() => enviar("aceito")}>{salvando ? "⏳…" : jaAceito ? "Confirmar de novo" : "Está tudo certo"}</button>
            <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => setModo("contestar")}>Tenho uma divergência</button>
          </>
        )}
      </div>
      {msg && <p style={{ fontSize: 12.5, color: msg.ok ? C.verde : C.vermelho, margin: "8px 0 0" }}>{msg.txt}</p>}
      <Detalhes titulo="O que significa este aceite"><p style={{ margin: 0 }}>O aceite registra apenas a sua ciência das marcações do mês: ele não convalida erro nem impede correção posterior, administrativa ou judicial (CLT art. 9º). O espelho em PDF sai com a data e o resultado desta conferência.</p></Detalhes>
    </div>
  );
}

function TelaJustificar({ user, justificativas, onEnviar }) {
  const [texto, setTexto] = useState("");
  const [anexo, setAnexo] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState(null);
  const minhas = justificativas.filter(j => j.userId === user.id);
  const enviar = async () => {
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    setErroEnvio(null);
    try { await onEnviar(texto, anexo?.file || null); setTexto(""); setAnexo(null); }
    catch (e) { setErroEnvio(mensagemAmigavel(e, "ao enviar o arquivo")); }
    finally { setEnviando(false); }
  };
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Justificativas de atraso</h1>
      <div style={{ ...S.card, marginTop: 16 }}>
        <textarea style={{ ...S.input, minHeight: 90 }} placeholder="Descreva o motivo do atraso…" value={texto} onChange={e => setTexto(e.target.value)} />
        <div style={{ display: "flex", gap: 10, marginTop: 10, alignItems: "center" }}>
          <label style={{ ...S.btnGhost, cursor: "pointer" }}>📎 {anexo ? anexo.nome : "Anexar evidência"}
            <input type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={e => { const f = e.target.files[0]; if (!f) return; const p = validarArquivo(f); if (p) { setErroEnvio(p); return; } setErroEnvio(null); setAnexo({ nome: f.name, tamanho: f.size, file: f }); }} />
            {erroEnvio && <span role="alert" style={{ fontSize: 13, color: C.vermelho, display: "block", marginTop: 8 }}>{erroEnvio}</span>}
          </label>
          <button style={{ ...S.btn, opacity: enviando ? 0.6 : 1 }} disabled={enviando} onClick={enviar}>{enviando ? "Enviando…" : "Enviar pra aprovação"}</button>
        </div>
      </div>
      {minhas.map(j => (
        <div key={j.id} style={{ ...S.card, marginTop: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <b style={{ fontSize: 14 }}>{fmtDataHora(j.data)}</b><Badge st={j.status} />
          </div>
          <p style={{ fontSize: 14, color: "#bfe3e3", margin: "8px 0 0" }}>{j.texto}</p>
          {j.anexo && <div style={{ fontSize: 12, color: C.cinza, marginTop: 6 }}>📎 {j.anexo.nome}</div>}
        </div>
      ))}
    </div>
  );
}

function TelaAtestados({ user, atestados, onEnviar }) {
  const meus = atestados.filter(a => a.userId === user.id);
  const [obs, setObs] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState(null);
  const anexar = (f) => {
    if (!f || enviando) return;
    const problema = validarArquivo(f); // valida antes de ler: feedback imediato
    if (problema) { setErroEnvio(problema); return; }
    setErroEnvio(null);
    const r = new FileReader();
    r.onload = async () => {
      setEnviando(true);
      try { await onEnviar(f, obs, f.type.startsWith("image") ? r.result : null); setObs(""); }
      catch (e) { setErroEnvio(mensagemAmigavel(e, "ao enviar o arquivo")); }
      finally { setEnviando(false); }
    };
    r.readAsDataURL(f);
  };
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Atestados médicos</h1>
      <div style={{ ...S.card, marginTop: 16 }}>
        <input style={S.input} placeholder="Observação (opcional): CID, dias de afastamento…" value={obs} onChange={e => setObs(e.target.value)} />
        <label style={{ ...S.btn, display: "inline-block", marginTop: 10, cursor: "pointer", opacity: enviando ? 0.6 : 1 }}>{enviando ? "⏳ Enviando…" : "📤 Enviar atestado (foto ou PDF)"}
          <input type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={e => anexar(e.target.files[0])} />
          {erroEnvio && <p role="alert" style={{ fontSize: 13, color: C.vermelho, marginTop: 8 }}>{erroEnvio}</p>}
        </label>
        <p style={{ fontSize: 12, color: C.cinza, marginTop: 10 }}>Atestado é dado sensível de saúde (LGPD art. 5º, II): o arquivo fica em armazenamento privado, visível só para você e o gestor.</p>
      </div>
      {meus.map(a => (
        <div key={a.id} style={{ ...S.card, marginTop: 12, display: "flex", gap: 14, alignItems: "center" }}>
          {a.preview ? <img src={a.preview} alt="" style={{ width: 70, height: 70, objectFit: "cover", borderRadius: 8 }} /> : <div style={{ fontSize: 34 }}>📄</div>}
          <div style={{ flex: 1 }}>
            <b style={{ fontSize: 14 }}>{a.nome}</b>
            <div style={{ fontSize: 12, color: C.cinza }}>{fmtDataHora(a.data)} {a.obs && `· ${a.obs}`}</div>
          </div>
          <Badge st={a.status} />
        </div>
      ))}
    </div>
  );
}

function TelaFerias({ user, ferias, agendarFerias }) {
  const [inicio, setInicio] = useState("");
  const [dias, setDias] = useState(30);
  const [msg, setMsg] = useState(null);
  const minhas = ferias.filter(f => f.userId === user.id);
  const adm = dataLocal(user.admissao);
  const elegivel = new Date() >= addMeses(adm, 12);
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Agendamento de férias</h1>
      <div style={{ ...S.card, marginTop: 16 }}>
        <div style={{ fontSize: 14, color: C.cinza }}>Admissão: <b style={{ color: C.branco }}>{fmtData(user.admissao)}</b> · {elegivel ? <span style={{ color: C.verde }}>✔ período aquisitivo completo</span> : <span style={{ color: C.vermelho }}>✖ ainda no período aquisitivo (12 meses)</span>}</div>
        <div style={{ display: "flex", gap: 10, marginTop: 14, flexWrap: "wrap" }}>
          <input type="date" style={{ ...S.input, width: 190 }} value={inicio} onChange={e => setInicio(e.target.value)} />
          <select style={{ ...S.input, width: 150 }} value={dias} onChange={e => setDias(e.target.value)}>
            <option value={30}>30 dias</option><option value={20}>20 dias</option><option value={15}>15 dias</option><option value={10}>10 dias</option>
          </select>
          <button style={S.btn} onClick={() => { if (!inicio) return; setMsg(agendarFerias(inicio, dias)); }}>Solicitar</button>
        </div>
        {msg && <p style={{ marginTop: 12, fontSize: 14, color: msg.ok ? C.verde : C.vermelho }}>{msg.msg}</p>}
        <Detalhes titulo="Regras de férias"><p style={{ margin: 0 }}>Regras: 12 meses de casa pra liberar (CLT art. 130) + antecedência mínima de <b style={{ color: C.branco }}>5 meses</b> contada dia a dia a partir de hoje (política interna da Renovar Tech — o mínimo legal é 30 dias, CLT art. 135, mas a regra interna é mais restritiva e prevalece). <b style={{ color: C.branco }}>Fracionamento validado pelo sistema</b> (CLT art. 134 §1º): no máximo 3 períodos por ciclo aquisitivo, um deles com 14+ dias corridos e os demais com 5+ dias cada, somando até 30 dias.</p></Detalhes>
      </div>
      {minhas.map(f => (
        <div key={f.id} style={{ ...S.card, marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div><b>{fmtData(f.inicio + "T00:00:00")}</b> · {f.dias} dias</div><Badge st={f.status} />
        </div>
      ))}
    </div>
  );
}

/* Fase do dia a partir das marcações: quem ainda não bateu está chegando,
   quem bateu entrada está em jornada, o resto já encerrou. Mesma regra do
   CartaoMomento — é ela que decide qual dos dois avisos aparece. */
function faseDoDia(doDia) {
  const lista = doDia || [];
  const ult = lista.reduce((m, r) => (!m || new Date(r.ts).getTime() > new Date(m.ts).getTime() ? r : m), null);
  return !ult ? "chegada" : (ult.tipo === "entrada" ? "jornada" : "saida");
}

/* O aviso da reunião. Aparece duas vezes: ao encerrar o expediente, falando
   do próximo dia com reunião, e ao chegar, falando da reunião do dia. Além
   do cartão dispara um aviso do celular, uma única vez por etapa. */
function CartaoReuniao({ user, doDia, onAbrirRoteiro, acoes = [], respostas = [],
  salas = null, presencas = [], presencaNoBanco = false, onEntrarSala = null }) {
  const agora = new Date();
  const fase = faseDoDia(doDia);
  /* O time inteiro ve as salas do banco; sem banco, vale o que este aparelho
     guardou da ultima vez. */
  const salasDoTime = salas && Object.keys(salas).length ? salas : salasLer();
  let alvo = null;
  let etapa = "";
  if (fase === "saida") {
    const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1);
    alvo = proximasReunioes(amanha, 21);
    etapa = "vespera";
  } else {
    const hoje = reunioesDoDia(agora);
    const minAgora = agora.getHours() * 60 + agora.getMinutes();
    const restantes = hoje.filter((r) => minAgora < inicioEmMinutos(r.inicio) + r.duracaoMin);
    if (restantes.length) { alvo = { data: new Date(agora), reunioes: restantes }; etapa = "dia"; }
  }
  const diaIso = alvo ? dataISO(alvo.data) : "";
  const idsAlvo = alvo ? alvo.reunioes.map((r) => r.id).join(",") : "";
  /* Os assuntos que o time ja colocou na mesa. Contagem, nunca o texto: aviso
     de celular aparece na tela de bloqueio, e pedido de ajuda de colega nao e
     assunto para quem estiver olhando o celular por cima do ombro. */
  const pauta = alvo ? alvo.reunioes.map((r) => assuntosDaReuniao(r, respostas, acoes, diaIso)) : [];
  const pautaTxt = pauta.map((p) => p.join("+")).join("|");
  useEffect(() => {
    if (!alvo) return;
    /* Espera as respostas chegarem do banco antes de disparar - avisar sem a
       pauta e pior do que avisar dois segundos depois. */
    const t = setTimeout(() => {
      const rot = rotuloDiaReuniao(alvo.data, new Date());
      alvo.reunioes.forEach((r, i) => {
        if (avisoJaDado(user && user.id, diaIso, r.id, etapa)) return;
        marcarAviso(user && user.id, diaIso, r.id, etapa);
        notificarAparelho("Ponto Renovar · " + r.nome, textoAvisoReuniao(r, rot, pauta[i]), "reuniao-" + r.id + "-" + diaIso + "-" + etapa);
      });
    }, 2500);
    return () => clearTimeout(t);
  }, [diaIso, idsAlvo, etapa, pautaTxt]);
  if (!alvo) return null;
  const rotulo = rotuloDiaReuniao(alvo.data, agora);
  return (
    <div className="pr-relevo" style={{ ...S.card, marginTop: 14, padding: 16, borderLeft: "4px solid " + C.amarelo }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>
        {fase === "saida" ? "📌 Antes de ir: reunião " + rotulo : "📌 Reunião " + rotulo}
      </div>
      {alvo.reunioes.map((r, iR) => (
        <div key={r.id} style={{ marginTop: 12 }}>
          <div style={{ fontSize: 14, color: C.branco }}>
            {r.icone} <b>{r.nome}</b>
            <span style={{ color: C.cinza }}>{" · " + r.inicio + " · " + r.duracaoMin + " min"}</span>
          </div>
          <p style={{ fontSize: 12.5, color: C.cinza, margin: "4px 0 8px", lineHeight: 1.6 }}>{r.resumo}</p>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {r.blocos.map((b, i) => (
              <span key={i} style={{ ...S.tag(C.grafite, C.cinza), fontSize: 12 }}>{b.min + " min · " + b.titulo}</span>
            ))}
          </div>
          {(pauta[iR] || []).length ? (
            <div style={{ fontSize: 12.5, color: C.branco, marginTop: 8 }}>
              Já na mesa: {(pauta[iR] || []).join(" e ")}.
            </div>
          ) : null}
          {impedimentosDoDia(respostas, diaIso, r.id).length ? (
            <div style={{ fontSize: 12, color: C.cinza, marginTop: 4 }}>
              Pediram ajuda: {impedimentosDoDia(respostas, diaIso, r.id).map((x) => x.autor).join(", ")}.
            </div>
          ) : null}
          {(() => {
            const urlSala = salaDoRitual(salasDoTime, r.id);
            if (!urlSala) return null;
            const naSala = presencaAtiva(presencas, r.id, diaIso, agora.getTime());
            return (
              <div style={{ marginTop: 10 }}>
                <button style={{ ...S.btnGhost, padding: "8px 16px", fontSize: 13 }}
                  onClick={() => (onEntrarSala ? onEntrarSala(r.id, urlSala) : abrirSala(urlSala))}>🎥 Entrar na chamada</button>
                {presencaNoBanco ? (
                  <div style={{ fontSize: 12, color: naSala.length ? C.verde : C.cinza, marginTop: 6 }}>
                    {textoPresenca(naSala, user && user.id)}
                  </div>
                ) : null}
              </div>
            );
          })()}
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <button style={{ ...S.btn, padding: "8px 16px", fontSize: 13 }} onClick={onAbrirRoteiro}>Abrir o roteiro</button>
      </div>
    </div>
  );
}

function reuniaoAnterior(base) {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 1);
  for (let i = 0; i < 21; i++) {
    const l = reunioesDoDia(d);
    if (l.length) return { data: new Date(d), reunioes: l };
    d.setDate(d.getDate() - 1);
  }
  return null;
}

function mmss(seg) {
  const s = Math.max(0, Math.floor(seg));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

/* Roteiro cronometrado: o app conduz a reunião bloco a bloco para o horário
   não escorregar. Avisa quando faltam 2 minutos e nunca pula sozinho — quem
   decide avançar é quem está conduzindo. */
function Roteiro({ ritual, rodape, children }) {
  const [idx, setIdx] = useState(0);
  const [rodando, setRodando] = useState(false);
  const [restam, setRestam] = useState(ritual.blocos[0].min * 60);
  useEffect(() => { setIdx(0); setRodando(false); setRestam(ritual.blocos[0].min * 60); }, [ritual.id]);
  useEffect(() => {
    if (!rodando) return;
    const tick = setInterval(() => setRestam((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => clearInterval(tick);
  }, [rodando, idx, ritual.id]);
  const bloco = ritual.blocos[idx];
  useEffect(() => {
    if (rodando && restam === 120) notificarAparelho("Faltam 2 minutos", bloco.titulo + " · " + ritual.nome, "roteiro-bloco");
  }, [restam, rodando]);
  const total = bloco.min * 60;
  const pct = total ? Math.max(0, Math.min(100, ((total - restam) / total) * 100)) : 0;
  const estourou = restam === 0;
  function irPara(n) {
    const i = Math.max(0, Math.min(ritual.blocos.length - 1, n));
    setIdx(i);
    setRestam(ritual.blocos[i].min * 60);
  }
  return (
    <div className="pr-relevo" style={{ ...S.card, padding: 16 }}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
        {ritual.blocos.map((b, i) => (
          <button key={i} onClick={() => irPara(i)}
            style={{ ...S.tag(C.grafite, C.cinza), fontSize: 12, cursor: "pointer", border: "1px solid " + (i === idx ? C.amarelo : C.borda), color: i === idx ? C.amarelo : C.cinza, background: "transparent" }}>
            {(i + 1) + ". " + b.titulo}
          </button>
        ))}
      </div>
      <div style={{ ...S.display, fontSize: 17, color: C.branco }}>{bloco.titulo}</div>
      <p style={{ fontSize: 13, color: C.cinza, margin: "6px 0 14px", lineHeight: 1.65 }}>{bloco.detalhe}</p>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
        <div style={{ ...S.display, fontSize: 34, color: estourou ? C.vermelho : C.amarelo, letterSpacing: 1 }}>{mmss(restam)}</div>
        <div style={{ fontSize: 12, color: C.cinza }}>{"bloco de " + bloco.min + " min"}</div>
      </div>
      <div style={{ height: 8, borderRadius: 99, background: C.vidro, overflow: "hidden", marginTop: 8 }}>
        <div style={{ height: "100%", width: pct + "%", borderRadius: 99, background: estourou ? C.vermelho : C.amarelo, transition: "width .4s ease" }} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        <button style={{ ...S.btn, padding: "8px 18px", fontSize: 13 }} onClick={() => setRodando(!rodando)}>{rodando ? "⏸ Pausar" : "▶ Iniciar"}</button>
        <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => setRestam((s) => s + 60)}>+1 min</button>
        <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => irPara(idx - 1)} disabled={idx === 0}>Anterior</button>
        <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => irPara(idx + 1)} disabled={idx === ritual.blocos.length - 1}>Próximo bloco</button>
      </div>
      {children ? <div style={{ marginTop: 16, borderTop: "1px solid " + C.borda, paddingTop: 14 }}>{children(bloco)}</div> : null}
      {rodape ? <div style={{ marginTop: 14, borderTop: "1px solid " + C.borda, paddingTop: 14 }}>{rodape(bloco, idx === ritual.blocos.length - 1)}</div> : null}
    </div>
  );
}

/* Check-in de energia. A nota fica só neste aparelho: ninguém do RH lê, e
   ela não entra em prêmio, avaliação nem desligamento. O motivo é opcional. */
function FormEnergia({ user, hojeIso }) {
  const atual = energiaLer(user.id).filter((e) => e.data === hojeIso)[0] || null;
  const [nota, setNota] = useState(atual ? atual.nota : 0);
  const [motivo, setMotivo] = useState(atual ? atual.motivo : "");
  const [ajuda, setAjuda] = useState(atual ? atual.ajuda : "");
  const [salvo, setSalvo] = useState(false);
  return (
    <div>
      <div style={{ fontSize: 13, color: C.branco, marginBottom: 8 }}>Sua nota de ânimo hoje</div>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <button key={n} onClick={() => { setNota(n); setSalvo(false); }}
            style={{ width: 38, height: 38, borderRadius: 10, cursor: "pointer", fontWeight: 700, border: "1px solid " + (nota === n ? corEnergia(n) : C.borda), color: nota === n ? C.preto : C.cinza, background: nota === n ? corEnergia(n) : "transparent" }}>{n}</button>
        ))}
      </div>
      <textarea style={{ ...S.input, marginTop: 10, minHeight: 60 }} maxLength={280} value={motivo}
        onChange={(e) => { setMotivo(e.target.value); setSalvo(false); }} placeholder="Motivo da nota (opcional)" />
      <textarea style={{ ...S.input, marginTop: 8, minHeight: 60 }} maxLength={280} value={ajuda}
        onChange={(e) => { setAjuda(e.target.value); setSalvo(false); }} placeholder="Como o time pode aliviar sua carga nesta semana? (opcional)" />
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
        <button style={{ ...S.btn, padding: "8px 18px", fontSize: 13 }} disabled={!nota}
          onClick={() => { energiaGravar(user.id, hojeIso, nota, motivo, ajuda); setSalvo(true); }}>Guardar check-in</button>
        {salvo && <span style={{ fontSize: 12, color: C.verde }}>guardado neste aparelho ✔</span>}
      </div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.6 }}>
        Fica só no seu navegador, como a hidratação. O gestor não enxerga sua nota.
      </p>
    </div>
  );
}

/* As três perguntas do planejamento. "O que entreguei" já vem preenchido com
   os combinados que você fechou desde a última reunião. */
function FormPerguntas({ user, usuarios, hojeIso, acoes, ritual, respostas, respostasNoBanco, onResponder }) {
  const ant = reuniaoAnterior(new Date());
  const desde = ant ? dataISO(ant.data) : "";
  const feitas = desde ? acoesConcluidasDesde(acoes, desde) : [];
  const ritualId = (ritual && ritual.id) || "";
  /* O que veio do banco vale mais que o rascunho do aparelho: se a pessoa
     respondeu no celular, o mesmo texto tem que aparecer no computador. */
  const doBanco = respostasDoDia(respostas, hojeIso, ritualId)
    .filter((x) => x.autorId === user.id)[0] || null;
  const [r, setR] = useState(() => doBanco
    ? { entreguei: doBanco.entreguei, foco: doBanco.foco, impedimento: doBanco.impedimento }
    : respostasLer(user.id, hojeIso));
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    if (!r.entreguei && feitas.length) setR((o) => ({ ...o, entreguei: feitas.map((a) => "• " + a.texto).join("\n") }));
  }, [feitas.length]);
  async function guardar() {
    setSalvando(true);
    setAviso("");
    try { setAviso(await onResponder(ritualId, r)); }
    catch (e) { setAviso(mensagemAmigavel(e, "ao guardar suas respostas")); }
    setSalvando(false);
  }
  function campo(chave, rotulo, dica) {
    return (
      <div style={{ marginTop: 12 }}>
        <div style={{ fontSize: 12.5, color: C.branco }}>{rotulo}</div>
        <textarea style={{ ...S.input, marginTop: 6, minHeight: 66 }} maxLength={500} value={r[chave]}
          onChange={(e) => { setR({ ...r, [chave]: e.target.value }); setAviso(""); }} placeholder={dica} />
      </div>
    );
  }
  return (
    <div>
      {campo("entreguei", "O que eu entreguei desde a última reunião?", "puxado dos seus combinados concluídos")}
      {campo("foco", "No que eu vou focar nesta semana?", "no máximo três frentes")}
      {campo("impedimento", "Tenho algum impedimento ou preciso de ajuda?", "diga cedo, não no fim do prazo")}
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, flexWrap: "wrap" }}>
        <button style={{ ...S.btn, padding: "8px 18px", fontSize: 13, opacity: salvando ? 0.6 : 1 }}
          disabled={salvando} onClick={guardar}>{salvando ? "Guardando…" : "Guardar respostas"}</button>
        {aviso ? <span style={{ fontSize: 12, color: C.cinza }}>{aviso}</span> : null}
      </div>
      <RespostasDoTime user={user} usuarios={usuarios} respostas={respostas}
        respostasNoBanco={respostasNoBanco} hojeIso={hojeIso} ritualId={ritualId} />
    </div>
  );
}

/* O bloco de dependencias comeca pelo que ja esta travado. Antes ele abria
   direto o formulario de combinado, o que assumia que alguem lembraria de cabeca
   quem pediu ajuda dez minutos antes. Agora a lista vem do que o time escreveu
   e do que esta vencendo, e o combinado nasce em cima disso. */
function PainelImpedimentos({ respostas, acoes, hojeIso, ritual, onVirarCombinado }) {
  const imp = impedimentosComHistorico(respostas, ritual && ritual.id, hojeIso);
  const venc = combinadosNaPauta(acoes, hojeIso);
  const travados = imp.filter((x) => x.travado);
  if (!imp.length && !venc.length) {
    return (
      <p style={{ fontSize: 12, color: C.cinza, margin: "0 0 14px", lineHeight: 1.6 }}>
        Ninguém marcou impedimento e nada está vencendo hoje. Ainda vale a pergunta em voz alta: o que você precisa de mim para avançar?
      </p>
    );
  }
  return (
    <div style={{ marginBottom: 16 }}>
      {travados.length ? (
        <div style={{ border: "1px solid " + C.vermelho, borderRadius: 12, padding: "10px 14px", marginBottom: 12, background: "rgba(220,80,80,0.07)" }}>
          <div style={{ ...S.display, fontSize: 13, color: C.vermelho }}>Isto já apareceu na reunião passada</div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 0", lineHeight: 1.6 }}>
            {travados.length > 1 ? travados.length + " pedidos de ajuda voltaram" : "Um pedido de ajuda voltou"} sem sair do lugar. Pedido que repete quase nunca é falta de esforço de quem pediu: é decisão que ainda não foi tomada, ou prioridade que ninguém trocou. Vale gastar esta reunião nisso antes de falar de qualquer coisa nova.
          </p>
        </div>
      ) : null}
      {imp.length ? (
        <div style={{ marginBottom: venc.length ? 12 : 0 }}>
          <div style={{ ...S.display, fontSize: 13, color: C.branco }}>Pedidos de ajuda desta reunião</div>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {imp.map((x, i) => (
              <div key={i} style={{ border: "1px solid " + C.borda, borderLeft: "3px solid " + (x.travado ? C.vermelho : C.amarelo), borderRadius: 10, padding: "8px 12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <div style={{ fontSize: 12.5, color: C.branco }}>{x.autor}</div>
                  {x.travado ? (
                    <span style={{ fontSize: 12, color: C.vermelho, border: "1px solid " + C.vermelho, borderRadius: 20, padding: "1px 8px" }}>
                      já pediu em {fmtData(x.desde)}
                    </span>
                  ) : null}
                </div>
                <div style={{ fontSize: 12.5, color: C.cinza, marginTop: 3, whiteSpace: "pre-wrap" }}>{x.texto}</div>
                {x.travado && x.anterior && x.anterior !== x.texto ? (
                  <div style={{ fontSize: 12, color: C.cinza, marginTop: 4, opacity: 0.85, whiteSpace: "pre-wrap" }}>
                    na reunião passada: {x.anterior}
                  </div>
                ) : null}
                {onVirarCombinado ? (
                  <button
                    style={{ ...S.btnGhost, padding: "4px 10px", fontSize: 12, marginTop: 8 }}
                    onClick={() => onVirarCombinado(x)}
                  >
                    Virar combinado
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {venc.length ? (
        <div>
          <div style={{ ...S.display, fontSize: 13, color: C.branco }}>Combinados vencendo</div>
          <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
            {venc.slice(0, 8).map((a) => (
              <div key={a.id} style={{ fontSize: 12.5, color: C.cinza }}>
                • {a.texto} <span style={{ color: a.prazo < hojeIso ? C.vermelho : C.amarelo }}>({a.dono || "sem dono"} · {fmtData(a.prazo)})</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <p style={{ fontSize: 12, color: C.cinza, margin: "12px 0 0", lineHeight: 1.6 }}>
        Cada item acima sai daqui como combinado com dono e prazo, ou sai como decidido que não se faz. Ficar na lista sem dono é o jeito mais silencioso de não resolver.
      </p>
    </div>
  );
}

/* As respostas do time lado a lado. Sem isto o ritual das tres perguntas nao
   existe de verdade: cada um lia so a propria folha e a reuniao voltava a ser
   "agora conta o que voce fez", que e a versao chata e inutil da mesma coisa.
   Quem nao respondeu aparece como nao respondeu, sem vermelho e sem cobranca -
   a reuniao e as 09:15, dificilmente todo mundo escreveu antes. */
function RespostasDoTime({ user, usuarios, respostas, respostasNoBanco, hojeIso, ritualId }) {
  const doDia = respostasDoDia(respostas, hojeIso, ritualId);
  const ativos = (usuarios || []).filter((u) => u && u.ativo !== false);
  const linhas = ativos.map((u) => ({
    nome: u.nome,
    eu: u.id === user.id,
    r: doDia.filter((x) => x.autorId === u.id)[0] || null,
  }));
  const responderam = linhas.filter((l) => l.r && !respostaVazia(l.r)).length;
  return (
    <div style={{ marginTop: 18, borderTop: "1px solid " + C.borda, paddingTop: 14 }}>
      <div style={{ ...S.display, fontSize: 13.5, color: C.branco }}>As três perguntas do time hoje</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 12px", lineHeight: 1.6 }}>
        {respostasNoBanco
          ? "Todo mundo do time lê estas respostas — é o que faz a reunião começar já sabendo do que falar."
          : "Guardado só neste aparelho: a tabela respostas ainda não existe no banco, então cada um vê apenas a própria resposta."}
      </p>
      {!respostasNoBanco ? null : (
        <div style={{ fontSize: 12, color: C.cinza, marginBottom: 10 }}>
          {responderam} de {linhas.length} já escreveram.
        </div>
      )}
      <div style={{ display: "grid", gap: 10 }}>
        {linhas.map((l) => (
          <div key={l.nome} style={{ border: "1px solid " + C.borda, borderRadius: 12, padding: "10px 12px" }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <b style={{ fontSize: 13, color: C.branco }}>{l.nome}</b>
              {l.eu ? <span style={{ ...S.tag(C.amarelo, "#04181a"), fontSize: 12 }}>você</span> : null}
            </div>
            {!l.r || respostaVazia(l.r) ? (
              <div style={{ fontSize: 12, color: C.cinza, marginTop: 6 }}>ainda não escreveu — dá para responder na hora, em voz alta.</div>
            ) : (
              <div style={{ display: "grid", gap: 6, marginTop: 8 }}>
                {l.r.entreguei ? <div style={{ fontSize: 12.5, color: C.cinza, whiteSpace: "pre-wrap" }}><b style={{ color: C.branco }}>Entregou:</b> {l.r.entreguei}</div> : null}
                {l.r.foco ? <div style={{ fontSize: 12.5, color: C.cinza, whiteSpace: "pre-wrap" }}><b style={{ color: C.branco }}>Foco:</b> {l.r.foco}</div> : null}
                {l.r.impedimento ? <div style={{ fontSize: 12.5, color: C.branco, whiteSpace: "pre-wrap" }}><b>Precisa de ajuda:</b> {l.r.impedimento}</div> : null}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* Combinado = o que foi acordado na reunião, com dono e prazo. É isto que
   fecha o ciclo: vira lembrete no Bater ponto e volta preenchido na
   pergunta "o que eu entreguei" da reunião seguinte. */
function FormCombinado({ user, usuarios, origem, onCriar, rascunho }) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [texto, setTexto] = useState("");
  const [dono, setDono] = useState(user.nome || "");
  const [prazo, setPrazo] = useState("");
  const [veioDe, setVeioDe] = useState("");
  /* Pedido de ajuda vindo do painel de impedimentos ja entra escrito aqui.
     Reescrever a mao o que o colega acabou de dizer e exatamente a etapa onde
     o combinado costuma morrer. O DONO nao vem preenchido de proposito: quem
     pediu ajuda quase nunca e quem consegue destravar. */
  const rascunhoSeq = rascunho ? rascunho.seq : 0;
  useEffect(() => {
    if (!rascunho || !rascunho.texto) return;
    setTexto(String(rascunho.texto).slice(0, 280));
    setVeioDe(rascunho.autor || "");
    setErro("");
  }, [rascunhoSeq]);
  const nomes = (usuarios || []).filter((u) => u && u.nome && u.ativo !== false).map((u) => u.nome);
  const opcoes = nomes.length ? nomes : [user.nome || "eu"];
  /* Gravar pode ir ao banco agora, entao pode demorar e pode falhar.
     Enquanto nao volta, o botao trava; se falhar, a frase fica na tela
     e o texto do usuario NAO e apagado. */
  async function salvar() {
    if (!texto.trim() || salvando) return;
    setSalvando(true);
    setErro("");
    try {
      await onCriar(acaoNova(texto, dono, prazo, origem));
      setTexto("");
      setPrazo("");
      setVeioDe("");
    } catch (e) {
      setErro(mensagemAmigavel(e, "ao registrar o combinado"));
    } finally {
      setSalvando(false);
    }
  }
  return (
    <div>
      <div style={{ fontSize: 13, color: C.branco, marginBottom: 8 }}>Registrar um combinado desta etapa</div>
      {veioDe && texto.trim() ? (
        <p style={{ fontSize: 12, color: C.branco, margin: "0 0 6px", lineHeight: 1.5 }}>
          Veio do pedido de ajuda de {veioDe}. Escolha quem destrava e até quando — sem dono e sem data isto volta igual na próxima reunião.
        </p>
      ) : null}
      <textarea style={{ ...S.input, minHeight: 60 }} maxLength={280} value={texto}
        onChange={(e) => setTexto(e.target.value)} placeholder="O que ficou acordado, em uma frase" />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        <select style={{ ...S.input, flex: "1 1 150px" }} value={dono} onChange={(e) => setDono(e.target.value)}>
          {opcoes.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <input type="date" style={{ ...S.input, flex: "1 1 150px" }} value={prazo} onChange={(e) => setPrazo(e.target.value)} />
        <button style={{ ...S.btn, padding: "8px 18px", fontSize: 13 }} onClick={salvar} disabled={!texto.trim() || salvando}>{salvando ? "Gravando..." : "Combinar"}</button>
      </div>
      {erro && <p style={{ fontSize: 12, color: C.vermelho, margin: "8px 0 0", lineHeight: 1.5 }}>{erro}</p>}
    </div>
  );
}

function ListaCombinados({ acoes, onAlternar, hojeIso, compacta }) {
  const abertas = acoesAbertas(acoes);
  const atrasadas = acoesAtrasadas(acoes, hojeIso);
  const [ocupado, setOcupado] = useState("");
  async function alternar(id) {
    if (ocupado) return;
    setOcupado(id);
    try { await onAlternar(id); } catch { /* onAlternar ja mostra o aviso; aqui so libera o clique */ }
    finally { setOcupado(""); }
  }
  const mostrar = compacta ? abertas.slice(0, 4) : (acoes || []).slice().sort((a, b) => Number(a.feito) - Number(b.feito) || String(a.prazo || "9").localeCompare(String(b.prazo || "9")));
  if (!mostrar.length) {
    return <p style={{ fontSize: 12.5, color: C.cinza, margin: 0, lineHeight: 1.6 }}>Nenhum combinado por aqui ainda. Eles nascem nas etapas de decisão das reuniões.</p>;
  }
  return (
    <div>
      {!compacta && atrasadas.length > 0 && (
        <p style={{ fontSize: 12.5, color: C.vermelho, margin: "0 0 10px" }}>{atrasadas.length === 1 ? "1 combinado passou do prazo." : atrasadas.length + " combinados passaram do prazo."}</p>
      )}
      {mostrar.map((a) => {
        const atrasado = !a.feito && a.prazo && a.prazo < hojeIso;
        return (
          <div key={a.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "9px 0", borderTop: "1px solid " + C.borda }}>
            <button onClick={() => alternar(a.id)} aria-label={a.feito ? "reabrir" : "concluir"}
              style={{ width: 22, height: 22, marginTop: 2, flex: "0 0 auto", borderRadius: 6, cursor: "pointer", border: "1px solid " + (a.feito ? C.verde : C.bordaForte), background: a.feito ? C.verde : "transparent", color: C.preto, fontSize: 13, lineHeight: 1 }}>{a.feito ? "✓" : ""}</button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, color: a.feito ? C.cinza : C.branco, textDecoration: a.feito ? "line-through" : "none", lineHeight: 1.5 }}>{a.texto}</div>
              <div style={{ fontSize: 12, color: atrasado ? C.vermelho : C.cinza, marginTop: 3 }}>
                {(a.dono ? a.dono : "sem dono") + (a.prazo ? " · até " + a.prazo.split("-").reverse().join("/") : " · sem prazo") + (a.origem ? " · " + a.origem : "")}
              </div>
            </div>
          </div>
        );
      })}
      {compacta && abertas.length > 4 && (
        <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0" }}>{"e mais " + (abertas.length - 4) + " em Nosso time."}</p>
      )}
    </div>
  );
}

/* Tela Nosso time: o roteiro das reuniões, os combinados e o check-in.
   Nesta primeira versão tudo mora no aparelho — nenhuma tabela nova no
   Supabase, nenhum dado saindo do navegador de quem escreveu. */
function TelaTime({ user, usuarios, acoes, onCriar, onAlternar, acoesNoBanco, salas, onSalvarSalas, semente,
  registros = [], faltas = [], onGerarAta,
  rit = { conquistas: [], elogios: [], motivadores: [], anjo: null, atas: [], respostas: [] },
  onConquista, onElogio, onMotivadores, onSortearAnjo, onResponder }) {
  const agora = new Date();
  const hojeIso = dataISO(agora);
  const [aba, setAba] = useState("roteiro");
  /* Um campo por ritual mais o campo geral, que e a reserva de quem ficou vazio. */
  const [salaTxt, setSalaTxt] = useState(() => ({ geral: (salas && salas.geral) || "", semanal: (salas && salas.semanal) || "", quinzenal: (salas && salas.quinzenal) || "", mensal: (salas && salas.mensal) || "" }));
  const [sementeTxt, setSementeTxt] = useState("");
  const [salvandoSala, setSalvandoSala] = useState(false);
  const [avisoSala, setAvisoSala] = useState("");
  /* Rascunho de combinado nascido de um pedido de ajuda. Fica aqui, e nao
     dentro do formulario, porque quem aperta o botao e o painel de cima. */
  const [rascunhoComb, setRascunhoComb] = useState(null);
  /* O gestor pode abrir a tela antes de os links chegarem do banco. */
  useEffect(() => {
    setSalaTxt({ geral: (salas && salas.geral) || "", semanal: (salas && salas.semanal) || "",
      quinzenal: (salas && salas.quinzenal) || "", mensal: (salas && salas.mensal) || "" });
  }, [salas && salas.geral, salas && salas.semanal, salas && salas.quinzenal, salas && salas.mensal]);
  async function salvarSala() {
    setSalvandoSala(true);
    setAvisoSala("");
    try { setAvisoSala(await onSalvarSalas(salaTxt, sementeTxt || "")); }
    catch (e) { setAvisoSala(mensagemAmigavel(e, "ao salvar os links das salas")); }
    finally { setSalvandoSala(false); }
  }
  /* Preenche so o que estiver vazio: link colado pelo gestor manda mais que
     sugestao do app. A semente e sorteada uma unica vez e vai junto no salvar. */
  function sugerirSalas() {
    const sem = String(semente || sementeTxt || "").trim() || sortearSementeSala();
    setSementeTxt(sem);
    setSalaTxt((v) => {
      const novo = { ...v };
      SALAS_RITUAIS.forEach((k) => { if (!String(novo[k] || "").trim()) novo[k] = enderecoSalaSugerido(sem, k); });
      return novo;
    });
    setAvisoSala("Endereços sugeridos. Confira se a sala abre e depois salve.");
  }
  const [ritualId, setRitualId] = useState(() => {
    const d = reunioesDoDia(new Date());
    if (d.length) return d[0].id;
    const p = proximasReunioes(new Date(), 21);
    return p && p.reunioes[0] ? p.reunioes[0].id : "semanal";
  });
  const ritual = ritualPorId(ritualId) || RITUAIS[0];
  const ehGestor = user.papel === "gestor";
  const prox = proximasReunioes(agora, 21);
  const hist = energiaLer(user.id).slice(-12);
  const abas = [["roteiro", "🗓️ Roteiro"], ["combinados", "✅ Combinados"], ["atas", "📄 Atas"], ["mural", "🏆 Mural"],
    ["motiva", "💡 O que me motiva"], ["anjo", "😇 Anjo"], ["energia", "🔋 Meu check-in"]];
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Nosso time</h1>
      {rit.anjo && rit.anjo.protegido && (
        <div style={{ fontSize: 12.5, color: C.cinza, marginTop: 8, lineHeight: 1.5 }}>😇 Nesta rodada você é o anjo de <b style={{ color: C.branco }}>{rit.anjo.protegido}</b>.</div>
      )}
      {prox && (
        <div className="pr-relevo" style={{ ...S.card, marginTop: 14, padding: 16, borderLeft: "4px solid " + C.amarelo }}>
          <div style={{ ...S.display, fontSize: 14, color: C.branco }}>PRÓXIMA REUNIÃO</div>
          {prox.reunioes.map((r) => (
            <div key={r.id} style={{ fontSize: 14, color: C.branco, marginTop: 6 }}>
              {r.icone} <b>{r.nome}</b>
              <span style={{ color: C.cinza }}>{" · " + rotuloDiaReuniao(prox.data, agora) + " às " + r.inicio + " · " + r.duracaoMin + " min"}</span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                {salaDoRitual(salas, r.id)
                  ? <button style={{ ...S.btn, padding: "8px 16px", fontSize: 13 }} onClick={() => abrirSala(salaDoRitual(salas, r.id))}>🎥 Entrar na chamada</button>
                  : <span style={{ fontSize: 12, color: C.cinza }}>Sem sala de vídeo configurada para este ritual.</span>}
              </div>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "18px 0 14px" }}>
        {abas.map(([k, rot]) => (
          <button key={k} onClick={() => setAba(k)}
            style={{ ...(aba === k ? S.btn : S.btnGhost), padding: "8px 16px", fontSize: 13 }}>{rot}</button>
        ))}
      </div>
      {aba === "roteiro" && (
        <div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 12 }}>
            {RITUAIS.map((r) => (
              <button key={r.id} onClick={() => setRitualId(r.id)}
                style={{ ...S.tag(C.grafite, C.cinza), cursor: "pointer", fontSize: 12, background: "transparent", border: "1px solid " + (r.id === ritualId ? C.amarelo : C.borda), color: r.id === ritualId ? C.amarelo : C.cinza }}>
                {r.icone + " " + r.nome}
              </button>
            ))}
          </div>
          <p style={{ fontSize: 12.5, color: C.cinza, margin: "0 0 12px", lineHeight: 1.6 }}>{ritual.quando + " · início " + ritual.inicio + " · " + ritual.duracaoMin + " min · " + ritual.resumo}</p>
          <Roteiro ritual={ritual} rodape={(bloco, ultimo) => (
            <EncerrarReuniao user={user} usuarios={usuarios} registros={registros} acoes={acoes}
              ritual={ritual} hojeIso={hojeIso} atas={rit.atas || []} atasNoBanco={!!rit.atasNoBanco}
              ultimo={ultimo} onGerarAta={onGerarAta} />
          )}>
            {(bloco) => (
              bloco.tipo === "energia" ? <FormEnergia user={user} hojeIso={hojeIso} />
                : bloco.tipo === "metas" ? <FormPerguntas user={user} usuarios={usuarios} hojeIso={hojeIso} acoes={acoes}
                    ritual={ritual} respostas={rit.respostas || []} respostasNoBanco={!!rit.respostasNoBanco}
                    onResponder={onResponder} />
                  : bloco.tipo === "numeros" ? <PainelNumerosMes user={user} usuarios={usuarios} registros={registros} faltas={faltas} acoes={acoes} />
                    : bloco.tipo === "elogios" ? <FormElogioReuniao user={user} usuarios={usuarios} origem={ritual.nome} onElogio={onElogio} />
                      : bloco.tipo === "acoes" ? (
                        <>
                          <PainelImpedimentos respostas={rit.respostas || []} acoes={acoes} hojeIso={hojeIso} ritual={ritual}
                            onVirarCombinado={(x) => setRascunhoComb({ texto: x.texto, autor: x.autor, seq: Date.now() })} />
                          <FormCombinado user={user} usuarios={usuarios} origem={ritual.nome} onCriar={onCriar} rascunho={rascunhoComb} />
                        </>
                      )
                      : <FormCombinado user={user} usuarios={usuarios} origem={ritual.nome} onCriar={onCriar} />
            )}
          </Roteiro>
        </div>
      )}
      {aba === "combinados" && (
        <div style={{ ...S.card, padding: 16 }}>
          <div style={{ ...S.display, fontSize: 15, color: C.branco, marginBottom: 12 }}>Combinados do time</div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "-6px 0 12px", lineHeight: 1.6 }}>{acoesNoBanco ? "Todo mundo do time vê e pode acompanhar esta lista." : "Guardado só neste aparelho: a tabela combinados ainda não existe no banco."}</p>
          <FormCombinado user={user} usuarios={usuarios} origem="avulso" onCriar={onCriar} />
          <div style={{ marginTop: 16 }}>
            <ListaCombinados acoes={acoes} onAlternar={onAlternar} hojeIso={hojeIso} />
          </div>
        </div>
      )}
      {aba === "energia" && (
        <div style={{ ...S.card, padding: 16 }}>
          <div style={{ ...S.display, fontSize: 15, color: C.branco }}>Seu ânimo nas últimas semanas</div>
          {hist.length ? (
            <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 120, marginTop: 16 }}>
              {hist.map((e) => (
                <div key={e.data} style={{ flex: 1, textAlign: "center" }} title={e.motivo || ""}>
                  <div style={{ height: (e.nota * 9) + "px", borderRadius: "6px 6px 0 0", background: corEnergia(e.nota) }} />
                  <div style={{ fontSize: 12, color: C.cinza, marginTop: 5 }}>{e.data.slice(8) + "/" + e.data.slice(5, 7)}</div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: 12.5, color: C.cinza, margin: "8px 0 0", lineHeight: 1.6 }}>Nada registrado ainda. O check-in abre no primeiro bloco do planejamento de segunda.</p>
          )}
          <div style={{ marginTop: 18, borderTop: "1px solid " + C.borda, paddingTop: 14 }}>
            <FormEnergia user={user} hojeIso={hojeIso} />
          </div>
        </div>
      )}
      {aba === "atas" && (
        <div style={{ ...S.card, padding: 16 }}>
          <div style={{ ...S.display, fontSize: 15, color: C.branco, marginBottom: 6 }}>Atas das reuniões</div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "0 0 14px", lineHeight: 1.6 }}>
            {rit.atasNoBanco ? "O app monta a ata sozinho quando a reunião é encerrada no roteiro. Todo o time enxerga." : "Guardado só neste aparelho: a tabela atas ainda não existe no banco."}
          </p>
          {(rit.atas || []).length ? (rit.atas || []).map((a) => <CartaoAta key={a.id} ata={a} />)
            : <p style={{ fontSize: 12.5, color: C.cinza, margin: 0, lineHeight: 1.6 }}>Nenhuma ata ainda. Ela nasce quando alguém encerra a reunião no último bloco do roteiro.</p>}
        </div>
      )}
      {aba === "mural" && (
        <AbaMural user={user} usuarios={usuarios} conquistas={rit.conquistas} elogios={rit.elogios}
          onConquista={onConquista} onElogio={onElogio}
          conquistasNoBanco={rit.conquistasNoBanco} elogiosNoBanco={rit.elogiosNoBanco} />
      )}
      {aba === "motiva" && (
        <AbaMotiva user={user} motivadores={rit.motivadores} motivaNoBanco={rit.motivaNoBanco} onSalvar={onMotivadores} />
      )}
      {aba === "anjo" && (
        <AbaAnjo user={user} usuarios={usuarios} anjo={rit.anjo} anjoNoBanco={rit.anjoNoBanco} onSortear={onSortearAnjo} />
      )}
      {ehGestor && (
        <div style={{ ...S.card, padding: 16, marginTop: 14 }}>
          <div style={{ ...S.display, fontSize: 14, color: C.branco }}>🎥 Salas de videochamada</div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
            O app não hospeda a chamada: ele guarda o endereço e mostra quem já entrou. Serve Meet, Zoom, Jitsi ou a chamada do próprio WhatsApp — no WhatsApp, aba Ligações, toque em "Criar link de chamada", copie e cole aqui. Cada ritual pode ter a sua sala; o que ficar em branco usa o link geral. Só aceita endereço https.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {[{ id: "geral", nome: "Link geral do time", dica: "vale para o ritual que não tiver sala própria" }]
              .concat(SALAS_RITUAIS.map((k) => {
                const r = ritualPorId(k);
                return { id: k, nome: r ? r.icone + " " + r.nome : k, dica: "opcional" };
              }))
              .map((campo) => (
                <div key={campo.id}>
                  <div style={{ fontSize: 12, color: C.cinza, marginBottom: 4 }}>{campo.nome + " · " + campo.dica}</div>
                  <input style={{ ...S.input, width: "100%" }} value={salaTxt[campo.id] || ""}
                    onChange={(e) => setSalaTxt((v) => ({ ...v, [campo.id]: e.target.value }))}
                    placeholder="https://meet.google.com/xxx-xxxx-xxx" />
                  {salaTxt[campo.id] && !salaValida(salaTxt[campo.id]) && (
                    <p style={{ fontSize: 12, color: C.vermelho, margin: "4px 0 0" }}>Endereço inválido — precisa começar com https://</p>
                  )}
                </div>
              ))}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
            <button style={{ ...S.btn, padding: "8px 18px", fontSize: 13 }} onClick={salvarSala} disabled={salvandoSala}>{salvandoSala ? "Salvando..." : "Salvar"}</button>
            <button style={{ ...S.btnGhost, padding: "8px 18px", fontSize: 13 }} onClick={sugerirSalas} disabled={salvandoSala}>Sugerir endereços</button>
          </div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0", lineHeight: 1.5 }}>
            Sugerir endereços só preenche o que estiver vazio, com um nome de sala sorteado, difícil de alguém de fora adivinhar. Link de chamada do WhatsApp não dá pra sortear: esse tem que ser criado dentro do WhatsApp e colado aqui. O app não cria nem administra a sala: abra o endereço uma vez para conferir se funciona antes de contar com ele.
          </p>
          {avisoSala && <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0", lineHeight: 1.5 }}>{avisoSala}</p>}
        </div>
      )}
    </div>
  );
}

/* ---------- mural, elogios, motivadores e anjo na tela ----------
   Quatro rituais que falam de pessoa, nao de tarefa. Cada bloco diz, antes de
   qualquer campo, onde o que voce escreve vai parar e quem consegue ler. */
function diaCurtoIso(iso) {
  const s = String(iso || "");
  return s.length >= 10 ? s.slice(8, 10) + "/" + s.slice(5, 7) : "";
}

function AbaMural({ user, usuarios, conquistas, elogios, onConquista, onElogio, conquistasNoBanco, elogiosNoBanco }) {
  const [texto, setTexto] = useState("");
  const [tipo, setTipo] = useState("vitoria");
  const [salvandoC, setSalvandoC] = useState(false);
  const [erroC, setErroC] = useState("");
  const [elogio, setElogio] = useState("");
  const [para, setPara] = useState("");
  const [salvandoE, setSalvandoE] = useState(false);
  const [erroE, setErroE] = useState("");
  const colegas = (usuarios || []).filter((u) => u && u.id !== user.id && u.ativo !== false);
  /* A lista de colegas chega do banco depois da primeira pintura da tela:
     sem isto o select ficaria preso no vazio pra sempre. */
  useEffect(() => {
    if (!para && colegas.length) setPara(colegas[0].id);
  }, [usuarios]);
  async function publicar() {
    if (!texto.trim() || salvandoC) return;
    setSalvandoC(true);
    setErroC("");
    try { await onConquista(texto, tipo); setTexto(""); }
    catch (e) { setErroC(mensagemAmigavel(e, "ao publicar no mural")); }
    finally { setSalvandoC(false); }
  }
  async function elogiar() {
    const alvo = colegas.filter((u) => u.id === para)[0];
    if (!elogio.trim() || !alvo || salvandoE) return;
    setSalvandoE(true);
    setErroE("");
    try { await onElogio(alvo, elogio); setElogio(""); }
    catch (e) { setErroE(mensagemAmigavel(e, "ao registrar o elogio")); }
    finally { setSalvandoE(false); }
  }
  return (
    <div>
      <div style={{ ...S.card, padding: 16 }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>Mural de conquistas</div>
        <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 12px", lineHeight: 1.6 }}>
          {conquistasNoBanco
            ? "Vitória contada em voz alta vira memória do time. Todo mundo aqui lê o que você publicar."
            : "Guardado só neste aparelho: a tabela conquistas ainda não existe no banco."}
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
          {[["vitoria", "🏆 Vitória"], ["superacao", "💪 Superação"]].map(([k, rot]) => (
            <button key={k} onClick={() => setTipo(k)}
              style={{ ...(tipo === k ? S.btn : S.btnGhost), padding: "6px 14px", fontSize: 12.5 }}>{rot}</button>
          ))}
        </div>
        <textarea style={{ ...S.input, minHeight: 64 }} maxLength={400} value={texto}
          onChange={(e) => setTexto(e.target.value)} placeholder="O que deu certo, ou o que foi difícil e você superou" />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <button style={{ ...S.btn, padding: "8px 18px", fontSize: 13 }} onClick={publicar} disabled={!texto.trim() || salvandoC}>{salvandoC ? "Publicando..." : "Publicar no mural"}</button>
        </div>
        {erroC && <p style={{ fontSize: 12, color: C.vermelho, margin: "8px 0 0", lineHeight: 1.5 }}>{erroC}</p>}
        <div style={{ marginTop: 16 }}>
          {(conquistas || []).length ? (conquistas || []).map((c) => (
            <div key={c.id} style={{ borderTop: "1px solid " + C.borda, padding: "10px 0" }}>
              <div style={{ fontSize: 13.5, color: C.branco, lineHeight: 1.5 }}>
                <span style={{ marginRight: 6 }}>{c.tipo === "superacao" ? "💪" : "🏆"}</span>{c.texto}
              </div>
              <div style={{ fontSize: 12, color: C.cinza, marginTop: 4 }}>{(c.autor || "alguém do time") + (diaCurtoIso(c.criadoEm) ? " · " + diaCurtoIso(c.criadoEm) : "")}</div>
            </div>
          )) : <EmptyState icone="🏆" titulo="Mural vazio" descricao="A primeira conquista pode ser pequena — o que importa é começar a contar." />}
        </div>
      </div>

      <div style={{ ...S.card, padding: 16, marginTop: 14 }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>Gratidão e elogios</div>
        <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 12px", lineHeight: 1.6 }}>
          {elogiosNoBanco
            ? "Escreva para quem te ajudou ou para quem você admira no dia a dia. O elogio fica visível para o time e assinado por você."
            : "Guardado só neste aparelho: a tabela elogios ainda não existe no banco."}
        </p>
        {colegas.length ? (
          <div>
            <select style={{ ...S.input, marginBottom: 8 }} value={para} onChange={(e) => setPara(e.target.value)}>
              {colegas.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
            </select>
            <textarea style={{ ...S.input, minHeight: 60 }} maxLength={300} value={elogio}
              onChange={(e) => setElogio(e.target.value)} placeholder="Pelo que você quer agradecer, ou o que essa pessoa faz bem" />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
              <button style={{ ...S.btn, padding: "8px 18px", fontSize: 13 }} onClick={elogiar} disabled={!elogio.trim() || salvandoE}>{salvandoE ? "Enviando..." : "Enviar elogio"}</button>
            </div>
          </div>
        ) : <EmptyState icone="👥" titulo="Sem colegas" descricao="Ainda não há colegas cadastrados para elogiar." />}
        {erroE && <p style={{ fontSize: 12, color: C.vermelho, margin: "8px 0 0", lineHeight: 1.5 }}>{erroE}</p>}
        <div style={{ marginTop: 16 }}>
          {(elogios || []).length ? (elogios || []).map((e) => (
            <div key={e.id} style={{ borderTop: "1px solid " + C.borda, padding: "10px 0" }}>
              <div style={{ fontSize: 13.5, color: C.branco, lineHeight: 1.5 }}>{e.texto}</div>
              <div style={{ fontSize: 12, color: C.cinza, marginTop: 4 }}>{(e.de || "alguém") + " → " + (e.para || "time") + (diaCurtoIso(e.criadoEm) ? " · " + diaCurtoIso(e.criadoEm) : "")}</div>
            </div>
          )) : <EmptyState icone="💬" titulo="Nenhum elogio ainda" descricao="Seja o primeiro a reconhecer alguém do time." />}
        </div>
        <p style={{ fontSize: 12, color: C.cinza, margin: "14px 0 0", lineHeight: 1.6, borderTop: "1px solid " + C.borda, paddingTop: 12 }}>
          Elogio e conquista não valem ponto no prêmio nem na gamificação, de propósito: reconhecimento que vira nota deixa de ser reconhecimento e vira meta.
        </p>
      </div>
    </div>
  );
}
function AbaMotiva({ user, motivadores, motivaNoBanco, onSalvar }) {
  const [f, setF] = useState(() => motivaLer(user.id));
  const [aviso, setAviso] = useState("");
  const [salvando, setSalvando] = useState(false);
  const ehGestor = user.papel === "gestor";
  const doTime = (motivadores || []).filter((m) => m.fatores && m.fatores.length);
  const trocar = (i, v) => setF((l) => l.map((x, k) => (k === i ? v : x)));
  async function guardar(compartilhar) {
    if (salvando) return;
    setSalvando(true);
    setAviso("");
    try { setAviso(await onSalvar(f, compartilhar)); }
    catch (e) { setAviso(mensagemAmigavel(e, "ao gravar o que te motiva")); }
    finally { setSalvando(false); }
  }
  return (
    <div>
      <div style={{ ...S.card, padding: 16 }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>O que me motiva</div>
        <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 12px", lineHeight: 1.6 }}>
          Três coisas que fazem você querer trabalhar. Enquanto ficar guardado no aparelho, ninguém além de você lê. Se você compartilhar, quem tem acesso de gestor passa a ler — e a ideia é justamente essa: virar assunto de conversa.
        </p>
        {[0, 1, 2].map((i) => (
          <input key={i} style={{ ...S.input, marginBottom: 8 }} maxLength={160} value={f[i] || ""}
            onChange={(e) => trocar(i, e.target.value)} placeholder={"Fator " + (i + 1)} />
        ))}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 4 }}>
          <button style={{ ...S.btnGhost, padding: "8px 16px", fontSize: 13 }} onClick={() => guardar(false)} disabled={salvando}>Guardar só neste aparelho</button>
          <button style={{ ...S.btn, padding: "8px 16px", fontSize: 13 }} onClick={() => guardar(true)} disabled={salvando}>{salvando ? "Gravando..." : "Compartilhar com a liderança"}</button>
        </div>
        {aviso && <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.5 }}>{aviso}</p>}
        <p style={{ fontSize: 12, color: C.cinza, margin: "12px 0 0", lineHeight: 1.6 }}>
          Para deixar de compartilhar, apague os três campos e compartilhe de novo.
        </p>
      </div>
      {ehGestor && (
        <div style={{ ...S.card, padding: 16, marginTop: 14 }}>
          <div style={{ ...S.display, fontSize: 15, color: C.branco }}>O que motiva o time</div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 12px", lineHeight: 1.6 }}>
            {motivaNoBanco
              ? "Aparece só quem escolheu compartilhar. Serve de pauta de conversa, não de avaliação."
              : "A tabela motivadores ainda não existe no banco, então nada do time chega aqui."}
          </p>
          {doTime.length ? doTime.map((m) => (
            <div key={m.userId} style={{ borderTop: "1px solid " + C.borda, padding: "10px 0" }}>
              <div style={{ fontSize: 13, color: C.branco }}>{m.nome || "colaborador"}</div>
              <div style={{ fontSize: 12.5, color: C.cinza, marginTop: 4, lineHeight: 1.6 }}>{m.fatores.join(" · ")}</div>
            </div>
          )) : <EmptyState icone="💡" titulo="Nada compartilhado ainda" descricao="Quando alguém compartilhar seus motivadores, aparecerão aqui." />}
        </div>
      )}
    </div>
  );
}

function AbaAnjo({ user, usuarios, anjo, anjoNoBanco, onSortear }) {
  const ehGestor = user.papel === "gestor";
  const padrao = anjoPeriodoPadrao(new Date());
  const [inicio, setInicio] = useState(padrao.inicio);
  const [fim, setFim] = useState(padrao.fim);
  const [aviso, setAviso] = useState("");
  const [sorteando, setSorteando] = useState(false);
  const ativos = (usuarios || []).filter((u) => u && u.ativo !== false);
  async function sortear() {
    if (sorteando) return;
    setSorteando(true);
    setAviso("");
    try { setAviso(await onSortear(inicio, fim)); }
    catch (e) { setAviso(mensagemAmigavel(e, "ao sortear os anjos")); }
    finally { setSorteando(false); }
  }
  return (
    <div>
      <div className="pr-relevo" style={{ ...S.card, padding: 16, borderLeft: "4px solid " + C.amarelo }}>
        <div style={{ ...S.display, fontSize: 14, color: C.branco }}>DINÂMICA DO ANJO</div>
        {anjo && anjo.protegido ? (
          <div>
            <div style={{ fontSize: 15, color: C.branco, marginTop: 8, lineHeight: 1.5 }}>Nesta rodada você é o anjo de <b>{anjo.protegido}</b>.</div>
            <div style={{ fontSize: 12.5, color: C.cinza, marginTop: 6 }}>{"de " + diaCurtoIso(anjo.inicio) + " até " + diaCurtoIso(anjo.fim)}</div>
          </div>
        ) : anjo ? (
          <div style={{ fontSize: 13.5, color: C.branco, marginTop: 8, lineHeight: 1.5 }}>A rodada está aberta, mas você não entrou neste sorteio.</div>
        ) : (
          <div style={{ fontSize: 13.5, color: C.branco, marginTop: 8, lineHeight: 1.5 }}>Nenhuma rodada aberta no momento.</div>
        )}
        <p style={{ fontSize: 12, color: C.cinza, margin: "12px 0 0", lineHeight: 1.6 }}>
          {anjoNoBanco
            ? "Só você enxerga de quem você é anjo: a regra está no banco, não na tela. Quem administra o Supabase sempre consegue olhar — não prometa segredo absoluto."
            : "As tabelas do anjo ainda não existem no banco, então o sorteio fica só neste aparelho e serve apenas para experimentar."}
        </p>
      </div>
      <div style={{ ...S.card, padding: 16, marginTop: 14 }}>
        <div style={{ ...S.display, fontSize: 14, color: C.branco }}>Como funciona</div>
        <ul style={{ fontSize: 12.5, color: C.cinza, lineHeight: 1.7, margin: "8px 0 0", paddingLeft: 18 }}>
          <li>Dura de uma a duas semanas. Mais que isso o time cansa e a brincadeira morre.</li>
          <li>Nada de presente caro. O combinado é sobre gesto, elogio e ajuda — não sobre dinheiro.</li>
          <li>Repare no que o colega precisa: um café num dia pesado vale mais que um embrulho.</li>
          <li>Ninguém tira a si mesmo, e cada pessoa é cuidada por alguém.</li>
        </ul>
      </div>
      {ehGestor && (
        <div style={{ ...S.card, padding: 16, marginTop: 14 }}>
          <div style={{ ...S.display, fontSize: 14, color: C.branco }}>Abrir uma rodada</div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
            {"O app sorteia entre as " + ativos.length + " pessoas ativas e grava os pares sem devolver a lista para ninguém — nem para você."}
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input type="date" style={{ ...S.input, flex: "1 1 150px" }} value={inicio} onChange={(e) => setInicio(e.target.value)} />
            <input type="date" style={{ ...S.input, flex: "1 1 150px" }} value={fim} onChange={(e) => setFim(e.target.value)} />
            <button style={{ ...S.btn, padding: "8px 18px", fontSize: 13 }} onClick={sortear} disabled={sorteando || ativos.length < 2}>{sorteando ? "Sorteando..." : "Sortear os anjos"}</button>
          </div>
          {aviso && <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.5 }}>{aviso}</p>}
        </div>
      )}
    </div>
  );
}
/* Cartao seco de numero: rotulo em cima, numero grande, uma linha de
   contexto embaixo. Numero sem contexto vira briga na reuniao. */
function CartaoNumero({ rotulo, valor, nota, cor }) {
  return (
    <div className="pr-relevo" style={{ ...S.card, padding: 14, flex: "1 1 148px", minWidth: 148 }}>
      <div style={{ fontSize: 12, color: C.cinza, letterSpacing: 0.7, textTransform: "uppercase" }}>{rotulo}</div>
      <div style={{ ...S.display, fontSize: 26, color: cor || C.branco, marginTop: 6 }}>{valor}</div>
      {nota ? <div style={{ fontSize: 12, color: C.cinza, marginTop: 5, lineHeight: 1.5 }}>{nota}</div> : null}
    </div>
  );
}

/* Painel da "analise fria dos numeros". Existe pra retrospectiva nao comecar
   com a tela em branco e virar conversa de sensacao. Tudo aqui e numero do
   time: nao tem nome de quem atrasou, nao tem quem faltou e nao tem ranking.
   Comparar pessoa a pessoa na frente do grupo nao melhora numero nenhum -
   so ensina o time a esconder problema na reuniao seguinte. */
function PainelNumerosMes({ user, usuarios, registros, faltas, acoes }) {
  const [comp, setComp] = useState(() => compAnterior(compDe(new Date())));
  const n = useMemo(() => numerosDoMes(usuarios, registros, faltas, acoes, comp),
    [usuarios, registros, faltas, acoes, comp]);
  const minha = energiaMediaMes(user.id, comp);
  const opcoes = [];
  let passo = compDe(new Date());
  for (let i = 0; i < 12; i++) { opcoes.push(passo); passo = compAnterior(passo); }
  return (
    <div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 12 }}>
        <span style={{ fontSize: 12.5, color: C.cinza }}>Mês analisado</span>
        <select value={comp} onChange={(e) => setComp(e.target.value)} style={{ ...S.input, width: "auto", padding: "8px 12px", fontSize: 13 }}>
          {opcoes.map((c) => <option key={c} value={c}>{compExtenso(c)}</option>)}
        </select>
      </div>
      {n.vazio ? (
        <EmptyState icone="📊" titulo="Sem dados no mês" descricao={`Ainda não há marcação de ponto nem combinado registrado em ${compExtenso(comp)}. Melhor abrir a reunião assumindo isso do que discutir número que não existe.`} />
      ) : (
        <div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <CartaoNumero rotulo="Pessoas ativas" valor={n.pessoas} nota={n.diasTrab + " dias de expediente somados"} />
            <CartaoNumero rotulo="Horas trabalhadas" valor={hmm(n.trabalhadoMin)} nota="soma do time no mês" />
            <CartaoNumero rotulo="Saldo do banco" valor={hmm(n.saldoMin)} cor={n.saldoMin < 0 ? C.vermelho : C.verde}
              nota={n.saldoMin < 0 ? "o time fechou o mês devendo horas" : "horas a mais que o time entregou"} />
            <CartaoNumero rotulo="Pontualidade" valor={n.pontualidadePct + "%"} cor={n.pontualidadePct >= 90 ? C.verde : n.pontualidadePct >= 75 ? C.amarelo : C.vermelho}
              nota="dias de expediente sem atraso, somando o time" />
            <CartaoNumero rotulo="Combinados fechados" valor={n.combFeitos + " de " + n.combCriados} cor={n.combFechamentoPct >= 70 ? C.verde : C.amarelo}
              nota={n.combCriados > 0 ? n.combFechamentoPct + "% do que foi combinado no mês" : "nada foi combinado neste mês"} />
            <CartaoNumero rotulo="Ainda em aberto" valor={n.combAbertos} nota="combinados sem conclusão até hoje" />
          </div>
          <p style={{ fontSize: 12, color: C.cinza, marginTop: 14, lineHeight: 1.65 }}>
            Estes números são do time inteiro, de propósito. O app não mostra aqui quem atrasou nem quem faltou: retrospectiva com nome no telão vira tribunal, e no mês seguinte ninguém fala a verdade. Caso individual é conversa reservada, não pauta de grupo.
          </p>
          {minha ? (
            <p style={{ fontSize: 12, color: C.cinza, marginTop: 8, lineHeight: 1.65 }}>
              🔋 Sua média de energia em {compExtenso(comp)} foi <b style={{ color: corEnergia(minha.media) }}>{String(minha.media).replace(".", ",")}</b> em {minha.registros} check-in{minha.registros > 1 ? "s" : ""}. Só você vê esta linha.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}

/* Elogio dentro da propria retrospectiva: a metade do tempo que o time
   combinou dedicar a reconhecimento. Cai no mesmo circulo do mural. */
function FormElogioReuniao({ user, usuarios, origem, onElogio }) {
  const [texto, setTexto] = useState("");
  const [para, setPara] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const colegas = (usuarios || []).filter((u) => u && u.id !== user.id && u.ativo !== false);
  useEffect(() => { if (!para && colegas.length) setPara(colegas[0].id); }, [usuarios]);
  async function enviar() {
    if (!texto.trim() || !para || salvando) return;
    setSalvando(true);
    setErro("");
    setOk("");
    try {
      const alvo = colegas.filter((u) => u.id === para)[0];
      await onElogio(texto, alvo, origem);
      setTexto("");
      setOk("Elogio registrado. Ele aparece no mural do time.");
    } catch (e) { setErro(mensagemAmigavel(e, "ao registrar o elogio")); }
    finally { setSalvando(false); }
  }
  if (!colegas.length) return <p style={{ fontSize: 12.5, color: C.cinza, margin: 0 }}>Ainda não há colegas ativos pra elogiar.</p>;
  return (
    <div>
      <div style={{ ...S.display, fontSize: 14, color: C.branco, marginBottom: 8 }}>Reconhecer um colega</div>
      <select value={para} onChange={(e) => setPara(e.target.value)} style={{ ...S.input, marginBottom: 8 }}>
        {colegas.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
      </select>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value.slice(0, 300))} rows={3}
        placeholder="Por algo concreto: resolveu o problema X e salvou o prazo"
        style={{ ...S.input, resize: "vertical", marginBottom: 8 }} />
      <button style={{ ...S.btn, padding: "9px 18px", fontSize: 13 }} onClick={enviar} disabled={salvando || !texto.trim()}>
        {salvando ? "Enviando…" : "Enviar elogio"}
      </button>
      {ok ? <p style={{ fontSize: 12.5, color: C.verde, marginTop: 8 }}>{ok}</p> : null}
      {erro ? <p style={{ fontSize: 12.5, color: C.vermelho, marginTop: 8 }}>{erro}</p> : null}
      <p style={{ fontSize: 12, color: C.cinza, marginTop: 10, lineHeight: 1.6 }}>
        Elogio não vale ponto no prêmio nem na gamificação. Reconhecimento que vira nota deixa de ser reconhecimento.
      </p>
    </div>
  );
}

/* Ata: o app monta sozinho ao encerrar o roteiro. Ninguem digita resumo. */
function CartaoAta({ ata }) {
  return (
    <div style={{ ...S.card, padding: 14, marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ ...S.display, fontSize: 14, color: C.branco }}>{ata.ritualNome}</div>
        <div style={{ fontSize: 12, color: C.cinza }}>{fmtData(ata.data)}</div>
      </div>
      {ata.participantes.length ? (
        <div style={{ fontSize: 12, color: C.cinza, marginTop: 6, lineHeight: 1.6 }}>
          Trabalhando no dia: {ata.participantes.join(", ")}
        </div>
      ) : null}
      {ata.combinados.length ? (
        <ul style={{ margin: "10px 0 0", paddingLeft: 18, fontSize: 12.5, color: C.branco, lineHeight: 1.7 }}>
          {ata.combinados.map((c, i) => (
            <li key={i}>{c.texto}{c.dono ? " — " + c.dono : ""}{c.prazo ? " · até " + fmtData(c.prazo) : ""}</li>
          ))}
        </ul>
      ) : (
        <div style={{ fontSize: 12, color: C.cinza, marginTop: 8 }}>Nenhum combinado saiu desta reunião.</div>
      )}
      {(ata.respostas || []).length ? (
        <details style={{ marginTop: 10 }}>
          <summary style={{ fontSize: 12, color: C.cinza, cursor: "pointer" }}>O que cada um respondeu</summary>
          <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
            {(ata.respostas || []).map((x, i) => (
              <div key={i} style={{ borderLeft: "2px solid " + C.borda, paddingLeft: 10 }}>
                <b style={{ fontSize: 12.5, color: C.branco }}>{x.autor}</b>
                {x.foco ? <div style={{ fontSize: 12, color: C.cinza, marginTop: 3, whiteSpace: "pre-wrap" }}>Foco: {x.foco}</div> : null}
                {x.impedimento ? <div style={{ fontSize: 12, color: x.travado ? C.vermelho : C.cinza, marginTop: 3, whiteSpace: "pre-wrap" }}>Precisava de ajuda: {x.impedimento}{x.travado ? " (já era o mesmo pedido da reunião anterior)" : ""}</div> : null}
              </div>
            ))}
          </div>
        </details>
      ) : null}
    </div>
  );
}

/* Rodape do roteiro: fecha a reuniao e grava a ata sozinho. So aparece no
   ultimo bloco, porque encerrar no meio e a forma mais comum de perder o
   combinado que ainda ia ser escrito. */
function EncerrarReuniao({ user, usuarios, registros, acoes, ritual, hojeIso, atas, atasNoBanco, ultimo, onGerarAta }) {
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [ok, setOk] = useState("");
  const jaTem = (atas || []).filter((a) => a && a.data === hojeIso && a.ritualId === ritual.id)[0] || null;
  const daReuniao = combinadosDaReuniao(acoes, ritual.nome, hojeIso);
  const presentes = participantesDoDia(usuarios, registros, hojeIso);
  async function gerar() {
    if (salvando) return;
    setSalvando(true);
    setErro("");
    setOk("");
    try {
      await onGerarAta(ritual, hojeIso);
      setOk("Ata gerada. Ela fica guardada na aba Atas.");
    } catch (e) { setErro(mensagemAmigavel(e, "ao gerar a ata")); }
    finally { setSalvando(false); }
  }
  if (!ultimo) {
    return (
      <p style={{ fontSize: 12, color: C.cinza, margin: 0, lineHeight: 1.6 }}>
        No último bloco o app fecha a reunião e monta a ata sozinho, com os combinados que saíram daqui.
      </p>
    );
  }
  return (
    <div>
      <div style={{ ...S.display, fontSize: 14, color: C.branco, marginBottom: 8 }}>Encerrar e gerar a ata</div>
      <p style={{ fontSize: 12.5, color: C.cinza, margin: "0 0 10px", lineHeight: 1.65 }}>
        {atasNoBanco ? "A ata fica visível pro time inteiro." : "Guardado só neste aparelho: a tabela atas ainda não existe no banco."}
      </p>
      <div style={{ fontSize: 12.5, color: C.cinza, lineHeight: 1.7, marginBottom: 10 }}>
        <div>📌 {daReuniao.length ? daReuniao.length + " combinado" + (daReuniao.length > 1 ? "s" : "") + " saiu desta reunião" : "Nenhum combinado saiu desta reunião ainda"}</div>
        <div>👥 {presentes.length ? presentes.join(", ") : "ninguém bateu ponto hoje"}</div>
      </div>
      {jaTem ? (
        <p style={{ fontSize: 12.5, color: C.verde, margin: 0 }}>✅ A ata de hoje já foi gerada.</p>
      ) : (
        <button style={{ ...S.btn, padding: "9px 18px", fontSize: 13 }} onClick={gerar} disabled={salvando}>
          {salvando ? "Gerando…" : "Encerrar e gerar ata"}
        </button>
      )}
      {ok ? <p style={{ fontSize: 12.5, color: C.verde, marginTop: 8 }}>{ok}</p> : null}
      {erro ? <p style={{ fontSize: 12.5, color: C.vermelho, marginTop: 8 }}>{erro}</p> : null}
      <p style={{ fontSize: 12, color: C.cinza, marginTop: 10, lineHeight: 1.6 }}>
        A lista de quem estava trabalhando vem da marcação de ponto do dia. Não é chamada de reunião: aqui não existe falta, e nada disso entra em prêmio, avaliação ou desligamento.
      </p>
    </div>
  );
}

/* Combinados abertos aparecem no Bater ponto: o que foi acordado na reunião
   encontra a pessoa no lugar em que ela entra todo dia. */
function CartaoCombinados({ acoes, onAlternar, onAbrirRoteiro }) {
  const hojeIso = dataISO(new Date());
  if (!acoesAbertas(acoes).length) return null;
  return (
    <div className="pr-relevo" style={{ ...S.card, marginTop: 14, padding: 16 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ ...S.display, fontSize: 14, color: C.branco }}>✅ Combinados da reunião</div>
        <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={onAbrirRoteiro}>Ver todos</button>
      </div>
      <div style={{ marginTop: 8 }}>
        <ListaCombinados acoes={acoes} onAlternar={onAlternar} hojeIso={hojeIso} compacta />
      </div>
    </div>
  );
}
function TelaGame({ user, registros, faltas, rankingUsuarios = [] }) {
  const g = useMemo(() => calcularGamificacao(user.id, registros, faltas), [user, registros, faltas]);
  const badges = useMemo(() => calcularBadges(g), [g]);
  const nv = nivelDe(g.total);
  const proximoMarco = Object.keys(GAME.marcosStreak).map(Number).find(m => m > g.streak);
  // Ranking da equipe — pontos/streak vêm da view pública (gamificacao_estado sincronizado),
  // pois o RLS não deixa o colaborador recalcular pelas marcações dos colegas.
  // Exceção: a linha do próprio usuário usa o cálculo ao vivo (mais fresco que o estado sincronizado).
  const ranking = useMemo(() => rankingUsuarios
    .filter(u => u.papel !== "gestor")
    .map(u => {
      const pontos = u.id === user.id ? g.total : u.pontos;
      const streak = u.id === user.id ? g.streak : u.streak;
      return { id: u.id, nome: u.nome, pontos, streak, nv: nivelDe(pontos) };
    })
    .sort((a, b) => b.pontos - a.pontos), [rankingUsuarios, user, g]);
  return (
    <div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Gamificação</h1>
      {ranking.length > 0 && (
        <div style={{ ...S.card, marginTop: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
            <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🏆 Ranking da equipe</div>
            <div style={{ fontSize: 12, color: C.cinza }}>competição saudável · reconhecimento interno · sem impacto salarial</div>
          </div>
          {ranking.map((r, i) => {
            const eu = r.id === user.id;
            return (
              <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 12, borderTop: "1px solid rgba(191,227,227,.18)", padding: "9px 0", background: eu ? "#0a2427" : "transparent", borderRadius: eu ? 8 : 0, paddingLeft: eu ? 8 : 0, paddingRight: eu ? 8 : 0 }}>
                <div style={{ ...S.display, fontSize: 18, width: 34, color: i === 0 ? C.amarelo : C.cinza }}>{i === 0 ? "🏆" : `${i + 1}º`}</div>
                <div style={{ fontSize: 22 }}>{r.nv.atual.icone}</div>
                <div style={{ flex: 1 }}>
                  <b style={{ fontSize: 14 }}>{r.nome}{eu ? " (você)" : ""}</b>
                  <div style={{ fontSize: 12, color: C.cinza }}>{r.nv.atual.nome}{r.streak >= 3 ? ` · 🔥 ${r.streak} dias` : ""}</div>
                  <div style={{ background: "#0f2f33", borderRadius: 999, height: 5, marginTop: 4, maxWidth: 260, overflow: "hidden" }}>
                    <div style={{ width: `${Math.min(100, r.nv.progresso * 100)}%`, background: r.nv.atual.cor, height: "100%" }} />
                  </div>
                </div>
                <b style={{ ...S.display, fontSize: 18, color: C.branco }}>{r.pontos} pts</b>
              </div>
            );
          })}
        </div>
      )}
      </div>
      <div style={{ ...S.card, marginTop: 16, borderLeft: `4px solid ${nv.atual.cor}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
          <div style={{ fontSize: 46 }}>{nv.atual.icone}</div>
          <div style={{ flex: 1, minWidth: 220 }}>
            <div style={{ ...S.display, fontSize: 20 }}>Nível <span style={{ color: nv.atual.cor }}>{nv.atual.nome}</span></div>
            <div style={{ background: "#0f2f33", borderRadius: 999, height: 12, marginTop: 8, overflow: "hidden" }}>
              <div style={{ width: `${Math.min(100, nv.progresso * 100)}%`, background: `linear-gradient(90deg, ${nv.atual.cor}, ${nv.proximo ? nv.proximo.cor : nv.atual.cor})`, height: "100%", transition: "width .5s" }} />
            </div>
            <div style={{ fontSize: 12, color: C.cinza, marginTop: 6 }}>
              {nv.proximo
                ? <>Faltam <b style={{ color: C.branco }}>{nv.faltam} pts</b> pro nível {nv.proximo.icone} {nv.proximo.nome} ({nv.proximo.min} pts)</>
                : <>Nível máximo alcançado — referência da equipe 💎</>}
            </div>
          </div>
          <div style={{ fontSize: 12, color: C.cinza, textAlign: "right" }}>
            {NIVEIS.map(n => <div key={n.nome} style={{ color: n.nome === nv.atual.nome ? n.cor : C.cinza, fontWeight: n.nome === nv.atual.nome ? 700 : 400 }}>{n.icone} {n.nome} · {n.min}+ pts</div>)}
          </div>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 14, marginTop: 14 }}>
        <div style={{ ...S.card, textAlign: "center", padding: 24 }}>
          <div style={{ fontSize: 12, color: C.cinza, ...S.display }}>Total acumulado</div>
          <div style={{ ...S.display, fontSize: 52, color: C.branco, lineHeight: 1.1 }}>{g.total}</div>
          <div style={{ fontSize: 12, color: C.cinza }}>pts</div>
        </div>
        <div style={{ ...S.card, textAlign: "center", padding: 24 }}>
          <div style={{ fontSize: 12, color: C.cinza, ...S.display }}>Sequência atual</div>
          <div style={{ ...S.display, fontSize: 52, color: g.streak >= 3 ? C.vermelho : C.branco, lineHeight: 1.1 }}>{g.streak >= 3 ? "🔥" : ""}{g.streak}</div>
          <div style={{ fontSize: 12, color: C.cinza }}>{proximoMarco ? `próximo marco: ${proximoMarco} dias (+${GAME.marcosStreak[proximoMarco]} pts)` : "todos os marcos batidos 🏅"}</div>
        </div>
        <div style={{ ...S.card, textAlign: "center", padding: 24 }}>
          <div style={{ fontSize: 12, color: C.cinza, ...S.display }}>Melhor sequência</div>
          <div style={{ ...S.display, fontSize: 52, color: C.branco, lineHeight: 1.1 }}>{g.melhorStreak}</div>
          <div style={{ fontSize: 12, color: C.cinza }}>dias pontuais seguidos</div>
        </div>
      </div>
      <div style={{ ...S.card, marginTop: 14 }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>Extrato de pontos</div>
        {g.linhas.map((l, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(191,227,227,.18)", padding: "9px 0", fontSize: 14 }}>
            <span style={{ color: "#bfe3e3" }}>{l.label}</span>
            <b style={{ color: l.pts > 0 ? (l.projetado ? C.amarelo : C.verde) : C.cinza }}>{l.pts > 0 ? `+${l.pts}` : "—"}</b>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", borderTop: `2px solid ${C.amarelo}`, padding: "9px 0", fontSize: 15 }}>
          <b>Total</b><b style={{ color: C.branco }}>{g.total} pts</b>
        </div>
      </div>
      <div style={{ ...S.card, marginTop: 14 }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>Conquistas · {badges.filter(b => b.conquistada).length}/{badges.length}</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10, marginTop: 12 }}>
          {badges.filter(b => b.conquistada).map(b => (
            <div key={b.id} title={b.desc} style={{ background: C.grafite, border: `1px solid ${C.amarelo}`, borderRadius: 12, padding: 12, textAlign: "center" }}>
              <div style={{ fontSize: 30 }}>{b.icone}</div>
              <div style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>{b.nome}</div>
              <div style={{ fontSize: 12, color: C.cinza, marginTop: 2 }}>{b.desc}</div>
            </div>
          ))}
          {badges.filter(b => b.conquistada).length === 0 && <p style={{ fontSize: 13, color: C.cinza }}>Nenhuma conquista ainda — a primeira batida de ponto já destrava a primeira. 🌱</p>}
        </div>
        {badges.some(b => !b.conquistada) && <>
          <div style={{ ...S.display, fontSize: 13, color: C.cinza, marginTop: 16 }}>Próximas conquistas</div>
          {badges.filter(b => !b.conquistada).sort((a, b) => b.pct - a.pct).map(b => (
            <div key={b.id} style={{ display: "flex", gap: 12, alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "10px 0" }}>
              <div style={{ fontSize: 26, filter: "grayscale(1)", opacity: 0.6 }}>{b.icone}</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                  <b>{b.nome}</b>
                  <span style={{ color: C.cinza }}>{b.alvo > 1 ? `${Math.min(b.valor, b.alvo)}/${b.alvo}` : `${Math.round(b.pct * 100)}%`}</span>
                </div>
                <div style={{ fontSize: 12, color: C.cinza }}>{b.desc}</div>
                <div style={{ background: "#0f2f33", borderRadius: 999, height: 6, marginTop: 5, overflow: "hidden" }}>
                  <div style={{ width: `${b.pct * 100}%`, background: b.pct >= 0.7 ? C.amarelo : "#555", height: "100%" }} />
                </div>
              </div>
            </div>
          ))}
        </>}
      </div>
      <Detalhes titulo="Como pontuar">
        <p style={{ margin: 0 }}>
        <b style={{ color: C.branco }}>Como pontuar:</b> entrada dentro da tolerância vale {GAME.ptsDiaPontual} pts/dia; a partir do 3º dia pontual seguido cada dia vale +{GAME.ptsBonusStreak} de bônus; marcos de sequência pagam extra (5 dias +30 · 10 dias +75 · 20 dias +200); mês sem falta injustificada vale +{GAME.ptsMesSemFalta}; e fechar o mês dentro da meta de assiduidade (mesmos critérios do Prêmio Performance) vale +{GAME.ptsMetaAssiduidade}. Atraso ou falta injustificada zera a sequência — mas nunca desconta pontos já ganhos. Faltas justificadas, atestados aceitos e ausências legais não zeram a sequência nem afetam sua pontuação.
        </p>
      </Detalhes>
      <Detalhes titulo="Natureza da gamificação">
        <p style={{ margin: 0 }}>
          <b style={{ color: C.branco }}>🎖 Natureza da gamificação:</b> pontos, níveis, sequências e conquistas são <b style={{ color: C.branco }}>exclusivamente ferramenta motivacional e de reconhecimento interno</b>. Não constituem verba salarial, prêmio, comissão ou benefício de qualquer natureza; não geram direito adquirido, expectativa de remuneração, promoção, cargo ou obrigação contratual; e não são critério de avaliação de desempenho formal. Não confundir com o <b style={{ color: C.branco }}>Prêmio Performance</b> (aba 🏆 Prêmio), que é o benefício financeiro real, regido por regulamento próprio nos termos do art. 457, §4º, da CLT. A empresa pode ajustar ou descontinuar a gamificação a qualquer momento, sem reflexo em salário ou contrato.
        </p>
      </Detalhes>
    </div>
  );
}

function TelaBanco({ user, registros, faltas, folgas, onSolicitar }) {
  const sb = useMemo(() => saldoBanco(user.id, registros, faltas, folgas), [user, registros, faltas, folgas]);
  const semana = useMemo(() => resumoBancoSemana(user.id, registros, faltas, folgas, hojeStr()), [user, registros, faltas, folgas]);
  const minhas = folgas.filter(f => f.userId === user.id);
  const pendentesMin = minhas.filter(f => f.status === "pendente").reduce((s, f) => s + f.horas * 60, 0);
  const [horas, setHoras] = useState(8);
  const [dataFolga, setDataFolga] = useState("");
  const [msg, setMsg] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const solicitar = async () => {
    if (enviando) return;
    setEnviando(true); setMsg(null);
    try { await onSolicitar(horas, dataFolga); setMsg({ ok: true, txt: "Solicitação enviada pra aprovação do gestor." }); setDataFolga(""); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); }
    finally { setEnviando(false); }
  };
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Banco de horas</h1>
      <div style={{ fontSize: 13, color: C.cinza, marginTop: 14 }} data-resumo-banco-semana>{semana.texto}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14, marginTop: 16 }}>
        {[["Apurado nas marcações", sb.apurado, C.branco], ["Debitado em folgas", -sb.debitado, C.cinza], ["Disponível", sb.disponivel, sb.disponivel >= 0 ? C.verde : C.vermelho]].map(([l, v, cor]) => (
          <div key={l} style={{ ...S.card, textAlign: "center", padding: 20 }}>
            <div style={{ ...S.display, fontSize: 30, color: cor }}>{hmm(v)}</div>
            <div style={{ fontSize: 12, color: C.cinza, marginTop: 4 }}>{l}</div>
          </div>
        ))}
      </div>
      <div style={{ ...S.card, marginTop: 14 }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>Converter horas extras em folga</div>
        <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
          <input type="number" min="1" step="0.5" aria-label="Quantidade de horas a converter em folga" style={{ ...S.input, width: 110 }} value={horas} onChange={e => setHoras(e.target.value)} />
          <span style={{ fontSize: 12, color: C.cinza }}>horas na folga de</span>
          <input type="date" aria-label="Data pretendida da folga" style={{ ...S.input, width: 180 }} value={dataFolga} onChange={e => setDataFolga(e.target.value)} />
          <button style={{ ...S.btn, opacity: enviando ? 0.6 : 1 }} disabled={enviando} onClick={solicitar}>{enviando ? "Enviando…" : "Solicitar folga"}</button>
        </div>
        {pendentesMin > 0 && <p style={{ fontSize: 12, color: C.cinza, marginTop: 8 }}>Você já tem {hmm(pendentesMin)} em solicitações pendentes — elas contam contra o disponível pra novas solicitações.</p>}
        {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
        <p style={{ fontSize: 12, color: C.cinza, marginTop: 8 }}>As horas só são debitadas depois da aprovação do gestor. 1 folga = as horas do dia escolhido: {jornada42h(hojeStr()) ? "8h24 de segunda a sexta (sem expediente aos sábados desde 16/12/2026)" : "8h de segunda a sexta ou 4h no sábado (a partir de 16/12/2026: 8h24 de segunda a sexta)"}. Base legal: CLT art. 59 §§ 5º-6º (acordo individual escrito).</p>
      </div>
      {minhas.map(f => (
        <div key={f.id} style={{ ...S.card, marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div style={{ fontSize: 14 }}><b>{hmm(f.horas * 60)}</b> · folga em <b>{fmtData(f.dataFolga + "T00:00:00")}</b>{f.decididoEm ? ` · decidido em ${fmtData(f.decididoEm)}` : ""}</div>
          <Badge st={f.status} />
        </div>
      ))}
    </div>
  );
}

function TelaPremio({ user, registros, faltas }) {
  const e = useMemo(() => elegibilidadePremio(user.id, registros, faltas), [user, registros, faltas]);
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Prêmio Performance</h1>
      <div style={{ ...S.card, marginTop: 16, borderLeft: `4px solid ${e.elegivel ? C.verde : C.vermelho}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
          <div>
            <div style={{ ...S.display, fontSize: 18 }}>Status do mês: {e.elegivel ? <span style={{ color: C.verde }}>ELEGÍVEL ✔</span> : <span style={{ color: C.vermelho }}>NÃO ELEGÍVEL ⛔</span>}</div>
            <div style={{ fontSize: 13, color: C.cinza, marginTop: 4 }}>
              {e.elegivel
                ? (e.bonusPontualidade ? "Zero atrasos até aqui — você está a caminho do bônus de +10% por pontualidade perfeita. 🏆" : "Mantenha os medidores abaixo dos limites até o fechamento do mês.")
                : "Os critérios de elegibilidade do prêmio deste mês não foram atendidos. O prêmio volta a valer normalmente no próximo mês — nada é descontado do seu salário."}
            </div>
          </div>
        </div>
        {e.medidores.map(m => <MedidorPremio key={m.id} m={m} />)}
      </div>
      <Detalhes titulo="Regras de elegibilidade">
        {REGRAS_PREMIO.map((r, i) => (
          <div key={r.id} style={{ borderTop: i === 0 ? "none" : "1px solid rgba(191,227,227,.18)", padding: i === 0 ? "0 0 9px" : "9px 0" }}>
            <b style={{ fontSize: 13, color: C.branco }}>{r.corte ? "🎯" : "➕"} {r.titulo}</b>
            <p style={{ margin: "3px 0 0" }}>{r.desc}</p>
          </div>
        ))}
      </Detalhes>
      <Detalhes titulo="Natureza jurídica do prêmio">
        <p style={{ margin: 0 }}>
        <b style={{ color: C.branco }}>Natureza jurídica do Prêmio Performance:</b> liberalidade concedida pela {EMPRESA.nome} em razão de desempenho superior ao ordinariamente esperado, nos termos do art. 457, §4º, da CLT. Não integra o salário, não constitui comissão contratual e sua não concessão por critério de elegibilidade <b style={{ color: C.branco }}>não é desconto salarial</b> (art. 462). Critérios objetivos, prospectivos e divulgados antecipadamente neste painel. Faltas justificadas, atestados aceitos e ausências legais do art. 473 da CLT não afetam a elegibilidade. Regulamento completo disponível com o RH.
        </p>
      </Detalhes>
    </div>
  );
}

function TelaFeedback({ user, registros, faltas }) {
  const { analise, feedbacks } = useMemo(() => gerarFeedback(user, registros, faltas), [user, registros, faltas]);
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Meu feedback</h1>
      <div style={{ display: "flex", gap: 12, marginTop: 16 }}>
        {[["Dias", analise.diasTrab], ["Atrasos", analise.atrasos], ["Faltas", analise.faltas], ["Banco", hmm(analise.saldoMin)]].map(([l, v]) => (
          <div key={l} style={{ ...S.card, flex: 1, textAlign: "center", padding: 14 }}>
            <div style={{ ...S.display, fontSize: 24, color: C.branco }}>{v}</div>
            <div style={{ fontSize: 12, color: C.cinza }}>{l}</div>
          </div>
        ))}
      </div>
      {feedbacks.map((f, i) => (
        <div key={i} style={{ ...S.card, marginTop: 14, borderLeft: `4px solid ${f.tipo === "elogio" ? C.verde : f.tipo === "alerta" ? C.vermelho : C.amarelo}` }}>
          <div style={{ ...S.display, fontSize: 16 }}>{f.titulo}</div>
          <p style={{ fontSize: 14, color: "#bfe3e3", marginTop: 6 }}>{f.msg}</p>
        </div>
      ))}
    </div>
  );
}

function GateConsentimentoLGPD({ user, onAceitar, onSair }) {
  const [lido, setLido] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const aceitar = async () => { setEnviando(true); try { await onAceitar(); } finally { setEnviando(false); } };
  return (
    <div style={{ ...S.app, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ ...S.card, maxWidth: 560, width: "100%" }}>
        <div style={{ ...S.display, fontSize: 22, color: C.branco }}>🔐 Consentimento de dados — LGPD</div>
        <p style={{ fontSize: 13, color: C.branco, marginTop: 6 }}>Olá, {user.nome.split(" ")[0]}. Antes de usar o ponto eletrônico, precisamos do seu consentimento livre e informado (Lei 13.709/2018).</p>
        <div style={{ background: C.grafite, borderRadius: 10, padding: 16, marginTop: 12, fontSize: 13, lineHeight: 1.6, maxHeight: 320, overflowY: "auto" }}>
          <b style={{ color: C.branco }}>O que coletamos ao bater ponto:</b>
          <ul style={{ margin: "6px 0 12px", paddingLeft: 18, color: C.branco }}>
            <li><b>Confirmação de identidade pela biometria do seu próprio celular</b> (Face ID ou impressão digital). A checagem é feita <b>localmente pelo aparelho</b>: sua face e sua digital <b>nunca saem do sensor do celular</b> — a empresa <b>não recebe nem armazena</b> imagem facial nem impressão digital. Guardamos apenas o identificador público da credencial e a confirmação de que o aparelho autenticou você.</li>
            <li><b>Geolocalização</b> (latitude/longitude) — pra confirmar que a batida ocorreu no local de trabalho autorizado (cerca geográfica).</li>
            <li><b>Data, hora e sequência (NSR)</b> de cada marcação — exigência da Portaria MTP 671/2021.</li>
          </ul>
          <b style={{ color: C.branco }}>Finalidade:</b> registro eletrônico de jornada, apuração de horas, banco de horas, folha e cumprimento de obrigações trabalhistas. Não vendemos nem compartilhamos seus dados com terceiros para fins de marketing.
          <br /><br />
          <b style={{ color: C.branco }}>Por quanto tempo guardamos:</b> os registros de ponto por <b>5 anos</b> (prazo legal); a <b>credencial biométrica</b> (identificador público, sem imagem) enquanto durar o vínculo ou até você removê-la na aba 🔐 LGPD. A geolocalização fica vinculada só à marcação correspondente.
          <br /><br />
          <b style={{ color: C.branco }}>Câmeras e imagem:</b> a loja tem circuito interno de câmeras para segurança patrimonial e a empresa produz conteúdo para redes sociais. O detalhamento e a autorização de uso da sua imagem (opcional e revogável) ficam na aba 🔐 LGPD.
          <br /><br />
          <b style={{ color: C.branco }}>Seus direitos:</b> você pode revogar este consentimento a qualquer momento na aba 🔐 LGPD (a revogação impede novas batidas pelo app, mas não apaga registros já exigidos por lei). Encarregado de dados (DPO): <b>dpo@renovartech.com.br</b>.
          <br /><br />
          <span style={{ color: C.cinza, fontSize: 12 }}>{EMPRESA.nome} · CNPJ {EMPRESA.cnpj} · {EMPRESA.endereco}</span>
        </div>
        <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14, fontSize: 13, cursor: "pointer" }}>
          <input type="checkbox" checked={lido} onChange={e => setLido(e.target.checked)} style={{ width: 18, height: 18 }} />
          Li e entendi as informações acima sobre verificação por biometria do meu aparelho, geolocalização, finalidade e prazo de guarda.
        </label>
        <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
          <button style={{ ...S.btn, flex: 1, opacity: lido && !enviando ? 1 : 0.5 }} disabled={!lido || enviando} onClick={aceitar}>{enviando ? "Registrando…" : "Li e concordo"}</button>
          <button style={{ ...S.btnGhost, padding: "10px 16px" }} onClick={onSair} disabled={enviando}>Sair</button>
        </div>
        <p style={{ fontSize: 12, color: C.cinza, marginTop: 10 }}>Ao clicar em "Li e concordo", seu aceite é registrado com data e hora no sistema. Sem o consentimento não é possível bater ponto pelo app.</p>
      </div>
    </div>
  );
}

const CODIGO_CONDUTA = [
  { titulo: "Uso obrigatório do uniforme", texto: "O uso do uniforme fornecido pela empresa é obrigatório durante toda a jornada de trabalho, devendo ser mantido limpo, conservado e completo (incluindo crachá de identificação, quando aplicável). O fornecimento do uniforme pela Renovar Tech não integra o salário (CLT art. 458 §2º, II) e sua devolução em bom estado pode ser exigida ao término do contrato." },
  { titulo: "Respeito e boa convivência entre colegas", texto: "É exigido tratamento respeitoso e cordial entre todos os colaboradores, gestores e clientes. Não são tolerados assédio moral ou sexual, discriminação de qualquer natureza (raça, gênero, orientação sexual, religião, idade, deficiência ou origem) nem qualquer forma de violência no ambiente de trabalho (CF art. 5º; CLT art. 483; Lei 14.457/2022 — canal de denúncia). Situações identificadas podem ser reportadas ao gestor ou ao encarregado de dados (DPO), com sigilo garantido." },
  { titulo: "Zelo pelo patrimônio e ferramentas de trabalho", texto: "Equipamentos, ferramentas, peças e demais bens da empresa devem ser utilizados com cuidado e exclusivamente para fins profissionais, evitando danos por mau uso ou negligência." },
  { titulo: "Sigilo de informações", texto: "Dados de clientes, valores, processos internos e informações comerciais da Renovar Tech são confidenciais e não devem ser compartilhados com terceiros, inclusive após o desligamento." },
  { titulo: "Pontualidade e assiduidade", texto: "O cumprimento dos horários contratuais e o registro correto do ponto são deveres de todos os colaboradores, conforme detalhado nas seções de Ponto, Prêmio Performance e Gamificação deste sistema." },
];

/* ---------- Termo de direito de imagem: CFTV da loja + conteudo pra redes sociais ----------
   O CFTV e informado (seguranca patrimonial = legitimo interesse, LGPD art. 7o, IX).
   O uso da imagem em divulgacao depende de autorizacao expressa e revogavel. */
const TERMO_IMAGEM = [
  { titulo: "Monitoramento por câmeras (CFTV) na loja", texto: "A loja opera circuito interno de câmeras nas áreas de atendimento, bancada/oficina, estoque e acessos, com a finalidade de segurança patrimonial, prevenção de perdas e proteção de colaboradores e clientes — tratamento fundado no legítimo interesse do controlador (LGPD art. 7º, IX) e no poder diretivo do empregador. Não existem câmeras em vestiários, banheiros, refeitório ou qualquer área de intimidade, e não há captação de áudio. As imagens têm acesso restrito à gestão, são guardadas por prazo limitado e depois eliminadas, e não servem para fiscalizar produtividade individual nem para constranger ninguém." },
  { titulo: "Uso de imagem e voz em conteúdo de divulgação", texto: "A empresa produz fotos e vídeos na loja (atendimento, bancada, bastidores) e publica em redes sociais, site e materiais institucionais. Esse uso depende da sua autorização expressa (CF art. 5º, X e XXVIII; Código Civil arts. 20 e 21; LGPD art. 7º, I) e fica registrado aqui com data e hora. A autorização é gratuita, por prazo indeterminado enquanto não revogada, restrita a conteúdo institucional e comercial da " + EMPRESA.nome + ", sem cessão, venda ou licenciamento da sua imagem a terceiros e sem uso em contexto ofensivo, discriminatório, político-partidário ou que exponha dado pessoal sensível." },
  { titulo: "Revogação e participação voluntária", texto: "Você pode revogar a autorização a qualquer momento nesta mesma tela, sem justificar e sem nenhum prejuízo. A partir da revogação a empresa não publica conteúdo novo com sua imagem e retira as publicações ativas que estejam sob seu controle em prazo razoável — ressalvado o que já foi compartilhado por terceiros. Participar das gravações é voluntário: recusar não afeta avaliação, prêmio, escala ou qualquer benefício." },
  { titulo: "Sem repercussão salarial e sigilo mantido", texto: "A autorização de imagem não gera remuneração adicional e não integra o salário para nenhum efeito (CLT art. 457). Continua valendo o dever de sigilo: nada de expor dados de clientes, ordens de serviço, notas ou informações internas que apareçam em foto ou vídeo." },
];

function SecaoDireitoImagem({ user, imagem, onSalvar }) {
  const [cftv, setCftv] = useState(!!imagem?.cftvCiente);
  const [autoriza, setAutoriza] = useState(!!imagem?.autorizada);
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState(null);
  useEffect(() => { setCftv(!!imagem?.cftvCiente); setAutoriza(!!imagem?.autorizada); }, [imagem]);
  const mudou = cftv !== !!imagem?.cftvCiente || autoriza !== !!imagem?.autorizada;
  const salvar = async () => {
    setSalvando(true); setMsg(null);
    try { await onSalvar(cftv, autoriza); setMsg({ ok: true, txt: "Escolha registrada. Você pode mudar quando quiser." }); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e, "ao registrar o termo de imagem") }); }
    finally { setSalvando(false); }
  };
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>📸 Termo de imagem e câmeras (CFTV)</div>
      <Detalhes titulo="Ler o termo na íntegra">
        {TERMO_IMAGEM.map((t, i) => (
          <div key={t.titulo} style={{ marginTop: i === 0 ? 0 : 10 }}>
            <b style={{ fontSize: 13, color: C.branco }}>{t.titulo}</b>
            <p style={{ margin: "3px 0 0" }}>{t.texto}</p>
          </div>
        ))}
      </Detalhes>
      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 14, fontSize: 13, cursor: "pointer" }}>
        <input type="checkbox" checked={cftv} onChange={(e) => setCftv(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2 }} />
        <span>Estou ciente do monitoramento por câmeras (CFTV) descrito acima.</span>
      </label>
      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, marginTop: 8, fontSize: 13, cursor: "pointer" }}>
        <input type="checkbox" checked={autoriza} onChange={(e) => setAutoriza(e.target.checked)} style={{ width: 18, height: 18, marginTop: 2 }} />
        <span><b>Autorizo</b> o uso da minha imagem e voz em conteúdo de divulgação da empresa (redes sociais, site e materiais), nos termos acima.</span>
      </label>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 12 }}>
        <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: !mudou || salvando ? 0.6 : 1 }} disabled={!mudou || salvando} onClick={salvar}>{salvando ? "⏳…" : "Salvar minha escolha"}</button>
        <span style={{ fontSize: 12, color: C.cinza }}>
          {imagem?.atualizadoEm ? `Registrado em ${fmtDataHora(imagem.atualizadoEm)} · uso de imagem: ${imagem.autorizada ? "autorizado" : "não autorizado"}` : "Ainda sem registro — marque as opções e salve."}
        </span>
      </div>
      {msg && <p style={{ fontSize: 12.5, color: msg.ok ? C.verde : C.vermelho, margin: "8px 0 0" }}>{msg.txt}</p>}
      <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0", lineHeight: 1.5 }}>
        A ciência do CFTV é informativa — segurança patrimonial não depende de consentimento (LGPD art. 7º, IX). A autorização de imagem é opcional e revogável a qualquer momento. Dúvidas: dpo@renovartech.com.br.
      </p>
    </div>
  );
}

function SecaoImagens({ usuarios, consImagem = [] }) {
  const cons = (id) => consImagem.find((c) => c.userId === id);
  const equipe = usuarios.filter((u) => u.ativo !== false);
  const sem = equipe.filter((u) => !cons(u.id)?.autorizada);
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>📸 Autorizações de imagem</div>
      <p style={{ fontSize: 12, color: sem.length ? C.amarelo : C.cinza, margin: "6px 0 0", lineHeight: 1.5 }}>
        {sem.length === 0
          ? "Toda a equipe autorizou o uso de imagem em conteúdo de divulgação."
          : `Antes de publicar foto ou vídeo: ${sem.map((u) => u.nome.split(" ")[0]).join(", ")} ${sem.length > 1 ? "não autorizaram" : "não autorizou"} o uso da própria imagem.`}
      </p>
      <div className="rolagem-x" style={{ marginTop: 8 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
          <thead><tr style={{ color: C.cinza, textAlign: "left" }}><th style={{ padding: 6 }}>Colaborador</th><th>CFTV</th><th>Uso de imagem</th><th>Registrado em</th></tr></thead>
          <tbody>
            {equipe.map((u) => {
              const c = cons(u.id);
              return (
                <tr key={u.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)" }}>
                  <td style={{ padding: 6, fontWeight: 700 }}>{u.nome}</td>
                  <td style={{ color: c?.cftvCiente ? C.verde : C.cinza }}>{c?.cftvCiente ? "ciente" : "—"}</td>
                  <td style={{ color: c?.autorizada ? C.verde : C.amarelo, fontWeight: 700 }}>{c?.autorizada ? "autorizado" : "não autorizado"}</td>
                  <td style={{ color: C.cinza }}>{c?.atualizadoEm ? fmtDataHora(c.atualizadoEm) : "sem registro"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0", lineHeight: 1.5 }}>
        Cada pessoa registra a própria escolha na aba 🔐 LGPD. Publicar imagem de quem não autorizou (ou de quem revogou) expõe a empresa a indenização por uso indevido (CF art. 5º, X; Código Civil art. 20).
      </p>
    </div>
  );
}

function SecaoCodigoConduta({ aceite, onAceitar }) {
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState(null);
  const emDia = !!aceite && aceite.ref === CONDUTA_VERSAO;
  const aceitar = async () => {
    setSalvando(true); setMsg(null);
    try { await onAceitar("conduta", CONDUTA_VERSAO, "aceito", ""); setMsg({ ok: true, txt: "Aceite registrado com data e hora." }); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e, "ao registrar o aceite do código de conduta") }); }
    finally { setSalvando(false); }
  };
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>📜 Código de conduta — regras internas <span style={{ fontSize: 12, color: C.cinza }}>· versão {CONDUTA_VERSAO}</span></div>
      <p style={{ fontSize: 12.5, color: C.branco, marginTop: 8, lineHeight: 1.6 }}>Além das políticas de dados acima, todo colaborador da {EMPRESA.nome} deve observar as regras de conduta abaixo. O descumprimento pode configurar falta grave, sujeita às medidas disciplinares previstas na CLT (incluindo art. 482, conforme a gravidade).</p>
      <Detalhes titulo={`Ler as ${CODIGO_CONDUTA.length} regras na íntegra`}>
        {CODIGO_CONDUTA.map((c, i) => (
          <div key={i} style={{ borderTop: i === 0 ? "none" : "1px solid rgba(191,227,227,.18)", padding: i === 0 ? "0 0 9px" : "9px 0" }}>
            <b style={{ fontSize: 13, color: C.branco }}>{c.titulo}</b>
            <p style={{ margin: "3px 0 0" }}>{c.texto}</p>
          </div>
        ))}
      </Detalhes>
      {onAceitar && (
        <div style={{ borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 12, marginTop: 4 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: salvando ? 0.6 : 1 }} disabled={salvando} onClick={aceitar}>{salvando ? "⏳…" : emDia ? "Confirmar de novo" : "Li e aceito estas regras"}</button>
            <span style={{ fontSize: 12, color: emDia ? C.verde : C.cinza }}>
              {aceite ? `Aceito em ${fmtDataHora(aceite.em)} (versão ${aceite.ref})${emDia ? "" : " — texto atualizado, precisa de novo aceite"}` : "Ainda sem aceite registrado."}
            </span>
          </div>
          {msg && <p style={{ fontSize: 12.5, color: msg.ok ? C.verde : C.vermelho, margin: "8px 0 0" }}>{msg.txt}</p>}
          <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0", lineHeight: 1.6 }}>O aceite guarda data, hora e versão do texto — é a prova de ciência das regras (CLT art. 456, parágrafo único). Não substitui o contrato de trabalho e não impede você de discutir a aplicação de qualquer regra.</p>
        </div>
      )}
    </div>
  );
}

function SecaoBiometria({ credenciais, onCadastrar, onRemover }) {
  const [rotulo, setRotulo] = useState("");
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [plataforma, setPlataforma] = useState(null);
  const diag = bioDiagnostico();
  useEffect(() => { bioPlataformaDisponivel().then(setPlataforma); }, []);
  const cadastrar = async () => {
    setOcupado(true); setMsg(null);
    try { await onCadastrar(rotulo.trim()); setRotulo(""); setMsg({ ok: true, txt: "Biometria configurada! A partir de agora suas batidas pedem Face ID/digital." }); }
    catch (e) { setMsg({ ok: false, txt: e.name === "NotAllowedError" ? "Cadastro cancelado ou tempo esgotado. Tente de novo." : mensagemAmigavel(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🔐 Biometria do seu aparelho (Face ID / digital)</div>
      <p style={{ fontSize: 12.5, color: C.branco, marginTop: 8, lineHeight: 1.6 }}>
        Configure uma vez por aparelho. A checagem é feita <b>pelo próprio celular</b>: sua face ou digital <b>nunca sai do sensor</b> e a empresa não recebe nem armazena imagem alguma — só a confirmação criptográfica de que o aparelho autenticou você, que é <b>conferida no servidor</b> a cada batida.
      </p>
      {!diag.ok && <p style={{ fontSize: 12.5, color: C.vermelho, marginTop: 10, lineHeight: 1.55 }}>⚠️ {diag.msg}</p>}
      {diag.ok && plataforma === false && <p style={{ fontSize: 12, color: C.cinza, marginTop: 10 }}>ℹ️ Este aparelho não reportou um sensor biométrico interno disponível. O cadastro pode falhar ou pedir outro método (PIN do aparelho, chave de segurança).</p>}
      {credenciais.length > 0 && credenciais.map(c => (
        <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "9px 0", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 13 }}>✅ <b>{c.dispositivo || "Aparelho"}</b> <span style={{ color: C.cinza, fontSize: 12 }}>· cadastrado em {fmtData(c.criadoEm)}{c.ultimoUso ? ` · último uso ${fmtData(c.ultimoUso)}` : ""}</span></span>
          <button style={{ ...S.btnGhost, borderColor: C.vermelho, color: C.vermelho, padding: "5px 12px", fontSize: 12 }} aria-label="Remover credencial biométrica deste aparelho" onClick={() => onRemover(c.id)}>Remover</button>
        </div>
      ))}
      {diag.ok && (
        <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap", alignItems: "center" }}>
          <input style={{ ...S.input, width: 220 }} placeholder="Nome do aparelho (ex: meu iPhone)" value={rotulo} onChange={e => setRotulo(e.target.value)} />
          <button style={{ ...S.btn, padding: "9px 16px", fontSize: 13, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={cadastrar}>
            {ocupado ? "⏳ Aguardando o aparelho…" : credenciais.length ? "Cadastrar outro aparelho" : "Configurar biometria"}
          </button>
        </div>
      )}
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 10, lineHeight: 1.5 }}>{msg.txt}</p>}
      <p style={{ fontSize: 12, color: C.cinza, marginTop: 10, lineHeight: 1.5 }}>
        Trocou de celular? Cadastre o novo aparelho e remova o antigo. Sem biometria configurada você ainda consegue bater ponto, mas a marcação fica sinalizada como "sem verificação" pro gestor.
      </p>
    </div>
  );
}

function TelaLGPD({ user, onConsentir, credenciais = [], onCadastrarBio, onRemoverBio, imagem, onSalvarImagem, aceiteConduta, onAceitar }) {
  const [aceito, setAceito] = useState(user.consentimentoLGPD);
  useEffect(() => setAceito(user.consentimentoLGPD), [user.consentimentoLGPD]);
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Privacidade e LGPD</h1>
      <div style={{ ...S.card, marginTop: 16, fontSize: 14, lineHeight: 1.8, color: "#bfe3e3" }}>
        <b style={{ color: C.branco }}>Termo de consentimento — tratamento de dados pessoais</b>
        <p>O PONTO RENOVAR coleta, com a finalidade específica de controle de jornada (Portaria MTP 671/2021): <b>confirmação de identidade pela biometria nativa do seu aparelho</b> (Face ID/digital — processada <b>localmente pelo celular</b>; a empresa <b>não recebe nem armazena</b> imagem facial ou impressão digital, apenas o identificador público da credencial e a confirmação da autenticação); <b>geolocalização</b> da marcação; e registros de horários. Os dados são usados exclusivamente pra validação de identidade, apuração de jornada e obrigações legais trabalhistas. Retenção: registros de ponto por no mínimo 5 anos; credenciais biométricas enquanto durar o vínculo ou até você removê-las. Você pode solicitar acesso, correção ou exclusão (quando não houver obrigação legal de guarda) ao encarregado de dados (DPO): dpo@renovartech.com.br.</p>
        <p>Contador de água: fica só no seu aparelho (armazenamento local do navegador). Não vai pro servidor, o gestor não vê e não é orientação médica — quem tem restrição de líquidos segue o próprio médico.</p>
        <label style={{ display: "flex", gap: 10, alignItems: "center", cursor: "pointer" }}>
          <input type="checkbox" checked={aceito} onChange={e => { setAceito(e.target.checked); onConsentir(e.target.checked); }} />
          <span>Li e <b style={{ color: C.branco }}>consinto</b> com o tratamento descrito acima.</span>
        </label>
      </div>
      <SecaoCodigoConduta aceite={aceiteConduta} onAceitar={onAceitar} />
      <SecaoDireitoImagem user={user} imagem={imagem} onSalvar={onSalvarImagem} />
      {user.papel === "gestor" && (
      <div style={{ ...S.card, marginTop: 16, fontSize: 13, color: C.cinza, borderLeft: `4px solid ${C.dourado}` }}>
        <div style={{ ...S.display, fontSize: 16, color: C.branco, marginBottom: 6 }}>⚠️ Situação fiscal dos arquivos AFD/AEJ</div>
        <p style={{ margin: 0 }}>Os arquivos do espelho de ponto são gerados no leiaute oficial da Portaria 671/2021 (AFD com marcações tipo 7 e cadeia de hash SHA-256; AEJ delimitado por pipe; ambos em ISO 8859-1 com CR+LF). Dois itens ainda são placeholders que dependem de etapas externas ao sistema: o nº de registro do programa no INPI (campo 7 do cabeçalho do AFD e nrRep do AEJ), hoje zerado, e a assinatura digital, que exige arquivo .p7s gerado com certificado ICP-Brasil. Enquanto esses dois itens não existirem, os arquivos servem para conferência interna, mas não têm valor fiscal perante a fiscalização.</p>
      </div>
      )}
      <SecaoBiometria credenciais={credenciais} onCadastrar={onCadastrarBio} onRemover={onRemoverBio} />
    </div>
  );
}

/* ================= Cadastro completo do colaborador (telas) ================= */
function CampoFicha({ rot, children, largura = 190 }) {
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12, color: C.cinza, width: largura, maxWidth: "100%" }}>
      {rot}
      {children}
    </label>
  );
}
const inputFicha = { ...S.input, padding: "9px 11px", fontSize: 14 };

/* Endereço: digitou o CEP, o resto vem sozinho (ViaCEP, serviço dos Correios/gratuito). Se falhar, preenche à mão. */
function BlocoEndereco({ d, set, soLeitura = false }) {
  const [buscando, setBuscando] = useState(false);
  const [aviso, setAviso] = useState(null);
  const buscar = async (valor) => {
    const c = soDigitos(valor);
    if (c.length !== 8) return;
    setBuscando(true); setAviso(null);
    try {
      const r = await fetch(`https://viacep.com.br/ws/${c}/json/`);
      const e = enderecoDoViaCEP(await r.json());
      if (!e) setAviso("CEP não encontrado. Preencha o endereço à mão.");
      else set({ logradouro: e.logradouro || d.logradouro, bairro: e.bairro || d.bairro, cidade: e.cidade, uf: e.uf, codigoIbge: e.codigoIbge });
    } catch { setAviso("Não consegui buscar o CEP agora. Preencha o endereço à mão."); }
    finally { setBuscando(false); }
  };
  const alt = (k) => (e) => set({ [k]: e.target.value });
  return (
    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
      <CampoFicha rot="CEP" largura={130}><input style={inputFicha} disabled={soLeitura} inputMode="numeric" maxLength={9} value={fmtCEP(d.cep || "")} onChange={(e) => { set({ cep: soDigitos(e.target.value) }); if (soDigitos(e.target.value).length === 8) buscar(e.target.value); }} placeholder="00000-000" /></CampoFicha>
      <CampoFicha rot="Rua / avenida" largura={260}><input style={inputFicha} disabled={soLeitura} value={d.logradouro || ""} onChange={alt("logradouro")} /></CampoFicha>
      <CampoFicha rot="Número" largura={90}><input style={inputFicha} disabled={soLeitura} value={d.numero || ""} onChange={alt("numero")} /></CampoFicha>
      <CampoFicha rot="Complemento" largura={150}><input style={inputFicha} disabled={soLeitura} value={d.complemento || ""} onChange={alt("complemento")} /></CampoFicha>
      <CampoFicha rot="Bairro" largura={170}><input style={inputFicha} disabled={soLeitura} value={d.bairro || ""} onChange={alt("bairro")} /></CampoFicha>
      <CampoFicha rot="Cidade" largura={170}><input style={inputFicha} disabled={soLeitura} value={d.cidade || ""} onChange={alt("cidade")} /></CampoFicha>
      <CampoFicha rot="UF" largura={70}><input style={inputFicha} disabled={soLeitura} maxLength={2} value={d.uf || ""} onChange={(e) => set({ uf: e.target.value.toUpperCase() })} /></CampoFicha>
      {buscando && <span style={{ fontSize: 12, color: C.cinza, alignSelf: "end" }}>Buscando CEP…</span>}
      {aviso && <span style={{ fontSize: 12, color: C.dourado, alignSelf: "end" }}>{aviso}</span>}
    </div>
  );
}

function BlocoPagamentoEmergencia({ d, set }) {
  const alt = (k) => (e) => set({ [k]: e.target.value });
  return (
    <>
      <div style={{ ...S.display, fontSize: 13, color: C.branco, marginTop: 14 }}>💳 Como receber (conta e Pix)</div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
        <CampoFicha rot="Banco" largura={170}><input style={inputFicha} value={d.banco || ""} onChange={alt("banco")} /></CampoFicha>
        <CampoFicha rot="Agência" largura={100}><input style={inputFicha} value={d.agencia || ""} onChange={alt("agencia")} /></CampoFicha>
        <CampoFicha rot="Conta" largura={130}><input style={inputFicha} value={d.conta || ""} onChange={alt("conta")} /></CampoFicha>
        <CampoFicha rot="Tipo da chave Pix" largura={160}>
          <select style={inputFicha} value={d.pixTipo || ""} onChange={alt("pixTipo")}><option value="">—</option>{Object.entries(PIX_TIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        </CampoFicha>
        <CampoFicha rot="Chave Pix" largura={230}><input style={inputFicha} value={d.pixChave || ""} onChange={alt("pixChave")} /></CampoFicha>
      </div>
      <div style={{ ...S.display, fontSize: 13, color: C.branco, marginTop: 14 }}>🚑 Contato de emergência</div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
        <CampoFicha rot="Nome" largura={200}><input style={inputFicha} value={d.emergNome || ""} onChange={alt("emergNome")} /></CampoFicha>
        <CampoFicha rot="Parentesco" largura={140}><input style={inputFicha} value={d.emergParentesco || ""} onChange={alt("emergParentesco")} /></CampoFicha>
        <CampoFicha rot="Telefone" largura={170}><input style={inputFicha} value={d.emergTelefone || ""} onChange={alt("emergTelefone")} /></CampoFicha>
      </div>
    </>
  );
}

/* Colaborador: só endereço, pagamento e contato de emergência (o restante é do gestor). */
function TelaMeuCadastro({ user, cadastro, noBanco, demo, onSalvar, token, onSalvarFoto }) {
  const [d, setD] = useState(() => ({ ...(cadastro || {}) }));
  const [msg, setMsg] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const salvar = async () => {
    setSalvando(true); setMsg(null);
    try { await onSalvar(user.id, d); setMsg({ ok: true, txt: "Pronto! Seu cadastro foi salvo." }); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); }
    finally { setSalvando(false); }
  };
  return (
    <div style={S.card}>
      <div style={{ ...S.display, fontSize: 16 }}>📇 Meu cadastro</div>
      <p style={{ fontSize: 13, color: C.cinza, margin: "6px 0 0", lineHeight: 1.6 }}>Mantenha seu endereço, sua conta e seu contato de emergência em dia. Só você e o gestor veem estes dados.</p>
      {onSalvarFoto && <EditorFotoPerfil user={user} token={token} demo={demo} onSalvarFoto={onSalvarFoto} />}
      {!noBanco && !demo && <p style={{ fontSize: 13, color: C.dourado }}>O cadastro completo ainda não foi ligado no sistema. Fale com o gestor.</p>}
      <div style={{ ...S.display, fontSize: 13, color: C.branco, marginTop: 14 }}>🏠 Endereço</div>
      <BlocoEndereco d={d} set={set} />
      <BlocoPagamentoEmergencia d={d} set={set} />
      <div style={{ marginTop: 14, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button style={{ ...S.btn, opacity: salvando ? 0.6 : 1 }} disabled={salvando} onClick={salvar}>{salvando ? "Salvando…" : "Salvar meu cadastro"}</button>
        {msg && <span style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho }}>{msg.txt}</span>}
      </div>
    </div>
  );
}

const ABAS_FICHA = [["dados", "👤 Dados"], ["endereco", "🏠 Endereço"], ["contrato", "📄 Contrato"], ["salario", "💰 Salário"], ["vt", "🚌 Transporte"], ["familia", "👨‍👩‍👧 Dependentes"], ["saude", "🩺 Saúde"], ["carteira", "🪪 Carteira"], ["desligar", "🚪 Desligar"]];

function FichaColaborador({ u, cad, deps, hist, vtLinhasDoUser, regsESocial, exames, gestorId, noBanco, handlers, onFechar }) {
  const [aba, setAba] = useState("dados");
  const [d, setD] = useState(() => ({ ...(cad || {}) }));
  const [cpf, setCpf] = useState(() => fmtCPF(u.cpf || ""));
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const set = (p) => setD((x) => ({ ...x, ...p }));
  const alt = (k) => (e) => set({ [k]: e.target.value });
  const roda = async (fn, ok) => {
    setOcupado(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, txt: ok }); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); }
    finally { setOcupado(false); }
  };
  const salvarFicha = () => roda(async () => { if (cpf && soDigitos(cpf) !== soDigitos(u.cpf || "")) await handlers.salvarCpf(u.id, cpf); await handlers.salvarCadastro(u.id, d); }, "Salvo!");
  const BotaoSalvar = () => <div style={{ marginTop: 14 }}><button style={{ ...S.btn, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado || !noBanco} onClick={salvarFicha}>{ocupado ? "Salvando…" : "Salvar"}</button></div>;

  // salário
  const [sal, setSal] = useState({ valor: "", vigencia: hojeStr(), motivo: "", acordo: false });
  const histU = salHistOrdenado(hist, u.id);
  const testeSal = sal.valor && sal.vigencia ? validarAlteracaoSalario({ hist, userId: u.id, valor: sal.valor, vigencia: sal.vigencia, motivo: sal.motivo || "xxx", acordo: sal.acordo, salarioAtual: u.salario }) : null;
  // vale-transporte
  const [lin, setLin] = useState({ sentido: "ida", linha: "", valor: "" });
  const vt = custoVT(vtLinhasDoUser, d.vtDias ?? VT_DIAS_PADRAO);
  const divVT = dividirVT({ salarioBase: +u.salario || 0, custoMensal: vt.custoMensal });
  // dependentes
  const [dep, setDep] = useState({ nome: "", parentesco: "filho", nascimento: "", cpf: "", irrf: true, salarioFamilia: false });
  const depsAtivos = (deps || []).filter((x) => x.ativo !== false);
  // desligar
  const [desl, setDesl] = useState({ data: hojeStr(), motivo: "", detalhe: "" });
  // carteira
  const [resumo, setResumo] = useState(null);
  const falta = faltaNoCadastro(u, cad, depsAtivos);
  const aso = asoDoColaborador(exames, u.id);
  const copiar = async (txt) => { try { await navigator.clipboard.writeText(txt); setMsg({ ok: true, txt: "Resumo copiado! Cole no eSocial ou mande ao contador." }); } catch { setMsg({ ok: false, txt: "Não deu para copiar automático. Selecione o texto e copie." }); } };
  const gerarResumo = (evento) => {
    const fato = evento === "S-2200" ? (u.admissao || "").slice(0, 10) : evento === "S-2299" ? (cad?.desligadoEm || "") : hojeStr();
    const r = resumoESocial(evento, { u, cad, deps: depsAtivos, hist, dataFato: fato, empresaCnpj: EMPRESA.cnpj });
    setResumo(r);
  };
  const registrar = (evento) => roda(async () => {
    const fato = evento === "S-2200" ? (u.admissao || "").slice(0, 10) : evento === "S-2299" ? (cad?.desligadoEm || hojeStr()) : hojeStr();
    await handlers.registrarNaCarteira(u.id, evento, fato, EVENTOS_ESOCIAL[evento.replace("-", "")]?.nome || evento);
  }, "Registrado! Ficou como pendente até você confirmar o envio.");
  const desligado = estaDesligado(u, cad);

  return (
    <div style={{ background: C.grafite, border: "1px solid " + C.bordaForte, borderRadius: 14, padding: 14, marginTop: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ ...S.display, fontSize: 15 }}>📋 Ficha de {u.nome} {desligado && <span style={S.tag(C.vermelho, C.preto)}>DESLIGADO</span>}</div>
        <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={onFechar}>Fechar</button>
      </div>
      {!noBanco && <p style={{ fontSize: 13, color: C.dourado, margin: "8px 0 0" }}>O cadastro completo ainda não foi ligado no banco. Aplique a atualização "cadastro do colaborador" (veja Diagnóstico) para salvar estas informações.</p>}
      {falta.length > 0 && <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0" }}>Falta preencher: {falta.join(", ")}.</p>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
        {ABAS_FICHA.map(([k, r]) => <button key={k} style={{ ...(aba === k ? S.btn : S.btnGhost), padding: "6px 11px", fontSize: 12 }} onClick={() => { setAba(k); setMsg(null); }}>{r}</button>)}
      </div>

      {aba === "dados" && <>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 10 }}>
          <CampoFicha rot="CPF"><input style={inputFicha} inputMode="numeric" value={cpf} onChange={(e) => setCpf(fmtCPF(e.target.value))} placeholder="000.000.000-00" /></CampoFicha>
          <CampoFicha rot="PIS/NIS (se tiver)"><input style={inputFicha} inputMode="numeric" maxLength={11} value={d.pis || ""} onChange={(e) => set({ pis: soDigitos(e.target.value) })} /></CampoFicha>
          <CampoFicha rot="Data de nascimento"><input type="date" style={inputFicha} value={d.nascimento || ""} onChange={alt("nascimento")} /></CampoFicha>
          <CampoFicha rot="Sexo" largura={130}><select style={inputFicha} value={d.sexo || ""} onChange={alt("sexo")}><option value="">—</option><option value="F">Feminino</option><option value="M">Masculino</option></select></CampoFicha>
          <CampoFicha rot="Raça/cor (exigido pelo eSocial)" largura={200}><select style={inputFicha} value={d.racaCor || ""} onChange={alt("racaCor")}><option value="">—</option>{Object.entries(RACA_COR).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></CampoFicha>
          <CampoFicha rot="Estado civil"><select style={inputFicha} value={d.estadoCivil || ""} onChange={alt("estadoCivil")}><option value="">—</option>{Object.entries(ESTADO_CIVIL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></CampoFicha>
          <CampoFicha rot="Escolaridade"><select style={inputFicha} value={d.grauInstrucao || ""} onChange={alt("grauInstrucao")}><option value="">—</option>{Object.entries(GRAU_INSTRUCAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></CampoFicha>
        </div>
        <BlocoPagamentoEmergencia d={d} set={set} />
        <BotaoSalvar />
      </>}

      {aba === "endereco" && <><BlocoEndereco d={d} set={set} /><BotaoSalvar /></>}

      {aba === "contrato" && <>
        <p style={{ fontSize: 13, color: C.cinza, margin: "10px 0 0" }}>Admissão: <b>{fmtData((u.admissao || "").slice(0, 10)) || "—"}</b> · Cargo/função: <b>{u.cargo || "—"}</b> (mude em "Editar" na lista da equipe).</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8 }}>
          <CampoFicha rot="CBO (6 números)" largura={150}><input style={inputFicha} inputMode="numeric" maxLength={6} value={d.cbo || ""} onChange={(e) => set({ cbo: soDigitos(e.target.value) })} /></CampoFicha>
          <CampoFicha rot="Jornada (horas por semana)" largura={190}><input type="number" min="1" max={leiJornadaEm(hojeStr()).semanalMax} step="0.5" style={inputFicha} value={d.jornadaHoras ?? ""} onChange={alt("jornadaHoras")} /></CampoFicha>
          <CampoFicha rot="Descrição da jornada" largura={300}><input style={inputFicha} value={d.jornadaTexto || ""} onChange={alt("jornadaTexto")} placeholder="Ex.: seg a sex, 8h30 às 18h" /></CampoFicha>
        </div>
        <BotaoSalvar />
      </>}

      {aba === "salario" && <>
        <p style={{ fontSize: 14, margin: "10px 0 0" }}>Salário de hoje: <b>{brl(salarioVigenteEm(hist, u.id, hojeStr(), +u.salario || 0))}</b></p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8, alignItems: "end" }}>
          <CampoFicha rot="Novo salário R$" largura={130}><input type="number" min="0" step="0.01" style={inputFicha} value={sal.valor} onChange={(e) => setSal({ ...sal, valor: e.target.value })} /></CampoFicha>
          <CampoFicha rot="Vale a partir de" largura={160}><input type="date" style={inputFicha} value={sal.vigencia} onChange={(e) => setSal({ ...sal, vigencia: e.target.value })} /></CampoFicha>
          <CampoFicha rot="Motivo (ex.: reajuste, promoção)" largura={250}><input style={inputFicha} value={sal.motivo} onChange={(e) => setSal({ ...sal, motivo: e.target.value })} /></CampoFicha>
        </div>
        {testeSal && testeSal.reducao && <div style={{ background: "rgba(248,113,113,0.12)", border: "1px solid " + C.vermelho, borderRadius: 10, padding: 10, marginTop: 8, fontSize: 13 }}>
          ⚠️ Isso reduz o salário (de {brl(testeSal.anterior)}). A lei não permite, salvo acordo ou convenção coletiva com o sindicato (Constituição art. 7º, VI · CLT art. 468).
          <label style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 6 }}><input type="checkbox" checked={sal.acordo} onChange={(e) => setSal({ ...sal, acordo: e.target.checked })} /> Existe acordo ou convenção coletiva (guardei o documento)</label>
        </div>}
        <div style={{ marginTop: 10 }}><button style={{ ...S.btn, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado || !noBanco} onClick={() => roda(async () => { await handlers.lancarSalario(u.id, sal); setSal({ valor: "", vigencia: hojeStr(), motivo: "", acordo: false }); }, "Salário registrado. A folha usa o valor certo de cada mês.")}>Registrar novo salário</button></div>
        {histU.length > 0 && <>
          <div style={{ ...S.display, fontSize: 13, color: C.cinza, marginTop: 14 }}>Histórico de salário</div>
          {histU.map((h) => <div key={h.id} style={{ borderTop: "1px solid " + C.borda, padding: "6px 0", fontSize: 13 }}><b>{brl(h.valor)}</b> desde {fmtData(h.vigencia)} · {h.motivo}{h.acordo ? " · com acordo coletivo" : ""} <span style={{ color: C.cinza }}>· por {h.por === gestorId ? "você" : "gestor"}</span></div>)}
        </>}
      </>}

      {aba === "vt" && <>
        <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0" }}>Cadastre as linhas de ônibus de ida e de volta. O colaborador paga no máximo 6% do salário base; o resto é custo da empresa (Lei 7.418/85).</p>
        {vtLinhasDoUser.filter((l) => l.ativo !== false).map((l) => <div key={l.id} style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid " + C.borda, padding: "6px 0", fontSize: 13 }}><span>{l.sentido === "ida" ? "➡️ Ida" : "⬅️ Volta"} · {l.linha} · {brl(l.valor)}</span><button style={{ ...S.btnGhost, padding: "3px 9px", fontSize: 12 }} onClick={() => roda(() => handlers.removerLinhaVT(l.id), "Linha removida.")}>Remover</button></div>)}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8, alignItems: "end" }}>
          <CampoFicha rot="Sentido" largura={110}><select style={inputFicha} value={lin.sentido} onChange={(e) => setLin({ ...lin, sentido: e.target.value })}><option value="ida">Ida</option><option value="volta">Volta</option></select></CampoFicha>
          <CampoFicha rot="Linha (nome ou número)" largura={200}><input style={inputFicha} value={lin.linha} onChange={(e) => setLin({ ...lin, linha: e.target.value })} /></CampoFicha>
          <CampoFicha rot="Passagem R$" largura={110}><input type="number" min="0" step="0.01" style={inputFicha} value={lin.valor} onChange={(e) => setLin({ ...lin, valor: e.target.value })} /></CampoFicha>
          <button style={{ ...S.btn, padding: "9px 14px", fontSize: 13 }} disabled={ocupado || !noBanco} onClick={() => roda(async () => { await handlers.adicionarLinhaVT(u.id, lin); setLin({ ...lin, linha: "", valor: "" }); }, "Linha adicionada.")}>Adicionar linha</button>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "end", marginTop: 10, flexWrap: "wrap" }}>
          <CampoFicha rot="Dias de trabalho por mês" largura={170}><input type="number" min="0" max="31" style={inputFicha} value={d.vtDias ?? VT_DIAS_PADRAO} onChange={alt("vtDias")} /></CampoFicha>
          <button style={{ ...S.btnGhost, padding: "9px 14px", fontSize: 13 }} disabled={ocupado || !noBanco} onClick={() => roda(() => handlers.mudarDiasVT(u.id, d.vtDias ?? VT_DIAS_PADRAO), "Dias salvos.")}>Salvar dias</button>
        </div>
        <div style={{ background: C.carvao, borderRadius: 10, padding: 10, marginTop: 10, fontSize: 13, lineHeight: 1.7 }}>
          Por dia: <b>{brl(vt.porDia)}</b> × {vt.dias} dias = custo do mês <b>{brl(vt.custoMensal)}</b><br />
          Desconto do colaborador (até 6% de {brl(+u.salario || 0)} = {brl(divVT.limite)}): <b>{brl(divVT.descontoColaborador)}</b><br />
          Custo da empresa: <b>{brl(divVT.custoEmpresa)}</b>
        </div>
      </>}

      {aba === "familia" && <>
        <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0" }}>Dependentes que valem para o salário-família e para o desconto do imposto de renda (IRRF).</p>
        {depsAtivos.map((x) => <div key={x.id} style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid " + C.borda, padding: "6px 0", fontSize: 13, gap: 8 }}><span><b>{x.nome}</b> · {PARENTESCO_DEP[x.parentesco]} · nasc. {fmtData(x.nascimento)}{x.irrf ? " · IRRF" : ""}{x.salarioFamilia ? " · salário-família" : ""}</span><button style={{ ...S.btnGhost, padding: "3px 9px", fontSize: 12 }} onClick={() => roda(() => handlers.removerDependente(x.id), "Dependente removido.")}>Remover</button></div>)}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8, alignItems: "end" }}>
          <CampoFicha rot="Nome" largura={200}><input style={inputFicha} value={dep.nome} onChange={(e) => setDep({ ...dep, nome: e.target.value })} /></CampoFicha>
          <CampoFicha rot="Parentesco" largura={130}><select style={inputFicha} value={dep.parentesco} onChange={(e) => setDep({ ...dep, parentesco: e.target.value })}>{Object.entries(PARENTESCO_DEP).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></CampoFicha>
          <CampoFicha rot="Nascimento" largura={150}><input type="date" style={inputFicha} value={dep.nascimento} onChange={(e) => setDep({ ...dep, nascimento: e.target.value })} /></CampoFicha>
          <CampoFicha rot="CPF" largura={150}><input style={inputFicha} value={dep.cpf} onChange={(e) => setDep({ ...dep, cpf: fmtCPF(e.target.value) })} /></CampoFicha>
          <label style={{ fontSize: 12, color: C.cinza, display: "flex", gap: 5, alignItems: "center" }}><input type="checkbox" checked={dep.irrf} onChange={(e) => setDep({ ...dep, irrf: e.target.checked })} /> IRRF</label>
          <label style={{ fontSize: 12, color: C.cinza, display: "flex", gap: 5, alignItems: "center" }}><input type="checkbox" checked={dep.salarioFamilia} onChange={(e) => setDep({ ...dep, salarioFamilia: e.target.checked })} /> Salário-família</label>
          <button style={{ ...S.btn, padding: "9px 14px", fontSize: 13 }} disabled={ocupado || !noBanco} onClick={() => roda(async () => { await handlers.salvarDependente(u.id, dep); setDep({ nome: "", parentesco: "filho", nascimento: "", cpf: "", irrf: true, salarioFamilia: false }); }, "Dependente salvo.")}>Adicionar</button>
        </div>
      </>}

      {aba === "saude" && <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.7 }}>
        {aso.situacao === "sem_exame" && <p style={{ margin: 0 }}>🩺 Nenhum exame de saúde (ASO) registrado ainda. Registre em <b>Exames ocupacionais</b>.</p>}
        {aso.ultimo && <p style={{ margin: 0 }}>Último ASO: <b>{aso.ultimo.tipoLabel}</b> em {fmtData(aso.ultimo.data)} · vale até <b>{fmtData(aso.validade)}</b>{" "}
          {aso.situacao === "vencido" && <span style={S.tag(C.vermelho, C.preto)}>VENCIDO há {Math.abs(aso.dias)} dias</span>}
          {aso.situacao === "vencendo" && <span style={S.tag(C.dourado, "#111")}>vence em {aso.dias} dias</span>}
          {aso.situacao === "em_dia" && <span style={S.tag(C.verde, C.preto)}>EM DIA</span>}</p>}
        {aso.agendado && <p style={{ margin: "6px 0 0" }}>Agendado: {aso.agendado.tipoLabel} em {fmtData(aso.agendado.dataPrevista)}.</p>}
        <p style={{ fontSize: 12, color: C.cinza, marginTop: 8 }}>Regra geral: o exame periódico vale 12 meses (NR-7). O médico do trabalho pode definir 24 meses em alguns casos — confirme com ele.</p>
      </div>}

      {aba === "carteira" && <>
        <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.6 }}>A carteira de trabalho digital é atualizada pelo <b>eSocial</b>. Este botão monta o resumo pronto para você copiar (ou mandar ao contador) e deixa a tarefa como <b>pendente</b> até você confirmar que enviou. O app não envia nada sozinho.</p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <button style={{ ...S.btn, padding: "8px 13px", fontSize: 13 }} onClick={() => gerarResumo("S-2200")}>Admissão (S-2200)</button>
          <button style={{ ...S.btnGhost, padding: "8px 13px", fontSize: 13 }} onClick={() => gerarResumo("S-2206")}>Mudança de salário (S-2206)</button>
          <button style={{ ...S.btnGhost, padding: "8px 13px", fontSize: 13 }} onClick={() => gerarResumo("S-2299")} disabled={!cad?.desligadoEm}>Desligamento (S-2299)</button>
        </div>
        {resumo && <div style={{ background: C.carvao, borderRadius: 10, padding: 10, marginTop: 10 }}>
          {resumo.faltando.length > 0 && <p style={{ fontSize: 12, color: C.dourado, margin: "0 0 6px" }}>Falta: {resumo.faltando.join(", ")}.</p>}
          <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, margin: 0, color: C.branco }}>{resumo.texto}</pre>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => copiar(resumo.texto)}>📋 Copiar resumo</button>
            <a style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12, textDecoration: "none" }} href={"mailto:?subject=" + encodeURIComponent("eSocial " + resumo.evento + " - " + u.nome) + "&body=" + encodeURIComponent(resumo.texto)}>✉️ Mandar ao contador</a>
            <button style={{ ...S.btn, padding: "6px 12px", fontSize: 12 }} disabled={ocupado || !noBanco} onClick={() => registrar(resumo.evento)}>Registrar na carteira</button>
          </div>
        </div>}
        {regsESocial.length > 0 && <>
          <div style={{ ...S.display, fontSize: 13, color: C.cinza, marginTop: 14 }}>Pendências e envios</div>
          {regsESocial.map((r) => <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid " + C.borda, padding: "6px 0", fontSize: 13, gap: 8, flexWrap: "wrap" }}>
            <span><b>{r.evento}</b> · {fmtData(r.dataFato)} · prazo {fmtData(prazoESocial(r.evento, r.dataFato))}{r.recibo ? ` · recibo ${r.recibo}` : ""}</span>
            {r.status === "enviado" ? <span style={S.tag(C.verde, C.preto)}>ENVIADO</span> : <ConfirmarEnvio onConfirmar={(rec) => roda(() => handlers.confirmarESocial(r.id, rec), "Marcado como enviado.")} />}
          </div>)}
        </>}
        <Detalhes titulo="Como a empresa envia ao eSocial (fonte oficial)"><p style={{ margin: 0, lineHeight: 1.6 }}>Pelo portal do eSocial (Web Geral) é preciso certificado digital da empresa (e-CNPJ). A entrada só com conta gov.br vale para MEI, segurado especial e empresas do Simples com até 1 empregado. Com mais empregados, o envio é pelo contador (com procuração) ou com o certificado. Prazos: admissão até o dia anterior ao início; mudança de salário até o dia 15 do mês seguinte; desligamento em até 10 dias corridos. O envio direto pelo app (API) fica desligado: exige certificado digital da empresa.</p></Detalhes>
      </>}

      {aba === "desligar" && <>
        {desligado ? <>
          <p style={{ fontSize: 14, margin: "10px 0 0" }}>Desligado em <b>{fmtData(cad?.desligadoEm) || "—"}</b>{cad?.motivoDesligamento ? ` · ${cad.motivoDesligamento}` : ""}.</p>
          <button style={{ ...S.btnGhost, borderColor: C.verde, color: C.verde, marginTop: 8 }} disabled={ocupado} onClick={() => roda(() => handlers.reativarColaborador(u.id), "Colaborador reativado.")}>Reativar colaborador</button>
        </> : <>
          <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.6 }}>O colaborador some das listas e perde o acesso, mas <b>nada é apagado</b>. {GUARDA_DOCUMENTOS_TXT}</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 8, alignItems: "end" }}>
            <CampoFicha rot="Data do desligamento" largura={170}><input type="date" style={inputFicha} value={desl.data} onChange={(e) => setDesl({ ...desl, data: e.target.value })} /></CampoFicha>
            <CampoFicha rot="Motivo" largura={260}><select style={inputFicha} value={desl.motivo} onChange={(e) => setDesl({ ...desl, motivo: e.target.value })}><option value="">Escolha…</option>{Object.entries(MOTIVOS_DESLIGAMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></CampoFicha>
            {desl.motivo === "outro" && <CampoFicha rot="Descreva" largura={260}><input style={inputFicha} value={desl.detalhe} onChange={(e) => setDesl({ ...desl, detalhe: e.target.value })} /></CampoFicha>}
          </div>
          <button style={{ ...S.btnGhost, borderColor: C.vermelho, color: C.vermelho, marginTop: 10 }} disabled={ocupado || !noBanco || u.id === gestorId} onClick={() => { if (window.confirm(`Desligar ${u.nome}? Nada é apagado e dá para reativar depois.`)) roda(() => handlers.desligarColaborador(u.id, desl), "Colaborador desligado. A pendência do eSocial (S-2299) foi criada."); }}>Desligar colaborador</button>
        </>}
      </>}
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, margin: "10px 0 0" }}>{msg.txt}</p>}
    </div>
  );
}

function ConfirmarEnvio({ onConfirmar }) {
  const [aberto, setAberto] = useState(false);
  const [rec, setRec] = useState("");
  if (!aberto) return <button style={{ ...S.btn, padding: "5px 10px", fontSize: 12 }} onClick={() => setAberto(true)}>Confirmar envio</button>;
  return <span style={{ display: "flex", gap: 6, alignItems: "center" }}><input style={{ ...inputFicha, width: 150, padding: "5px 8px", fontSize: 12 }} placeholder="Nº do recibo (opcional)" value={rec} onChange={(e) => setRec(e.target.value)} /><button style={{ ...S.btn, padding: "5px 10px", fontSize: 12 }} onClick={() => { onConfirmar(rec); setAberto(false); }}>Já enviei</button></span>;
}

function SecaoEquipe({ usuarios, convites, onCriarConvite, onSalvarUsuario, gestorId, token, cadastros = [], salHist = [], vtLinhas = [], dependentes = [], esocialRegs = [], examesOcupacionais = [], cadastroNoBanco = false, cadHandlers = null }) {
  const [form, setForm] = useState({ nome: "", email: "", cargo: "", telefone: "", tipo: "colaborador", dataAdmissao: "" });
  const [linkGerado, setLinkGerado] = useState(null);
  const [geradoNome, setGeradoNome] = useState("");
  const [geradoTel, setGeradoTel] = useState("");
  const [msg, setMsg] = useState(null);
  const [criando, setCriando] = useState(false);
  const [editando, setEditando] = useState(null); // { id, nome, cargo, tipo }
  const [fichaId, setFichaId] = useState(null);
  const [mostrarDesligados, setMostrarDesligados] = useState(false);
  const cadDe = (id) => cadastros.find(c => c.userId === id) || null;
  const desligadosQtd = usuarios.filter(u => estaDesligado(u, cadDe(u.id))).length;
  const linkDe = (tk) => `${window.location.origin}${window.location.pathname}?convite=${tk}`;
  const msgConvite = (nome, link) =>
    "Oi" + (nome ? " " + String(nome).trim().split(" ")[0] : "") + "! Seu acesso ao Ponto Renovar já está criado.\n\n" +
    "Abra o link abaixo, escolha uma senha e sua conta fica pronta na hora:\n" + link + "\n\n" +
    "O link é só seu, vale uma única vez e vence em 7 dias.";
  const abrirWhats = (nome, link, telefone) => window.open(linkWhats(telefone, msgConvite(nome, link)), "_blank", "noopener");
  const copiar = async (txt) => { try { await navigator.clipboard.writeText(txt); setMsg({ ok: true, txt: "Link copiado! Compartilhe com o colaborador." }); } catch { setMsg({ ok: false, txt: "Não deu pra copiar automático — selecione o link e copie manual." }); } };
  const criar = async () => {
    if (!form.nome.trim() || !/.+@.+\..+/.test(form.email) || !form.dataAdmissao || criando) { setMsg({ ok: false, txt: "Preencha nome, e-mail válido e a data de admissão (obrigatória)." }); return; }
    setCriando(true); setMsg(null);
    try { const c = await onCriarConvite(form); setLinkGerado(linkDe(c.token)); setGeradoNome(c.nome || form.nome); setGeradoTel(c.telefone || form.telefone); setForm({ nome: "", email: "", cargo: "", telefone: "", tipo: "colaborador", dataAdmissao: "" }); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); }
    finally { setCriando(false); }
  };
  const salvarEdicao = async () => {
    if (!editando.admissao) { setMsg({ ok: false, txt: "A data de admissão é obrigatória." }); return; }
    try { await onSalvarUsuario(editando.id, { nome: editando.nome, cargo: editando.cargo, tipo: editando.tipo, data_admissao: editando.admissao, salario_bruto: +editando.salario || 0, vale_transporte_ativo: !!editando.vtAtivo, vale_transporte_valor_mensal: +editando.vtValor || 0, dependentes_irrf: +editando.dependentes || 0 }); setEditando(null); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); }
  };
  const statusConvite = (c) => c.usado ? ["USADO", "#2f5558", "#bfe3e3"] : new Date(c.expiraEm) < new Date() ? ["EXPIRADO", C.vermelho, C.preto] : ["PENDENTE", C.amarelo, "#111"];
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>👥 Equipe — colaboradores e convites</div>

      {desligadosQtd > 0 && <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: C.cinza, marginTop: 8 }}><input type="checkbox" checked={mostrarDesligados} onChange={e => setMostrarDesligados(e.target.checked)} /> Mostrar desligados ({desligadosQtd})</label>}
      {usuarios.filter(u => mostrarDesligados || !estaDesligado(u, cadDe(u.id))).map(u => (
        <div key={u.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "9px 0" }}>
          {editando?.id === u.id ? (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input style={{ ...S.input, width: 180 }} value={editando.nome} onChange={e => setEditando({ ...editando, nome: e.target.value })} />
              <input style={{ ...S.input, width: 150 }} placeholder="Cargo" value={editando.cargo || ""} onChange={e => setEditando({ ...editando, cargo: e.target.value })} />
              <select style={{ ...S.input, width: 140 }} value={editando.tipo} onChange={e => setEditando({ ...editando, tipo: e.target.value })} disabled={u.id === gestorId}>
                <option value="colaborador">Colaborador</option><option value="gestor">Gestor</option>
              </select>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.cinza }}>Admissão
                <input type="date" style={{ ...S.input, width: 160 }} value={editando.admissao || ""} onChange={e => setEditando({ ...editando, admissao: e.target.value })} />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.cinza }}>Salário bruto R$
                <input type="number" min="0" step="0.01" style={{ ...S.input, width: 130 }} value={editando.salario} onChange={e => setEditando({ ...editando, salario: e.target.value })} />
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.cinza }}>
                <input type="checkbox" checked={!!editando.vtAtivo} onChange={e => setEditando({ ...editando, vtAtivo: e.target.checked })} /> VT
              </label>
              {editando.vtAtivo && <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.cinza }}>VT mensal R$
                <input type="number" min="0" step="0.01" style={{ ...S.input, width: 110 }} value={editando.vtValor} onChange={e => setEditando({ ...editando, vtValor: e.target.value })} />
              </label>}
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.cinza }}>Dep. IRRF
                <input type="number" min="0" step="1" style={{ ...S.input, width: 70 }} value={editando.dependentes} onChange={e => setEditando({ ...editando, dependentes: e.target.value })} />
              </label>
              <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13 }} onClick={salvarEdicao}>Salvar</button>
              <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => setEditando(null)}>Cancelar</button>
            </div>
          ) : (
            <div className="pr-linha-quebra" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <div style={{ fontSize: 14, minWidth: 0, opacity: u.ativo === false ? 0.45 : 1, display: "flex", alignItems: "center", gap: 10 }}>
                <AvatarFoto pessoa={u} token={token} tamanho={44} />
                <span><b>{u.nome}</b> <span style={{ color: C.cinza, fontSize: 12 }}>· {u.email}{u.cargo ? ` · ${u.cargo}` : ""} · {u.papel === "gestor" ? "Gestor" : "Colaborador"} · admissão {fmtData((u.admissao || "").slice(0, 10)) || "—"}</span></span>
              </div>
              <span style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                {estaDesligado(u, cadDe(u.id)) ? <span style={S.tag(C.vermelho, C.preto)}>DESLIGADO</span> : u.ativo === false ? <span style={S.tag("#0f2f33", "#bfe3e3")}>INATIVO</span> : <span style={S.tag(C.verde, C.preto)}>ATIVO</span>}
                {cadHandlers && <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => setFichaId(fichaId === u.id ? null : u.id)}>📋 Ficha</button>}
                <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => setEditando({ id: u.id, nome: u.nome, cargo: u.cargo, tipo: u.papel, admissao: (u.admissao || "").slice(0, 10), salario: u.salario || 0, vtAtivo: !!u.vtAtivo, vtValor: u.vtValor || 0, dependentes: u.dependentes || 0 })}>Editar</button>
                {u.id !== gestorId && !estaDesligado(u, cadDe(u.id)) && (u.ativo === false
                  ? <button style={{ ...S.btnGhost, borderColor: C.verde, color: C.verde, padding: "6px 12px", fontSize: 12 }} onClick={() => onSalvarUsuario(u.id, { ativo: true })}>Reativar</button>
                  : <button style={{ ...S.btnGhost, borderColor: C.vermelho, color: C.vermelho, padding: "6px 12px", fontSize: 12 }} onClick={() => onSalvarUsuario(u.id, { ativo: false })}>Desativar</button>)}
              </span>
            </div>
          )}
          {fichaId === u.id && cadHandlers && <FichaColaborador key={u.id} u={u} cad={cadDe(u.id)} deps={dependentes.filter(x => x.userId === u.id)} hist={salHist} vtLinhasDoUser={vtLinhas.filter(x => x.userId === u.id)} regsESocial={esocialRegs.filter(x => x.userId === u.id)} exames={examesOcupacionais} gestorId={gestorId} noBanco={cadastroNoBanco} handlers={cadHandlers} onFechar={() => setFichaId(null)} />}
        </div>
      ))}

      <div style={{ ...S.display, fontSize: 13, color: C.branco, marginTop: 16 }}>➕ Convidar novo colaborador</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 0", lineHeight: 1.6 }}>⚠️ O app <b>não envia e-mail</b>. Ao criar o convite você recebe um link — quem manda para a pessoa é você. Preencha o WhatsApp e o botão já abre a conversa certa, com a mensagem pronta; sem o número ele abre o WhatsApp e você escolhe o contato na mão.</p>
      <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
        <input style={{ ...S.input, width: 170 }} placeholder="Nome completo" value={form.nome} onChange={e => setForm({ ...form, nome: e.target.value })} />
        <input style={{ ...S.input, width: 210 }} placeholder="email@renovartech.com.br" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
        <input style={{ ...S.input, width: 140 }} placeholder="Cargo" value={form.cargo} onChange={e => setForm({ ...form, cargo: e.target.value })} />
        <input style={{ ...S.input, width: 230 }} placeholder="WhatsApp (31) 99999-9999" value={form.telefone} onChange={e => setForm({ ...form, telefone: e.target.value })} />
        <select style={{ ...S.input, width: 140 }} value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
          <option value="colaborador">Colaborador</option><option value="gestor">Gestor</option>
        </select>
        <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: C.cinza }}>Admissão*
          <input type="date" style={{ ...S.input, width: 160 }} value={form.dataAdmissao} onChange={e => setForm({ ...form, dataAdmissao: e.target.value })} />
        </label>
        <button style={{ ...S.btn, opacity: criando ? 0.6 : 1 }} disabled={criando} onClick={criar}>{criando ? "Gerando…" : "Gerar convite"}</button>
      </div>
      {linkGerado && (
        <div style={{ background: C.grafite, borderRadius: 10, padding: 12, marginTop: 10, display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <code style={{ fontSize: 12, color: C.branco, wordBreak: "break-all", flex: 1 }}>{linkGerado}</code>
          <button style={{ ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => copiar(linkGerado)}>📋 Copiar link</button><button style={{ ...S.btn, padding: "6px 12px", fontSize: 12 }} onClick={() => abrirWhats(geradoNome, linkGerado, geradoTel)}>💬 Enviar no WhatsApp</button>
        </div>
      )}
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
      {convites.length > 0 && <>
        <div style={{ ...S.display, fontSize: 13, color: C.cinza, marginTop: 14 }}>Convites emitidos</div>
        {convites.map(c => {
          const [tx, bg, fg] = statusConvite(c);
          return (
            <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "7px 0", gap: 10 }}>
              <div style={{ fontSize: 13 }}><b>{c.nome}</b> <span style={{ color: C.cinza, fontSize: 12 }}>· {c.email} · {c.tipo}{c.dataAdmissao ? ` · admissão ${fmtData(c.dataAdmissao)}` : ""} · expira {fmtData(c.expiraEm)}{telefoneWhats(c.telefone) ? ` · 📱 ${telefoneBonito(c.telefone)}` : " · sem WhatsApp cadastrado"}</span></div>
              <span style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
                <span style={S.tag(bg, fg)}>{tx}</span>
                {tx === "PENDENTE" && <button style={{ ...S.btnGhost, padding: "5px 10px", fontSize: 12 }} onClick={() => copiar(linkDe(c.token))}>📋 Link</button>}{tx === "PENDENTE" && <button style={{ ...S.btn, padding: "5px 10px", fontSize: 12 }} onClick={() => abrirWhats(c.nome, linkDe(c.token), c.telefone)}>💬 WhatsApp</button>}
              </span>
            </div>
          );
        })}
      </>}
      <Detalhes titulo="Sobre desativar e convidar"><p style={{ margin: 0 }}>Desativar impede a pessoa de entrar no app, mas o cadastro e o histórico dela continuam guardados — nada é apagado. Convites valem por 7 dias e só podem ser usados uma vez.</p></Detalhes>
    </div>
  );
}

function SecaoFolgas({ folgas, usuarios, registros, faltas, onDecidir }) {
  const nome = (id) => usuarios.find(u => u.id === id)?.nome || id;
  const pendentes = folgas.filter(f => f.status === "pendente");
  const decididas = folgas.filter(f => f.status !== "pendente").slice(0, 8);
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>⏳ Banco de horas — solicitações de folga</div>
      {pendentes.length === 0 && <p style={{ fontSize: 13, color: C.cinza }}>Nenhuma solicitação pendente.</p>}
      {pendentes.map(f => {
        const sb = saldoBanco(f.userId, registros, faltas, folgas);
        const cabe = f.horas * 60 <= sb.disponivel;
        return (
          <div key={f.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "8px 0", gap: 10, flexWrap: "wrap" }}>
            <div style={{ fontSize: 14 }}>
              <b>{nome(f.userId)}</b> — {hmm(f.horas * 60)} em {fmtData(f.dataFolga + "T00:00:00")}
              <span style={{ fontSize: 12, color: cabe ? C.verde : C.vermelho }}> · saldo disponível: {hmm(sb.disponivel)}{cabe ? "" : " ⚠ insuficiente"}</span>
            </div>
            <span style={{ display: "flex", gap: 8, flexShrink: 0 }}>
              <button style={{ ...S.btnGhost, borderColor: C.verde, color: C.verde, padding: "6px 12px", fontSize: 12, opacity: cabe ? 1 : 0.5 }} onClick={() => onDecidir(f.id, true)}>Aprovar e debitar</button>
              <button style={{ ...S.btnGhost, borderColor: C.vermelho, color: C.vermelho, padding: "6px 12px", fontSize: 12 }} onClick={() => onDecidir(f.id, false)}>Rejeitar</button>
            </span>
          </div>
        );
      })}
      {decididas.length > 0 && decididas.map(f => (
        <div key={f.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "6px 0", gap: 10, opacity: 0.6 }}>
          <div style={{ fontSize: 13 }}>{nome(f.userId)} — {hmm(f.horas * 60)} em {fmtData(f.dataFolga + "T00:00:00")}</div>
          <Badge st={f.status} />
        </div>
      ))}
    </div>
  );
}

function ModalConfirm({ titulo, texto, rotuloOk = "Confirmar", onConfirmar, onCancelar, ocupado }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(4,10,18,0.78)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }} onClick={e => { if (e.target === e.currentTarget && !ocupado) onCancelar(); }}>
      <div style={{ ...S.card, maxWidth: 460, width: "100%", borderLeft: `4px solid ${C.dourado}` }}>
        <div style={{ ...S.display, fontSize: 16, color: C.branco }}>{titulo}</div>
        <p style={{ fontSize: 13, color: C.branco, marginTop: 10, lineHeight: 1.55 }}>{texto}</p>
        <div style={{ display: "flex", gap: 10, marginTop: 16, justifyContent: "flex-end" }}>
          <button style={{ ...S.btnGhost, padding: "9px 16px", fontSize: 13 }} onClick={onCancelar} disabled={ocupado}>Cancelar</button>
          <button style={{ ...S.btn, padding: "9px 16px", fontSize: 13, opacity: ocupado ? 0.6 : 1 }} onClick={onConfirmar} disabled={ocupado}>{ocupado ? "⏳ Processando…" : rotuloOk}</button>
        </div>
      </div>
    </div>
  );
}

/* Ações administrativas sensíveis: gravadas com auditoria CRÍTICA (aguardada, com retry e
   falha visível) e destacadas na trilha. São as que mexem em dinheiro, acesso ou registro de jornada. */
const ACOES_SENSIVEIS = ["cadastro_alterado", "convite_criado", "folha_gerada", "folha_ajustada", "folha_fechada",
  "adiantamento_criado", "adiantamento_cancelado", "guia_paga", "saida_auto_corrigida", "saida_auto",
  "aprovacao", "folga_decidida", "local_criado", "local_desativado", "biometria", "batida_sem_localizacao", "rescisao_criada", "rescisao_confirmada", "exame_ocupacional_criado",
  "exame_agendado", "exame_concluido", "ajuste_pedido", "ajuste_decidido", "candidato_criado", "candidato_etapa", "documento_anexado", "guia_linha_salva"];

const AVISO_FOLHA = "⚠️ Conferência gerencial: cálculo com as tabelas 2026 (INSS Portaria MPS/MF · IRRF Lei 15.270/2025). Não substitui a folha oficial do contador (eSocial, guias e obrigações acessórias).";

function SecaoFolha({ usuarios, folhasPg, adiantamentos, guias, onGerarFolha, onEditarFolha, onFecharFolha, onCriarAdiant, onCancelarAdiant }) {
  const hoje = new Date();
  const [comp, setComp] = useState(`${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`);
  const compData = comp + "-01";
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [editRow, setEditRow] = useState(null); // { id, faltas, atrasos, inss, irrf, vt, adiantamento }
  const [confirmandoFechar, setConfirmandoFechar] = useState(false);
  const [adForm, setAdForm] = useState({ userId: "", valor: "", competenciaDesconto: "", observacao: "" });
  const nome = (id) => usuarios.find(u => u.id === id)?.nome || id;
  const doMes = folhasPg.filter(f => f.competencia === compData).sort((a, b) => nome(a.userId).localeCompare(nome(b.userId)));
  const temRascunho = doMes.some(f => f.status === "rascunho");
  const guiasMes = guias.filter(g => g.competencia === compData);
  const rodar = async (fn, okMsg) => {
    if (ocupado) return;
    setOcupado(true); setMsg(null);
    try { const r = await fn(); setMsg({ ok: true, txt: typeof okMsg === "function" ? okMsg(r) : okMsg }); }
    catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); }
    finally { setOcupado(false); }
  };
  // Recibo de pagamento em PDF (um por colaborador, no layout que o contador usa).
  const pdfRecibos = (lista) => {
    if (!lista.length) return;
    const paginas = lista.map((f) => pdfReciboFolha(f, usuarios.find((u) => u.id === f.userId), compData));
    baixarPDF(pdfArquivo(paginas), lista.length === 1 ? `recibo-${nome(lista[0].userId).split(" ")[0].toLowerCase()}-${comp}.pdf` : `recibos-folha-${comp}.pdf`);
  };
  // Planilha de conferencia: uma linha por colaborador, com as bases que o contador lanca.
  const csvFolha = () => {
    const num = (v) => String(r2(+v || 0)).replace(".", ",");
    const cab = ["Competencia", "Matricula", "Colaborador", "CPF", "Admissao", "Bruto", "Faltas", "Atrasos", "INSS", "IRRF", "VT", "Adiantamento", "ComprasEmpresa", "Liquido", "BaseFGTS", "FGTS8", "DiasFaltas", "HorasAtraso", "Status"];
    const linhas = doMes.map((f) => {
      const u = usuarios.find((x) => x.id === f.userId) || {};
      const base = r2(f.salario - f.faltas - f.atrasos);
      return [comp, u.matricula || "", nome(f.userId), u.cpf || "", u.admissao || "", num(f.salario), num(f.faltas), num(f.atrasos), num(f.inss), num(f.irrf), num(f.vt), num(f.adiantamento), num(f.compras || 0), num(f.liquido), num(base), num(base * TABELAS_2026.fgtsPatronal), f.diasFaltas || 0, num(f.horasAtraso), f.status].join(";");
    });
    baixarArquivo([cab.join(";"), ...linhas].join("\r\n"), `folha-${comp}.csv`);
  };
  const salvarEdit = () => rodar(async () => {
    await onEditarFolha(editRow.id, { salario: +editRow.salario || 0, faltas: +editRow.faltas || 0, atrasos: +editRow.atrasos || 0, inss: +editRow.inss || 0, irrf: +editRow.irrf || 0, vt: +editRow.vt || 0, adiantamento: +editRow.adiantamento || 0 });
    setEditRow(null);
  }, "Rascunho ajustado.");
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>💰 Folha de pagamento</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 0" }}>{AVISO_FOLHA}</p>
      {avisoTabelaVencida(comp) && <div role="alert" style={{ border: "1px solid " + C.amarelo, borderRadius: 12, padding: "10px 12px", marginTop: 10, fontSize: 13, lineHeight: 1.6, color: C.branco }}>{avisoTabelaVencida(comp)}</div>}
      <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input type="month" aria-label="Competência da folha (mês/ano)" style={{ ...S.input, width: 170 }} value={comp} onChange={e => setComp(e.target.value)} />
        <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={() => rodar(() => onGerarFolha(compData), n => `Rascunho gerado pra ${n} colaborador(es). Confira e feche quando estiver certo.`)}>{ocupado ? "⏳…" : "Gerar folha (rascunho)"}</button>
        {temRascunho && <button style={{ ...S.btnGhost, borderColor: C.verde, color: C.verde, padding: "8px 14px", fontSize: 13 }} disabled={ocupado} onClick={() => setConfirmandoFechar(true)}>Fechar folha ✓</button>}
        {doMes.length > 0 && <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => pdfRecibos(doMes)}>🖨 Recibos em PDF</button>}
        {doMes.length > 0 && <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={csvFolha}>⬇ Planilha pro contador</button>}
      </div>
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
      {confirmandoFechar && (
        <ModalConfirm
          titulo={`Fechar a folha de ${comp}?`}
          texto="Isso trava os valores, marca os adiantamentos como descontados e gera as guias fiscais."
          rotuloOk="Fechar folha ✓"
          ocupado={ocupado}
          onCancelar={() => setConfirmandoFechar(false)}
          onConfirmar={async () => { await rodar(() => onFecharFolha(compData), "Folha fechada e guias geradas."); setConfirmandoFechar(false); }}
        />
      )}
      {doMes.length > 0 && (
        <div style={{ display: "flex", gap: 10, marginTop: 12, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
          <span style={{ color: C.cinza }}>Assinaturas do contracheque (gov.br):</span>
          <span style={S.tag("#123B24", C.verde)}>
            {doMes.filter(f => f.assinadoEm).length} assinada(s)
          </span>
          <span style={S.tag("#3A2A08", C.amarelo)}>
            {doMes.filter(f => !f.assinadoEm).length} pendente(s)
          </span>
          <a href="https://validar.iti.gov.br" target="_blank" rel="noopener noreferrer" style={{ color: C.azul, fontSize: 12, textDecoration: "underline", marginLeft: 6 }}>
            🔗 Conferir assinatura no ITI
          </a>
        </div>
      )}
      {doMes.length > 0 && (
        <div className="rolagem-x" style={{ marginTop: 10 }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead><tr style={{ color: C.cinza, textAlign: "right" }}>
              <th style={{ textAlign: "left", padding: 6 }}>Colaborador</th><th>Bruto</th><th>Faltas</th><th>Atrasos</th><th>INSS</th><th>IRRF</th><th>VT</th><th>Adiant.</th><th>Compras</th><th>Líquido</th><th style={{ textAlign: "center" }}>Assinatura gov.br</th><th></th>
            </tr></thead>
            <tbody>
              {doMes.map(f => (
                <tr key={f.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)", textAlign: "right" }}>
                  <td style={{ textAlign: "left", padding: 6, fontWeight: 700 }}>{nome(f.userId)} {f.status === "fechada" ? <span style={S.tag("#123B24", C.verde)}>FECHADA</span> : <span style={S.tag("#3A2A08", C.amarelo)}>RASCUNHO</span>}</td>
                  {editRow?.id === f.id ? (
                    <>
                      {["salario", "faltas", "atrasos", "inss", "irrf", "vt", "adiantamento"].map(k => (
                        <td key={k}><input type="number" step="0.01" style={{ ...S.input, width: 84, padding: 6, fontSize: 12 }} value={editRow[k]} onChange={e => setEditRow({ ...editRow, [k]: e.target.value })} /></td>
                      ))}
                      <td title="As compras vêm da tela de compras">{brl(f.compras || 0)}</td>
                      <td style={{ fontWeight: 700 }}>{brl((+editRow.salario || 0) - (f.compras || 0) - ["faltas", "atrasos", "inss", "irrf", "vt", "adiantamento"].reduce((s, k) => s + (+editRow[k] || 0), 0))}</td>
                      <td></td>
                      <td style={{ whiteSpace: "nowrap" }}><button style={{ ...S.btn, padding: "4px 10px", fontSize: 12 }} onClick={salvarEdit}>Salvar</button> <button style={{ ...S.btnGhost, padding: "4px 8px", fontSize: 12 }} onClick={() => setEditRow(null)}>✕</button></td>
                    </>
                  ) : (
                    <>
                      <td>{brl(f.salario)}</td>
                      <td title={`${f.diasFaltas} dia(s) + DSR`}>{brl(f.faltas)}</td>
                      <td title={`${f.horasAtraso}h além da tolerância`}>{brl(f.atrasos)}</td>
                      <td>{brl(f.inss)}</td><td>{brl(f.irrf)}</td><td>{brl(f.vt)}</td><td>{brl(f.adiantamento)}</td><td>{brl(f.compras || 0)}</td>
                      <td style={{ fontWeight: 700, color: C.verde }}>{brl(f.liquido)}</td>
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        {f.assinadoEm ? (
                          <div>
                            <span style={S.tag("#123B24", C.verde)} title={`Assinado em ${fmtDataHora(f.assinadoEm)}${f.assinaturaSha256 ? ` · SHA-256: ${f.assinaturaSha256}` : ""}`}>
                              ✓ Assinado
                            </span>
                            <div style={{ fontSize: 12, color: C.cinza, marginTop: 2 }}>{fmtData(f.assinadoEm)}</div>
                            <a href="https://validar.iti.gov.br" target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: C.azul, textDecoration: "underline", display: "block" }}>
                              Conferir assinatura
                            </a>
                          </div>
                        ) : (
                          <span style={S.tag("#3A2A08", C.amarelo)}>Falta assinar</span>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <button title="Recibo em PDF" style={{ ...S.btnGhost, padding: "4px 8px", fontSize: 12 }} onClick={() => pdfRecibos([f])}>🖨</button>{" "}
                        {f.status === "rascunho" && <button title="Editar valores" style={{ ...S.btnGhost, padding: "4px 8px", fontSize: 12 }} onClick={() => setEditRow({ id: f.id, salario: f.salario, faltas: f.faltas, atrasos: f.atrasos, inss: f.inss, irrf: f.irrf, vt: f.vt, adiantamento: f.adiantamento })}>✎</button>}
                      </td>
                    </>
                  )}
                </tr>
              ))}
              <tr style={{ borderTop: "2px solid rgba(191,227,227,.30)", textAlign: "right", fontWeight: 700 }}>
                <td style={{ textAlign: "left", padding: 6 }}>TOTAIS</td>
                <td>{brl(doMes.reduce((s, f) => s + f.salario, 0))}</td>
                <td>{brl(doMes.reduce((s, f) => s + f.faltas, 0))}</td>
                <td>{brl(doMes.reduce((s, f) => s + f.atrasos, 0))}</td>
                <td>{brl(doMes.reduce((s, f) => s + f.inss, 0))}</td>
                <td>{brl(doMes.reduce((s, f) => s + f.irrf, 0))}</td>
                <td>{brl(doMes.reduce((s, f) => s + f.vt, 0))}</td>
                <td>{brl(doMes.reduce((s, f) => s + f.adiantamento, 0))}</td>
                <td>{brl(doMes.reduce((s, f) => s + (f.compras || 0), 0))}</td>
                <td style={{ color: C.verde }}>{brl(doMes.reduce((s, f) => s + f.liquido, 0))}</td><td></td><td></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      {guiasMes.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ ...S.display, fontSize: 13, color: C.cinza }}>Guias fiscais de {comp}</div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "4px 0 0" }}>O pagamento é registrado em Contabilidade, com data, valor e comprovante.</p>
          {guiasMes.map(g => (
            <div key={g.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "7px 0", fontSize: 13 }}>
              <span><b>{g.tipo}</b> · {brl(g.valor)} · vence {fmtData(g.vencimento)}</span>
              {g.status === "paga" ? <span style={S.tag("#123B24", C.verde)}>PAGA</span> : <span style={S.tag("#3B2A12", C.amarelo)}>A PAGAR</span>}
            </div>
          ))}
        </div>
      )}
      <div style={{ marginTop: 14, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
        <div style={{ ...S.display, fontSize: 13, color: C.cinza }}>Adiantamentos salariais</div>
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap", alignItems: "center" }}>
          <select style={{ ...S.input, width: 180 }} value={adForm.userId} onChange={e => setAdForm({ ...adForm, userId: e.target.value })}>
            <option value="">Colaborador…</option>
            {usuarios.filter(u => u.ativo !== false).map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
          <input type="number" min="0" step="0.01" placeholder="Valor R$" style={{ ...S.input, width: 110 }} value={adForm.valor} onChange={e => setAdForm({ ...adForm, valor: e.target.value })} />
          <input type="month" style={{ ...S.input, width: 160 }} value={adForm.competenciaDesconto} onChange={e => setAdForm({ ...adForm, competenciaDesconto: e.target.value })} title="Competência do desconto" />
          <input placeholder="Observação" style={{ ...S.input, width: 180 }} value={adForm.observacao} onChange={e => setAdForm({ ...adForm, observacao: e.target.value })} />
          <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13 }} disabled={ocupado} onClick={() => rodar(async () => { if (!adForm.userId) throw new Error("Escolha o colaborador."); await onCriarAdiant({ ...adForm, competenciaDesconto: adForm.competenciaDesconto ? adForm.competenciaDesconto + "-01" : "" }); setAdForm({ userId: "", valor: "", competenciaDesconto: "", observacao: "" }); }, "Adiantamento registrado — será descontado na folha da competência.")}>Registrar</button>
        </div>
        {adiantamentos.slice(0, 8).map(a => (
          <div key={a.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "6px 0", fontSize: 12 }}>
            <span>{nome(a.userId)} · {brl(a.valor)} · desconto em {a.competenciaDesconto.slice(0, 7)}{a.observacao ? ` · ${a.observacao}` : ""}</span>
            <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <Badge st={a.status} />
              {a.status === "pendente" && <button style={{ ...S.btnGhost, borderColor: C.vermelho, color: C.vermelho, padding: "4px 10px", fontSize: 12 }} onClick={() => rodar(() => onCancelarAdiant(a.id), "Adiantamento cancelado.")}>Cancelar</button>}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function SecaoRescisao({ usuarios, rescisoes, onCriarRescisao, onConfirmarRescisao }) { const h = React.createElement; const nome = (id) => usuarios.find(u => u.id === id)?.nome || id; const [form, setForm] = useState({ userId: "", dataDeslig: "", motivo: "dispensa_sem_justa_causa", avisoTipo: "indenizado", diasFeriasVencidas: "", decimoJaPago: "" }); const [resultado, setResultado] = useState(null); const [msg, setMsg] = useState(null); const [ocupado, setOcupado] = useState(false); const [confirmando, setConfirmando] = useState(null); const motivoInfo = MOTIVOS_RESCISAO[form.motivo]; const calcular = async () => { if (!form.userId || !form.dataDeslig) { setMsg({ ok: false, txt: "Escolha o colaborador e a data de desligamento." }); return; } setOcupado(true); setMsg(null); try { const novo = await onCriarRescisao(form); setResultado(novo); setMsg({ ok: true, txt: "Cálculo gerado como rascunho." }); } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); } finally { setOcupado(false); } }; const confirmar = async (id) => { setOcupado(true); try { await onConfirmarRescisao(id); setConfirmando(null); setMsg({ ok: true, txt: "Rescisão confirmada." }); } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); } finally { setOcupado(false); } }; return h("div", { style: { ...S.card, marginTop: 14 } }, h("div", { style: { ...S.display, fontSize: 15, color: C.cinza } }, "Rescisão — cálculo de verbas (desligamento)"), h("p", { style: { fontSize: 12.5, lineHeight: 1.5, color: C.cinza, margin: "6px 0 0" } }, AVISO_RESCISAO), h("div", { style: { display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" } }, h("select", { style: { ...S.input, width: 200 }, value: form.userId, onChange: e => setForm({ ...form, userId: e.target.value }) }, h("option", { value: "" }, "Colaborador…"), usuarios.filter(u => u.ativo !== false).map(u => h("option", { key: u.id, value: u.id }, u.nome))), h("input", { type: "date", style: { ...S.input, width: 170 }, value: form.dataDeslig, onChange: e => setForm({ ...form, dataDeslig: e.target.value }) }), h("select", { style: { ...S.input, width: 260 }, value: form.motivo, onChange: e => setForm({ ...form, motivo: e.target.value }) }, Object.entries(MOTIVOS_RESCISAO).map(([k, v]) => h("option", { key: k, value: k }, v.label))), motivoInfo.avisoDevido ? h("select", { style: { ...S.input, width: 200 }, value: form.avisoTipo, onChange: e => setForm({ ...form, avisoTipo: e.target.value }) }, h("option", { value: "indenizado" }, "Aviso indenizado"), h("option", { value: "trabalhado" }, "Aviso trabalhado")) : null, h("label", { style: { fontSize: 12, color: C.cinza } }, "Férias vencidas não tiradas (dias)", h("input", { type: "number", min: 0, step: 1, inputMode: "numeric", placeholder: "0", style: { ...S.input, width: 170, display: "block", marginTop: 4 }, value: form.diasFeriasVencidas, onChange: e => setForm({ ...form, diasFeriasVencidas: e.target.value }) })), h("label", { style: { fontSize: 12, color: C.cinza } }, "13º já pago neste ano (R$)", h("input", { type: "number", min: 0, step: "0.01", inputMode: "decimal", placeholder: "0,00", style: { ...S.input, width: 170, display: "block", marginTop: 4 }, value: form.decimoJaPago, onChange: e => setForm({ ...form, decimoJaPago: e.target.value }) })), h("button", { style: { ...S.btn, opacity: ocupado ? 0.6 : 1 }, disabled: ocupado, onClick: calcular }, ocupado ? "Calculando…" : "Calcular rescisão")), msg ? h("p", { style: { fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 } }, msg.txt) : null, resultado ? h("div", { style: { background: C.grafite, borderRadius: 10, padding: 14, marginTop: 12 } }, h("div", { style: { ...S.display, fontSize: 14, color: C.branco } }, nome(resultado.userId) + " · " + resultado.motivoLabel + " · desligamento " + fmtData(resultado.dataDeslig)), h("table", { style: { width: "100%", borderCollapse: "collapse", fontSize: 13, marginTop: 8 } }, h("tbody", null, [["Saldo de salário", resultado.calculo.verbas.saldoSalario], ["Aviso prévio indenizado", resultado.calculo.verbas.valorAviso], ["13º proporcional", resultado.calculo.verbas.decimoProp], ["Férias proporcionais", resultado.calculo.verbas.feriasProp], ["1/3 de férias proporcionais", resultado.calculo.verbas.tercoFeriasProp], ["Férias vencidas", resultado.calculo.verbas.feriasVencidas || 0], ["1/3 de férias vencidas", resultado.calculo.verbas.tercoFeriasVencidas || 0], ["13º já pago no ano", -(resultado.calculo.verbas.descDecimoPago || 0)], ["INSS", -resultado.calculo.verbas.inssRescisao], ["IRRF", -resultado.calculo.verbas.irrfRescisao]].filter(([, v]) => v !== 0).map(([l, v]) => h("tr", { key: l, style: { borderTop: "1px solid rgba(191,227,227,.18)" } }, h("td", { style: { padding: 6 } }, l), h("td", { style: { padding: 6, textAlign: "right", color: v < 0 ? C.vermelho : C.branco } }, brl(v)))), h("tr", { style: { borderTop: "2px solid rgba(191,227,227,.30)", fontWeight: 700 } }, h("td", { style: { padding: 6 } }, "LÍQUIDO ESTIMADO"), h("td", { style: { padding: 6, textAlign: "right", color: C.verde, fontSize: 16 } }, brl(resultado.liquido))))), h("div", { style: { fontSize: 13, color: C.branco, marginTop: 10, lineHeight: 1.6 } }, "Pagar até " + fmtData(resultado.calculo.pagarAte) + (resultado.calculo.verbas.multaFgts > 0 ? " · multa do FGTS a depositar (estimada): " + brl(resultado.calculo.verbas.multaFgts) : "")), resultado.calculo.periodosCompletos > 0 && !(resultado.calculo.verbas.feriasVencidas > 0) ? h("div", { role: "alert", style: { fontSize: 13, color: C.amarelo, marginTop: 6 } }, "Esta pessoa já completou " + resultado.calculo.periodosCompletos + " ano(s) de casa e nenhum dia de férias vencidas foi informado. Confira antes de pagar.") : null, h("div", { style: { fontSize: 12, color: C.cinza, marginTop: 8 } }, "FGTS estimado (8% patronal acumulado): " + brl(resultado.calculo.verbas.fgtsEstimado) + " · direito a saque FGTS: " + (resultado.calculo.direitos.saqueFgts ? Math.round(resultado.calculo.direitos.saqueFgtsPct * 100) + "%" : "não") + " · seguro-desemprego: " + (resultado.calculo.direitos.seguroDesemprego ? "sim" : "não")), resultado.status === "rascunho" ? h("button", { style: { ...S.btn, marginTop: 10, padding: "8px 16px", fontSize: 13 }, disabled: ocupado, onClick: () => setConfirmando(resultado.id) }, "Confirmar rescisão e desativar colaborador") : null) : null, confirmando ? h(ModalConfirm, { titulo: "Confirmar rescisão?", texto: "O colaborador será desativado no sistema e a rescisão marcada como confirmada.", rotuloOk: "Confirmar rescisão", ocupado: ocupado, onCancelar: () => setConfirmando(null), onConfirmar: () => confirmar(confirmando) }) : null, rescisoes.length > 0 ? h("div", { style: { marginTop: 14, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 } }, h("div", { style: { ...S.display, fontSize: 13, color: C.cinza } }, "Rescisões registradas"), rescisoes.map(r => h("div", { key: r.id, style: { display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "7px 0", fontSize: 13, gap: 10 } }, h("span", null, nome(r.userId) + " · " + r.motivoLabel + " · desligamento " + fmtData(r.dataDeslig) + " · líquido " + brl(r.liquido)), h("span", { style: { flexShrink: 0, whiteSpace: "nowrap" } }, h(Badge, { st: r.status === "confirmado" ? "aprovado" : "pendente" }))))) : null); }/* Exames ocupacionais (NR-7). Duas coisas diferentes numa tela: AGENDAR o que
   ainda vai acontecer (data prevista, sem resultado) e LANCAR o que ja aconteceu
   com o ASO em anexo. O agendado alimenta a Agenda do RH; o realizado zera o prazo. */
function SecaoExames({ usuarios, exames = [], rescisoes = [], onCriarExame, onAgendar, onConcluir, onAbrir }) {
  const nome = (id) => usuarios.find((u) => u.id === id)?.nome || "colaborador";
  const [modo, setModo] = useState("agendar");
  const [form, setForm] = useState({ userId: "", tipo: "admissional", data: "", resultado: "", clinica: "", observacao: "" });
  const [anexo, setAnexo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const [concluindo, setConcluindo] = useState(null);
  const [fim2, setFim2] = useState({ data: hojeStr(), resultado: "apto" });
  const [anexoFim, setAnexoFim] = useState(null);
  const limpar = () => { setForm({ userId: "", tipo: "admissional", data: "", resultado: "", clinica: "", observacao: "" }); setAnexo(null); };
  const rodar = async (fn, okTxt) => { setOcupado(true); setMsg(null); try { await fn(); setMsg({ ok: true, txt: okTxt }); } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); } finally { setOcupado(false); } };
  const enviar = () => {
    if (!form.userId || !form.data) { setMsg({ ok: false, txt: "Escolha o colaborador e a data." }); return; }
    if (modo === "agendar") return rodar(async () => { await onAgendar({ ...form }); limpar(); }, "Exame agendado. Ele já aparece na Agenda do RH.");
    if (!form.resultado) { setMsg({ ok: false, txt: "Informe o resultado do exame que já foi feito." }); return; }
    return rodar(async () => { await onCriarExame({ ...form, anexo: anexo?.file || null }); limpar(); }, "Exame registrado.");
  };
  const pegarArquivo = (e, set) => { const f = e.target.files?.[0]; if (!f) return; const p = validarArquivo(f); if (p) { setMsg({ ok: false, txt: p }); return; } set({ nome: f.name, file: f }); };
  const pendentes = useMemo(() => examesQueFaltam({ usuarios, exames, rescisoes }), [usuarios, exames, rescisoes]);
  const agendarTudo = () => rodar(async () => {
    for (const p of pendentes) await onAgendar({ userId: p.userId, tipo: p.tipo, data: p.data, clinica: "", observacao: "Agendado automaticamente pela agenda do PCMSO" });
  }, pendentes.length + " exame(s) agendados automaticamente.");
  const agendados = exames.filter((ex) => ex.status === "agendado").sort((a, b) => (a.data < b.data ? -1 : 1));
  const feitos = exames.filter((ex) => ex.status !== "agendado").sort((a, b) => (a.data < b.data ? 1 : -1));
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🩺 Exames ocupacionais</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        Admissional antes do primeiro dia, periódico conforme o PCMSO e demissional no desligamento (NR-7). O app já agenda sozinho: ao lançar um ASO clínico ele marca o próximo periódico, e ao calcular uma rescisão ele marca o demissional.
      </p>
      {pendentes.length > 0 && (
        <div style={{ background: "#3B2A12", border: "1px solid " + C.amarelo, borderRadius: 12, padding: "10px 12px", marginBottom: 10, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontSize: 12.5, color: C.branco, lineHeight: 1.5, flex: 1, minWidth: 220 }}>
            <b>{pendentes.length} exame(s) esperando agendamento.</b>{" "}
            {pendentes.slice(0, 4).map((p) => p.quem + " · " + p.tipoLabel + " · " + fmtData(p.data)).join("  |  ")}{pendentes.length > 4 ? "  …" : ""}
          </div>
          <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={agendarTudo}>Agendar automaticamente</button>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        {[["agendar", "Agendar exame"], ["registrar", "Lançar exame já feito"]].map(([k, r]) => (
          <button key={k} style={modo === k ? { ...S.btn, padding: "7px 14px", fontSize: 12.5 } : { ...S.btnGhost, padding: "7px 14px", fontSize: 12.5 }} onClick={() => { setModo(k); setMsg(null); }}>{r}</button>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <select style={{ ...S.input, width: 190 }} value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })}>
          <option value="">Colaborador…</option>
          {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
        </select>
        <select style={{ ...S.input, width: 180 }} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
          {Object.entries(TIPOS_EXAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input type="date" style={{ ...S.input, width: 160 }} value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} />
        {modo === "registrar" && (
          <select style={{ ...S.input, width: 190 }} value={form.resultado} onChange={(e) => setForm({ ...form, resultado: e.target.value })}>
            <option value="">Resultado…</option>
            {Object.entries(RESULTADOS_EXAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        )}
        <input style={{ ...S.input, width: 180 }} placeholder="Clínica" value={form.clinica} onChange={(e) => setForm({ ...form, clinica: e.target.value })} />
        {modo === "registrar" && (
          <label style={{ ...S.btnGhost, cursor: "pointer", padding: "10px 14px", fontSize: 13 }}>
            {anexo ? "ASO: " + anexo.nome : "Anexar ASO"}
            <input type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={(e) => pegarArquivo(e, setAnexo)} />
          </label>
        )}
        <input style={{ ...S.input, width: 200 }} placeholder="Observação" value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
        <button style={{ ...S.btn, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={enviar}>{ocupado ? "Salvando…" : modo === "agendar" ? "Agendar" : "Registrar exame"}</button>
      </div>
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
      {agendados.length > 0 && (
        <div style={{ marginTop: 14, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
          <div style={{ ...S.display, fontSize: 13, color: C.cinza }}>Agendados</div>
          {agendados.map((ex) => (
            <div key={ex.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "7px 0", fontSize: 13 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <span>{nome(ex.userId)} · {ex.tipoLabel} · {fmtData(ex.data)}{ex.clinica ? " · " + ex.clinica : ""}</span>
                <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  <span style={S.tag("#3B2A12", C.amarelo)}>AGENDADO</span>
                  <button style={{ ...S.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => { setConcluindo(ex.id); setFim2({ data: hojeStr(), resultado: "apto" }); setAnexoFim(null); setMsg(null); }}>Lançar resultado</button>
                </span>
              </div>
              {concluindo === ex.id && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
                  <input type="date" style={{ ...S.input, width: 155 }} value={fim2.data} onChange={(e) => setFim2({ ...fim2, data: e.target.value })} />
                  <select style={{ ...S.input, width: 190 }} value={fim2.resultado} onChange={(e) => setFim2({ ...fim2, resultado: e.target.value })}>
                    {Object.entries(RESULTADOS_EXAME).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                  <label style={{ ...S.btnGhost, cursor: "pointer", padding: "10px 14px", fontSize: 13 }}>
                    {anexoFim ? "ASO: " + anexoFim.nome : "Anexar ASO"}
                    <input type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={(e) => pegarArquivo(e, setAnexoFim)} />
                  </label>
                  <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={() => rodar(async () => { await onConcluir(ex.id, { ...fim2, anexo: anexoFim?.file || null }); setConcluindo(null); }, "Resultado lançado. O prazo do próximo exame já foi recalculado.")}>Salvar resultado</button>
                  <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => setConcluindo(null)}>Cancelar</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {feitos.length > 0 && (
        <div style={{ marginTop: 14, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
          <div style={{ ...S.display, fontSize: 13, color: C.cinza }}>Realizados</div>
          {feitos.map((ex) => (
            <div key={ex.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "7px 0", fontSize: 13, gap: 10, flexWrap: "wrap" }}>
              <span>{nome(ex.userId)} · {ex.tipoLabel} · {fmtData(ex.data)} · {ex.resultadoLabel || "resultado pendente"}{ex.clinica ? " · " + ex.clinica : ""}{ex.observacao ? " · " + ex.observacao : ""}</span>
              {ex.anexo && <button style={{ ...S.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => onAbrir(ex.anexo.path)}>Abrir ASO</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
/* Recrutamento: o curriculo entra aqui, o candidato anda pelas etapas e, quando
   for contratado, o convite ja sai preenchido. O app nunca cria conta por ninguem:
   a pessoa usa o convite e escolhe a propria senha. Curriculo de quem nao foi
   contratado tambem tem prazo de guarda (LGPD art. 15): descarte quando nao servir mais. */
function SecaoRecrutamento({ candidatos = [], onCriar, onMudarStatus, onContratar, onAbrir, demo }) {
  const [form, setForm] = useState({ nome: "", email: "", telefone: "", cargo: "", origem: "", observacao: "" });
  const [curriculo, setCurriculo] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const [filtro, setFiltro] = useState("todos");
  const [contratando, setContratando] = useState(null);
  const [adm, setAdm] = useState({ dataAdmissao: hojeStr(), cargo: "" });
  const [convite, setConvite] = useState(null);
  const rodar = async (fn, okTxt) => { setOcupado(true); setMsg(null); try { await fn(); if (okTxt) setMsg({ ok: true, txt: okTxt }); } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); } finally { setOcupado(false); } };
  const lista = filtro === "todos" ? candidatos : candidatos.filter((c) => c.status === filtro);
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🗂 Recrutamento e currículos</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        Guarde o currículo, acompanhe a etapa de cada candidato e transforme o aprovado em convite de acesso com um clique. Os arquivos ficam em área privada: só o gestor abre.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <input style={{ ...S.input, width: 190 }} placeholder="Nome do candidato" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
        <input style={{ ...S.input, width: 200 }} placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input style={{ ...S.input, width: 150 }} placeholder="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
        <input style={{ ...S.input, width: 170 }} placeholder="Cargo pretendido" value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} />
        <input style={{ ...S.input, width: 150 }} placeholder="Como chegou" value={form.origem} onChange={(e) => setForm({ ...form, origem: e.target.value })} />
        <label style={{ ...S.btnGhost, cursor: "pointer", padding: "10px 14px", fontSize: 13 }}>
          {curriculo ? "Currículo: " + curriculo.nome : "Anexar currículo"}
          <input type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const p = validarArquivo(f); if (p) { setMsg({ ok: false, txt: p }); return; } setCurriculo({ nome: f.name, file: f }); }} />
        </label>
        <input style={{ ...S.input, width: 200 }} placeholder="Observação" value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
        <button style={{ ...S.btn, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={() => rodar(async () => {
          await onCriar({ ...form, curriculo: curriculo?.file || null });
          setForm({ nome: "", email: "", telefone: "", cargo: "", origem: "", observacao: "" });
          setCurriculo(null);
        }, "Candidato cadastrado.")}>{ocupado ? "Salvando…" : "Cadastrar candidato"}</button>
      </div>
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
      {convite && (
        <div style={{ ...S.card, marginTop: 12, background: "#0F2A1C", borderColor: "#1E5B3A" }}>
          <div style={{ fontSize: 13, color: C.verde, fontWeight: 700 }}>Convite criado para {convite.nome}</div>
          <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 0", lineHeight: 1.6 }}>Ele está na lista de convites, em Equipe. Mande o link pra pessoa: ela escolhe a própria senha ao entrar.</p>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
        {[["todos", "Todos"]].concat(ORDEM_CANDIDATO.map((k) => [k, STATUS_CANDIDATO[k]])).map(([k, r]) => (
          <button key={k} style={filtro === k ? { ...S.btn, padding: "6px 12px", fontSize: 12 } : { ...S.btnGhost, padding: "6px 12px", fontSize: 12 }} onClick={() => setFiltro(k)}>
            {r} {k === "todos" ? candidatos.length : candidatos.filter((c) => c.status === k).length}
          </button>
        ))}
      </div>
      {lista.length === 0 ? (
        <p style={{ fontSize: 12.5, color: C.cinza, marginTop: 12 }}>Nenhum candidato nessa etapa.</p>
      ) : lista.map((c) => (
        <div key={c.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "9px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{c.nome} {c.cargo ? <span style={{ color: C.cinza, fontWeight: 400 }}>· {c.cargo}</span> : null}</div>
              <div style={{ fontSize: 12, color: C.cinza, marginTop: 2 }}>
                {[c.email, c.telefone, c.origem ? "veio de " + c.origem : "", "cadastrado em " + fmtData(String(c.criadoEm).slice(0, 10))].filter(Boolean).join(" · ")}
              </div>
              {c.observacao ? <div style={{ fontSize: 12, color: C.cinza, marginTop: 2 }}>{c.observacao}</div> : null}
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span style={S.tag(c.status === "contratado" ? "#123B24" : c.status === "reprovado" ? "#3B1220" : "#0f2f33", c.status === "contratado" ? C.verde : c.status === "reprovado" ? C.vermelho : C.azul)}>{c.statusLabel}</span>
              {c.curriculo && <button style={{ ...S.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => rodar(() => onAbrir(c.curriculo.path))}>Abrir currículo</button>}
              <select style={{ ...S.input, width: 170, padding: "7px 10px", fontSize: 12.5 }} value={c.status} onChange={(e) => rodar(() => onMudarStatus(c.id, e.target.value), "Etapa atualizada.")}>
                {ORDEM_CANDIDATO.map((k) => <option key={k} value={k}>{STATUS_CANDIDATO[k]}</option>)}
              </select>
              {c.status !== "contratado" && (
                <button style={{ ...S.btn, padding: "6px 12px", fontSize: 12 }} onClick={() => { setContratando(c.id); setAdm({ dataAdmissao: hojeStr(), cargo: c.cargo || "" }); setMsg(null); }}>Contratar</button>
              )}
            </div>
          </div>
          {contratando === c.id && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
              <input type="date" style={{ ...S.input, width: 160 }} value={adm.dataAdmissao} onChange={(e) => setAdm({ ...adm, dataAdmissao: e.target.value })} />
              <input style={{ ...S.input, width: 180 }} placeholder="Cargo na admissão" value={adm.cargo} onChange={(e) => setAdm({ ...adm, cargo: e.target.value })} />
              <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={() => rodar(async () => {
                const conv = await onContratar(c, adm);
                setConvite({ nome: c.nome });
                setContratando(null);
                return conv;
              }, "Convite criado e candidato marcado como contratado.")}>Criar convite de acesso</button>
              <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => setContratando(null)}>Cancelar</button>
              <span style={{ fontSize: 12, color: C.cinza }}>O e-mail usado será {c.email || "o que estiver no cadastro"}.</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* Pasta de documentos de cada pessoa, com o checklist da admissao. O app diz o
   que falta; nao inventa exigencia: a lista e a basica de contratacao no Brasil e
   pode ser ajustada em DOCS_ADMISSAO conforme o que a contabilidade pedir. */
function SecaoDocumentos({ usuarios = [], documentos = [], exames = [], onAnexar, onAbrir }) {
  // No banco o inativo vem com ativo=false; na demonstracao o campo nem existe.
  const equipe = usuarios.filter((u) => u.ativo !== false);
  const [quem, setQuem] = useState("");
  const [tipo, setTipo] = useState("identidade");
  const [arquivo, setArquivo] = useState(null);
  const [obs, setObs] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const alvo = quem || equipe[0]?.id || "";
  const meus = documentos.filter((d) => d.userId === alvo);
  const tem = (t) => meus.some((d) => d.tipo === t);
  const admissional = exames.some((e) => e.userId === alvo && e.tipo === "admissional" && e.status !== "agendado");
  const faltando = DOCS_ADMISSAO.filter((t) => !tem(t));
  const rodar = async (fn, okTxt) => { setOcupado(true); setMsg(null); try { await fn(); setMsg({ ok: true, txt: okTxt }); } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); } finally { setOcupado(false); } };
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>📁 Documentos e pasta de admissão</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        Um lugar só pra guardar documento de contratação, contrato assinado e ASO. Guarde apenas o necessário e por tempo definido (LGPD art. 6º, I e III).
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <select style={{ ...S.input, width: 200 }} value={alvo} onChange={(e) => setQuem(e.target.value)}>
          {equipe.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
        </select>
        <select style={{ ...S.input, width: 210 }} value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {Object.entries(TIPOS_DOCUMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label style={{ ...S.btnGhost, cursor: "pointer", padding: "10px 14px", fontSize: 13 }}>
          {arquivo ? "Arquivo: " + arquivo.nome : "Escolher arquivo"}
          <input type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const p = validarArquivo(f); if (p) { setMsg({ ok: false, txt: p }); return; } setArquivo({ nome: f.name, file: f }); }} />
        </label>
        <input style={{ ...S.input, width: 190 }} placeholder="Observação" value={obs} onChange={(e) => setObs(e.target.value)} />
        <button style={{ ...S.btn, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={() => rodar(async () => {
          await onAnexar({ userId: alvo, tipo, arquivo: arquivo?.file || null, observacao: obs });
          setArquivo(null); setObs("");
        }, "Documento guardado.")}>{ocupado ? "Enviando…" : "Guardar documento"}</button>
      </div>
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
      <div style={{ marginTop: 14, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
        <div style={{ ...S.display, fontSize: 13, color: C.cinza }}>Checklist da admissão</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          {DOCS_ADMISSAO.map((t) => (
            <span key={t} style={S.tag(tem(t) ? "#123B24" : "#3B2A12", tem(t) ? C.verde : C.amarelo)}>{tem(t) ? "✓ " : "• "}{TIPOS_DOCUMENTO[t]}</span>
          ))}
          <span style={S.tag(admissional ? "#123B24" : "#3B2A12", admissional ? C.verde : C.amarelo)}>{admissional ? "✓ " : "• "}Exame admissional</span>
        </div>
        <p style={{ fontSize: 12, color: faltando.length || !admissional ? C.amarelo : C.verde, margin: "8px 0 0", lineHeight: 1.6 }}>
          {faltando.length === 0 && admissional ? "Pasta completa." : "Falta: " + faltando.map((t) => TIPOS_DOCUMENTO[t]).concat(admissional ? [] : ["exame admissional"]).join(", ") + "."}
        </p>
      </div>
      {meus.length > 0 && (
        <div style={{ marginTop: 14, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
          <div style={{ ...S.display, fontSize: 13, color: C.cinza }}>Arquivos guardados</div>
          {meus.map((d) => (
            <div key={d.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "7px 0", fontSize: 13, gap: 10, flexWrap: "wrap" }}>
              <span><b>{d.tipoLabel}</b> · {d.arquivo.nome} · {fmtData(String(d.criadoEm).slice(0, 10))}{d.observacao ? " · " + d.observacao : ""}</span>
              <button style={{ ...S.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => rodar(() => onAbrir(d.arquivo.path), "Arquivo aberto em outra aba.")}>Abrir</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
/* Contabilidade: o que a equipe custa de verdade e o que precisa ser recolhido.
   Tres numeros que ninguem enxerga no holerite: encargos por fora do bruto,
   provisao de 13o e ferias (dinheiro que ja e devido, mesmo sem ter saido) e o
   custo total. O regime muda a conta e vem escolhido aqui em cima, porque no
   Simples Nacional a parte patronal do INSS ja esta dentro do DAS.
   Numero de apoio a decisao: a apuracao oficial e a da contabilidade. */
function SecaoContabilidade({ usuarios = [], folhasPg = [], guias = [], onRegistrarPagamento, onSalvarLinha, onAbrir, demo }) {
  const nome = (id) => usuarios.find((u) => u.id === id)?.nome || "colaborador";
  const comps = Array.from(new Set(folhasPg.map((f) => f.competencia).concat(guias.map((g) => g.competencia)))).filter(Boolean).sort().reverse();
  const [comp, setComp] = useState("");
  const [regime, setRegime] = useState("simples");
  const [pagando, setPagando] = useState(null);
  const [pag, setPag] = useState({ pagoEm: hojeStr(), valorPago: "", observacao: "" });
  const [linhaDe, setLinhaDe] = useState(null);
  const [linhaTxt, setLinhaTxt] = useState("");
  const copiarLinha = async (v) => {
    try { await navigator.clipboard.writeText(String(v || "")); setMsg({ ok: true, txt: "Linha digitável copiada — cole no app do banco pra pagar." }); }
    catch (e) { setMsg({ ok: false, txt: "Não deu pra copiar sozinho. Selecione o número na tela e copie na mão." }); }
  };
  const [comprovante, setComprovante] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState(null);
  const alvo = comp || comps[0] || compDe(new Date());
  const folhas = folhasPg.filter((f) => f.competencia === alvo);
  const custo = useMemo(() => custoDaEquipe(folhas, regime), [folhas, regime]);
  const guiasMes = guias.filter((g) => g.competencia === alvo);
  const aPagar = guiasMes.filter((g) => g.status !== "paga");
  const rodar = async (fn, okTxt) => { setOcupado(true); setMsg(null); try { await fn(); setMsg({ ok: true, txt: okTxt }); } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); } finally { setOcupado(false); } };
  const csvContador = () => {
    const num = (v) => String(r2(+v || 0)).replace(".", ",");
    const linhas = [["Competencia", rotuloComp(alvo)], ["Regime", custo.regimeLabel], ["Pessoas", custo.pessoas],
      ["Salario bruto", num(custo.bruto)], ["INSS retido do colaborador", num(custo.inssRetido)], ["IRRF retido", num(custo.irrfRetido)],
      ["Liquido pago", num(custo.liquido)], ["FGTS 8%", num(custo.fgts)], ["INSS patronal", num(custo.inssPatronal)],
      ["RAT", num(custo.rat)], ["Terceiros", num(custo.terceiros)], ["Total de encargos", num(custo.encargos)],
      ["Provisao 13o", num(custo.decimo)], ["Provisao ferias", num(custo.ferias)], ["Provisao 1/3 de ferias", num(custo.tercoFerias)],
      ["Encargos sobre provisoes", num(custo.encargosProvisao)], ["Total provisionado", num(custo.provisoes)],
      ["Custo de caixa do mes", num(custo.custoCaixa)], ["Custo total com provisoes", num(custo.custoTotal)]];
    const gs = guiasMes.map((g) => [g.tipo, num(g.valor), g.vencimento || "", g.status, g.pagoEm || "", g.valorPago == null ? "" : num(g.valorPago)]);
    const txt = [["Resumo da folha para a contabilidade"], [], ...linhas, [], ["Guias", "Valor", "Vencimento", "Status", "Pago em", "Valor pago"], ...gs]
      .map((l) => l.join(";")).join("\r\n");
    baixarArquivo(txt, "contabilidade-" + alvo.slice(0, 7) + ".csv");
  };
  const Linha = ({ rot, val, forte, cor }) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 10, borderTop: "1px solid rgba(191,227,227,.18)", padding: "6px 0", fontSize: 13 }}>
      <span style={{ color: C.cinza }}>{rot}</span>
      <span style={{ fontWeight: forte ? 700 : 400, color: cor || C.branco, fontVariantNumeric: "tabular-nums" }}>{brl(val)}</span>
    </div>
  );
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🧾 Contabilidade · custo da equipe</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }} className="no-print">
          <select style={{ ...S.input, width: "auto", padding: "9px 12px", fontSize: 13 }} value={alvo} onChange={(e) => setComp(e.target.value)}>
            {(comps.length ? comps : [alvo]).map((c) => <option key={c} value={c}>{rotuloComp(c)}</option>)}
          </select>
          <select style={{ ...S.input, width: "auto", padding: "9px 12px", fontSize: 13 }} value={regime} onChange={(e) => setRegime(e.target.value)}>
            {Object.entries(REGIMES_EMPRESA).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          <button style={{ ...S.btnGhost, padding: "9px 14px", fontSize: 13 }} onClick={csvContador}>⬇ Resumo pro contador</button>
          <button style={{ ...S.btnGhost, padding: "9px 14px", fontSize: 13 }} onClick={() => baixarPDF(pdfPacoteContador(pacoteContador({ usuarios, folhasPg, comp: alvo, regime })), "pacote-contador-" + alvo.slice(0, 7) + ".pdf")}>📦 Pacote do contador (PDF)</button>
          <button style={{ ...S.btnGhost, padding: "9px 14px", fontSize: 13 }} onClick={() => baixarArquivo(pacoteContador({ usuarios, folhasPg, comp: alvo, regime }).csv, "pacote-contador-" + alvo.slice(0, 7) + ".csv")}>📦 Pacote do contador (planilha)</button>
          <button style={{ ...S.btnGhost, padding: "9px 14px", fontSize: 13 }} onClick={() => baixarPDF(pdfTermoREPP(termoREPP()), "termo-responsabilidade-rep-p.pdf")}>📜 Termo do REP-P (PDF para assinar)</button>
        </div>
      </div>
      {folhas.length === 0 ? (
        <p style={{ fontSize: 12.5, color: C.cinza, marginTop: 10, lineHeight: 1.6 }}>Nenhuma folha gerada nesta competência. Gere a folha em Folha de pagamento e o custo aparece aqui.</p>
      ) : (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10, marginTop: 12 }}>
            {[["Salário bruto", custo.bruto, C.branco], ["Encargos por fora", custo.encargos, C.amarelo], ["Provisões do mês", custo.provisoes, C.azul], ["Custo total", custo.custoTotal, C.dourado]].map(([rot, val, cor]) => (
              <div key={rot} style={{ background: C.vidro, border: "1px solid " + C.borda, borderRadius: 12, padding: "10px 12px" }}>
                <div style={{ fontSize: 12, color: C.cinza }}>{rot}</div>
                <div style={{ ...S.display, fontSize: 18, color: cor, fontVariantNumeric: "tabular-nums" }}>{brl(val)}</div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 14 }}>
            <div style={{ ...S.display, fontSize: 13, color: C.cinza }}>Como chega nesse número ({custo.pessoas} pessoa(s))</div>
            <Linha rot="Salário bruto da equipe" val={custo.bruto} />
            <Linha rot="INSS descontado do colaborador" val={-custo.inssRetido} />
            <Linha rot="IRRF descontado do colaborador" val={-custo.irrfRetido} />
            <Linha rot="Líquido que entra na conta deles" val={custo.liquido} forte />
            <Linha rot="FGTS 8% (empresa)" val={custo.fgts} />
            {custo.inssPatronal > 0 && <Linha rot="INSS patronal 20%" val={custo.inssPatronal} />}
            {custo.rat > 0 && <Linha rot="RAT" val={custo.rat} />}
            {custo.terceiros > 0 && <Linha rot="Terceiros (Sistema S, Salário-educação)" val={custo.terceiros} />}
            <Linha rot="Provisão de 13º (1/12)" val={custo.decimo} />
            <Linha rot="Provisão de férias (1/12)" val={custo.ferias} />
            <Linha rot="Provisão do 1/3 de férias" val={custo.tercoFerias} />
            <Linha rot="Encargos sobre as provisões" val={custo.encargosProvisao} />
            <Linha rot="Sai do caixa neste mês" val={custo.custoCaixa} forte cor={C.amarelo} />
            <Linha rot="Custo total com as provisões" val={custo.custoTotal} forte cor={C.dourado} />
          </div>
        </>
      )}
      <div style={{ marginTop: 16, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
        <div style={{ ...S.display, fontSize: 13, color: C.cinza }}>Guias de {rotuloComp(alvo)}</div>
        <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 0", lineHeight: 1.6 }}>
          O app não paga guia nem emite código de barras: a guia nasce no eSocial/DCTFWeb/Conectividade Social. Cole aqui a linha digitável, copie no banco pra pagar e volte pra registrar data, valor e comprovante.
        </p>
        {guiasMes.length === 0 ? (
          <p style={{ fontSize: 12.5, color: C.cinza, marginTop: 8 }}>Nenhuma guia gerada. Elas nascem quando a folha da competência é fechada.</p>
        ) : guiasMes.map((g) => (
          <div key={g.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "8px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
              <span><b>{g.tipo}</b> · {brl(g.valor)} · vence {fmtData(g.vencimento)}{g.pagoEm ? " · pago em " + fmtData(g.pagoEm) : ""}{g.valorPago != null ? " · valor pago " + brl(g.valorPago) : ""}</span>
              <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              {g.status === "paga" ? <span style={S.tag("#123B24", C.verde)}>PAGA</span> : <span style={S.tag("#3B2A12", C.amarelo)}>A PAGAR</span>}
                {g.comprovante && <button style={{ ...S.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => rodar(() => onAbrir(g.comprovante.path), "Comprovante aberto em outra aba.")}>Comprovante</button>}
                {g.status !== "paga" && <button style={{ ...S.btnGhost, borderColor: C.verde, color: C.verde, padding: "5px 12px", fontSize: 12 }} onClick={() => { setPagando(g.id); setPag({ pagoEm: hojeStr(), valorPago: String(g.valor), observacao: "" }); setComprovante(null); setMsg(null); }}>Registrar pagamento</button>}
              </span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 6, fontSize: 12.5 }}>
              {linhaDe === g.id ? (
                <>
                  <input style={{ ...S.input, width: 300, fontVariantNumeric: "tabular-nums" }} placeholder="Linha digitável (47 ou 48 números)" value={linhaTxt} onChange={(e) => setLinhaTxt(e.target.value)} />
                  <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={() => rodar(async () => { await onSalvarLinha(g.id, linhaTxt); setLinhaDe(null); }, "Linha digitável guardada.")}>Salvar</button>
                  <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => setLinhaDe(null)}>Cancelar</button>
                </>
              ) : g.linhaDigitavel ? (
                <>
                  <span style={{ color: C.cinza, fontVariantNumeric: "tabular-nums", wordBreak: "break-all" }}>{agruparLinhaDigitavel(g.linhaDigitavel)}</span>
                  <button style={{ ...S.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => copiarLinha(g.linhaDigitavel)}>Copiar</button>
                  <button style={{ ...S.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => { setLinhaDe(g.id); setLinhaTxt(g.linhaDigitavel); setMsg(null); }}>Trocar</button>
                </>
              ) : (
                <button style={{ ...S.btnGhost, padding: "5px 12px", fontSize: 12 }} onClick={() => { setLinhaDe(g.id); setLinhaTxt(""); setMsg(null); }}>+ Guardar a linha digitável pra pagar no banco</button>
              )}
            </div>
            {pagando === g.id && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
                <input type="date" style={{ ...S.input, width: 155 }} value={pag.pagoEm} onChange={(e) => setPag({ ...pag, pagoEm: e.target.value })} />
                <input style={{ ...S.input, width: 140 }} placeholder="Valor pago" value={pag.valorPago} onChange={(e) => setPag({ ...pag, valorPago: e.target.value })} />
                <label style={{ ...S.btnGhost, cursor: "pointer", padding: "10px 14px", fontSize: 13 }}>
                  {comprovante ? "Comprovante: " + comprovante.nome : "Anexar comprovante"}
                  <input type="file" accept="image/*,.pdf" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (!f) return; const p = validarArquivo(f); if (p) { setMsg({ ok: false, txt: p }); return; } setComprovante({ nome: f.name, file: f }); }} />
                </label>
                <input style={{ ...S.input, width: 180 }} placeholder="Observação" value={pag.observacao} onChange={(e) => setPag({ ...pag, observacao: e.target.value })} />
                <button style={{ ...S.btn, padding: "8px 14px", fontSize: 13, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={() => rodar(async () => { await onRegistrarPagamento(g.id, { ...pag, comprovante: comprovante?.file || null }); setPagando(null); }, "Pagamento registrado com data e comprovante.")}>Salvar pagamento</button>
                <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13 }} onClick={() => setPagando(null)}>Cancelar</button>
              </div>
            )}
          </div>
        ))}
        {aPagar.length > 0 && (
          <p style={{ fontSize: 12, color: C.branco, margin: "10px 0 0", lineHeight: 1.6 }}>
            {aPagar.length} guia(s) sem pagamento registrado, somando {brl(aPagar.reduce((s, g) => s + g.valor, 0))}.
          </p>
        )}
      </div>
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
      <p style={{ fontSize: 12, color: C.cinza, margin: "12px 0 0", lineHeight: 1.6 }}>
        {AVISO_FOLHA} As provisões seguem a regra geral (1/12 do bruto para o 13º, 1/12 para férias e 1/36 para o terço) e servem pra você saber quanto guardar — o lançamento contábil é feito pela contabilidade.
      </p>
    </div>
  );
}
function CardHoleriteItem({ f, user, onAssinarFolha, compras = [], vtCustoMensal = 0 }) {
  const detalheCompras = f.compras > 0 ? comprasDoMes(compras, f.userId, f.competencia) : [];
  const [etapaAssinatura, setEtapaAssinatura] = useState(null); // null | "aguardando_arquivo"
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState(null);
  const [sucesso, setSucesso] = useState(null);

  const iniciarAssinaturaGovBr = async () => {
    if (f.status !== "fechada") { setErro("O contracheque fica pronto para assinar depois que a folha do mês é fechada."); return; }
    setEtapaAssinatura("aguardando_arquivo");
    setErro(null);
    setSucesso(null);
    try {
      const conteudoPdf = pdfArquivo([pdfReciboFolha(f, user, f.competencia)]);
      const compStr = f.competencia.slice(0, 7);
      const primeiro = user?.nome ? user.nome.split(" ")[0].toLowerCase() : "colaborador";
      const nomeArquivo = `contracheque-${primeiro}-${compStr}.pdf`;
      const bytes = new Uint8Array(conteudoPdf.length);
      for (let i = 0; i < conteudoPdf.length; i++) bytes[i] = conteudoPdf.charCodeAt(i) & 255;
      const blob = new Blob([bytes], { type: "application/pdf" });
      const arquivoPdf = new File([blob], nomeArquivo, { type: "application/pdf" });

      let compartilhou = false;
      if (typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({ files: [arquivoPdf] })) {
        try {
          await navigator.share({
            files: [arquivoPdf],
            title: `Contracheque ${compStr} — ${user.nome}`,
            text: "Contracheque para assinar no gov.br",
          });
          compartilhou = true;
        } catch (eShare) {
          if (eShare.name !== "AbortError") {
            console.warn("[share contracheque]", eShare);
          }
        }
      }
      if (!compartilhou) {
        baixarPDF(conteudoPdf, nomeArquivo);
      }
      if (typeof window !== "undefined") {
        window.open("https://assinador.iti.gov.br", "_blank", "noopener,noreferrer");
      }
    } catch (e) {
      setErro(mensagemAmigavel(e, "ao gerar o contracheque"));
    }
  };

  const receberArquivoAssinado = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      setErro("O arquivo precisa ser um documento em PDF.");
      return;
    }
    setCarregando(true);
    setErro(null);
    try {
      const hash = await sha256Arquivo(file);
      await onAssinarFolha(f.id, file, hash);
      setSucesso("Contracheque assinado pelo gov.br enviado com sucesso!");
      setEtapaAssinatura(null);
    } catch (err) {
      setErro(mensagemAmigavel(err, "ao enviar o contracheque"));
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
        <div style={{ ...S.display, fontSize: 16, color: C.branco }}>{EMPRESA.nome} · competência {f.competencia.slice(0, 7)}</div>
        <span style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          {f.status === "fechada" ? <span style={S.tag("#123B24", C.verde)}>FECHADA</span> : <span style={S.tag("#3A2A08", C.amarelo)}>RASCUNHO — sujeito a ajustes</span>}
          {f.assinadoEm ? <span style={S.tag("#123B24", C.verde)}>ASSINADO PELO GOV.BR</span> : <span style={S.tag("#3A2A08", C.amarelo)}>ASSINATURA PENDENTE</span>}
        </span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginTop: 14,
        background: "rgba(255,255,255,0.03)", border: "1px solid " + C.borda, borderRadius: 14, padding: "14px 16px" }}>
        <span style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.08em", color: C.cinza }}>LÍQUIDO A RECEBER</span>
        <b style={{ ...S.display, fontSize: 32, color: C.verde, lineHeight: 1 }}>{brl(f.liquido)}</b>
      </div>
      <div className="no-print" style={{ marginTop: 12 }}>
        <GavetaPonto id="pagamento-composicao" titulo="Composição e descontos" rotulo="Ver composição e descontos"
          descricao="Salário, faltas, INSS, IRRF, vale-transporte e compras">
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, marginTop: 10 }}>
        <tbody>
          {[["Salário bruto", f.salario, C.branco],
            [`Desconto faltas (${f.diasFaltas} dia(s) + DSR)`, -f.faltas],
            [`Desconto atrasos (${f.horasAtraso}h)`, -f.atrasos],
            ["INSS", -f.inss], ["IRRF", -f.irrf], ["Vale-transporte", -f.vt], ["Adiantamento", -f.adiantamento],
            ["Compras na empresa", -(f.compras || 0)]]
            .filter(([, v]) => v !== 0)
            .map(([l, v, cor]) => (
              <tr key={l} style={{ borderTop: "1px solid rgba(191,227,227,.18)" }}>
                <td style={{ padding: 6 }}>{l}</td>
                <td style={{ padding: 6, textAlign: "right", color: cor || (v < 0 ? C.vermelho : C.branco) }}>{brl(v)}</td>
              </tr>
            ))}
          <tr style={{ borderTop: "2px solid rgba(191,227,227,.30)", fontWeight: 700 }}>
            <td style={{ padding: 6 }}>LÍQUIDO A RECEBER</td>
            <td style={{ padding: 6, textAlign: "right", color: C.verde, fontSize: 16 }}>{brl(f.liquido)}</td>
          </tr>
        </tbody>
      </table>
          <button className="pr-gaveta-acao" style={{ ...S.btnGhost, minHeight: 56, width: "100%", marginTop: 14, fontSize: 15 }} onClick={() => window.print()}>🖨 Imprimir contracheque</button>
        </GavetaPonto>
      </div>
      <CenaEtapa4 id="pagamento" eyebrow="Seu pagamento em camadas" titulo="Bruto, descontos, líquido"
        cena={cenaPagamentoPonto(f)} />
      {(f.vt > 0 || detalheCompras.length > 0) && (
      <div className="no-print" style={{ marginTop: 10 }}>
        <GavetaPonto id="pagamento-detalhes" titulo="Detalhes dos descontos" rotulo="Ver detalhes dos descontos"
          descricao="Vale-transporte e compras deste mês">
      {f.vt > 0 && (() => {
        const dv = dividirVT({ salarioBase: f.salario, custoMensal: Math.max(vtCustoMensal, f.vt) });
        return <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0", lineHeight: 1.6 }}>🚌 Vale-transporte: você paga até 6% do salário ({brl(f.vt)} neste mês){dv.custoEmpresa > 0 ? `; a empresa paga o restante (${brl(dv.custoEmpresa)}).` : "."}</p>;
      })()}
      {detalheCompras.length > 0 && (
        <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0", lineHeight: 1.6 }}>
          Compras descontadas neste mês: {detalheCompras.map((d) => `${d.compra.descricao} (parcela ${d.n}/${d.de}, ${brl(d.valor)})`).join(" · ")}
        </p>
      )}
        </GavetaPonto>
      </div>
      )}
      {f.assinadoEm ? (
        <div style={{ marginTop: 14, background: "#10281E", border: "1px solid #1E5035", borderRadius: 12, padding: 14, textAlign: "left" }}>
          <div style={{ color: C.verde, fontWeight: 700, fontSize: 14 }}>
            ✔ Assinado pelo gov.br em {fmtDataHora(f.assinadoEm)}
          </div>
          {f.assinaturaSha256 && (
            <div style={{ fontSize: 12, color: C.cinza, marginTop: 4, wordBreak: "break-all" }}>
              Resumo criptográfico (SHA-256): <span style={{ color: C.branco, fontFamily: "monospace" }}>{f.assinaturaSha256}</span>
            </div>
          )}
          <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
            <a href="https://validar.iti.gov.br" target="_blank" rel="noopener noreferrer" style={{ ...S.btnGhost, fontSize: 12, padding: "7px 12px", textDecoration: "none", color: C.branco, display: "inline-flex", alignItems: "center", gap: 4 }}>
              🔗 Conferir assinatura
            </a>
            <button style={{ ...S.btnGhost, fontSize: 12, padding: "7px 12px" }} onClick={() => setEtapaAssinatura("aguardando_arquivo")}>
              Substituir arquivo assinado
            </button>
          </div>
        </div>
      ) : (
        <div style={{ marginTop: 14 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <button style={{ ...S.btn, fontSize: 13, padding: "10px 18px" }} onClick={iniciarAssinaturaGovBr}>
              ✍ Assinar pelo gov.br
            </button>
            <a href="https://validar.iti.gov.br" target="_blank" rel="noopener noreferrer" style={{ ...S.btnGhost, fontSize: 12, padding: "9px 14px", textDecoration: "none", color: C.branco, display: "inline-flex", alignItems: "center", gap: 4 }}>
              🔗 Conferir assinatura
            </a>
          </div>
        </div>
      )}

      {etapaAssinatura === "aguardando_arquivo" && (
        <div style={{ marginTop: 12, background: C.grafite, border: "1px solid " + C.bordaForte, borderRadius: 12, padding: 14, textAlign: "left" }}>
          <div style={{ ...S.display, fontSize: 13, color: C.branco }}>Passo a passo para assinar no gov.br</div>
          <ol style={{ fontSize: 13, color: C.branco, margin: "8px 0 12px", paddingLeft: 20, lineHeight: 1.7 }}>
            <li>Entre com sua conta gov.br</li>
            <li>Escolha o arquivo baixado</li>
            <li>Assine</li>
            <li>Volte aqui e envie o arquivo assinado</li>
          </ol>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <label style={{ ...S.btn, padding: "9px 16px", fontSize: 13, cursor: "pointer", display: "inline-block" }}>
              {carregando ? "⏳ Gravando arquivo…" : "📤 Enviar contracheque assinado"}
              <input type="file" accept="application/pdf,.pdf" style={{ display: "none" }} disabled={carregando} onChange={receberArquivoAssinado} />
            </label>
            <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 12 }} onClick={() => setEtapaAssinatura(null)}>Cancelar</button>
          </div>
          {erro && <p style={{ fontSize: 12, color: C.vermelho, marginTop: 8 }}>{erro}</p>}
        </div>
      )}
      {erro && etapaAssinatura !== "aguardando_arquivo" && <p style={{ fontSize: 12, color: C.vermelho, marginTop: 8 }}>{erro}</p>}
      {sucesso && <p style={{ fontSize: 12, color: C.verde, marginTop: 8 }}>{sucesso}</p>}

      <p style={{ fontSize: 12, color: C.cinza, marginTop: 10 }}>{EMPRESA.nome} · CNPJ {EMPRESA.cnpj} · {EMPRESA.endereco}</p>
    </div>
  );
}

function TelaHolerite({ user, folhasPg, adiantamentos, onAssinarFolha, compras = [], vtCustoMensal = 0 }) {
  const minhas = [...folhasPg].sort((a, b) => b.competencia.localeCompare(a.competencia));
  const proximas = compras.filter(compraDescontavel).flatMap((c) => parcelasDaCompra(c).filter((p) => !folhasPg.some((f) => f.status === "fechada" && f.competencia.slice(0, 7) === p.comp.slice(0, 7))).map((p) => ({ c, p })));
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Holerite</h1>
      <p style={{ fontSize: 12, color: C.cinza, marginTop: 6 }}>{AVISO_FOLHA}</p>
      {minhas.length === 0 && <div style={{ ...S.card, marginTop: 14, fontSize: 13, color: C.cinza }}>Nenhuma folha gerada ainda. O gestor gera a folha no fim de cada mês.</div>}
      {minhas.map(f => (
        <CardHoleriteItem key={f.id} f={f} user={user} onAssinarFolha={onAssinarFolha} compras={compras} vtCustoMensal={vtCustoMensal} />
      ))}
      {adiantamentos.some(a => a.status === "pendente") && (
        <div style={{ ...S.card, marginTop: 14, fontSize: 13 }}>
          <b>Adiantamentos pendentes:</b> {adiantamentos.filter(a => a.status === "pendente").map(a => `${brl(a.valor)} (desconto em ${a.competenciaDesconto.slice(0, 7)})`).join(" · ")}
        </div>
      )}
      {proximas.length > 0 && (
        <div style={{ ...S.card, marginTop: 14, fontSize: 13, lineHeight: 1.7 }}>
          <b>Compras que ainda vão descontar:</b>
          {proximas.map(({ c, p }) => <div key={c.id + p.n}>{rotuloComp(p.comp)} · {c.descricao} · parcela {p.n}/{p.de} · {brl(p.valor)}</div>)}
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   COMPRAS NA EMPRESA — o colaborador anota o que comprou, escolhe 1x, 2x ou 3x
   e o desconto aparece no holerite dos meses seguintes. Texto curto e botoes
   grandes de proposito: e uma tela que se usa em pe, no balcao, pelo celular.
   ═══════════════════════════════════════════════════════════════ */
const parcelaJaDescontada = (folhasPg, userId, comp) => folhasPg.some((f) => f.userId === userId && f.status === "fechada" && f.competencia.slice(0, 7) === comp.slice(0, 7));

function ListaParcelasCompra({ c, folhasPg }) {
  return (
    <div style={{ marginTop: 8, fontSize: 13, lineHeight: 1.8 }}>
      {parcelasDaCompra(c).map((p) => {
        const feita = parcelaJaDescontada(folhasPg, c.userId, p.comp);
        const vale = compraDescontavel(c);
        return (
          <div key={p.n} style={{ display: "flex", justifyContent: "space-between", gap: 10, borderTop: "1px solid rgba(191,227,227,.18)", padding: "4px 0", opacity: c.status === "recusada" || c.status === "cancelada" ? 0.55 : 1 }}>
            <span>{p.n}ª parcela · {rotuloComp(p.comp)}</span>
            <span><b>{brl(p.valor)}</b> {feita && vale ? <span style={{ color: C.verde }}>✓ descontada</span> : <span style={{ color: C.cinza }}>{vale ? "vai descontar" : ""}</span>}</span>
          </div>
        );
      })}
    </div>
  );
}

function FormCompra({ usuarios, gestor, meuId, onRegistrar }) {
  const vazio = { userId: "", descricao: "", valor: "", data: hojeStr(), parcelas: 1, primeiraComp: "", autorizo: false, aprovar: true };
  const [f, setF] = useState(vazio);
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const valor = numeroValido(f.valor, { min: 0.01, max: 100000 });
  const primeira = f.primeiraComp ? f.primeiraComp + "-01" : (dataValida(f.data) ? primeiraCompDaCompra(f.data) : "");
  const paraOutro = !!(gestor && f.userId && f.userId !== meuId);
  const enviar = async () => {
    if (ocupado) return;
    setOcupado(true); setMsg(null);
    try {
      if (gestor && !f.userId) throw new Error("Escolha quem comprou.");
      await onRegistrar({ ...f, primeiraComp: f.primeiraComp ? f.primeiraComp + "-01" : "", parcelas: Number(f.parcelas) });
      setF({ ...vazio, userId: f.userId });
      setMsg({ ok: true, txt: gestor ? "Compra anotada." : "Pronto! Mandamos para o gestor aprovar." });
    } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); }
    finally { setOcupado(false); }
  };
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 16, color: C.branco }}>Anotar uma compra</div>
      {gestor && (
        <label style={{ display: "block", marginTop: 12, fontSize: 13 }}>Quem comprou?
          <select style={{ ...S.input, marginTop: 4 }} value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value })}>
            <option value="">Escolha…</option>
            {usuarios.filter((u) => u.ativo !== false).map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
        </label>
      )}
      <label style={{ display: "block", marginTop: 12, fontSize: 13 }}>O que comprou?
        <input style={{ ...S.input, marginTop: 4 }} maxLength={120} placeholder="Ex.: caixa de som JBL" value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} />
      </label>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
        <label style={{ flex: "1 1 140px", fontSize: 13 }}>Valor total (R$)
          <input type="number" inputMode="decimal" min="0" step="0.01" style={{ ...S.input, marginTop: 4 }} value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value })} />
        </label>
        <label style={{ flex: "1 1 140px", fontSize: 13 }}>Dia da compra
          <input type="date" style={{ ...S.input, marginTop: 4 }} value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} />
        </label>
      </div>
      <div style={{ marginTop: 12, fontSize: 13 }}>Em quantas vezes?</div>
      <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
        {[1, 2, 3].map((n) => (
          <button key={n} type="button" aria-pressed={+f.parcelas === n} onClick={() => setF({ ...f, parcelas: n })}
            style={{ ...(+f.parcelas === n ? S.btn : S.btnGhost), flex: 1, minHeight: 58, fontSize: 16, padding: "8px 4px" }}>
            {n}x{valor ? <div style={{ fontSize: 12, fontWeight: 600 }}>{brl(parcelasDaCompra({ valor, parcelas: n, primeiraComp: primeira || "2000-01-01" })[0].valor)}</div> : null}
          </button>
        ))}
      </div>
      <p style={{ fontSize: 12.5, color: C.cinza, margin: "10px 0 0" }}>
        {primeira ? <>O primeiro desconto vem no holerite de <b style={{ color: C.branco }}>{rotuloComp(primeira)}</b>.</> : "Escolha o dia da compra."}
      </p>
      {gestor && (
        <label style={{ display: "block", marginTop: 10, fontSize: 13 }}>Mês do primeiro desconto (opcional)
          <input type="month" style={{ ...S.input, marginTop: 4 }} value={f.primeiraComp} onChange={(e) => setF({ ...f, primeiraComp: e.target.value })} />
        </label>
      )}
      {!paraOutro && (
        <label style={{ display: "flex", gap: 10, alignItems: "flex-start", marginTop: 14, fontSize: 13.5, lineHeight: 1.5 }}>
          <input type="checkbox" checked={f.autorizo} onChange={(e) => setF({ ...f, autorizo: e.target.checked })} style={{ marginTop: 2, flexShrink: 0 }} />
          <span>Eu autorizo descontar essa compra no meu holerite, nas parcelas acima.</span>
        </label>
      )}
      {paraOutro && <p style={{ fontSize: 12.5, color: C.cinza, margin: "10px 0 0" }}>A pessoa vai precisar confirmar no app que autoriza. Só depois disso o desconto entra na folha.</p>}
      {gestor && (
        <label style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 12, fontSize: 13.5 }}>
          <input type="checkbox" checked={f.aprovar} onChange={(e) => setF({ ...f, aprovar: e.target.checked })} />
          <span>Já aprovar</span>
        </label>
      )}
      <button style={{ ...S.btn, width: "100%", marginTop: 16, minHeight: 56, fontSize: 17, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={enviar}>
        {ocupado ? "Enviando…" : gestor ? "Anotar compra" : "Enviar para o gestor"}
      </button>
      {msg && <p style={{ fontSize: 13.5, color: msg.ok ? C.verde : C.vermelho, margin: "10px 0 0" }}>{msg.txt}</p>}
    </div>
  );
}

function CartaoCompra({ c, nome, folhasPg, podeCancelar, onCancelar, onAceitar, children }) {
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const rodar = async (fn) => { if (ocupado) return; setOcupado(true); setMsg(null); try { await fn(); } catch (e) { setMsg(mensagemAmigavel(e)); } finally { setOcupado(false); } };
  const cor = { pendente: [C.amarelo, "#111"], aprovada: [C.verde, C.preto], recusada: [C.vermelho, C.preto], cancelada: [C.cinza, C.preto] }[c.status] || [C.cinza, C.preto];
  const faltaAceite = (c.status === "pendente" || c.status === "aprovada") && !c.aceiteEm;
  return (
    <div style={{ ...S.card, marginTop: 12, padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <b style={{ fontSize: 15 }}>{c.descricao}</b>
        <span style={S.tag(cor[0], cor[1])}>{COMPRA_STATUS[c.status] || c.status}</span>
      </div>
      <div style={{ fontSize: 13, color: C.cinza, marginTop: 4 }}>
        {nome ? nome + " · " : ""}{fmtData(c.data + "T12:00:00")} · {brl(c.valor)} · {textoParcelas(c)}
      </div>
      <ListaParcelasCompra c={c} folhasPg={folhasPg} />
      {c.status === "recusada" && c.resposta && <p style={{ fontSize: 13, color: C.vermelho, margin: "8px 0 0" }}>Motivo: {c.resposta}</p>}
      {faltaAceite && onAceitar && (
        <div style={{ marginTop: 10, background: "#3A2A08", border: "1px solid " + C.amarelo, borderRadius: 12, padding: 12, fontSize: 13.5, lineHeight: 1.5 }}>
          O gestor anotou essa compra no seu nome. Você autoriza descontar no holerite?
          <button style={{ ...S.btn, width: "100%", marginTop: 10, minHeight: 52 }} disabled={ocupado} onClick={() => rodar(() => onAceitar(c.id))}>Sim, autorizo o desconto</button>
        </div>
      )}
      {faltaAceite && !onAceitar && c.status === "aprovada" && <p style={{ fontSize: 12.5, color: C.branco, margin: "8px 0 0" }}>Só desconta depois que {nome || "a pessoa"} confirmar no app que autoriza.</p>}
      {children}
      {podeCancelar && onCancelar && (
        <button style={{ ...S.btnGhost, borderColor: C.vermelho, color: C.vermelho, marginTop: 10, width: "100%" }} disabled={ocupado} onClick={() => rodar(() => onCancelar(c.id))}>Cancelar compra</button>
      )}
      {msg && <p style={{ fontSize: 13, color: C.vermelho, margin: "8px 0 0" }}>{msg}</p>}
    </div>
  );
}

function TelaCompras({ user, compras, folhasPg, noBanco, demo, onRegistrar, onAceitar, onCancelar }) {
  const minhas = compras.filter((c) => c.userId === user.id);
  const ligado = noBanco || demo;
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Minhas compras</h1>
      <p style={{ fontSize: 14, color: C.cinza, marginTop: 6, lineHeight: 1.6 }}>Comprou algo na loja? Anote aqui e escolha em até 3 vezes. O desconto vem no holerite dos meses seguintes.</p>
      {!ligado ? (
        <div style={{ ...S.card, marginTop: 14, fontSize: 14, color: C.branco }}>Essa tela ainda não foi ligada. Peça para o gestor ativar.</div>
      ) : (
        <FormCompra usuarios={[]} gestor={false} onRegistrar={(d) => onRegistrar({ ...d, userId: user.id })} />
      )}
      {minhas.length === 0 && ligado && <p style={{ fontSize: 13.5, color: C.cinza, marginTop: 16 }}>Você ainda não anotou nenhuma compra.</p>}
      {minhas.map((c) => (
        <CartaoCompra key={c.id} c={c} folhasPg={folhasPg} podeCancelar={c.status === "pendente"} onCancelar={onCancelar} onAceitar={onAceitar} />
      ))}
    </div>
  );
}

/* Painel do gestor: pedidos esperando e todas as compras. */
function SecaoCompras({ usuarios, compras, folhasPg, noBanco, demo, meuId, onRegistrar, onDecidir, onCancelar }) {
  const nome = (id) => usuarios.find((u) => u.id === id)?.nome || "colaborador";
  const [recusando, setRecusando] = useState(null);
  const [motivo, setMotivo] = useState("");
  const [meses, setMeses] = useState({});
  const [msg, setMsg] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const pendentes = compras.filter((c) => c.status === "pendente");
  const outras = compras.filter((c) => c.status !== "pendente");
  const rodar = async (fn, ok) => { if (ocupado) return; setOcupado(true); setMsg(null); try { await fn(); setMsg({ ok: true, txt: ok }); } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); } finally { setOcupado(false); } };
  const ligado = noBanco || demo;
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>🛍 Compras dos colaboradores{pendentes.length ? ` · ${pendentes.length} esperando` : ""}</div>
      <p style={{ fontSize: 13, color: C.cinza, margin: "6px 0 0", lineHeight: 1.6 }}>Cada parcela entra sozinha na folha do mês certo. Só desconta se você aprovou e a pessoa autorizou.</p>
      {!ligado && <p style={{ fontSize: 13.5, color: C.branco, marginTop: 10 }}>Ainda não está ligado: rode o SQL das compras (Diagnóstico do sistema → Copiar SQL).</p>}
      {msg && <p style={{ fontSize: 13.5, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
      {pendentes.map((c) => (
        <CartaoCompra key={c.id} c={c} nome={nome(c.userId)} folhasPg={folhasPg} podeCancelar onCancelar={onCancelar}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "flex-end", marginTop: 12 }}>
            <label style={{ flex: "1 1 150px", fontSize: 12.5 }}>1º desconto em
              <input type="month" style={{ ...S.input, marginTop: 4 }} value={meses[c.id] ?? c.primeiraComp.slice(0, 7)} onChange={(e) => setMeses({ ...meses, [c.id]: e.target.value })} />
            </label>
            <button style={{ ...S.btn, flex: "1 1 120px", minHeight: 52 }} disabled={ocupado} onClick={() => rodar(() => onDecidir(c.id, true, "", (meses[c.id] ?? c.primeiraComp.slice(0, 7)) + "-01"), "Compra aprovada.")}>Aprovar</button>
            <button style={{ ...S.btnGhost, flex: "1 1 120px", minHeight: 52 }} disabled={ocupado} onClick={() => { setRecusando(recusando === c.id ? null : c.id); setMotivo(""); }}>Recusar</button>
          </div>
          {recusando === c.id && (
            <div style={{ marginTop: 10 }}>
              <input style={S.input} placeholder="Por que está recusando? (uma linha)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
              <button style={{ ...S.btn, width: "100%", marginTop: 8 }} disabled={ocupado} onClick={() => rodar(async () => { await onDecidir(c.id, false, motivo); setRecusando(null); }, "Compra recusada.")}>Confirmar recusa</button>
            </div>
          )}
        </CartaoCompra>
      ))}
      <FormCompra usuarios={usuarios} gestor meuId={meuId} onRegistrar={onRegistrar} />
      {outras.length > 0 && <div style={{ ...S.display, fontSize: 13, color: C.cinza, marginTop: 18 }}>Compras anotadas</div>}
      {outras.slice(0, 20).map((c) => (
        <CartaoCompra key={c.id} c={c} nome={nome(c.userId)} folhasPg={folhasPg} podeCancelar={c.status === "aprovada"} onCancelar={onCancelar} />
      ))}
    </div>
  );
}

/* Painel do gestor: trilha de aceites. Mostra quem aceitou o codigo de conduta na
   versao vigente e quem conferiu (ou contestou) o espelho do mes fechado. As
   divergencias abertas aparecem em destaque porque exigem analise. */
/* ═══════════════════════════════════════════════════════════════
   AGENDA DO RH — só o gestor vê
   Junta num só lugar os prazos que costumam passar batido: exame
   admissional/periódico, férias dentro do período concessivo, aviso de
   férias e o limite do contrato de experiência. É só leitura e cálculo —
   nada é gravado e nada bloqueia o app.
   ═══════════════════════════════════════════════════════════════ */
/* eSocial: e la que a carteira digital e assinada (S-2200) e recebe baixa (S-2299).
   O app nao transmite nada - ele mostra o que esta em aberto, o prazo de cada evento
   e monta o checklist pra mandar pra contabilidade. */
function SecaoESocial({ usuarios = [], rescisoes = [], atestados = [], folhasPg = [] }) {
  const [tudo, setTudo] = useState(false);
  const [msg, setMsg] = useState(null);
  const itens = useMemo(() => eventosESocial({ usuarios, rescisoes, atestados, folhasPg, hoje: new Date() }), [usuarios, rescisoes, atestados, folhasPg]);
  const atrasados = itens.filter((i) => i.atrasado).length;
  const mostrados = tudo ? itens : itens.slice(0, 8);
  const baixar = () => {
    const limpo = (v) => String(v == null ? "" : v).replace(/;/g, ",");
    const linhas = itens.map((i) => [i.codigo, i.nome, i.quem, i.detalhe, fmtData(i.prazo), i.atrasado ? "ATRASADO" : prazoEmPalavras(i.dias)].map(limpo));
    const txt = [["Checklist do eSocial - Ponto Renovar"], [], ["Evento", "O que e", "Quem", "Detalhe", "Prazo", "Situacao"], ...linhas]
      .map((l) => l.join(";")).join("\r\n");
    baixarArquivo(txt, "esocial-checklist.csv");
    setMsg("Checklist baixado. Mande pra contabilidade junto do resumo da folha.");
  };
  return (
    <div style={{ ...S.card, marginTop: 14, borderLeft: "4px solid " + (atrasados ? C.vermelho : C.verde) }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>📨 eSocial · carteira assinada e baixa</div>
        <button style={{ ...S.btnGhost, fontSize: 12, padding: "8px 14px" }} onClick={baixar}>⬇ Checklist do eSocial</button>
      </div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        A carteira é assinada quando o evento S-2200 é transmitido, e a baixa acontece com o S-2299. Quem transmite é a contabilidade (ou você, no portal do eSocial) — o app não envia nada, ele só vigia os prazos pra nada vencer.
      </p>
      {itens.length === 0 ? (
        <p style={{ fontSize: 12.5, color: C.cinza }}>Nenhum evento em aberto pelo que está cadastrado: sem admissão recente, sem desligamento e sem folha fechada esperando envio.</p>
      ) : mostrados.map((it, i) => (
        <div key={i} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "8px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}><span style={S.tag("#0a2427", C.azul)}>{it.codigo}</span> {it.quem}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: it.atrasado ? C.vermelho : it.dias <= 10 ? C.amarelo : C.cinza }}>{fmtData(it.prazo)} · {prazoEmPalavras(it.dias)}</div>
          </div>
          <div style={{ fontSize: 12.5, color: C.branco, marginTop: 3, lineHeight: 1.5 }}>{it.nome}</div>
          {it.detalhe && <div style={{ fontSize: 12, color: C.cinza, marginTop: 2 }}>{it.detalhe}</div>}
          <div style={{ fontSize: 12, color: C.cinza, marginTop: 2, lineHeight: 1.5 }}>{it.base}</div>
        </div>
      ))}
      {itens.length > 8 && (
        <button style={{ ...S.btnGhost, fontSize: 12, padding: "8px 14px", marginTop: 10 }} onClick={() => setTudo(!tudo)}>
          {tudo ? "Mostrar só os 8 primeiros" : "Ver todos os " + itens.length + " eventos"}
        </button>
      )}
      {msg && <p style={{ fontSize: 12, color: C.verde, margin: "10px 0 0" }}>{msg}</p>}
      <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.6 }}>
        Prazos pela regra geral: S-2200 até o dia anterior ao início do trabalho, S-2299 em até 10 dias corridos do desligamento, S-2230 e S-1200/S-1210 até o dia 15 do mês seguinte. Confirme com a contabilidade — ela é quem transmite e responde pelos eventos.
      </p>
    </div>
  );
}

function SecaoAgendaRH({ usuarios, exames, ferias }) {
  const [tudo, setTudo] = useState(false);
  const itens = useMemo(() => agendaRH({ usuarios, exames, ferias, hoje: new Date() }), [usuarios, exames, ferias]);
  const atrasados = itens.filter((i) => i.atrasado).length;
  const perto = itens.filter((i) => !i.atrasado && i.dias <= 30).length;
  const cor = { atrasado: C.vermelho, perto: C.amarelo, tranquilo: C.cinza };
  const mostrados = tudo ? itens : itens.slice(0, 8);
  return (
    <div style={{ ...S.card, marginTop: 14, borderLeft: "4px solid " + (atrasados ? C.vermelho : perto ? C.amarelo : C.verde) }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>📅 Agenda do RH · próximos {AGENDA_JANELA_DIAS} dias</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        {itens.length === 0
          ? "Nada vencendo por aqui: exames, férias e contratos estão em dia pelo que está cadastrado."
          : (atrasados ? atrasados + " item(ns) já no vermelho" : "nada atrasado") + " · " + perto + " vencendo em até 30 dias · " + itens.length + " no total. O cálculo usa o que está cadastrado no app — se um exame ou férias antiga não foi lançada aqui, ela aparece como pendente."}
      </p>
      {mostrados.map((it, i) => (
        <div key={i} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "8px 0" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <div style={{ fontWeight: 700, fontSize: 13 }}>{it.quem}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: cor[urgenciaAgenda(it)] }}>{fmtData(it.data)} · {prazoEmPalavras(it.dias)}</div>
          </div>
          <div style={{ fontSize: 12.5, color: C.branco, marginTop: 3, lineHeight: 1.5 }}>{it.titulo}</div>
          {it.detalhe && <div style={{ fontSize: 12, color: C.cinza, marginTop: 2 }}>{it.detalhe}</div>}
          <div style={{ fontSize: 12, color: C.cinza, marginTop: 2, lineHeight: 1.5 }}>{it.base}</div>
        </div>
      ))}
      {itens.length > 8 && (
        <button style={{ ...S.btnGhost, fontSize: 12, padding: "8px 14px", marginTop: 10 }} onClick={() => setTudo(!tudo)}>
          {tudo ? "Mostrar só os 8 primeiros" : "Ver todos os " + itens.length + " itens"}
        </button>
      )}
      <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.6 }}>
        Prazos calculados por data: a periodicidade do exame vem do PCMSO da empresa (NR-7) e o contrato de experiência só existe se foi assinado assim. Confira com a contabilidade e com o médico do trabalho antes de agir — o app não substitui esses profissionais.
      </p>
    </div>
  );
}

function SecaoConformidade({ usuarios, registros }) {
  const equipe = usuarios.filter((u) => u.papel !== "gestor");
  const comps = Array.from(new Set(registros.map((r) => compDe(new Date(r.ts))))).sort().reverse().slice(0, 6);
  const [comp, setComp] = useState(comps[0] || compAtual());
  const porUsuario = equipe
    .map((u) => ({ u, itens: alertasConformidade(u.id, registros).filter((a) => mesmaComp(a.data, comp)) }))
    .filter((x) => x.itens.length > 0);
  const total = porUsuario.reduce((s, x) => s + x.itens.length, 0);
  const avisosLei = avisosLeiJornada(hojeStr());
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      {avisosLei.map((a) => (
        <div key={a.desde} role="alert" style={{ border: "1px solid " + C.amarelo, borderRadius: 12, padding: "10px 12px", marginBottom: 12, fontSize: 12.5, lineHeight: 1.6 }}>
          <b style={{ color: C.branco }}>{a.jaVale ? "Lei em vigor desde " : "Lei muda em "}{fmtData(a.desde)}</b> ({a.base}): {a.problemas.join("; ")}.
          <span style={{ color: C.cinza }}> O app não troca o horário sozinho: escolha o novo horário e peça a atualização do app.</span>
        </div>
      ))}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div style={{ ...S.display, fontSize: 15, color: C.branco }}>⚠ Conformidade da jornada</div>
        <select style={{ ...S.input, width: "auto", padding: "6px 10px", fontSize: 13 }} value={comp} onChange={(e) => setComp(e.target.value)}>
          {(comps.length ? comps : [comp]).map((c) => (<option key={c} value={c}>{rotuloComp(c)}</option>))}
        </select>
      </div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        {total === 0
          ? "Nenhum ponto de atenção nas marcações de " + rotuloComp(comp) + "."
          : total + " ponto(s) de atenção em " + rotuloComp(comp) + ", em " + porUsuario.length + " colaborador(es). Leitura das marcações à luz da CLT: serve pra corrigir escala e acertar o pagamento das extras, não bloqueia nada nem substitui o jurídico."}
      </p>
      {porUsuario.map(({ u, itens }) => (
        <div key={u.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "8px 0" }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>{u.nome} · {itens.length} ocorrência(s)</div>
          {itens.map((a, i) => (
            <div key={i} style={{ fontSize: 12, color: a.tipo === "marcacao" ? C.cinza : C.amarelo, marginTop: 4, lineHeight: 1.5 }}>
              {a.dia} — {a.texto} <span style={{ color: C.cinza }}>({a.base})</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
/* ===============================================================
   DIAGNÓSTICO DO SISTEMA — só o gestor vê
   Confere se o app está completo: banco no ar, tabelas opcionais criadas,
   biometria e GPS do aparelho, atalho instalado, modo sem internet e
   batidas ainda na fila. Tudo aqui é LEITURA — nada é alterado por aqui.
   =============================================================== */
const TABELAS_OPCIONAIS = [
  { nome: "consentimentos_imagem", para: "termo de imagem e CFTV" },
  { nome: "aceites", para: "aceite do código de conduta e do espelho" },
  { nome: "candidatos", para: "recrutamento e currículos" },
  { nome: "documentos_rh", para: "documentos do colaborador" },
  { nome: "combinados", para: "combinados das reunioes do time" },
  { nome: "config_time", para: "endereços das salas de videochamada" },
  { nome: "conquistas", para: "mural de conquistas do time" },
  { nome: "elogios", para: "circulo de elogios e gratidao" },
  { nome: "motivadores", para: "o que motiva cada colaborador" },
  { nome: "anjo_rodada", para: "rodadas da dinamica do anjo" },
  { nome: "anjo_par", para: "pares sorteados do anjo" },
  { nome: "atas", para: "atas automaticas das reunioes" },
  { nome: "respostas", para: "as tres perguntas do planejamento" },
  { nome: "presenca_chamada", para: "quem esta na sala da reuniao agora" },
  { nome: "ajustes_ponto", para: "pedidos de correcao de marcacao" },
  { nome: "compras_colaborador", para: "compras do colaborador (desconto em folha)" },
  { nome: "colaborador_cadastro", para: "cadastro completo do colaborador (ficha, desligamento)" },
  { nome: "salario_historico", para: "historico de salario" },
  { nome: "vale_transporte_linhas", para: "linhas de onibus do vale-transporte" },
  { nome: "dependentes", para: "dependentes (salario-familia e IRRF)" },
  { nome: "esocial_registros", para: "pendencias da carteira digital (eSocial)" },
];

/* SQL das tabelas opcionais. O gestor copia daqui e roda no SQL Editor do
   Supabase — o app nunca cria tabela nem política sozinho. */
const SQL_TABELAS_OPCIONAIS = `-- Ponto Renovar · tabelas opcionais (rode uma vez no SQL Editor do Supabase)
-- Sem elas o app funciona, mas termo de imagem e aceites não ficam gravados.

create table if not exists public.consentimentos_imagem (
  usuario_id uuid primary key references public.usuarios (id) on delete cascade,
  cftv_ciente boolean not null default false,
  imagem_autorizada boolean not null default false,
  atualizado_em timestamptz not null default now()
);

create table if not exists public.aceites (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  tipo text not null,
  referencia text not null,
  status text not null,
  observacao text,
  criado_em timestamptz not null default now(),
  unique (usuario_id, tipo, referencia)
);

alter table public.consentimentos_imagem enable row level security;
alter table public.aceites enable row level security;

-- Cada colaborador cuida do que é dele; o gestor apenas lê.
drop policy if exists "imagem: dono cuida" on public.consentimentos_imagem;
create policy "imagem: dono cuida" on public.consentimentos_imagem
  for all to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

drop policy if exists "imagem: gestor le" on public.consentimentos_imagem;
create policy "imagem: gestor le" on public.consentimentos_imagem
  for select to authenticated using (exists (
    select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));

drop policy if exists "aceites: dono cuida" on public.aceites;
create policy "aceites: dono cuida" on public.aceites
  for all to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

drop policy if exists "aceites: gestor le" on public.aceites;
create policy "aceites: gestor le" on public.aceites
  for select to authenticated using (exists (
    select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));
create table if not exists public.candidatos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  email text,
  telefone text,
  cargo text,
  origem text,
  status text not null default 'recebido',
  curriculo_url text,
  observacao text,
  contratado_usuario_id uuid references public.usuarios (id) on delete set null,
  criado_por uuid references public.usuarios (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.documentos_rh (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references public.usuarios (id) on delete cascade,
  candidato_id uuid references public.candidatos (id) on delete cascade,
  tipo text not null,
  arquivo_url text not null,
  nome_original text,
  observacao text,
  criado_por uuid references public.usuarios (id) on delete set null,
  criado_em timestamptz not null default now(),
  constraint documentos_rh_tem_dono check (usuario_id is not null or candidato_id is not null)
);

-- Exame agendado (data prevista) x exame realizado (data e resultado).
alter table public.exames_ocupacionais add column if not exists status text not null default 'realizado';
alter table public.exames_ocupacionais add column if not exists data_prevista date;

-- Pagamento da guia: data, valor pago e comprovante guardado.
alter table public.guias_fiscais add column if not exists pago_em date;
alter table public.guias_fiscais add column if not exists valor_pago numeric(12,2);
alter table public.guias_fiscais add column if not exists comprovante_url text;
alter table public.guias_fiscais add column if not exists observacao text;
alter table public.guias_fiscais add column if not exists linha_digitavel text;

alter table public.candidatos enable row level security;
alter table public.documentos_rh enable row level security;

-- Recrutamento e documentos sao do gestor; o colaborador le os proprios documentos.
drop policy if exists "candidatos: gestor cuida" on public.candidatos;
create policy "candidatos: gestor cuida" on public.candidatos
  for all to authenticated
  using (exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'))
  with check (exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));

drop policy if exists "documentos: gestor cuida" on public.documentos_rh;
create policy "documentos: gestor cuida" on public.documentos_rh
  for all to authenticated
  using (exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'))
  with check (exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));

drop policy if exists "documentos: dono le o proprio" on public.documentos_rh;
create policy "documentos: dono le o proprio" on public.documentos_rh
  for select to authenticated using (usuario_id = auth.uid());

-- Combinados das reunioes: o que ficou acordado, com dono e prazo.
-- Sem esta tabela o combinado fica so no aparelho de quem escreveu.
create table if not exists public.combinados (
  id uuid primary key default gen_random_uuid(),
  texto text not null,
  dono_id uuid references public.usuarios (id) on delete set null,
  dono_nome text,
  prazo date,
  origem text,
  feito boolean not null default false,
  feito_em timestamptz,
  criado_por uuid not null references public.usuarios (id) on delete cascade,
  criado_em timestamptz not null default now()
);
create index if not exists combinados_abertos_idx on public.combinados (feito, prazo);
alter table public.combinados enable row level security;

-- Combinado de reuniao e assunto do time inteiro: todos leem, todos registram.
drop policy if exists "combinados: o time le" on public.combinados;
create policy "combinados: o time le" on public.combinados
  for select to authenticated using (true);

drop policy if exists "combinados: o time registra" on public.combinados;
create policy "combinados: o time registra" on public.combinados
  for insert to authenticated with check (criado_por = auth.uid());

-- Concluir e do dono, de quem registrou ou do gestor - nao de qualquer um.
drop policy if exists "combinados: dono conclui" on public.combinados;
create policy "combinados: dono conclui" on public.combinados
  for update to authenticated
  using (dono_id = auth.uid() or criado_por = auth.uid()
    or exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'))
  with check (dono_id = auth.uid() or criado_por = auth.uid()
    or exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));

-- Ajuste do time em chave/valor. Guarda os enderecos das salas de videochamada
-- ('sala_video' e o geral, 'sala_semanal', 'sala_quinzenal' e 'sala_mensal' sao
-- por ritual) e 'sala_semente', usada so para sugerir um endereco dificil de
-- adivinhar. O gestor grava uma vez e o time inteiro passa a enxergar.
create table if not exists public.config_time (
  chave text primary key,
  valor text,
  atualizado_por uuid references public.usuarios (id) on delete set null,
  atualizado_em timestamptz not null default now()
);
alter table public.config_time enable row level security;

drop policy if exists "config: o time le" on public.config_time;
create policy "config: o time le" on public.config_time
  for select to authenticated using (true);

drop policy if exists "config: gestor cuida" on public.config_time;
create policy "config: gestor cuida" on public.config_time
  for all to authenticated
  using (exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'))
  with check (exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));

-- Mural de conquistas: vitoria e superacao contadas em voz alta pro time.
-- Nada daqui vira ponto de premio: reconhecimento com nota vira meta.
create table if not exists public.conquistas (
  id uuid primary key default gen_random_uuid(),
  texto text not null,
  tipo text not null default 'vitoria',
  autor_id uuid not null references public.usuarios (id) on delete cascade,
  autor_nome text,
  criado_em timestamptz not null default now(),
  constraint conquistas_tipo_valido check (tipo in ('vitoria', 'superacao'))
);
create index if not exists conquistas_recentes_idx on public.conquistas (criado_em desc);
alter table public.conquistas enable row level security;

drop policy if exists "conquistas: o time le" on public.conquistas;
create policy "conquistas: o time le" on public.conquistas
  for select to authenticated using (true);

drop policy if exists "conquistas: cada um conta a sua" on public.conquistas;
create policy "conquistas: cada um conta a sua" on public.conquistas
  for insert to authenticated with check (autor_id = auth.uid());

drop policy if exists "conquistas: autor corrige" on public.conquistas;
create policy "conquistas: autor corrige" on public.conquistas
  for update to authenticated using (autor_id = auth.uid()) with check (autor_id = auth.uid());

-- Circulo de elogios: quem agradece assina o que escreveu e ninguem elogia a
-- si mesmo - por isso o check compara de_id com para_id.
create table if not exists public.elogios (
  id uuid primary key default gen_random_uuid(),
  texto text not null,
  de_id uuid not null references public.usuarios (id) on delete cascade,
  de_nome text,
  para_id uuid not null references public.usuarios (id) on delete cascade,
  para_nome text,
  origem text,
  criado_em timestamptz not null default now(),
  constraint elogios_nao_e_pra_si check (de_id <> para_id)
);
create index if not exists elogios_recentes_idx on public.elogios (criado_em desc);
alter table public.elogios enable row level security;

drop policy if exists "elogios: o time le" on public.elogios;
create policy "elogios: o time le" on public.elogios
  for select to authenticated using (true);

drop policy if exists "elogios: quem elogia assina" on public.elogios;
create policy "elogios: quem elogia assina" on public.elogios
  for insert to authenticated with check (de_id = auth.uid() and de_id <> para_id);

-- O que me motiva: tres fatores escritos pela propria pessoa pra conversar com
-- a lideranca. So existe linha aqui se ela apertou compartilhar.
create table if not exists public.motivadores (
  usuario_id uuid primary key references public.usuarios (id) on delete cascade,
  nome text,
  fator_1 text,
  fator_2 text,
  fator_3 text,
  atualizado_em timestamptz not null default now()
);
alter table public.motivadores enable row level security;

drop policy if exists "motivadores: dono cuida" on public.motivadores;
create policy "motivadores: dono cuida" on public.motivadores
  for all to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

drop policy if exists "motivadores: gestor le" on public.motivadores;
create policy "motivadores: gestor le" on public.motivadores
  for select to authenticated using (exists (
    select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));

-- Dinamica do anjo: o gestor abre a rodada e o app sorteia os pares.
create table if not exists public.anjo_rodada (
  id uuid primary key default gen_random_uuid(),
  inicio date not null,
  fim date not null,
  criado_por uuid references public.usuarios (id) on delete set null,
  criado_em timestamptz not null default now(),
  constraint anjo_rodada_periodo check (fim >= inicio)
);
alter table public.anjo_rodada enable row level security;

drop policy if exists "anjo rodada: o time le" on public.anjo_rodada;
create policy "anjo rodada: o time le" on public.anjo_rodada
  for select to authenticated using (true);

drop policy if exists "anjo rodada: gestor abre" on public.anjo_rodada;
create policy "anjo rodada: gestor abre" on public.anjo_rodada
  for insert to authenticated with check (exists (
    select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));

-- O par so pode ser lido pelo proprio anjo: e o banco que guarda o segredo, e
-- nao a tela. Depois do sorteio nem o gestor consulta o par dos outros.
create table if not exists public.anjo_par (
  id uuid primary key default gen_random_uuid(),
  rodada_id uuid not null references public.anjo_rodada (id) on delete cascade,
  anjo_id uuid not null references public.usuarios (id) on delete cascade,
  protegido_id uuid not null references public.usuarios (id) on delete cascade,
  protegido_nome text,
  criado_em timestamptz not null default now(),
  unique (rodada_id, anjo_id),
  constraint anjo_par_nao_e_de_si check (anjo_id <> protegido_id)
);
alter table public.anjo_par enable row level security;

drop policy if exists "anjo par: so o proprio anjo le" on public.anjo_par;
create policy "anjo par: so o proprio anjo le" on public.anjo_par
  for select to authenticated using (anjo_id = auth.uid());

drop policy if exists "anjo par: gestor sorteia" on public.anjo_par;
create policy "anjo par: gestor sorteia" on public.anjo_par
  for insert to authenticated with check (exists (
    select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));

-- Ata automatica da reuniao. O app monta sozinho ao encerrar o roteiro:
-- dia, ritual, quem estava trabalhando e os combinados que nasceram ali.
-- Nao e controle de presenca e nao existe "falta de reuniao" em lugar nenhum.
create table if not exists public.atas (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  ritual_id text not null,
  ritual_nome text,
  participantes jsonb not null default '[]'::jsonb,
  combinados jsonb not null default '[]'::jsonb,
  numeros jsonb,
  autor_id uuid not null references public.usuarios (id) on delete cascade,
  autor_nome text,
  criado_em timestamptz not null default now(),
  unique (data, ritual_id)
);
create index if not exists atas_data_idx on public.atas (data desc);
alter table public.atas enable row level security;

-- Ata e memoria do time inteiro: todos leem.
drop policy if exists "atas: o time le" on public.atas;
create policy "atas: o time le" on public.atas
  for select to authenticated using (true);

-- Quem esta na reuniao encerra e gera a ata.
drop policy if exists "atas: o time registra" on public.atas;
create policy "atas: o time registra" on public.atas
  for insert to authenticated with check (autor_id = auth.uid());

-- Corrigir a ata do dia e de quem gerou ou do gestor.
drop policy if exists "atas: autor ou gestor corrige" on public.atas;
create policy "atas: autor ou gestor corrige" on public.atas
  for update to authenticated
  using (autor_id = auth.uid()
    or exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'))
  with check (autor_id = auth.uid()
    or exists (select 1 from public.usuarios u where u.id = auth.uid() and u.tipo = 'gestor'));
-- A ata tambem guarda o que cada um respondeu naquela reuniao. Separado do
-- create acima de proposito: quem ja rodou o bloco antes so precisa desta linha.
alter table public.atas add column if not exists respostas jsonb not null default '[]'::jsonb;

-- As tres perguntas do planejamento: o que entreguei, no que vou focar, onde
-- travei. Uma linha por pessoa por reuniao. Sem isto cada um so ve a propria
-- resposta no proprio aparelho e a reuniao volta a ser "conta o que voce fez".
-- A nota de energia NAO tem tabela e nao vai ter: animo e assunto do circulo.
create table if not exists public.respostas (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null references public.usuarios (id) on delete cascade,
  autor_nome text,
  data date not null,
  ritual_id text not null,
  entreguei text,
  foco text,
  impedimento text,
  atualizado_em timestamptz not null default now(),
  unique (autor_id, data, ritual_id)
);
create index if not exists respostas_data_idx on public.respostas (data desc);
alter table public.respostas enable row level security;

-- O time le as respostas: e exatamente para isso que a reuniao existe.
drop policy if exists "respostas: o time le" on public.respostas;
create policy "respostas: o time le" on public.respostas
  for select to authenticated using (true);

-- Cada um responde por si. Ninguem responde no lugar do colega, nem o gestor.
drop policy if exists "respostas: cada um escreve a sua" on public.respostas;
create policy "respostas: cada um escreve a sua" on public.respostas
  for insert to authenticated with check (autor_id = auth.uid());

drop policy if exists "respostas: cada um corrige a sua" on public.respostas;
create policy "respostas: cada um corrige a sua" on public.respostas
  for update to authenticated
  using (autor_id = auth.uid()) with check (autor_id = auth.uid());

-- Quem esta na sala da chamada agora. Uma linha por pessoa por reuniao por dia,
-- reescrita a cada batida enquanto a aba do app fica aberta. Isto NAO e controle
-- de frequencia: linha sem batida recente some da tela sozinha e o app nunca
-- pergunta quem faltou na chamada. Serve so para ninguem cair em sala vazia.
create table if not exists public.presenca_chamada (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  nome text,
  dia date not null,
  ritual_id text not null,
  visto_em timestamptz not null default now(),
  unique (usuario_id, dia, ritual_id)
);
create index if not exists presenca_chamada_dia_idx on public.presenca_chamada (dia desc);
alter table public.presenca_chamada enable row level security;

-- O time inteiro le: a lista so tem utilidade se todo mundo enxergar quem entrou.
drop policy if exists "presenca: o time le" on public.presenca_chamada;
create policy "presenca: o time le" on public.presenca_chamada
  for select to authenticated using (true);

drop policy if exists "presenca: cada um bate a sua" on public.presenca_chamada;
create policy "presenca: cada um bate a sua" on public.presenca_chamada
  for insert to authenticated with check (usuario_id = auth.uid());

drop policy if exists "presenca: cada um atualiza a sua" on public.presenca_chamada;
create policy "presenca: cada um atualiza a sua" on public.presenca_chamada
  for update to authenticated
  using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

drop policy if exists "presenca: cada um apaga a sua" on public.presenca_chamada;
create policy "presenca: cada um apaga a sua" on public.presenca_chamada
  for delete to authenticated using (usuario_id = auth.uid());

-- Correcao de marcacao (Portaria 671/2021): guarda o PEDIDO de ajuste.
-- A marcacao original em public.marcacoes nunca e alterada nem apagada;
-- o espelho e o banco de horas aplicam por cima so o que o gestor aprovou.
create table if not exists public.ajustes_ponto (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  solicitante_id uuid not null references public.usuarios (id) on delete cascade,
  dia date not null,
  acao text not null check (acao in ('incluir', 'alterar', 'excluir')),
  tipo text check (tipo in ('entrada', 'saida')),
  marcacao_ts timestamptz,
  hora_nova timestamptz,
  motivo text not null,
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado')),
  resposta text,
  decidido_por uuid references public.usuarios (id),
  decidido_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists ajustes_ponto_usuario_dia on public.ajustes_ponto (usuario_id, dia);
alter table public.ajustes_ponto enable row level security;

drop policy if exists "ajustes: cada um ve os seus" on public.ajustes_ponto;
create policy "ajustes: cada um ve os seus" on public.ajustes_ponto
  for select to authenticated using (usuario_id = auth.uid() or is_gestor());

drop policy if exists "ajustes: cada um pede o seu" on public.ajustes_ponto;
create policy "ajustes: cada um pede o seu" on public.ajustes_ponto
  for insert to authenticated
  with check (solicitante_id = auth.uid() and status = 'pendente' and (usuario_id = auth.uid() or is_gestor()));

drop policy if exists "ajustes: so o gestor decide" on public.ajustes_ponto;
create policy "ajustes: so o gestor decide" on public.ajustes_ponto
  for update to authenticated using (is_gestor()) with check (is_gestor());

-- Compras do colaborador (desconto em folha em ate 3x). Desconto so vale com a compra APROVADA
-- e com o aceite do colaborador (CLT art. 462). Copie as linhas da folha antes: veja a migracao.
create table if not exists public.compras_colaborador (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  lancado_por uuid not null references public.usuarios (id),
  descricao text not null check (char_length(btrim(descricao)) between 3 and 120),
  valor_total numeric(12, 2) not null check (valor_total > 0 and valor_total <= 100000),
  data_compra date not null,
  parcelas smallint not null default 1 check (parcelas between 1 and 3),
  primeira_competencia date not null check (extract(day from primeira_competencia) = 1),
  status text not null default 'pendente' check (status in ('pendente', 'aprovada', 'recusada', 'cancelada')),
  aceite_colaborador_em timestamptz,
  resposta text,
  decidido_por uuid references public.usuarios (id),
  decidido_em timestamptz,
  criado_em timestamptz not null default now()
);
create index if not exists compras_colaborador_usuario on public.compras_colaborador (usuario_id, primeira_competencia);
alter table public.compras_colaborador enable row level security;

alter table public.folha_pagamento add column if not exists desconto_compras numeric(12, 2) not null default 0;

-- ---------- politicas ----------
drop policy if exists "compras: cada um ve as suas" on public.compras_colaborador;
create policy "compras: cada um ve as suas" on public.compras_colaborador
  for select to authenticated using (usuario_id = auth.uid() or is_gestor());

drop policy if exists "compras: registrar" on public.compras_colaborador;
create policy "compras: registrar" on public.compras_colaborador
  for insert to authenticated
  with check (lancado_por = auth.uid() and (usuario_id = auth.uid() or is_gestor()));

drop policy if exists "compras: atualizar" on public.compras_colaborador;
create policy "compras: atualizar" on public.compras_colaborador
  for update to authenticated
  using (usuario_id = auth.uid() or is_gestor())
  with check (usuario_id = auth.uid() or is_gestor());

-- Sem policy de DELETE: compra nunca e apagada, so cancelada (fica a prova).

-- ---------- gatilho: o que cada papel pode gravar ----------
create or replace function public.compras_colaborador_regras()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_gestor boolean := coalesce(is_gestor(), false);
begin
  if tg_op = 'INSERT' then
    new.lancado_por := auth.uid();
    new.criado_em := now();
    new.decidido_por := null;
    new.decidido_em := null;
    new.resposta := null;
    if v_gestor then
      if new.status not in ('pendente', 'aprovada') then
        raise exception 'compra nova so pode nascer pendente ou aprovada';
      end if;
      -- gestor nunca grava o aceite de outra pessoa
      if new.usuario_id <> auth.uid() then
        new.aceite_colaborador_em := null;
      elsif new.aceite_colaborador_em is null then
        new.aceite_colaborador_em := now();
      end if;
      if new.status = 'aprovada' then
        new.decidido_por := auth.uid();
        new.decidido_em := now();
      end if;
    else
      if new.usuario_id <> auth.uid() or new.status <> 'pendente' then
        raise exception 'colaborador so registra compra propria, esperando o gestor';
      end if;
      -- registrar a propria compra = autorizar o desconto
      new.aceite_colaborador_em := now();
    end if;
    return new;
  end if;

  -- UPDATE
  if v_gestor then
    if new.aceite_colaborador_em is distinct from old.aceite_colaborador_em then
      if new.usuario_id = auth.uid() and old.aceite_colaborador_em is null then
        new.aceite_colaborador_em := now();
      else
        raise exception 'so o proprio colaborador confirma o aceite do desconto';
      end if;
    end if;
    if new.status is distinct from old.status then
      if old.status in ('recusada', 'cancelada') then
        raise exception 'compra % nao pode mais mudar', old.status;
      end if;
      new.decidido_por := auth.uid();
      new.decidido_em := now();
    end if;
    -- identidade da compra nunca muda depois de lancada
    if new.usuario_id <> old.usuario_id or new.lancado_por <> old.lancado_por
       or new.valor_total <> old.valor_total or new.parcelas <> old.parcelas
       or new.data_compra <> old.data_compra or new.descricao <> old.descricao then
      raise exception 'valor, parcelas, data e descricao nao mudam; cancele e lance de novo';
    end if;
    -- mudar o mes do primeiro desconto so antes de aprovar
    if new.primeira_competencia <> old.primeira_competencia and old.status <> 'pendente' then
      raise exception 'o mes do primeiro desconto so muda enquanto a compra esta pendente';
    end if;
    return new;
  end if;

  -- colaborador: so confirma o proprio aceite OU cancela compra ainda pendente
  if old.usuario_id <> auth.uid() then
    raise exception 'compra de outra pessoa';
  end if;
  if (to_jsonb(new) - array['aceite_colaborador_em', 'status', 'decidido_por', 'decidido_em'])
     <> (to_jsonb(old) - array['aceite_colaborador_em', 'status', 'decidido_por', 'decidido_em']) then
    raise exception 'colaborador nao altera os dados da compra';
  end if;
  if new.aceite_colaborador_em is distinct from old.aceite_colaborador_em then
    if old.aceite_colaborador_em is null and old.status in ('pendente', 'aprovada') then
      new.aceite_colaborador_em := now();
    else
      raise exception 'o aceite ja foi dado ou a compra nao esta mais aberta';
    end if;
  end if;
  if new.status is distinct from old.status then
    if old.status = 'pendente' and new.status = 'cancelada' then
      new.decidido_por := auth.uid();
      new.decidido_em := now();
    else
      raise exception 'colaborador so cancela compra que ainda esta pendente';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_compras_regras on public.compras_colaborador;
create trigger trg_compras_regras
  before insert or update on public.compras_colaborador
  for each row execute function public.compras_colaborador_regras();

-- 2026-11-12 - Cadastro completo do colaborador (ficha, salario com historico, vale-transporte,
-- dependentes, pendencias da carteira digital/eSocial, desligamento sem apagar nada)
--
-- NAO rode em producao sem o dono/Claude revisar. So cria tabelas NOVAS (nao mexe em usuarios,
-- folha_pagamento nem em nenhuma politica existente). Pode rodar de novo sem estragar nada.
--
-- Quem ve o que (RLS): colaborador ve so as linhas dele; gestor (is_gestor()) ve todas.
-- Nada e apagado: nao existe policy de DELETE em nenhuma tabela. Desligar = marcar data e motivo.
--
-- Tabelas:
--  1) colaborador_cadastro   ficha (1 linha por pessoa): dados pessoais, endereco, pagamento,
--                            contato de emergencia, jornada e desligamento
--  2) salario_historico      cada alteracao de salario (valor, vigencia, motivo, quem alterou)
--                            + trava contra REDUCAO (CF art. 7o VI / CLT art. 468)
--  3) vale_transporte_linhas linhas de onibus de ida e volta
--  4) dependentes            dependentes (IRRF / salario-familia)
--  5) esocial_registros      pendencias de S-2200 / S-2206 / S-2299 ate o gestor confirmar o envio
--
-- Como voltar atras: bloco "DESFAZER" no fim do arquivo.

-- ============================================================
-- 1) FICHA
-- ============================================================
create table if not exists public.colaborador_cadastro (
  usuario_id uuid primary key references public.usuarios (id) on delete cascade,
  -- dados pessoais (carteira/eSocial)
  data_nascimento date,
  sexo text check (sexo in ('F', 'M')),
  raca_cor text check (raca_cor in ('branca', 'preta', 'parda', 'amarela', 'indigena', 'nao_informada')),
  estado_civil text check (estado_civil in ('solteiro', 'casado', 'uniao_estavel', 'separado', 'divorciado', 'viuvo')),
  grau_instrucao text check (grau_instrucao in ('fundamental', 'medio', 'superior', 'pos', 'outro')),
  pis_nis text check (pis_nis is null or pis_nis ~ '^[0-9]{11}$'),
  cbo text check (cbo is null or cbo ~ '^[0-9]{6}$'),
  -- jornada
  jornada_horas_semana numeric(4, 1) check (jornada_horas_semana is null or (jornada_horas_semana > 0 and jornada_horas_semana <= 44)),
  jornada_descricao text check (char_length(jornada_descricao) <= 200),
  -- endereco
  cep text check (cep is null or cep ~ '^[0-9]{8}$'),
  logradouro text check (char_length(logradouro) <= 120),
  numero text check (char_length(numero) <= 12),
  complemento text check (char_length(complemento) <= 60),
  bairro text check (char_length(bairro) <= 80),
  cidade text check (char_length(cidade) <= 80),
  uf text check (uf is null or uf ~ '^[A-Z]{2}$'),
  codigo_ibge text check (codigo_ibge is null or codigo_ibge ~ '^[0-9]{7}$'),
  -- pagamento
  banco text check (char_length(banco) <= 60),
  agencia text check (char_length(agencia) <= 12),
  conta text check (char_length(conta) <= 20),
  pix_tipo text check (pix_tipo in ('cpf', 'celular', 'email', 'aleatoria')),
  pix_chave text check (char_length(pix_chave) <= 80),
  -- emergencia
  emergencia_nome text check (char_length(emergencia_nome) <= 80),
  emergencia_parentesco text check (char_length(emergencia_parentesco) <= 40),
  emergencia_telefone text check (char_length(emergencia_telefone) <= 20),
  -- vale-transporte: dias de uso por mes
  vt_dias_mes smallint check (vt_dias_mes is null or vt_dias_mes between 0 and 31),
  -- desligamento (nada e apagado: so marca)
  desligado_em date,
  motivo_desligamento text check (char_length(motivo_desligamento) <= 200),
  atualizado_em timestamptz not null default now(),
  check (desligado_em is null or motivo_desligamento is not null)
);
alter table public.colaborador_cadastro enable row level security;

drop policy if exists "cadastro: ver o proprio ou todos (gestor)" on public.colaborador_cadastro;
create policy "cadastro: ver o proprio ou todos (gestor)" on public.colaborador_cadastro
  for select to authenticated using (usuario_id = auth.uid() or is_gestor());

drop policy if exists "cadastro: criar" on public.colaborador_cadastro;
create policy "cadastro: criar" on public.colaborador_cadastro
  for insert to authenticated with check (usuario_id = auth.uid() or is_gestor());

drop policy if exists "cadastro: atualizar" on public.colaborador_cadastro;
create policy "cadastro: atualizar" on public.colaborador_cadastro
  for update to authenticated
  using (usuario_id = auth.uid() or is_gestor())
  with check (usuario_id = auth.uid() or is_gestor());
-- Sem policy de DELETE.

-- Colaborador so mexe nos dados pessoais de contato (endereco, pagamento, emergencia).
-- Data de nascimento, PIS, CBO, jornada, VT e desligamento: so o gestor.
create or replace function public.colaborador_cadastro_regras()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_gestor boolean := coalesce(is_gestor(), false);
  v_livres text[] := array['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'cidade', 'uf', 'codigo_ibge',
    'banco', 'agencia', 'conta', 'pix_tipo', 'pix_chave',
    'emergencia_nome', 'emergencia_parentesco', 'emergencia_telefone', 'atualizado_em'];
begin
  new.atualizado_em := now();
  if v_gestor then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if new.usuario_id <> auth.uid() then
      raise exception 'so o gestor cria a ficha de outra pessoa';
    end if;
    if new.data_nascimento is not null or new.sexo is not null or new.raca_cor is not null
       or new.estado_civil is not null or new.grau_instrucao is not null or new.pis_nis is not null
       or new.cbo is not null or new.jornada_horas_semana is not null or new.jornada_descricao is not null
       or new.vt_dias_mes is not null or new.desligado_em is not null or new.motivo_desligamento is not null then
      raise exception 'colaborador so preenche endereco, pagamento e contato de emergencia';
    end if;
    return new;
  end if;
  if new.usuario_id <> old.usuario_id then
    raise exception 'a ficha nao muda de dono';
  end if;
  if (to_jsonb(new) - v_livres) <> (to_jsonb(old) - v_livres) then
    raise exception 'colaborador so altera endereco, pagamento e contato de emergencia';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_cadastro_regras on public.colaborador_cadastro;
create trigger trg_cadastro_regras
  before insert or update on public.colaborador_cadastro
  for each row execute function public.colaborador_cadastro_regras();

-- ============================================================
-- 2) SALARIO COM HISTORICO
-- ============================================================
create table if not exists public.salario_historico (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  valor numeric(12, 2) not null check (valor > 0 and valor <= 1000000),
  vigencia date not null,
  motivo text not null check (char_length(btrim(motivo)) between 3 and 200),
  acordo_coletivo boolean not null default false,
  alterado_por uuid not null references public.usuarios (id),
  criado_em timestamptz not null default now()
);
create index if not exists salario_historico_usuario on public.salario_historico (usuario_id, vigencia desc, criado_em desc);
alter table public.salario_historico enable row level security;

drop policy if exists "salario: ver o proprio ou todos (gestor)" on public.salario_historico;
create policy "salario: ver o proprio ou todos (gestor)" on public.salario_historico
  for select to authenticated using (usuario_id = auth.uid() or is_gestor());

drop policy if exists "salario: so o gestor lanca" on public.salario_historico;
create policy "salario: so o gestor lanca" on public.salario_historico
  for insert to authenticated with check (is_gestor() and alterado_por = auth.uid());
-- Sem UPDATE e sem DELETE: historico de salario nunca e reescrito (corrige-se lancando outra linha).

create or replace function public.salario_historico_regras()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_anterior numeric(12, 2);
begin
  new.alterado_por := auth.uid();
  new.criado_em := now();
  -- salario vigente na data da nova vigencia (ultima linha com vigencia <= nova)
  select valor into v_anterior
    from public.salario_historico
   where usuario_id = new.usuario_id and vigencia <= new.vigencia
   order by vigencia desc, criado_em desc
   limit 1;
  if v_anterior is not null and new.valor < v_anterior and not new.acordo_coletivo then
    raise exception 'reducao de salario nao e permitida (CF art. 7o VI, CLT art. 468) sem acordo ou convencao coletiva';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_salario_regras on public.salario_historico;
create trigger trg_salario_regras
  before insert on public.salario_historico
  for each row execute function public.salario_historico_regras();

-- ============================================================
-- 3) VALE-TRANSPORTE
-- ============================================================
create table if not exists public.vale_transporte_linhas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  sentido text not null check (sentido in ('ida', 'volta')),
  linha text not null check (char_length(btrim(linha)) between 1 and 60),
  valor_passagem numeric(8, 2) not null check (valor_passagem > 0 and valor_passagem <= 200),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists vt_linhas_usuario on public.vale_transporte_linhas (usuario_id);
alter table public.vale_transporte_linhas enable row level security;

drop policy if exists "vt: ver o proprio ou todos (gestor)" on public.vale_transporte_linhas;
create policy "vt: ver o proprio ou todos (gestor)" on public.vale_transporte_linhas
  for select to authenticated using (usuario_id = auth.uid() or is_gestor());
drop policy if exists "vt: so o gestor cria" on public.vale_transporte_linhas;
create policy "vt: so o gestor cria" on public.vale_transporte_linhas
  for insert to authenticated with check (is_gestor());
drop policy if exists "vt: so o gestor altera" on public.vale_transporte_linhas;
create policy "vt: so o gestor altera" on public.vale_transporte_linhas
  for update to authenticated using (is_gestor()) with check (is_gestor());
-- Sem DELETE: linha que saiu de uso fica com ativo = false.

-- ============================================================
-- 4) DEPENDENTES
-- ============================================================
create table if not exists public.dependentes (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 2 and 100),
  parentesco text not null check (parentesco in ('filho', 'conjuge', 'outro')),
  data_nascimento date not null,
  cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  irrf boolean not null default true,
  salario_familia boolean not null default false,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create index if not exists dependentes_usuario on public.dependentes (usuario_id);
alter table public.dependentes enable row level security;

drop policy if exists "dependentes: ver o proprio ou todos (gestor)" on public.dependentes;
create policy "dependentes: ver o proprio ou todos (gestor)" on public.dependentes
  for select to authenticated using (usuario_id = auth.uid() or is_gestor());
drop policy if exists "dependentes: so o gestor cria" on public.dependentes;
create policy "dependentes: so o gestor cria" on public.dependentes
  for insert to authenticated with check (is_gestor());
drop policy if exists "dependentes: so o gestor altera" on public.dependentes;
create policy "dependentes: so o gestor altera" on public.dependentes
  for update to authenticated using (is_gestor()) with check (is_gestor());

-- ============================================================
-- 5) CARTEIRA DIGITAL / eSOCIAL (pendencias)
-- ============================================================
create table if not exists public.esocial_registros (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.usuarios (id) on delete cascade,
  evento text not null check (evento in ('S-2200', 'S-2206', 'S-2299')),
  data_fato date not null,
  descricao text check (char_length(descricao) <= 200),
  status text not null default 'pendente' check (status in ('pendente', 'enviado')),
  recibo text check (char_length(recibo) <= 60),
  enviado_em timestamptz,
  enviado_por uuid references public.usuarios (id),
  criado_em timestamptz not null default now(),
  unique (usuario_id, evento, data_fato)
);
create index if not exists esocial_registros_status on public.esocial_registros (status, data_fato);
alter table public.esocial_registros enable row level security;

drop policy if exists "esocial: ver o proprio ou todos (gestor)" on public.esocial_registros;
create policy "esocial: ver o proprio ou todos (gestor)" on public.esocial_registros
  for select to authenticated using (usuario_id = auth.uid() or is_gestor());
drop policy if exists "esocial: so o gestor cria" on public.esocial_registros;
create policy "esocial: so o gestor cria" on public.esocial_registros
  for insert to authenticated with check (is_gestor());
drop policy if exists "esocial: so o gestor confirma" on public.esocial_registros;
create policy "esocial: so o gestor confirma" on public.esocial_registros
  for update to authenticated using (is_gestor()) with check (is_gestor());

-- ---------- DESFAZER (so se precisar; nao rode junto) ----------
-- drop table if exists public.esocial_registros;
-- drop table if exists public.dependentes;
-- drop table if exists public.vale_transporte_linhas;
-- drop trigger if exists trg_salario_regras on public.salario_historico;
-- drop function if exists public.salario_historico_regras();
-- drop table if exists public.salario_historico;
-- drop trigger if exists trg_cadastro_regras on public.colaborador_cadastro;
-- drop function if exists public.colaborador_cadastro_regras();
-- drop table if exists public.colaborador_cadastro;
`;

/* 404 do PostgREST = tabela não existe. Resposta vazia ou barrada por RLS já
   prova que a tabela está lá, então não precisa de sessão pra sondar. */
async function sondarTabela(nome) {
  try {
    const r = await fetch(`${SUPA.url}/rest/v1/${nome}?select=*&limit=1`, {
      headers: { apikey: SUPA.anonKey, Authorization: `Bearer ${SUPA.anonKey}` },
    });
    if (r.status === 404) return "faltando";
    if (r.ok || r.status === 401 || r.status === 403) return "ok";
    return "erro";
  } catch { return "sem_rede"; }
}

function SecaoDiagnostico({ demo }) {
  const [itens, setItens] = useState(null);
  const [copiado, setCopiado] = useState("");
  const conferir = async () => {
    setItens(null);
    const l = [];
    const bio = bioDiagnostico();
    const plataforma = bio.ok ? await bioPlataformaDisponivel() : false;
    l.push({ t: "Face ID / digital neste aparelho", ok: bio.ok && plataforma,
      msg: !bio.ok ? bio.msg : plataforma ? "disponível" : "aparelho sem biometria cadastrada" });
    let geo = "o app pergunta ao registrar";
    try {
      const perm = await navigator.permissions?.query({ name: "geolocation" });
      if (perm) geo = perm.state === "granted" ? "liberada" : perm.state === "denied" ? "bloqueada nas configurações do navegador" : geo;
    } catch { /* navegador sem Permissions API: fica no texto padrão */ }
    l.push({ t: "Localização (GPS)", ok: !geo.startsWith("bloqueada"), msg: geo });
    const pwa = (typeof window !== "undefined" && window.__APP_PWA) || {};
    l.push({ t: "Atalho na tela inicial", ok: !!pwa.instalado,
      msg: pwa.instalado ? "instalado" : "ainda pelo navegador — Compartilhar › Adicionar à Tela de Início" });
    l.push({ t: "Abre sem internet", ok: !!pwa.ativo,
      msg: pwa.ativo ? "pronto" : pwa.suportado ? "preparando na próxima abertura" : pwa.suportado === false ? "navegador não suporta" : "não deu pra conferir" });
    let inscrito = false;
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      inscrito = !!(reg && reg.pushManager && await reg.pushManager.getSubscription());
    } catch { /* sem service worker: fica como sem inscrição */ }
    const push = diagnosticoPush({
      suporte: typeof window !== "undefined" && "PushManager" in window && "serviceWorker" in navigator && typeof Notification !== "undefined",
      permissao: typeof Notification !== "undefined" ? Notification.permission : "",
      inscrito,
    });
    l.push({ t: "Aviso no celular (push)", ok: push.ok, msg: push.msg });
    l.push({ t: "App abriu", ok: true, msg: "esta tela carregou normalmente" });
    const fila = (await lerFila()).length;
    l.push({ t: "Batidas na fila", ok: fila === 0, msg: fila === 0 ? "nenhuma pendente" : `${fila} esperando conexão` });
    if (demo) {
      l.push({ t: "Banco de dados", ok: true, msg: "demonstração — nada é gravado" });
    } else {
      const banco = await sondarTabela("usuarios");
      l.push({ t: "Banco de dados", ok: banco === "ok",
        msg: banco === "ok" ? "respondendo" : banco === "sem_rede" ? "sem resposta — confira a internet" : "erro ao consultar" });
      for (const tb of TABELAS_OPCIONAIS) {
        const e = await sondarTabela(tb.nome);
        l.push({ t: `Tabela ${tb.nome}`, ok: e === "ok", falta: e === "faltando",
          msg: e === "ok" ? `pronta — ${tb.para}` : e === "faltando" ? `não existe ainda: ${tb.para} só aparece na tela` : "não deu pra conferir" });
      }
    }
    setItens(l);
  };
  useEffect(() => { conferir(); }, []);
  const faltaTabela = (itens || []).some((i) => i.falta);
  const copiar = async () => {
    try { await navigator.clipboard.writeText(SQL_TABELAS_OPCIONAIS); setCopiado("ok"); }
    catch { setCopiado("erro"); }
    setTimeout(() => setCopiado(""), 6000);
  };
  const alertas = (itens || []).filter((i) => !i.ok).length;
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🩺 Diagnóstico do sistema</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        {!itens ? "Conferindo…" : alertas === 0 ? "Tudo no lugar neste aparelho." : `${alertas} ponto(s) a ajustar.`}
        {(typeof window !== "undefined" && window.__APP_VERSAO) ? ` Versão ${window.__APP_VERSAO}.` : ""}
      </p>
      {(itens || []).map((i, k) => (
        <div key={k} style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap", padding: "7px 0", borderTop: k ? "1px solid rgba(191,227,227,.18)" : "none" }}>
          <span style={{ color: i.ok ? C.verde : C.amarelo, fontSize: 13 }}>{i.ok ? "✔" : "⚠"}</span>
          <span style={{ fontSize: 13, color: C.branco }}>{i.t}</span>
          <span style={{ fontSize: 12, color: C.cinza, flex: "1 1 140px" }}>{i.msg}</span>
        </div>
      ))}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button style={{ ...S.btnGhost, fontSize: 13 }} onClick={conferir}>Conferir de novo</button>
        {faltaTabela && (
          <button style={{ ...S.btn, fontSize: 13, padding: "10px 16px" }} onClick={copiar}>Copiar SQL das tabelas que faltam</button>
        )}
      </div>
      {copiado === "ok" && (
        <p style={{ fontSize: 12, color: C.verde, margin: "10px 0 0", lineHeight: 1.6 }}>
          SQL copiado. Cole no SQL Editor do Supabase, rode e toque em “Conferir de novo”.
        </p>
      )}
      {copiado === "erro" && (
        <p style={{ fontSize: 12, color: C.branco, margin: "10px 0 0", lineHeight: 1.6 }}>
          O navegador bloqueou a cópia. O mesmo SQL está no README do repositório.
        </p>
      )}
    </div>
  );
}
/* ===============================================================
   BACKUP DOS DADOS — só o gestor vê
   Um arquivo .json com tudo que o app carregou, pra guardar fora do
   Supabase. Nao entra no arquivo: senha, token de sessao nem credencial
   de biometria (essas nunca saem do aparelho do colaborador).
   =============================================================== */
function limparParaBackup(v) {
  if (Array.isArray(v)) return v.map(limparParaBackup);
  if (v && typeof v === "object") {
    const o = {};
    Object.keys(v).forEach((k) => {
      if (!/senha|password|credencial|token|chave|secret/i.test(k)) o[k] = limparParaBackup(v[k]);
    });
    return o;
  }
  return v;
}
function montarBackup(dados, demo) {
  return {
    gerado_em: iso(new Date()),
    empresa: { nome: EMPRESA.nome, cnpj: EMPRESA.cnpj },
    versao_app: (typeof window !== "undefined" && window.__APP_VERSAO) || null,
    origem: demo ? "demonstracao" : "producao",
    aviso: "Copia de seguranca com dados pessoais de colaboradores: guarde em local restrito e apague quando nao precisar mais (LGPD, art. 46). Nao contem senhas nem credenciais de biometria.",
    dados: limparParaBackup(dados),
  };
}
function baixarJSON(obj, nome) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function SecaoBackup({ dados, demo }) {
  const [feito, setFeito] = useState("");
  const conta = (x) => (Array.isArray(x) ? x.length : 0);
  const linhas = conta(dados.registros);
  const papeis = conta(dados.justificativas) + conta(dados.atestados) + conta(dados.ferias) + conta(dados.folgas);
  const baixar = () => {
    const hoje = dataISO(new Date());
    baixarJSON(montarBackup(dados, demo), `ponto-renovar-backup-${hoje}.json`);
    setFeito(hoje);
  };
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>💾 Backup dos dados</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        {conta(dados.usuarios)} pessoa(s), {linhas} marcação(ões) e {papeis} pedido(s) na tela agora.
        {demo ? " Em demonstração o arquivo sai com dados fictícios." : " Baixe uma cópia no fim de cada mês e guarde fora do celular."}
      </p>
      <button style={{ ...S.btnGhost, fontSize: 13 }} onClick={baixar}>Baixar cópia de segurança</button>
      {feito && (
        <p style={{ fontSize: 12, color: C.verde, margin: "10px 0 0", lineHeight: 1.6 }}>
          Arquivo gerado. Ele tem dados pessoais: guarde em local restrito (LGPD, art. 46).
        </p>
      )}
      <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.6 }}>
        O backup não substitui a guarda oficial das marcações por 5 anos (CLT art. 74 e Portaria MTP 671/2021) — ele é a sua cópia de segurança.
      </p>
    </div>
  );
}
/* Fila de correcoes de ponto do gestor. Fica junto dos aceites porque as duas
   coisas respondem a mesma pergunta: o espelho de quem ainda esta em aberto. */
function SecaoAjustesPonto({ ajustes = [], usuarios = [], onDecidir }) {
  const [abertoId, setAbertoId] = useState(null);
  const [resposta, setResposta] = useState("");
  const [salvandoId, setSalvandoId] = useState(null);
  const [erro, setErro] = useState(null);
  const nome = (id) => (usuarios.find((u) => u.id === id) || {}).nome || id;
  const pendentes = ajustesPendentes(ajustes);
  const decididos = ajustes.filter((a) => a.status !== "pendente").slice(0, 8);
  const agir = async (a, status) => {
    if (salvandoId) return;
    setSalvandoId(a.id); setErro(null);
    try { await onDecidir(a.id, status, resposta); setAbertoId(null); setResposta(""); }
    catch (e) { setErro(mensagemAmigavel(e, "ao registrar a decisão")); }
    finally { setSalvandoId(null); }
  };
  return (
    <div style={{ ...S.card, marginTop: 14, borderLeft: pendentes.length ? "4px solid " + C.amarelo : "none" }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>✎ Correções de ponto {pendentes.length > 0 && <span style={{ ...S.tag(C.amarelo, "#04181a"), fontSize: 12 }}>{pendentes.length} esperando você</span>}</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        Aprovar não apaga nada: a batida original continua guardada e vai inteira pro AFD.
        O que muda é a jornada tratada — espelho, banco de horas, prêmio e folha.
      </p>
      {pendentes.length === 0 && <p style={{ fontSize: 12, color: C.cinza }}>Nenhuma correção esperando decisão.</p>}
      {pendentes.map((a) => (
        <div key={a.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)", padding: "10px 0" }}>
          <div style={{ fontSize: 13, color: C.branco, fontWeight: 700 }}>{nome(a.userId)} · {fmtData(a.dia + "T12:00:00")}</div>
          <div style={{ fontSize: 12, color: "#bfe3e3", marginTop: 3 }}>Pede para {resumoAjuste(a)}</div>
          <div style={{ fontSize: 12, color: C.cinza, marginTop: 3, fontStyle: "italic" }}>“{a.motivo}”</div>
          {abertoId === a.id ? (
            <div style={{ marginTop: 8 }}>
              <input style={{ ...S.input, fontSize: 13 }} maxLength={LIMITES.obs} value={resposta} onChange={(e) => setResposta(e.target.value)}
                placeholder="Resposta pro colaborador (obrigatória pra recusar)" />
              <div style={{ display: "flex", gap: 10, marginTop: 8, flexWrap: "wrap" }}>
                <button style={{ ...S.btn, padding: "8px 14px", fontSize: 12 }} disabled={salvandoId === a.id} onClick={() => agir(a, "aprovado")}>Aprovar correção</button>
                <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 12, color: C.vermelho }} disabled={salvandoId === a.id} onClick={() => agir(a, "recusado")}>Recusar</button>
                <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 12 }} onClick={() => { setAbertoId(null); setErro(null); }}>Fechar</button>
              </div>
              {erro && <p style={{ fontSize: 12, color: C.vermelho, marginTop: 6 }}>{erro}</p>}
            </div>
          ) : (
            <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 12, marginTop: 8 }} onClick={() => { setAbertoId(a.id); setResposta(""); setErro(null); }}>Analisar</button>
          )}
        </div>
      ))}
      {decididos.length > 0 && (
        <div style={{ marginTop: 12, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 8 }}>
          <div style={{ fontSize: 12, color: C.cinza, marginBottom: 4 }}>Últimas decisões</div>
          {decididos.map((a) => (
            <div key={a.id} style={{ fontSize: 12, color: "#bfe3e3", padding: "4px 0", lineHeight: 1.6 }}>
              {fmtData(a.dia + "T12:00:00")} · {nome(a.userId)} · {resumoAjuste(a)} ·
              <b style={{ color: a.status === "aprovado" ? C.verde : C.vermelho }}> {a.status}</b>{a.resposta ? " — " + a.resposta : ""}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SecaoAceites({ usuarios, aceites = [] }) {
  const equipe = usuarios.filter((u) => u.papel !== "gestor");
  const comp = compAtual();
  const nomeDe = (id) => (usuarios.find((u) => u.id === id) || {}).nome || id;
  const contestados = aceites.filter((a) => a.tipo === "espelho" && a.status === "contestado").sort((a, b) => (a.em < b.em ? 1 : -1));
  const pendConduta = equipe.filter((u) => !aceites.some((a) => a.userId === u.id && a.tipo === "conduta" && a.ref === CONDUTA_VERSAO)).length;
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.branco }}>✔ Aceites e conferências</div>
      <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 10px", lineHeight: 1.6 }}>
        Código de conduta na versão {CONDUTA_VERSAO}: {pendConduta === 0 ? "toda a equipe aceitou" : `${pendConduta} pendente(s)`} · espelho de {rotuloComp(comp)}: conferência do próprio colaborador.
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead><tr style={{ color: C.cinza, textAlign: "left" }}><th style={{ padding: 6 }}>Colaborador</th><th>Código de conduta</th><th>Espelho {rotuloComp(comp)}</th></tr></thead>
        <tbody>
          {equipe.map((u) => {
            const ac = aceites.find((a) => a.userId === u.id && a.tipo === "conduta");
            const es = aceites.find((a) => a.userId === u.id && a.tipo === "espelho" && a.ref === comp);
            const acOk = ac && ac.ref === CONDUTA_VERSAO;
            return (
              <tr key={u.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)" }}>
                <td style={{ padding: 6, fontWeight: 700 }}>{u.nome}</td>
                <td style={{ color: acOk ? C.verde : C.amarelo }}>{ac ? `${acOk ? "aceito" : "versão " + ac.ref + " (desatualizada)"} · ${fmtData(ac.em)}` : "pendente"}</td>
                <td style={{ color: !es ? C.cinza : es.status === "aceito" ? C.verde : C.vermelho }}>{es ? `${es.status === "aceito" ? "conferido" : "contestado"} · ${fmtData(es.em)}` : "sem conferência"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {contestados.length > 0 && (
        <div style={{ marginTop: 12, borderTop: "1px solid rgba(191,227,227,.18)", paddingTop: 10 }}>
          <div style={{ ...S.display, fontSize: 13, color: C.vermelho }}>⚠ Divergências apontadas</div>
          {contestados.map((a, i) => (
            <p key={i} style={{ fontSize: 12.5, color: "#bfe3e3", margin: "6px 0 0", lineHeight: 1.6 }}>
              <b>{nomeDe(a.userId)}</b> · espelho de {rotuloComp(a.ref)} · {fmtDataHora(a.em)}<br />{a.obs || "sem descrição"}
            </p>
          ))}
        </div>
      )}
      <p style={{ fontSize: 12, color: C.cinza, margin: "10px 0 0", lineHeight: 1.6 }}>A conferência do colaborador é prova de ciência das marcações, não de quitação: divergência procedente deve ser corrigida no espelho com justificativa — a correção fica registrada na auditoria, com autor e data. A guarda das marcações originais segue obrigatória por 5 anos.</p>
    </div>
  );
}

function SecaoLocais({ locais, onCriar, onDesativar }) {
  const [nome, setNome] = useState("");
  const [raio, setRaio] = useState(50);
  const [capturando, setCapturando] = useState(false);
  const [msg, setMsg] = useState(null);
  const salvar = async () => {
    if (!nome.trim() || capturando) return;
    setCapturando(true); setMsg(null);
    try {
      const precisao = await onCriar(nome, raio);
      setMsg({ ok: true, txt: `Local "${nome}" salvo com sua posição atual (precisão do GPS na captura: ±${precisao}m).` });
      setNome(""); setRaio(50);
    } catch (e) { setMsg({ ok: false, txt: mensagemAmigavel(e) }); }
    finally { setCapturando(false); }
  };
  return (
    <div style={{ ...S.card, marginTop: 14 }}>
      <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>📍 Local de trabalho (restrição de raio nas batidas)</div>
      <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input style={{ ...S.input, width: 220 }} placeholder="Nome do local (ex: Oficina BH)" value={nome} onChange={e => setNome(e.target.value)} />
        <input type="number" min="10" style={{ ...S.input, width: 110 }} value={raio} onChange={e => setRaio(e.target.value)} title="Raio em metros" />
        <span style={{ fontSize: 12, color: C.cinza }}>metros</span>
        <button style={{ ...S.btn, opacity: capturando ? 0.6 : 1 }} disabled={capturando} onClick={salvar}>
          {capturando ? "📡 Capturando posição…" : "📍 Capturar minha posição e salvar"}
        </button>
      </div>
      {msg && <p style={{ fontSize: 13, color: msg.ok ? C.verde : C.vermelho, marginTop: 8 }}>{msg.txt}</p>}
      <p style={{ fontSize: 12, color: C.cinza, marginTop: 8 }}>{locais.filter(l => l.ativo).length === 0 ? "Sem nenhum local ativo, as batidas ficam liberadas sem verificação de raio. " : ""}Cadastre estando dentro do local — 50 m cobre a maioria dos casos urbanos.</p>
      {locais.length > 0 && locais.map(l => (
        <div key={l.id} className="pr-linha-quebra" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "8px 0", gap: 10 }}>
          <div style={{ fontSize: 14, opacity: l.ativo ? 1 : 0.45 }}>
            <b>{l.nome}</b> <span style={{ color: C.cinza, fontSize: 12 }}>· {(+l.latitude).toFixed(5)}, {(+l.longitude).toFixed(5)} · raio {l.raio} m</span>
          </div>
          <span style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
            {l.ativo ? <span style={S.tag(C.verde, C.preto)}>ATIVO</span> : <span style={S.tag("#0f2f33", "#bfe3e3")}>INATIVO</span>}
            {l.ativo && <button style={{ ...S.btnGhost, borderColor: C.vermelho, color: C.vermelho, padding: "6px 12px", fontSize: 12 }} onClick={() => onDesativar(l.id)}>Desativar</button>}
          </span>
        </div>
      ))}
    </div>
  );
}

function TelaGestor({ acoes = [], respostas = [], atas = [], usuarios, registros, faltas, justificativas, atestados, ferias, logs, decidir, locais, onCriarLocal, onDesativarLocal, convites, onCriarConvite, onSalvarUsuario, gestorId, token, folgas, onDecidirFolga, folhasPg, adiantamentos, guias, onGerarFolha, onEditarFolha, onFecharFolha, onCriarAdiant, onCancelarAdiant, compras = [], comprasNoBanco = false, onRegistrarCompra, onDecidirCompra, onCancelarCompra, rescisoes, examesOcupacionais, onCriarRescisao, onConfirmarRescisao, onCriarExame, onAgendarExame, onConcluirExame, candidatos, documentosRH, onCriarCandidato, onMudarStatusCandidato, onContratarCandidato, onAnexarDocumento, onAbrirArquivo, onRegistrarPagamentoGuia, onSalvarLinhaGuia, consImagem, aceites, ajustes = [], onDecidirAjuste, demo, cadastrosPack = null }) {
  const equipe = usuarios.filter(u => u.papel !== "gestor").map(u => ({ u, a: analisarAssiduidade(u.id, registros, faltas) }));
  const ranking = usuarios
    .filter(u => u.papel !== "gestor")
    .map(u => ({ u, g: calcularGamificacao(u.id, registros, faltas) }))
    .map(x => ({ ...x, nv: nivelDe(x.g.total) }))
    .sort((a, b) => b.g.total - a.g.total);
  const pend = justificativas.filter(j => j.status === "pendente").length + atestados.filter(a => a.status === "pendente").length + ferias.filter(f => f.status === "pendente").length + folgas.filter(f => f.status === "pendente").length;
  const nome = (id) => usuarios.find(u => u.id === id)?.nome || id;
  const [grupo, setGrupo] = useState("hoje"); // menu enxuto do gestor: 5 areas em vez de 20 blocos empilhados
  const [filtroAcao, setFiltroAcao] = useState("");
  const [filtroAutor, setFiltroAutor] = useState("");
  const [buscaLog, setBuscaLog] = useState("");
  const acoesDisponiveis = useMemo(() => [...new Set(logs.map(l => l.acao))].sort(), [logs]);
  const logsFiltrados = useMemo(() => logs.filter(l =>
    (!filtroAcao || (filtroAcao === "__sensiveis" ? ACOES_SENSIVEIS.includes(l.acao) : l.acao === filtroAcao))
    && (!filtroAutor || l.userId === filtroAutor)
    && (!buscaLog || `${l.acao} ${l.detalhe} ${nome(l.userId)}`.toLowerCase().includes(buscaLog.toLowerCase()))
  ), [logs, filtroAcao, filtroAutor, buscaLog, usuarios]);
  return (
    <div>
      <h1 style={{ ...S.display, fontSize: 26, margin: 0 }}>Painel do gestor {pend > 0 && <span style={S.tag(C.vermelho, C.preto)}>{pend} pendência(s)</span>}</h1>
      <div className="no-print" role="tablist" aria-label="Áreas do painel" style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0 6px" }}>
        {[["hoje", "📌 Hoje"], ["pessoas", "👥 Pessoas"], ["folha", "💰 Folha e contador"], ["ponto", "⏱ Ponto e conformidade"], ["sistema", "⚙️ Sistema"]].map(([k, rot]) => (
          <button key={k} role="tab" aria-selected={grupo === k} onClick={() => setGrupo(k)} style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 13, background: grupo === k ? C.grafite : "transparent", borderColor: grupo === k ? C.amarelo : "#2f5558" }}>{rot}</button>
        ))}
      </div>
      {grupo === "hoje" && (<>
      {(() => {
        const afetados = usuarios.filter(u => u.papel !== "gestor").map(u => ({ u, imp: impactoMudancaIntervalo(u.id, registros) })).filter(x => x.imp.diasAfetados > 0);
        if (!afetados.length) return null;
        return (
          <div style={{ ...S.card, marginTop: 14, borderLeft: `4px solid ${C.vermelho}`, padding: 14 }}>
            <div style={{ ...S.display, fontSize: 14, color: C.vermelho }}>📌 Revisão necessária: jornada e intervalo corrigidos</div>
            <p style={{ fontSize: 12.5, color: C.branco, margin: "8px 0 0", lineHeight: 1.6 }}>
              Até {fmtData(MUDANCA_INTERVALO.data)} o sistema usava intervalo de <b>2 horas</b> e jornada de <b>8 horas</b>. Os valores reais da empresa são
              <b> 1 hora de intervalo e 9 horas de jornada</b> (8h às 18h). O banco de horas é recalculado ao vivo, então os saldos <b>já estão corretos</b> —
              mas quem registrava a saída e a volta do almoço vinha acumulando <b>1 hora de crédito indevida por dia</b>, que deixou de existir.
              Confira se alguma folga aprovada ou hora extra paga com base no saldo antigo precisa ser acertada.
            </p>
            <div style={{ marginTop: 10 }}>
              {afetados.map(({ u, imp }) => (
                <div key={u.id} style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(191,227,227,.18)", padding: "6px 0", fontSize: 13, gap: 10, flexWrap: "wrap" }}>
                  <span><b>{u.nome}</b> <span style={{ color: C.cinza, fontSize: 12 }}>· {imp.diasAfetados} dia(s) afetado(s)</span></span>
                  <span style={{ color: imp.minutosDiferenca < 0 ? C.vermelho : C.verde, fontWeight: 700 }}>
                    {imp.minutosDiferenca < 0 ? "−" : "+"}{hmm(Math.abs(imp.minutosDiferenca))} no saldo
                  </span>
                </div>
              ))}
            </div>
            <p style={{ fontSize: 12, color: C.cinza, marginTop: 10, lineHeight: 1.5 }}>
              Só entram nesta conta os dias em que o colaborador registrou <b>saída e volta do almoço</b> (4 marcações). Em dias com um único par de marcações o resultado é o mesmo nas duas regras — a correção do intervalo e a da jornada se anulam.
            </p>
          </div>
        );
      })()}
      {(() => {
        /* Resumo da semana. Fica antes do painel de combinados porque serve
           de porta de entrada: uma frase dizendo por onde comecar, e so
           depois os numeros. Sem nota de energia aqui, de proposito. */
        const hojeR = dataISO(new Date());
        const rs = resumoDaSemana(acoes, respostas, atas, usuarios, hojeR);
        const corBorda = !rs.prioridade ? C.verde
          : (rs.prioridade.chave === "travado" || rs.prioridade.chave === "atrasado") ? C.vermelho
          : rs.prioridade.chave === "sem-encontro" ? C.borda : C.amarelo;
        return (
          <div style={{ ...S.card, marginTop: 14, padding: 16, borderLeft: "4px solid " + corBorda }}>
            <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🗒️ Resumo da semana</div>
            <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 12px", lineHeight: 1.6 }}>
              Os últimos {rs.dias} dias do time num lugar só, para você não precisar abrir quatro telas. A nota do check-in de energia não entra aqui: quem responde recebeu a promessa de que você não lê, e time de três pessoas não tem média anônima.
            </p>
            {rs.prioridade ? (
              <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid " + C.borda, borderRadius: 12, padding: 12, marginBottom: 12 }}>
                <div style={{ fontSize: 13, color: C.branco, fontWeight: 700 }}>{rs.prioridade.titulo}</div>
                <div style={{ fontSize: 12.5, color: C.cinza, marginTop: 4, lineHeight: 1.6 }}>{rs.prioridade.texto}</div>
              </div>
            ) : (
              <div style={{ background: "rgba(255,255,255,0.04)", border: "1px solid " + C.borda, borderRadius: 12, padding: 12, marginBottom: 12 }}>
                <div style={{ fontSize: 13, color: C.branco, fontWeight: 700 }}>Nada pedindo sua atenção nesta janela</div>
                <div style={{ fontSize: 12.5, color: C.cinza, marginTop: 4, lineHeight: 1.6 }}>Os rituais aconteceram, ficaram registrados e os combinados estão dentro do prazo. Semana assim também merece ser dita em voz alta na próxima reunião.</div>
              </div>
            )}
            {rs.encontros === 0 ? (
              <p style={{ fontSize: 12.5, color: C.cinza, margin: 0, lineHeight: 1.6 }}>
                Nenhum ritual estava previsto nos últimos {rs.dias} dias úteis. O calendário volta sozinho na próxima segunda.
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {rs.rituais.map((r) => (
                  <div key={r.id + r.data} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", borderTop: "1px solid " + C.borda, paddingTop: 8 }}>
                    <span style={{ fontSize: 15 }}>{r.icone}</span>
                    <span style={{ fontSize: 13, color: C.branco }}>{r.nome}</span>
                    <span style={{ fontSize: 12, color: C.cinza }}>{fmtData(r.data)}</span>
                    <span style={S.tag(r.semRegistro ? C.amarelo : C.verde, "#04181a")}>
                      {r.semRegistro ? "ninguém escreveu" : r.responderam + " de " + r.time + " escreveram"}
                    </span>
                    {!r.semRegistro && r.semAta ? <span style={S.tag(C.cinza, "#04181a")}>sem ata</span> : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
      {(() => {
        /* Acompanhamento dos combinados. De propósito sem nome, sem ranking e
           sem contagem por pessoa: placar de tarefa atrasada é o caminho mais
           curto para o time parar de pedir ajuda em voz alta. */
        const hojeIsoG = dataISO(new Date());
        const ac = acompanhamentoCombinados(acoes, respostas, hojeIsoG);
        return (
          <div style={{ ...S.card, marginTop: 14, padding: 16, borderLeft: "4px solid " + (ac.travados || ac.atrasados ? C.amarelo : C.borda) }}>
            <div style={{ ...S.display, fontSize: 15, color: C.branco }}>🤝 Acompanhamento dos combinados</div>
            <p style={{ fontSize: 12, color: C.cinza, margin: "6px 0 12px", lineHeight: 1.6 }}>
              Números do time inteiro. Aqui não existe nome, nem ranking, nem contagem por pessoa: isto serve para você perceber se o time aceitou trabalho demais, não para cobrar alguém. Quem ficou com o quê aparece no roteiro, onde o próprio time olha junto.
            </p>
            {ac.vazio ? (
              <p style={{ fontSize: 12.5, color: C.cinza, margin: 0, lineHeight: 1.6 }}>
                Nenhum combinado em aberto e nada repetido da reunião passada. Se o time se reuniu e nada saiu escrito, o problema não está neste painel: está na reunião terminar sem ninguém ficar com nada.
              </p>
            ) : (
              <>
                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                  <CartaoNumero rotulo="Em aberto" valor={ac.abertos} nota="combinados que ainda não fecharam" />
                  <CartaoNumero rotulo="Vencem hoje" valor={ac.vencemHoje} cor={ac.vencemHoje ? C.amarelo : C.branco} nota="dá para perguntar hoje, não depois" />
                  <CartaoNumero rotulo="Já venceram" valor={ac.atrasados} cor={ac.atrasados ? C.vermelho : C.branco}
                    nota={ac.atrasados ? "o mais antigo estourou há " + ac.atrasoMaiorDias + (ac.atrasoMaiorDias === 1 ? " dia" : " dias") : "nenhum prazo estourado"} />
                  <CartaoNumero rotulo="Sem dono ou sem prazo" valor={ac.semDono + ac.semPrazo} cor={ac.semDono + ac.semPrazo ? C.amarelo : C.branco} nota="combinado sem dono e sem data é intenção, não combinado" />
                  <CartaoNumero rotulo="Repetidos" valor={ac.travados} cor={ac.travados ? C.vermelho : C.branco} nota="pedidos de ajuda que voltaram na reunião seguinte" />
                </div>
                {ac.travados ? (
                  <p style={{ fontSize: 12.5, color: C.branco, margin: "12px 0 0", lineHeight: 1.6 }}>
                    <b>Leia o número de repetidos antes dos outros.</b> Alguém pediu a mesma ajuda em duas reuniões seguidas e nada mudou. Isso raramente é falta de esforço de quem pediu: costuma ser decisão que só você pode tomar, prioridade que ninguém trocou ou acesso que ninguém liberou. O texto do pedido fica no roteiro do time, não aqui.
                  </p>
                ) : null}
                {ac.atrasados && !ac.travados ? (
                  <p style={{ fontSize: 12.5, color: C.cinza, margin: "12px 0 0", lineHeight: 1.6 }}>
                    Prazo estourado em série quase nunca se resolve cobrando mais rápido. Vale olhar quanto trabalho novo entrou desde a última reunião antes de pedir explicação a alguém.
                  </p>
                ) : null}
              </>
            )}
          </div>
        );
      })()}
      <Detalhes titulo="⚠️ Limites e transparência do sistema">
        <ul style={{ fontSize: 12.5, color: C.branco, margin: "8px 0 0", paddingLeft: 18, lineHeight: 1.6 }}>
          <li><b>Desde 16/12/2026 (fim da escala 6x1, EC 141/2026): 42h semanais</b> — segunda a sexta 8h30–18h24 (8h24 por dia), sem expediente aos sábados. As 8h24 cabem no limite diário de 8h25 da convenção do comércio de BH.</li>
          <li><b>Jornada de 8h/dia</b> (9h às 18h com 1h de intervalo) + sábado de 4h = 44h semanais desde 02/10/2026, dentro do limite da Constituição (art. 7º XIII). Até 01/10/2026 eram 9h/dia + sábado de 5h = 50h semanais; as horas acima de 44h naquele período dependem de acordo de compensação/banco de horas ou pagamento como extraordinárias. Confirme o enquadramento com o advogado trabalhista.</li>
          <li><b>Lembretes de batida</b> viram aviso do celular quando você autoriza (no iPhone é preciso adicionar o app à tela de início) e chegam mesmo com o app fechado, porque o aviso é enviado pelo servidor.</li>
          <li><b>Saída automática (18h em dia de semana, 12h no sábado desde 02/10/2026; antes 13h)</b> depende de uma rotina automática agendada no servidor. Confirme com quem cuida do sistema se a rotina das 23h está ligada.</li>
          <li><b>Biometria (Face ID ou digital)</b> comprova que quem bateu está com o aparelho cadastrado e passou pelo Face ID/digital <b>daquele aparelho</b>. Não é reconhecimento facial contra foto de referência da empresa: qualquer rosto ou digital cadastrado naquele celular consegue bater o ponto.</li>
          <li><b>Conferência no servidor</b> antes de gravar a marcação: o servidor confirma que o pedido veio do aparelho cadastrado, que a biometria foi feita na hora e que ele não é uma cópia de um pedido antigo.</li>
        </ul>
        <p style={{ fontSize: 12, color: C.cinza, margin: "8px 0 0", lineHeight: 1.5 }}>
          Mitigação: cerca geográfica (ativa) + regra no regulamento interno proibindo cadastrar terceiros no aparelho usado pro ponto. Batidas sem verificação ficam sinalizadas (⚠) no espelho e na trilha de auditoria.
        </p>
      </Detalhes>
      <div style={{ ...S.card, marginTop: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 6 }}>
          <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>🎮 Ranking de gamificação</div>
          <div style={{ fontSize: 12, color: C.cinza }}>🎖 somente leitura · sem impacto salarial</div>
        </div>
        {ranking.map((r, i) => (
          <div key={r.u.id} style={{ display: "flex", alignItems: "center", gap: 12, borderTop: "1px solid rgba(191,227,227,.18)", padding: "9px 0" }}>
            <div style={{ ...S.display, fontSize: 18, width: 34, color: i === 0 ? C.amarelo : C.cinza }}>{i === 0 ? "🏆" : `${i + 1}º`}</div>
            <div style={{ fontSize: 22 }}>{r.nv.atual.icone}</div>
            <div style={{ flex: 1 }}>
              <b style={{ fontSize: 14 }}>{r.u.nome}</b>
              <div style={{ fontSize: 12, color: C.cinza }}>{r.nv.atual.nome}{r.g.streak >= 3 ? ` · 🔥 streak de ${r.g.streak} dias` : ""}</div>
              <div style={{ background: "#0f2f33", borderRadius: 999, height: 5, marginTop: 4, maxWidth: 260, overflow: "hidden" }}>
                <div style={{ width: `${Math.min(100, r.nv.progresso * 100)}%`, background: r.nv.atual.cor, height: "100%" }} />
              </div>
            </div>
            <b style={{ ...S.display, fontSize: 18, color: C.branco }}>{r.g.total} pts</b>
          </div>
        ))}
      </div>
      <div style={{ ...S.card, marginTop: 16 }}>
        <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>Equipe — assiduidade (últimos 10 dias)</div>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14, marginTop: 8 }}>
          <thead><tr style={{ color: C.cinza, textAlign: "left" }}><th style={{ padding: 6 }}>Colaborador</th><th>Dias</th><th>Atrasos</th><th>Faltas</th><th>Banco</th><th>Prêmio</th><th>Status</th></tr></thead>
          <tbody>
            {equipe.map(({ u, a }) => {
              const e = elegibilidadePremio(u.id, registros, faltas);
              return (
              <tr key={u.id} style={{ borderTop: "1px solid rgba(191,227,227,.18)" }}>
                <td style={{ padding: 6, fontWeight: 700 }}>{u.nome}</td>
                <td>{a.diasTrab}</td>
                <td style={{ color: a.atrasos >= 3 ? C.vermelho : C.branco }}>{a.atrasos}</td>
                <td style={{ color: a.faltas > 0 ? C.vermelho : C.branco }}>{a.faltas}</td>
                <td style={{ color: a.saldoMin >= 0 ? C.verde : C.vermelho }}>{hmm(a.saldoMin)}</td>
                <td>{e.elegivel ? <span style={S.tag(C.verde, C.preto)}>ELEGÍVEL{e.bonusPontualidade ? " +10%" : ""}</span> : <span style={S.tag(C.vermelho, C.preto)}>NÃO ELEGÍVEL</span>}</td>
                <td>{a.atrasos >= 3 || a.faltas > 0 ? <span style={S.tag(C.vermelho, C.preto)}>ATENÇÃO</span> : a.diasTrab === 0 ? <span style={S.tag("#0f2f33", "#bfe3e3")}>SEM DADOS</span> : <span style={S.tag(C.verde, C.preto)}>OK</span>}</td>
              </tr>
            );})}
          </tbody>
        </table>
      </div>
      </>)}
      {grupo === "pessoas" && <SecaoEquipe usuarios={usuarios} convites={convites} onCriarConvite={onCriarConvite} onSalvarUsuario={onSalvarUsuario} gestorId={gestorId} token={token} examesOcupacionais={examesOcupacionais} {...(cadastrosPack || {})} />}
      {grupo === "pessoas" && <SecaoFolgas folgas={folgas} usuarios={usuarios} registros={registros} faltas={faltas} onDecidir={onDecidirFolga} />}
      {grupo === "folha" && <SecaoFolha {...{ usuarios, folhasPg, adiantamentos, guias, onGerarFolha, onEditarFolha, onFecharFolha, onCriarAdiant, onCancelarAdiant }} />}
      {grupo === "pessoas" && <SecaoCompras {...{ usuarios, compras, folhasPg, demo, meuId: gestorId, noBanco: comprasNoBanco, onRegistrar: onRegistrarCompra, onDecidir: onDecidirCompra, onCancelar: onCancelarCompra }} />}
      {grupo === "pessoas" && <SecaoRescisao usuarios={usuarios} rescisoes={rescisoes} onCriarRescisao={onCriarRescisao} onConfirmarRescisao={onConfirmarRescisao} />}
      {grupo === "pessoas" && <CartaoDespedida usuarios={usuarios} rescisoes={rescisoes} />}
      {grupo === "pessoas" && <SecaoExames usuarios={usuarios} exames={examesOcupacionais} rescisoes={rescisoes} onCriarExame={onCriarExame} onAgendar={onAgendarExame} onConcluir={onConcluirExame} onAbrir={onAbrirArquivo} />}
      {grupo === "pessoas" && <SecaoRecrutamento candidatos={candidatos} onCriar={onCriarCandidato} onMudarStatus={onMudarStatusCandidato} onContratar={onContratarCandidato} onAbrir={onAbrirArquivo} demo={demo} />}
      {grupo === "pessoas" && <SecaoDocumentos usuarios={usuarios} documentos={documentosRH} exames={examesOcupacionais} onAnexar={onAnexarDocumento} onAbrir={onAbrirArquivo} />}
      {grupo === "folha" && <SecaoContabilidade usuarios={usuarios} folhasPg={folhasPg} guias={guias} onRegistrarPagamento={onRegistrarPagamentoGuia} onSalvarLinha={onSalvarLinhaGuia} onAbrir={onAbrirArquivo} demo={demo} />}
      {grupo === "folha" && <SecaoESocial usuarios={usuarios} rescisoes={rescisoes} atestados={atestados} folhasPg={folhasPg} />}
      {grupo === "ponto" && <SecaoLocais locais={locais} onCriar={onCriarLocal} onDesativar={onDesativarLocal} />}
      {grupo === "ponto" && <SecaoImagens usuarios={usuarios} consImagem={consImagem} />}
      {grupo === "pessoas" && <SecaoAgendaRH usuarios={usuarios} exames={examesOcupacionais} ferias={ferias} />}
      {grupo === "ponto" && <SecaoConformidade usuarios={usuarios} registros={registros} />}
      {grupo === "ponto" && <SecaoAjustesPonto ajustes={ajustes} usuarios={usuarios} onDecidir={onDecidirAjuste} />}
      {grupo === "ponto" && <SecaoAceites usuarios={usuarios} aceites={aceites} />}
      {grupo === "sistema" && <SecaoDiagnostico demo={demo} />}
      {grupo === "sistema" && <SecaoBackup demo={demo} dados={{ usuarios, registros, faltas, justificativas, atestados, ferias, folgas, folhasPg, adiantamentos, guias, rescisoes, exames: examesOcupacionais, candidatos, documentos: documentosRH, consImagem, aceites, locais, logs }} />}
      {grupo === "hoje" && (<>
      {[
        ["Justificativas", justificativas, (j) => `${nome(j.userId)} — ${j.texto}`],
        ["Atestados", atestados, (a) => `${nome(a.userId)} — ${a.nome}${a.obs ? " · " + a.obs : ""}`],
        ["Férias", ferias, (f) => `${nome(f.userId)} — ${f.dias} dias a partir de ${fmtData(f.inicio + "T00:00:00")}`],
      ].map(([titulo, lista, render]) => (
        <div key={titulo} style={{ ...S.card, marginTop: 14 }}>
          <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>{titulo}</div>
          {lista.length === 0 ? <p style={{ fontSize: 13, color: C.cinza }}>Nada por aqui.</p> : lista.map(item => (
            <div key={item.id} className="pr-linha-quebra" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(191,227,227,.18)", padding: "8px 0", gap: 10 }}>
              <span style={{ fontSize: 14 }}>{render(item)}</span>
              <span style={{ display: "flex", gap: 8, alignItems: "center", flexShrink: 0 }}>
                <Badge st={item.status} />
                {item.status === "pendente" && <>
                  <button style={{ ...S.btnGhost, borderColor: C.verde, color: C.verde, padding: "6px 12px" }} onClick={() => decidir(titulo, item.id, true)}>Aprovar</button>
                  <button style={{ ...S.btnGhost, borderColor: C.vermelho, color: C.vermelho, padding: "6px 12px" }} onClick={() => decidir(titulo, item.id, false)}>Recusar</button>
                </>}
              </span>
            </div>
          ))}
        </div>
      ))}
      </>)}
      {grupo === "sistema" && (
      <div style={{ ...S.card, marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
          <div style={{ ...S.display, fontSize: 15, color: C.cinza }}>Trilha de auditoria</div>
          <div style={{ fontSize: 12, color: C.cinza }}>{logsFiltrados.length} de {logs.length} evento(s)</div>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
          <select aria-label="Filtrar por tipo de ação" style={{ ...S.input, width: 200, fontSize: 12 }} value={filtroAcao} onChange={e => setFiltroAcao(e.target.value)}>
            <option value="">Todas as ações</option>
            <option value="__sensiveis">⚠ Só ações sensíveis</option>
            {acoesDisponiveis.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
          <select aria-label="Filtrar por autor" style={{ ...S.input, width: 180, fontSize: 12 }} value={filtroAutor} onChange={e => setFiltroAutor(e.target.value)}>
            <option value="">Qualquer autor</option>
            {usuarios.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
          <input aria-label="Buscar na trilha de auditoria" placeholder="Buscar no texto…" style={{ ...S.input, flex: 1, minWidth: 160, fontSize: 12 }} value={buscaLog} onChange={e => setBuscaLog(e.target.value)} />
          <button style={{ ...S.btnGhost, padding: "8px 14px", fontSize: 12 }} onClick={() => {
            const linhas = [["data_hora", "acao", "autor", "detalhe"], ...logsFiltrados.map(l => [fmtDataHora(l.ts), l.acao, nome(l.userId), l.detalhe])];
            const csv = "\uFEFF" + linhas.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
            const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
            const a = document.createElement("a"); a.href = url; a.download = `auditoria-${hojeStr()}.csv`; a.click(); URL.revokeObjectURL(url);
          }}>⬇ Baixar planilha (CSV)</button>
        </div>
        <div style={{ maxHeight: 300, overflowY: "auto", marginTop: 8 }}>
          {logsFiltrados.length === 0 && <p style={{ fontSize: 12, color: C.cinza, padding: "8px 0" }}>Nenhum evento com esses filtros.</p>}
          {logsFiltrados.map((l, i) => (
            <div key={i} style={{ fontSize: 12, color: "#bfe3e3", borderTop: "1px solid rgba(191,227,227,.18)", padding: "6px 0", fontFamily: "monospace", borderLeft: ACOES_SENSIVEIS.includes(l.acao) ? `3px solid ${C.amarelo}` : "none", paddingLeft: ACOES_SENSIVEIS.includes(l.acao) ? 8 : 0 }}>
              {fmtDataHora(l.ts)} · <span style={{ color: ACOES_SENSIVEIS.includes(l.acao) ? C.amarelo : C.cinza }}>{l.acao}</span> · <b>{nome(l.userId)}</b> · {l.detalhe}
            </div>
          ))}
        </div>
      </div>
      )}
    </div>
  );
}
