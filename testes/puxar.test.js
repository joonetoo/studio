import { describe, expect, it } from "vitest";
import { PUXAR_LIMITE, PUXAR_MAX, puxadoDe, soltouParaAtualizar } from "../src/demandas/puxar.js";

describe("puxar para atualizar (Demandas do celular)", () => {
  it("subir o dedo não puxa", () => { expect(puxadoDe(-40)).toBe(0); expect(puxadoDe(0)).toBe(0); });
  it("a faixa anda metade do dedo e para no máximo", () => {
    expect(puxadoDe(60)).toBe(30);
    expect(puxadoDe(1000)).toBe(PUXAR_MAX);
  });
  it("só atualiza depois do limite", () => {
    expect(soltouParaAtualizar(puxadoDe(PUXAR_LIMITE * 2 - 2))).toBe(false);
    expect(soltouParaAtualizar(puxadoDe(PUXAR_LIMITE * 2))).toBe(true);
  });
});
