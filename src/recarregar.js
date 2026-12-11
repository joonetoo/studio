// Puxar para recarregar o app inteiro, como o F5 (celular; pedido do Joel, 11/12/2026: "em qualquer tela do app ...
// quando eu puxar para baixo, atualize a página do app inteiro").
// Por que é nosso e não o do Chrome: no Studio cada aba rola numa caixa própria (a página não rola), o Ritmo mora num
// quadro, e o puxar do Chrome fica desligado (html { overscroll-behavior: none }). O do Chrome recarregaria sem
// perguntar nada; este primeiro confere se há algo pela metade (zero perda de dado) e, se houver, espera gravar ou
// não recarrega e diz por quê.
import { useEffect } from "react";

export const PUXAR_LIMITE = 80; // px da faixa (já com a resistência): o dedo anda ~160 px
export const PUXAR_MAX = 120;
export const puxadoDe = (dy) => (dy > 0 ? Math.min(PUXAR_MAX, dy * 0.5) : 0);
export const soltouParaRecarregar = (puxado) => puxado >= PUXAR_LIMITE;
// o primeiro movimento decide: só vale se for para baixo, bem mais vertical que de lado
export const direcaoDoGesto = (dx, dy) => {
  if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return "indeciso";
  return dy > 0 && dy > Math.abs(dx) * 1.5 ? "baixo" : "outro";
};

// ---- travas: quem tem algo pela metade avisa aqui enquanto durar ----
// espera: true = coisa curta que termina sozinha (gravando na nuvem): o recarregar espera até ESPERA_MS.
// espera: false = coisa que depende do Joel (contagem do Desfazer, microfone, valor aberto): não recarrega e diz por quê.
const travas = new Map();
let proxima = 1;
export function travar(motivo, espera = false) {
  const id = proxima++;
  travas.set(id, { motivo, espera });
  return () => { travas.delete(id); };
}
export const travasAgora = () => [...travas.values()];
export function useTravaRecarregar(ativa, motivo, espera = false) {
  useEffect(() => (ativa ? travar(motivo, espera) : undefined), [ativa, motivo, espera]);
}

// O que há pela metade no Ritmo (quadro do mesmo endereço): só olha o desenho dele, não lê dado.
export function travasDoRitmo(doc) {
  if (!doc) return [];
  const out = [];
  try {
    if (doc.querySelector(".savestate.saving")) out.push({ motivo: "o Ritmo está salvando", espera: true });
    // campo com texto digitado que ainda não foi gravado (o Ritmo desenha os campos com o valor salvo)
    const mudado = [...doc.querySelectorAll("input, textarea, select")].some((el) => {
      if (el.disabled || el.readOnly || el.type === "hidden" || el.type === "search") return false;
      if (el.closest("[hidden]")) return false;
      if (el.type === "checkbox" || el.type === "radio") return el.checked !== el.defaultChecked;
      if (el.tagName === "SELECT") return [...el.options].some((o) => o.selected !== o.defaultSelected);
      return el.value !== el.defaultValue;
    });
    if (mudado) out.push({ motivo: "tem um campo do Ritmo preenchido e ainda não salvo", espera: false });
    if (doc.querySelector('[aria-modal="true"]')) out.push({ motivo: "tem uma janela aberta no Ritmo", espera: false });
  } catch { /* quadro de outro endereço (teste): sem olhar */ }
  return out;
}

// Decide: "pode" | "esperar" | "nao" (com os motivos que impedem).
export function decidir(lista) {
  if (!lista.length) return { acao: "pode", motivos: [] };
  const firmes = lista.filter((t) => !t.espera);
  if (firmes.length) return { acao: "nao", motivos: [...new Set(firmes.map((t) => t.motivo))] };
  return { acao: "esperar", motivos: [...new Set(lista.map((t) => t.motivo))] };
}

// Onde o puxar nem começa: vídeo aberto, tela cheia, folhas e janelas (têm o próprio arrastar), teclado aberto,
// campo de texto, trilha do vídeo.
export const LUGARES_SEM_PUXAR = '[aria-modal="true"], .folha, .tv-video, .tv-ch, .tv-esc, .tv-ch-folha, input, textarea, select, [contenteditable="true"]';

// Está tudo no topo do ponto em que o dedo encostou? (cada caixa que rola, de dentro para fora, e a página)
export function noTopo(alvo, doc) {
  for (let el = alvo; el && el !== doc.documentElement && el !== doc.body; el = el.parentElement) {
    if (el.scrollTop > 0) return false;
  }
  return (doc.scrollingElement?.scrollTop ?? 0) <= 0;
}

// ---- telas por cima (folha, janela, tela cheia, vídeo) e teclado aberto ----
// Usado pela atualização automática (versão nova): só recarrega sozinho com nada disso aberto.
// (O puxar nativo do Chrome, tentado em f5c55ad, não funcionou no Android do Joel e saiu em 11/12/2026.)
export const TELAS_POR_CIMA = '[aria-modal="true"], .folha, .tv-ch, .tv-esc, .tv-ch-folha';
export function telaSemPuxar(doc) {
  const c = doc.querySelector(".casca");
  if (!c) return "sem casca";
  if (c.classList.contains("com-teclado")) return "teclado aberto";
  if (c.classList.contains("com-video")) return "vídeo aberto";
  if (doc.querySelector(TELAS_POR_CIMA)) return "tela por cima";
  return null;
}

// Versão nova publicada (celular, 11/12/2026): o app se atualiza sozinho, mas só com nada pela metade e nada aberto
// por cima: app na frente, sem trava (inclusive as do Ritmo), sem folha/janela/vídeo/teclado, sem campo em foco e
// sem o dedo puxando.
export function livreParaAtualizar(doc, travasJuntas) {
  if (doc.visibilityState !== "visible") return false;
  if (telaSemPuxar(doc)) return false;
  if (doc.querySelector(".puxar-app")) return false;
  const a = doc.activeElement;
  if (a && a.closest?.('input, textarea, select, [contenteditable="true"]')) return false;
  return decidir(travasJuntas).acao === "pode";
}
