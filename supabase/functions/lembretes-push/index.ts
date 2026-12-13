/* =========================================================================
   PONTO RENOVAR - lembretes-push
   Manda o lembrete de batida como AVISO DO CELULAR mesmo com o app fechado.
   Quem chama e o pg_cron (8h, 9h, 12h e 13h de Brasilia); a funcao decide
   quem esta devendo batida e dispara o Web Push para os aparelhos inscritos.

   Regras espelhadas do app (ponto-renovar.jsx):
     8h  sem nenhuma batida  -> "Hora de bater o ponto"
     9h  sem nenhuma batida  -> "Entrada ainda nao registrada"
     12h com 1 batida        -> "Saida pro almoco"   (so seg-sex)
     13h com 2 batidas       -> "Volta do almoco"    (so seg-sex)
   Domingo e feriado nacional nao geram lembrete.

   Alem das batidas, esta funcao manda o aviso das reunioes do time. O cron
   chama com {"etapa":"reuniao_saida"} no fim da tarde e com
   {"etapa":"reuniao_chegada"} de manha: assim cada reuniao avisa duas vezes,
   ao sair no dia anterior e ao chegar no dia, sempre dizendo o horario, a
   duracao e a pauta prevista. O calendario e o mesmo do app (RITUAIS).

   Trava: push_lembretes_log tem chave (usuario_id, dia, etapa), entao ninguem
   recebe o mesmo aviso duas vezes, mesmo que o cron rode repetido.
   Segredos usados: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT.
   ========================================================================= */
import webpush from "npm:web-push@3.6.7";

const SB_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const VAPID_PUB = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIV = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJ = Deno.env.get("VAPID_SUBJECT") ?? "mailto:cleitonfernandes.ceo@gmail.com";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};


/* Os ids ent8/ent9 sao os mesmos de antes (a trava push_lembretes_log guarda esse texto):
   "ent8" = primeiro aviso da entrada, "ent9" = segundo aviso (entrada ainda nao registrada).
   A hora da entrada mudou em 02/10/2026: dia de semana abre as 9h, sabado as 8h. */
const HORARIO_NOVO_DESDE = "2026-10-02";
/* 02/11/2026: dia de semana abre as 8h30. 16/12/2026 (fim da 6x1, grade escolhida pelo dono em 13/12/2026,
   NAO DESFAZER): segunda a sexta 8h30 as 18h24 (8h24, dentro das 8h25 da convencao) e sabado sem expediente. */
const HORARIO_LANCHE_DESDE = "2026-11-02";
const JORNADA_42H_DESDE = "2026-12-16";
/* 13/11/2026 (pedido do dono): pausa da tarde PRE-ASSINALADA 17h-17h30 de seg-sex. Avisos:
   16h50 (pausa as 17h) e 17h20 (retorno as 17h30) para quem esta na tarde (3 batidas);
   17h50 e 18h06 (so se ainda nao bateu) para quem ainda nao registrou a saida.
   A saida NUNCA e marcada pelo sistema (Portaria 671/2021 veda marcacao automatica). */
