// "Com o Jota" (Joel, 06/12/2026, mockup aprovado: https://claude.ai/artifact/JVSNrdsmu344LAGf7yaP99).
// Mandou os ajustes de um vídeo: ele fecha, sai de "Para revisar" e fica apagado no fim da lista, andando de etapa
// (enviado ao Jota → esperando a vez / em ajuste → renderizando). Quando volta (👀 com entrega nova), aparece normal com
// o selo da rodada. Tudo aqui é conta em cima do que já existe: o emoji da conversa do vídeo (espelho da ponte), o render
// que está rodando e uma marca "acabei de mandar" guardada NESTE aparelho (só ela é gravada, e só no aparelho).
import { estaParaRevisar, rendersAgora } from "./logica.js";

export const CHAVE_ENVIADOS = "studio-revisao-enviados";
const VALIDADE_MS = 6 * 3600e3; // marca esquecida (o Jota nunca pegou): depois de 6 h o vídeo volta a ser só "para revisar"
const tem = (emoji, base) => String(emoji ?? "").startsWith(base);

// ---------- a marca "acabei de mandar" (só neste aparelho) ----------
export function lerEnviados(ls = globalThis.localStorage) {
  try { const o = JSON.parse(ls?.getItem(CHAVE_ENVIADOS) ?? "{}"); return o && typeof o === "object" && !Array.isArray(o) ? o : {}; }
  catch { return {}; }
}
function gravarEnviados(o, ls = globalThis.localStorage) {
  try { ls?.setItem(CHAVE_ENVIADOS, JSON.stringify(o)); } catch { /* sem lugar: vale só até fechar */ }
  try { globalThis.dispatchEvent?.(new Event(CHAVE_ENVIADOS)); } catch { /* fora do navegador */ } // a casca refaz o número da aba
}
// desde = a entrega que o Joel estava revisando (v.desde): quando o vídeo volta com outra entrega, a marca deixa de valer
// tipo: "mandar" (ajustes) ou "aprovar" (aprovação pelo celular: fica apagado até o Mac aplicar e a lista dizer aprovado)
export function marcarEnviado(slug, { desde = null, id = null, origem = "mac", nome = "", tipo = "mandar" } = {}, agora = new Date(), ls) {
  const o = lerEnviados(ls);
  o[slug] = { em: agora.toISOString(), desde, id, origem, nome, tipo };
  gravarEnviados(limpos(o, agora), ls);
}
// O que o Mac respondeu fica guardado NA MARCA (a ponte só publica as respostas com o Studio de revisão ligado; sem isso
// uma recusa sumiria e o vídeo voltaria a ficar apagado). Devolve true se mudou alguma.
export function anotarRespostas(revisoes, ls) {
  if (!revisoes || typeof revisoes !== "object") return false;
  const o = lerEnviados(ls);
  let mudou = false;
  for (const m of Object.values(o)) {
    const r = m?.id ? revisoes[m.id] : null;
    if (r?.ok === false && !m.recusa) { m.recusa = String(r.erro || "o Mac não conseguiu aplicar"); mudou = true; }
    if (r?.ok === true && !m.recebido) { m.recebido = true; mudou = true; }
  }
  if (mudou) gravarEnviados(o, ls);
  return mudou;
}
// As respostas do Mac que valem neste aparelho: as guardadas nas marcas (ficam mesmo quando a nuvem já não as mostra) e,
// por cima, as que a nuvem mostra agora.
export function respostasDoMac(revisoes, enviados) {
  const o = {};
  for (const m of Object.values(enviados ?? {})) {
    if (!m?.id) continue;
    if (m.recusa) o[m.id] = { ok: false, erro: m.recusa };
    else if (m.recebido) o[m.id] = { ok: true };
  }
  return { ...o, ...(revisoes && typeof revisoes === "object" ? revisoes : {}) };
}
export function tirarEnviado(slug, ls) { const o = lerEnviados(ls); if (o[slug]) { delete o[slug]; gravarEnviados(o, ls); } }
const limpos = (o, agora = new Date()) => Object.fromEntries(Object.entries(o).filter(([, m]) => m && agora - Date.parse(m.em) < VALIDADE_MS));

// a marca ainda vale para este vídeo? (mesma entrega, dentro da validade, e o Mac não recusou o envio do celular)
export function marcaVale(m, v, revisoes, agora = new Date()) {
  if (!m || !v) return false;
  if (!(agora - Date.parse(m.em) < VALIDADE_MS)) return false;
  if ((m.desde ?? null) !== (v.desde ?? null)) return false; // voltou com entrega nova
  if (m.recusa || (m.id && revisoes?.[m.id]?.ok === false)) return false; // o Mac recusou o envio do celular: volta a ser "para revisar"
  return true;
}
// o envio do celular que o Mac recusou (para a etiqueta no card que voltou a "para revisar")
export function recusado(m, v, revisoes) {
  if (!m?.id || (m.desde ?? null) !== (v?.desde ?? null)) return null;
  if (m.recusa) return m.recusa;
  const r = revisoes?.[m.id];
  return r && r.ok === false ? (r.erro || "o Mac não conseguiu aplicar") : null;
}

