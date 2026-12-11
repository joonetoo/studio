// Contas puras da tela Demandas (sem tela e sem nuvem): fáceis de testar.

import { linhaDoPedido } from "./avulsos.js";

export const AGENCIAS = {
  wide: { nome: "WIDE", cor: "var(--wide)" },
  fabio: { nome: "Fábio", cor: "var(--fabio)" },
  wad: { nome: "WAD", cor: "var(--wad)" },
  avulso: { nome: "Avulso", cor: "var(--av)" }, // demandas avulsas (05/12/2026): criadas no app, sem quadro
};

// Dia de hoje no relógio do aparelho (nunca toISOString, que é UTC: depois das 21h já seria amanhã).
export function diaLocal(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const diasEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86400000);
const ddmm = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

// Prazo do card: texto e se está apertado (vence em até 3 dias ou já passou).
export function prazoInfo(prazo, hoje = diaLocal()) {
  if (!prazo) return { texto: "sem prazo", urgente: false };
  const d = diasEntre(hoje, prazo);
  if (d < 0) return { texto: `atrasado · ${ddmm(prazo)}`, urgente: true };
  if (d === 0) return { texto: "vence hoje", urgente: true };
  if (d === 1) return { texto: "vence amanhã", urgente: true };
  return { texto: `até ${ddmm(prazo)}`, urgente: d <= 3 };
}

// Estado do vídeo na fila do Jota (vem do Mac, que lê a FILA.md).
export const ESTADOS_JOTA = {
  fila: { texto: "na fila do Jota", tom: "neutro" },
  edit: { texto: "Jota editando", tom: "nota" },
  ajuste: { texto: "Jota ajustando", tom: "nota" },
  rev: { texto: "pronto para revisar", tom: "ok" },
  export: { texto: "exportando", tom: "nota" },
  ok: { texto: "Jota já fez", tom: "apagado" },
};
export function jotaDoCard(card, jota) {
  if (!jota) return null;
  const e = jota[card.id] ?? (card.pai ? jota[card.pai] : undefined);
  return e && ESTADOS_JOTA[e] ? e : null;
}

// Liga/desliga um card na seleção, guardando a ordem dos cliques.
export function alternar(selecao, card) {
  const i = selecao.findIndex((c) => c.id === card.id);
  if (i > -1) return selecao.filter((c) => c.id !== card.id);
  const { id, ag, cli, tit, url, prazo, pai, av } = card;
  return [...selecao, { id, ag, cli, tit, url, prazo: prazo ?? null, ...(pai ? { pai } : {}), ...(av ? { av } : {}) }];
}

