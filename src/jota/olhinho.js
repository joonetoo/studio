// Olhinho e conversa no Mac (Studio novo, etapa 3, 11/12/2026). Quadro: design/studio-novo-quadro/final/
// Tela-Mac-Olhinho e Tela-Mac-Conversa. Contas puras, sem tela e sem nuvem: só juntam o que o app JÁ lê (a conversa
// filha espiada, a lista de vídeos e conversas, os renders, o detalhe com as notas da edição e a marca "acabei de mandar"
// deste aparelho). Nada de dado novo: o que o quadro mostra e o app não tem (atraso "↑ 1 min", horários da fila,
// quantos pedidos) fica de fora.
import { agenciaDe, numeroETitulo } from "../revisao/logica.js";
import { notasDaEdicao } from "../revisao/celular.js";
import { rodadaDeRevisao, videoDaConversa } from "../revisao/comOJota.js";
import { fioDaFilha, partesDoPasso, resumoDosPassos, semOPassoDeAgora } from "./espiar.js";
import { horaDaFala } from "./logica.js";
import { ESPERANDO_RESPOSTA, minDoPrevisto, minJunto } from "./painel.js";

export const NOME_DA_AGENCIA = { wide: "WIDE", fabio: "FÁBIO", wad: "WAD", avulso: "AVULSO" };
const SIGLA = { wide: "WI", fabio: "FA", wad: "WA", avulso: "AV" };
export const semAgencia = (n) => String(n ?? "").replace(/^(WIDE|F[ÁA]BIO|WAD|AVULSO)\s*·\s*/i, "");
const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const limpo = (t) => String(t ?? "").replace(/\*\*|__|`/g, "").replace(/^#+\s*/gm, "").replace(/\s+/g, " ").trim();

// "Cortes feitos e legenda aplicada. Vou renderizar…" → { titulo: "Cortes feitos e legenda aplicada", resto: "Vou renderizar…" }
export function primeiraFrase(texto) {
  const t = limpo(texto);
  const m = /[.!?:](\s|$)/.exec(t);
  if (!m || m.index > 90) return { titulo: t, resto: "" };
  const fim = t[m.index] === "." ? m.index : m.index + 1; // o ponto final some; "?" "!" ":" ficam
  return { titulo: t.slice(0, fim).trim(), resto: t.slice(m.index + 1).trim() };
}

const ROTULO_ETAPA = { feita: "feito", fazendo: "agora" };
// as etapas do andamento da conversa filha ("Leitura", "Cortes", "Render"…), como bolinhas
export function etapasEmBolinhas(etapas) {
  const l = Array.isArray(etapas?.lista) ? etapas.lista : [];
  return l.filter((e) => e && typeof e.nome === "string").map((e) => {
    const estado = e.estado === "feita" || e.estado === "fazendo" ? e.estado : "pendente";
    return { nome: e.nome, estado, rotulo: ROTULO_ETAPA[estado] ?? "a seguir" };
  });
}

// A linha do tempo "O que ele fez": o fio inteiro da conversa filha (nada some; os passos ficam juntos num item que
// abre), o que está fazendo agora e as etapas que faltam.
export function linhaDoTempo(filha, agora = Date.now()) {
  if (!filha || filha.naoAchei) return [];
  const agoraTx = filha.trabalhando ? (filha.agora && filha.agora !== "pensando" ? filha.agora : "pensando") : null;
  const blocos = semOPassoDeAgora(fioDaFilha(filha.itens), agoraTx);
  const out = [];
  for (const b of blocos) {
    if (b.tipo === "passos") {
      const r = resumoDosPassos(b.itens);
      const ult = b.itens[b.itens.length - 1];
      const p = partesDoPasso(ult?.texto);
      out.push({ id: b.id, tipo: "feito", titulo: r.texto, resto: `último: ${p.forte || p.antes}`, hora: horaDaFala(b.ate ?? b.de, new Date(agora)), passos: b.itens });
      continue;
    }
    const m = b.m;
    const hora = horaDaFala(m.t, new Date(agora));
    if (m.q === "ev") {
      const de = !m.de ? "Chegou um recado" : /briefing/i.test(m.de) ? "Briefing do Jota" : `${m.de} mandou`;
      out.push({ id: b.id, tipo: "feito", titulo: de, resto: limpo(m.texto), hora, texto: m.texto, recado: true });
    } else if (m.q === "e") {
      out.push({ id: b.id, tipo: "feito", titulo: "Digitado na conversa", resto: limpo(m.texto), hora, texto: m.texto });
    } else {
      const f = primeiraFrase(m.texto);
      out.push({ id: b.id, tipo: "feito", titulo: f.titulo || "Escreveu", resto: f.resto, hora, texto: m.texto });
    }
  }
  if (agoraTx) {
    const p = partesDoPasso(agoraTx);
    out.push({ id: "agora", tipo: "agora", titulo: agoraTx === "pensando" ? "Pensando" : p.forte || p.antes, resto: p.forte ? p.antes.replace(/:$/, "") : "", hora: "agora" });
  } else if (typeof filha.agora === "string" && filha.agora.startsWith("esperando")) {
    out.push({ id: "agora", tipo: "parado", titulo: filha.agora === ESPERANDO_RESPOSTA ? "Esperando sua resposta" : filha.agora, resto: filha.agora === ESPERANDO_RESPOSTA ? "no Claude" : "", hora: "parado" });
  }
  for (const e of etapasEmBolinhas(filha.etapas)) if (e.estado === "pendente") out.push({ id: `depois-${e.nome}`, tipo: "depois", titulo: e.nome, resto: "", hora: "a seguir" });
  return out;
}

// O resumo do olhinho: tudo o que o painel desenha, a partir do que já existe
// item = a conversa da lista ({ id, nome, etiqueta, desde }); filha = o espelho dela (pode faltar)
export function resumoDaEdicao({ item, filha = null, lista = null, detalhe = null, capas = null, renders = [], enviados = {}, previsto = null, agora = Date.now() }) {
  const nome = item?.nome ?? filha?.titulo ?? "";
  const v = videoDaConversa(nome, lista?.videos);
  const ag = agenciaDe({ titulo: nome }) ?? (v ? agenciaDe(v) : null);
  const { num, titulo } = numeroETitulo(v?.video);
  const cima = [NOME_DA_AGENCIA[ag], num, titulo].filter(Boolean).join(" · ");
  const rodada = v ? rodadaDeRevisao(v) : null;
  // o render deste vídeo (pelo slug; sem vídeo achado, pelo nome da conversa, como no painel "Com o Jota")
  const rd = (renders ?? []).find((r) => v && r.slug === v.slug) ?? (renders ?? []).find((r) => r.video && r.video === nome) ?? null;
  // etapa 8: com a previsão da ponte (mediana de cada etapa), o "~min" aparece também fora do render
  const min = minJunto(Number.isFinite(rd?.min) ? rd.min : null, minDoPrevisto(previsto, agora));
  const etapas = etapasEmBolinhas(filha?.etapas);
  const feitas = etapas.filter((e) => e.estado === "feita").length, fazendo = etapas.some((e) => e.estado === "fazendo");
  const pct = Number.isFinite(rd?.pct) ? rd.pct : etapas.length ? (100 * (feitas + (fazendo ? 0.5 : 0))) / etapas.length : null;
  // "seu pedido das 22:31": a marca que ESTE aparelho guardou ao mandar os ajustes
  const marca = v ? enviados?.[v.slug] : null;
  const pedido = marca?.em && marca.tipo !== "aprovar" ? `seu pedido das ${horaDaFala(marca.em, new Date(agora))}` : null;
  const sub = pedido ?? [item?.etiqueta, item?.desde ? `desde ${horaDaFala(item.desde, new Date(agora))}` : null].filter(Boolean).join(" · ");
  // o bilhete da entrega (só existe com o vídeo em revisão: a ponte só espelha o detalhe desses)
  const ne = notasDaEdicao(v ? detalhe?.[v.slug] : null).notas;
  const escolhas = ne.filter((n) => n.tipo === "escolha"), olhes = ne.filter((n) => n.tipo === "olhe");
  return {
    nome: semAgencia(nome) || "Conversa sem nome", ag, sigla: SIGLA[ag] ?? "··", cima, rodada, capa: (v && capas?.[v.slug]) || null, sub,
    min, hora: min != null ? hhmm(agora + min * 60000) : null, pct: Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : null,
    etapaAgora: typeof filha?.etapas?.agora === "string" ? filha.etapas.agora : null, etapas, linha: linhaDoTempo(filha, agora),
    escolha: escolhas[0] ? { texto: escolhas[0].texto, mais: escolhas.length - 1 } : null,
    recado: olhes[0] ? { texto: olhes[0].texto, de: olhes[0].de, onde: olhes[0].onde, mais: olhes.length - 1 } : null,
    slug: v?.slug ?? null,
  };
}

// ---------------------------------------------------------------- a conversa (pop-up do Mac)
// as perguntas prontas embaixo da conversa: sempre as duas da fila; a terceira, pelo primeiro vídeo que está editando
export function atalhosDePergunta(painel) {
  const l = ["Como está a fila?", "Quanto falta?"];
  const ed = painel?.editando?.[0];
  if (ed) l.push(`E o vídeo de ${String(ed.nome).replace(/\s*\([^)]*\)\s*$/, "").trim()}?`);
  return l;
}

// "hoje, 21:58" entre as falas: na primeira e quando passa meia hora (ou o dia muda) desde a anterior
const MEIA_HORA = 30 * 60 * 1000;
export function separadorDaHora(iso, agora = new Date()) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const dia = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const ontem = new Date(agora); ontem.setDate(ontem.getDate() - 1);
  const h = hhmm(d.getTime());
  if (dia(d) === dia(agora)) return `hoje, ${h}`;
  if (dia(d) === dia(ontem)) return `ontem, ${h}`;
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}, ${h}`;
}
// ids dos blocos que ganham o separador em cima, com o texto
export function separadores(blocos, agora = new Date()) {
  const out = {};
  let antes = null;
  for (const b of blocos ?? []) {
    const t = Date.parse(b.tipo === "passos" ? b.de : b.m?.t);
    if (!Number.isFinite(t)) continue;
    const mudouDia = antes != null && new Date(antes).toDateString() !== new Date(t).toDateString();
    if (antes == null || t - antes >= MEIA_HORA || mudouDia) out[b.id] = separadorDaHora(new Date(t).toISOString(), agora);
    antes = t;
  }
  return out;
}

// "Ouvindo · 0:07"
export const relogioDaFala = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
