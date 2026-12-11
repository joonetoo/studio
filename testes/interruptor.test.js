import { describe, it, expect } from "vitest";
import { chaveDe, ligadoNo, estadoNoCelular, contaNoCelular, oQueFalta, mudarChave, andamentoDe, andamentoVivo, tempoQueFalta, duracaoCurta, andamentoValido, proximaVirada } from "../src/revisao/interruptor.js";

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

// (Joel, 11/12/2026) cada etapa da cópia leve com um texto e um estado diferente na barra
describe("andamento da cópia leve", () => {
  const agora = Date.parse("2026-12-11T17:00:00Z");
  const em = (s) => new Date(agora - s * 1000).toISOString();
  const todos = { todos: true, ligados: new Set() };
  const est = (andamento, det = {}, extra = {}) => estadoNoCelular({ slug: "z", det, chave: todos, agora, andamento, ...extra });
  it("1. na fila: nº da vez; pedido só deste vídeo: vai converter na hora", () => {
    expect(est(null, { preparo: { etapa: "esperando", pos: 2 } })).toEqual({ tipo: "esperando", pct: 0, texto: "esperando a fila do Jota · nº 2" });
    expect(est(null, { preparo: { etapa: "esperando" } }).texto).toBe("esperando a fila do Jota");
    expect(est(null, { preparo: { etapa: "esperando", render: true } }).texto).toBe("na vez: o Jota está renderizando outro");
    expect(est(null, {}, { pedidoEm: em(20) })).toEqual({ tipo: "esperando", pct: 0, texto: "vai converter na hora" });
    expect(est(null, {}, { pedidoEm: em(600) }).texto).toBe("subindo para o celular…"); // pedido velho: como antes
  });
  it("2. convertendo: % e tempo", () => {
    expect(est({ etapa: "convertendo", pct: 45, falta: 42, em: em(2) })).toEqual({ tipo: "convertendo", pct: 45, texto: "convertendo · 45% · ~40 s" });
    expect(est({ etapa: "convertendo", pct: 1, falta: null, em: em(1) }).texto).toBe("convertendo · 1%");
    expect(est({ etapa: "convertendo", pct: 20, em: em(1) }, { preparo: { etapa: "esperando" } }).tipo).toBe("convertendo"); // vence o "esperando" velho
  });
  it("3. enviando: % e MB", () => {
    expect(est({ etapa: "enviando", pct: 70, falta: 3, mb: 7.5, enviados: 3.2, em: em(1) })).toEqual({ tipo: "subindo", pct: 70, texto: "subindo para o celular · 70% · 3,2 de 7,5 MB" });
  });
  it("4. pronto: com quanto levou, por 1 min; depois 'no celular'", () => {
    const fim = { etapa: "pronto", levou: 70, em: em(10) };
    expect(est(fim, { copia: { arq: "z/v.mp4" } })).toEqual({ tipo: "acabou", pct: 100, texto: "no celular ✓ · levou 1 min 10 s" });
    expect(est({ ...fim, em: em(90) }, { copia: { arq: "z/v.mp4" } }).tipo).toBe("pronta");
  });
  it("5. falhou: motivo e se tenta de novo", () => {
    expect(est({ etapa: "falhou", motivo: "a conversão falhou", em: em(30) }).texto).toBe("não subiu · a conversão falhou · tenta de novo");
    expect(est({ etapa: "falhou", motivo: "passou de 50 MB", desiste: true, em: em(30) }).texto).toBe("não subiu · passou de 50 MB · espera um render novo");
    expect(est({ etapa: "falhou", motivo: "x", em: em(400) }).texto).toBe("subindo para o celular…");
  });
  it("sem andamento, velho ou estranho: como antes (sem %, barra cheia)", () => {
    const antes = { tipo: "subindo", texto: "subindo para o celular…" };
    expect(est(null)).toEqual(antes);
    expect(est({ etapa: "convertendo", pct: 50, em: em(25) })).toEqual(antes);
    for (const lixo of ["x", { etapa: "outra", pct: 5, em: em(1) }, { etapa: "convertendo", pct: 5 }, { etapa: "enviando", pct: "lixo", em: em(1) }]) expect(est(lixo)).toEqual(antes);
  });
  it("andamentoDe limita o %; andamentoVivo só com cópia andando", () => {
    expect(andamentoDe({ etapa: "enviando", pct: 140, em: em(0) }, agora).pct).toBe(99);
    expect(andamentoVivo({ a: { etapa: "convertendo", pct: 3, em: em(5) } }, agora)).toBe(true);
    expect(andamentoVivo({ a: { etapa: "pronto", levou: 3, em: em(5) } }, agora)).toBe(false);
    expect(andamentoVivo({ a: { etapa: "convertendo", pct: 3, em: em(60) } }, agora)).toBe(false);
    expect(andamentoVivo(null, agora)).toBe(false);
  });
  it("tempos", () => {
    expect(tempoQueFalta(3)).toBe("~5 s");
    expect(tempoQueFalta(100)).toBe("~2 min");
    expect(duracaoCurta(40)).toBe("40 s");
    expect(duracaoCurta(120)).toBe("2 min");
  });
});

// (Joel, 11/12/2026) "ele terminou agora de fazer, só que a barra não sumiu": a marca vence pelo relógio, e o espelho
// precisa saber QUANDO redesenhar, porque depois do fim nenhum dado novo chega
describe("terminou e a barra ficou", () => {
  const t0 = Date.parse("2026-12-11T17:17:19.322Z");
  const linha = { "marcelle-dez-s02": { etapa: "pronto", levou: 71, em: "2026-12-11T17:17:19.322Z" } };
  const det = { copia: { arq: "marcelle-dez-s02/v-1.mp4" } };
  const todos = { todos: true, ligados: new Set() };
  const card = (agora) => estadoNoCelular({ slug: "marcelle-dez-s02", det, chave: todos, agora, andamento: andamentoValido(linha, agora)["marcelle-dez-s02"] });
  it("pronto por 1 min, depois 'no celular' sem barra", () => {
    expect(card(t0 + 30000)).toMatchObject({ tipo: "acabou", pct: 100 });
    expect(card(t0 + 61000)).toEqual({ tipo: "pronta", texto: "no celular" });
    expect(andamentoValido(linha, t0 + 61000)).toEqual({});
  });
  it("o espelho redesenha logo depois da virada", () => {
    expect(proximaVirada(linha, t0 + 30000)).toBe(30250);
    expect(proximaVirada(linha, t0 + 61000)).toBe(null);
    // enviando que ficou para trás (a ponte caiu no meio): some em 20 s
    const preso = { v: { etapa: "enviando", pct: 99, falta: 1, em: "2026-12-11T17:17:19.322Z" } };
    expect(proximaVirada(preso, t0 + 5000)).toBe(15250);
    expect(andamentoValido(preso, t0 + 21000)).toEqual({});
    expect(proximaVirada({ ...linha, ...preso }, t0 + 5000)).toBe(15250); // a mais próxima das duas
    expect(proximaVirada(null)).toBe(null);
  });
});
