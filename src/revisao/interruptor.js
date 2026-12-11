// Interruptor do celular (Joel, 09/12/2026; mockup https://claude.ai/artifact/4eE2igETT4zZ1PpiYggDHC, opção B).
// A cópia leve só sobe para o celular quando ele liga: em todos, ou só no vídeo que quer ver. A linha
// `studio-celular-v1` { versao, todos, videos: { slug: { ligado, em } } } é gravada SÓ pelo app (gravação condicional);
// a ponte do Mac só lê. Nada piora: linha ausente ou estranha = todos ligados, o jeito de antes.
// Mensagens, Demandas, o Jota e o editor do Mac nunca olham para isto.

export const LINHA_CELULAR = "studio-celular-v1";
export const MIN_RENDER = 5; // um render do celular leva em média 4,6 min (28 renders de 04 a 09/12)
export const MIN_SUBIR = 1; // converter e subir uma cópia com render em dia

export function chaveDe(valor) {
  if (!valor || typeof valor !== "object" || Array.isArray(valor) || valor.todos !== false) return { todos: true, ligados: new Set() };
  const v = valor.videos && typeof valor.videos === "object" && !Array.isArray(valor.videos) ? valor.videos : {};
  return { todos: false, ligados: new Set(Object.keys(v).filter((s) => v[s]?.ligado === true)) };
}
export const ligadoNo = (chave, slug) => !chave || chave.todos || chave.ligados.has(slug);

// O que o cartão mostra sobre o celular. `det` = o detalhe que a ponte espelha do vídeo (copia, celular, preparo,
// precisaRender). `macLigado` = false quando o Mac está desligado ou dormindo.
// O andamento que a ponte publica (`studio-celular-andamento-v1`, 11/12/2026). Convertendo/enviando valem 20 s (ponte que
// caiu no meio não deixa a barra presa); "pronto" aparece por 1 min, "falhou" por 5 min. Nada de andamento = como antes.
export const ANDAMENTO_VALE = 20000;
const VALE = { convertendo: ANDAMENTO_VALE, enviando: ANDAMENTO_VALE, pronto: 60000, falhou: 5 * 60000 };
const num = (x) => (x === null || x === undefined || x === "" ? null : Number.isFinite(Number(x)) ? Number(x) : null);
export function andamentoDe(a, agora = Date.now()) {
  if (!a || typeof a !== "object" || !VALE[a.etapa]) return null;
  const em = Date.parse(a.em ?? "");
  if (!Number.isFinite(em) || agora - em > VALE[a.etapa] || em - agora > ANDAMENTO_VALE) return null;
  const pct = num(a.pct);
  if ((a.etapa === "convertendo" || a.etapa === "enviando") && pct === null) return null;
  return {
    etapa: a.etapa, pct: pct === null ? null : Math.min(99, Math.max(0, Math.round(pct))),
    falta: num(a.falta) === null ? null : Math.max(1, num(a.falta)), mb: num(a.mb), enviados: num(a.enviados), levou: num(a.levou),
    motivo: typeof a.motivo === "string" ? a.motivo.slice(0, 80) : null, desiste: a.desiste === true,
  };
}
// Só o que ainda vale agora (11/12/2026, Joel: "terminou e a barra não sumiu"): o "pronto" vence em 1 min e o
// "convertendo" sem notícia em 20 s, mas a tela só redesenha quando chega dado novo. O espelho entrega esta cópia
// filtrada e redesenha sozinho na hora da próxima virada (`proximaVirada`).
export function andamentoValido(videos, agora = Date.now()) {
  const r = {};
  if (!videos || typeof videos !== "object") return r;
  for (const [slug, a] of Object.entries(videos)) if (andamentoDe(a, agora)) r[slug] = a;
  return r;
}
// quando a próxima marca vence (ms a partir de agora), ou null se nenhuma está valendo
export function proximaVirada(videos, agora = Date.now()) {
  let menor = null;
  for (const a of Object.values(videos && typeof videos === "object" ? videos : {})) {
    if (!andamentoDe(a, agora)) continue;
    const fim = Date.parse(a.em) + VALE[a.etapa] - agora;
    if (menor === null || fim < menor) menor = fim;
  }
  return menor === null ? null : Math.max(250, menor + 250);
}
// com uma cópia andando, o app pergunta a cada 3 s
export const andamentoVivo = (videos, agora = Date.now()) => !!videos && typeof videos === "object" && Object.values(videos).some((a) => { const x = andamentoDe(a, agora); return x && (x.etapa === "convertendo" || x.etapa === "enviando"); });
// "~40 s", "~1 min", "~3 min"
export function tempoQueFalta(s) {
  if (!Number.isFinite(s) || s <= 0) return null;
  return s < 60 ? `~${Math.max(5, Math.round(s / 5) * 5)} s` : `~${Math.round(s / 60)} min`;
}
// "40 s", "1 min 10 s", "3 min"
export function duracaoCurta(s) {
  if (!Number.isFinite(s) || s < 0) return null;
  const t = Math.round(s), m = Math.floor(t / 60), r = t % 60;
  return m ? `${m} min${r ? ` ${r} s` : ""}` : `${t} s`;
}
const mb = (x) => x.toFixed(1).replace(".", ",");
// pedido só deste vídeo ("Ligar só este") há menos de 3 min: a ponte converte na hora, sem esperar a fila
export const PEDIDO_VALE = 3 * 60000;

