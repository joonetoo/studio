// O Jota desenhado (escolha do Joel, 04/12/2026): B, "na ilha de edição", no topo da coluna; A, "de frente, de fone",
// nos lugares pequenos. O mesmo personagem. O selinho de barrinhas se mexe só enquanto ele trabalha.
import { useId } from "react";

function Selo({ x, y, vivo }) {
  return (
    <g transform={`translate(${x} ${y})`} className={`jt-selo${vivo ? " vivo" : ""}`}>
      <circle r="15" fill="var(--bg)" /><circle r="12.5" fill="var(--gold)" />
      <rect className="b1" x="-7" y="-4" width="3.4" height="8" rx="1.7" fill="#221A08" />
      <rect className="b2" x="-1.7" y="-6" width="3.4" height="12" rx="1.7" fill="#221A08" />
      <rect className="b3" x="3.6" y="-3" width="3.4" height="6" rx="1.7" fill="#221A08" />
    </g>
  );
}

export function AvatarIlha({ tam = 76, vivo = false }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className={`jt-av${vivo ? " vivo" : ""}`} viewBox="0 0 120 120" width={tam} height={tam} aria-hidden="true">
      <defs><clipPath id={`c${id}`}><circle cx="60" cy="60" r="58" /></clipPath></defs>
      <circle cx="60" cy="60" r="58" fill="#2F3B26" />
      <g clipPath={`url(#c${id})`}>
        <rect x="0" y="92" width="120" height="30" fill="#1D2219" />
        <rect x="56" y="44" width="54" height="38" rx="5" fill="#171B14" stroke="#A4BD82" strokeWidth="2" />
        <rect x="80" y="82" width="6" height="10" fill="#A4BD82" /><rect x="70" y="90" width="26" height="4" rx="2" fill="#A4BD82" />
        <rect x="62" y="51" width="24" height="14" rx="2" fill="#35301F" /><path d="M71 54v8l7-4z" fill="#D9AE55" />
        <rect x="90" y="51" width="14" height="3" rx="1.5" fill="#5d6a4c" /><rect x="90" y="57" width="10" height="3" rx="1.5" fill="#5d6a4c" />
        <rect className="jt-clipe" x="62" y="69" width="20" height="3.5" rx="1.7" fill="#D9AE55" />
        <rect x="62" y="75" width="14" height="3.5" rx="1.7" fill="#A4BD82" /><rect x="78" y="75" width="16" height="3.5" rx="1.7" fill="#9C9EE0" />
        <path d="M2 124c0-22 12-32 28-32s26 9 28 24z" fill="#A4BD82" />
        <rect x="24" y="78" width="13" height="16" rx="6" fill="#D9B58C" />
        <ellipse cx="31" cy="64" rx="17" ry="19" fill="#EBCBA4" />
        <path d="M13 64c-2-16 7-25 18-25s21 8 17 23c-3-8-9-12-18-12s-14 5-17 14z" fill="#3B2B1B" />
        <circle cx="37" cy="66" r="2.2" fill="#1b1a14" /><path d="M34 74q4 3 8 0" fill="none" stroke="#1b1a14" strokeWidth="2" strokeLinecap="round" />
        <path d="M13 66a19 19 0 0 1 37-4" fill="none" stroke="#D9AE55" strokeWidth="4" strokeLinecap="round" /><rect x="9" y="60" width="9" height="15" rx="4.5" fill="#D9AE55" />
        <path className="jt-mao" d="M44 98l16-4" stroke="#EBCBA4" strokeWidth="7" strokeLinecap="round" />
      </g>
      {vivo && <Selo x={88} y={90} vivo />}
    </svg>
  );
}

export function AvatarRosto({ tam = 36 }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg className="jt-av" viewBox="0 0 120 120" width={tam} height={tam} aria-hidden="true">
      <defs><clipPath id={`r${id}`}><circle cx="60" cy="60" r="58" /></clipPath></defs>
      <circle cx="60" cy="60" r="58" fill="#2F3B26" />
      <g clipPath={`url(#r${id})`}>
        <path d="M18 124c0-24 18-36 42-36s42 12 42 36z" fill="#A4BD82" />
        <rect x="51" y="72" width="18" height="20" rx="8" fill="#D9B58C" />
        <ellipse cx="60" cy="55" rx="23" ry="25" fill="#EBCBA4" />
        <path d="M36 56c-4-21 9-33 24-33s28 11 24 33c-3-10-9-17-24-17s-21 7-24 17z" fill="#3B2B1B" />
        <circle cx="51.5" cy="58" r="2.6" fill="#1b1a14" /><circle cx="68.5" cy="58" r="2.6" fill="#1b1a14" />
        <path d="M52 68q8 6.5 16 0" fill="none" stroke="#1b1a14" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M34 58a26 26 0 0 1 52 0" fill="none" stroke="#D9AE55" strokeWidth="4.5" strokeLinecap="round" />
        <rect x="28" y="50" width="11" height="19" rx="5.5" fill="#D9AE55" /><rect x="81" y="50" width="11" height="19" rx="5.5" fill="#D9AE55" />
      </g>
    </svg>
  );
}
