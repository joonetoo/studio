// Puxar para recarregar o app inteiro no celular (regras e travas em recarregar.js). É NOSSO, não o do Chrome:
// o do Chrome (f5c55ad) não funcionou no Android do Joel, porque o Studio rola em caixas próprias e o Ritmo mora
// num quadro. A aparência imita o círculo do Chrome que ele conhece (Oink), nas cores do Studio.
// Ouve o toque na casca e dentro do quadro do Ritmo (mesmo endereço). Nunca segura a rolagem (ouvintes passivos):
// só desenha o círculo e, ao soltar depois do limite, recarrega se nada estiver pela metade.
import { useEffect, useRef, useState } from "react";
import { LUGARES_SEM_PUXAR, PUXAR_LIMITE, PUXAR_MAX, decidir, direcaoDoGesto, noTopo, puxadoDe, soltouParaRecarregar, travasAgora, travasDoRitmo } from "./recarregar.js";

const ESPERA_MS = 4000;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const VOLTA = 2 * Math.PI * 7; // o arco da seta (raio 7)

export default function PuxarApp({ ligado, quadroRitmo }) {
  const [puxado, setPuxado] = useState(0);
  const [girando, setGirando] = useState(false);
  const [aviso, setAviso] = useState(null); // { texto, erro }
  const atual = useRef(0);
  const gesto = useRef(null);
  const ocupado = useRef(false);
  const tempoAviso = useRef(null);

  useEffect(() => {
    if (!ligado) return undefined;
    const mudar = (p) => { atual.current = p; setPuxado(p); };
    const parar = () => { gesto.current = null; if (atual.current) mudar(0); };
    const avisar = (texto, erro = false, ms = 0) => {
      clearTimeout(tempoAviso.current); setAviso({ texto, erro });
      if (ms) tempoAviso.current = setTimeout(() => setAviso(null), ms);
    };
    const docDoRitmo = () => { try { return quadroRitmo.current?.contentDocument ?? null; } catch { return null; } };
    const olhar = () => decidir([...travasAgora(), ...travasDoRitmo(docDoRitmo())]);
    const tentar = async () => {
      if (ocupado.current) return;
      ocupado.current = true;
      let d = olhar();
      if (d.acao === "esperar") {
        setGirando(true);
        avisar(`Esperando gravar: ${d.motivos.join(", ")}…`);
        const ate = Date.now() + ESPERA_MS;
        while (d.acao === "esperar" && Date.now() < ate) { await dormir(250); d = olhar(); }
      }
      if (d.acao === "pode") { setGirando(true); setAviso(null); window.location.reload(); return; }
      setGirando(false);
      ocupado.current = false;
      avisar(`Não recarreguei: ${d.motivos.join("; ")}. ${d.acao === "esperar" ? "Puxe de novo daqui a pouco." : "Termine isso e puxe de novo."}`, true, 7000);
    };
    const travado = () => {
      const c = document.querySelector(".casca");
      return !c || c.classList.contains("com-teclado") || c.classList.contains("com-video");
    };
    const comeco = (doc) => (e) => {
      gesto.current = null;
      if (ocupado.current || e.touches.length !== 1 || travado()) return;
      const alvo = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
      if (!alvo || alvo.closest(LUGARES_SEM_PUXAR) || !noTopo(alvo, doc)) return;
      const t = e.touches[0];
      gesto.current = { x: t.clientX, y: t.clientY, alvo, doc, dir: "indeciso" };
    };
    const mexeu = (e) => {
      const g = gesto.current;
      if (!g) return;
      if (e.touches.length !== 1) { parar(); return; }
      const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (g.dir === "indeciso") { g.dir = direcaoDoGesto(dx, dy); if (g.dir === "outro") { parar(); return; } if (g.dir === "indeciso") return; }
      if (!noTopo(g.alvo, g.doc)) { parar(); return; } // a lista andou: era rolagem, não puxar
      mudar(puxadoDe(dy));
    };
    const soltou = () => { const p = atual.current; const valia = !!gesto.current; parar(); if (valia && soltouParaRecarregar(p)) tentar(); };
    const ligar = (doc) => {
      const op = { passive: true, capture: true };
      const ini = comeco(doc);
      doc.addEventListener("touchstart", ini, op); doc.addEventListener("touchmove", mexeu, op);
      doc.addEventListener("touchend", soltou, op); doc.addEventListener("touchcancel", parar, op);
      return () => { doc.removeEventListener("touchstart", ini, op); doc.removeEventListener("touchmove", mexeu, op); doc.removeEventListener("touchend", soltou, op); doc.removeEventListener("touchcancel", parar, op); };
    };
    const tirarCasca = ligar(document);
    // o quadro do Ritmo abre depois e pode recarregar sozinho: liga no documento dele quando aparecer ou mudar
    let docRitmo = null, tirarRitmo = null;
    const vigia = setInterval(() => {
      const doc = docDoRitmo();
      if (doc === docRitmo) return;
      tirarRitmo?.(); tirarRitmo = null; docRitmo = doc;
      if (doc) tirarRitmo = ligar(doc);
    }, 1000);
    return () => { clearInterval(vigia); tirarRitmo?.(); tirarCasca(); clearTimeout(tempoAviso.current); };
  }, [ligado, quadroRitmo]);

  if (!ligado || (!puxado && !girando && !aviso)) return null;
  const pronto = soltouParaRecarregar(puxado);
  const prog = girando ? 0.8 : Math.min(1, puxado / PUXAR_LIMITE);
  const giro = prog * 270; // a seta gira enquanto desce, como a do Chrome
  const desce = girando ? 72 : Math.min(puxado, PUXAR_MAX) - 48;
  return (
    <div className="puxar-app" aria-live="polite">
      {(puxado > 0 || girando) && (
        <div className="puxar-desce" style={{ transform: `translateY(${desce}px)`, opacity: girando ? 1 : Math.min(1, 0.25 + prog) }}>
          <span className={`puxar-bola${pronto || girando ? " pronto" : ""}`}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" className={girando ? "puxar-gira" : ""} style={girando ? undefined : { transform: `rotate(${giro}deg)` }}>
              <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"
                strokeDasharray={`${Math.max(0.01, prog * 0.8 * VOLTA)} ${VOLTA}`} transform="rotate(-90 12 12)" />
              {prog > 0.2 && <path d="M12 1.6 15.6 5 12 8.4Z" fill="currentColor" transform={`rotate(${prog * 0.8 * 360} 12 12)`} />}
            </svg>
          </span>
          <span className="visualmente-oculto" role="status">{girando ? "Recarregando o app" : pronto ? "Solte para recarregar o app" : "Puxe para recarregar"}</span>
        </div>
      )}
      {!puxado && aviso && <p className={`puxar-aviso${aviso.erro ? " erro" : ""}`} role={aviso.erro ? "alert" : "status"}>{aviso.texto}</p>}
    </div>
  );
}
