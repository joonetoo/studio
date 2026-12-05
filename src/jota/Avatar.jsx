// O Jota desenhado, Studio 2.0 (Joel, 04/12/2026): flat, de fone, no estilo da referência dele. Três usos do mesmo
// personagem: a CENA (ele na ilha de edição, no painel), o BUSTO no círculo (tamanhos médios) e a carinha (pequenos).
// A cena muda com o que o Jota de verdade está fazendo: editando | renderizando | voce (entregou) | fora (Mac desligado).
import { useId } from "react";

const PELE = "#FFA07E", PELE2 = "#EE8562", CABELO = "#C2452D", TRACO = "#3A1F1A", FONE = "#18150F", CASACO = "#9CB9EC";

function Busto({ olhar = 0, dorme = false }) {
  return (
    <>
      <g>
        <path d="M26 206C26 164 58 146 100 146s74 18 74 60z" fill={CASACO} />
        <path d="M84 146h32v60H84z" fill="#FFE9D6" />
        <path d="M84 146 66 166l20 40h-2zM116 146l18 20-20 40h2z" fill="rgba(24,21,15,.16)" />
        <rect x="88" y="116" width="24" height="40" rx="11" fill={PELE2} />
      </g>
      <g className="jt-cabeca">
        <g fill={CABELO}><circle cx="66" cy="72" r="20" /><circle cx="78" cy="52" r="20" /><circle cx="100" cy="44" r="22" /><circle cx="122" cy="52" r="20" /><circle cx="134" cy="72" r="20" /><circle cx="137" cy="94" r="15" /><circle cx="63" cy="94" r="14" /></g>
        <rect x="68" y="62" width="64" height="74" rx="29" fill={PELE} />
        <g fill={CABELO}><circle cx="80" cy="62" r="13" /><circle cx="100" cy="58" r="15" /><circle cx="120" cy="62" r="13" /></g>
        <rect x={78 + olhar} y="84" width="18" height="6" rx="3" fill={CABELO} /><rect x={105 + olhar} y="84" width="18" height="6" rx="3" fill={CABELO} />
        {dorme
          ? <path d="M83 99q5 4 10 0M109 99q5 4 10 0" stroke={TRACO} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          : <g className="jt-olho"><circle cx={88 + olhar} cy="98" r="4.2" fill={TRACO} /><circle cx={114 + olhar} cy="98" r="4.2" fill={TRACO} /></g>}
        <path d={`M${101 + olhar} 99l-3 11h5`} stroke={TRACO} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={dorme ? "M96 121h9" : "M94 119q7 6 15-2"} stroke={TRACO} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M76 110l4-5M81 111l4-5M118 111l4-5M123 110l4-5" stroke={PELE2} strokeWidth="2" strokeLinecap="round" />
        <path d="M58 98C58 28 142 28 142 98" stroke={FONE} strokeWidth="7" fill="none" strokeLinecap="round" />
        <rect x="49" y="86" width="17" height="32" rx="8.5" fill={FONE} /><rect x="134" y="86" width="17" height="32" rx="8.5" fill={FONE} />
      </g>
    </>
  );
}

// A cena do painel. `pct` = porcentagem do render de verdade (0 a 100), quando houver.
export function CenaJota({ estado = "editando", pct = null }) {
  const id = useId().replace(/:/g, "");
  const fora = estado === "fora";
  const largura = pct == null ? 60 : Math.max(6, Math.min(96, (pct / 100) * 96));
  return (
    <svg className={`jt-cena ${estado}`} viewBox="0 12 320 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><pattern id={`l${id}`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="12" height="12" fill="#F6CC4A" /><rect width="6" height="12" fill="#FBE08A" /></pattern></defs>
      <g transform="translate(34 2) scale(.64)"><Busto olhar={estado === "voce" ? -2 : 4} dorme={fora} /></g>
      <rect x="172" y="26" width="120" height="70" rx="11" fill="#18150F" />
      {estado === "editando" && (
        <>
          <g className="jt-clipes"><rect x="184" y="42" width="34" height="9" rx="4.5" fill="#F6CC4A" /><rect x="224" y="42" width="48" height="9" rx="4.5" fill="#F6CC4A" /><rect x="196" y="56" width="52" height="9" rx="4.5" fill="#9CB9EC" /><rect x="254" y="56" width="26" height="9" rx="4.5" fill="#9CB9EC" /><rect x="184" y="70" width="96" height="9" rx="4.5" fill="#F08A5D" /></g>
          <rect x="230" y="36" width="2.5" height="50" rx="1.2" fill="#FAF5E8" /><circle cx="231.2" cy="36" r="4" fill="#FAF5E8" />
        </>
      )}
      {estado === "renderizando" && (
        <>
          <text x="184" y="56" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="700" fontSize="17" fill="#FAF5E8">{pct == null ? "render" : `${Math.floor(pct)}%`}</text>
          <rect x="184" y="66" width="96" height="11" rx="5.5" fill="rgba(250,245,232,.18)" />
          <rect className={pct == null ? "jt-render" : ""} x="184" y="66" width={largura} height="11" rx="5.5" fill={`url(#l${id})`} />
        </>
      )}
      {estado === "voce" && (<><circle cx="232" cy="58" r="17" fill="#F6CC4A" /><path d="M225 58.5l5 5 9-10" stroke="#18150F" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></>)}
      {(estado === "livre" || estado === "nao-sei") && <circle cx="232" cy="60" r="5" fill="rgba(250,245,232,.35)" />}
      {fora && <text x="214" y="66" fontFamily="Bricolage Grotesque, sans-serif" fontWeight="700" fontSize="20" fill="rgba(250,245,232,.4)">z z</text>}
      <rect x="224" y="96" width="16" height="10" fill="#18150F" />
      <rect x="138" y="100" width="50" height="6" rx="3" fill="#18150F" opacity=".8" />
      {estado === "voce"
        ? <g className="jt-aceno"><path d="M128 104q14-16 12-40" stroke={CASACO} strokeWidth="13" fill="none" strokeLinecap="round" /><circle cx="140" cy="60" r="8" fill={PELE} /></g>
        : <g className={estado === "editando" ? "jt-mao" : ""}><path d="M124 106q18 4 34-7" stroke={CASACO} strokeWidth="13" fill="none" strokeLinecap="round" /><circle cx="160" cy="97" r="7" fill={PELE} /></g>}
      <rect x="0" y="106" width="320" height="18" fill="rgba(24,21,15,.88)" />
    </svg>
  );
}

// O busto no círculo: faixa do celular, janelas, trilho fino. `fora` = Mac desligado (olhos fechados, apagado).
export function AvatarRosto({ tam = 36, fora = false }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`jt-av${fora ? " fora" : ""}`} viewBox="0 0 200 200" width={tam} height={tam} aria-hidden="true" style={{ flex: "0 0 auto" }}>
      <defs><clipPath id={`r${id}`}><circle cx="100" cy="100" r="100" /></clipPath></defs>
      <circle cx="100" cy="100" r="100" fill="var(--cena, #EBCB73)" />
      <g clipPath={`url(#r${id})`} transform="translate(0 8)"><Busto dorme={fora} /></g>
    </svg>
  );
}
// (nome antigo, usado na cabeça da coluna antes do Studio 2.0)
export const AvatarIlha = ({ tam = 54 }) => <AvatarRosto tam={tam} />;
