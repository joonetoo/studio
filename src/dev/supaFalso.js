// Nuvem de MENTIRA, só para o servidor de teste (npm run falsa). Não fala com o Supabase, o ClickUp nem o Trello:
// quadros com nomes e títulos inventados e uma "app_data" guardada só neste navegador.
// Também finge o Mac: 3 s depois de um pedido chegar, ele vai para a caixinha; 6 s depois, entregue ao Jota.
export const SUPABASE_URL = "falsa";
export const EMAIL_DO_DONO = "joel.netomga@gmail.com";
export const APELIDO_DO_DONO = "Joel";
export const FALSA = true;

const CHAVE = "falsa-app_data";
const banco = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
const salvar = (b) => localStorage.setItem(CHAVE, JSON.stringify(b));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// window.__falhar = true no console faz a nuvem falhar (para testar o "não consegui mandar")
const falhou = () => (window.__falhar ? { message: "Failed to fetch (falsa)" } : null);

function macInicial() {
  return {
    visto: new Date().toISOString(),
    entregues: {},
    jota: { "clickup:exemplo0k7n": "rev", "clickup:exemplo090z": "rev", "clickup:exemplo08ra": "rev", "clickup:exemplo08re": "edit", "clickup:exemplo08rk": "fila", "clickup:exemplo08d8": "fila" },
  };
}
function garantirMac() {
  const b = banco();
  if (!b["demandas-mac-v1"]) { b["demandas-mac-v1"] = { data: macInicial(), updated_at: new Date().toISOString() }; salvar(b); }
  const m = b["demandas-mac-v1"];
  m.data.visto = new Date().toISOString();
  salvar(b);
}
function fingirMac(pedidoId) {
  setTimeout(() => { const b = banco(); const m = b["demandas-mac-v1"]; if (!m) return; m.data.entregues[pedidoId] = { caixa: new Date().toISOString(), jota: null }; salvar(b); }, 3000);
  setTimeout(() => { const b = banco(); const m = b["demandas-mac-v1"]; if (!m) return; m.data.entregues[pedidoId].jota = new Date().toISOString(); salvar(b); }, 6000);
}

function consulta() {
  const q = { filtros: [], acao: "select", valores: null, retorno: false };
  const api = {
    select() { q.retorno = true; return api; },
    eq(c, v) { q.filtros.push([c, v]); return api; },
    update(v) { q.acao = "update"; q.valores = v; return api; },
    insert(v) { q.acao = "insert"; q.valores = v; return executar(); },
    maybeSingle() { return executar(true); },
    then(ok, erro) { return executar().then(ok, erro); },
  };
  async function executar(single) {
    await espera(150);
    const f = falhou(); if (f) return { data: null, error: f };
    garantirMac();
    const b = banco();
    const id = (q.filtros.find(([c]) => c === "id") || [])[1];
    if (q.acao === "insert") {
      if (b[q.valores.id]) return { data: null, error: { code: "23505", message: "duplicate key" } };
      b[q.valores.id] = { data: q.valores.data, updated_at: q.valores.updated_at }; salvar(b);
      (q.valores.data.pedidos || []).forEach((p) => fingirMac(p.id));
      return { data: null, error: null };
    }
    if (q.acao === "update") {
      const l = b[id];
      const carimbo = (q.filtros.find(([c]) => c === "updated_at") || [])[1];
      if (!l || (carimbo && l.updated_at !== carimbo)) return { data: [], error: null };
      const antes = new Set((l.data.pedidos || []).map((p) => p.id));
      b[id] = { data: q.valores.data, updated_at: q.valores.updated_at }; salvar(b);
      (q.valores.data.pedidos || []).filter((p) => !antes.has(p.id)).forEach((p) => fingirMac(p.id));
      return { data: [{ updated_at: q.valores.updated_at }], error: null };
    }
    const l = b[id];
    return { data: l ? { data: l.data, updated_at: l.updated_at } : null, error: null };
  }
  return api;
}

