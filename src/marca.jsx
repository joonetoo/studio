import React from "react";
import { SOLAR, TRACO } from "./icones.jsx";

// Studio novo (11/12/2026, quadro aprovado): quadradinho de tinta com três trilhas nas cores das agências
// (WIDE azul, ouro, WAD coral). Cantos de ~32% do lado, como no topo do quadro (34 px → 11 px).
export function IconeStudio({ tam = 34 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 34 34" role="img" aria-label="Studio de produção" style={{ flex: "0 0 auto", display: "block" }}>
      <rect width="34" height="34" rx="11" fill="#1F1C17" />
      <g transform="translate(8 8) scale(.75)" fill="none" strokeWidth="3" strokeLinecap="round">
        <path d="M4 7h9" stroke="#A9C0E8" /><path d="M8 12h12" stroke="#E9C766" /><path d="M4 17h7" stroke="#EC9A78" />
      </g>
    </svg>
  );
}
// DESLIGADO no Studio novo (11/12/2026), não apagado: o logo "trilhas e agulha" do Studio 2.0. Para religar, trocar
// o nome desta função por IconeStudio (e renomear a de cima).
export function IconeStudioAntigo({ tam = 34 }) {
  return (
    <svg width={tam} height={tam} viewBox="0 0 100 100" role="img" aria-label="Studio de produção" style={{ flex: "0 0 auto", display: "block" }}>
      <rect width="100" height="100" rx="28" fill="#18150F" />
      <rect x="20" y="27" width="36" height="13" rx="6.5" fill="#9CB9EC" />
      <rect x="38" y="43.5" width="42" height="13" rx="6.5" fill="#FAF5E8" />
      <rect x="20" y="60" width="28" height="13" rx="6.5" fill="#F08A5D" />
      <rect x="55.5" y="17" width="5" height="66" rx="2.5" fill="#F6CC4A" />
      <circle cx="58" cy="18" r="7" fill="#F6CC4A" />
    </svg>
  );
}
export const Marca = ({ tam = 26 }) => <span className="wm" style={{ fontSize: tam }}>Studio</span>;

// Uma família só de ícones (Solar, cheio em dois tons). As chaves são as de sempre: quem usa `Icone.x` não muda.
const svg = (tam, corpo) => <svg className="ic" width={tam} height={tam} viewBox="0 0 24 24" aria-hidden="true">{corpo}</svg>;
// Studio novo (11/12/2026): ícone de traço grosso (TRACO em icones.jsx), para controles e a barra de baixo
export const IconeT = (nome, tam = 24, traco = 2.2) => (
  <svg className="ic ic-traco" width={tam} height={tam} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={traco} strokeLinecap="round" strokeLinejoin="round">{TRACO[nome]}</svg>
);
// Celular 2 (05/12/2026): o mesmo ícone num tamanho escolhido (no toque os ícones são maiores)
export const IconeG = (nome, tam = 24) => svg(tam, SOLAR[nome]);
export const Icone = {
  mic: svg(19, SOLAR.mic),
  celular: svg(18, SOLAR.celular),
  enviar: svg(17, SOLAR.enviar),
  atualizar: svg(17, SOLAR.atualizar),
  x: svg(17, SOLAR.x),
  seta: svg(16, SOLAR.baixo),
  voltar: svg(18, SOLAR.voltar),
  ler: svg(15, SOLAR.ler),
  tocar: svg(16, SOLAR.tocar),
  pausa: svg(18, SOLAR.pausa),
  tocarCheio: svg(18, SOLAR.tocar),
  pino: svg(18, SOLAR.pino),
  ok: svg(16, SOLAR.ok),
  abrir: svg(15, SOLAR.abrir),
  lista: svg(21, SOLAR.demandas),
  filme: svg(21, SOLAR.revisao),
  nota: svg(21, SOLAR.ritmo),
  expandir: svg(14, SOLAR.expandir),
  diminuir: svg(14, SOLAR.diminuir),
  editando: svg(15, SOLAR.editando),
  esperando: svg(15, SOLAR.esperando),
  olho: svg(15, SOLAR.olho),
  ajuste: svg(15, SOLAR.ajuste),
  fila: svg(15, SOLAR.fila),
  exportando: svg(15, SOLAR.foguete),
  raio: svg(13, SOLAR.raio),
  prazo: svg(14, SOLAR.prazo),
  config: svg(18, SOLAR.config),
  // passos das conversas do Jota (05/12/2026)
  teclado: svg(15, SOLAR.teclado),
  lapis: svg(15, SOLAR.lapis),
  imagem: svg(15, SOLAR.zoom),
  doc: svg(15, SOLAR.doc),
  render: svg(15, SOLAR.render),
  cursor: svg(15, SOLAR.cursor),
  jota: svg(15, SOLAR.jota),
  alerta: svg(15, SOLAR.alerta),
};

// Celular 2: seta simples (a "voltar" do Solar tem uma metade apagada e, pequena, parece cortada)
export const Seta = (lado = "esq", tam = 24) => (
  <svg className="ic" width={tam} height={tam} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={lado === "esq" ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"} />
  </svg>
);
