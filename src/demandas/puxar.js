// Puxar para atualizar (celular, Demandas; pedido do Joel no quadro do Studio novo, 11/12/2026).
// A página do app não rola (cada aba tem a sua lista), e o puxar do próprio Chrome fica desligado
// (html { overscroll-behavior: none }: puxar não recarrega o app). Por isso o puxar é nosso: com a lista
// no topo, arrastar para baixo mostra a seta; soltando depois do limite, lê os quadros de novo.
import { useRef, useState } from "react";

export const PUXAR_LIMITE = 64; // px já com a resistência
export const PUXAR_MAX = 96;
// o dedo anda o dobro do que a faixa cresce (resistência), até o máximo
export const puxadoDe = (dy) => (dy > 0 ? Math.min(PUXAR_MAX, dy * 0.5) : 0);
export const soltouParaAtualizar = (puxado) => puxado >= PUXAR_LIMITE;

export function usePuxar(aoAtualizar, ligado = true) {
  const inicio = useRef(null);
  const atual = useRef(0);
  const [puxado, setPuxado] = useState(0);
  const mudar = (p) => { atual.current = p; setPuxado(p); };
  const parar = () => { inicio.current = null; mudar(0); };
  if (!ligado) return { props: {}, puxado: 0, pronto: false };
  const props = {
    onTouchStart: (e) => {
      inicio.current = e.touches.length === 1 && e.currentTarget.scrollTop <= 0 ? e.touches[0].clientY : null;
    },
    onTouchMove: (e) => {
      if (inicio.current == null) return;
      if (e.touches.length !== 1 || e.currentTarget.scrollTop > 0) { parar(); return; }
      mudar(puxadoDe(e.touches[0].clientY - inicio.current));
    },
    onTouchEnd: () => {
      const p = atual.current;
      parar();
      if (soltouParaAtualizar(p)) aoAtualizar();
    },
    onTouchCancel: parar,
  };
  return { props, puxado, pronto: soltouParaAtualizar(puxado) };
}
