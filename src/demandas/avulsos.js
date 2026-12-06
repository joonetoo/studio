// Demandas avulsas (Joel, 05/12/2026): o que chega pelo WhatsApp de cliente que não é de agência, ou é do próprio Joel
// (TikTok). Não vem de quadro nenhum: o Joel cria no app. Daqui em diante segue o caminho dos outros cards
// (Pedido ao Jota → Studio de revisão → aprovou → lança no Ritmo, na aba esporádica "Avulsos", com o valor digitado).
// Este arquivo tem só as CONTAS (sem tela, sem nuvem), com teste.
//
// Linha `studio-avulsos-v1` = { versao: 1, itens: [avulso] }, gravada só por esta tela, com gravação condicional.
// avulso = { id: "av-xxxxxx", criado, origem: "cliente"|"tiktok"|"outro", cliente, valor: número|null, oque, material,
//            prazo: "AAAA-MM-DD"|null, concluido: iso|null, editado?: iso }

export const LINHA_AVULSOS = "studio-avulsos-v1";
export const ORIGENS = { cliente: "Cliente (WhatsApp)", tiktok: "Meu TikTok", outro: "Outro" };
const ID_OK = /^av-[a-z0-9]{4,12}$/;
const DATA_OK = /^\d{4}-\d{2}-\d{2}$/;
const limpo = (t, max) => String(t ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ").replace(/[ \t]+/g, " ").trim().slice(0, max);

// "1.500", "150,50", "R$ 150" → número; vazio → null; texto estranho → NaN (a tela avisa)
// "150.50" (teclado com ponto): sem vírgula e com 1 ou 2 algarismos depois do último ponto, o ponto é a vírgula
// (antes virava 15.050,00; auditoria 06/12/2026, C06). "1.500" continua mil e quinhentos.
export function lerValor(txt) {
  const t = String(txt ?? "").replace(/R\$\s*/i, "").trim();
  if (!t) return null;
  const decimalComPonto = !t.includes(",") && /\.\d{1,2}$/.test(t);
  const n = decimalComPonto
    ? Number(t.slice(0, t.lastIndexOf(".")).replace(/\./g, "") + "." + t.slice(t.lastIndexOf(".") + 1))
    : Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}

export const novoId = (agora = Date.now(), sorte = Math.random) =>
  `av-${(agora % 2176782336).toString(36).padStart(6, "0")}${Math.floor(sorte() * 1296).toString(36).padStart(2, "0")}`;

// Confere e limpa o que veio da tela (ou da nuvem). Devolve { ok, avulso } ou { ok: false, erro }.
export function avulsoLimpo(a) {
  if (!a || typeof a !== "object") return { ok: false, erro: "formato estranho" };
  if (typeof a.id !== "string" || !ID_OK.test(a.id)) return { ok: false, erro: "código estranho" };
  const origem = ORIGENS[a.origem] ? a.origem : "cliente";
  const cliente = limpo(a.cliente, 80) || (origem === "tiktok" ? "Meu TikTok" : "");
  if (!cliente) return { ok: false, erro: "Falta o nome do cliente." };
  const oque = limpo(a.oque, 2000);
  if (!oque) return { ok: false, erro: "Falta dizer o que é para fazer." };
  const valor = a.valor === null || a.valor === undefined || a.valor === "" ? null : Number(a.valor);
  if (valor !== null && !(Number.isFinite(valor) && valor >= 0 && valor < 1e6)) return { ok: false, erro: "O valor não parece um número." };
  const prazo = typeof a.prazo === "string" && DATA_OK.test(a.prazo) ? a.prazo : null;
  return { ok: true, avulso: {
    id: a.id, criado: typeof a.criado === "string" ? a.criado : new Date().toISOString(), origem, cliente,
    valor: valor === null ? null : Math.round(valor * 100) / 100, oque, material: limpo(a.material, 1000), prazo,
    concluido: typeof a.concluido === "string" ? a.concluido : null, ...(typeof a.editado === "string" ? { editado: a.editado } : {}),
  } };
}

// Os itens válidos da linha (o que não passa na conferência fica de fora da tela, mas nunca é apagado da nuvem).
export function itensDaLinha(valor) {
  if (!valor) return [];
  if (!Array.isArray(valor.itens)) throw new Error("a lista de avulsos na nuvem está num formato estranho");
  return valor.itens.map(avulsoLimpo).filter((r) => r.ok).map((r) => r.avulso);
}

// título curto do card: a primeira linha do "o que é para fazer"
export const tituloDe = (a) => {
  const l = String(a.oque ?? "").split("\n")[0].trim();
  return l.length > 70 ? `${l.slice(0, 68).trimEnd()}…` : l;
};

// O card que o Pedido ao Jota e a tela usam (mesmo formato dos cards das agências).
export const cardDoAvulso = (a) => ({
  id: `avulso:${a.id}`, ag: "avulso", cli: a.cliente, tit: tituloDe(a), url: a.material || "", prazo: a.prazo ?? null,
  ...(a.concluido ? { feito: true } : {}),
  av: { id: a.id, origem: a.origem, valor: a.valor, oque: a.oque, material: a.material },
});

// O quarto quadro: "Abertos" e "Concluídos"
export function colunaAvulsos(itens) {
  const ordem = (x, y) => (x.prazo ?? "9999").localeCompare(y.prazo ?? "9999") || x.criado.localeCompare(y.criado);
  const abertos = itens.filter((a) => !a.concluido).sort(ordem).map(cardDoAvulso);
  const feitos = itens.filter((a) => a.concluido).sort((x, y) => y.concluido.localeCompare(x.concluido)).slice(0, 30).map(cardDoAvulso);
  return { ag: "avulso", nome: "Avulsos", fonte: "WhatsApp e seus", avulsos: true,
    secoes: [{ nome: "Abertos", cards: abertos }, { nome: "Concluídos", cards: feitos }] };
}

const reais = (n) => `R$ ${Number(n).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const valorTexto = (v) => (v === null || v === undefined ? "sem valor" : reais(v));

// A linha do pedido ao Jota para um avulso (tudo o que ele precisa, já que não há card para abrir).
export function linhaDoPedido(c, i, ddmm) {
  const av = c.av ?? {};
  const pz = c.prazo ? ` (prazo ${ddmm(c.prazo)})` : "";
  const origem = av.origem === "tiktok" ? "vídeo do TikTok do Joel" : av.origem === "outro" ? "avulso" : "cliente avulso, chegou pelo WhatsApp";
  return [
    `${i + 1}. Avulso · ${c.cli}${pz} [código ${av.id}] (${origem}; ${valorTexto(av.valor)})`,
    `   O que fazer: ${String(av.oque ?? c.tit ?? "").replace(/\n+/g, " / ")}`,
    `   Material: ${av.material || "não veio link: pergunte ao Joel onde está"}`,
    `   Não tem card: nomeie a conversa de edição "AVULSO · ${c.cli} (título curto) · ${av.id}" (guias/conversas.md, "Avulso").`,
  ].join("\n");
}

// Qual avulso é este vídeo do Studio de revisão: pelo código no título/nome; sem código, pelo cliente (só se for um só aberto).
export function acharAvulso(v, itens) {
  const txt = `${v?.titulo ?? ""} ${v?.video ?? ""}`;
  const cod = /\bav-[a-z0-9]{4,12}\b/i.exec(txt)?.[0]?.toLowerCase();
  if (cod) return itens.find((a) => a.id === cod) ?? null;
  const nome = String(v?.titulo ?? "").replace(/^[^A-Za-zÀ-ú]*avulso\s*·\s*/i, "").replace(/\s*\(.*$/, "").replace(/\s*·.*$/, "").trim().toLowerCase();
  if (!nome) return null;
  const mesmos = itens.filter((a) => !a.concluido && a.cliente.toLowerCase() === nome);
  return mesmos.length === 1 ? mesmos[0] : null;
}
