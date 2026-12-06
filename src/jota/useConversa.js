import { useCallback, useEffect, useRef, useState } from "react";
import { lerCarimbos, lerLinha } from "../demandas/nuvem.js";

// A conversa do Jota que a ponte do Mac espelha na nuvem (só leitura). Pergunta só o carimbo a cada 5 s com o app na
// frente; a linha inteira só é lida quando o carimbo muda. Fica guardada no aparelho: o app abre já com a conversa.
export const LINHA_CONVERSA = "studio-jota-conversa-v1";
export const ESPERA_MS = 10 * 60 * 1000; // depois de escrever ao Jota, quanto tempo o app fica de olho mais vezes
const CACHE = "studio-jota-conversa";
const lerLocal = () => { try { return JSON.parse(localStorage.getItem(CACHE)) ?? null; } catch { return null; } };

// `rapido` (ref com a hora em ms até quando o Joel espera a resposta do Jota): pergunta mais vezes nesse tempo
export function useConversa(rapido) {
  const [dado, setDado] = useState(lerLocal); // { valor, carimbo }
  const atual = useRef(dado);
  atual.current = dado;
  const andando = useRef(false);
  const atualizar = useCallback(async () => {
    if (andando.current) return;
    andando.current = true;
    try {
      const c = (await lerCarimbos([LINHA_CONVERSA]))[LINHA_CONVERSA];
      if (!c || c === atual.current?.carimbo) return;
      const l = await lerLinha(LINHA_CONVERSA);
      if (!l.ok || !l.valor) return;
      const novo = { valor: l.valor, carimbo: l.carimbo };
      try { localStorage.setItem(CACHE, JSON.stringify(novo)); } catch { /* aparelho cheio: fica na memória */ }
      setDado(novo);
    } catch { /* sem sinal: fica a última */ } finally { andando.current = false; }
  }, []);
  useEffect(() => {
    atualizar();
    let passo = 0;
    // Esperando resposta (`rapido` = até quando): a cada 1 s no primeiro minuto e meio (Joel, 05/12: resposta curta
    // aparece na hora) e a cada 2 s depois, até o fim da espera (C19, 06/12/2026: antes 1 s por até 10 min = 600
    // perguntas; agora ~360). Fora disso, a cada 6 s.
    const t = setInterval(() => {
      passo++;
      if (document.visibilityState !== "visible") return;
      const ate = rapido?.current;
      const esperando = typeof ate === "number" ? Date.now() < ate : !!ate;
      const noComeco = typeof ate === "number" && ate - Date.now() > ESPERA_MS - 90000;
      if (esperando ? (noComeco || passo % 2 === 0) : passo % 6 === 0) atualizar();
    }, 1000);
    const vis = () => { if (document.visibilityState === "visible") atualizar(); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("online", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", vis); };
  }, [atualizar, rapido]);
  return { espelho: dado?.valor ?? null, atualizar };
}
