// Valor fora do padrão (Joel, 10/12/2026; mockup aprovado https://claude.ai/artifact/UCvydMdwSEBkW4xfNwUuBu).
// Clientes fixos (WIDE, Fábio, WAD) lançam no Ritmo pelo valor padrão do cadastro; alguns vídeos fogem dele (a Kelen
// Marques, da WIDE, é R$ 30 em vez de 50). O valor fica anotado na linha `studio-valores-v1`, que o app (ficha em
// Demandas) e a ponte do Mac (pedido ao Jota: `demandas-ponte.mjs valor`) gravam, sempre condicionados ao carimbo:
//   { versao: 1,
//     clientes: { "<ag>:<cliente normalizado>": { ag, cliente, valor, em, de } },  // "toda Kelen Marques = R$ 30"
//     videos:   { "<slug>": { valor, em, de } },                                    // um vídeo do Studio de revisão
//     cards:    { "<id do card>": { ag, cliente, valor, em, de } } }                // um card de Demandas, uma vez
// Ordem na hora de lançar: o do vídeo, o do card (só se houver UM card anotado daquele cliente), o do cliente; sem
// nenhum, o padrão, como antes. O que já foi lançado nunca muda por aqui (o Studio só avisa).
// Contas puras, com testes em testes/valores.test.js.

export const LINHA_VALORES = "studio-valores-v1";
export const AG_FIXAS = ["wide", "fabio", "wad"];
const ehObj = (o) => !!o && typeof o === "object" && !Array.isArray(o);

// mesma função na ponte do Mac (scripts/demandas-ponte.mjs): as duas pontas têm de dar a mesma chave
export function normalCliente(s) {
  return String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    .replace(/\(.*?\)/g, " ").replace(/^\s*\[([^\]]*)\].*$/, "$1")
    .replace(/^\s*(dra?|dr)\.?\s+/, "").replace(/\s+\d+\s*$/, "").replace(/[^a-z0-9]+/g, " ").trim();
}
export const chaveCliente = (ag, cliente) => `${ag}:${normalCliente(cliente)}`;
// o cliente final de um card: "Kelen Marques · dez S03" → "Kelen Marques"; "[KELEN MARQUES] Dinâmico 3" → "KELEN MARQUES"
export function clienteDoCard(card) {
  const cli = String(card?.cli ?? "").trim();
  const col = /^\s*\[([^\]]+)\]/.exec(cli);
  return (col ? col[1] : cli.split(" · ")[0]).trim();
}

// valor digitado → número em reais (centavos), ou null: "30", "30,50", "R$ 30", 30
export function lerValor(v) {
  if (typeof v === "number") return Number.isFinite(v) && v > 0 && v < 100000 ? Math.round(v * 100) / 100 : null;
  let s = String(v ?? "").replace(/[^0-9.,]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null;
}
const valorOk = (r) => ehObj(r) && lerValor(r.valor) !== null;

// a linha da nuvem → as três listas, ou null se o formato é estranho (aí ninguém grava por cima)
export function lerValores(valor) {
  if (valor === null || valor === undefined) return { clientes: {}, videos: {}, cards: {} };
  if (!ehObj(valor)) return null;
  const out = {};
  for (const k of ["clientes", "videos", "cards"]) {
    if (valor[k] === undefined) out[k] = {};
    else if (ehObj(valor[k])) out[k] = valor[k];
    else return null;
  }
  return out;
}

// O valor anotado para um vídeo da lista do Studio de revisão (`v`), da agência `ag`. Devolve { valor, de, chave } ou null.
export function valorDoVideo(vals, v, ag) {
  if (!vals || !v || !AG_FIXAS.includes(ag)) return null;
  const doVideo = vals.videos?.[v.slug];
  if (valorOk(doVideo)) return { valor: lerValor(doVideo.valor), de: "video", chave: v.slug };
  const nome = normalCliente(v.cliente);
  if (nome) {
    const cards = Object.entries(vals.cards ?? {}).filter(([, c]) => valorOk(c) && c.ag === ag && normalCliente(c.cliente) === nome);
    if (cards.length === 1) return { valor: lerValor(cards[0][1].valor), de: "card", chave: cards[0][0] };
    const cli = vals.clientes?.[`${ag}:${nome}`];
    if (valorOk(cli)) return { valor: lerValor(cli.valor), de: "cliente", chave: `${ag}:${nome}` };
  }
  return null;
}

// O valor que a ficha de um card de Demandas mostra: o do card, senão o do cliente, senão nenhum (padrão).
export function valorDoCard(vals, card) {
  if (!vals || !card || !AG_FIXAS.includes(card.ag)) return null;
  const c = vals.cards?.[card.id];
  if (valorOk(c)) return { valor: lerValor(c.valor), de: "card" };
  const cli = vals.clientes?.[chaveCliente(card.ag, clienteDoCard(card))];
  if (valorOk(cli)) return { valor: lerValor(cli.valor), de: "cliente" };
  return null;
}

// A mudança que o botão "Guardar" da ficha faz (`valor` null = voltar ao padrão). `lembrar` = vale para todo vídeo do
// cliente final. Recebe a linha lida AGORA e devolve a nova (ou a mesma, se nada muda). Nunca mexe em outra chave.
export function guardarNaFicha(linha, card, { valor, lembrar }, agora = new Date().toISOString()) {
  const vals = lerValores(linha);
  if (!vals) throw new Error("os valores na nuvem estão num formato estranho");
  const cliente = clienteDoCard(card);
  const chave = chaveCliente(card.ag, cliente);
  const n = valor === null ? null : lerValor(valor);
  if (valor !== null && n === null) throw new Error("valor inválido");
  const cards = { ...vals.cards }, clientes = { ...vals.clientes };
  delete cards[card.id];
  if (n === null) {
    // voltar ao padrão: tira o do card e, se ele vinha do cliente, a regra do cliente também
    if (lembrar) delete clientes[chave];
  } else if (lembrar) clientes[chave] = { ag: card.ag, cliente, valor: n, em: agora, de: "app" };
  else cards[card.id] = { ag: card.ag, cliente, valor: n, em: agora, de: "app" };
  return { ...(ehObj(linha) ? linha : {}), versao: 1, clientes, videos: vals.videos, cards };
}

// Depois de lançado com o valor de um card, o card sai da linha (vale uma vez); o do cliente e o do vídeo ficam.
export function semCardUsado(linha, idCard) {
  const vals = lerValores(linha);
  if (!vals || !vals.cards[idCard]) return linha;
  const cards = { ...vals.cards };
  delete cards[idCard];
  return { ...linha, cards };
}

const reais = (n) => `R$ ${Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const reaisCurto = (n) => (Number.isInteger(Number(n)) ? `R$ ${Number(n)}` : reais(n));
export { reais };
