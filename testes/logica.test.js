import { describe, it, expect } from "vitest";
import { alternar, prazoInfo, textoPedido, jotaDoCard, estadoDoPedido, macAcordado } from "../src/demandas/logica.js";

const a = { id: "clickup:1", ag: "wide", cli: "Spa · dez S03", tit: "Silêncio", url: "https://app.clickup.com/t/1", prazo: "2026-12-10", pai: "clickup:0" };
const b = { id: "trello:x", ag: "wad", cli: "Cortes Clínica Sorriso", tit: "", url: "https://trello.com/c/x", prazo: null };

describe("seleção", () => {
  it("guarda a ordem dos cliques e tira no segundo clique", () => {
    let s = alternar([], b); s = alternar(s, a);
    expect(s.map((c) => c.id)).toEqual(["trello:x", "clickup:1"]);
    expect(alternar(s, b).map((c) => c.id)).toEqual(["clickup:1"]);
  });
});
describe("prazo", () => {
  it("aperta perto do dia", () => {
    expect(prazoInfo("2026-12-10", "2026-12-04")).toEqual({ texto: "até 10/12", urgente: false });
    expect(prazoInfo("2026-12-06", "2026-12-04").urgente).toBe(true);
    expect(prazoInfo("2026-12-04", "2026-12-04").texto).toBe("vence hoje");
    expect(prazoInfo("2026-12-01", "2026-12-04").texto).toBe("atrasado · 01/12");
    expect(prazoInfo(null).texto).toBe("sem prazo");
  });
});
describe("recado ao Jota", () => {
  it("leva a ordem, os links e a fala sem mudar", () => {
    const t = textoPedido({ cards: [b, a], fala: "  começa pela Sorriso ", quando: new Date(2026, 11, 4, 9, 5), aparelho: "celular" });
    expect(t).toContain("2 vídeos para editar, nesta ordem (pedido de 04/12 às 9h05, pelo celular)");
    expect(t).toContain("1. WAD · Cortes Clínica Sorriso https://trello.com/c/x");
    expect(t).toContain('2. WIDE · Spa · dez S03: "Silêncio" (prazo 10/12) https://app.clickup.com/t/1');
    expect(t).toContain("O que o Joel falou, sem mudar uma palavra:\ncomeça pela Sorriso");
  });
  it("sem fala avisa", () => {
    expect(textoPedido({ cards: [a], fala: "" })).toContain("não falou nada além da ordem");
    const semCard = textoPedido({ cards: [], fala: " a Giovana mandou um vídeo no WhatsApp, edita ", quando: new Date(2026, 11, 5, 9, 5), aparelho: "celular" });
    expect(semCard).toContain("pedido falado, sem escolher card");
    expect(semCard).toContain("sem mudar uma palavra:\na Giovana mandou um vídeo no WhatsApp, edita");
    expect(semCard).toContain("Avulso pedido direto a você");
  });
});
describe("estado do Jota e do Mac", () => {
  it("acha pelo card ou pelo card pai", () => {
    expect(jotaDoCard(a, { "clickup:0": "edit" })).toBe("edit");
    expect(jotaDoCard(a, { "clickup:1": "rev", "clickup:0": "edit" })).toBe("rev");
    expect(jotaDoCard(b, {})).toBe(null);
  });
  it("pedido e sinal do Mac", () => {
    expect(estadoDoPedido({ id: "p1" }, null).texto).toBe("esperando o Mac pegar");
    expect(estadoDoPedido({ id: "p1" }, { entregues: { p1: { caixa: "x", jota: null } } }).texto).toBe("na caixinha do Jota");
    expect(estadoDoPedido({ id: "p1" }, { entregues: { p1: { caixa: "x", jota: "y" } } }).texto).toBe("entregue ao Jota");
    expect(macAcordado({ visto: new Date(1000).toISOString() }, 1000 + 60000)).toBe(true);
    expect(macAcordado({ visto: new Date(1000).toISOString() }, 1000 + 10 * 60000)).toBe(false);
  });
});

import { pedidoTravado } from "../src/demandas/logica.js";
describe("pedido travado no caminho até o Jota", () => {
  const agora = Date.parse("2026-12-04T08:00:00Z");
  const p = (min) => ({ id: `p${min}`, criado: new Date(agora - min * 60000).toISOString() });
  it("recém-mandado ou já entregue não avisa", () => {
    expect(pedidoTravado([p(1)], { entregues: {} }, agora)).toBeNull();
    expect(pedidoTravado([p(30)], { entregues: { p30: { caixa: "x", jota: "2026-12-04T07:31:00Z" } } }, agora)).toBeNull();
    expect(pedidoTravado([], null, agora)).toBeNull();
    expect(pedidoTravado(null, null, agora)).toBeNull();
  });
  it("Mac não pegou depois de 2 minutos: avisa", () => {
    expect(pedidoTravado([p(3)], { entregues: {} }, agora)).toMatchObject({ id: "p3", onde: "mac" });
    expect(pedidoTravado([p(3)], null, agora)).toMatchObject({ onde: "mac" });
  });
  it("na caixinha há mais de 5 minutos sem entregar: avisa", () => {
    const caixa = new Date(agora - 7 * 60000).toISOString();
    expect(pedidoTravado([p(8)], { entregues: { p8: { caixa, jota: null } } }, agora)).toMatchObject({ onde: "jota" });
    const cedo = new Date(agora - 2 * 60000).toISOString();
    expect(pedidoTravado([p(8)], { entregues: { p8: { caixa: cedo, jota: null } } }, agora)).toBeNull();
  });
  it("desfeito, velho demais ou com data estranha não avisa", () => {
    expect(pedidoTravado([p(10)], { entregues: { p10: { caixa: "x", desfeito: true } } }, agora)).toBeNull();
    expect(pedidoTravado([p(5 * 24 * 60)], { entregues: {} }, agora)).toBeNull();
    expect(pedidoTravado([{ id: "px", criado: "ontem" }], { entregues: {} }, agora)).toBeNull();
  });
});

