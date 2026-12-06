// Porteiro da tela Demandas (Joel, 04/12/2026). Só LÊ o ClickUp (WIDE) e os dois Trellos (Fábio e WAD) e devolve
// tudo arrumado para a tela. As chaves ficam nos "secrets" do Supabase (o Joel coloca no painel), nunca na página:
//   CLICKUP_TOKEN  (token pessoal do ClickUp, conta do Joel)
//   TRELLO_KEY + TRELLO_TOKEN  (da conta joelnetofilmes1, a que enxerga os quadros do Fábio e da WAD)
// Só o Joel entra: confere o e-mail de quem chamou antes de buscar qualquer coisa.
// Nunca move, comenta nem marca nada: só GET no ClickUp e no Trello.
// Dois pedidos: sem nada no corpo devolve os três quadros; com { card: "trello:<id>" } ou { card: "clickup:<id>" }
// devolve UM card inteiro para leitura (descrição com os links, anexos, comentários e movimentos).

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

type Evento = { tipo: "comentario" | "moveu" | "anexou"; quem: string; quando: string; texto: string };
type Anexo = { nome: string; url?: string; quando?: string };
type Detalhe = { id: string; nome: string; lista: string; url: string; prazo: string | null; desc: string; etiquetas: string[]; anexos: Anexo[]; eventos: Evento[]; pai?: { nome: string; desc: string; eventos: Evento[] } };

