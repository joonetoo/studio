import { useCallback, useEffect, useRef, useState } from "react";
import { lerCarimbos, lerLinha } from "../demandas/nuvem.js";

// O espelho do Studio de revisão que a ponte do Mac publica: a lista de vídeos e as capas reduzidas.
// Só leitura. Para não baixar a lista inteira à toa, primeiro pergunta só o "carimbo" (a hora da última gravação)
// das duas linhas; a linha só é lida de novo quando o carimbo muda. O que foi lido fica guardado no aparelho:
// o app abre já com a lista e as capas, mesmo sem sinal.
export const LINHA_LISTA = "studio-revisao-lista-v1";
export const LINHA_CAPAS = "studio-revisao-capas-v1";
export const LINHA_DETALHE = "studio-revisao-detalhe-v1"; // por vídeo em revisão: onde está a cópia leve, o conferir e as notas
const CACHE = { [LINHA_LISTA]: "studio-revisao-lista", [LINHA_CAPAS]: "studio-revisao-capas", [LINHA_DETALHE]: "studio-revisao-detalhe" };
const LINHAS = [LINHA_LISTA, LINHA_CAPAS, LINHA_DETALHE];
const lerLocal = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch { return null; } };
const guardarLocal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* aparelho cheio: fica só na memória */ } };

export function useEspelho(ativa) {
  const [dados, setDados] = useState(() => Object.fromEntries(LINHAS.map((id) => [id, lerLocal(CACHE[id])])));
  const [ok, setOk] = useState(null); // null = ainda não li nesta abertura · true = li · false = a última leitura falhou
  const [lendo, setLendo] = useState(false);
  const atual = useRef(dados);
  atual.current = dados;
  const andando = useRef(false);

  const atualizar = useCallback(async (naMao = false) => {
    if (andando.current) return;
    andando.current = true;
    if (naMao) setLendo(true);
    try {
      const carimbos = await lerCarimbos(LINHAS);
      for (const id of LINHAS) {
        if (!carimbos[id] || carimbos[id] === atual.current[id]?.carimbo) continue;
        const l = await lerLinha(id);
        if (!l.ok) throw l.erro ?? new Error("sem conexão");
        if (!l.valor) continue;
        const novo = { valor: l.valor, carimbo: l.carimbo };
        guardarLocal(CACHE[id], novo);
        setDados((d) => ({ ...d, [id]: novo }));
      }
      setOk(true);
    } catch { setOk(false); }
    finally { andando.current = false; setLendo(false); }
  }, []);

  // com a aba na frente, pergunta o carimbo a cada 10 s; com outra aba, a cada 30 s (o número da aba continua certo)
  useEffect(() => {
    atualizar();
    let passo = 0;
    const t = setInterval(() => { passo++; if (document.visibilityState === "visible" && (ativa || passo % 3 === 0)) atualizar(); }, 10000);
    const vis = () => { if (document.visibilityState === "visible") atualizar(); };
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("online", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", vis); };
  }, [atualizar, ativa]);

  return { lista: dados[LINHA_LISTA]?.valor ?? null, capas: dados[LINHA_CAPAS]?.valor?.capas ?? {}, detalhe: dados[LINHA_DETALHE]?.valor?.videos ?? {}, ok, lendo, atualizar: () => atualizar(true) };
}
