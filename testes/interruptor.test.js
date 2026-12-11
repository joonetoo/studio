import { describe, it, expect } from "vitest";
import { chaveDe, ligadoNo, estadoNoCelular, contaNoCelular, oQueFalta, mudarChave, andamentoDe, andamentoVivo, tempoQueFalta } from "../src/revisao/interruptor.js";

// Interruptor do celular (Joel, 09/12/2026). Regra: nada piora; linha ausente ou estranha = todos ligados (como antes).
const agora = Date.parse("2026-12-09T15:00:00-03:00");
const pronta = { copia: { arq: "x/v-1.mp4" } };

describe("interruptor do celular", () => {
  it("linha ausente, estranha ou sem todos:false = todos ligados", () => {
    for (const v of [null, undefined, 7, [], "lixo", {}, { todos: true }, { todos: "não" }]) expect(chaveDe(v).todos).toBe(true);
    expect(ligadoNo(chaveDe(null), "qualquer")).toBe(true);
  });
  it("só os ligados", () => {
    const c = chaveDe({ todos: false, videos: { a: { ligado: true }, b: { ligado: false }, c: "lixo" } });
    expect(c.todos).toBe(false);
    expect([ligadoNo(c, "a"), ligadoNo(c, "b"), ligadoNo(c, "c"), ligadoNo(c, "d")]).toEqual([true, false, false, false]);
  });
  it("estados do cartão", () => {
    const so = chaveDe({ todos: false, videos: { a: { ligado: true } } });
    expect(estadoNoCelular({ slug: "z", det: pronta, chave: so }).tipo).toBe("pronta"); // cópia que já subiu fica, ligado ou não
    expect(estadoNoCelular({ slug: "z", det: {}, chave: so })).toEqual({ tipo: "sem", texto: "sem cópia no celular" });
    expect(estadoNoCelular({ slug: "z", det: { copia: { arq: "x", velha: true } }, chave: so }).texto).toBe("cópia antiga no celular");
    expect(estadoNoCelular({ slug: "a", det: {}, chave: so, macLigado: false }).tipo).toBe("mac");
    expect(estadoNoCelular({ slug: "a", det: { preparo: { etapa: "renderizando", desde: new Date(agora - 60000).toISOString() } }, chave: so, agora }).texto).toBe("renderizando primeiro, ~4 min");
    expect(estadoNoCelular({ slug: "a", det: { preparo: { etapa: "renderizando", desde: new Date(agora - 20 * 60000).toISOString() } }, chave: so, agora }).texto).toBe("renderizando primeiro, ~1 min");
    expect(estadoNoCelular({ slug: "a", det: { preparo: { etapa: "esperando", render: true } }, chave: so }).texto).toBe("na vez: o Jota está renderizando outro");
    expect(estadoNoCelular({ slug: "a", det: { preparo: { etapa: "esperando" } }, chave: so }).texto).toBe("esperando a fila do Jota");
    expect(estadoNoCelular({ slug: "a", det: {}, chave: so }).texto).toBe("subindo para o celular…");
    // todos ligados (o padrão): nunca cinza
    expect(estadoNoCelular({ slug: "z", det: {}, chave: chaveDe(null) }).tipo).toBe("subindo");
  });
  it("conta e o que falta para ligar todos", () => {
    const vids = [{ slug: "a" }, { slug: "b" }, { slug: "c" }, { slug: "d" }];
    const det = { a: pronta, b: { precisaRender: true }, c: { precisaRender: false }, d: { copia: { arq: "x", velha: true } } };
    expect(contaNoCelular(vids, det)).toEqual({ n: 1, m: 4 });
    const f = oQueFalta(vids, det);
    expect(f.itens.map((x) => [x.v.slug, x.oque, x.min])).toEqual([["b", "renderizar", 5], ["c", "só subir", 1], ["d", "preparar", 3]]);
    expect(f.min).toBe(9);
  });
  it("mudanças gravadas", () => {
    const t = new Date(agora);
    expect(mudarChave(null, "desligar", { emRevisao: ["a"], agora: t })).toEqual({ versao: 1, todos: false, videos: {}, mudado: t.toISOString() });
    const um = mudarChave({ versao: 1, todos: false, videos: {} }, "este", { slug: "a", emRevisao: ["a"], agora: t });
    expect(um.todos).toBe(false);
    expect(um.videos.a.ligado).toBe(true);
    const todos = mudarChave(um, "todos", { emRevisao: ["a"], agora: t });
    expect(todos.todos).toBe(true);
    expect(todos.videos.a.ligado).toBe(true); // ligar todos não esquece quem estava ligado
    // quem saiu da revisão sai da linha
    expect(mudarChave(um, "desligar", { emRevisao: ["b"], agora: t }).videos).toEqual({});
    // "este" com a linha ausente (todos) continua todos
    expect(mudarChave(null, "este", { slug: "a", emRevisao: ["a"], agora: t }).todos).toBe(true);
  });
});

