// Contas da aba "Studio de revisão": tudo aqui só LÊ o espelho que a ponte do Mac publica (lista de vídeos, capas,
// render). Nada grava. O nome de cada vídeo é UM só em todo lugar: o título da conversa de edição
// ("WIDE · Dra. Letícia Dracxler (jan S02)"), com o número e o título do vídeo como detalhe embaixo.
import { diaLocal } from "../demandas/logica.js";

const MES = "jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez";
const semEmoji = (t) => String(t ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
const tem = (emoji, base) => String(emoji ?? "").startsWith(base); // o emoji pode vir com ou sem o "enfeite" invisível

export const nomeUnico = (v) => semEmoji(v?.titulo) || v?.cliente || v?.slug || "";

export function agenciaDe(v) {
  const t = semEmoji(v?.titulo).toUpperCase();
  if (t.startsWith("WIDE")) return "wide";
  if (/^F[ÁA]BIO/.test(t)) return "fabio";
  if (t.startsWith("WAD")) return "wad";
  if (t.startsWith("AVULSO")) return "avulso"; // demanda avulsa (05/12/2026): "AVULSO · cliente (título) · av-xxxx"
  if (/\(wide\)\s*$/i.test(v?.video ?? "")) return "wide";
  return null;
}

// Filtro por agência da aba Studio de revisão. Sem agência escolhida devolve tudo; com agência, só os dela
// (vídeo ou conversa sem agência reconhecida só aparece em "Todas"). Quem já traz `ag` (as conversas em edição) usa o que traz.
export function soDaAgencia(itens, ag) {
  const todos = itens ?? [];
  return ag ? todos.filter((x) => (x && "ag" in x ? x.ag : agenciaDe(x)) === ag) : todos;
}

// "351 · dez S04 · Duas pacientes, resultados diferentes (Wide)" → { num: "351", titulo: "Duas pacientes, resultados diferentes" }
export function numeroETitulo(video) {
  let t = String(video ?? "").trim(), num = "";
  const m = /^(\d{2,4})\s*·\s*/.exec(t);
  if (m) { num = m[1]; t = t.slice(m[0].length); }
  t = t.replace(new RegExp(`^(?:${MES})\\s*S\\d+\\s*(?:·\\s*)?`, "i"), "")
    .replace(new RegExp(`\\s*\\((?:wide|f[áa]bio|wad|(?:${MES})\\s*S\\d+)\\)\\s*$`, "i"), "").trim();
  const dentro = /^\((.*)\)$/.exec(t); // "(que parte desse ritual…)" → sem os parênteses
  if (dentro) t = dentro[1].trim();
  return { num, titulo: t };
}
export const detalhe = (v) => { const { num, titulo } = numeroETitulo(v?.video); return [num, titulo].filter(Boolean).join(" · "); };

export const estaParaRevisar = (v) => tem(v.emoji, "👀") && !v.aprovado && !v.travado;
const porDataDesc = (campo) => (a, b) => String(b[campo] ?? "").localeCompare(String(a[campo] ?? ""));
export const paraRevisar = (lista) => (lista?.videos ?? []).filter(estaParaRevisar).sort((a, b) => Date.parse(b.desde ?? 0) - Date.parse(a.desde ?? 0));

// a mesma etiqueta no Mac e no celular (antes só o celular mostrava)
export function etiqueta(v) {
  const n = v.conferir?.pendentes ?? 0;
  if (n > 0) return { texto: `conferir · ${n} ${n > 1 ? "itens" : "item"}`, tom: "alt" };
  if (v.conferir) return { texto: "conferido", tom: "ok" };
  return { texto: "1ª revisão", tom: "nota" };
}

const EDICAO = [["✂", "Jota editando", "nota"], ["🔁", "ajuste em andamento", "nota"], ["📤", "exportando", "nota"], ["⏸", "na fila", "ok"], ["⏳", "esperando", "neutro"]];
export function emEdicao(lista) {
  return (lista?.conversas ?? []).flatMap((c) => {
    const e = EDICAO.find(([base]) => tem(c.emoji, base));
    return e ? [{ nome: semEmoji(c.titulo), ag: agenciaDe(c), texto: c.alteracao && e[0] === "✂" ? "alteração em andamento" : e[1], tom: e[2], desde: c.desde }] : [];
  }).sort((a, b) => Date.parse(b.desde ?? 0) - Date.parse(a.desde ?? 0));
}

export function aprovadosHoje(lista, hoje = diaLocal()) {
  return (lista?.videos ?? []).filter((v) => v.aprovado && diaLocal(new Date(v.aprovado)) === hoje).sort(porDataDesc("aprovado"));
}

// "hoje 03:46", "ontem 20:35" ou "02/12"
export function quando(iso, agora = new Date()) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  const hora = `${p(d.getHours())}:${p(d.getMinutes())}`;
  const ontem = new Date(agora); ontem.setDate(ontem.getDate() - 1);
  if (diaLocal(d) === diaLocal(agora)) return `hoje ${hora}`;
  if (diaLocal(d) === diaLocal(ontem)) return `ontem ${hora}`;
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}`;
}

// Todos os renders de VÍDEO rodando agora (a pista normal e a rápida podem rodar juntas), cada um com o andamento
// para a barrinha: % e quadros feitos de quantos (Joel, 04/12/2026). A ponte antiga só mandava `agora`: vale também.
const milhar = (n) => Math.round(n).toLocaleString("pt-BR");
export function rendersAgora(render, videos) {
  const lista = Array.isArray(render?.rodando) ? render.rodando : render?.agora ? [render.agora] : [];
  return lista.filter((a) => a && a.comp).map((a) => {
    const v = (videos ?? []).find((x) => x.comp && x.comp === a.comp);
    const nome = v ? [numeroETitulo(v.video).num, nomeUnico(v).replace(/^(WIDE|F[ÁA]BIO|WAD)\s*·\s*/i, "")].filter(Boolean).join(" · ") : a.comp;
    const pct = Number.isFinite(a.pct) ? Math.max(0, Math.min(100, a.pct)) : (a.total > 0 && Number.isFinite(a.feito) ? Math.min(100, (100 * a.feito) / a.total) : null);
    const partes = [];
    if (a.total > 0 && Number.isFinite(a.feito)) partes.push(`${milhar(a.feito)} de ${milhar(a.total)} quadros`);
    else partes.push("preparando");
    partes.push(a.pista === "rapida" ? "pista rápida" : "pista normal");
    if (a.urgente) partes.push("urgente");
    if (a.restanteMs > 0) partes.push(`falta ~${Math.max(1, Math.round(a.restanteMs / 60000))} min`);
    // Studio novo (11/12/2026): o painel "Com o Jota" junta o render ao cartão do vídeo (pelo nome da conversa), diz
    // quanto falta em minutos e que render é (prévia para revisar, cópia para o celular)
    const min = a.restanteMs > 0 ? Math.max(1, Math.round(a.restanteMs / 60000)) : null;
    const tipo = /copia-celular/.test(a.saida ?? "") ? "celular" : /previa/.test(a.saida ?? "") ? "previa" : "render";
    return { chave: `${a.pista}-${a.comp}`, nome, pct, rapida: a.pista === "rapida", linha: partes.join(" · "), video: v ? nomeUnico(v) : null, slug: v?.slug ?? null, min, tipo };
  });
}

// Etapa 8 (11/12/2026): o que roda fora da fila de render e a ponte nova manda em `render.andamentos` (subida para o
// Drive, cópia para o Drive, zip). Ponte antiga não manda: lista vazia, tela como antes. Drive é exato: está subindo.
export function andamentosAgora(render) {
  const l = Array.isArray(render?.andamentos) ? render.andamentos : [];
  // Joel, 11/12/2026: nada de "Subindo para o Drive" em lugar nenhum ("o resto deixa com o Jota"): a subida e a etapa de
  // cópia/conferência no Drive (zip do Fábio) não aparecem; fica o que renderiza, exporta e vai para o celular
  return l.filter((a) => a && a.tipo === "trabalho" && !/drive/i.test(String(a.etapa ?? "")) && typeof a.nome === "string" && a.nome.trim()).slice(0, 8).map((a, i) => {
    const drive = a.tipo === "drive";
    const nome = a.nome.trim().replace(/^Drive\s+/i, "").slice(0, 80);
    const pct = Number.isFinite(a.pct) ? Math.max(0, Math.min(100, a.pct)) : null;
    const min = a.restanteMs > 0 ? Math.max(1, Math.round(a.restanteMs / 60000)) : null;
    const oque = drive ? "Subindo ao Drive" : typeof a.etapa === "string" && a.etapa.trim() ? a.etapa.trim().slice(0, 60) : "Rodando";
    return { chave: `and-${i}-${nome}`, titulo: `${oque} · ${nome}`, pct, min, tipo: drive ? "drive" : "trabalho", ag: null,
      estado: pct != null ? `${Math.floor(pct)}%` : drive ? "subindo" : "rodando", linha: null };
  });
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
// "Todos os vídeos": por mês de criação, do mais novo para o mais antigo
export function porMes(lista) {
  const grupos = new Map();
  for (const v of [...(lista?.videos ?? [])].sort(porDataDesc("criado"))) {
    const d = new Date(v.criado);
    const k = Number.isNaN(d.getTime()) ? "sem data" : `${MESES[d.getMonth()]} de ${d.getFullYear()}`;
    grupos.set(k, [...(grupos.get(k) ?? []), v]);
  }
  return [...grupos].map(([mes, videos]) => ({ mes, videos }));
}
export function estadoCurto(v) {
  if (v.aprovado) return { texto: `aprovado ${quando(v.aprovado).replace(/ \d\d:\d\d$/, "")}`, tom: "ok" };
  if (v.travado) return { texto: "travado", tom: "neutro" };
  if (estaParaRevisar(v)) return { texto: "para revisar", tom: "nota" };
  if (tem(v.emoji, "🗄")) return { texto: "arquivado", tom: "neutro" };
  if (tem(v.emoji, "✅")) return { texto: "entregue", tom: "ok" };
  return { texto: "em edição", tom: "neutro" };
}

// O celularzinho do cartão: a cópia leve do vídeo já está na nuvem, e em dia? `copia` vem do espelho
// `studio-revisao-detalhe-v1` (a ponte marca `velha` quando o código do vídeo mudou depois do render que a cópia usou).
export function estadoDaCopia(copia) {
  if (copia?.arq && !copia.velha) return { pronta: true, dica: "Cópia no celular pronta" };
  if (copia?.arq) return { pronta: false, dica: "A cópia no celular é de antes do último ajuste: a nova está a caminho" };
  return { pronta: false, dica: "Cópia ainda subindo" };
}
