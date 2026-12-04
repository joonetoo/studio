import React from "react";

// Ícone do Studio: trilhas e agulha (escolha do Joel, 04/12/2026).
export function IconeStudio({ tam = 34 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 100 100" role="img" aria-label="Studio de produção">
      <rect width="100" height="100" rx="26" fill="#2E3925" />
      <rect x="22" y="30" width="40" height="11" rx="5.5" fill="#F6F2E8" />
      <rect x="34" y="45" width="44" height="11" rx="5.5" fill="#AFC48D" />
      <rect x="22" y="60" width="30" height="11" rx="5.5" fill="#F6F2E8" />
      <rect x="55" y="20" width="5" height="60" rx="2.5" fill="#C99A44" />
      <circle cx="57.5" cy="20" r="6" fill="#C99A44" />
    </svg>
  );
}
export const Marca = ({ tam = 26 }) => <span className="wm" style={{ fontSize: tam }}>studio<i>.</i></span>;

const t = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
const svg = (tam, filhos) => <svg width={tam} height={tam} viewBox="0 0 24 24" {...t}>{filhos}</svg>;
export const Icone = {
  mic: svg(19, <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></>),
  enviar: svg(17, <path d="M4 12 20 4l-6 16-3-7z" />),
  atualizar: svg(16, <><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>),
  x: svg(14, <path d="M6 6l12 12M18 6 6 18" />),
  seta: svg(15, <path d="m6 9 6 6 6-6" />),
  voltar: svg(20, <path d="m15 6-6 6 6 6" />),
  ler: svg(14, <><path d="M5 5h14v10H9l-4 4z" /><path d="M9 9h6M9 12h4" /></>),
  tocar: svg(16, <path d="M9 7v10l8-5z" />),
  pausa: svg(18, <path d="M8 5v14M16 5v14" strokeWidth="2.6" />),
  tocarCheio: svg(18, <path d="M8 5.5v13l11-6.5z" fill="currentColor" />),
  pino: svg(18, <><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.4" /></>),
  ok: svg(16, <path d="m5 12 5 5 9-10" />),
  abrir: svg(13, <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />),
  lista: svg(21, <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M8 9h8M8 13h8M8 17h5" /></>),
  filme: svg(21, <><rect x="3" y="5" width="18" height="14" rx="4" /><path d="M10 9.5v5l4.5-2.5z" /></>),
  nota: svg(21, <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h4" /></>),
};
