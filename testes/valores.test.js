import { describe, it, expect } from "vitest";
import { chaveCliente, clienteDoCard, guardarNaFicha, lerValor, lerValores, normalCliente, semCardUsado, valorDoCard, valorDoVideo } from "../src/revisao/valores.js";
import { foraDoPadrao, proposta, somaLancadaHoje, textoDoLivro, valorNoRitmo } from "../src/revisao/lancamento.js";
import { textoPedido } from "../src/demandas/logica.js";

// Valor fora do padrão (Joel, 10/12/2026): a Kelen Marques é da WIDE (padrão R$ 50) e cada vídeo dela é R$ 30.
const card = { id: "clickup:abc", ag: "wide", cli: "Kelen Marques · Dinâmico 3", tit: "", url: "https://x", prazo: null };
const video = (extra = {}) => ({ slug: "kelen-390", titulo: "👀 WIDE · Kelen Marques (Dinâmico 3)", video: "390 · Dinâmico 3 (dez)", cliente: "Kelen Marques", aprovado: "2026-12-10T15:00:00.000Z", dur: 40, ...extra });

describe("valores: nomes e números", () => {
  it("normalCliente igual à da ponte", () => {
    expect(normalCliente("Dra. Kelen Marques 2")).toBe("kelen marques");
    expect(normalCliente("[KELEN MARQUES] Dinâmico 3")).toBe("kelen marques");
    expect(normalCliente("Andressa Stefanello (alteração do Fábio)")).toBe("andressa stefanello");
  });
  it("cliente do card", () => {
    expect(clienteDoCard(card)).toBe("Kelen Marques");
    expect(clienteDoCard({ cli: "[KELEN MARQUES] Dinâmico 3" })).toBe("KELEN MARQUES");
    expect(chaveCliente("wide", clienteDoCard(card))).toBe("wide:kelen marques");
  });
  it("lê valor digitado", () => {
    expect(lerValor("30")).toBe(30); expect(lerValor("R$ 30,50")).toBe(30.5); expect(lerValor("1.150,00")).toBe(1150);
    expect(lerValor("")).toBe(null); expect(lerValor("0")).toBe(null); expect(lerValor("abc")).toBe(null); expect(lerValor(-3)).toBe(null);
  });
  it("formato estranho = null (ninguém grava por cima)", () => {
    expect(lerValores(null)).toEqual({ clientes: {}, videos: {}, cards: {} });
    expect(lerValores([])).toBe(null);
    expect(lerValores({ clientes: [] })).toBe(null);
    expect(lerValores({ versao: 1, videos: {} })).toEqual({ clientes: {}, videos: {}, cards: {} });
  });
});

describe("valores: a ficha grava só o que mudou", () => {
  const agora = "2026-12-10T15:00:00.000Z";
  it("lembrar = regra do cliente final; sem lembrar = só o card", () => {
    const a = guardarNaFicha(null, card, { valor: "30", lembrar: true }, agora);
    expect(a.clientes["wide:kelen marques"]).toEqual({ ag: "wide", cliente: "Kelen Marques", valor: 30, em: agora, de: "app" });
    expect(a.cards).toEqual({});
    const b = guardarNaFicha(null, card, { valor: "35", lembrar: false }, agora);
    expect(b.cards["clickup:abc"].valor).toBe(35);
    expect(b.clientes).toEqual({});
  });
  it("não apaga o que outro gravou (vídeos do Jota, outros clientes, campos desconhecidos)", () => {
    const linha = { versao: 1, extra: "fica", videos: { "x-1": { valor: 20 } }, clientes: { "wad:finima": { ag: "wad", cliente: "Finima", valor: 35 } }, cards: {} };
    const r = guardarNaFicha(linha, card, { valor: 30, lembrar: true }, agora);
    expect(r.extra).toBe("fica");
    expect(r.videos).toEqual(linha.videos);
    expect(r.clientes["wad:finima"]).toEqual(linha.clientes["wad:finima"]);
  });
  it("voltar ao padrão tira o do card e, com lembrar, a regra do cliente", () => {
    const linha = guardarNaFicha(null, card, { valor: 30, lembrar: true }, agora);
    expect(guardarNaFicha(linha, card, { valor: null, lembrar: true }, agora).clientes).toEqual({});
    expect(guardarNaFicha(linha, card, { valor: null, lembrar: false }, agora).clientes["wide:kelen marques"].valor).toBe(30);
  });
  it("valor inválido e formato estranho não gravam", () => {
    expect(() => guardarNaFicha(null, card, { valor: "abc", lembrar: true })).toThrow();
    expect(() => guardarNaFicha({ clientes: [] }, card, { valor: 30, lembrar: true })).toThrow();
  });
  it("card usado sai, o resto fica", () => {
    const linha = { versao: 1, clientes: {}, videos: {}, cards: { "clickup:abc": { ag: "wide", cliente: "Kelen Marques", valor: 30 }, "trello:z": { ag: "wad", cliente: "X", valor: 10 } } };
    expect(Object.keys(semCardUsado(linha, "clickup:abc").cards)).toEqual(["trello:z"]);
    expect(semCardUsado(linha, "nao-tem")).toBe(linha);
  });
});

