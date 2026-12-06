import { useCallback, useEffect, useRef, useState } from "react";

// (saiu de demandas/Demandas.jsx em 05/12/2026 para o Jota também usar: microfone na caixa de mensagem)
// Microfone que vira texto na hora (Chrome no Mac e no Android, em português).
export function useDitado(onTexto) {
  const Rec = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
  const [ouvindo, setOuvindo] = useState(false);
  const [erro, setErro] = useState("");
  const rec = useRef(null);
  const querOuvir = useRef(false);
  const base = useRef("");
  const finais = useRef("");

  const parar = useCallback(() => {
    querOuvir.current = false; setOuvindo(false);
    // depois de parar, um resultado atrasado não mexe mais no texto (ele pode já estar na contagem, ou corrigido à mão)
    if (rec.current) rec.current.onresult = null;
    try { rec.current?.stop(); } catch { /* ok */ }
  }, []);
  const comecar = useCallback((textoAtual) => {
    if (!Rec) { setErro("Este navegador não transcreve. Use o microfone do teclado na caixa de texto."); return; }
    setErro("");
    base.current = textoAtual ? textoAtual.replace(/\s*$/, " ") : "";
    finais.current = "";
    querOuvir.current = true;
    const r = new Rec();
    r.lang = "pt-BR"; r.continuous = true; r.interimResults = true;
    r.onresult = (ev) => {
      let prov = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const t = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finais.current += t.trim() + " ";
        else prov += t;
      }
      onTexto((base.current + finais.current + prov).replace(/\s+/g, " ").replace(/^\s/, ""));
    };
    r.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") { setErro("O navegador não deixou usar o microfone. Libere o microfone para esta página."); parar(); }
      else if (ev.error === "network") { setErro("Sem internet para transcrever agora."); parar(); }
    };
    // o Chrome para sozinho depois de um silêncio: se você ainda está falando, liga de novo
    r.onend = () => {
      if (!querOuvir.current || rec.current !== r) return; // parou, ou já existe outro microfone ligado depois deste
      base.current = (base.current + finais.current).replace(/\s*$/, " ");
      finais.current = "";
      try { r.start(); } catch { setOuvindo(false); querOuvir.current = false; }
    };
    rec.current = r;
    try { r.start(); setOuvindo(true); } catch { setErro("Não consegui ligar o microfone."); }
  }, [Rec, onTexto, parar]);
  useEffect(() => () => { querOuvir.current = false; if (rec.current) rec.current.onresult = null; try { rec.current?.stop(); } catch { /* ok */ } }, []);
  return { ouvindo, erro, comecar, parar };
}