export function estadoNoCelular({ slug, det, chave, macLigado = true, agora = Date.now(), andamento = null, pedidoEm = null }) {
  const c = det?.copia;
  const and = andamentoDe(andamento, agora);
  if (and?.etapa === "pronto") { const l = duracaoCurta(and.levou); return { tipo: "acabou", pct: 100, texto: `no celular ✓${l ? ` · levou ${l}` : ""}` }; }
  if (c?.arq && !c.velha) return { tipo: "pronta", texto: "no celular" };
  const ligado = ligadoNo(chave, slug);
  if (!ligado) return c?.arq ? { tipo: "sem", velha: true, texto: "cópia antiga no celular" } : { tipo: "sem", texto: "sem cópia no celular" };
  if (macLigado === false) return { tipo: "mac", texto: "o pedido ficou guardado; sobe quando o Mac voltar" };
  if (and?.etapa === "convertendo") { const t = tempoQueFalta(and.falta); return { tipo: "convertendo", pct: and.pct, texto: `convertendo · ${and.pct}%${t ? ` · ${t}` : ""}` }; }
  if (and?.etapa === "enviando") return { tipo: "subindo", pct: and.pct, texto: `subindo para o celular · ${and.pct}%${and.mb ? ` · ${mb(and.enviados ?? 0)} de ${mb(and.mb)} MB` : ""}` };
  if (and?.etapa === "falhou") return { tipo: "falhou", pct: 0, texto: `não subiu · ${and.motivo || "deu erro"} · ${and.desiste ? "espera um render novo" : "tenta de novo"}` };
  const p = det?.preparo;
  if (p?.etapa === "renderizando") {
    const passou = Math.max(0, (agora - Date.parse(p.desde ?? "")) / 60000) || 0;
    const falta = Math.max(1, Math.round(MIN_RENDER - passou));
    return { tipo: "renderizando", texto: `renderizando primeiro, ~${falta} min` };
  }
  if (p?.etapa === "esperando") return { tipo: "esperando", pct: 0, texto: p.render ? "na vez: o Jota está renderizando outro" : `esperando a fila do Jota${Number.isInteger(p.pos) && p.pos > 0 ? ` · nº ${p.pos}` : ""}` };
  const pe = Date.parse(pedidoEm ?? "");
  if (Number.isFinite(pe) && agora - pe >= -PEDIDO_VALE && agora - pe < PEDIDO_VALE) return { tipo: "esperando", pct: 0, texto: "vai converter na hora" };
  if (c?.velha) return { tipo: "subindo", texto: "cópia nova a caminho" };
  return { tipo: "subindo", texto: "subindo para o celular…" };
}

// "No celular: 2 de 5"
export function contaNoCelular(videos, detalhe) {
  const m = videos.length;
  const n = videos.filter((v) => { const c = detalhe?.[v.slug]?.copia; return c?.arq && !c.velha; }).length;
  return { n, m };
}

// Para o aviso de "Ligar todos": os que ainda não estão no celular, cada um com o que falta fazer, e o total.
export function oQueFalta(videos, detalhe) {
  const itens = videos.filter((v) => { const c = detalhe?.[v.slug]?.copia; return !(c?.arq && !c.velha); }).map((v) => {
    const pr = detalhe?.[v.slug]?.precisaRender;
    return { v, render: pr === true, oque: pr === true ? "renderizar" : pr === false ? "só subir" : "preparar", min: pr === true ? MIN_RENDER : pr === false ? MIN_SUBIR : 3 };
  });
  return { itens, min: itens.reduce((t, x) => t + x.min, 0) };
}

// A mudança que o app grava. `acao`: "todos" (ligar todos), "desligar" (volta a "só os que eu ligar") ou "este" (liga um).
// `emRevisao` = os slugs que ainda estão para revisar: os ligados que já saíram da revisão saem da linha (não servem mais).
export function mudarChave(valor, acao, { slug = null, emRevisao = [], agora = new Date() } = {}) {
  const antes = valor && typeof valor === "object" && !Array.isArray(valor) ? valor : null;
  const velhos = antes?.videos && typeof antes.videos === "object" && !Array.isArray(antes.videos) ? antes.videos : {};
  const videos = {};
  for (const [s, x] of Object.entries(velhos)) if (emRevisao.includes(s) && x?.ligado === true) videos[s] = x;
  const em = agora.toISOString();
  if (acao === "este" && slug) videos[slug] = { ligado: true, em };
  const todos = acao === "todos" ? true : acao === "desligar" ? false : antes ? antes.todos !== false : true;
  return { versao: 1, todos: acao === "este" ? (antes?.todos === false ? false : todos) : todos, videos, mudado: em };
}