const LANCHE_PRE_DESDE = "2026-11-13";
/* Minuto do dia em que o expediente abre (null = sem expediente). */
const aberturaMin = (dia, dow) => {
  if (dow === 0) return null;
  if (dia >= JORNADA_42H_DESDE) return dow === 6 ? null : 510;
  if (dia >= HORARIO_LANCHE_DESDE) return dow === 6 ? 480 : 510;
  if (dia >= HORARIO_NOVO_DESDE) return dow >= 1 && dow <= 5 ? 540 : 480;
  return 480;
};
const horaDeAbrir = (dia, dow) => Math.floor((aberturaMin(dia, dow) ?? 480) / 60);
const hhmm = (m) => Math.floor(m / 60) + ":" + String(m % 60).padStart(2, "0");
const ETAPAS = {
  ent8: { titulo: "⏰ Hora de bater o ponto", corpo: (abre) => "Seu expediente comecou as " + hhmm(abre) + " — registre sua entrada.", batidas: 0 },
  ent9: { titulo: "⏰ Entrada ainda nao registrada", corpo: (abre) => "Ja passa das " + hhmm(abre + 60) + " e sua entrada de hoje nao foi registrada.", batidas: 0 },
  alm12: { titulo: "🍽 Saida pro almoco", corpo: () => "Lembre de registrar a saida pro intervalo.", batidas: 1 },
  alm13: { titulo: "🍽 Volta do almoco", corpo: () => "Lembre de registrar o retorno do intervalo.", batidas: 2 },
  lan1650: { titulo: "☕ Pausa as 17h", corpo: () => "Sua pausa de 30 min e pre-assinalada: das 17h00 as 17h30. Nao precisa bater.", batidas: 3 },
  lan1720: { titulo: "☕ Retorno as 17h30", corpo: () => "Sua pausa termina as 17h30 — hora de voltar. Nao precisa bater o retorno.", batidas: 3 },
  sai1750: { titulo: "🏁 Saida as 18h", corpo: () => "Seu expediente termina as 18h00. Lembre de registrar a saida no app.", impar: true },
  sai1806: { titulo: "🏁 Saida ainda nao registrada", corpo: () => "Ja passa das 18h e sua saida de hoje nao foi registrada. Registre agora no app.", impar: true },
  /* Desde 16/12/2026 a saida e as 18h24: avisos as 18h14 e 18h30 (jobs lembretes-saida-1814 e -1830). */
  sai1814: { titulo: "🏁 Saida as 18h24", corpo: () => "Seu expediente termina as 18h24. Lembre de registrar a saida no app.", impar: true },
  sai1830: { titulo: "🏁 Saida ainda nao registrada", corpo: () => "Ja passa das 18h24 e sua saida de hoje nao foi registrada. Registre agora no app.", impar: true },
};
/* Qual aviso corresponde a esta hora. O cron passa aos :05 e :35; o 1o aviso sai na meia hora
   depois da abertura e o 2o uma hora depois (a trava do push_lembretes_log impede repetir). */
const etapaDaHora = (dia, dow, hora, minuto = 0) => {
  const abre = aberturaMin(dia, dow);
  if (abre != null) {
    const agora = hora * 60 + minuto;
    if (agora >= abre && agora < abre + 30) return "ent8";
    if (agora >= abre + 60 && agora < abre + 90) return "ent9";
  }
  if (hora === 12) return "alm12";
  if (hora === 13) return "alm13";
  if (dia >= LANCHE_PRE_DESDE && dow >= 1 && dow <= 5) {
    const agora = hora * 60 + minuto;
    if (agora >= 16 * 60 + 45 && agora < 17 * 60) return "lan1650";
    if (agora >= 17 * 60 + 15 && agora < 17 * 60 + 30) return "lan1720";
    if (dia >= JORNADA_42H_DESDE) {
      if (agora >= 18 * 60 + 10 && agora < 18 * 60 + 20) return "sai1814";
      if (agora >= 18 * 60 + 25 && agora < 18 * 60 + 40) return "sai1830";
      return undefined;
    }
    if (agora >= 17 * 60 + 45 && agora < 18 * 60) return "sai1750";
    if (agora >= 18 * 60 + 5 && agora < 18 * 60 + 20) return "sai1806";
  }
  return undefined;
};

/* ---------- reunioes do time ----------
   Espelho de RITUAIS/reunioesDoDia do ponto-renovar.jsx. O calendario e
   deterministico (nao ha tabela de agenda): segunda tem o planejamento,
   segunda de semana ISO par tem tambem a quinzenal, e a ultima sexta do mes
   tem a retrospectiva. Se mudar no app, mude aqui - os testes conferem. */
