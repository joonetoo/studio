// Do vídeo aprovado para o lançamento no Ritmo, no padrão que o Joel já usa nos lançamentos dele (conferido nos
// dados de verdade em 04/12/2026):
//   Wide  → "jan S03" (o nome do Studio, com o mês do lote) + o cliente final (mais de 2 min: "vídeo maior de 2 minutos · jan S03");
//           desde 04/12/2026, a pedido do Joel; antes era "semana 03" e dezembro e janeiro se confundiam
//   Fábio → "03 12" (dia e mês do prazo) + o cliente final, sem o número do card
//   WAD   → "Vídeo 04" (ou, sem número, o nome curto do vídeo) + o cliente final
// Aqui só se MONTA a proposta (conta pura, com teste). Quem grava é o próprio Ritmo, pelo caminho protegido dele
// (ver "lançamento automático" no main.js do Ritmo): ele escolhe a aba em aberto, o valor do cadastro e confere o
// livro do que já foi lançado, para nenhum vídeo entrar duas vezes.
import { diaLocal } from "../demandas/logica.js";
import { agenciaDe, nomeUnico, numeroETitulo } from "./logica.js";
import { acharAvulso, tituloDe } from "../demandas/avulsos.js";
import { valorDoVideo } from "./valores.js";

// Só aprovações DEPOIS deste instante lançam sozinhas (os aprovados antes disso o Joel já lançou à mão).
export const LIGADO_EM = "2026-12-04T17:35:00.000Z"; // 14h35 de 04/12/2026 (Brasília): a hora em que entrou no ar
const DOIS_MINUTOS = 120;
const p2 = (n) => String(n).padStart(2, "0");
const MES_CURTO = "jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez";
// Alteração de vídeo já entregue: "alteração", "alterações" (o plural passava e lançou de novo os vídeos 08 e 16 do
// João Cunha em 05/12/2026), sem acento, "v02", "versão 2". O "· ajustes" NÃO entra: é a rodada antes da 1ª aprovação.
// Regra de nomes do Joel (06/12/2026): "V2"/"v02" é SEMPRE versão (alteração), no título da conversa ou no nome do
// vídeo. Dois vídeos na mesma semana se chamam "vid01", "vid02" ("jan S03 vid02"): NÃO é alteração, lança normal e o
// vidNN vai no texto do lançamento. Vídeo sozinho da WAD continua "Vídeo 0X".
export const ALTERACAO = /altera[çc](?:[ãa]o|[õo]es)|\bv\s?0?[2-9]\b|\bvers[ãa]o\s*[2-9]\b/i;
const VID = /(?:\b|(?<=\d))vid\s?0*(\d{1,2})\b/i;
export const vidDe = (...textos) => { for (const t of textos) { const m = VID.exec(String(t ?? "")); if (m) return `vid${p2(Number(m[1]))}`; } return null; };
const ehAlteracao = (nome, v) => ALTERACAO.test(nome) || ALTERACAO.test(String(v.video ?? ""));