// ---------- a etapa de cada vídeo ----------
// enviado | fila | ajuste | render; null = não está com o Jota. `passo` é a bolinha acesa (0 enviado, 1 ajuste, 2 render).
export function etapaDoVideo(v, { marca = null, revisoes = null, render = null, videos = null, agora = new Date() } = {}) {
  if (!v || v.aprovado || v.travado) return null;
  if (tem(v.emoji, "⏳")) return { etapa: "fila", passo: 1 };
  if (tem(v.emoji, "🔁")) {
    const rodando = rendersAgora(render, videos ?? [v]).find((x) => v.comp && x.chave.endsWith(`-${v.comp}`));
    if (rodando) return { etapa: "render", passo: 2, pct: rodando.pct, linha: rodando.linha };
    return { etapa: "ajuste", passo: 1 };
  }
  if (!marca || !(agora - Date.parse(marca.em) < VALIDADE_MS) || recusado(marca, { desde: marca.desde }, revisoes)) return null;
  const semResposta = !marca.recebido && !revisoes?.[marca.id];
  // aprovação mandada pelo celular: apagada até a lista dizer "aprovado" (aí vai para "Aprovados hoje")
  if (marca.tipo === "aprovar") return estaParaRevisar(v) && marcaVale(marca, v, revisoes, agora) ? { etapa: "aprovacao", passo: 0, celular: semResposta } : null;
  // ainda na entrega que ele estava vendo: o pedido saiu e o Jota não pegou
  if (estaParaRevisar(v)) return marcaVale(marca, v, revisoes, agora) ? { etapa: "enviado", passo: 0, celular: marca.origem === "cel" && semResposta } : null;
  // o Jota já mexeu na conversa (arquivou a de edição, a de ajustes ainda não se ligou ao vídeo): continua "com o Jota"
  if (!tem(v.emoji, "✅") && !tem(v.emoji, "📤")) return { etapa: "ajuste", passo: 1 };
  return null;
}

// a lista "Agora" dividida: para revisar (normal) e com o Jota (apagado)
export function dividir(lista, { enviados = {}, revisoes = null, render = null, agora = new Date() } = {}) {
  const videos = lista?.videos ?? [];
  const comJota = [], revisar = [];
  for (const v of videos) {
    const e = etapaDoVideo(v, { marca: enviados?.[v.slug] ?? null, revisoes, render, videos, agora });
    if (e) comJota.push({ v, ...e });
    else if (estaParaRevisar(v)) revisar.push(v);
  }
  const t = (x) => Date.parse(x ?? 0) || 0;
  revisar.sort((a, b) => t(b.desde) - t(a.desde));
  // com o Jota: o que acabou de ir primeiro, depois na ordem das etapas
  comJota.sort((a, b) => a.passo - b.passo || t(b.v.desde) - t(a.v.desde));
  return { revisar, comJota };
}

// Studio novo, etapa 3 (11/12/2026): o vídeo de uma conversa do Jota (para o olhinho mostrar capa, número e título).
// O nome do vídeo É o título da conversa de edição sem o emoji; a conversa de ajustes termina em "· ajustes)".
// Sem igualdade, nada (melhor sem capa do que a capa de outro vídeo).
const chaveDoNome = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").replace(/^[^\p{L}\p{N}]+/u, "")
  .replace(/\s*·\s*ajustes?\s*\)\s*$/i, ")").replace(/\s+/g, " ").trim().toLowerCase();
export function videoDaConversa(nome, videos) {
  const k = chaveDoNome(nome);
  if (!k) return null;
  return (Array.isArray(videos) ? videos : []).find((v) => v && chaveDoNome(v.titulo || v.cliente) === k) ?? null;
}

// o selo da volta: "2ª rodada" na primeira volta depois de um ajuste (o conferir.json conta os ajustes: rodada 1 = 1º ajuste).
// Só com ajuste de verdade (Joel, 06/12/2026: vídeo na 1ª entrega aparecia "2ª rodada", porque as conversas gravam o
// conferir já na entrega com "rodada": 1). `ajustes` = recados de ajuste que o vídeo teve (3200 → ponte); sem ajuste e
// rodada 1, não há selo. Sem o campo (servidor ou ponte velhos), fica como antes.
export function rodadaDeRevisao(v) {
  const r = v?.conferir?.rodada, aj = v?.conferir?.ajustes;
  if (!Number.isInteger(r) || r < 1) return null;
  if (Number.isInteger(aj) && aj < 1 && r < 2) return null;
  return r + 1;
}