describe("valores: qual vale na hora de lançar", () => {
  const vals = (o) => lerValores({ versao: 1, ...o });
  it("vídeo > card (um só) > cliente > padrão", () => {
    const cli = { "wide:kelen marques": { ag: "wide", cliente: "Kelen Marques", valor: 30 } };
    expect(valorDoVideo(vals({ clientes: cli }), video(), "wide")).toEqual({ valor: 30, de: "cliente", chave: "wide:kelen marques" });
    const cards = { "clickup:abc": { ag: "wide", cliente: "Kelen Marques", valor: 35 } };
    expect(valorDoVideo(vals({ clientes: cli, cards }), video(), "wide").de).toBe("card");
    const doisCards = { ...cards, "clickup:def": { ag: "wide", cliente: "Kelen Marques", valor: 25 } };
    expect(valorDoVideo(vals({ clientes: cli, cards: doisCards }), video(), "wide").de).toBe("cliente"); // dois cards: ambíguo
    expect(valorDoVideo(vals({ clientes: cli, videos: { "kelen-390": { valor: 28 } } }), video(), "wide")).toEqual({ valor: 28, de: "video", chave: "kelen-390" });
    expect(valorDoVideo(vals({}), video(), "wide")).toBe(null);
  });
  it("outra agência ou avulso não pegam o valor", () => {
    const cli = { "wide:kelen marques": { ag: "wide", cliente: "Kelen Marques", valor: 30 } };
    expect(valorDoVideo(vals({ clientes: cli }), video(), "wad")).toBe(null);
    expect(valorDoVideo(vals({ clientes: cli }), video(), "avulso")).toBe(null);
  });
  it("a proposta leva o valor próprio; sem valor nada muda", () => {
    const cli = { "wide:kelen marques": { ag: "wide", cliente: "Kelen Marques", valor: 30 } };
    const p = proposta(video(), [], vals({ clientes: cli }));
    expect(p.valorProprio).toBe(30); expect(p.valorDe).toBe("cliente");
    const sem = proposta(video(), [], vals({}));
    expect("valorProprio" in sem).toBe(false);
    expect(proposta(video(), [])).toEqual(sem);
  });
  it("a ficha do card mostra o do card, senão o do cliente", () => {
    expect(valorDoCard(vals({ clientes: { "wide:kelen marques": { ag: "wide", cliente: "Kelen Marques", valor: 30 } } }), card)).toEqual({ valor: 30, de: "cliente" });
    expect(valorDoCard(vals({ cards: { "clickup:abc": { valor: 35 } } }), card)).toEqual({ valor: 35, de: "card" });
    expect(valorDoCard(vals({}), { ...card, ag: "avulso" })).toBe(null);
  });
});

describe("livro: valor de agora e fora do padrão", () => {
  it("usa o valor acertado à mão no Ritmo", () => {
    const reg = { cliente: "wide", ym: "2026-12", headline: "Dinâmico 2", valor: 50, valorAgora: 30, lancadoEm: [new Date(2026, 11, 10, 8, 25).toISOString()] };
    expect(valorNoRitmo(reg)).toBe(30);
    expect(textoDoLivro(reg)).toContain("R$ 30,00");
    expect(somaLancadaHoje([{ slug: "k" }], { k: reg }, new Date(2026, 11, 10, 12))).toBe(30);
    expect(foraDoPadrao(reg, { wide: 50 })).toBe(50);
  });
  it("padrão e WIDE longa não são fora do padrão", () => {
    expect(foraDoPadrao({ cliente: "wide", valor: 50 }, { wide: 50 })).toBe(null);
    expect(foraDoPadrao({ cliente: "wide", valor: 55 }, { wide: 50 })).toBe(null);
    expect(foraDoPadrao({ cliente: "wide", valor: 30, valorProprio: true, padrao: 50 }, {})).toBe(50);
    expect(foraDoPadrao({ cliente: "avulsos", valor: 300, avulso: "av-1234" }, { wide: 50 })).toBe(null);
    expect(foraDoPadrao({ cliente: "fabio", valor: 70 }, null)).toBe(null);
  });
});

describe("pedido ao Jota leva o valor anotado", () => {
  it("linha do card com o valor e a instrução do card", () => {
    const t = textoPedido({ cards: [card], fala: "", quando: new Date(2026, 11, 10, 9), valorDe: () => ({ valor: 30, de: "card" }), clienteDe: clienteDoCard });
    expect(t).toContain("valor no Ritmo: R$ 30,00 (fora do padrão; anotado só neste card)");
    expect(t).toContain("demandas-ponte.mjs valor --video");
    const c = textoPedido({ cards: [card], fala: "", quando: new Date(2026, 11, 10, 9), valorDe: () => ({ valor: 30, de: "cliente" }), clienteDe: clienteDoCard });
    expect(c).toContain("vale para todo vídeo de Kelen Marques");
    expect(c).not.toContain("--video");
    expect(textoPedido({ cards: [card], fala: "", quando: new Date(2026, 11, 10, 9) })).not.toContain("valor no Ritmo");
  });
});
