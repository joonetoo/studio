// Porteiro da tela Demandas (Joel, 04/12/2026). Só LÊ o ClickUp (WIDE) e os dois Trellos (Fábio e WAD) e devolve
// tudo arrumado para a tela. As chaves ficam nos "secrets" do Supabase (o Joel coloca no painel), nunca na página:
//   CLICKUP_TOKEN  (token pessoal do ClickUp, conta do Joel)
//   TRELLO_KEY + TRELLO_TOKEN  (da conta joelnetofilmes1, a que enxerga os quadros do Fábio e da WAD)
// Só o Joel entra: confere o e-mail de quem chamou antes de buscar qualquer coisa.
// Nunca move, comenta nem marca nada: só GET.

const DONO = "joel.netomga@gmail.com";
const CLICKUP_LISTA = "211079124"; // WIDE · Edição
const FABIO = "PACa07QU"; // Trello "Videos - Joel"
const WAD = "B3cAWe3W"; // Trello "WAD AUDIOVISUAL 2026"

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const resp = (status: number, corpo: unknown) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...CORS, "Content-Type": "application/json" } });

type Card = { id: string; ag: string; cli: string; tit: string; url: string; prazo: string | null; feito?: boolean; pai?: string; desc?: string; alt?: boolean };
type Secao = { nome: string; cards: Card[] };
type Coluna = { ag: string; nome: string; fonte: string; url: string; secoes: Secao[]; recolhidas: Secao[]; erro?: string };

const MES_NOME: Record<string, string> = { janeiro: "jan", fevereiro: "fev", "março": "mar", marco: "mar", abril: "abr", maio: "mai", junho: "jun", julho: "jul", agosto: "ago", setembro: "set", outubro: "out", novembro: "nov", dezembro: "dez" };

// "[OM Medical Spa] Janeiro - Semana 3" → "OM Medical Spa · jan S03"
export function nomeWide(nome: string): string {
  const m = /^\s*\[([^\]]+)\]\s*(.*)$/.exec(nome);
  if (!m) return nome.trim();
  const resto = m[2].trim();
  const s = /^([A-Za-zçÇ]+)\s*-\s*Semana\.?\s*(\d+)/i.exec(resto);
  if (s) {
    const mes = MES_NOME[s[1].toLowerCase()] ?? s[1].toLowerCase().slice(0, 3);
    return `${m[1].trim()} · ${mes} S${s[2].padStart(2, "0")}`;
  }
  return resto ? `${m[1].trim()} · ${resto}` : m[1].trim();
}
const tituloVideo = (nome: string) => nome.replace(/^\s*VIDEO\s*\d*\s*:\s*/i, "").trim();

// data local de São Paulo (AAAA-MM-DD) de um instante
function diaSP(ms: number): string {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
  return p;
}
// ClickUp grava o prazo "sem hora" como meia-noite UTC do dia; usa o dia UTC nesse caso
function prazoClickup(v: unknown): string | null {
  if (!v) return null;
  const ms = Number(v);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  if (d.getUTCHours() === 0 && d.getUTCMinutes() === 0) return d.toISOString().slice(0, 10);
  return diaSP(ms);
}

async function getJson(url: string, init?: RequestInit) {
  const r = await fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 120)}`);
  return r.json();
}

async function wide(): Promise<Coluna> {
  const col: Coluna = { ag: "wide", nome: "WIDE", fonte: "ClickUp", url: `https://app.clickup.com/`, secoes: [], recolhidas: [] };
  const token = Deno.env.get("CLICKUP_TOKEN");
  if (!token) { col.erro = "Falta a chave do ClickUp."; return col; }
  const h = { headers: { Authorization: token } };
  const [lista, eu] = await Promise.all([
    getJson(`https://api.clickup.com/api/v2/list/${CLICKUP_LISTA}`, h),
    getJson(`https://api.clickup.com/api/v2/user`, h),
  ]);
  const meuId = eu?.user?.id;
  const nomes: string[] = (lista.statuses ?? []).map((s: { status: string }) => s.status);
  const fazer = nomes.filter((s) => /fazer/i.test(s));
  const andamento = nomes.filter((s) => /andamento/i.test(s));
  const altera = nomes.filter((s) => /altera/i.test(s));
  const abertos = [...fazer, ...andamento, ...altera];
  const tarefas: any[] = [];
  for (let page = 0; page < 10; page++) {
    const qs = new URLSearchParams({ subtasks: "true", include_closed: "false", page: String(page) });
    abertos.forEach((s) => qs.append("statuses[]", s));
    const r = await getJson(`https://api.clickup.com/api/v2/list/${CLICKUP_LISTA}/task?${qs}`, h);
    tarefas.push(...(r.tasks ?? []));
    if (r.last_page !== false || !(r.tasks ?? []).length) break;
  }
  // Igual ao ClickUp do Joel (pedido de 04/12/2026): o que manda é o status do CARD DA SEMANA (a tarefa de cima),
  // só os que estão no nome dele. Dentro de cada um, um card por vídeo (subtarefa aberta); sem vídeo, o próprio card.
  const doJoel = (t: any) => (t.assignees ?? []).some((a: { id: number }) => a.id === meuId);
  const topo = tarefas.filter((t) => !t.parent && doJoel(t));
  const filhos = new Map<string, any[]>();
  for (const t of tarefas) if (t.parent) filhos.set(t.parent, [...(filhos.get(t.parent) ?? []), t]);
  const texto = (t: any) => String(t.text_content ?? t.description ?? "").replace(/\n{3,}/g, "\n\n").trim().slice(0, 1500);
  const card = (t: any, pai: any | null): Card => ({
    id: `clickup:${t.id}`, ag: "wide",
    cli: pai ? nomeWide(pai.name) : nomeWide(t.name),
    tit: pai ? tituloVideo(t.name) : "",
    url: t.url ?? `https://app.clickup.com/t/${t.id}`,
    prazo: prazoClickup(t.due_date) ?? (pai ? prazoClickup(pai.due_date) : null),
    ...(pai ? { pai: `clickup:${pai.id}` } : {}),
    ...(texto(t) ? { desc: texto(t) } : {}),
    // vídeo em alteração dentro de uma semana que está em outro status: avisa no card
    ...(pai && /altera/i.test(t.status?.status ?? "") && !/altera/i.test(pai.status?.status ?? "") ? { alt: true } : {}),
  });
  const ordenar = (a: Card, b: Card) => (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999") || a.cli.localeCompare(b.cli);
  const de = (st: string[]) => topo.filter((t) => st.includes(t.status?.status)).flatMap((t) => {
    const fs = filhos.get(t.id) ?? [];
    return fs.length ? fs.map((f) => card(f, t)) : [card(t, null)];
  }).sort(ordenar);
  col.secoes = [{ nome: "A fazer", cards: de(fazer) }, { nome: "Em andamento", cards: de(andamento) }, { nome: "Alteração", cards: de(altera) }];
  return col;
}

