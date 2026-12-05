import { describe, it, expect } from "vitest";
import {
  agenciaDoTitulo, agoraNaLista, aparelhosDoEspiar, blocosDoFio, comMeuPedido, conversaComPassos, estadoDaFilha, fioDaFilha,
  haQuanto, partesDoPasso, podeEspiar, resumoDosPassos, semMeuPedido, semOPassoDeAgora, VALE_MS,
} from "../src/jota/espiar.js";

const ID = "4cfc1d2c-ae22-40f7-8499-160abe065297";
const T = (s) => new Date(Date.UTC(2026, 11, 5, 19, 0, s)).toISOString();

describe("pedido de espiar (linha que o app grava)", () => {
  it("só id de conversa de verdade", () => {
    expect(podeEspiar(ID)).toBe(true);
    expect(podeEspiar(`local_${ID}`)).toBe(true);
    for (const x of ["../../etc", "WIDE · Spa", "", null, `${ID}x`]) expect(podeEspiar(x)).toBe(false);
  });
  it("linha inexistente = vazia; formato estranho = erro (nada é gravado por cima)", () => {
    expect(aparelhosDoEspiar(null)).toEqual({});
    expect(aparelhosDoEspiar({ versao: 1, aparelhos: { a: { sessao: ID } } })).toEqual({ a: { sessao: ID } });
    for (const v of [[], "x", { aparelhos: [] }, { outra: 1 }]) expect(() => aparelhosDoEspiar(v)).toThrow();
  });
  it("muda só a entrada deste aparelho; a dos outros passa intacta", () => {
    const outros = { b: { sessao: "x", ate: "y", extra: 1 } };
    const n = comMeuPedido(outros, "a", ID, Date.parse(T(0)));
    expect(n.b).toBe(outros.b);
    expect(n.a).toEqual({ sessao: ID, ate: new Date(Date.parse(T(0)) + VALE_MS).toISOString() });
    expect(outros.a).toBeUndefined(); // não mexe no objeto lido
    const s = semMeuPedido(n, "a");
    expect(s).toEqual(outros);
  });
});

describe("fio da conversa espiada", () => {
  const itens = [
    { id: "1", q: "ev", t: T(0), texto: "recado do Jota", de: "Jota" },
    { id: "2", q: "p", t: T(1), tipo: "ler", texto: "Leu plano.md" },
    { id: "3", q: "p", t: T(2), tipo: "cmd", texto: "Rodou: Render", n: 3 },
    { id: "4", q: "j", t: T(3), texto: "Pronto." },
    { id: "5", q: "p", t: T(4), tipo: "img", texto: "Olhou a imagem a.jpg" },
    { id: "x", q: "p" }, // sem texto: ignorado
  ];
  it("passos seguidos viram um bloco; só o último fica aberto", () => {
    const b = fioDaFilha(itens);
    expect(b.map((x) => x.tipo)).toEqual(["fala", "passos", "fala", "passos"]);
    expect(b[1].itens.length).toBe(2);
    expect([b[1].aberto, b[3].aberto]).toEqual([false, true]);
    expect([b[1].de, b[1].ate]).toEqual([T(1), T(2)]);
  });
  it("resumo do bloco dobrado conta as repetições", () => {
    expect(resumoDosPassos(fioDaFilha(itens)[1].itens)).toEqual({ total: 4, texto: "3 comandos, leu 1 arquivo" });
    expect(resumoDosPassos([]).texto).toBe("Nenhum passo");
  });
  it("coluna do Jota: as N últimas falas e os passos depois delas", () => {
    const b = blocosDoFio(itens, 1);
    expect(b.map((x) => x.tipo)).toEqual(["fala", "passos"]);
    expect(blocosDoFio(itens, 9).length).toBe(4);
    expect(blocosDoFio(itens).length).toBe(4);
  });
  it("passo: o que vem depois dos dois-pontos fica em negrito", () => {
    expect(partesDoPasso("Rodou: Confere o render")).toEqual({ antes: "Rodou:", forte: "Confere o render" });
    expect(partesDoPasso("Leu plano.md")).toEqual({ antes: "Leu plano.md", forte: "" });
  });
});

