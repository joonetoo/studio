// Puxar para recarregar no celular = o puxar NATIVO do Chrome (o círculo azul, igual ao do Oink; pedido de 11/12/2026).
// Este componente não desenha bolinha nem recarrega por conta própria quando está tudo livre: o Chrome faz isso.
// Ele (1) desliga o puxar nativo enquanto há algo pela metade (classe "sem-puxar" no <html>, conferida a cada 300 ms
// e no instante em que o dedo encosta, inclusive dentro do quadro do Ritmo); (2) se o Joel puxa com o puxar desligado
// por uma trava, avisa o motivo, ou espera gravar (até 4 s) e recarrega; (3) último cinto: com trava firme, o Chrome
// pergunta antes de sair da página (beforeunload).
import { useEffect, useRef, useState } from "react";
import { LUGARES_SEM_PUXAR, decidir, direcaoDoGesto, noTopo, puxadoDe, puxarDesligado, soltouParaRecarregar, telaSemPuxar, travasAgora, travasDoRitmo } from "./recarregar.js";

const ESPERA_MS = 4000;
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

export default function PuxarApp({ ligado, quadroRitmo }) {
  const [aviso, setAviso] = useState(null); // { texto, erro }
  const gesto = useRef(null);
  const ocupado = useRef(false);
  const tempoAviso = useRef(null);

  useEffect(() => {
    if (!ligado) return undefined;
    const html = document.documentElement;
    html.classList.add("puxar-nativo");
    const avisar = (texto, erro = false, ms = 0) => {
      clearTimeout(tempoAviso.current); setAviso({ texto, erro });
      if (ms) tempoAviso.current = setTimeout(() => setAviso(null), ms);
    };
    const docDoRitmo = () => { try { return quadroRitmo.current?.contentDocument ?? null; } catch { return null; } };
    const travasJuntas = () => [...travasAgora(), ...travasDoRitmo(docDoRitmo())];
    const conferir = () => {
      const deslig = puxarDesligado(travasJuntas(), telaSemPuxar(document));
      html.classList.toggle("sem-puxar", deslig || ocupado.current);
      return deslig;
    };
    conferir();
    const relogio = setInterval(conferir, 300);

    const tentar = async () => {
      if (ocupado.current) return;
      let d = decidir(travasJuntas());
      if (d.acao === "pode") return; // livre: quem recarrega é o Chrome
      ocupado.current = true;
      if (d.acao === "esperar") {
        avisar(`Esperando gravar: ${d.motivos.join(", ")}…`);
        const ate = Date.now() + ESPERA_MS;
        while (d.acao === "esperar" && Date.now() < ate) { await dormir(250); d = decidir(travasJuntas()); }
        if (d.acao === "pode") { avisar("Recarregando…"); window.location.reload(); return; }
      }
      ocupado.current = false;
      avisar(`Não recarreguei: ${d.motivos.join("; ")}. ${d.acao === "esperar" ? "Puxe de novo daqui a pouco." : "Termine isso e puxe de novo."}`, true, 7000);
    };
    // o gesto só serve para dar o aviso quando o puxar nativo está desligado por uma trava
    const comeco = (doc) => (e) => {
      gesto.current = null;
      conferir(); // a classe já certa antes de o dedo andar
      if (ocupado.current || e.touches.length !== 1 || telaSemPuxar(document)) return;
      const alvo = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
      if (!alvo || alvo.closest(LUGARES_SEM_PUXAR) || !noTopo(alvo, doc)) return;
      const t = e.touches[0];
      gesto.current = { x: t.clientX, y: t.clientY, alvo, doc, dir: "indeciso", dy: 0 };
    };
    const mexeu = (e) => {
      const g = gesto.current;
      if (!g) return;
      if (e.touches.length !== 1) { gesto.current = null; return; }
      const t = e.touches[0], dx = t.clientX - g.x, dy = t.clientY - g.y;
      if (g.dir === "indeciso") { g.dir = direcaoDoGesto(dx, dy); if (g.dir === "outro") { gesto.current = null; return; } if (g.dir === "indeciso") return; }
      if (!noTopo(g.alvo, g.doc)) { gesto.current = null; return; } // a lista andou: era rolagem
      g.dy = dy;
    };
    const soltou = () => { const g = gesto.current; gesto.current = null; if (g && soltouParaRecarregar(puxadoDe(g.dy))) tentar(); };
    const parar = () => { gesto.current = null; };
    const ligados = [];
    const ligar = (doc) => {
      const op = { passive: true, capture: true };
      const ini = comeco(doc);
      doc.addEventListener("touchstart", ini, op); doc.addEventListener("touchmove", mexeu, op);
      doc.addEventListener("touchend", soltou, op); doc.addEventListener("touchcancel", parar, op);
      return () => { doc.removeEventListener("touchstart", ini, op); doc.removeEventListener("touchmove", mexeu, op); doc.removeEventListener("touchend", soltou, op); doc.removeEventListener("touchcancel", parar, op); };
    };
    ligados.push(ligar(document));
    // o quadro do Ritmo abre depois e pode recarregar sozinho: liga no documento dele quando aparecer ou mudar
    let docRitmo = null, tirarRitmo = null;
    const vigia = setInterval(() => {
      const doc = docDoRitmo();
      if (doc === docRitmo) return;
      tirarRitmo?.(); tirarRitmo = null; docRitmo = doc;
      if (doc) tirarRitmo = ligar(doc);
    }, 1500);
    // último cinto: se mesmo assim a página for sair com algo firme pela metade, o Chrome pergunta antes
    const antesDeSair = (e) => { if (decidir(travasJuntas()).acao === "nao") { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", antesDeSair);
    return () => {
      clearInterval(relogio); clearInterval(vigia); tirarRitmo?.(); ligados.forEach((t) => t());
      clearTimeout(tempoAviso.current); window.removeEventListener("beforeunload", antesDeSair);
      html.classList.remove("puxar-nativo", "sem-puxar");
    };
  }, [ligado, quadroRitmo]);

  if (!ligado || !aviso) return null;
  return (
    <div className="puxar-app" aria-live="polite">
      <p className={`puxar-aviso${aviso.erro ? " erro" : ""}`} role={aviso.erro ? "alert" : "status"}>{aviso.texto}</p>
    </div>
  );
}
