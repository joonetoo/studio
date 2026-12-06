import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { lerCarimbos, lerLinha, mudarAvulsos } from "./nuvem.js";
import { LINHA_AVULSOS, avulsoLimpo, itensDaLinha } from "./avulsos.js";

// As demandas avulsas: lê a linha (só o carimbo a cada 15 s, a linha quando ele muda) e grava pelas mudanças
// condicionais de nuvem.js. O que foi lido fica guardado no aparelho para abrir na hora; gravar SEMPRE parte da
// nuvem de agora (nunca desta cópia), então um aparelho com a lista velha não apaga o que o outro criou.
const CACHE = "studio-avulsos";
const lerLocal = () => { try { const v = localStorage.getItem(CACHE); return v ? JSON.parse(v) : null; } catch { return null; } };
const guardarLocal = (v) => { try { localStorage.setItem(CACHE, JSON.stringify(v)); } catch { /* fica só na memória */ } };

export function useAvulsos() {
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
      const c = (await lerCarimbos([LINHA_AVULSOS]))[LINHA_AVULSOS] ?? null;
      if (c === null) { setOk(true); if (atual.current?.carimbo) pegar({ valor: null, carimbo: null }); return; }
      if (c !== atual.current?.carimbo) {
        const l = await lerLinha(LINHA_AVULSOS);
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

  const mudar = useCallback(async (fn) => { pegar(await mudarAvulsos(fn)); }, [pegar]);

  // criar ou editar (mesmo id = edição)
  const salvar = useCallback(async (a) => {
    const r = avulsoLimpo(a);
    if (!r.ok) throw new Error(r.erro);
    await mudar((itens) => {
      const i = itens.findIndex((x) => x && x.id === r.avulso.id);
      if (i < 0) return [...itens, r.avulso];
      const copia = itens.slice();
      copia[i] = { ...itens[i], ...r.avulso, criado: itens[i].criado ?? r.avulso.criado, concluido: itens[i].concluido ?? null, editado: new Date().toISOString() };
      return copia;
    });
  }, [mudar]);

  const concluir = useCallback((id, sim = true) => mudar((itens) => itens.map((x) => (x && x.id === id ? { ...x, concluido: sim ? (x.concluido ?? new Date().toISOString()) : null, ...(sim ? {} : { reaberto: new Date().toISOString() }) } : x))), [mudar]);

  // apagar devolve o item como estava, para o Desfazer pôr de volta
  const apagar = useCallback(async (id) => {
    let tirado = null;
    await mudar((itens) => itens.filter((x) => { if (x && x.id === id) { tirado = x; return false; } return true; }));
    return tirado;
  }, [mudar]);
  const devolver = useCallback((item) => mudar((itens) => (itens.some((x) => x && x.id === item.id) ? itens : [...itens, item])), [mudar]);

  const { itens, estranho } = useMemo(() => {
    try { return { itens: itensDaLinha(dado?.valor ?? null), estranho: false }; } catch { return { itens: [], estranho: true }; }
  }, [dado]);

  return { itens, ok, estranho, atualizar, salvar, concluir, apagar, devolver };
}
