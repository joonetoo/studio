// O Jota desenhado, Studio 2.0 (Joel, 04/12/2026; personagem francês desde 10/12/2026): flat, no estilo da referência dele. Três usos do mesmo
// personagem: a CENA (ele na ilha de edição, no painel), o BUSTO no círculo (tamanhos médios) e a carinha (pequenos).
// A cena muda com o que o Jota de verdade está fazendo: editando | renderizando | voce (entregou) | fora (Mac desligado).
import { useId } from "react";

// O Jota francês (Joel, 10/12/2026, variação B do mockup https://claude.ai/artifact/Vxak5d485535BXKj1dCZ64): francês de
// uns 30 anos, cabelo castanho ondulado, óculos redondos finos, barba por fazer, marinière de manga dobrada, fone no
// pescoço, cachecol fino cor de tomate e um café pequeno. Mesma técnica do anterior (flat, círculos e pílulas, 200×200).
const PELE = "#F4C29E", PELE2 = "#DE9D79", CABELO = "#6B3E25", CABELO2 = "#4C2918", TRACO = "#2B1D16";
const MARINHO = "#22335E", CREME = "#F6EEDC", TOMATE = "#E0482F", FONE = "#1B1915", BARBA = "rgba(76,41,24,.22)";
const TORSO = "M26 206C26 164 58 146 100 146s74 18 74 60z";

function Cafe({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-9-9h18v9a9 9 0 0 1-18 0z" fill={CREME} />
      <rect x="-9" y="-5" width="18" height="4" fill={MARINHO} />
      <path d="M9-6h2.5a4 4 0 0 1 0 8H9" stroke={CREME} strokeWidth="3" fill="none" />
      <ellipse cx="0" cy="-9" rx="9" ry="2.6" fill="#5A3420" />
    </g>
  );
}

// `mao` = o braço com o café subindo do canto (só no círculo; na cena o café fica na mesa)
function Busto({ olhar = 0, dorme = false, mao = false }) {
  const id = useId().replace(/:/g, "");
  return (
    <>
      <defs><clipPath id={`tr${id}`}><path d={TORSO} /></clipPath></defs>
      <g>
        <path d={TORSO} fill={CREME} />
        <g clipPath={`url(#tr${id})`}>{[158, 170, 182, 194].map((y) => <rect key={y} x="0" y={y} width="200" height="6.5" fill={MARINHO} />)}</g>
        <rect x="88" y="116" width="24" height="38" rx="11" fill={PELE2} />
        <path d="M76 150q24 10 48 0" stroke={CREME} strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M82 145q18 9 36 0" stroke={TOMATE} strokeWidth="7" fill="none" strokeLinecap="round" />
        <path d="M110 149l7 26l6-2l-5-24z" fill={TOMATE} /><circle cx="111" cy="149" r="5" fill="#C73A23" />
        <path d="M66 156Q100 128 134 156" stroke={FONE} strokeWidth="5" fill="none" strokeLinecap="round" opacity=".9" />
        <rect x="56" y="148" width="17" height="24" rx="8.5" fill={FONE} transform="rotate(-24 64 160)" />
        <rect x="127" y="148" width="17" height="24" rx="8.5" fill={FONE} transform="rotate(24 136 160)" />
      </g>
      <g className="jt-cabeca">
        <g fill={CABELO2}><circle cx="70" cy="74" r="15" /><circle cx="130" cy="74" r="15" /><circle cx="68" cy="88" r="9" /><circle cx="132" cy="88" r="9" /></g>
        <circle cx="68" cy="102" r="7.5" fill={PELE2} /><circle cx="132" cy="102" r="7.5" fill={PELE2} />
        <rect x="69" y="62" width="62" height="74" rx="28" fill={PELE} />
        <path d="M70 104C72 128 85 136 100 136S128 128 130 104C126 120 115 127 100 127S74 120 70 104z" fill={BARBA} />
        <path d="M91 115q9-3 18 0q-2 3-9 3t-9-3z" fill={BARBA} />
        <g fill={CABELO}><circle cx="74" cy="66" r="14" /><circle cx="86" cy="53" r="16" /><circle cx="104" cy="49" r="17" /><circle cx="121" cy="55" r="15" /><circle cx="131" cy="69" r="12" /><circle cx="92" cy="40" r="7" /><circle cx="114" cy="37" r="6" /><circle cx="83" cy="65" r="10" /><circle cx="118" cy="64" r="10" /></g>
        <path d="M99 57c-9 6-12 15-7 23c0-8 5-13 12-16z" fill={CABELO} /><path d="M109 58c6 4 9 10 7 17c-2-6-6-9-11-11z" fill={CABELO2} />
        <rect x={79 + olhar} y="84" width="16" height="4.5" rx="2.25" fill={CABELO2} />
        <rect x={105 + olhar} y="83" width="16" height="4.5" rx="2.25" fill={CABELO2} transform="rotate(-4 113 85)" />
        {dorme
          ? <path d="M83 99q5 4 10 0M108 99q5 4 10 0" stroke={TRACO} strokeWidth="2.4" fill="none" strokeLinecap="round" />
          : <g className="jt-olho"><circle cx={88 + olhar} cy="98" r="3.6" fill={TRACO} /><circle cx={113 + olhar} cy="98" r="3.6" fill={TRACO} /></g>}
        <g stroke={TRACO} strokeWidth="2.3" fill="rgba(255,255,255,.16)"><circle cx="88" cy="98" r="10.5" /><circle cx="113" cy="98" r="10.5" /></g>
        <path d="M98.5 97q2-3 4 0M77.5 96 70 94M123.5 96 130 94" stroke={TRACO} strokeWidth="2.3" fill="none" strokeLinecap="round" />
        <ellipse cx="79" cy="113" rx="6.5" ry="4" fill="#EE7F6C" opacity=".55" /><ellipse cx="122" cy="113" rx="6.5" ry="4" fill="#EE7F6C" opacity=".55" />
        <path d={`M${101 + olhar} 101l-3 9h5`} stroke={TRACO} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d={dorme ? "M96 122h9" : "M95 121q7 3 13-3"} stroke={TRACO} strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>
      {mao && (
        <g>
          <path d="M146 214L146 178" stroke={MARINHO} strokeWidth="20" strokeLinecap="round" />
          <rect x="135" y="168" width="22" height="9" rx="4.5" fill={CREME} />
          <path d="M146 170L146 156" stroke={PELE} strokeWidth="15" strokeLinecap="round" />
          <Cafe x={146} y={146} s={1.1} />
          <rect x="138" y="148" width="17" height="9" rx="4.5" fill={PELE} />
        </g>
      )}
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
      <Cafe x={204} y={100} s={0.6} />
      {estado === "voce"
        ? <g className="jt-aceno"><path d="M128 104q14-16 12-40" stroke={MARINHO} strokeWidth="13" fill="none" strokeLinecap="round" /><circle cx="140" cy="60" r="8" fill={PELE} /></g>
        : <g className={estado === "editando" ? "jt-mao" : ""}><path d="M124 106q18 4 34-7" stroke={MARINHO} strokeWidth="13" fill="none" strokeLinecap="round" /><path d="M146 104.5l3-1.4" stroke={CREME} strokeWidth="13" strokeLinecap="round" /><path d="M150 102.5q4-2 8-4" stroke={PELE} strokeWidth="10" fill="none" strokeLinecap="round" /><circle cx="160" cy="97" r="7" fill={PELE} /></g>}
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
      <g clipPath={`url(#r${id})`} transform="translate(0 8)"><Busto dorme={fora} mao /></g>
    </svg>
  );
}
