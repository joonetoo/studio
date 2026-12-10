// O Jota dentro do Studio de produção (Joel, 04/12/2026: "meu próprio sistema, e por trás quem roda é o Claude").
// Contas puras, sem tela e sem nuvem: fáceis de testar.

// Em que grupo cada conversa do Jota entra, pelo emoji do começo do título (o mesmo que o Joel vê no Claude).
// ✅ não aparece (já está em "Aprovados hoje"; o Jota também arquiva as concluídas).
const GRUPOS = [
  { id: "fazendo", nome: "Fazendo agora", emojis: ["✂", "🔁", "📤"] },
  { id: "voce", nome: "Prontos para você", emojis: ["👀"] },
  { id: "esperando", nome: "Esperando a vez", emojis: ["⏳"] },
  { id: "fila", nome: "Na fila", emojis: ["⏸"] },
];
const ETIQUETA = { "✂": "editando", "🔁": "ajuste em andamento", "📤": "exportando", "👀": "pronto para você", "⏳": "esperando a vez", "⏸": "na fila" };
const semVariacao = (s) => String(s ?? "").replace(/️/g, "");

// O emoji que manda é o do começo do título (às vezes o campo `emoji` fica velho); sem nada no título, vale o campo.
export function emojiDe(c) {
  const t = semVariacao(c?.titulo).trim();
  for (const g of GRUPOS) for (const e of g.emojis) if (t.startsWith(e)) return e;
  if (t.startsWith("✅")) return "✅";
  const e = semVariacao(c?.emoji).trim();
  return e || null;
}
export const nomeDaConversa = (c) => semVariacao(c?.titulo).replace(/^[^\p{L}\p{N}(]+/u, "").trim() || "Conversa sem nome";

// { grupos: [{ id, nome, itens: [{ id, emoji, nome, etiqueta, desde, viva }] }], contas: { fazendo, voce, esperando, fila } }
export function listaDoJota(conversas) {
  const grupos = GRUPOS.map((g) => ({ id: g.id, nome: g.nome, itens: [] }));
  for (const c of Array.isArray(conversas) ? conversas : []) {
    const e = emojiDe(c);
    const i = GRUPOS.findIndex((g) => g.emojis.includes(e));
    if (i < 0) continue;
    grupos[i].itens.push({ id: String(c.id ?? c.titulo), emoji: e, nome: nomeDaConversa(c), etiqueta: ETIQUETA[e] ?? "", desde: c.desde ?? null, viva: GRUPOS[i].id === "fazendo" });
  }
  // em cada grupo, o mais recente primeiro (em "Esperando a vez", o que chegou primeiro sai primeiro: mais antigo em cima)
  for (const g of grupos) g.itens.sort((a, b) => (g.id === "esperando" || g.id === "fila" ? 1 : -1) * ((Date.parse(a.desde) || 0) - (Date.parse(b.desde) || 0)));
  const contas = Object.fromEntries(grupos.map((g) => [g.id, g.itens.length]));
  return { grupos, contas };
}

// O que o Jota está fazendo, numa frase curta para o topo da coluna.
export function estadoDoJota({ contas, renders = 0, acordado }) {
  if (acordado === false) return { tom: "fora", texto: "fora do ar (Mac dormindo ou Claude fechado)" };
  if (acordado == null) return { tom: "nao-sei", texto: "conferindo o Mac…" };
  if ((contas?.fazendo ?? 0) > 0 || renders > 0) return { tom: "trabalhando", texto: "trabalhando agora" };
  if ((contas?.esperando ?? 0) + (contas?.fila ?? 0) > 0) return { tom: "esperando", texto: "com trabalho na fila" };
  return { tom: "livre", texto: "livre" };
}

// A conversa que aparece no app: o que a ponte espelhou + o que o Joel acabou de mandar e ainda não apareceu lá.
// Mensagem nossa some da lista de "a caminho" quando aparece na conversa (a ponte marca `pedido` com o id).
export function conversaNaTela(espelho, enviadas, mac) {
  const msgs = Array.isArray(espelho?.mensagens) ? espelho.mensagens : [];
  const vistos = new Set(msgs.map((m) => m.pedido).filter(Boolean));
  const extra = (Array.isArray(enviadas) ? enviadas : []).filter((p) => p && !vistos.has(p.id)).map((p) => {
    const e = mac?.entregues?.[p.id];
    // aMao (10/12/2026): o arquivo foi para entregues/ sem passar pelo carteiro (o Jota leu direto da caixinha):
    // não é "entregue ✓", porque não entrou na conversa.
    const situacao = p.falhou ? "falhou" : e?.aMao ? "a-mao" : e?.jota ? "entregue" : e?.acordando ? "acordando" : e?.caixa ? "no-mac" : p.naNuvem ? "na-nuvem" : "saindo";
    return { id: p.id, q: "e", t: p.criado, texto: p.texto, situacao };
  });
  // Cada uma entra no lugar da hora dela (10/12/2026: uma que nunca apareceu na conversa ficava presa no fim);
  // sem hora legível, vai para o fim como antes.
  const tela = [...msgs];
  for (const x of extra) {
    const t = Date.parse(x.t);
    const i = Number.isFinite(t) ? tela.findIndex((m) => Date.parse(m.t) > t) : -1;
    if (i < 0) tela.push(x); else tela.splice(i, 0, x);
  }
  return tela;
}
// enviadas que já podem sair da memória do aparelho (apareceram na conversa, ou são velhas demais)
// (10/12/2026) e as que o Mac já entregou mas nunca vão aparecer: o Jota zerou depois (o espelho começa depois delas) ou
// leu direto da caixinha (aMao, some 10 min depois). Antes ficavam 24 h desenhadas por cima da conversa nova.
export function enviadasQueFicam(enviadas, espelho, agora = Date.now(), mac = null) {
  const msgs = espelho?.mensagens ?? [];
  const vistos = new Set(msgs.map((m) => m.pedido).filter(Boolean));
  const inicio = msgs.length ? Math.min(...msgs.map((m) => Date.parse(m.t)).filter(Number.isFinite)) : NaN;
  return (enviadas ?? []).filter((p) => {
    if (!p || vistos.has(p.id)) return false;
    const criado = Date.parse(p.criado) || 0;
    if (agora - criado >= 24 * 3600 * 1000) return false;
    const e = mac?.entregues?.[p.id];
    if (e?.aMao && agora - criado > 10 * 60 * 1000) return false;
    if (e?.jota && Number.isFinite(inicio) && criado < inicio) return false;
    return true;
  });
}

// (auditoria C08, 06/12/2026) as que ainda não chegaram à nuvem: o app fechou no meio do envio ("enviando…" para
// sempre) ou não havia sinal ("falhou"). Reenviar é seguro: o id é o mesmo e a nuvem ignora id repetido.
export function aReenviar(enviadas, agora = Date.now()) {
  return (Array.isArray(enviadas) ? enviadas : []).filter((p) => p && p.id && typeof p.texto === "string" && !p.naNuvem
    && agora - (Date.parse(p.criado) || 0) < 24 * 3600 * 1000);
}

export const SITUACAO = { saindo: "enviando…", "na-nuvem": "a caminho do Mac", "no-mac": "chegou no Mac, entregando", entregue: "entregue ✓", "a-mao": "o Jota leu direto da caixinha (fora da conversa)", acordando: "o Jota tinha parado; acordando ele", falhou: "não foi: toque para tentar de novo" };

// "19:41" hoje, "ontem 19:41", "03/12 19:41"
export function horaDaFala(iso, agora = new Date()) {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  const h = `${p(d.getHours())}:${p(d.getMinutes())}`;
  const dia = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const ontem = new Date(agora); ontem.setDate(ontem.getDate() - 1);
  return dia(d) === dia(agora) ? h : dia(d) === dia(ontem) ? `ontem ${h}` : `${p(d.getDate())}/${p(d.getMonth() + 1)} ${h}`;
}

// Texto simples do Jota em blocos para desenhar SEM innerHTML: parágrafo, título, lista, tabela, código.
// Cada bloco: { tipo: "p"|"h"|"ul"|"ol"|"tabela"|"codigo", linhas | itens | cab+corpo | texto }
export function blocos(texto) {
  const linhas = String(texto ?? "").replace(/\r/g, "").split("\n");
  const out = [];
  for (let i = 0; i < linhas.length;) {
    const l = linhas[i];
    if (!l.trim()) { i++; continue; }
    if (l.trim().startsWith("```")) {
      const corpo = []; i++;
      while (i < linhas.length && !linhas[i].trim().startsWith("```")) corpo.push(linhas[i++]);
      i++; out.push({ tipo: "codigo", texto: corpo.join("\n") }); continue;
    }
    if (/^\s*\|.*\|\s*$/.test(l)) {
      const tab = [];
      while (i < linhas.length && /^\s*\|.*\|\s*$/.test(linhas[i])) tab.push(linhas[i++]);
      const cel = (x) => x.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const semSeparador = tab.filter((x) => !/^\s*\|?\s*:?-{2,}/.test(x.replace(/\|/g, "|")) || !/^[\s|:-]+$/.test(x));
      out.push({ tipo: "tabela", cab: cel(semSeparador[0] ?? ""), corpo: semSeparador.slice(1).map(cel) }); continue;
    }
    if (/^\s*#{1,6}\s+/.test(l)) { out.push({ tipo: "h", texto: l.replace(/^\s*#{1,6}\s+/, "") }); i++; continue; }
    if (/^\s*[-*•]\s+/.test(l)) {
      const itens = [];
      while (i < linhas.length && /^\s*[-*•]\s+/.test(linhas[i])) itens.push(linhas[i++].replace(/^\s*[-*•]\s+/, ""));
      out.push({ tipo: "ul", itens }); continue;
    }
    if (/^\s*\d+[.)]\s+/.test(l)) {
      const itens = [];
      while (i < linhas.length && /^\s*\d+[.)]\s+/.test(linhas[i])) itens.push(linhas[i++].replace(/^\s*\d+[.)]\s+/, ""));
      out.push({ tipo: "ol", itens }); continue;
    }
    const par = [];
    while (i < linhas.length && linhas[i].trim() && !/^\s*(\||#{1,6}\s|[-*•]\s|\d+[.)]\s|```)/.test(linhas[i])) par.push(linhas[i++]);
    if (!par.length) { out.push({ tipo: "p", linhas: [l] }); i++; continue; }
    out.push({ tipo: "p", linhas: par });
  }
  return out;
}
// Pedaços de uma linha: texto, **negrito**, `código` e links (só http/https)
export function pedacos(linha) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`|https?:\/\/[^\s)]+|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let ult = 0, m;
  while ((m = re.exec(linha))) {
    if (m.index > ult) out.push({ t: "txt", v: linha.slice(ult, m.index) });
    const x = m[0];
    if (x.startsWith("**")) out.push({ t: "b", v: x.slice(2, -2) });
    else if (x.startsWith("`")) {
      // código que é só um endereço (o Jota costuma mandar o link do Drive assim) vira link clicável, com a cara de código
      const v = x.slice(1, -1);
      out.push(/^https?:\/\/\S+$/.test(v) ? { t: "a", v, href: v, code: true } : { t: "code", v });
    } else if (x.startsWith("[")) { const k = /^\[([^\]]+)\]\((.+)\)$/.exec(x); out.push({ t: "a", v: k[1], href: k[2] }); }
    else {
      // o ponto (ou vírgula etc.) do fim da frase não faz parte do endereço
      const fim = /[.,;:!?]+$/.exec(x)?.[0] ?? "";
      const url = fim ? x.slice(0, -fim.length) : x;
      out.push({ t: "a", v: url, href: url });
      if (fim) out.push({ t: "txt", v: fim });
    }
    ult = m.index + x.length;
  }
  if (ult < linha.length) out.push({ t: "txt", v: linha.slice(ult) });
  return out;
}