describe("conversa do Jota com os passos dele", () => {
  it("passos entram pela hora; mensagem sem hora fica no fim; passo antes da primeira fala não entra", () => {
    const falas = [{ id: "a", q: "j", t: T(10), texto: "oi" }, { id: "b", q: "j", t: T(30), texto: "pronto" }, { id: "c", q: "e", texto: "mandando" }];
    const passos = [{ id: "p0", t: T(1), texto: "velho" }, { id: "p1", t: T(20), texto: "Rodou: x", tipo: "cmd" }, { id: "p2", t: T(40), texto: "Leu y", tipo: "ler" }];
    expect(conversaComPassos(falas, passos).map((m) => m.id)).toEqual(["a", "p1", "b", "p2", "c"]);
    expect(conversaComPassos(falas, passos)[1].q).toBe("p");
    expect(conversaComPassos(falas, null)).toBe(falas);
    // a minha que ainda não voltou espelhada fica no fim mesmo com hora mais velha que um passo
    const minha = { id: "m", q: "e", t: T(15), texto: "x", situacao: "entregue" };
    expect(conversaComPassos([falas[0], minha], passos).map((m) => m.id)).toEqual(["a", "p1", "p2", "m"]);
  });
});

describe("textos curtos", () => {
  it("há quanto tempo", () => {
    const agora = Date.parse(T(0)) + 125000;
    expect(haQuanto(T(0), agora)).toBe("há 2 min");
    expect(haQuanto(T(0), Date.parse(T(3)))).toBe("agora");
    expect(haQuanto(T(0), Date.parse(T(42)))).toBe("há 42 s");
    expect(haQuanto("lixo")).toBe("");
  });
  it("linha 'agora:' da lista", () => {
    const linha = { conversas: { [ID]: { agora: "Rodou: Render", passo: "Rodou: Render", t: T(0) }, b: { agora: null, passo: "Leu x", t: T(0) }, c: { agora: null, passo: "Leu x", t: "2026-12-04T10:00:00Z" } } };
    expect(agoraNaLista(linha, ID)).toBe("Rodou: Render");
    expect(agoraNaLista(linha, "b", Date.parse(T(60)))).toBe("último passo: Leu x");
    expect(agoraNaLista(linha, "c", Date.parse(T(60)))).toBe(null);
    expect(agoraNaLista(null, ID)).toBe(null);
  });
  it("estado da conversa espiada", () => {
    expect(estadoDaFilha(null).tom).toBe("nao-sei");
    expect(estadoDaFilha({ naoAchei: true }).tom).toBe("fora");
    expect(estadoDaFilha({ trabalhando: true }).texto).toBe("trabalhando agora");
    expect(estadoDaFilha({ agora: "esperando: Render" })).toEqual({ tom: "esperando", texto: "esperando: Render" });
    expect(estadoDaFilha({ ultimo: T(0) }, Date.parse(T(0)) + 180000).texto).toBe("parada · última novidade há 3 min");
  });
  it("agência pelo título", () => {
    expect(agenciaDoTitulo("WAD · João Cunha").classe).toBe("wad");
    expect(agenciaDoTitulo("Fábio · Aline").sigla).toBe("FA");
    expect(agenciaDoTitulo("AVULSO · Meu TikTok").classe).toBe("avulso");
    expect(agenciaDoTitulo("Outra coisa").classe).toBe("outra");
  });
});

describe("o passo de agora aparece uma vez só", () => {
  const bs = fioDaFilha([
    { id: "a", q: "j", t: T(0), texto: "oi" },
    { id: "p1", q: "p", t: T(1), texto: "Leu x" },
    { id: "p2", q: "p", t: T(2), texto: "Rodou: y" },
  ]);
  it("sai do fim do fio quando é o mesmo da linha viva", () => {
    const r = semOPassoDeAgora(bs, "Rodou: y");
    expect(r[1].itens.map((x) => x.id)).toEqual(["p1"]);
    expect(semOPassoDeAgora(bs, "outra coisa")).toBe(bs);
    expect(semOPassoDeAgora(bs, null)).toBe(bs);
  });
  it("vale também com mensagem minha a caminho depois dos passos", () => {
    const com = [...bs, { tipo: "fala", id: "m", m: { id: "m", q: "e", texto: "z", situacao: "na-nuvem" } }];
    const r = semOPassoDeAgora(com, "Rodou: y");
    expect(r.map((b) => b.id)).toEqual(["a", "g-p1", "m"]);
    expect(r[1].itens.length).toBe(1);
  });
});