import { pedidoRecente, horaCurta } from "../src/demandas/logica.js";
describe("detalhes que mudam o que a tela faz", () => {
  it("pedido parado só sai sozinho se tem menos de meia hora", () => {
    const agora = Date.parse("2026-12-04T08:00:00Z");
    expect(pedidoRecente({ criado: "2026-12-04T07:45:00Z" }, agora)).toBe(true);
    expect(pedidoRecente({ criado: "2026-12-04T07:29:00Z" }, agora)).toBe(false);
    expect(pedidoRecente({ criado: "ontem" }, agora)).toBe(false);
    expect(pedidoRecente(null, agora)).toBe(false);
  });
  it("prazo: aperta até 3 dias, folga a partir de 4", () => {
    expect(prazoInfo("2026-12-05", "2026-12-04")).toMatchObject({ texto: "vence amanhã", urgente: true });
    expect(prazoInfo("2026-12-07", "2026-12-04")).toMatchObject({ texto: "até 07/12", urgente: true });
    expect(prazoInfo("2026-12-08", "2026-12-04")).toMatchObject({ texto: "até 08/12", urgente: false });
    expect(prazoInfo("2026-12-03", "2026-12-04").urgente).toBe(true);
    expect(prazoInfo(null).texto).toBe("sem prazo");
  });
  it("hora curta não quebra com data estranha", () => {
    expect(horaCurta("nada")).toBe("");
    expect(horaCurta(new Date(2020, 0, 2, 9, 5).toISOString())).toBe("02/01 9h05");
  });
});

import { partesComLinks, quandoCurto } from "../src/demandas/logica.js";
import { vi } from "vitest";

describe("janela de leitura do card", () => {
  it("o endereço vira link encurtado, sem engolir a pontuação nem o texto em volta", () => {
    const p = partesComLinks("Link: https://drive.google.com/file/d/10kJZgYE0H22h6WtMGYIPBjr_eLvP2OtT/view?usp=sharing. Obrigado");
    expect(p.map((x) => !!x.url)).toEqual([false, true, false]);
    expect(p[1].url).toBe("https://drive.google.com/file/d/10kJZgYE0H22h6WtMGYIPBjr_eLvP2OtT/view?usp=sharing");
    expect(p[1].texto.startsWith("drive.google.com/file/d/")).toBe(true);
    expect(p[1].texto.endsWith("…")).toBe(true);
    expect(p[2].texto).toBe(". Obrigado");
  });
  it("texto sem endereço fica inteiro; vazio não quebra", () => {
    expect(partesComLinks("só texto")).toEqual([{ texto: "só texto" }]);
    expect(partesComLinks(null)).toEqual([]);
  });
  it("endereço entre parênteses não leva o parêntese junto", () => {
    const p = partesComLinks("Fonte (https://fonts.adobe.com/fonts/articulat-cf)");
    expect(p[1].url).toBe("https://fonts.adobe.com/fonts/articulat-cf");
    expect(p[2].texto).toBe(")");
  });
  it("data de comentário: curta, com o ano só quando não é o deste ano", () => {
    const agora = new Date(2026, 11, 4);
    expect(quandoCurto(new Date(2026, 11, 3, 17, 46).toISOString(), agora)).toBe("3 dez, 17:46");
    expect(quandoCurto(new Date(2025, 0, 9, 8, 5).toISOString(), agora)).toBe("9 jan 2025, 08:05");
    expect(quandoCurto("lixo", agora)).toBe("");
  });
});

describe("porteiro: texto do ClickUp e do Trello com o endereço dos links", () => {
  it("o link do Drive que sumia (ficava só 'Link:') aparece inteiro", async () => {
    vi.stubGlobal("Deno", { serve() {}, env: { get: () => undefined } });
    const { semMarkdown } = await import("../supabase/functions/demandas-quadros/index.ts");
    expect(semMarkdown("Link: [https://drive.google.com/file/d/10kJZgYE0H22h6WtMGYIPBjr\\_eLvP2OtT/view?usp=sharing](https://drive.google.com/file/d/10kJZgYE0H22h6WtMGYIPBjr_eLvP2OtT/view?usp=sharing)"))
      .toBe("Link: https://drive.google.com/file/d/10kJZgYE0H22h6WtMGYIPBjr_eLvP2OtT/view?usp=sharing");
    expect(semMarkdown("Fontes:\n[Articulat CF](https://fonts.adobe.com/x \"smartCard-inline\")")).toBe("Fontes:\nArticulat CF (https://fonts.adobe.com/x)");
    expect(semMarkdown("**Urgente** entregar\\_hoje")).toBe("Urgente entregar_hoje");
    expect(semMarkdown("texto comum, sem nada")).toBe("texto comum, sem nada");
    vi.unstubAllGlobals();
  });
});