const quandoTexto = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} às ${d.getHours()}h${p(d.getMinutes())}`;
};

// O recado que chega na conversa do Jota. A fala do Joel vai sem mudar uma palavra.
// `valorDe(card)` → { valor, de } | null: o valor fora do padrão anotado na ficha (10/12/2026) vai escrito no pedido
export function textoPedido({ cards, fala, quando = new Date(), aparelho = "Mac", valorDe = () => null, clienteDe = (c) => c.cli }) {
  const n = cards.length;
  // Sem card escolhido (Joel, 05/12/2026): pedido só falado, de vídeo que não está em quadro nenhum.
  if (!n) return [
    `[Demandas] O Joel fez um pedido falado, sem escolher card (pedido de ${quandoTexto(quando)}, pelo ${aparelho}).`,
    "",
    `O que o Joel falou, sem mudar uma palavra:\n${String(fala ?? "").trim()}`,
    "",
    'Faça como se o Joel tivesse falado isto aqui na conversa. Se for vídeo sem card (chegou pelo WhatsApp, é do TikTok dele), siga o guia (guias/conversas.md, "Avulso pedido direto a você").',
  ].join("\n");
  const linhas = [
    `[Demandas] O Joel escolheu ${n} ${n === 1 ? "vídeo" : "vídeos"} para editar, nesta ordem (pedido de ${quandoTexto(quando)}, pelo ${aparelho}).`,
    "",
    ...cards.map((c, i) => {
      if (c.ag === "avulso") return linhaDoPedido(c, i, ddmm); // avulso não tem card: vai tudo escrito
      const ag = AGENCIAS[c.ag]?.nome ?? c.ag;
      const tit = c.tit ? `: "${c.tit}"` : "";
      const pz = c.prazo ? ` (prazo ${ddmm(c.prazo)})` : "";
      const val = valorDe(c);
      const rs = val ? ` · valor no Ritmo: R$ ${Number(val.valor).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (fora do padrão; ${val.de === "cliente" ? `vale para todo vídeo de ${clienteDe(c)}` : "anotado só neste card"})` : "";
      return `${i + 1}. ${ag} · ${c.cli}${tit}${pz} ${c.url}${rs}`;
    }),
    ...(cards.some((c) => c.ag !== "avulso" && valorDe(c)?.de === "card")
      ? ["", 'Valor anotado só no card: quando o vídeo dele existir, anote no vídeo (guias/conversas.md, "Valor fora do padrão"): node scripts/demandas-ponte.mjs valor --video <slug> --valor <valor>.']
      : []),
    "",
    fala && fala.trim()
      ? `O que o Joel falou, sem mudar uma palavra:\n${fala.trim()}`
      : "O Joel não falou nada além da ordem.",
    "",
    'Faça como se o Joel tivesse colado este pedido aqui: abra cada card na ordem e siga o guia (guias/conversas.md, "Pedido da tela Demandas").',
  ];
  return linhas.join("\n");
}

// Como está cada pedido mandado: esperando o Mac, na caixinha do Jota ou entregue.
export function estadoDoPedido(pedido, mac) {
  const e = mac?.entregues?.[pedido.id];
  if (e?.jota) return { texto: "entregue ao Jota", quando: e.jota, tom: "ok" };
  if (e?.caixa) return { texto: "na caixinha do Jota", quando: e.caixa, tom: "nota" };
  return { texto: "esperando o Mac pegar", quando: null, tom: "neutro" };
}

// O Mac avisa a cada minuto que está acordado. Mais de 5 min sem sinal = dormindo ou desligado.
export function macAcordado(mac, agora = Date.now()) {
  const v = Date.parse(mac?.visto ?? "");
  return Number.isFinite(v) && agora - v < 5 * 60 * 1000;
}

export const horaCurta = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  const hoje = diaLocal() === diaLocal(d);
  return hoje ? `${d.getHours()}h${p(d.getMinutes())}` : `${p(d.getDate())}/${p(d.getMonth() + 1)} ${d.getHours()}h${p(d.getMinutes())}`;
};

// Pedido que saiu daqui mas ainda não chegou ao Jota: avisa na tela em vez de ficar só no rodapé do painel.
// Devolve null quando está tudo andando; senão, o texto do aviso. Olha os pedidos dos últimos 3 dias (a ponte
// do Mac não pega mais velho que isso), do mais novo para o mais antigo.
const DOIS_MIN = 2 * 60 * 1000, CINCO_MIN = 5 * 60 * 1000, TRES_DIAS = 3 * 24 * 3600 * 1000;
export function pedidoTravado(pedidos, mac, agora = Date.now()) {
  for (const p of [...(pedidos ?? [])].reverse()) {
    const criado = Date.parse(p?.criado ?? "");
    if (!Number.isFinite(criado) || agora - criado > TRES_DIAS) continue;
    const e = mac?.entregues?.[p.id];
    if (e?.jota || e?.desfeito) continue;
    if (!e?.caixa) {
      if (agora - criado < DOIS_MIN) continue;
      return { id: p.id, onde: "mac", texto: `O pedido de ${horaCurta(p.criado)} ainda não chegou no Mac. Ele está desligado ou dormindo, ou a ponte parou. O pedido está guardado e entra quando o Mac pegar.` };
    }
    const parado = agora - Date.parse(e.caixa);
    if (!(parado >= CINCO_MIN)) continue;
    return { id: p.id, onde: "jota", texto: `O pedido de ${horaCurta(p.criado)} está na caixinha do Jota há ${Math.round(parado / 60000)} min e ainda não foi entregue. O Jota pode estar ocupado; se demorar, a conversa dele precisa do /reload-plugins.` };
  }
  return null;
}

// Pedido parado sai sozinho só enquanto é recente. Mais velho que isso, o Joel decide (pode já ter resolvido
// por outro aparelho): a tela oferece "Mandar agora" ou "Descartar".
const MEIA_HORA = 30 * 60 * 1000;
export function pedidoRecente(pedido, agora = Date.now()) {
  const criado = Date.parse(pedido?.criado ?? "");
  return Number.isFinite(criado) && agora - criado < MEIA_HORA;
}

// "3 dez, 17:46" (este ano) ou "3 dez 2025, 17:46": a data de um comentário, do jeito curto
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function quandoCurto(iso, agora = new Date()) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hora = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return `${d.getDate()} ${MESES_CURTOS[d.getMonth()]}${d.getFullYear() === agora.getFullYear() ? "" : ` ${d.getFullYear()}`}, ${hora}`;
}

// Corta um texto em pedaços, separando os endereços (https://…) para virarem link. O endereço aparece encurtado
// na tela ("drive.google.com/file/d/10kJZ…"): dá para ver de onde é sem ocupar três linhas.
export function partesComLinks(texto, max = 46) {
  const partes = [];
  const re = /https?:\/\/[^\s<>"]+/g;
  const t = String(texto ?? "");
  let i = 0, m;
  while ((m = re.exec(t))) {
    let url = m[0];
    const sobra = /[).,;:!?\]]+$/.exec(url); // pontuação colada no fim não faz parte do endereço
    if (sobra && !(sobra[0].startsWith(")") && url.includes("("))) url = url.slice(0, -sobra[0].length);
    if (m.index > i) partes.push({ texto: t.slice(i, m.index) });
    const curto = url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");
    partes.push({ texto: curto.length > max ? `${curto.slice(0, max)}…` : curto, url });
    i = m.index + url.length;
    re.lastIndex = i;
  }
  if (i < t.length) partes.push({ texto: t.slice(i) });
  return partes;
}

// Studio novo, etapa 5 (11/12/2026): o nome curto do card na barra "2 escolhidos" ("Ana S04, depois Andressa 4").
// Primeiro nome (sem Dr./Dra.) + o pedaço final curto (S04, 4, 3) se houver.
const TITULOS = /^(dr|dra|sr|sra)\.?$/i;
export function nomeCurto(cli) {
  const [antes, depois] = String(cli ?? "").split("·").map((x) => x.trim());
  const nome = (antes ?? "").split(/\s+/).filter((p) => p && !TITULOS.test(p));
  const primeiro = nome[0] ?? "";
  const fim = depois ? depois.split(/\s+/).at(-1) : nome.length > 1 ? nome.at(-1) : "";
  const curto = fim && fim.length <= 4 && /\d/.test(fim) ? fim : "";
  return [primeiro, curto].filter(Boolean).join(" ") || String(cli ?? "");
}
export function resumoEscolhidos(selecao) {
  const nomes = selecao.map((c) => nomeCurto(c.cli));
  if (nomes.length <= 1) return nomes[0] ?? "";
  if (nomes.length <= 3) return `${nomes.slice(0, -1).join(", ")}, depois ${nomes.at(-1)}`;
  return `${nomes.slice(0, 2).join(", ")} e mais ${nomes.length - 2}`;
}