// (Joel, 11/12/2026) a barra "subindo para o celular" anda com o andamento que a ponte publica
describe("andamento da cópia leve", () => {
  const agora = Date.parse("2026-12-11T17:00:00Z");
  const em = (s) => new Date(agora - s * 1000).toISOString();
  const todos = { todos: true, ligados: new Set() };
  it("com andamento fresco: % e tempo no texto, barra pelo %", () => {
    const e = estadoNoCelular({ slug: "z", det: {}, chave: todos, agora, andamento: { etapa: "convertendo", pct: 40, falta: 70, em: em(2) } });
    expect(e).toEqual({ tipo: "subindo", pct: 40, texto: "subindo para o celular · 40% · ~1 min" });
    expect(estadoNoCelular({ slug: "z", det: {}, chave: todos, agora, andamento: { etapa: "enviando", pct: 93, falta: 4, em: em(1) } }).texto).toBe("subindo para o celular · 93% · ~5 s");
    expect(estadoNoCelular({ slug: "z", det: {}, chave: todos, agora, andamento: { etapa: "convertendo", pct: 1, falta: null, em: em(1) } }).texto).toBe("subindo para o celular · 1%");
  });
  it("o andamento vence o 'esperando' velho do detalhe; a cópia pronta vence tudo", () => {
    const and = { etapa: "convertendo", pct: 20, falta: 90, em: em(1) };
    expect(estadoNoCelular({ slug: "z", det: { preparo: { etapa: "esperando" } }, chave: todos, agora, andamento: and }).pct).toBe(20);
    expect(estadoNoCelular({ slug: "z", det: { copia: { arq: "z/v.mp4" } }, chave: todos, agora, andamento: and }).tipo).toBe("pronta");
  });
  it("esperando a fila: barra vazia (pct 0)", () => {
    expect(estadoNoCelular({ slug: "z", det: { preparo: { etapa: "esperando" } }, chave: todos, agora })).toEqual({ tipo: "esperando", pct: 0, texto: "esperando a fila do Jota" });
  });
  it("sem andamento, velho (mais de 20 s) ou estranho: como antes (sem %, barra cheia)", () => {
    const antes = { tipo: "subindo", texto: "subindo para o celular…" };
    expect(estadoNoCelular({ slug: "z", det: {}, chave: todos, agora })).toEqual(antes);
    expect(estadoNoCelular({ slug: "z", det: {}, chave: todos, agora, andamento: { etapa: "convertendo", pct: 50, em: em(25) } })).toEqual(antes);
    for (const lixo of [null, "x", { etapa: "outra", pct: 5, em: em(1) }, { etapa: "convertendo", pct: 5 }, { etapa: "enviando", pct: "lixo", em: em(1) }])
      expect(estadoNoCelular({ slug: "z", det: {}, chave: todos, agora, andamento: lixo })).toEqual(antes);
  });
  it("andamentoDe limita o % e andamentoVivo diz quando perguntar mais vezes", () => {
    expect(andamentoDe({ etapa: "enviando", pct: 140, em: em(0) }, agora).pct).toBe(99);
    expect(andamentoVivo({ a: { etapa: "convertendo", pct: 3, em: em(5) } }, agora)).toBe(true);
    expect(andamentoVivo({ a: { etapa: "convertendo", pct: 3, em: em(60) } }, agora)).toBe(false);
    expect(andamentoVivo(null, agora)).toBe(false);
  });
  it("tempo que falta", () => {
    expect(tempoQueFalta(3)).toBe("~5 s");
    expect(tempoQueFalta(42)).toBe("~40 s");
    expect(tempoQueFalta(100)).toBe("~2 min");
    expect(tempoQueFalta(null)).toBe(null);
  });
});
