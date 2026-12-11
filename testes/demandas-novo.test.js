import { describe, it, expect } from "vitest";
import { nomeCurto, resumoEscolhidos } from "../src/demandas/logica.js";

// Studio novo, etapa 5: o resumo da barra "N escolhidos" (só leitura, não entra no pedido)
describe("nomeCurto", () => {
  it("primeiro nome e o pedaço curto do fim", () => {
    expect(nomeCurto("Ana Sawaris · dez S04")).toBe("Ana S04");
    expect(nomeCurto("Andressa Stefanello 4")).toBe("Andressa 4");
    expect(nomeCurto("Dra. Lívia Prates · jan S02")).toBe("Lívia S02");
    expect(nomeCurto("Juliana Prado 2")).toBe("Juliana 2");
  });
  it("sem pedaço curto fica só o primeiro nome; vazio não quebra", () => {
    expect(nomeCurto("CORTES - CLINICA SORRISO")).toBe("CORTES");
    expect(nomeCurto("")).toBe("");
    expect(nomeCurto(undefined)).toBe("");
  });
});
describe("resumoEscolhidos", () => {
  const c = (cli) => ({ cli });
  it("um, dois, três e muitos", () => {
    expect(resumoEscolhidos([])).toBe("");
    expect(resumoEscolhidos([c("Ana Sawaris · dez S04")])).toBe("Ana S04");
    expect(resumoEscolhidos([c("Ana Sawaris · dez S04"), c("Andressa Stefanello 4")])).toBe("Ana S04, depois Andressa 4");
    expect(resumoEscolhidos([c("A 1"), c("B 2"), c("C 3"), c("D 4"), c("E 5")])).toBe("A 1, B 2 e mais 3");
  });
});