const RITUAIS = [
  { id: "semanal", icone: "🗓", nome: "Planejamento da semana", inicio: "09:15", duracaoMin: 45,
    pauta: "check-in de energia, metas da semana e dependencias" },
  { id: "quinzenal", icone: "🧩", nome: "Resolucao de problemas - 3 Pilares", inicio: "14:00", duracaoMin: 60,
    pauta: "o maior gargalo dos ultimos 15 dias visto pelos tres pilares" },
  { id: "mensal", icone: "📊", nome: "Retrospectiva do mes", inicio: "15:00", duracaoMin: 60,
    pauta: "numeros do mes e elogios profissionais direcionados" },
];
const QUINZENAL_PARIDADE = 0; // semanas ISO pares levam a quinzenal

const DIAS = ["domingo", "segunda-feira", "terca-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sabado"];
const emUTC = (iso) => new Date(iso + "T12:00:00Z");
const somaDias = (iso, n) => { const d = emUTC(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

function semanaISO(iso) {
  const a = emUTC(iso);
  const dia = a.getUTCDay() || 7;
  a.setUTCDate(a.getUTCDate() + 4 - dia);
  const ini = Date.UTC(a.getUTCFullYear(), 0, 1);
  return Math.ceil(((a.getTime() - ini) / 86400000 + 1) / 7);
}
function ehUltimaSexta(iso) {
  const d = emUTC(iso);
  const fim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0, 12));
  while (fim.getUTCDay() !== 5) fim.setUTCDate(fim.getUTCDate() - 1);
  return fim.getUTCDate() === d.getUTCDate();
}
function reunioesDoDia(iso) {
  const out = [];
  const d = emUTC(iso);
  if (d.getUTCDay() === 1) {
    out.push(RITUAIS[0]);
    if (semanaISO(iso) % 2 === QUINZENAL_PARIDADE) out.push(RITUAIS[1]);
  }
  if (ehUltimaSexta(iso)) out.push(RITUAIS[2]);
  return out;
}
/* Primeiro dia com reuniao na janela, pulando domingo e feriado. */
function proximaReuniao(isoInicio, dias, feriados) {
  for (let i = 0; i < dias; i++) {
    const d = somaDias(isoInicio, i);
    if (emUTC(d).getUTCDay() === 0 || feriados.has(d)) continue;
    const lista = reunioesDoDia(d);
    if (lista.length) return { dia: d, reunioes: lista };
  }
  return null;
}
/* Na sexta o aviso diz "segunda-feira, 10/08" - nunca "amanha" mentindo. */
function rotuloDia(alvo, base) {
  const dif = Math.round((emUTC(alvo).getTime() - emUTC(base).getTime()) / 86400000);
  if (dif === 0) return "hoje";
  if (dif === 1) return "amanha";
  const d = emUTC(alvo);
  return DIAS[d.getUTCDay()] + ", " + String(d.getUTCDate()).padStart(2, "0") + "/" + String(d.getUTCMonth() + 1).padStart(2, "0");
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

async function rest(path, init = {}) {
  const r = await fetch(SB_URL + "/rest/v1/" + path, {
    ...init,
    headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(path + " -> " + r.status + " " + txt);
  return txt ? JSON.parse(txt) : [];
}

/* O banco roda em UTC; o expediente e em horario de Brasilia. */
function agoraSP() {
  const p = {};
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit",
    day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date()).forEach((x) => { p[x.type] = x.value; });
  const dia = p.year + "-" + p.month + "-" + p.day;
  return { dia, hora: Number(p.hour), minuto: Number(p.minute), dow: new Date(dia + "T12:00:00Z").getUTCDay() };
}

/* As batidas reais ficam em "marcacoes" (REP-P). registros_ponto e legado e esta vazio. */
async function batidasDoDia(dia) {
  const amanha = somaDias(dia, 1);
  const lista = await rest("marcacoes?select=usuario_id&ts=gte." + dia + "T00:00:00-03:00&ts=lt." + amanha + "T00:00:00-03:00");
  const n = {};
  for (const m of lista) n[m.usuario_id] = (n[m.usuario_id] || 0) + 1;
  return n;
}

async function enviar(inscricoes, payload) {
  let ok = 0;
  for (const i of inscricoes) {
    const alvo = { endpoint: i.endpoint, keys: { p256dh: i.p256dh, auth: i.auth } };
    try {
      await webpush.sendNotification(alvo, JSON.stringify(payload), { TTL: 1800, urgency: "high" });
      ok++;
      await rest("push_inscricoes?id=eq." + i.id, {
        method: "PATCH", headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ visto_em: new Date().toISOString(), falhas: 0 }),
      }).catch(() => {});
    } catch (e) {
      const st = e && e.statusCode;
      /* 404/410 = aparelho desinstalou o app ou revogou o aviso: limpa a inscricao */
      if (st === 404 || st === 410) {
        await rest("push_inscricoes?id=eq." + i.id, { method: "DELETE", headers: { Prefer: "return=minimal" } }).catch(() => {});
      } else {
        await rest("push_inscricoes?id=eq." + i.id, {
          method: "PATCH", headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ falhas: (i.falhas ?? 0) + 1 }),
        }).catch(() => {});
      }
    }
  }
  return ok;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (!VAPID_PUB || !VAPID_PRIV) return json({ erro: "faltam os segredos VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY" }, 500);
  webpush.setVapidDetails(VAPID_SUBJ, VAPID_PUB, VAPID_PRIV);

  let corpo = {};
  try { corpo = await req.json(); } catch (e) { corpo = {}; }

  /* Modo teste: manda um aviso so para os aparelhos de quem chamou. */
  if (corpo && corpo.teste) {
    let uid = "";
    try {
      const jwt = (req.headers.get("Authorization") ?? "").split(" ").pop() ?? "";
      const meio = jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      uid = JSON.parse(atob(meio)).sub ?? "";
    } catch (e) { uid = ""; }
    if (!uid) return json({ erro: "o teste exige o token de um usuario logado" }, 401);
    const insc = await rest("push_inscricoes?select=*&usuario_id=eq." + uid);
    const enviados = await enviar(insc, {
      titulo: "🔔 Teste de aviso", corpo: "Deu certo: o Ponto Renovar consegue avisar voce com o app fechado.",
      etapa: "teste", url: "./",
    });
    return json({ modo: "teste", aparelhos: insc.length, enviados });
  }

  const { dia, hora, minuto, dow } = agoraSP();
  const etapa = (corpo && corpo.etapa) || etapaDaHora(dia, dow, hora, minuto);

  /* ---------- aviso das reunioes do time ----------
     Cada reuniao avisa duas vezes: ao sair no dia anterior e ao chegar no
     dia. Os dois avisos dizem qual ritual, a que horas, quanto dura e a
     pauta prevista - o objetivo e ninguem chegar sem saber o que sera
     alinhado. Chamado pelo cron com {"etapa":"reuniao_saida"} no fim da
     tarde e {"etapa":"reuniao_chegada"} de manha. */
  if (etapa === "reuniao_saida" || etapa === "reuniao_chegada") {
    if (dow === 0) return json({ dia, etapa, ignorado: "domingo" });
    const feriadosLista = await rest("feriados_nacionais?select=data&data=gte." + dia + "&data=lte." + somaDias(dia, 6));
    const feriados = new Set(feriadosLista.map((f) => f.data));
    if (feriados.has(dia)) return json({ dia, etapa, ignorado: "feriado" });

    /* Chegada olha o proprio dia; saida olha os 3 dias seguintes, para que a
       sexta ja enxergue a segunda sem depender de feriado nenhum. */
    const doDia = reunioesDoDia(dia);
    const alvo = etapa === "reuniao_chegada"
      ? (doDia.length ? { dia, reunioes: doDia } : null)
      : proximaReuniao(somaDias(dia, 1), 3, feriados);
    if (!alvo) return json({ dia, etapa, ignorado: "nenhuma reuniao na janela" });

    const rotulo = rotuloDia(alvo.dia, dia);
    const nomes = alvo.reunioes.map((r) => r.icone + " " + r.nome).join(" + ");
    const pauta = alvo.reunioes
      .map((r) => r.nome + " as " + r.inicio + ", " + r.duracaoMin + " min - pauta: " + r.pauta)
      .join(" | ");
    const titulo = etapa === "reuniao_chegada" ? "🗓 Hoje tem " + nomes : "📌 Antes de ir: " + nomes;
    const corpoAviso = (etapa === "reuniao_chegada" ? "Comeca hoje: " : "Fica pra " + rotulo + ": ") + pauta + ".";

    const [pessoas, regs, jaAvisados, todasInsc] = await Promise.all([
      rest("usuarios?select=id,nome&ativo=is.true"),
      batidasDoDia(dia),
      rest("push_lembretes_log?select=usuario_id&etapa=eq." + etapa + "&dia=eq." + dia),
      rest("push_inscricoes?select=*"),
    ]);
    const jaFoi = new Set(jaAvisados.map((r) => r.usuario_id));
    const porPessoa = {};
    for (const i of todasInsc) (porPessoa[i.usuario_id] = porPessoa[i.usuario_id] || []).push(i);

    /* O aviso de saida procura quem ja bateu a saida; quem nunca bate recebe
       na ultima passada do dia. O de chegada segue a mesma logica na entrada. */
    const naHora = (n) => etapa === "reuniao_saida"
      ? ((n > 0 && n % 2 === 0) || hora >= 19)
      : (n > 0 || hora >= horaDeAbrir(dia, dow) + 1);

    const feitos = [];
    for (const p of pessoas) {
      if (jaFoi.has(p.id)) continue;
      if (!naHora(regs[p.id] || 0)) continue;
      const insc = porPessoa[p.id] || [];
      if (!insc.length) continue;
      const gravou = await rest("push_lembretes_log?on_conflict=usuario_id,dia,etapa", {
        method: "POST",
        headers: { Prefer: "return=representation,resolution=ignore-duplicates" },
        body: JSON.stringify([{ usuario_id: p.id, dia, etapa, aparelhos: insc.length }]),
      });
      if (!gravou.length) continue;
      const enviados = await enviar(insc, { titulo, corpo: corpoAviso, etapa, url: "./?ir=time" });
      feitos.push({ nome: p.nome, aparelhos: insc.length, enviados });
    }
    return json({ dia, hora, etapa, reuniao: alvo.dia, avisados: feitos.length, detalhe: feitos });
  }

  /* ---------- aviso ao gestor: saida de hoje nao registrada ----------
     Chamado pelo cron das 18h40 (seg-sex, horario de Brasilia) com
     {"etapa":"gestor_esquecida"}. Entra quem tem numero impar de batidas no
     dia (entrada sem saida). So avisa o gestor: nao grava marcacao, nao muda
     batida, folha ou valor. Trava: push_lembretes_log (usuario do gestor, dia, etapa). */
  if (etapa === "gestor_esquecida") {
    if (dow === 0) return json({ dia, etapa, ignorado: "domingo" });
    if (aberturaMin(dia, dow) == null) return json({ dia, etapa, ignorado: "dia sem expediente" });
    const feriado = await rest("feriados_nacionais?select=nome&data=eq." + dia);
    if (feriado.length) return json({ dia, etapa, ignorado: "feriado: " + feriado[0].nome });
    const [usuarios, regs, jaAvisados, inscricoes] = await Promise.all([
      rest("usuarios?select=id,nome,papel&ativo=is.true"),
      batidasDoDia(dia),
      rest("push_lembretes_log?select=usuario_id&etapa=eq." + etapa + "&dia=eq." + dia),
      rest("push_inscricoes?select=*"),
    ]);
    const esquecidos = usuarios.filter((u) => (regs[u.id] || 0) % 2 === 1).map((u) => u.nome);
    if (!esquecidos.length) return json({ dia, etapa, esquecidos: 0, avisados: 0 });
    const lista = esquecidos.slice(0, 5).join(", ") + (esquecidos.length > 5 ? " e mais " + (esquecidos.length - 5) : "");
    const titulo = "⚠️ Saída de hoje não registrada";
    const corpoAviso = esquecidos.length === 1
      ? lista + " ainda não registrou a saída de hoje. Confira no painel do gestor."
      : esquecidos.length + " pessoas ainda não registraram a saída de hoje: " + lista + ". Confira no painel do gestor.";
    const porUsuario = {};
    for (const i of inscricoes) (porUsuario[i.usuario_id] = porUsuario[i.usuario_id] || []).push(i);
    const feitos = [];
    for (const g of usuarios.filter((u) => u.papel === "gestor")) {
      if (jaAvisados.some((r) => r.usuario_id === g.id)) continue;
      const insc = porUsuario[g.id] || [];
      if (!insc.length) continue;
      const gravou = await rest("push_lembretes_log?on_conflict=usuario_id,dia,etapa", {
        method: "POST",
        headers: { Prefer: "return=representation,resolution=ignore-duplicates" },
        body: JSON.stringify([{ usuario_id: g.id, dia, etapa, aparelhos: insc.length }]),
      });
      if (!gravou.length) continue;
      const enviados = await enviar(insc, { titulo, corpo: corpoAviso, etapa, url: "./" });
      feitos.push({ aparelhos: insc.length, enviados });
    }
    return json({ dia, hora, etapa, esquecidos: esquecidos.length, avisados: feitos.length, detalhe: feitos });
  }
  if (!etapa || !ETAPAS[etapa]) return json({ dia, hora, ignorado: "fora das faixas de lembrete (9h e 10h em dia de semana, 8h e 9h no sabado, 12h e 13h)" });
  if (dow === 0) return json({ dia, etapa, ignorado: "domingo" });
  if ((etapa === "alm12" || etapa === "alm13" || etapa.startsWith("lan") || etapa.startsWith("sai")) && dow === 6) return json({ dia, etapa, ignorado: "sabado e turno unico" });
  if (aberturaMin(dia, dow) == null) return json({ dia, etapa, ignorado: "dia sem expediente" });
  const feriado = await rest("feriados_nacionais?select=nome&data=eq." + dia);
  if (feriado.length) return json({ dia, etapa, ignorado: "feriado: " + feriado[0].nome });

  const cfg = ETAPAS[etapa];
  const [usuarios, regs, jaAvisados, inscricoes] = await Promise.all([
    rest("usuarios?select=id,nome&ativo=is.true"),
    batidasDoDia(dia),
    rest("push_lembretes_log?select=usuario_id&etapa=eq." + etapa + "&dia=eq." + dia),
    rest("push_inscricoes?select=*"),
  ]);
  const feito = new Set(jaAvisados.map((r) => r.usuario_id));
  const porUsuario = {};
  for (const i of inscricoes) (porUsuario[i.usuario_id] = porUsuario[i.usuario_id] || []).push(i);

  const detalhe = [];
  for (const u of usuarios) {
    if (feito.has(u.id)) continue;
    const n = regs[u.id] || 0;
    if (cfg.impar ? n % 2 === 0 : n !== cfg.batidas) continue;
    const insc = porUsuario[u.id] || [];
    if (!insc.length) continue;
    /* Grava a trava ANTES de mandar: se outra execucao ja gravou, ninguem repete. */
    const gravou = await rest("push_lembretes_log?on_conflict=usuario_id,dia,etapa", {
      method: "POST",
      headers: { Prefer: "return=representation,resolution=ignore-duplicates" },
      body: JSON.stringify([{ usuario_id: u.id, dia, etapa, aparelhos: insc.length }]),
    });
    if (!gravou.length) continue;
    const enviados = await enviar(insc, { titulo: cfg.titulo, corpo: cfg.corpo(aberturaMin(dia, dow) ?? 480), etapa, url: "./" });
    detalhe.push({ nome: u.nome, aparelhos: insc.length, enviados });
  }
  return json({ dia, hora, etapa, avisados: detalhe.length, detalhe });
});