// `valores`: o que está anotado em `studio-valores-v1`, já lido por lerValores (valores.js); null = não lido
export function proposta(v, avulsos = [], valores = null) {
  const cliente = agenciaDe(v);
  const nome = nomeUnico(v);
  const resto = nome.replace(/^[^·]+·\s*/, ""); // tira "WIDE · "
  const par = /\(([^)]*)\)\s*$/.exec(resto)?.[1]?.trim() ?? "";
  const final = resto.replace(/\s*\([^)]*\)\s*$/, "").trim();
  const dia = v.aprovado ? new Date(v.aprovado) : new Date();
  // `criado`: quando o vídeo nasceu no Studio. O Ritmo usa para ver se ele já foi lançado à mão (studio.js, jaLancadoAMao)
  // `titulo`: o nome do vídeo no Studio, para o Histórico de lançamentos do Ritmo mostrar de onde veio ("do Studio: …")
  const base = { chave: v.slug, cliente, data: diaLocal(dia), longo: false, semAuto: null, ...(Date.parse(v.criado) ? { criado: v.criado } : {}),
    ...(nome ? { titulo: nome.slice(0, 160) } : {}) };
  if (!cliente) return { ...base, headline: "", subcliente: final, semAuto: "não reconheci a agência pelo nome do vídeo" };
  if (cliente === "avulso") {
    // Avulso (05/12/2026): vai para a aba esporádica "Avulsos" do Ritmo com o valor que o Joel digitou no avulso.
    const a = acharAvulso(v, avulsos ?? []);
    if (!a) return { ...base, headline: final, subcliente: "", semAuto: "não achei qual avulso é este vídeo (falta o código av-… no nome)" };
    const alteracao = ehAlteracao(nome, v);
    return { ...base, headline: `${a.cliente} · ${tituloDe(a)}`.slice(0, 120), subcliente: "", valor: a.valor, avulso: a.id,
      semAuto: alteracao ? "é alteração de um vídeo já entregue e cobrado: não entra de novo no Ritmo"
        : !(Number(a.valor) > 0) ? "avulso sem valor (TikTok ou sem preço): não entra no Ritmo" : null };
  }

  let headline = "", subcliente = final;
  if (cliente === "wide") {
    // O mesmo nome do Studio, com o mês do lote, para dezembro e janeiro não se confundirem (Joel, 04/12/2026):
    // "jan S03", "dez S01 V2". Vem do nome do vídeo ("357 · jan S03 (…)"); sem ele, do parêntese do título.
    const doVideo = new RegExp(`^(?:\\d{2,4}\\s*·\\s*)?((?:${MES_CURTO})\\s*S\\s?\\d{1,2}(?:\\s*(?:vid|V)\\s?\\d{1,2})?)\\b`, "i").exec(String(v.video ?? "").trim())?.[1];
    const doTitulo = new RegExp(`((?:${MES_CURTO})\\s*S\\s?\\d{1,2}(?:\\s*(?:vid|V)\\s?\\d{1,2})?)\\b`, "i").exec(par)?.[1];
    const s = /\bS\s?(\d{1,2})\b/i.exec(par) ?? /\bS\s?(\d{1,2})\b/i.exec(String(v.video ?? ""));
    headline = (doVideo || doTitulo)?.replace(/\s+/g, " ").trim()
      ?? (s ? `semana ${p2(Number(s[1]))}` : (par || numeroETitulo(v.video).titulo || "vídeo"));
    if (Number(v.dur) > DOIS_MINUTOS) { base.longo = true; headline = `vídeo maior de 2 minutos · ${headline}`; }
  } else if (cliente === "fabio") {
    subcliente = final.replace(/\s+\d+$/, "");
    const d = /(\d{1,2})\s*\/\s*(\d{1,2})/.exec(par);
    headline = d ? `${p2(Number(d[1]))} ${p2(Number(d[2]))}` : `${p2(dia.getDate())} ${p2(dia.getMonth() + 1)}`;
  } else {
    // WAD: "Vídeo 04" (número do vídeo com dois dígitos, como o Joel lança à mão) + o cliente final. O número vem do
    // nome do vídeo ("364 · VIDEO 4 · …") ou do título ("(vídeo 4)"); sem número, o que estiver entre parênteses
    // (tirando o "ajustes") ou o título do vídeo. Antes ia o parêntese inteiro e saiu "ajustes" (04/12/2026).
    // Nome com o vídeo depois do cliente ("WAD · João Cunha · Vídeo 08 (alterações do Blight)"): o cliente é só a
    // primeira parte e o vídeo é a segunda; o parêntese aí é situação ("aprovado, aguardando QR"), não nome
    // (05/12/2026: saiu "aprovado, aguardando QR" e "alterações do Blight" como nome do vídeo no Ritmo).
    const partes = final.split(/\s*·\s*/).filter(Boolean);
    const doNome = partes.length > 1 ? partes.slice(1).join(" · ") : "";
    if (doNome) subcliente = partes[0];
    const VIDEO_N = /\bv[íi]deo\s*0*(\d{1,3})\b/i;
    const n = VIDEO_N.exec(String(v.video ?? "")) ?? VIDEO_N.exec(doNome) ?? (doNome ? null : VIDEO_N.exec(par));
    const semAjuste = par.replace(/\s*·?\s*ajustes?\s*$/i, "").replace(/^ajustes?$/i, "").trim();
    headline = n ? `Vídeo ${p2(Number(n[1]))}` : (doNome || semAjuste || numeroETitulo(v.video).titulo || "vídeo");
  }
  // dois vídeos na mesma semana: o vidNN entra no texto do lançamento, sempre como "vid02" (06/12/2026)
  const vid = vidDe(v.video, nome);
  if (vid) headline = (VID.test(headline) ? headline.replace(VID, ` ${vid}`) : `${headline} ${vid}`).replace(/\s+/g, " ").trim();
  // Alteração de um vídeo já entregue não lança de novo sozinha (o Joel pode lançar pelo botão, se for o caso).
  // Só conta como alteração o que o Jota chama assim DEPOIS da entrega: "alteração 2", "(v02)". O "· ajustes" é a
  // rodada de ajuste ANTES da primeira aprovação: é a primeira entrega e lança (Joel, 04/12/2026: o jan S03 da OM Spa
  // ficou sem lançar por causa disso). O livro do Ritmo continua impedindo o mesmo vídeo de entrar duas vezes.
  const alteracao = ehAlteracao(nome, v);
  // valor fora do padrão anotado (ficha em Demandas ou pedido ao Jota, 10/12/2026): o Ritmo lança por ele
  const vp = valorDoVideo(valores, v, cliente);
  return { ...base, headline, subcliente, semAuto: alteracao ? "é alteração de um vídeo já entregue e cobrado: não entra de novo no Ritmo" : null,
    ...(cliente === "wide" && !Number.isFinite(Number(v.dur)) && !vp ? { semDuracao: true } : {}),
    ...(vp ? { valorProprio: vp.valor, valorDe: vp.de, valorChave: vp.chave } : {}) };
}

