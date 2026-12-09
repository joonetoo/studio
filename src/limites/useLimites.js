import { useEffect, useState } from "react";
import { lerCarimbos, lerLinha } from "../demandas/nuvem.js";
import { juntarValor } from "./logica.js";

// Limites do Claude: lê a linha que a ponte do Mac publica. Só leitura (o app nunca grava nela).
// Pergunta só o carimbo a cada 30 s e lê a linha quando ele muda; o último valor fica guardado no aparelho.
// C19 (06/12/2026): UM relógio para o app todo. No celular a bolinha aparece em três lugares (topo de Demandas, de
// Revisar e tela do Jota), e cada uma tinha o próprio relógio (6 perguntas por minuto em vez de 2).
export const LINHA_LIMITES = "studio-limites-v1";
const CACHE = "studio-limites";
const lerLocal = () => { try { const v = localStorage.getItem(CACHE); return v ? JSON.parse(v) : null; } catch { return null; } };
const guardarLocal = (v) => { try { localStorage.setItem(CACHE, JSON.stringify(v)); } catch { /* fica só na memória */ } };

// o estado compartilhado: { dado: {valor, carimbo}, agora }; quem usa se inscreve, o relógio liga com o primeiro e
// desliga com o último
let estado = { dado: lerLocal(), agora: new Date() };
const ouvintes = new Set();
let andando = false;
let relogio = null;
const avisar = () => { for (const f of ouvintes) f(estado); };

export async function atualizarLimites() {
  if (andando) return;
  andando = true;
  try {
    const c = (await lerCarimbos([LINHA_LIMITES]))[LINHA_LIMITES];
    if (c && c !== estado.dado?.carimbo) {
      const l = await lerLinha(LINHA_LIMITES);
      if (l.ok && l.valor) { const novo = { valor: juntarValor(estado.dado?.valor, l.valor), carimbo: l.carimbo }; guardarLocal(novo); estado = { ...estado, dado: novo }; }
    }
  } catch { /* sem conexão: fica o que já tinha, e a tela mostra a hora da última leitura */ }
  finally { andando = false; estado = { ...estado, agora: new Date() }; avisar(); }
}
const vis = () => { if (document.visibilityState === "visible") atualizarLimites(); };
function ligar() {
  atualizarLimites();
  relogio = setInterval(() => { if (document.visibilityState === "visible") atualizarLimites(); }, 30000);
  document.addEventListener("visibilitychange", vis);
}
function desligar() {
  clearInterval(relogio); relogio = null;
  document.removeEventListener("visibilitychange", vis);
}

export function useLimites() {
  const [e, setE] = useState(estado);
  useEffect(() => {
    ouvintes.add(setE);
    setE(estado);
    if (ouvintes.size === 1) ligar();
    return () => { ouvintes.delete(setE); if (!ouvintes.size) desligar(); };
  }, []);
  return { valor: e.dado?.valor ?? null, agora: e.agora, atualizar: atualizarLimites };
}
