import { describe, expect, it } from "vitest";
import { PUXAR_LIMITE, PUXAR_MAX, decidir, direcaoDoGesto, puxadoDe, soltouParaRecarregar, travar, travasAgora } from "../src/recarregar.js";

describe("puxar para recarregar o app", () => {
  it("subir o dedo não puxa; a faixa anda metade do dedo, até o máximo", () => {
    expect(puxadoDe(-40)).toBe(0);
    expect(puxadoDe(60)).toBe(30);
    expect(puxadoDe(5000)).toBe(PUXAR_MAX);
  });
  it("só recarrega depois do limite", () => {
    expect(soltouParaRecarregar(puxadoDe(PUXAR_LIMITE * 2 - 2))).toBe(false);
    expect(soltouParaRecarregar(puxadoDe(PUXAR_LIMITE * 2))).toBe(true);
  });
  it("o primeiro movimento decide: de lado ou para cima não vira puxar", () => {
    expect(direcaoDoGesto(2, 3)).toBe("indeciso");
    expect(direcaoDoGesto(0, 20)).toBe("baixo");
    expect(direcaoDoGesto(30, 20)).toBe("outro");
    expect(direcaoDoGesto(0, -20)).toBe("outro");
  });
  it("trava firme não recarrega; só gravando espera; nada pela metade pode", () => {
    expect(decidir([])).toEqual({ acao: "pode", motivos: [] });
    expect(decidir([{ motivo: "gravando", espera: true }]).acao).toBe("esperar");
    const d = decidir([{ motivo: "gravando", espera: true }, { motivo: "contagem", espera: false }]);
    expect(d).toEqual({ acao: "nao", motivos: ["contagem"] });
  });
  it("a trava sai quando quem travou solta", () => {
    const antes = travasAgora().length;
    const soltar = travar("teste");
    expect(travasAgora().length).toBe(antes + 1);
    soltar();
    expect(travasAgora().length).toBe(antes);
  });
});
