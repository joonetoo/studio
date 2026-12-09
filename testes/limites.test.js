import { describe, it, expect } from "vitest";
import { corDe, quando, lidoEm, montarLimites, VELHO_MS, juntarValor, atualizadoHa } from "../src/limites/logica.js";

const agora = new Date(2026, 11, 5, 4, 12); // sáb 05/12/2026 4h12 (hora do aparelho)
const iso = (d) => d.toISOString();
const mais = (min) => iso(new Date(agora.getTime() + min * 60000));
const base = { versao: 1, sessao: 42, sessaoRenova: mais(298), semana: 14, semanaRenova: iso(new Date(2026, 11, 9, 7, 0)),
  limitesLidoEm: mais(-1), contexto: 31, tokens: 124024, janela: 400000, contextoLidoEm: mais(-1) };

describe("limites do Claude", () => {
  it("cores nas faixas combinadas (verde < 65, amarelo < 85, vermelho)", () => {
    expect([0, 64, 65, 84, 85, 100].map(corDe)).toEqual(["verde", "verde", "amarelo", "amarelo", "vermelho", "vermelho"]);
  });

  it("hora da renovação: hoje, amanhã ou dia da semana", () => {
    expect(quando(mais(298), agora)).toBe("às 9h10");
    expect(quando(iso(new Date(2026, 11, 6, 7, 0)), agora)).toBe("amanhã 7h00");
    expect(quando(iso(new Date(2026, 11, 9, 7, 0)), agora)).toBe("qua 7h00");
    expect(quando("lixo", agora)).toBe(null);
  });

  it("hora da última leitura", () => {
    expect(lidoEm(mais(-2), agora)).toBe("lido às 4h10");
    expect(lidoEm(iso(new Date(2026, 11, 4, 22, 40)), agora)).toBe("lido ontem às 22h40");
    expect(lidoEm(iso(new Date(2026, 11, 2, 9, 0)), agora)).toBe("lido em 02/12 às 9h00");
  });

  it("folgado: três barras na ordem, com detalhe", () => {
    const m = montarLimites(base, agora);
    expect(m.barras.map((b) => [b.id, b.pct, b.cor])).toEqual([["contexto", 31, "verde"], ["sessao", 42, "verde"], ["semana", 14, "verde"]]);
    expect(m.barras[0].info).toBe("124 mil de 400 mil");
    expect(m.barras[1].info).toBe("renova às 9h10");
    expect(m.barras[2].info).toBe("renova qua 7h00");
    expect(m.maior.id).toBe("sessao");
    expect(m.velho).toBe(false);
    expect(m.estourado).toBe(null);
    expect(m.lido).toBe("lido às 4h11");
  });

  it("estourado: sessão a 100% diz até quando para", () => {
    const m = montarLimites({ ...base, sessao: 100, contexto: 93 }, agora);
    expect(m.barras[1].info).toBe("parado até 9h10");
    expect(m.estourado.id).toBe("sessao");
    expect(m.barras[0].info).toBe("o Jota vai resumir a conversa logo");
    expect(m.maior.pct).toBe(100);
  });

  it("sem dado recente: marca velho e guarda a hora da última leitura", () => {
    const velha = iso(new Date(agora.getTime() - VELHO_MS - 1000));
    const m = montarLimites({ ...base, limitesLidoEm: velha, contextoLidoEm: velha }, agora);
    expect(m.velho).toBe(true);
    expect(m.lido).toMatch(/^lido às /);
  });

  it("só o contexto velho (conversa do Jota fechada): a barra dele avisa a hora", () => {
    const m = montarLimites({ ...base, contextoLidoEm: iso(new Date(2026, 11, 4, 22, 40)) }, agora);
    expect(m.velho).toBe(false);
    expect(m.barras[0].velho).toBe(true);
    expect(m.barras[0].nota).toBe("lido ontem às 22h40");
  });

  it("sem linha ou com lixo: nada inventado", () => {
    expect(montarLimites(null, agora).nada).toBe(true);
    const m = montarLimites({ sessao: "x", semana: null, contexto: undefined }, agora);
    expect(m.nada).toBe(true);
    expect(m.velho).toBe(true);
  });
});

// (09/12/2026) "às vezes some a semana, às vezes o contexto" e "lá 19%, aqui 15%"
describe("limites: barra nunca some", () => {
  it("leitura nova sem a semana fica com a semana de antes (com a hora dela)", () => {
    const antes = { ...base, semanaLidoEm: mais(-2) };
    const novo = { ...base, semana: null, semanaRenova: null, semanaLidoEm: null, sessao: 50 };
    const v = juntarValor(antes, novo);
    expect(v.semana).toBe(14);
    expect(v.semanaLidoEm).toBe(mais(-2));
    expect(v.sessao).toBe(50);
    expect(montarLimites(v, agora).barras.map((b) => b.id)).toEqual(["contexto", "sessao", "semana"]);
  });
  it("leitura nova sem o contexto fica com o contexto de antes", () => {
    const v = juntarValor(base, { ...base, contexto: null, tokens: null, janela: null, contextoLidoEm: null });
    expect(v.contexto).toBe(31);
    expect(v.contextoLidoEm).toBe(base.contextoLidoEm);
  });
  it("sem leitura de antes, ou valor estranho, não inventa nada", () => {
    expect(juntarValor(null, base)).toEqual(base);
    expect(juntarValor(base, null)).toEqual(base);
  });
  it("número velho de uma barra só marca aquela barra", () => {
    const v = { ...base, semanaLidoEm: mais(-30), sessaoLidoEm: mais(-1) };
    const m = montarLimites(v, agora);
    expect(m.barras.find((b) => b.id === "semana").velho).toBe(true);
    expect(m.barras.find((b) => b.id === "semana").nota).toBe("lido às 3h42");
    expect(m.barras.find((b) => b.id === "sessao").velho).toBe(false);
  });
  it("cabeçalho diz há quanto tempo foi atualizado", () => {
    expect(atualizadoHa(mais(0), agora)).toBe("atualizado agora");
    expect(atualizadoHa(mais(-3), agora)).toBe("atualizado há 3 min");
    expect(atualizadoHa(mais(-90), agora)).toBe("lido às 2h42");
    expect(montarLimites(base, agora).atualizado).toBe("atualizado há 1 min");
  });
});
