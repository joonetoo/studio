import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { lerCarimbos, lerLinha, mudarValores } from "../demandas/nuvem.js";
import { LINHA_VALORES, guardarNaFicha, lerValores, semCardUsado } from "./valores.js";

// Valor fora do padrão (10/12/2026): lê `studio-valores-v1` (só o carimbo a cada 15 s, a linha quando ele muda), igual
// aos avulsos. O que foi lido fica guardado no aparelho para a tela abrir na hora, mas `ok` só fica true com a leitura
// DESTA abertura: o lançamento automático espera isso (lançar no padrão por não ter lido o valor anotado seria errado).
// Gravar sempre parte da nuvem de agora (mudarValores), nunca desta cópia.
const CACHE = "studio-valores";
const lerLocal = () => { try { const v = localStorage.getItem(CACHE); return v ? JSON.parse(v) : null; } catch { return null; } };
const guardarLocal = (v) => { try { localStorage.setItem(CACHE, JSON.stringify(v)); } catch { /* fica só na memória */ } };

export function useValores() {
  const [dado, setDado] = useState(lerLocal); // { valor, carimbo }
  const [ok, setOk] = useState(null); // null = ainda lendo · true · false = a última leitura falhou
  const atual = useRef(dado);
  atual.current = dado;
  const andando = useRef(false);
  const pegar = useCallback((novo) => { guardarLocal(novo); setDado(novo); }, []);

  const atualizar = useCallback(async () => {
    if (andando.current) return;
    andando.current = true;
    try {
      const c = (await lerCarimbos([LINHA_VALORES]))[LINHA_VALORES] ?? null;
      if (c === null) { if (atual.current?.carimbo || !atual.current) pegar({ valor: null, carimbo: null }); setOk(true); return; }
      if (c !== atual.current?.carimbo) {
        const l = await lerLinha(LINHA_VALORES);
        if (!l.ok) throw l.erro ?? new Error("sem conexão");
        pegar({ valor: l.valor, carimbo: l.carimbo });
      }
      setOk(true);
    } catch { setOk(false); }
    finally { andando.current = false; }
  }, [pegar]);

  useEffect(() => {
    atualizar();
    const t = setInterval(() => { if (document.visibilityState === "visible") atualizar(); }, 15000);
    const vis = () => { if (document.visibilityState === "visible") atualizar(); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("online", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", vis); };
  }, [atualizar]);

  const vals = useMemo(() => lerValores(dado?.valor ?? null), [dado]);
  // a ficha do card: `valor` null = voltar ao padrão; `lembrar` = vale para todo vídeo do cliente final
  const guardar = useCallback(async (card, escolha) => { pegar(await mudarValores((linha) => guardarNaFicha(linha, card, escolha))); }, [pegar]);
  // depois de lançado com o valor de um card, o card sai (vale uma vez)
  const usarCard = useCallback(async (idCard) => { pegar(await mudarValores((linha) => semCardUsado(linha, idCard))); }, [pegar]);
  // `ok` só é true se a linha lida tem formato bom (formato estranho = não lança sozinho, para não errar o valor)
  const okFinal = ok === true && vals !== null ? true : ok === null ? null : false;
  // o mesmo objeto enquanto nada muda: a lista de Demandas é memorizada (ditar o pedido não redesenha os cards)
  return useMemo(() => ({ vals, ok: okFinal, guardar, usarCard, atualizar }), [vals, okFinal, guardar, usarCard, atualizar]);
}