const w = (id, cli, tit, prazo, pai) => ({ id: `clickup:${id}`, ag: "wide", cli, tit, url: `https://app.clickup.com/t/${id}`, prazo, ...(pai ? { pai: `clickup:${pai}` } : {}) });
const t = (ag, id, cli, prazo, feito) => ({ id: `trello:${id}`, ag, cli, tit: "", url: `https://trello.com/c/${id}`, prazo, ...(feito ? { feito: true } : {}) });
const QUADROS = () => ({
  atualizado: new Date().toISOString(),
  colunas: [
    { ag: "wide", nome: "WIDE", fonte: "ClickUp", url: "https://app.clickup.com/", secoes: [
      { nome: "A fazer", cards: [] },
      { nome: "Em andamento", cards: [
        { ...w("exemplo0t00", "Dr. Caio Nery · dez S01", "", null), desc: "Texto de exemplo do card.\nSegunda linha, para testar o abrir e fechar." },
        w("exemplo08qt", "Spa Jardim · dez S03", "Título de exemplo do vídeo 7, com tamanho parecido com o de verdade.", "2026-12-10", "exemplo08qr"),
        w("exemplo0k74", "Dra. Lívia Prates · dez S04", "Título de exemplo do vídeo 2, com tamanho parecido com o de verdade.", "2026-12-17", "exemplo0k73"),
        w("exemplo0k78", "Dra. Lívia Prates · dez S05", "Título de exemplo do vídeo 5, com tamanho parecido com o de verdade.", "2026-12-17", "exemplo0k77"),
        w("exemplo090x", "Dra. Sofia Jardim · dez S04", "Título de exemplo do vídeo 1, com tamanho parecido com o de verdade.", "2026-12-17", "exemplo090w"),
        w("exemplo0910", "Dra. Sofia Jardim · dez S05", "Título de exemplo do vídeo 9, com tamanho parecido com o de verdade.", "2026-12-17", "exemplo090z"),
        w("exemplo0k7h", "Dra. Lívia Prates · jan S01", "Título de exemplo do vídeo 12, com tamanho parecido com o de verdade.", "2026-12-17", "exemplo0k7g"),
        { ...w("exemplo0k7p", "Dra. Lívia Prates · jan S02", "Título de exemplo do vídeo 4, com tamanho parecido com o de verdade.", "2027-01-07", "exemplo0k7n"), desc: "Texto de exemplo do card.\nSegunda linha, para testar o abrir e fechar." },
        w("exemplo08rb", "Spa Jardim · jan S02", "Título de exemplo do vídeo 6, com tamanho parecido com o de verdade.", "2027-01-07", "exemplo08ra"),
        w("exemplo08rf", "Spa Jardim · jan S03", "Título de exemplo do vídeo 8, com tamanho parecido com o de verdade.", "2027-01-14", "exemplo08re"),
        w("exemplo08d9", "Clínica Aurora · jan S03", "Título de exemplo do vídeo 11, com tamanho parecido com o de verdade.", "2027-01-14", "exemplo08d8"),
        w("exemplo08rm", "Spa Jardim · jan S04", "Título de exemplo do vídeo 10, com tamanho parecido com o de verdade.", "2027-01-21", "exemplo08rk"),
        w("exemplo08f2", "Clínica Aurora · jan S04", "Título de exemplo do vídeo 3, com tamanho parecido com o de verdade.", "2027-01-21", "exemplo08f1"),
      ] },
      { nome: "Alteração", cards: [] },
    ], recolhidas: [] },
    { ag: "fabio", nome: "Fábio", fonte: "Trello · Quadro A", url: "https://trello.com/", secoes: [
      { nome: "Demandas", cards: [{ ...t("fabio", "novo1xxx", "Juliana Prado 2", "2026-12-06"), desc: "Texto de exemplo do card.\nSegunda linha, para testar o abrir e fechar." }] }, { nome: "Alteração", cards: [] },
    ], recolhidas: [{ nome: "Edição", cards: [] }, { nome: "Editado", cards: [t("fabio", "m2HACQwQ", "Alice Moura 1", "2026-12-03")] },
      { nome: "Finalizados Dezembro", cards: [t("fabio", "FrwS3zFG", "Isadora Lemos 1", "2026-12-01"), t("fabio", "sWb0W9Av", "Marina Couto 1", "2026-12-02")] }] },
    { ag: "wad", nome: "WAD", fonte: "Trello · Quadro B", url: "https://trello.com/", secoes: [
      { nome: "EDIÇÃO JOEL", cards: [
        t("wad", "cortesOK", "CORTES - CLINICA SORRISO", "2026-12-08"),
        t("wad", "orto01xx", "01 VIDEO - DICAS", "2027-01-09"),
        t("wad", "vaz6xxxx", "DRA HELENA - 6 VIDEOS", null),
        t("wad", "jcunha6x", "DR PEDRO 6 VIDEOS", "2026-12-01", true),
        t("wad", "zoratto1", "DR BRUNO CIRURGIAS", null, true),
      ] },
    ], recolhidas: [{ nome: "APROVACAO DO VIDEO", cards: [t("wad", "ferlin01", "Video Institucional", "2026-12-07", true)] }] },
  ],
});

