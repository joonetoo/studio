// Contas da revisão pelo celular (sem tela, com teste). O que o Joel marca fica num RASCUNHO por vídeo, guardado no
// aparelho, até ele mandar. O envio é um pacote só, com tudo o que ele fez naquele vídeo e a ação final.
//   rascunho = { conferir: { <id do item>: { estado: "ok" | "nao", falta } }, notas: [{ quadro, texto }], gerais: [texto],
//                enviado, enviadoTipo, enviadoEm }   (os três últimos: o último envio feito daqui, para acompanhar)
export const rascunhoVazio = () => ({ conferir: {}, notas: [], gerais: [] });

// "0:12.43" (minuto:segundo.centésimo), o mesmo relógio do Studio de revisão
export function relogio(seg) {
  const s = Number.isFinite(seg) && seg > 0 ? seg : 0;
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, "0")}`;
}

// Os itens do conferir na ordem do vídeo, do começo ao fim (Joel, 06/12/2026: "organizar os ajustes do início pro fim").
// SÓ para mostrar: o arquivo não muda e cada marca continua presa ao id do item. Empate de tempo mantém a ordem do arquivo.
export function emOrdemDeTempo(itens) {
  const q = (i) => (Number.isFinite(i?.quadro) ? i.quadro : Number.POSITIVE_INFINITY);
  return (itens ?? []).map((i, k) => [i, k]).sort((a, b) => q(a[0]) - q(b[0]) || a[1] - b[1]).map(([i]) => i);
}
// Ir para um item põe a agulha um pouco antes (6 s), para dar tempo de dar play e ver o ajuste chegando (Joel, 06/12/2026)
export const FOLGA_ANTES = 6;
export const antesDoItem = (seg) => Math.max(0, (Number.isFinite(seg) ? seg : 0) - FOLGA_ANTES);

// O que o botão de baixo faz agora, igual ao celular do Studio de revisão:
//   item do conferir sem resposta → "falta" (botão apagado)
//   alguma nota (daqui, ou que já estava no vídeo e o Jota ainda não aplicou) ou algum "ainda não" → "mandar"
//   senão → "aprovar"
export function acaoDaRevisao(itens, rasc, notasJaNoVideo = 0) {
  const estado = (i) => rasc.conferir[i.id]?.estado ?? i.estado ?? null;
  const pendentes = (itens ?? []).filter((i) => estado(i) !== "ok" && estado(i) !== "nao").length;
  const naos = (itens ?? []).filter((i) => estado(i) === "nao").length;
  const quantos = naos + rasc.notas.length + rasc.gerais.length + notasJaNoVideo;
  if (pendentes) return { tipo: "falta", pendentes, quantos };
  return { tipo: quantos ? "mandar" : "aprovar", pendentes: 0, quantos };
}

// O pacote que vai para a fila da nuvem (a ponte do Mac aplica). id = "r" + 13 dígitos da hora.
export function montarEnvio(slug, tipo, itens, rasc, agora = new Date()) {
  return {
    id: `r${agora.getTime()}`, slug, tipo: tipo === "aprovar" ? "aprovar" : "mandar", criado: agora.toISOString(),
    conferir: (itens ?? []).flatMap((i) => {
      const m = rasc.conferir[i.id];
      return m && (m.estado === "ok" || m.estado === "nao") ? [{ id: i.id, estado: m.estado, ...(m.estado === "nao" && m.falta?.trim() ? { falta: m.falta.trim().slice(0, 1000) } : {}) }] : [];
    }),
    notas: rasc.notas.filter((n) => n.texto?.trim()).map((n) => ({ quadro: Math.max(0, Math.round(n.quadro)), texto: n.texto.trim().slice(0, 2000) })),
    gerais: rasc.gerais.map((t) => String(t).trim().slice(0, 4000)).filter(Boolean),
  };
}

// ---- envio que só sai do aparelho quando o Mac confirma (auditoria 06/12/2026, C02) ----
// Antes, o rascunho era zerado assim que a nuvem aceitava o envio: se o Mac recusasse (vídeo travado, Studio de revisão
// desligado, 3 falhas) ou nunca pegasse, as notas sumiam do aparelho. Agora:
//   rasc.pendentes = [envio, …]  envios que estão na nuvem esperando a resposta do Mac (o que eles levam CONTINUA no
//                                rascunho, só não entra num envio novo)
//   rasc.tentativa = envio       o envio que está saindo agora; se a resposta se perde, "tentar de novo" reusa o MESMO
//                                id (a nuvem ignora id repetido: não vai em dobro)
//   rasc.desde / rasc.rodada     de qual entrega e de qual rodada do conferir são as marcações (marcação velha não cai
//                                em cima dos itens da rodada nova)
// O Mac respondeu ok → sai do rascunho o que aquele envio levava. Recusou → o envio sai de "pendentes" e o que ele
// levava volta a poder ser mandado. Ficou mais de IDADE_MAX sem resposta (a ponte não pega envio velho) → idem.
export const IDADE_MAX_ENVIO = 3 * 24 * 3600 * 1000; // o mesmo limite da ponte do Mac
const chaveNota = (n) => `${Math.max(0, Math.round(n.quadro))}|${String(n.texto ?? "").trim()}`;
const chaveMarca = (id, m) => `${id}|${m.estado}|${m.estado === "nao" ? String(m.falta ?? "").trim() : ""}`;

// o que do rascunho ainda NÃO está em nenhum envio esperando o Mac
export function rascunhoLivre(rasc) {
  const pend = Array.isArray(rasc.pendentes) ? rasc.pendentes : [];
  const marcas = new Set(pend.flatMap((e) => (e.conferir ?? []).map((c) => chaveMarca(c.id, c))));
  const notas = new Set(pend.flatMap((e) => (e.notas ?? []).map(chaveNota)));
  const gerais = new Set(pend.flatMap((e) => (e.gerais ?? []).map((t) => String(t).trim())));
  const conferir = Object.fromEntries(Object.entries(rasc.conferir ?? {}).filter(([id, m]) => !marcas.has(chaveMarca(id, m))));
  return { ...rasc, conferir, notas: (rasc.notas ?? []).filter((n) => !notas.has(chaveNota(n))), gerais: (rasc.gerais ?? []).filter((t) => !gerais.has(String(t).trim())) };
}
const conteudo = (e) => JSON.stringify([e.slug, e.tipo, e.conferir, e.notas, e.gerais, e.rodada ?? null]);

// o envio de agora: só o que está livre; mesmo conteúdo da tentativa anterior = mesmo id (não duplica)
export function envioDeAgora(slug, tipo, itens, rasc, agora = new Date(), rodada = null) {
  const e = montarEnvio(slug, tipo, itens, rascunhoLivre(rasc), agora);
  // marcação de um item que já foi num envio pendente não vai de novo; a rodada vai para a ponte conferir
  const comRodada = Number.isInteger(rodada) && rodada > 0 ? { ...e, rodada } : e;
  const t = rasc.tentativa;
  if (t && conteudo(t) === conteudo(comRodada)) return { ...comRodada, id: t.id, criado: t.criado };
  return comRodada;
}

// a nuvem aceitou o envio: ele passa a esperar o Mac (o que ele leva continua no rascunho)
export function envioAceito(rasc, envio, desde = null) {
  return { ...rasc, tentativa: null, pendentes: [...(rasc.pendentes ?? []).filter((e) => e.id !== envio.id), envio],
    enviado: envio.id, enviadoTipo: envio.tipo, enviadoEm: envio.criado, enviadoDesde: desde };
}

// O que o Mac respondeu. Devolve o rascunho novo e os avisos (um por envio resolvido).
export function comRespostas(rasc, respostas, agora = Date.now()) {
  const pend = Array.isArray(rasc.pendentes) ? rasc.pendentes : [];
  if (!pend.length) return { rasc, avisos: [] };
  let r = rasc; const avisos = [], ficam = [];
  for (const e of pend) {
    const resp = respostas?.[e.id];
    if (resp?.ok === true) {
      // confirmado: tira do rascunho o que este envio levava
      const marcas = new Set((e.conferir ?? []).map((c) => chaveMarca(c.id, c))), notas = new Set((e.notas ?? []).map(chaveNota)), gerais = new Set((e.gerais ?? []).map((t) => String(t).trim()));
      r = { ...r, conferir: Object.fromEntries(Object.entries(r.conferir ?? {}).filter(([id, m]) => !marcas.has(chaveMarca(id, m)))),
        notas: (r.notas ?? []).filter((n) => !notas.has(chaveNota(n))), gerais: (r.gerais ?? []).filter((t) => !gerais.has(String(t).trim())) };
      avisos.push({ id: e.id, tipo: e.tipo, ok: true });
    } else if (resp && resp.ok === false) {
      avisos.push({ id: e.id, tipo: e.tipo, ok: false, erro: resp.erro ?? "erro" }); // volta a poder ser mandado
    } else if (agora - Date.parse(e.criado) > IDADE_MAX_ENVIO) {
      avisos.push({ id: e.id, tipo: e.tipo, ok: false, erro: "o Mac não pegou este envio a tempo (ficou desligado mais de 3 dias)" });
    } else ficam.push(e);
  }
  if (ficam.length === pend.length) return { rasc, avisos: [] };
  return { rasc: { ...r, pendentes: ficam }, avisos };
}

// Marcações de outra entrega ou de outra rodada do conferir não valem: saem (as notas ficam, com aviso).
// Rascunho sem carimbo (anterior a 06/12/2026) ganha o carimbo de agora.
export function conferirCarimbo(rasc, desde = null, rodada = null) {
  // o que já foi num envio esperando o Mac não conta (já saiu daqui; a resposta dele resolve)
  const livre = rascunhoLivre(rasc);
  const temMarca = Object.keys(livre.conferir).length > 0, temNota = livre.notas.length + livre.gerais.length > 0;
  const carimbado = rasc.desde !== undefined || rasc.rodada !== undefined;
  const igual = (rasc.desde ?? null) === (desde ?? null) && (rasc.rodada ?? null) === (rodada ?? null);
  if (!carimbado || igual || (!temMarca && !temNota)) return { rasc: { ...rasc, desde: desde ?? null, rodada: rodada ?? null }, aviso: null };
  const pendentes = (rasc.pendentes ?? []);
  return { rasc: { ...rasc, conferir: {}, desde: desde ?? null, rodada: rodada ?? null, pendentes },
    aviso: temMarca ? "Este vídeo voltou numa entrega nova: as marcações do conferir que você tinha feito aqui saíram (eram da rodada anterior)." + (temNota ? " As notas continuam: confira se ainda valem antes de mandar." : "")
      : "Este vídeo voltou numa entrega nova: confira se as notas que você tinha escrito aqui ainda valem antes de mandar." };
}

// Notas da edição (Joel, 10/12/2026): o bilhete que a conversa deixa na entrega, espelhado pela ponte em
// `notasEdicao` do detalhe. Só leitura: nada daqui vai no envio nem no rascunho.
export const TIPOS_NOTA_EDICAO = { olhe: "Olhe aqui", escolha: "Escolhi assim", fora: "Ficou de fora" };
export function notasDaEdicao(det) {
  const ne = det?.notasEdicao;
  const notas = (Array.isArray(ne?.notas) ? ne.notas : []).filter((n) => n && TIPOS_NOTA_EDICAO[n.tipo] && typeof n.texto === "string" && n.texto.trim())
    .map((n) => ({ tipo: n.tipo, texto: n.texto.trim(), de: Number.isFinite(n.de) && n.de >= 0 ? n.de : null, onde: typeof n.onde === "string" ? n.onde : "" }));
  return { entrega: typeof ne?.entrega === "string" ? ne.entrega : null, notas };
}
// a marca muda quando chega bilhete novo: é ela que acende o ponto de "nota nova" até a aba ser aberta
export const marcaNotasEdicao = (ne) => `${ne.entrega ?? ""}|${ne.notas.length}|${ne.notas.map((n) => n.texto.length).join(".")}`;
export const tempoCurto = (seg) => `${Math.floor(seg / 60)}:${String(Math.floor(seg % 60)).padStart(2, "0")}`;
