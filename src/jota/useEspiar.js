import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../supa.js";
import { lerCarimbos, lerLinha } from "../demandas/nuvem.js";
import { aparelhosDoEspiar, comMeuPedido, LINHA_AGORA, LINHA_ESPIAR, LINHA_FILHA, podeEspiar, RENOVA_MS, semMeuPedido } from "./espiar.js";

// Espiar uma conversa do Jota (só olhar). O app pede ao Mac pela linha `studio-jota-espiar-v1` (só a entrada deste
// aparelho, gravação condicional: regras da skill zero-data-loss) e lê a linha `studio-jota-filha-v1`, que a ponte
// refaz enquanto alguém olha. Fechou a janela, o pedido sai; se o app fechar sem avisar, ele vence sozinho em 2 min.

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// um id por aparelho (o mesmo dos avisos, se já existir)
function meuAparelho() {
  try {
    const ja = localStorage.getItem("studio-aparelho") ?? localStorage.getItem("studio-avisos-aparelho");
    if (ja) { localStorage.setItem("studio-aparelho", ja); return ja; }
    const novo = `ap-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem("studio-aparelho", novo);
    return novo;
  } catch { return "ap-sem-memoria"; }
}

// lê, muda SÓ a entrada deste aparelho em cima da versão nova e grava condicionado ao carimbo (5 tentativas)
export async function mudarEspiar(mudar) {
  for (let t = 0; t < 5; t++) {
    const l = await lerLinha(LINHA_ESPIAR);
    if (!l.ok) throw new Error("sem conexão com a nuvem");
    const antes = aparelhosDoEspiar(l.valor); // formato estranho: erro aqui, nada é gravado
    const aparelhos = mudar(antes);
    if (JSON.stringify(aparelhos) === JSON.stringify(antes)) return;
    const valor = { versao: 1, aparelhos };
    const agora = new Date().toISOString();
    if (l.valor === null) {
      const { error } = await supabase.from("app_data").insert({ id: LINHA_ESPIAR, data: valor, updated_at: agora });
      if (!error) return;
      if (!/duplicate|conflict|23505/i.test(`${error.code} ${error.message}`)) throw error;
    } else {
      const { data, error } = await supabase.from("app_data").update({ data: valor, updated_at: agora })
        .eq("id", LINHA_ESPIAR).eq("updated_at", l.carimbo).select("updated_at");
      if (error) throw error;
      if (data && data.length) return;
    }
    await espera(300 + Math.random() * 500); // outro aparelho gravou no meio: lê de novo e refaz
  }
  throw new Error("a linha de espiar mudou várias vezes seguidas");
}

// `sessao`: id da conversa aberta (ou null). Devolve { filha, pedido: "pedindo"|"ok"|"falhou", lida }
export function useEspiar(sessao) {
  const [linha, setLinha] = useState(null); // { valor, carimbo } da linha das filhas
  const [pedido, setPedido] = useState("pedindo");
  const visto = useRef(null);
  const ap = useRef(null);
  ap.current ??= meuAparelho();

  // pede ao Mac (e renova a cada 60 s); ao fechar ou trocar de conversa, tira o pedido
  useEffect(() => {
    if (!podeEspiar(sessao)) return undefined;
    let vivo = true;
    const pedir = async () => {
      try { await mudarEspiar((aps) => comMeuPedido(aps, ap.current, sessao)); if (vivo) setPedido("ok"); }
      catch { if (vivo) setPedido("falhou"); }
    };
    setPedido("pedindo");
    pedir();
    // C19 (06/12/2026): com a tela escondida não renova (o pedido vence sozinho em 2 min e a ponte para de espelhar);
    // ao voltar para a frente, pede na hora
    let ultimo = Date.now();
    const renovar = () => { if (document.visibilityState === "visible") { ultimo = Date.now(); pedir(); } };
    const t = setInterval(renovar, RENOVA_MS);
    const vis = () => { if (document.visibilityState === "visible" && Date.now() - ultimo > RENOVA_MS / 2) renovar(); };
    document.addEventListener("visibilitychange", vis);
    return () => {
      vivo = false; clearInterval(t); document.removeEventListener("visibilitychange", vis);
      mudarEspiar((aps) => (aps[ap.current]?.sessao === sessao ? semMeuPedido(aps, ap.current) : aps)).catch(() => { /* vence sozinho em 2 min */ });
    };
  }, [sessao]);

  // lê o espelho: pergunta o carimbo a cada 1,5 s com a janela aberta e a tela visível; a linha só quando muda
  const andando = useRef(false); // C19: uma leitura por vez (com sinal ruim elas se empilhavam, cada uma esperando até 20 s)
  const ler = useCallback(async () => {
    if (andando.current) return;
    andando.current = true;
    try {
      const c = (await lerCarimbos([LINHA_FILHA]))[LINHA_FILHA];
      if (!c || c === visto.current) return;
      const l = await lerLinha(LINHA_FILHA);
      if (!l.ok || !l.valor) return;
      visto.current = l.carimbo;
      setLinha({ valor: l.valor, carimbo: l.carimbo });
    } catch { /* sem sinal: fica a última leitura */ } finally { andando.current = false; }
  }, []);
  useEffect(() => {
    if (!podeEspiar(sessao)) return undefined;
    ler();
    const t = setInterval(() => { if (document.visibilityState === "visible") ler(); }, 1500);
    return () => clearInterval(t);
  }, [sessao, ler]);

  const f = linha?.valor?.filhas?.[sessao];
  return { filha: f && typeof f === "object" ? f : null, pedido, lida: linha?.valor?.atualizado ?? null };
}

// O "agora:" de cada conversa trabalhando (linha que a ponte refaz a cada 30 s). Pergunta a cada 10 s com o app na frente.
export function useAgoraDasConversas(ligado = true) {
  const [valor, setValor] = useState(null);
  const visto = useRef(null);
  useEffect(() => {
    if (!ligado) return undefined;
    let vivo = true;
    const ler = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const c = (await lerCarimbos([LINHA_AGORA]))[LINHA_AGORA];
        if (!c || c === visto.current) return;
        const l = await lerLinha(LINHA_AGORA);
        if (vivo && l.ok && l.valor) { visto.current = l.carimbo; setValor(l.valor); }
      } catch { /* sem sinal */ }
    };
    ler();
    const t = setInterval(ler, 10000);
    return () => { vivo = false; clearInterval(t); };
  }, [ligado]);
  return valor;
}