// O ClickUp e o Trello guardam o texto em "markdown". Aqui vira texto simples, com o ENDEREÇO dos links à vista
// (no campo de texto puro do ClickUp o endereço some: ficava só "Link:").
export function semMarkdown(md: string): string {
  return String(md ?? "")
    .replace(/!?\[([^\]]*)\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/g, (_m, t, u) => {
      const txt = String(t).replace(/\\(.)/g, "$1").trim();
      return !txt || txt === u ? u : `${txt} (${u})`;
    })
    .replace(/\\([_*[\]()#+\-.!~`>|\\])/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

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

// o texto de uma tarefa do ClickUp: de preferência o markdown (tem o endereço dos links); senão o texto puro
const textoClickup = (t: any) => (t.markdown_description ? semMarkdown(t.markdown_description) : String(t.text_content ?? t.description ?? "").replace(/\n{3,}/g, "\n\n").trim());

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
    const qs = new URLSearchParams({ subtasks: "true", include_closed: "false", include_markdown_description: "true", page: String(page) });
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
  const texto = (t: any) => textoClickup(t).slice(0, 1500);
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
    ...(String(c.desc ?? "").trim() ? { desc: semMarkdown(c.desc).slice(0, 1500) } : {}),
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

// ---------- um card inteiro, para o Joel ler (só leitura) ----------
const corta = (t: string, n = 4000) => (t.length > n ? t.slice(0, n) + "…" : t);

async function detalheTrello(curto: string): Promise<Detalhe> {
  if (!/^[A-Za-z0-9]{6,24}$/.test(curto)) throw new Error("card com nome estranho");
  const key = Deno.env.get("TRELLO_KEY"), token = Deno.env.get("TRELLO_TOKEN");
  if (!key || !token) throw new Error("Falta a chave do Trello.");
  const qs = new URLSearchParams({
    fields: "name,desc,due,dueComplete,shortUrl,labels", list: "true", list_fields: "name", board: "true", board_fields: "shortLink",
    attachments: "true", attachment_fields: "name,url,date,isUpload",
    actions: "commentCard,updateCard:idList,addAttachmentToCard", actions_limit: "60", action_memberCreator_fields: "fullName",
    key, token,
  });
  const c = await getJson(`https://api.trello.com/1/cards/${curto}?${qs}`);
  if (![FABIO, WAD].includes(c.board?.shortLink)) throw new Error("esse card não é dos quadros do Joel");
  const eventos: Evento[] = [];
  for (const a of c.actions ?? []) {
    const quem = String(a.memberCreator?.fullName ?? "alguém"), quando = String(a.date ?? "");
    if (a.type === "commentCard") eventos.push({ tipo: "comentario", quem, quando, texto: corta(semMarkdown(a.data?.text ?? "")) });
    else if (a.type === "addAttachmentToCard") eventos.push({ tipo: "anexou", quem, quando, texto: String(a.data?.attachment?.name ?? "um arquivo") });
    else if (a.type === "updateCard" && a.data?.listBefore && a.data?.listAfter) eventos.push({ tipo: "moveu", quem, quando, texto: `de ${a.data.listBefore.name} para ${a.data.listAfter.name}` });
  }
  return {
    id: `trello:${curto}`, nome: String(c.name ?? "").trim(), lista: String(c.list?.name ?? "").trim(), url: c.shortUrl,
    prazo: c.due ? diaSP(Date.parse(c.due)) : null, desc: corta(semMarkdown(c.desc ?? ""), 8000),
    etiquetas: (c.labels ?? []).map((l: any) => String(l.name ?? "").trim()).filter(Boolean),
    // arquivo enviado ao Trello só abre com a conta do Trello: vai só o nome; link de fora (Drive…) vai com o endereço
    anexos: (c.attachments ?? []).map((a: any) => ({ nome: String(a.name ?? "arquivo"), quando: a.date, ...(a.isUpload ? {} : { url: a.url }) })),
    eventos,
  };
}

async function tarefaClickup(id: string, h: RequestInit) {
  const [t, c] = await Promise.all([
    getJson(`https://api.clickup.com/api/v2/task/${id}?include_markdown_description=true`, h),
    getJson(`https://api.clickup.com/api/v2/task/${id}/comment`, h),
  ]);
  if (String(t.list?.id) !== CLICKUP_LISTA) throw new Error("essa tarefa não é da lista de edição");
  const eventos: Evento[] = (c.comments ?? []).map((m: any) => ({
    tipo: "comentario" as const, quem: String(m.user?.username ?? "alguém"),
    quando: Number.isFinite(Number(m.date)) ? new Date(Number(m.date)).toISOString() : "", texto: corta(String(m.comment_text ?? "").trim()),
  })).filter((e: Evento) => e.texto);
  return { t, eventos };
}

async function detalheClickup(id: string): Promise<Detalhe> {
  if (!/^[a-z0-9]{5,20}$/i.test(id)) throw new Error("tarefa com nome estranho");
  const token = Deno.env.get("CLICKUP_TOKEN");
  if (!token) throw new Error("Falta a chave do ClickUp.");
  const h = { headers: { Authorization: token } };
  const { t, eventos } = await tarefaClickup(id, h);
  const det: Detalhe = {
    id: `clickup:${id}`, nome: t.parent ? tituloVideo(t.name) : nomeWide(t.name), lista: String(t.status?.status ?? ""),
    url: t.url ?? `https://app.clickup.com/t/${id}`, prazo: prazoClickup(t.due_date), desc: corta(textoClickup(t), 8000),
    etiquetas: (t.tags ?? []).map((g: any) => String(g.name ?? "")).filter(Boolean),
    anexos: (t.attachments ?? []).map((a: any) => ({ nome: String(a.title ?? "arquivo"), quando: Number.isFinite(Number(a.date)) ? new Date(Number(a.date)).toISOString() : undefined })),
    eventos,
  };
  // vídeo dentro de uma semana: o card da semana (onde costuma ficar o link do material) vai junto
  if (t.parent) {
    try {
      const p = await tarefaClickup(String(t.parent), h);
      det.pai = { nome: nomeWide(p.t.name), desc: corta(textoClickup(p.t), 8000), eventos: p.eventos };
      if (!det.prazo) det.prazo = prazoClickup(p.t.due_date);
    } catch { /* sem o card da semana, o vídeo aparece sozinho */ }
  }
  return det;
}

async function detalhe(card: string): Promise<Detalhe> {
  const [onde, id] = [card.slice(0, card.indexOf(":")), card.slice(card.indexOf(":") + 1)];
  if (onde === "trello") return detalheTrello(id);
  if (onde === "clickup") return detalheClickup(id);
  throw new Error("card de onde?");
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
  if (req.method === "POST") {
    const corpo = await req.json().catch(() => null);
    if (corpo && typeof corpo.card === "string" && corpo.card) {
      try { return resp(200, { card: await detalhe(corpo.card) }); }
      // C34 (06/12/2026): o motivo de verdade fica só no registro da função; o app recebe uma frase fixa
      catch (e) { console.error("card", e); return resp(200, { erro: "Não consegui ler esse card agora." }); }
    }
  }
  const tentar = async (f: () => Promise<Coluna>, vazio: Coluna): Promise<Coluna> => {
    try { return await f(); } catch (e) { console.error(vazio.ag, e); return { ...vazio, erro: "Não consegui ler agora." }; }
  };
  const [w, f, d] = await Promise.all([
    tentar(wide, { ag: "wide", nome: "WIDE", fonte: "ClickUp", url: "https://app.clickup.com/", secoes: [], recolhidas: [] }),
    tentar(() => trello("fabio"), { ag: "fabio", nome: "Fábio", fonte: "Trello · Videos - Joel", url: `https://trello.com/b/${FABIO}`, secoes: [], recolhidas: [] }),
    tentar(() => trello("wad"), { ag: "wad", nome: "WAD", fonte: "Trello · WAD Audiovisual 2026", url: `https://trello.com/b/${WAD}`, secoes: [], recolhidas: [] }),
  ]);
  return resp(200, { atualizado: new Date().toISOString(), colunas: [w, f, d] });
});
