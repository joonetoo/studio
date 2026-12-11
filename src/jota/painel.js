// Painel "Com o Jota" da Revisão no Mac (Studio novo, etapa 2, 11/12/2026). Contas puras, sem tela e sem nuvem.
// Só junta o que o app já lê: a lista de conversas (espelho da ponte), os renders (sinal do Mac), o "agora" de cada
// conversa (studio-jota-agora-v1) e a conversa do próprio Jota. Nada de dado novo.
import { agenciaDe, nomeUnico } from "../revisao/logica.js";
import { estadoNoCelular } from "../revisao/interruptor.js";

export const ESPERANDO_RESPOSTA = "esperando sua resposta no Claude"; // o mesmo texto da ponte (scripts/espiar.mjs)
const PERGUNTA = "O Jota está te perguntando";

// a conversa do Jota está parada numa pergunta? (a ponte põe o cartão de pergunta do Claude como fala "❓ O Jota está
// te perguntando…" e, depois da resposta, "✅ Você respondeu: …")
export function perguntaDoJota(falas) {
  const ult = (Array.isArray(falas) ? falas : []).filter((m) => m && m.q !== "p" && m.q !== "e" && m.q !== "ev").at(-1);
  const t = String(ult?.texto ?? "");
  if (!t.includes(PERGUNTA) || /✅ Você respondeu|\(Fechada sem resposta\.\)/.test(t)) return null;
  const linhas = t.split("\n").map((l) => l.trim()).filter(Boolean);
  const outra = linhas.find((l) => !l.includes(PERGUNTA));
  return { texto: outra ? outra.replace(/^❓\s*/, "") : "Ele está esperando sua resposta no Claude.", t: ult.t ?? null };
}

// quem precisa do Joel agora: a conversa do Jota com pergunta aberta e as conversas filhas paradas no cartão de pergunta
export function quemPrecisa({ lista, agoras, falas }) {
  const r = [];
  const p = perguntaDoJota(falas);
  if (p) r.push({ id: "jota", nome: "Jota", texto: p.texto, doJota: true });
  for (const g of lista?.grupos ?? []) for (const x of g.itens) {
    if (agoras?.conversas?.[x.id]?.agora === ESPERANDO_RESPOSTA) r.push({ id: x.id, nome: x.nome, texto: "Está parado esperando sua resposta no Claude.", item: x });
  }
  return r;
}

const nomeSemAgencia = (n) => String(n ?? "").replace(/^(WIDE|F[ÁA]BIO|WAD|AVULSO)\s*·\s*/i, "");
const TIPO_RENDER = { previa: "Prévia para revisar", celular: "Cópia para o celular", render: "Render" };

// Etapa 8 (11/12/2026): "pronto por volta de" que a ponte calcula pela mediana de cada etapa (`previsto` em
// studio-jota-agora-v1). Vira "~N min"; some quando não vem (ponte antiga, sem base) ou quando a hora já passou.
export function minDoPrevisto(previsto, agora = Date.now()) {
  const t = Date.parse(previsto);
  if (!Number.isFinite(t)) return null;
  const m = Math.round((t - agora) / 60000);
  return m >= 1 ? m : null;
}
// junta o "falta" do render (exato) com o da previsão (vídeo inteiro até a revisão): o maior dos dois
export const minJunto = (render, previsto) => (render != null && previsto != null ? Math.max(render, previsto) : render ?? previsto ?? null);

// A cópia leve do celular de cada vídeo em revisão (11/12/2026, Joel: "acompanhar cada etapa"): só as etapas que andam
// (na fila com nº ou "na hora", convertendo, subindo com %, pronto, falhou). "Subindo…" sem número, renderizando (o render
// já aparece) e "no celular" ficam fora. Mesmo texto do card da Revisão (`estadoNoCelular`).
const ETAPAS_VISTAS = new Set(["esperando", "convertendo", "acabou", "falhou"]);
const CURTO = { esperando: "na fila", acabou: "pronto ✓", falhou: "não subiu" };
export function copiasAgora({ videos, detalhe, chave, andamento, celular, macLigado = true, agora = Date.now() }) {
  const r = [];
  for (const v of Array.isArray(videos) ? videos : []) {
    if (!v?.slug || v.aprovado) continue;
    const est = estadoNoCelular({ slug: v.slug, det: detalhe?.[v.slug], chave, macLigado, agora, andamento: andamento?.[v.slug],
      pedidoEm: celular?.todos === false ? celular?.videos?.[v.slug]?.em : null });
    if (!est || !(ETAPAS_VISTAS.has(est.tipo) || (est.tipo === "subindo" && Number.isFinite(est.pct)))) continue;
    r.push({ slug: v.slug, video: nomeUnico(v), tipo: est.tipo, pct: est.pct, texto: est.texto,
      curto: CURTO[est.tipo] ?? `${est.pct}%` });
  }
  return r;
}

