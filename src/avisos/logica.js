// Avisos do Studio (Joel, 05/12/2026): notificações de verdade (Web Push), com o app fechado, no Android e no Chrome do Mac.
// Este arquivo tem só as CONTAS (sem tela, sem nuvem), com teste em testes/avisos.test.js.
//
// Linha `studio-avisos-v1` (SÓ o app grava, com gravação condicional) = { versao: 1, aparelhos: [aparelho] }
//   aparelho = { id: "ap-xxxxxxxx", nome, criado, mudado, chave (a chave pública da ponte usada na assinatura),
//                assinatura: { endpoint, keys: { p256dh, auth } }, escolhas: { jota, revisar, recebeu, render, travou },
//                teste?: iso (o botão "Mandar um aviso de teste") }
//   Cada aparelho só mexe na PRÓPRIA entrada; as dos outros passam intactas (mesmo as que a tela não entende).
// Linha `studio-avisos-mac-v1` (SÓ a ponte do Mac grava; o app só lê) = { chave, aparelhos: { id: { ultimo, tipo, erro, teste } } }

export const LINHA_AVISOS = "studio-avisos-v1";
export const LINHA_AVISOS_MAC = "studio-avisos-mac-v1";
export const TIPOS = [
  { id: "jota", nome: "O Jota respondeu", explica: "quando ele termina de responder o que você mandou pelo app" },
  { id: "revisar", nome: "Vídeo pronto para revisar", explica: "entrou em “Para revisar”" },
  { id: "recebeu", nome: "O Mac recebeu sua revisão", explica: "o que você mandou pelo celular, e também quando ele recusou" },
  { id: "render", nome: "Render terminou", explica: "vídeo renderizado, ou render que deu erro" },
  { id: "travou", nome: "Algo travou", explica: "pedido ao Jota parado ou preso no caminho, Mac sem dar sinal" },
];
const ID_OK = /^ap-[a-z0-9]{6,20}$/;

export const novoIdAparelho = (sorte = Math.random) => `ap-${Array.from({ length: 10 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(sorte() * 36)]).join("")}`;

export function nomeDoAparelho(ua = "") {
  if (/Android/i.test(ua)) return "Celular (Android)";
  if (/iPhone|iPad/i.test(ua)) return "iPhone";
  if (/Macintosh|Mac OS X/i.test(ua)) return "Mac";
  if (/Windows/i.test(ua)) return "Windows";
  return "Este aparelho";
}

// a lista crua da linha (formato estranho = erro: a tela não grava por cima)
export function aparelhosDaLinha(valor) {
  if (valor === null || valor === undefined) return [];
  if (typeof valor !== "object" || !Array.isArray(valor.aparelhos)) throw new Error("a linha dos avisos está num formato estranho");
  return valor.aparelhos;
}
export const meuAparelho = (aparelhos, id) => (aparelhos ?? []).find((a) => a && a.id === id) ?? null;

// Põe (ou troca) a MINHA entrada. Tira só entradas com o MESMO endereço de aviso e outro id (é este mesmo navegador
// com o aparelho "esquecido": senão chegariam dois avisos iguais). As outras ficam como estão.
export function comMinhaEntrada(aparelhos, eu, agora = new Date().toISOString()) {
  if (!eu || !ID_OK.test(eu.id)) throw new Error("aparelho sem código");
  const antes = aparelhos.find((a) => a && a.id === eu.id);
  const endereco = eu.assinatura?.endpoint;
  const outros = aparelhos.filter((a) => !(a && a.id === eu.id) && !(a && endereco && a.assinatura?.endpoint === endereco));
  return [...outros, { ...(antes ?? {}), ...eu, criado: antes?.criado ?? eu.criado ?? agora, mudado: agora }];
}
export const semMinhaEntrada = (aparelhos, id) => aparelhos.filter((a) => !(a && a.id === id));
export function comEscolha(aparelhos, id, tipo, ligado, agora = new Date().toISOString()) {
  return aparelhos.map((a) => (a && a.id === id ? { ...a, escolhas: { ...(a.escolhas ?? {}), [tipo]: !!ligado }, mudado: agora } : a));
}
export function comTeste(aparelhos, id, agora = new Date().toISOString()) {
  return aparelhos.map((a) => (a && a.id === id ? { ...a, teste: agora } : a));
}
export const escolhido = (eu, tipo) => eu?.escolhas?.[tipo] !== false; // sem escolha = ligado

// A frase de estado embaixo de "Avisos neste aparelho"
const hm = (iso, agora) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n) => String(n).padStart(2, "0");
  const hoje = d.toDateString() === agora.toDateString();
  return `${hoje ? "hoje" : `${p(d.getDate())}/${p(d.getMonth() + 1)}`} às ${d.getHours()}h${p(d.getMinutes())}`;
};
export function estadoDosAvisos({ suporte, permissao, eu, doMac, ligando, agora = new Date() }) {
  if (!suporte) return { ligado: false, tom: "cinza", texto: "Este navegador não recebe avisos. Use o app instalado pelo Chrome." };
  if (permissao === "denied") return { ligado: false, tom: "erro", texto: "O Chrome está bloqueando os avisos do Studio. Libere em ⋮ › Configurações do site › Notificações." };
  if (ligando) return { ligado: true, tom: "cinza", texto: "Ligando…" };
  if (!eu) return { ligado: false, tom: "cinza", texto: "Desligado · chegam mesmo com o app fechado" };
  if (doMac?.erro === "vencida") return { ligado: true, tom: "erro", texto: "Este aparelho parou de receber. Desligue e ligue de novo." };
  if (doMac?.erro) return { ligado: true, tom: "erro", texto: `O último aviso não saiu: ${doMac.erro}.` };
  if (doMac?.ultimo) return { ligado: true, tom: "ok", texto: `Ligado · último aviso ${hm(doMac.ultimo, agora)}` };
  if (doMac) return { ligado: true, tom: "ok", texto: "Ligado · o Mac já conhece este aparelho" };
  return { ligado: true, tom: "cinza", texto: "Ligado · esperando o Mac ver este aparelho (até 1 min)" };
}

// Toque na notificação → tela certa. "./?abrir=revisao&video=slug" → { aba: "revisao", video: "slug" }
export function destinoDoToque(busca) {
  let p;
  try { p = new URLSearchParams(busca); } catch { return null; }
  const abrir = p.get("abrir");
  if (!abrir || !["jota", "revisao", "demandas"].includes(abrir)) return null;
  const video = p.get("video");
  return { aba: abrir === "jota" ? "demandas" : abrir, jota: abrir === "jota", video: video && /^[a-z0-9][a-z0-9-]{0,79}$/.test(video) ? video : null };
}
