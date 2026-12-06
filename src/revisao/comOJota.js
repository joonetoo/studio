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
export function marcarEnviado(slug, { desde = null, id = null, origem = "mac", nome = "" } = {}, agora = new Date(), ls) {
  const o = lerEnviados(ls);
  o[slug] = { em: agora.toISOString(), desde, id, origem, nome };
  gravarEnviados(limpos(o, agora), ls);
}
export function tirarEnviado(slug, ls) { const o = lerEnviados(ls); if (o[slug]) { delete o[slug]; gravarEnviados(o, ls); } }
const limpos = (o, agora = new Date()) => Object.fromEntries(Object.entries(o).filter(([, m]) => m && agora - Date.parse(m.em) < VALIDADE_MS));

// a marca ainda vale para este vídeo? (mesma entrega, dentro da validade, e o Mac não recusou o envio do celular)
export function marcaVale(m, v, revisoes, agora = new Date()) {
  if (!m || !v) return false;
  if (!(agora - Date.parse(m.em) < VALIDADE_MS)) return false;
  if ((m.desde ?? null) !== (v.desde ?? null)) return false; // voltou com entrega nova
  if (m.id && revisoes?.[m.id]?.ok === false) return false; // o Mac recusou o envio do celular: volta a ser "para revisar"
  return true;
}
// o envio do celular que o Mac recusou (para a etiqueta no card que voltou a "para revisar")
export function recusado(m, v, revisoes) {
  if (!m?.id || (m.desde ?? null) !== (v?.desde ?? null)) return null;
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
  // ainda na entrega que ele estava vendo: o pedido saiu e o Jota não pegou
  if (estaParaRevisar(v)) return marcaVale(marca, v, revisoes, agora) ? { etapa: "enviado", passo: 0, celular: marca.origem === "cel" && !revisoes?.[marca.id] } : null;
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

// o selo da volta: "2ª rodada" na primeira volta depois de um ajuste (o conferir.json conta os ajustes: rodada 1 = 1º ajuste)
export function rodadaDeRevisao(v) {
  const r = v?.conferir?.rodada;
  return Number.isInteger(r) && r >= 1 ? r + 1 : null;
}
