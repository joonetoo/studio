import { describe, it, expect } from "vitest";
import { dataLonga, cartoesAbertos, prontosParaRevisar } from "../src/casca-logica.js";

const colunas = [
  { ag: "wide", secoes: [{ nome: "Em andamento", cards: [
    { id: "clickup:a", ag: "wide", cli: "Spa Jardim · dez S03", pai: "clickup:p" },
    { id: "clickup:b", ag: "wide", cli: "Dra. Sofia Jardim · dez S04" },
  ] }], recolhidas: [] },
  { ag: "fabio", secoes: [{ nome: "Demandas", cards: [{ id: "trello:x", ag: "fabio", cli: "Marina Couto 3", prazo: "2026-12-07" }, { id: "trello:y", ag: "fabio", cli: "Feito", feito: true }] }],
    recolhidas: [{ nome: "Editado", cards: [{ id: "trello:z", ag: "fabio", cli: "Alice Moura 1" }] }] },
];

describe("casca", () => {
  it("data no dia do aparelho, mesmo tarde da noite", () => {
    expect(dataLonga(new Date(2026, 11, 4, 23, 50))).toBe("sex., 4 de dezembro");
  });
  it("conta só os vídeos abertos das seções abertas", () => {
    expect(cartoesAbertos(colunas)).toBe(3);
    expect(cartoesAbertos(null)).toBe(0);
  });
  it("acha os prontos para revisar pelo card ou pelo card da semana, sem repetir", () => {
    const jota = { "clickup:p": "rev", "trello:z": "rev", "clickup:b": "edit" };
    expect(prontosParaRevisar(colunas, jota).map((c) => c.id)).toEqual(["clickup:a", "trello:z"]);
    expect(prontosParaRevisar(colunas, null)).toEqual([]);
  });
});

import { juntarQuadros } from "../src/casca-logica.js";
describe("leitura dos quadros", () => {
  it("vídeo que já está com o Jota não conta como esperando escolha", () => {
    expect(cartoesAbertos(colunas, { "clickup:p": "rev" })).toBe(2);
    expect(cartoesAbertos(colunas, { "trello:x": "edit", "clickup:b": "fila" })).toBe(1);
  });
  it("quadro que falhou nesta leitura não apaga da tela os cards que já estavam lá", () => {
    const novo = { atualizado: "2026-12-04T09:00:00Z", colunas: [{ ag: "wide", nome: "WIDE", secoes: [], recolhidas: [], erro: "O ClickUp não respondeu." }, colunas[1]] };
    const j = juntarQuadros(novo, { atualizado: "2026-12-04T08:00:00Z", colunas });
    expect(j.colunas[0].secoes[0].cards.length).toBe(2);
    expect(j.colunas[0].erro).toBe("O ClickUp não respondeu.");
    expect(j.colunas[1]).toBe(colunas[1]);
    expect(j.atualizado).toBe("2026-12-04T09:00:00Z");
  });
  it("se todos os quadros falharam, a hora da leitura continua a antiga (para o aviso de leitura velha aparecer)", () => {
    const novo = { atualizado: "2026-12-04T09:00:00Z", colunas: colunas.map((c) => ({ ag: c.ag, secoes: [], recolhidas: [], erro: "fora do ar" })) };
    const j = juntarQuadros(novo, { atualizado: "2026-12-04T08:00:00Z", colunas });
    expect(j.atualizado).toBe("2026-12-04T08:00:00Z");
    expect(cartoesAbertos(j.colunas)).toBe(3);
  });
  it("primeira leitura (sem anterior) e quadro vazio de verdade passam direto", () => {
    const novo = { atualizado: "x", colunas: [{ ag: "wad", secoes: [{ nome: "Edição Joel", cards: [] }], recolhidas: [] }] };
    expect(juntarQuadros(novo, null)).toEqual(novo);
    expect(juntarQuadros(novo, { colunas: [{ ag: "wad", secoes: [{ nome: "Edição Joel", cards: [{ id: "trello:q" }] }] }] }).colunas[0].secoes[0].cards).toEqual([]);
    expect(juntarQuadros(null, null)).toBeNull();
  });
});

import { textoDoChip } from "../src/casca-logica.js";
describe("textoDoChip (Studio novo: o chip do Jota no topo)", () => {
  it("nuvem e Mac vêm antes de tudo", () => {
    expect(textoDoChip({ filaOk: false, acordado: true, contas: { fazendo: 2 } }).texto).toBe("sem contato com a nuvem");
    expect(textoDoChip({ filaOk: true, acordado: false, contas: { fazendo: 2 } })).toEqual({ tom: "fora", texto: "Mac desligado" });
    expect(textoDoChip({ filaOk: null, acordado: null }).tom).toBe("nao-sei");
  });
  it("render com % arredondado, depois editando, fila e livre", () => {
    expect(textoDoChip({ acordado: true, renders: [{ pct: null }, { pct: 61.6 }], contas: { fazendo: 1 } }).texto).toBe("renderizando · 62%");
    expect(textoDoChip({ acordado: true, renders: [{ pct: null }] }).texto).toBe("renderizando");
    expect(textoDoChip({ acordado: true, contas: { fazendo: 2, esperando: 1 } }).texto).toBe("editando 2");
    expect(textoDoChip({ acordado: true, contas: { fazendo: 0, esperando: 1, fila: 2 } }).texto).toBe("na fila · 3");
    expect(textoDoChip({ acordado: true, contas: { fazendo: 0 } })).toEqual({ tom: "livre", texto: "livre" });
  });
});