async function trello(ag: "fabio" | "wad"): Promise<Coluna> {
  const board = ag === "fabio" ? FABIO : WAD;
  const col: Coluna = ag === "fabio"
    ? { ag, nome: "Fábio", fonte: "Trello · Videos - Joel", url: `https://trello.com/b/${FABIO}`, secoes: [], recolhidas: [] }
    : { ag, nome: "WAD", fonte: "Trello · WAD Audiovisual 2026", url: `https://trello.com/b/${WAD}`, secoes: [], recolhidas: [] };
  const key = Deno.env.get("TRELLO_KEY"), token = Deno.env.get("TRELLO_TOKEN");
  if (!key || !token) { col.erro = "Falta a chave do Trello."; return col; }
  const qs = new URLSearchParams({ cards: "open", card_fields: "name,desc,due,dueComplete,shortUrl,shortLink", fields: "name", key, token });
  const listas: any[] = await getJson(`https://api.trello.com/1/boards/${board}/lists?${qs}`);
  const card = (c: any): Card => ({
    id: `trello:${c.shortLink}`, ag, cli: c.name.trim(), tit: "", url: c.shortUrl,
    prazo: c.due ? diaSP(Date.parse(c.due)) : null, ...(c.dueComplete ? { feito: true } : {}),
    ...(String(c.desc ?? "").trim() ? { desc: String(c.desc).replace(/\n{3,}/g, "\n\n").trim().slice(0, 1500) } : {}),
  });
  const secao = (l: any): Secao => {
    const cs = (l.cards ?? []).map(card);
    cs.sort((a: Card, b: Card) => Number(!!a.feito) - Number(!!b.feito) || (a.prazo ?? "9999").localeCompare(b.prazo ?? "9999"));
    return { nome: l.name.trim(), cards: cs };
  };
  const acha = (re: RegExp) => listas.filter((l) => re.test(l.name.trim()));
  if (ag === "fabio") {
    // o quadro do Fábio é só do Joel: mostra TODAS as listas, na ordem do Trello (pedido de 04/12/2026).
    // Demandas e Alteração abertas; as outras fechadas (a seta abre).
    const abre = (l: any) => /^demanda|^altera/i.test(l.name.trim());
    col.secoes = listas.filter(abre).map(secao);
    col.recolhidas = listas.filter((l) => !abre(l)).map(secao);
  } else {
    col.secoes = [...acha(/edi[cç][aã]o\s+joel/i), ...acha(/altera/i)].map(secao);
    col.recolhidas = acha(/aprova/i).map(secao);
  }
  // uma lista renomeada some daqui sem erro: avisa
  if (!col.secoes.length) col.erro = "Não achei as colunas de sempre neste quadro (alguma foi renomeada?).";
  return col;
}

async function quemChamou(req: Request): Promise<string | null> {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return null;
  const r = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
    headers: { Authorization: auth, apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
  });
  if (!r.ok) return null;
  const u = await r.json();
  return String(u?.email ?? "").toLowerCase() || null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if ((await quemChamou(req)) !== DONO) return resp(401, { erro: "Só o dono entra." });
  const tentar = async (f: () => Promise<Coluna>, vazio: Coluna): Promise<Coluna> => {
    try { return await f(); } catch (e) { return { ...vazio, erro: `Não consegui ler agora (${String((e as Error)?.message ?? e).slice(0, 80)}).` }; }
  };
  const [w, f, d] = await Promise.all([
    tentar(wide, { ag: "wide", nome: "WIDE", fonte: "ClickUp", url: "https://app.clickup.com/", secoes: [], recolhidas: [] }),
    tentar(() => trello("fabio"), { ag: "fabio", nome: "Fábio", fonte: "Trello · Videos - Joel", url: `https://trello.com/b/${FABIO}`, secoes: [], recolhidas: [] }),
    tentar(() => trello("wad"), { ag: "wad", nome: "WAD", fonte: "Trello · WAD Audiovisual 2026", url: `https://trello.com/b/${WAD}`, secoes: [], recolhidas: [] }),
  ]);
  return resp(200, { atualizado: new Date().toISOString(), colunas: [w, f, d] });
});
