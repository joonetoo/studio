import { useEffect, useState } from "react";

// Celular 2 (05/12/2026): o formato da tela sai do TAMANHO e do TOQUE, não só da largura.
//   "mac"   → mouse (Mac): fica tudo como sempre foi.
//   "pe"    → toque e tela estreita (A56 em pé, Fold fechado) ou janela estreita no Mac: uma coluna e barra embaixo.
//   "largo" → toque e tela larga (A56 deitado, Fold aberto): trilho do lado e duas colunas.
// Em teste (só no servidor de teste), localStorage "formato-falso" = pe | largo | mac força um formato.
export const LARGO_A_PARTIR = 600;

export function formatoAgora() {
  if (import.meta.env.DEV) {
    try { const f = localStorage.getItem("formato-falso"); if (f === "pe" || f === "largo" || f === "mac") return f; } catch { /* ok */ }
  }
  const w = window.innerWidth;
  const toque = window.matchMedia("(pointer: coarse)").matches;
  if (toque) return w >= LARGO_A_PARTIR ? "largo" : "pe";
  return w <= 760 ? "pe" : "mac"; // o mesmo corte de antes para a janela estreita do Mac
}

// { formato, teclado }: teclado = o teclado do celular está aberto (a tela encolheu bem mais que a altura de sempre
// nesta posição). Com ele aberto a barra de baixo some, para o campo de escrever ficar à vista.
export function useFormato() {
  const [estado, setEstado] = useState(() => ({ formato: formatoAgora(), teclado: false }));
  useEffect(() => {
    const maior = { pe: 0, deitado: 0 }; // a maior altura já vista em cada posição (sem teclado)
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const formato = formatoAgora();
      const h = window.visualViewport?.height ?? window.innerHeight;
      const pos = window.innerWidth > window.innerHeight * 1.05 ? "deitado" : "pe";
      if (h > maior[pos]) maior[pos] = h;
      const teclado = formato !== "mac" && h < maior[pos] * 0.78;
      setEstado((e) => (e.formato === formato && e.teclado === teclado ? e : { formato, teclado }));
    };
    const pedir = () => { if (!quadro) quadro = requestAnimationFrame(medir); };
    medir();
    const toque = window.matchMedia("(pointer: coarse)");
    window.addEventListener("resize", pedir);
    window.visualViewport?.addEventListener("resize", pedir);
    toque.addEventListener("change", pedir);
    window.addEventListener("storage", pedir);
    return () => {
      if (quadro) cancelAnimationFrame(quadro);
      window.removeEventListener("resize", pedir);
      window.visualViewport?.removeEventListener("resize", pedir);
      toque.removeEventListener("change", pedir);
      window.removeEventListener("storage", pedir);
    };
  }, []);
  return estado;
}
