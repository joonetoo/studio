// Contas puras da casca do Studio (sem tela e sem nuvem): fáceis de testar.
import { AGENCIAS, jotaDoCard } from "./demandas/logica.js";

export function saudacao(d = new Date()) {
  const h = d.getHours();
  if (h < 5) return "Boa noite";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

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
export const comOJota = (colunas, jota) => cardsNoEstado(colunas, jota, ["edit", "ajuste", "export", "fila"]);

const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
// Um nome só em todo lugar, no jeito da lista de edição: "WIDE · Spa Jardim (dez S03)".
export function nomeDoVideo(card) {
  const ag = (AGENCIAS[card.ag]?.nome ?? card.ag ?? "").toUpperCase();
  const cli = String(card.cli ?? "").trim();
  const i = cli.lastIndexOf(" · ");
  if (i > 0) return `${ag} · ${cli.slice(0, i)} (${cli.slice(i + 3)})`;
  return card.ag !== "wide" && card.prazo ? `${ag} · ${cli} (${ddmm(card.prazo)})` : `${ag} · ${cli}`;
}

export const SIGLAS = { wide: "WI", fabio: "FA", wad: "WA", avulso: "AV" };
