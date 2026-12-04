// A regra mais importante do pedido: entra na fila da nuvem uma vez só, sem apagar nada de quem chegou antes.
// Roda contra a nuvem de mentira (a mesma do servidor de teste), que guarda tudo no "aparelho" do teste.
import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("../src/supa.js", () => import("../src/dev/supaFalso.js"));
import { acrescentarPedido, lerLinha, LINHA_PEDIDOS } from "../src/demandas/nuvem.js";

const pedido = (n) => ({ id: `p${1796370000000 + n}`, criado: new Date(Date.UTC(2026, 11, 4, 8, n)).toISOString(), cards: [{ id: `trello:c${n}` }], fala: `pedido ${n}`, texto: `texto ${n}` });
const naNuvem = async () => (await lerLinha(LINHA_PEDIDOS)).valor?.pedidos.map((p) => p.id) ?? null;

describe("fila de pedidos na nuvem", () => {
  beforeEach(() => { localStorage.clear(); window.__falhar = false; });

  it("linha que não existe é 'vazio de verdade', não falha", async () => {
    expect(await lerLinha(LINHA_PEDIDOS)).toMatchObject({ ok: true, valor: null });
  });
  it("o primeiro pedido cria a fila; o segundo entra atrás, sem apagar o primeiro", async () => {
    await acrescentarPedido(pedido(1));
    await acrescentarPedido(pedido(2));
    expect(await naNuvem()).toEqual([pedido(1).id, pedido(2).id]);
  });
  it("o mesmo pedido mandado de novo (resposta perdida, reenvio automático) não entra duas vezes", async () => {
    await acrescentarPedido(pedido(1));
    await acrescentarPedido(pedido(1));
    await acrescentarPedido(pedido(2));
    await acrescentarPedido(pedido(1));
    expect(await naNuvem()).toEqual([pedido(1).id, pedido(2).id]);
  });
  it("sem conexão: a leitura diz que FALHOU (nunca 'vazio') e o envio avisa o erro sem gravar nada", async () => {
    await acrescentarPedido(pedido(1));
    window.__falhar = true;
    expect((await lerLinha(LINHA_PEDIDOS)).ok).toBe(false);
    await expect(acrescentarPedido(pedido(2))).rejects.toThrow();
    window.__falhar = false;
    expect(await naNuvem()).toEqual([pedido(1).id]);
  }, 15000);
  it("fila num formato estranho: recusa gravar por cima", async () => {
    localStorage.setItem("falsa-app_data", JSON.stringify({ [LINHA_PEDIDOS]: { data: { pedidos: "quebrado" }, updated_at: "2026-12-04T08:00:00.000Z" } }));
    await expect(acrescentarPedido(pedido(3))).rejects.toThrow(/formato estranho/);
    expect(JSON.parse(localStorage.getItem("falsa-app_data"))[LINHA_PEDIDOS].data.pedidos).toBe("quebrado");
  });
  it("outro aparelho gravou no meio: lê de novo e os dois pedidos ficam", async () => {
    await acrescentarPedido(pedido(1));
    // o "celular" grava um pedido direto na nuvem logo depois de o "Mac" ter lido a fila
    const original = Storage.prototype.getItem;
    let leituras = 0;
    const espia = vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (k) {
      const v = original.call(this, k);
      if (k === "falsa-app_data" && ++leituras === 2) {
        const b = JSON.parse(v);
        b[LINHA_PEDIDOS] = { data: { versao: 1, pedidos: [...b[LINHA_PEDIDOS].data.pedidos, pedido(9)] }, updated_at: "2026-12-04T09:09:09.000Z" };
        localStorage.setItem("falsa-app_data", JSON.stringify(b));
      }
      return v;
    });
    await acrescentarPedido(pedido(2));
    espia.mockRestore();
    const ids = await naNuvem();
    expect(ids).toContain(pedido(1).id);
    expect(ids).toContain(pedido(9).id);
    expect(ids).toContain(pedido(2).id);
    expect(ids.length).toBe(3);
  });
});
