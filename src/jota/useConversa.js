import { useCallback, useEffect, useRef, useState } from "react";
import { lerCarimbos, lerLinha } from "../demandas/nuvem.js";

// A conversa do Jota que a ponte do Mac espelha na nuvem (só leitura). Pergunta só o carimbo a cada 5 s com o app na
// frente; a linha inteira só é lida quando o carimbo muda. Fica guardada no aparelho: o app abre já com a conversa.
export const LINHA_CONVERSA = "studio-jota-conversa-v1";
const CACHE = "studio-jota-conversa";
const lerLocal = () => { try { return JSON.parse(localStorage.getItem(CACHE)) ?? null; } catch { return null; } };

// `rapido` (ref): enquanto o Joel espera a resposta do Jota, pergunta a cada 2 s em vez de 6 s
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
    const t = setInterval(() => { passo++; if (document.visibilityState === "visible" && (rapido?.current || passo % 6 === 0)) atualizar(); }, 1000); // esperando resposta: a cada 1 s (Joel, 05/12); fora disso, a cada 6 s
    const vis = () => { if (document.visibilityState === "visible") atualizar(); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("online", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", vis); };
  }, [atualizar, rapido]);
  return { espelho: dado?.valor ?? null, atualizar };
}
