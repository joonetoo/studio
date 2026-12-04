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
