import { useCallback, useEffect, useRef, useState } from "react";
import { lerCarimbos, lerLinha } from "../demandas/nuvem.js";

// Limites do Claude: lê a linha que a ponte do Mac publica. Só leitura (o app nunca grava nela).
// Pergunta só o carimbo a cada 30 s e lê a linha quando ele muda; o último valor fica guardado no aparelho.
export const LINHA_LIMITES = "studio-limites-v1";
const CACHE = "studio-limites";
const lerLocal = () => { try { const v = localStorage.getItem(CACHE); return v ? JSON.parse(v) : null; } catch { return null; } };
const guardarLocal = (v) => { try { localStorage.setItem(CACHE, JSON.stringify(v)); } catch { /* fica só na memória */ } };

export function useLimites() {
  const [dado, setDado] = useState(lerLocal);
  const [agora, setAgora] = useState(() => new Date());
  const atual = useRef(dado);
  atual.current = dado;
  const andando = useRef(false);

  const atualizar = useCallback(async () => {
    if (andando.current) return;
    andando.current = true;
    try {
      const c = (await lerCarimbos([LINHA_LIMITES]))[LINHA_LIMITES];
      if (c && c !== atual.current?.carimbo) {
        const l = await lerLinha(LINHA_LIMITES);
        if (l.ok && l.valor) { const novo = { valor: l.valor, carimbo: l.carimbo }; guardarLocal(novo); setDado(novo); }
      }
    } catch { /* sem conexão: fica o que já tinha, e a tela mostra a hora da última leitura */ }
    finally { andando.current = false; setAgora(new Date()); }
  }, []);

  useEffect(() => {
    atualizar();
    const t = setInterval(() => { if (document.visibilityState === "visible") atualizar(); }, 30000);
    const vis = () => { if (document.visibilityState === "visible") atualizar(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [atualizar]);

  return { valor: dado?.valor ?? null, agora, atualizar };
}