// Quais vídeos da lista devem lançar sozinhos agora: aprovados depois de LIGADO_EM, fora do livro do Ritmo e sem impedimento.
export function aLancar(lista, livro, ligadoEm = LIGADO_EM, avulsos = [], valores = null) {
  return (lista?.videos ?? [])
    .filter((v) => v.aprovado && Date.parse(v.aprovado) >= Date.parse(ligadoEm) && !(livro && livro[v.slug]))
    .map((v) => proposta(v, avulsos, valores)).filter((p) => !p.semAuto);
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const reais = (n) => `R$ ${Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
// "Lançado no Ritmo: Wide, aba dezembro · “semana 03” · R$ 50,00"
export function textoDoLivro(l) {
  if (!l) return "";
  const nomes = { wide: "Wide", fabio: "Fábio", wad: "WAD", avulsos: "Avulsos" };
  const mes = MESES[Number(String(l.ym ?? "").slice(5, 7)) - 1] ?? l.ym;
  // o valor que está no Ritmo agora (acertado à mão depois de lançar), senão o da hora de lançar (10/12/2026)
  return `${nomes[l.cliente] ?? l.cliente}, aba ${mes} · “${l.headline}” · ${reais(valorNoRitmo(l))}`;
}

// Quanto entrou no Ritmo HOJE (Joel, 10/12/2026): a alteração aprovada hoje de um vídeo lançado ontem aparecia em
// "Aprovados hoje" e somava o valor de ontem no total do dia. Só conta o registro cujo último lançamento (`lancadoEm`, que o
// Ritmo manda no resumo) é do dia de hoje, no relógio do aparelho; sem data, não conta.
export function lancadoNoDia(reg, agora = new Date()) {
  const horas = Array.isArray(reg?.lancadoEm) ? reg.lancadoEm.filter((h) => typeof h === "string") : [];
  const ult = horas.length ? horas.slice().sort().at(-1) : null;
  return !!ult && !Number.isNaN(Date.parse(ult)) && diaLocal(new Date(ult)) === diaLocal(agora);
}
// (11/12/2026) A soma sai do LIVRO, não da lista de aprovados: o vídeo lançado hoje que voltou para ajuste deixa de estar
// aprovado na lista e levava o valor junto (Joel viu R$ 400 no Ritmo e R$ 300 aqui: as duas Marcelle reabertas).
// `agencia` (o filtro da tela) soma só aquele cliente. Devolve também quem foi lançado hoje e não está entre os aprovados.
export function lancadosHoje(livro, aprovados = [], agora = new Date(), agencia = null) {
  const naLista = new Set((aprovados ?? []).map((v) => v?.slug));
  let total = 0;
  const fora = [];
  for (const [slug, reg] of Object.entries(livro && typeof livro === "object" ? livro : {})) {
    if (!reg || typeof reg !== "object" || reg.desfeito || reg.sumiu || (agencia && reg.cliente !== agencia)) continue;
    const n = valorNoRitmo(reg);
    if (!Number.isFinite(n) || !lancadoNoDia(reg, agora)) continue;
    total += n;
    if (!naLista.has(slug)) fora.push({ slug, valor: n });
  }
  return { total, fora };
}
// O que a tela mostra no total de hoje (Joel, 11/12/2026: "o Ritmo não pode falhar, afeta meu faturamento"): sem o livro
// do Ritmo lido, ou com o Ritmo ainda carregando, NUNCA um número (seria menor que o de verdade): "conferindo".
export function totalDeHoje({ livro, pronto, aprovados = [], agencia = null, agora = new Date() }) {
  if (!livro || typeof livro !== "object" || pronto === false) return { estado: "conferindo", total: null, fora: [] };
  const r = lancadosHoje(livro, aprovados, agora, agencia);
  return { estado: r.total > 0 ? "valor" : "nada", ...r };
}
export function somaLancadaHoje(livro, agora = new Date(), agencia = null) {
  return lancadosHoje(livro, [], agora, agencia).total;
}

// Quando o vídeo entrou no Ritmo, para mostrar na linha (Joel, 10/12/2026): "hoje às 08:25" ou "em 09/12 às 17:35".
// `hoje` diz se o último lançamento é de hoje: só esse ganha Desfazer em "Aprovados hoje" e entra no total do dia; o de
// outro dia, num vídeo aprovado hoje, é alteração de um vídeo já lançado e não pode ser desfeito dali (apagaria o certo).
export function quandoLancado(reg, agora = new Date()) {
  const horas = Array.isArray(reg?.lancadoEm) ? reg.lancadoEm.filter((h) => typeof h === "string" && !Number.isNaN(Date.parse(h))) : [];
  if (!horas.length) return { hoje: false, texto: "" };
  const d = new Date(horas.slice().sort().at(-1));
  const p = (n) => String(n).padStart(2, "0");
  const hora = `${p(d.getHours())}:${p(d.getMinutes())}`;
  const hoje = diaLocal(d) === diaLocal(agora);
  return { hoje, texto: hoje ? `hoje às ${hora}` : `em ${p(d.getDate())}/${p(d.getMonth() + 1)} às ${hora}` };
}

// O valor que o vídeo tem no Ritmo agora: `valorAgora` quando o Joel acertou à mão depois (o Ritmo manda), senão o do livro.
export function valorNoRitmo(reg) {
  const a = Number(reg?.valorAgora);
  return Number.isFinite(a) && typeof reg?.valorAgora === "number" ? a : Number(reg?.valor);
}
// Fora do padrão: o valor do Ritmo não é o padrão do cliente (`padroes` vem do Ritmo). Devolve o padrão, ou null.
export function foraDoPadrao(reg, padroes) {
  if (!reg || reg.cliente === "avulsos" || reg.avulso) return null;
  const pad = typeof reg.padrao === "number" ? reg.padrao : Number(padroes?.[reg.cliente]);
  const val = valorNoRitmo(reg);
  if (!Number.isFinite(pad) || !Number.isFinite(val) || pad <= 0) return null;
  // vídeo longo da WIDE (padrão + 5) não é "fora do padrão"
  if (Math.abs(val - pad) < 0.005 || (reg.cliente === "wide" && Math.abs(val - pad - 5) < 0.005 && !reg.valorProprio)) return null;
  return pad;
}