// Um card inteiro, de mentira, para a janela de leitura.
const haDias = (d, h = 14, m = 18) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(h, m, 0, 0); return x.toISOString(); };
function CARD(id) {
  if (id.startsWith("clickup:")) {
    const video = !/exemplo0t00/.test(id);
    return {
      id, nome: video ? "Título de exemplo do vídeo" : "Dr. Caio Nery · dez S01", lista: "em andamento", url: `https://app.clickup.com/t/${id.slice(8)}`, prazo: video ? "2026-12-17" : null,
      desc: video ? "Corte seco no começo, legenda grande.\nReferência: https://www.instagram.com/reel/EXEMPLO123/" : "Link: https://drive.google.com/file/d/10kJZgYE0H22h6WtMGYIPBjr_eLvP2OtT/view?usp=sharing",
      etiquetas: [], anexos: [], eventos: video ? [{ tipo: "comentario", quem: "Rodrigo Exemplo", quando: haDias(1, 9, 40), texto: "Esse é prioridade da semana." }] : [],
      ...(video ? { pai: { nome: "Dra. Lívia Prates · dez S04", desc: "Link: https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrStUvWxYz012345", eventos: [] } } : {}),
    };
  }
  const semNada = /cortesOK|orto01xx/.test(id);
  return {
    id, nome: "Juliana Prado 2", lista: "Editado", url: `https://trello.com/c/${id.slice(7)}`, prazo: "2026-12-06",
    desc: semNada ? "" : "Fontes:\nArticulat CF from Connary Fagen (https://fonts.adobe.com/fonts/articulat-cf)\n\nBrushine collective (está na pasta junto com o vídeo)\n\nVídeos de referência:\n\nhttps://www.instagram.com/reel/EXEMPLO123/\nhttps://www.instagram.com/reel/EXEMPLO456/",
    etiquetas: semNada ? [] : ["Dezembro"],
    anexos: semNada ? [] : [{ nome: "Revisao - 03 12 - Juliana Prado Dezembro Laranja.mp4.pdf", quando: haDias(1, 14, 18) }],
    eventos: semNada ? [] : [
      { tipo: "comentario", quem: "joel neto filmes", quando: haDias(1, 17, 46), texto: "@fabioexemplo alterado" },
      { tipo: "moveu", quem: "joel neto filmes", quando: haDias(1, 17, 46), texto: "de Edição para Editado" },
      { tipo: "moveu", quem: "joel neto filmes", quando: haDias(1, 14, 24), texto: "de Alteração para Edição" },
      { tipo: "comentario", quem: "Fábio Exemplo", quando: haDias(1, 14, 18), texto: "Revisao - 03 12 - Juliana Prado Dezembro Laranja.mp4.pdf\n\nTrocar a música do começo e subir a legenda no trecho da clínica. O resto está aprovado." },
      { tipo: "anexou", quem: "Fábio Exemplo", quando: haDias(1, 14, 18), texto: "Revisao - 03 12 - Juliana Prado Dezembro Laranja.mp4.pdf" },
      { tipo: "moveu", quem: "Fábio Exemplo", quando: haDias(1, 14, 18), texto: "de Editado para Alteração" },
      { tipo: "moveu", quem: "joel neto filmes", quando: haDias(1, 13, 3), texto: "de Edição para Editado" },
    ],
  };
}

let entrou = localStorage.getItem("falsa-entrou") === "1";
const ouvintes = new Set();
const sessao = () => (entrou ? { user: { email: EMAIL_DO_DONO }, access_token: "falsa" } : null);

export const supabase = {
  auth: {
    async getSession() { return { data: { session: sessao() } }; },
    onAuthStateChange(f) { ouvintes.add(f); return { data: { subscription: { unsubscribe: () => ouvintes.delete(f) } } }; },
    async signInWithOtp() { await espera(300); return { error: null }; },
    async verifyOtp({ token }) {
      await espera(300);
      if (token !== "123456") return { error: { message: "Token has expired or is invalid" } };
      entrou = true; localStorage.setItem("falsa-entrou", "1");
      ouvintes.forEach((f) => f("SIGNED_IN", sessao()));
      return { error: null };
    },
  },
  from() { return consulta(); },
  functions: {
    async invoke(_nome, opcoes) {
      await espera(500);
      const f = falhou(); if (f) return { data: null, error: f };
      const card = opcoes?.body?.card;
      if (card) return { data: { card: CARD(card) }, error: null };
      return { data: QUADROS(), error: null };
    },
  },
};
