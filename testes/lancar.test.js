// O efeito que lança sozinho no Ritmo o vídeo aprovado (revisao/useLancar.js), testado com um Ritmo de mentira
// (auditoria C31, 06/12/2026). A casca só PEDE; aqui o "Ritmo" só anota os pedidos. Confere: não pede sem a lista lida
// agora, sem o Ritmo pronto ou com versão velha do app; não pede de novo o que já está no livro ou foi recusado; um
// pedido por vez; e o vídeo que chega no meio de outro lançamento não fica parado (achado da revisão do C24).
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { useLancarNoRitmo } from "../src/revisao/useLancar.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const aprovado = (slug, extra = {}) => ({ slug, cliente: "Lívia Prates", video: "353 · jan S02 · Título (Wide)", comp: "x", travado: true,
  aprovado: "2026-12-05T15:00:00.000Z", notas: 0, conferir: null, emoji: "✅", titulo: `✅ WIDE · Lívia Prates (jan S0${slug.length % 9})`,
  desde: "2026-12-05T15:00:00.000Z", criado: "2026-12-03T10:00:00Z", ...extra });

// um Ritmo de mentira: responde quando o teste mandar (resposta.resolver) ou na hora
function ritmoFalso() {
  const pedidos = [];
  let pendentes = [];
  const pedir = vi.fn((tipo, dados) => new Promise((ok) => { pedidos.push({ tipo, dados }); pendentes.push(ok); }));
  return {
    pedidos, pedir,
    async responder(res) { const ok = pendentes.shift(); await act(async () => { ok(res); await Promise.resolve(); }); },
    emVoo: () => pendentes.length,
  };
}

let raiz, div;
let ultimo = null;
function Sonda(p) { ultimo = new Map(useLancarNoRitmo(p).current); return null; }
async function montar(props) { await act(async () => { raiz.render(React.createElement(Sonda, props)); }); }

