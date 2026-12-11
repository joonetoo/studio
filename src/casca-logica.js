// Contas puras da casca do Studio (sem tela e sem nuvem): fáceis de testar.
import { jotaDoCard } from "./demandas/logica.js";

const SEMANA = ["dom.", "seg.", "ter.", "qua.", "qui.", "sex.", "sáb."];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
// "sex., 4 de dezembro" (dia do aparelho, nunca UTC)
export const dataLonga = (d = new Date()) => `${SEMANA[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;

const todasAsSecoes = (col) => [...(col.secoes ?? []), ...(col.recolhidas ?? [])];
const todosOsCards = (colunas) => (colunas ?? []).flatMap((col) => todasAsSecoes(col).flatMap((s) => s.cards ?? []));

// Quantos vídeos esperam o Joel escolher: os das seções abertas, sem os concluídos e sem os que já estão com o Jota.
export function cartoesAbertos(colunas, jota = null) {
  return (colunas ?? []).reduce((n, col) => n + (col.secoes ?? []).reduce((m, s) => m + (s.cards ?? []).filter((c) => !c.feito && !jotaDoCard(c, jota)).length, 0), 0);
}

// Um quadro que falhou nesta leitura vem vazio e com `erro`. Em vez de apagar da tela os cards que já estavam lá,
// fica com os da leitura anterior e só anexa o erro (a tela mostra o aviso).
export function juntarQuadros(novo, anterior) {
  if (!novo || !Array.isArray(novo.colunas)) return novo;
  const antes = new Map((anterior?.colunas ?? []).map((c) => [c.ag, c]));
  const vazia = (c) => ![...(c.secoes ?? []), ...(c.recolhidas ?? [])].some((s) => (s.cards ?? []).length);
  let algumBom = false;
  const colunas = novo.colunas.map((c) => {
    const velha = antes.get(c.ag);
    // `desde` = de quando são os cards que ficaram na tela (para o aviso dizer que não são de agora)
    if (c.erro && vazia(c) && velha && !vazia(velha)) return { ...velha, erro: c.erro, desde: velha.desde ?? anterior?.atualizado ?? null };
    if (!c.erro) algumBom = true;
    return c;
  });
  return { ...novo, colunas, ...(algumBom ? {} : { atualizado: anterior?.atualizado ?? novo.atualizado }) };
}

// Cards que o Jota marcou num estado (pela FILA.md, via Mac), sem repetir.
export function cardsNoEstado(colunas, jota, estados) {
  const vistos = new Set();
  return todosOsCards(colunas).filter((c) => {
    const e = jotaDoCard(c, jota);
    if (!e || !estados.includes(e) || vistos.has(c.id)) return false;
    vistos.add(c.id);
    return true;
  }).map((c) => ({ ...c, estado: jotaDoCard(c, jota) }));
}
export const prontosParaRevisar = (colunas, jota) => cardsNoEstado(colunas, jota, ["rev"]);

export const SIGLAS = { wide: "WI", fabio: "FA", wad: "WA", avulso: "AV" };

// Studio novo (11/12/2026): a frase curta do chip do Jota no topo ("renderizando · 62%", "editando 2"…).
// Também carrega o sinal do Mac, que no Studio 2.0 ficava escrito na lateral ("Jota no ar" / "Mac desligado").
// tom: o mesmo de estadoDoJota (fora, nao-sei, trabalhando, esperando, livre) + "sem-nuvem".
export function textoDoChip({ filaOk = null, acordado = null, contas = null, renders = [] } = {}) {
  if (filaOk === false) return { tom: "sem-nuvem", texto: "sem contato com a nuvem" };
  if (acordado === false) return { tom: "fora", texto: "Mac desligado" };
  if (acordado == null) return { tom: "nao-sei", texto: "conferindo o Mac…" };
  const rs = Array.isArray(renders) ? renders : [];
  if (rs.length > 0) {
    const pct = rs.map((x) => x?.pct).find((p) => Number.isFinite(p));
    return { tom: "trabalhando", texto: Number.isFinite(pct) ? `renderizando · ${Math.round(pct)}%` : "renderizando" };
  }
  const fazendo = contas?.fazendo ?? 0;
  if (fazendo > 0) return { tom: "trabalhando", texto: `editando ${fazendo}` };
  const espera = (contas?.esperando ?? 0) + (contas?.fila ?? 0);
  if (espera > 0) return { tom: "esperando", texto: `na fila · ${espera}` };
  return { tom: "livre", texto: "livre" };
}