// o painel: editando (com o render do mesmo vídeo junto, quando há), os outros renders e a fila
// `outros` = o que roda fora da fila de render (subida para o Drive, cópia, zip; `andamentosAgora`), etapa 8
// `copias` (copiasAgora): a cópia do celular vai para o card do vídeo em Editando; senão, para "Renders e envios"
export function painelComJota({ lista, renders = [], agoras = null, outros = [], copias = [], agora = Date.now() }) {
  const grupo = (id) => lista?.grupos?.find((g) => g.id === id)?.itens ?? [];
  const usados = new Set();
  const copiasUsadas = new Set();
  const editando = grupo("fazendo").map((x) => {
    const rd = renders.find((r) => r.video && r.video === x.nome && !usados.has(r.chave)) ?? null;
    if (rd) usados.add(rd.chave);
    const frase = agoras?.conversas?.[x.id]?.agora;
    const cp = (Array.isArray(copias) ? copias : []).find((c) => c.video && c.video === x.nome && !copiasUsadas.has(c.slug)) ?? null;
    if (cp) copiasUsadas.add(cp.slug);
    return {
      copia: cp ? { texto: cp.texto, pct: cp.pct, tipo: cp.tipo } : null,
      id: x.id, item: x, nome: nomeSemAgencia(x.nome), ag: agenciaDe({ titulo: x.nome }), etiqueta: x.etiqueta,
      agora: frase && frase !== "pensando" && frase !== ESPERANDO_RESPOSTA ? frase : frase === "pensando" ? "pensando" : null,
      pct: rd?.pct ?? null, min: minJunto(rd?.min ?? null, minDoPrevisto(agoras?.conversas?.[x.id]?.previsto, agora)), render: rd ? `${TIPO_RENDER[rd.tipo] ?? "Render"} ${Number.isFinite(rd.pct) ? `${Math.floor(rd.pct)}%` : "preparando"}` : null,
    };
  });
  const envios = renders.filter((r) => !usados.has(r.chave)).map((r) => ({
    chave: r.chave, titulo: `${TIPO_RENDER[r.tipo] ?? "Render"} · ${nomeSemAgencia(r.video ?? r.nome)}`, pct: r.pct, min: r.min, tipo: r.tipo,
    ag: r.video ? agenciaDe({ titulo: r.video }) : null, linha: r.linha,
    estado: Number.isFinite(r.pct) ? `${Math.floor(r.pct)}%` : "preparando",
  }));
  const soltas = (Array.isArray(copias) ? copias : []).filter((c) => !copiasUsadas.has(c.slug)).map((c) => ({
    chave: `cel-${c.slug}`, titulo: `Cópia para o celular · ${nomeSemAgencia(c.video)}`, pct: c.pct, min: null, tipo: "celular",
    // pronto: barra verde e parada (a cor da agência é de coisa andando); some em 1 min, igual ao card
    ag: c.tipo === "acabou" ? "pronto" : agenciaDe({ titulo: c.video }), linha: null, estado: c.curto, detalhe: c.texto, etapa: c.tipo,
  }));
  const nEnviando = (Array.isArray(outros) ? outros : []).length + soltas.length;
  for (const a of Array.isArray(outros) ? outros : []) envios.push(a);
  for (const a of soltas) envios.push(a);
  const fila = [...grupo("esperando"), ...grupo("fila")].map((x) => ({ id: x.id, item: x, nome: nomeSemAgencia(x.nome), ag: agenciaDe({ titulo: x.nome }), etiqueta: x.etiqueta }));
  const partes = [`editando ${editando.length}`];
  const nRenders = envios.length - nEnviando;
  if (nRenders) partes.push(`${nRenders === 1 ? "1 render" : `${nRenders} renders`}`);
  if (nEnviando) partes.push(`${nEnviando === 1 ? "1 envio" : `${nEnviando} envios`}`);
  partes.push(`${fila.length} na fila`);
  return { editando, envios, fila, nRenders, nEnviando, resumo: partes.join(" · ") };
}

// "ficou pronta": conversas que entraram agora em "Prontos para você" (comparando com a leitura anterior).
// Na primeira leitura (`antes` null) nada é novo.
export function prontasNovas(antes, lista) {
  const agora = (lista?.grupos?.find((g) => g.id === "voce")?.itens ?? []).map((x) => x.id);
  if (!antes) return { novas: [], ids: agora };
  const visto = new Set(antes);
  return { novas: (lista?.grupos?.find((g) => g.id === "voce")?.itens ?? []).filter((x) => !visto.has(x.id)), ids: agora };
}
