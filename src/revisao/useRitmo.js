import { useCallback, useEffect, useRef, useState } from "react";

// Conversa com o Ritmo (que roda no quadro dele) para o lançamento automático. A casca NUNCA lê nem grava os dados do
// Ritmo: ela só manda o pedido ("lance este vídeo") e o Ritmo faz tudo pelo caminho protegido dele, guardando no
// próprio dado um LIVRO do que já foi lançado (é o livro que impede lançar duas vezes, em qualquer aparelho).
// Os recados só valem entre este app e o endereço do Ritmo.
export function useRitmo(quadro, carregou, origem) {
  const [livro, setLivro] = useState(null); // null = o Ritmo ainda não respondeu
  const [pronto, setPronto] = useState(false); // o Ritmo já leu os dados dele (sem isso ele não lança nada)
  const espera = useRef(new Map());
  const conta = useRef(0);

  useEffect(() => {
    const ouvir = (ev) => {
      if (ev.origin !== origem || ev.data?.de !== "ritmo-studio") return;
      const r = ev.data;
      if (r.livro && typeof r.livro === "object") setLivro(r.livro);
      if (typeof r.pronto === "boolean") setPronto(r.pronto);
      const f = espera.current.get(r.n);
      if (f) { espera.current.delete(r.n); f(r); }
    };
    window.addEventListener("message", ouvir);
    return () => window.removeEventListener("message", ouvir);
  }, [origem]);

  const pedir = useCallback((tipo, dados = {}) => new Promise((ok) => {
    const w = quadro.current?.contentWindow;
    if (!w) { ok({ ok: false, motivo: "o Ritmo ainda não abriu" }); return; }
    const n = ++conta.current;
    const t = setTimeout(() => { espera.current.delete(n); ok({ ok: false, motivo: "o Ritmo não respondeu" }); }, 8000);
    espera.current.set(n, (r) => { clearTimeout(t); ok(r); });
    try { w.postMessage({ para: "ritmo-studio", n, tipo, ...dados }, origem); } catch { clearTimeout(t); espera.current.delete(n); ok({ ok: false, motivo: "o Ritmo ainda não abriu" }); }
  }), [quadro, origem]);

  // com o Ritmo aberto: pergunta o estado ao abrir e de tempos em tempos (outro aparelho pode ter lançado)
  useEffect(() => {
    if (!carregou) { setPronto(false); return undefined; }
    pedir("estado");
    // enquanto o Ritmo ainda está lendo os dados dele, pergunta de 2 em 2 s; depois, de 20 em 20 s
    const t = setInterval(() => { if (document.visibilityState === "visible") pedir("estado"); }, pronto ? 20000 : 2000);
    return () => clearInterval(t);
  }, [carregou, pedir, pronto]);

  return { livro, pronto, pedir };
}
