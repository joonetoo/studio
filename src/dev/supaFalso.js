// Nuvem de MENTIRA, só para o servidor de teste (npm run falsa). Não fala com o Supabase, o ClickUp nem o Trello:
// quadros com nomes e títulos inventados e uma "app_data" guardada só neste navegador.
// Também finge o Mac: 3 s depois de um pedido chegar, ele vai para a caixinha; 6 s depois, entregue ao Jota.
import videoDeTeste from "./video-de-teste.mp4?url"; // 8 s de barras coloridas, só para o servidor de teste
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
// O espelho do Studio de revisão, de mentira: nomes inventados e "capas" desenhadas (nenhuma foto de verdade aqui).
const haHoras = (h) => new Date(Date.now() - h * 3600e3).toISOString();
const capaFalsa = (c1, c2) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 160"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="90" height="160" fill="url(#g)"/><circle cx="45" cy="62" r="17" fill="#F1DFC8"/><path d="M12 160c2-44 16-62 33-62s31 18 33 62z" fill="#F6F2E8"/></svg>`)}`;
const vid = (slug, titulo, video, h, extra = {}) => ({ slug, cliente: titulo.split(" · ")[1].split(" (")[0], video, comp: slug, travado: false, aprovado: null, notas: 0, mudancas: 0, conferir: null, emoji: "👀", titulo: `👀 ${titulo}`, desde: haHoras(h), criado: haHoras(h + 30), capa: true, ...extra });
function listaFalsa() {
  return {
    versao: 1, atualizado: new Date().toISOString(),
    videos: [
      vid("clinica-aurora-jan-s04", "WIDE · Clínica Aurora (jan S04)", "360 · Janeiro Roxo (jan S04)", 1, { capa: false }),
      vid("spa-jardim-jan-s04", "WIDE · Spa Jardim (jan S04)", "358 · jan S04 (que parte desse dia você dividiria com alguém?)", 2, { capa: false }),
      vid("caio-nery-dez-s01", "WIDE · Dr. Caio Nery (dez S01)", "355 · dez S01 · Título de exemplo do vídeo, com tamanho de verdade (Wide)", 3),
      vid("livia-prates-jan-s02", "WIDE · Dra. Lívia Prates (jan S02)", "353 · jan S02 · Outro título de exemplo, um pouco mais comprido que o normal (Wide)", 4, { conferir: { itens: 3, pendentes: 2, rodada: 2 } }),
      // em edição agora, como no app real: o render dele aparece DENTRO do card de Editando, não em "Renders e envios"
      vid("spa-jardim-jan-s03", "WIDE · Spa Jardim (jan S03)", "359 · jan S03 · exemplo em edição (Wide)", 1.2, { emoji: "✂️", titulo: "✂️ WIDE · Spa Jardim (jan S03)" }),
      vid("sofia-jardim-dez-s04", "WIDE · Dra. Sofia Jardim (dez S04)", "352 · dez S04 · Natal (Wide)", 18),
      vid("livia-prates-dez-s04", "WIDE · Dra. Lívia Prates (dez S04)", "351 · dez S04 · Título curto (Wide)", 19, { notas: 1 }),
      vid("juliana-prado-2", "FÁBIO · Juliana Prado 2 (06/12)", "349 · rotina de exemplo", 20, { conferir: { itens: 2, pendentes: 0, rodada: 2 } }),
      vid("livia-prates-dez-s03", "WIDE · Dra. Lívia Prates (dez S03)", "347 · dez S03 · Vídeo aprovado hoje (Wide)", 30, { emoji: "✅", titulo: "✅ WIDE · Dra. Lívia Prates (dez S03)", aprovado: haHoras(0.5), travado: true }),
      vid("kelen-390", "WIDE · Kelen Marques (Dinâmico 3)", "390 · Dinâmico 3 (dez): hidratantes", 20, { emoji: "✅", titulo: "✅ WIDE · Kelen Marques (Dinâmico 3)", aprovado: haHoras(0.3), travado: true, dur: 45 }),
      vid("paciente-vid02", "FÁBIO · Paciente Exemplo 2 (alteração do Fábio)", "384 · A paciente que voltou (vid02)", 26, { emoji: "✅", titulo: "✅ FÁBIO · Paciente Exemplo 2 (alteração do Fábio)", aprovado: haHoras(0.8), travado: true }),
      vid("pedro-6-videos-01", "WAD · Dr. Pedro (vídeo 1)", "340 · institucional", 24 * 9, { emoji: "✅", titulo: "✅ WAD · Dr. Pedro (vídeo 1)", aprovado: haHoras(24 * 8), travado: true }),
      vid("marina-couto-1", "FÁBIO · Marina Couto 1", "331 · exemplo antigo", 24 * 40, { emoji: "🗄️", titulo: "🗄️ FÁBIO · Marina Couto 1", aprovado: haHoras(24 * 39), travado: true }),
    ],
    conversas: [
      { id: "0f1e2d3c-4b5a-4697-8877-aa11bb22cc01", titulo: "✂️ WIDE · Spa Jardim (jan S03)", emoji: "✂️", estado: "EDITANDO", alteracao: false, desde: haHoras(1.2) },
      { id: "local_0f1e2d3c-4b5a-4697-8877-aa11bb22cc02", titulo: "🔁 FÁBIO · Alice Moura 1 (v02)", emoji: "🔁", estado: "AJUSTE", alteracao: true, desde: haHoras(0.6) },
      { id: "0f1e2d3c-4b5a-4697-8877-aa11bb22cc03", titulo: "⏸️ WAD · Clínica Sorriso (cortes)", emoji: "⏸️", estado: "FILA", alteracao: false, desde: haHoras(0.2) },
      { id: "0f1e2d3c-4b5a-4697-8877-aa11bb22cc04", titulo: "👀 WIDE · Dr. Caio Nery (dez S01)", emoji: "👀", estado: "REVISAR", alteracao: false, desde: haHoras(3) },
      { id: "0f1e2d3c-4b5a-4697-8877-aa11bb22cc05", titulo: "⏳ WIDE · Dra. Lívia Prates (jan S02 · ajustes)", emoji: "⏳", estado: "NA FILA DE AJUSTE", alteracao: false, desde: haHoras(2) },
      { id: "0f1e2d3c-4b5a-4697-8877-aa11bb22cc06", titulo: "⏳ WIDE · Dra. Sofia Jardim (dez S05 · ajustes)", emoji: "⏳", estado: "NA FILA DE AJUSTE", alteracao: false, desde: haHoras(1.8) },
      { id: "0f1e2d3c-4b5a-4697-8877-aa11bb22cc07", titulo: "✅ WIDE · Dra. Lívia Prates (dez S03)", emoji: "✅", estado: "ENTREGUE", alteracao: false, desde: haHoras(5) },
    ],
  };
}
const capasFalsas = () => ({ versao: 1, atualizado: new Date().toISOString(), capas: {
  "caio-nery-dez-s01": capaFalsa("#8C7B66", "#3E362C"), "livia-prates-jan-s02": capaFalsa("#A79A8B", "#5C5248"), "sofia-jardim-dez-s04": capaFalsa("#C9C1B2", "#6E6658"),
  "livia-prates-dez-s04": capaFalsa("#4B4A46", "#1F1E1C"), "juliana-prado-2": capaFalsa("#B9A27E", "#5A4A30"),
} });
// o que o celular precisa para revisar cada vídeo (de mentira): cópia, itens do conferir e notas
const copiaFalsa = { arq: "teste/v-1.mp4", bytes: 150000, fps: 30, seg: 8, feita: new Date().toISOString() };
const detalheFalso = () => ({ versao: 1, atualizado: new Date().toISOString(), videos: {
  "clinica-aurora-jan-s04": { copia: null, conferir: null, notas: [], gerais: [] },
  "spa-jardim-jan-s04": { copia: copiaFalsa, conferir: null, notas: [], gerais: [] },
  "caio-nery-dez-s01": { copia: copiaFalsa, conferir: null, notas: [{ i: 1, quadro: 60, texto: "Nota de exemplo que já estava no vídeo." }], gerais: [] },
  "livia-prates-jan-s02": { copia: copiaFalsa, conferir: { rodada: 2, itens: [
    { id: 1, quadro: 45, titulo: "Tela 2a: texto separado do destaque", antes: "texto em cima do floreio", agora: "texto ao lado, com folga", estado: "ok", falta: "" },
    { id: 2, quadro: 120, titulo: "Legenda do segundo trecho", antes: "legenda cortada na borda", agora: "legenda inteira, duas linhas", estado: null, falta: "" },
    { id: 3, quadro: 200, titulo: "B-roll do fim", antes: "B-roll repetido", agora: "B-roll novo, da clínica", estado: null, falta: "" },
  ] }, notas: [], gerais: [{ i: 1, texto: "Nota geral de exemplo." }], notasEdicao: { entrega: "2026-12-10T08:15:00-03:00", notas: [
    { tipo: "olhe", texto: "O B-roll da caminhada tem um reflexo pequeno de arco-íris nas costas da moça, que é da lente mesmo. Se incomodar, troco o clipe.", de: 4.5, onde: "B-roll da moça caminhando" },
    { tipo: "escolha", texto: "“Itapeva e Itararé” escrevi pelo roteiro: a transcrição tinha errado os dois nomes.", de: 2 },
    { tipo: "fora", texto: "Não reservei espaço para foto de antes e depois: o roteiro e o cartão não citam nenhuma." },
  ] } },
  "sofia-jardim-dez-s04": { copia: copiaFalsa, conferir: null, notas: [], gerais: [] },
  "livia-prates-dez-s04": { copia: { grande: true }, conferir: null, notas: [], gerais: [] },
  "juliana-prado-2": { copia: copiaFalsa, conferir: { rodada: 2, itens: [{ id: 1, quadro: 30, titulo: "Música do começo", antes: "música antiga", agora: "música nova", estado: "ok", falta: "" }] }, notas: [], gerais: [] },
} });
// a conversa do Jota (de mentira): o que a ponte do Mac espelharia
const conversaFalsa = () => ({ versao: 1, sessao: "teste", atualizado: new Date().toISOString(), mensagens: [
  { id: "c1", q: "ev", t: haHoras(1.1), texto: "O Joel aprovou o vídeo pelo botão \"Aprovar o vídeo\" (18:10)." },
  { id: "c2", q: "j", t: haHoras(1.1), texto: "O 353 (Lívia, jan S02) foi aprovado e já está **exportando** para a pasta do lote." },
  { id: "c3", q: "e", t: haHoras(0.9), texto: "Passa os ajustes da Wide na frente, entrego hoje." },
  { id: "c4", q: "j", t: haHoras(0.85), texto: "Combinado, a Wide passou na frente. Situação agora:\n\n| Vídeo | Situação |\n|---|---|\n| ✂️ Spa Jardim (jan S03) | editando |\n| 🔁 Alice Moura (v02) | ajuste em andamento |\n| 👀 Caio Nery (dez S01) | pronto para você |\n\nTe aviso quando o Spa Jardim voltar para \"Para revisar\"." },
  { id: "c5", q: "e", t: haHoras(0.3), texto: "E a WAD?" },
  { id: "c6", q: "j", t: haHoras(0.29), texto: "A WAD está na fila: a Clínica Sorriso (cortes) entra assim que o Spa Jardim terminar." },
], passos: [
  { id: "p1", q: "p", t: haHoras(0.88), tipo: "cmd", texto: "Rodou: Lê a FILA e acha os ajustes da Wide" },
  { id: "p2", q: "p", t: haHoras(0.87), tipo: "editar", texto: "Editou FILA.md" },
  { id: "p3", q: "p", t: haHoras(0.86), tipo: "recado", texto: "Mandou recado para WIDE · Spa Jardim (jan S03)" },
  { id: "p4", q: "p", t: haHoras(0.295), tipo: "cmd", texto: "Rodou: Confere quem está livre na fila de espera" },
  { id: "p5", q: "p", t: haHoras(0.05), tipo: "ler", texto: "Leu FILA.md" },
  { id: "p6", q: "p", t: haHoras(0.02), tipo: "cmd", texto: "Rodou: Confere o render do 353" },
], agora: "Rodou: Confere o render do 353", trabalhando: true });

// Espiar (05/12/2026): a "ponte de mentira" lê o pedido de espiar e monta a conversa filha pedida, com um passo novo a
// cada 4 s nas que estão trabalhando (para ver o espelho andar). ⏸️ = "o Mac não achou"; ⏳ = ainda não começou.
const ETAPAS = ["Leitura", "Alterações", "Render", "Conferência", "Entrega"];
const PASSOS_VIVOS = [["cmd", "Rodou: Renderiza o trecho 2"], ["monitor", "Render: pedaço 240–479 pronto"], ["img", "Olhou a imagem quadro-0310.jpg"], ["ler", "Leu legendas.json"], ["editar", "Editou Legenda.tsx"], ["cmd", "Rodou: Confere o fim do render"]];
function filhaFalsa(id, titulo) {
  const base = { pedido: id, titulo };
  if (titulo.startsWith("⏸")) return { ...base, naoAchei: true };
  if (titulo.startsWith("⏳")) return { ...base, trabalhando: false, agora: null, etapas: null, ultimo: haHoras(2), antes: 0, itens: [] };
  const vivo = /^(✂|🔁)/.test(titulo);
  const agoraMs = Date.now();
  const min = (m) => new Date(agoraMs - m * 60000).toISOString();
  const itens = [
    { id: "f1", q: "ev", t: min(70), de: "Jota (briefing)", texto: `Tarefa: ${titulo.replace(/^[^\p{L}]+/u, "")}. Ler o card, editar e mandar para revisão.` },
    { id: "f2", q: "p", t: min(69), tipo: "ler", texto: "Leu CLAUDE.md" }, { id: "f3", q: "p", t: min(68), tipo: "ler", texto: "Leu plano.md" },
    { id: "f4", q: "p", t: min(66), tipo: "cmd", texto: "Rodou: Transcreve o áudio do bruto", n: 2 }, { id: "f5", q: "p", t: min(60), tipo: "img", texto: "Olhou a imagem takes.jpg", n: 6 },
    { id: "f6", q: "p", t: min(55), tipo: "editar", texto: "Editou Video.tsx" }, { id: "f7", q: "p", t: min(52), tipo: "titulo", texto: "Trocou o título: ✂️ WIDE · Spa Jardim" },
    { id: "f8", q: "j", t: min(40), texto: "Cortes feitos e legenda aplicada. Vou renderizar a prévia para conferir." },
    { id: "f9", q: "p", t: min(39), tipo: "andamento", texto: "Andamento: Render" },
    { id: "f10", q: "p", t: min(38), tipo: "cmd", texto: "Rodou em segundo plano: Renderiza a prévia" },
    { id: "f11", q: "ev", t: min(12), de: "Jota", texto: "O Joel pediu: legenda preta, Montserrat Bold, sem sombra." },
    { id: "f12", q: "j", t: min(11), texto: "Troco a legenda para preta em Montserrat Bold e renderizo o vídeo inteiro (cerca de 3 min)." },
  ];
  if (vivo) {
    const n = Math.floor(agoraMs / 4000) % 40; // um passo novo a cada 4 s
    for (let i = 0; i < Math.min(n, 8); i++) { const [tipo, texto] = PASSOS_VIVOS[(n - i) % PASSOS_VIVOS.length]; itens.push({ id: `v${n - i}`, q: "p", t: new Date(agoraMs - i * 4000).toISOString(), tipo, texto }); }
    itens.sort((a, b) => Date.parse(a.t) - Date.parse(b.t));
  } else {
    itens.push({ id: "f13", q: "j", t: min(5), texto: "Pronto: o vídeo voltou para **Para revisar** com a legenda nova." });
  }
  const etapas = { lista: ETAPAS.map((nome, i) => ({ nome, estado: vivo ? (i < 2 ? "feita" : i === 2 ? "fazendo" : "pendente") : (i < 4 ? "feita" : "fazendo") })), agora: vivo ? "Renderizando o vídeo com a legenda preta" : "Esperando a aprovação do Joel", t: min(vivo ? 10 : 5) };
  return { ...base, trabalhando: vivo, agora: vivo ? itens.filter((x) => x.q === "p").at(-1)?.texto ?? "pensando" : null, etapas, ultimo: itens.at(-1).t, antes: vivo ? 46 : 0, itens };
}
function fingirEspiar(b) {
  const aps = b["studio-jota-espiar-v1"]?.data?.aparelhos ?? {};
  const conversas = b["studio-revisao-lista-v1"]?.data?.conversas ?? [];
  const filhas = {};
  for (const a of Object.values(aps)) {
    if (!a?.sessao || !(Date.parse(a.ate) > Date.now()) || window.__espiarSemMac) continue;
    const c = conversas.find((x) => x.id === a.sessao);
    filhas[a.sessao] = filhaFalsa(a.sessao, c?.titulo ?? "");
  }
  const antes = b["studio-jota-filha-v1"]?.data?.filhas;
  if (JSON.stringify(antes ?? {}) !== JSON.stringify(filhas)) b["studio-jota-filha-v1"] = { data: { versao: 1, filhas, atualizado: new Date().toISOString() }, updated_at: new Date().toISOString() };
  // a linha "agora:" das que estão fazendo
  const ag = {};
  for (const c of conversas) {
    if (!/^(✂|🔁)/.test(c.titulo ?? "")) continue;
    const f = filhaFalsa(c.id, c.titulo); const ult = f.itens.filter((x) => x.q === "p").at(-1);
    ag[c.id] = { agora: f.agora, passo: ult?.texto ?? null, t: ult?.t ?? null, trabalhando: f.trabalhando };
  }
  // etapa 8: "pronto por volta de" da ponte nova na primeira que está editando (window.__semPrevisto = ponte antiga)
  try { const k = Object.keys(ag)[0]; if (k && !window.__semPrevisto) ag[k] = { ...ag[k], previsto: new Date(Math.ceil(Date.now() / 600000) * 600000 + 20 * 60000).toISOString() }; } catch { /* ok */ }
  // Studio novo, etapa 2: localStorage "pergunta-falsa" = a primeira conversa fica parada no cartão de pergunta (faixa coral)
  try { const k = Object.keys(ag)[0]; if (k && localStorage.getItem("pergunta-falsa")) ag[k] = { ...ag[k], agora: "esperando sua resposta no Claude", trabalhando: false }; } catch { /* ok */ }
  if (JSON.stringify(b["studio-jota-agora-v1"]?.data?.conversas ?? null) !== JSON.stringify(ag)) b["studio-jota-agora-v1"] = { data: { versao: 1, conversas: ag, atualizado: new Date().toISOString() }, updated_at: new Date().toISOString() };
}
// A cópia do celular etapa por etapa (11/12/2026): a "ponte de mentira" anda com duas cópias em ciclo de 48 s, uma do
// vídeo em Editando (Spa Jardim jan S03: aparece dentro do card dele no "Com o Jota") e outra de um vídeo fora de edição
// (Clínica Aurora: aparece em "Renders e envios"), e deixa a Sofia Jardim esperando a fila (nº 1).
// window.__semCopias = true desliga (como a ponte antiga).
function fingirCopias(b) {
  if (window.__semCopias) return;
  const agora = Date.now(), em = new Date(agora).toISOString();
  const passo = (atraso) => Math.floor((agora + atraso) / 3000) % 16; // 16 passos de 3 s
  const etapa = (n, fim) => n < 6 ? { etapa: "convertendo", pct: Math.round((n / 6) * 95), falta: (6 - n) * 3 + 4, em }
    : n < 9 ? { etapa: "enviando", pct: Math.round(((n - 6) / 3) * 90), falta: (9 - n) * 3, mb: 7.5, enviados: Math.round(((n - 6) / 3) * 75) / 10, em }
      : n < 13 ? { ...fim, em: new Date(agora - (n - 9) * 3000).toISOString() } : null;
  const videos = {};
  const ed = etapa(passo(0), { etapa: "pronto", levou: 27 });
  const fora = etapa(passo(24000), { etapa: "falhou", motivo: "sem internet?" });
  if (ed) videos["spa-jardim-jan-s03"] = ed;
  if (fora) videos["clinica-aurora-jan-s04"] = fora;
  const antes = b["studio-celular-andamento-v1"]?.data?.videos;
  if (JSON.stringify(antes ?? {}) !== JSON.stringify(videos)) b["studio-celular-andamento-v1"] = { data: { versao: 1, videos, atualizado: em }, updated_at: em };
  const det = b["studio-revisao-detalhe-v1"]?.data?.videos;
  if (det && !det["sofia-jardim-dez-s04"]?.preparo) {
    det["sofia-jardim-dez-s04"] = { ...(det["sofia-jardim-dez-s04"] ?? {}), copia: null, preparo: { etapa: "esperando", desde: em, pos: 1 } };
    b["studio-revisao-detalhe-v1"].updated_at = em;
  }
}
function garantirMac() {
  const b = banco();
  if (!b["demandas-mac-v1"]) { b["demandas-mac-v1"] = { data: macInicial(), updated_at: new Date().toISOString() }; salvar(b); }
  if (!b["studio-revisao-lista-v1"]?.data?.conversas?.[0]?.id) b["studio-revisao-lista-v1"] = { data: listaFalsa(), updated_at: new Date().toISOString() };
  // valor fora do padrão (10/12/2026): a Kelen Marques (WIDE) é R$ 30 em todo vídeo
  if (!b["studio-valores-v1"]) b["studio-valores-v1"] = { data: { versao: 1, clientes: { "wide:kelen marques": { ag: "wide", cliente: "Kelen Marques", valor: 30, em: new Date().toISOString(), de: "app" } }, videos: {}, cards: {} }, updated_at: new Date().toISOString() };
  if (!b["studio-revisao-capas-v1"]) b["studio-revisao-capas-v1"] = { data: capasFalsas(), updated_at: new Date().toISOString() };
  if (!b["studio-jota-conversa-v1"]?.data?.passos) b["studio-jota-conversa-v1"] = { data: conversaFalsa(), updated_at: new Date().toISOString() };
  if (!b["studio-revisao-detalhe-v1"]) b["studio-revisao-detalhe-v1"] = { data: detalheFalso(), updated_at: new Date().toISOString() };
  // avisos (05/12/2026): a "ponte de mentira" já preparou a chave pública (de um par descartável, só de teste) e conhece
  // os aparelhos ligados; o botão de teste "chega" 3 s depois (o aviso de verdade só sai da ponte do Mac)
  {
    const m = b["studio-avisos-mac-v1"]?.data ?? { versao: 1, chave: "BLdT-QAMrv0GllMyVYg3xmKXNvAAdGGygSkkuhnmQmZOrJA_rUQJSgSF42ie4ssnQlOfmDUXzoDXlmCdV95zAfk", aparelhos: {} };
    const aps = b["studio-avisos-v1"]?.data?.aparelhos;
    if (Array.isArray(aps) && !window.__avisosSemMac) {
      let mudou = false;
      for (const a of aps) {
        if (!a?.id) continue;
        const st = m.aparelhos[a.id] ?? (mudou = true, (m.aparelhos[a.id] = {}));
        if (a.teste && st.teste !== a.teste && Date.now() - Date.parse(a.teste) > 3000) { st.teste = a.teste; st.ultimo = new Date().toISOString(); st.tipo = "teste"; mudou = true; }
      }
      if (mudou || !b["studio-avisos-mac-v1"]) b["studio-avisos-mac-v1"] = { data: m, updated_at: new Date().toISOString() };
    } else if (!b["studio-avisos-mac-v1"]) b["studio-avisos-mac-v1"] = { data: m, updated_at: new Date().toISOString() };
  }
  { // limites do Claude de mentira: sempre "lidos agora" (para testar os estados: localStorage.setItem("limites-falsos", '{"sessao":100}'))
    const agora = new Date(); const em = (h) => new Date(agora.getTime() + h * 3600000).toISOString();
    let extra = {}; try { extra = JSON.parse(localStorage.getItem("limites-falsos") || "{}"); } catch { /* ok */ }
    const v = { versao: 1, sessao: 42, sessaoRenova: em(2.3), semana: 14, semanaRenova: em(77), limitesLidoEm: agora.toISOString(), contexto: 31, tokens: 124024, janela: 400000, contextoLidoEm: agora.toISOString(), ...extra };
    const antes = b["studio-limites-v1"];
    if (!antes || Date.now() - Date.parse(antes.updated_at) > 25000 || JSON.stringify({ ...antes.data, limitesLidoEm: 0, contextoLidoEm: 0, sessaoRenova: 0, semanaRenova: 0 }) !== JSON.stringify({ ...v, limitesLidoEm: 0, contextoLidoEm: 0, sessaoRenova: 0, semanaRenova: 0 })) b["studio-limites-v1"] = { data: v, updated_at: agora.toISOString() };
  }
  fingirEspiar(b);
  fingirCopias(b);
  const m = b["demandas-mac-v1"];
  m.data.visto = new Date().toISOString();
  m.data.revisao = true;
  // window.__render = false no console tira o render de mentira (para ver o "Nenhum render agora")
  m.data.render = window.__render === false ? { agora: null, espera: 0, segurada: false } : { agora: { comp: "spa-jardim-jan-s03", saida: "previa-v1.mp4", pista: "normal", urgente: true, pct: 62.4, feito: 1248, total: 2000, restanteMs: 70000 }, rodando: [{ comp: "spa-jardim-jan-s03", saida: "previa-v1.mp4", pista: "normal", urgente: true, pct: 62.4, feito: 1248, total: 2000, restanteMs: 70000 }, { comp: "caio-nery-dez-s01", saida: "copia-celular.mp4", pista: "rapida", urgente: false, pct: 18, feito: 270, total: 1500, restanteMs: 160000 }], espera: 1, segurada: false, ...(window.__semAndamentos ? {} : { andamentos: [{ tipo: "drive", nome: "Drive Dra. Sofia Jardim (dez S05)", etapa: "Subindo para o Drive", pct: null, restanteMs: null, desdeMs: 90000 }] }) };
  salvar(b);
}
function fingirMac(pedidoId) {
  setTimeout(() => { const b = banco(); const m = b["demandas-mac-v1"]; if (!m) return; m.data.entregues[pedidoId] = { caixa: new Date().toISOString(), jota: null }; salvar(b); }, 3000);
  setTimeout(() => { const b = banco(); const m = b["demandas-mac-v1"]; if (!m) return; m.data.entregues[pedidoId].jota = new Date().toISOString(); salvar(b); }, 6000);
}

// finge a ponte do Mac aplicando a revisão feita pelo celular: 4 s depois, o resultado aparece em mac.revisoes
// (window.__revisaoFalha = true faz o "Mac" recusar, para ver o aviso de erro)
function fingirRevisao(id) {
  setTimeout(() => { const b = banco(); const m = b["demandas-mac-v1"]; if (!m) return; m.data.revisoes = { ...(m.data.revisoes || {}), [id]: window.__revisaoFalha ? { ok: false, erro: "o vídeo já foi entregue e está travado", quando: new Date().toISOString() } : { ok: true, quando: new Date().toISOString() } }; m.updated_at = new Date().toISOString(); salvar(b); }, 4000);
}
const avisarMac = (linha, p) => (linha === "studio-revisao-pedidos-v1" ? fingirRevisao(p.id) : fingirMac(p.id));

function consulta() {
  const q = { filtros: [], acao: "select", valores: null, retorno: false };
  const api = {
    select() { q.retorno = true; return api; },
    eq(c, v) { q.filtros.push([c, v]); return api; },
    in(c, vs) { q.varios = vs; return api; },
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
      (q.valores.data.pedidos || []).forEach((p) => avisarMac(q.valores.id, p));
      return { data: null, error: null };
    }
    if (q.acao === "update") {
      const l = b[id];
      const carimbo = (q.filtros.find(([c]) => c === "updated_at") || [])[1];
      if (!l || (carimbo && l.updated_at !== carimbo)) return { data: [], error: null };
      const antes = new Set((l.data.pedidos || []).map((p) => p.id));
      b[id] = { data: q.valores.data, updated_at: q.valores.updated_at }; salvar(b);
      (q.valores.data.pedidos || []).filter((p) => !antes.has(p.id)).forEach((p) => avisarMac(id, p));
      return { data: [{ updated_at: q.valores.updated_at }], error: null };
    }
    if (q.varios) return { data: q.varios.filter((i) => b[i]).map((i) => ({ id: i, updated_at: b[i].updated_at })), error: null };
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
        w("exemplokel3", "Kelen Marques · Dinâmico 3", "Hidratantes do momento, 3 produtos, gancho nos primeiros 2 s.", "2026-12-11"),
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
  storage: { from() { return { async createSignedUrl() { await espera(200); const f = falhou(); return f ? { data: null, error: f } : { data: { signedUrl: videoDeTeste }, error: null }; } }; } },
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
