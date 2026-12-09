// Limites do Claude (05/12/2026): as contas das três barras (contexto do Jota, sessão de 5 h e semana).
// Os números vêm da linha `studio-limites-v1`, que a ponte do Mac publica a partir do mod studio-status. Só leitura.

export const VELHO_MS = 5 * 60 * 1000; // sem leitura nova há 5 min: Mac desligado ou Claude fechado
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

export const corDe = (pct) => (pct >= 85 ? "vermelho" : pct >= 65 ? "amarelo" : "verde");

const doisDig = (n) => String(n).padStart(2, "0");
export const horaCurta = (d) => `${d.getHours()}h${doisDig(d.getMinutes())}`;
const mesmoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// "às 9h10" (hoje), "amanhã 7h00" ou "ter 7h00"
export function quando(iso, agora) {
  const ms = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms);
  if (mesmoDia(d, agora)) return `às ${horaCurta(d)}`;
  const amanha = new Date(agora); amanha.setDate(amanha.getDate() + 1);
  if (mesmoDia(d, amanha)) return `amanhã ${horaCurta(d)}`;
  return `${DIAS[d.getDay()]} ${horaCurta(d)}`;
}

// "lido às 4h12" ou "lido ontem às 22h40" ou "lido em 03/12 às 9h00"
export function lidoEm(iso, agora) {
  const ms = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(ms)) return null;
  const d = new Date(ms);
  if (mesmoDia(d, agora)) return `lido às ${horaCurta(d)}`;
  const ontem = new Date(agora); ontem.setDate(ontem.getDate() - 1);
  if (mesmoDia(d, ontem)) return `lido ontem às ${horaCurta(d)}`;
  return `lido em ${doisDig(d.getDate())}/${doisDig(d.getMonth() + 1)} às ${horaCurta(d)}`;
}

// "atualizado agora", "atualizado há 3 min"; mais de 1 h volta ao "lido às 9h10"
export function atualizadoHa(iso, agora) {
  const ms = iso ? Date.parse(iso) : NaN;
  if (Number.isNaN(ms)) return null;
  const min = Math.floor((agora - ms) / 60000);
  if (min < 1) return "atualizado agora";
  if (min < 60) return `atualizado há ${min} min`;
  return lidoEm(iso, agora);
}

// (09/12/2026) Uma barra nunca some: se a leitura nova chega sem um dos números, fica o último que se sabia (com a hora
// dele). Cada grupo anda junto: o número, a hora em que renova e a hora em que foi lido.
const GRUPOS = [["contexto", "tokens", "janela", "contextoLidoEm"], ["sessao", "sessaoRenova", "sessaoLidoEm"], ["semana", "semanaRenova", "semanaLidoEm"]];
export function juntarValor(antes, novo) {
  if (!novo || typeof novo !== "object") return antes ?? null;
  if (!antes || typeof antes !== "object") return novo;
  const v = { ...novo };
  for (const g of GRUPOS) {
    if (pctOk(novo[g[0]]) === null && pctOk(antes[g[0]]) !== null) {
      for (const c of g) v[c] = antes[c] ?? null;
      if (g[0] !== "contexto" && !antes[g.at(-1)]) v[g.at(-1)] = antes.limitesLidoEm ?? null;
    }
  }
  return v;
}

const mil = (n) => `${Math.round(n / 1000).toLocaleString("pt-BR")} mil`;
const pctOk = (v) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : null);

// Recebe o valor da linha e a hora de agora; devolve o que a tela desenha.
export function montarLimites(v, agora = new Date()) {
  if (!v || typeof v !== "object") return { barras: [], maior: null, velho: false, lido: null, nada: true };
  const barras = [];
  const ctx = pctOk(v.contexto);
  const ctxVelho = !v.contextoLidoEm || agora - Date.parse(v.contextoLidoEm) > VELHO_MS;
  if (ctx !== null) {
    const info = ctx >= 92 ? "o Jota vai resumir a conversa logo"
      : v.tokens && v.janela ? `${mil(v.tokens)} de ${mil(v.janela)}` : null;
    barras.push({ id: "contexto", nome: "Contexto do Jota", pct: ctx, cor: corDe(ctx), info, velho: ctxVelho,
      nota: ctxVelho ? lidoEm(v.contextoLidoEm, agora) : null });
  }
  const sessao = pctOk(v.sessao);
  if (sessao !== null) {
    const r = quando(v.sessaoRenova, agora);
    const lido = v.sessaoLidoEm || v.limitesLidoEm;
    const velho = !lido || agora - Date.parse(lido) > VELHO_MS;
    barras.push({ id: "sessao", nome: "Sessão (5 horas)", pct: sessao, cor: corDe(sessao),
      info: r ? (sessao >= 100 ? `parado até ${r.replace(/^às /, "")}` : `renova ${r}`) : null, forte: sessao >= 100,
      velho, nota: velho ? lidoEm(lido, agora) : null });
  }
  const semana = pctOk(v.semana);
  if (semana !== null) {
    const r = quando(v.semanaRenova, agora);
    const lido = v.semanaLidoEm || v.limitesLidoEm;
    const velho = !lido || agora - Date.parse(lido) > VELHO_MS;
    barras.push({ id: "semana", nome: "Semana", pct: semana, cor: corDe(semana),
      info: r ? (semana >= 100 ? `parado até ${r.replace(/^às /, "")}` : `renova ${r}`) : null, forte: semana >= 100,
      velho, nota: velho ? lidoEm(lido, agora) : null });
  }
  const lidoIso = v.limitesLidoEm || v.contextoLidoEm || null;
  const velho = !lidoIso || agora - Date.parse(lidoIso) > VELHO_MS;
  const maior = barras.length ? barras.reduce((a, b) => (b.pct > a.pct ? b : a)) : null;
  const estourado = barras.find((b) => b.forte && (b.id === "sessao" || b.id === "semana")) ?? null;
  return { barras, maior, velho, lido: lidoEm(lidoIso, agora), atualizado: atualizadoHa(lidoIso, agora), estourado, nada: barras.length === 0 };
}