describe("lança sozinho no Ritmo (useLancarNoRitmo)", () => {
  beforeEach(() => { div = document.createElement("div"); raiz = createRoot(div); });
  afterEach(() => { act(() => raiz.unmount()); });

  const base = (rf, extra = {}) => ({
    r: { ok: true, lista: { videos: [aprovado("a1")] } },
    av: { ok: true, itens: [] },
    ritmo: { livro: {}, pronto: true, pedir: rf.pedir },
    ritmoAberto: true, setRitmoAberto: vi.fn(), versaoConferida: true, versaoNova: false,
    ...extra,
  });

  it("vídeo aprovado e fora do livro: pede UM lançamento ao Ritmo", async () => {
    const rf = ritmoFalso();
    await montar(base(rf));
    expect(rf.pedidos).toHaveLength(1);
    expect(rf.pedidos[0].tipo).toBe("lancar");
    expect(rf.pedidos[0].dados.pedidos.map((p) => p.chave)).toEqual(["a1"]);
    expect(rf.pedidos[0].dados.forcar).toBeUndefined();
  });

  it("não pede nada: lista guardada (não lida agora), versão velha do app, Ritmo não pronto, ou já no livro", async () => {
    for (const extra of [
      { r: { ok: null, lista: { videos: [aprovado("a1")] } } },
      { versaoConferida: false },
      { versaoNova: true },
      { ritmo: { livro: {}, pronto: false } },
      { ritmo: { livro: null, pronto: true } },
      { ritmo: { livro: { a1: { cliente: "wide" } }, pronto: true } },
    ]) {
      const rf = ritmoFalso();
      const p = base(rf, extra);
      if (extra.ritmo) p.ritmo = { ...extra.ritmo, pedir: rf.pedir };
      await montar(p);
      expect(rf.pedidos, JSON.stringify(extra)).toHaveLength(0);
      act(() => raiz.unmount()); div = document.createElement("div"); raiz = createRoot(div);
    }
  });

  it("Ritmo fechado: acorda o Ritmo em vez de pedir", async () => {
    const rf = ritmoFalso();
    const p = base(rf, { ritmoAberto: false });
    await montar(p);
    expect(p.setRitmoAberto).toHaveBeenCalledWith(true);
    expect(rf.pedidos).toHaveLength(0);
  });

  it("recusado pelo Ritmo: não insiste na mesma abertura", async () => {
    const rf = ritmoFalso();
    const p = base(rf);
    await montar(p);
    await rf.responder({ ok: true, falhas: [{ chave: "a1", motivo: "já lançado à mão" }] });
    // a lista é relida (objeto novo) e o livro não mudou: não pede de novo
    await montar({ ...p, r: { ok: true, lista: { videos: [aprovado("a1")] } } });
    expect(rf.pedidos).toHaveLength(1);
  });

  it("um pedido por vez; o vídeo que chega no meio sai assim que o primeiro termina (mesmo com o primeiro recusado)", async () => {
    const rf = ritmoFalso();
    const p = base(rf);
    await montar(p);
    expect(rf.emVoo()).toBe(1);
    // chega o B aprovado enquanto o A está sendo lançado
    await montar({ ...p, r: { ok: true, lista: { videos: [aprovado("a1"), aprovado("b22")] } } });
    expect(rf.pedidos).toHaveLength(1); // não atravessa o que está a caminho
    // o A volta recusado: o livro não muda (antes do conserto, o B ficava parado aqui)
    await rf.responder({ ok: true, falhas: [{ chave: "a1", motivo: "cliente fora do cadastro" }] });
    expect(rf.pedidos).toHaveLength(2);
    expect(rf.pedidos[1].dados.pedidos.map((x) => x.chave)).toEqual(["b22"]);
  });

  it("a recusa redesenha a tela na hora (\"Não lancei: …\" não espera o relógio de 1 min)", async () => {
    const rf = ritmoFalso();
    await montar(base(rf));
    expect(ultimo.size).toBe(0);
    await rf.responder({ ok: true, falhas: [{ chave: "a1", motivo: "cliente fora do cadastro" }] });
    expect(ultimo.get("a1")).toBe("cliente fora do cadastro");
  });

  it("Ritmo não conseguiu conferir a nuvem (ok: false): tenta de novo depois de 20 s, não na hora", async () => {
    vi.useFakeTimers();
    try {
      const rf = ritmoFalso();
      await montar(base(rf));
      await rf.responder({ ok: false, motivo: "não conferiu a nuvem" });
      expect(rf.pedidos).toHaveLength(1);
      await act(async () => { vi.advanceTimersByTime(19000); });
      expect(rf.pedidos).toHaveLength(1);
      await act(async () => { vi.advanceTimersByTime(1500); });
      expect(rf.pedidos).toHaveLength(2);
    } finally { vi.useRealTimers(); }
  });

  it("avulso só lança com os avulsos lidos agora", async () => {
    const rf = ritmoFalso();
    const avulso = aprovado("avulso-rafa", { titulo: "✅ AVULSO · Rafaela (reels) · av-k3x9ab", video: "370 · Rafaela" });
    const itens = [{ id: "av-k3x9ab", criado: "2026-12-05T10:00:00.000Z", origem: "WhatsApp", cliente: "Rafaela", valor: 150, oque: "reels", material: "", prazo: "", concluido: false }];
    await montar(base(rf, { r: { ok: true, lista: { videos: [avulso] } }, av: { ok: null, itens } }));
    expect(rf.pedidos).toHaveLength(0);
    act(() => raiz.unmount()); div = document.createElement("div"); raiz = createRoot(div);
    await montar(base(rf, { r: { ok: true, lista: { videos: [avulso] } }, av: { ok: true, itens } }));
    expect(rf.pedidos).toHaveLength(1);
    expect(rf.pedidos[0].dados.pedidos[0]).toMatchObject({ cliente: "avulso", valor: 150 });
  });
});
