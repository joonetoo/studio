import { describe, it, expect } from "vitest";
import { acaoDaRevisao, montarEnvio, rascunhoVazio, relogio } from "../src/revisao/celular.js";

const itens = [{ id: 1, quadro: 45, titulo: "A", estado: "ok" }, { id: "r2-2", quadro: 120, titulo: "B", estado: null }, { id: 3, quadro: 200, titulo: "C" }];

describe("revisão pelo celular", () => {
  it("o relógio é o mesmo do Studio de revisão", () => {
    expect(relogio(12.432)).toBe("0:12.43"); expect(relogio(75)).toBe("1:15.00"); expect(relogio(NaN)).toBe("0:00.00"); expect(relogio(-3)).toBe("0:00.00");
  });
  it("o botão de baixo: falta conferir → mandar → aprovar", () => {
    const r = rascunhoVazio();
    expect(acaoDaRevisao(itens, r)).toMatchObject({ tipo: "falta", pendentes: 2 });
    r.conferir["r2-2"] = { estado: "ok", falta: "" };
    expect(acaoDaRevisao(itens, r)).toMatchObject({ tipo: "falta", pendentes: 1 });
    r.conferir[3] = { estado: "ok", falta: "" };
    expect(acaoDaRevisao(itens, r)).toMatchObject({ tipo: "aprovar", quantos: 0 });
    r.conferir[3] = { estado: "nao", falta: "subir a legenda" };
    expect(acaoDaRevisao(itens, r)).toMatchObject({ tipo: "mandar", quantos: 1 });
    r.notas.push({ quadro: 30, texto: "trocar a música" }); r.gerais.push("legendas brancas");
    expect(acaoDaRevisao(itens, r)).toMatchObject({ tipo: "mandar", quantos: 3 });
  });
  it("vídeo sem conferir e sem nota aprova direto; nota que já estava no vídeo sem aplicar pede 'mandar'", () => {
    expect(acaoDaRevisao([], rascunhoVazio())).toMatchObject({ tipo: "aprovar" });
    expect(acaoDaRevisao(null, rascunhoVazio(), 2)).toMatchObject({ tipo: "mandar", quantos: 2 });
  });
  it("o envio leva só o que foi marcado aqui, limpo e dentro dos limites do Studio de revisão", () => {
    const r = rascunhoVazio();
    r.conferir["r2-2"] = { estado: "nao", falta: "  subir  " }; r.conferir[3] = { estado: "ok", falta: "sobra" };
    r.notas.push({ quadro: 30.4, texto: "  trocar a música " }, { quadro: 50, texto: "   " }, { quadro: -4, texto: "x".repeat(3000) });
    r.gerais.push(" legendas brancas ", "");
    const e = montarEnvio("livia-prates-jan-s02", "mandar", itens, r, new Date(1796400000000));
    expect(e).toMatchObject({ id: "r1796400000000", slug: "livia-prates-jan-s02", tipo: "mandar" });
    expect(e.conferir).toEqual([{ id: "r2-2", estado: "nao", falta: "subir" }, { id: 3, estado: "ok" }]);
    expect(e.notas.map((n) => [n.quadro, n.texto.length])).toEqual([[30, 15], [0, 2000]]);
    expect(e.gerais).toEqual(["legendas brancas"]);
    expect(montarEnvio("x", "aprovar", [], rascunhoVazio()).tipo).toBe("aprovar");
  });
});

import { comRespostas, conferirCarimbo, envioAceito, envioDeAgora, rascunhoLivre } from "../src/revisao/celular.js";
// auditoria 06/12/2026 (C02): o que foi mandado só sai do aparelho quando o Mac confirma
describe("envio confirmado pelo Mac", () => {
  const its = [{ id: 1, quadro: 10 }, { id: 2, quadro: 20 }];
  const comNotas = () => ({ ...rascunhoVazio(), conferir: { 1: { estado: "ok", falta: "" }, 2: { estado: "nao", falta: "subir" } }, notas: [{ quadro: 30, texto: "trocar a música" }], gerais: ["legenda branca"] });
  const T = new Date("2026-12-06T10:00:00Z");
  it("aceito pela nuvem: tudo continua no rascunho, só não entra num envio novo", () => {
    const r0 = comNotas(), e = envioDeAgora("v", "mandar", its, r0, T, 2);
    expect(e).toMatchObject({ id: `r${T.getTime()}`, rodada: 2 });
    const r1 = envioAceito({ ...r0, tentativa: e }, e, "2026-12-05T10:00:00Z");
    expect(r1.notas).toHaveLength(1); expect(r1.pendentes).toHaveLength(1); expect(r1.tentativa).toBeNull();
    const l = rascunhoLivre(r1);
    expect([Object.keys(l.conferir).length, l.notas.length, l.gerais.length]).toEqual([0, 0, 0]);
    // escreve mais uma nota: só ela vai no envio seguinte
    const r2 = { ...r1, notas: [...r1.notas, { quadro: 50, texto: "nova" }] };
    expect(envioDeAgora("v", "mandar", its, r2, new Date(T.getTime() + 1000)).notas).toEqual([{ quadro: 50, texto: "nova" }]);
  });
  it("resposta perdida: tentar de novo reusa o mesmo id (não vai em dobro); conteúdo diferente = id novo", () => {
    const r0 = comNotas(), e = envioDeAgora("v", "mandar", its, r0, T);
    const r1 = { ...r0, tentativa: e };
    expect(envioDeAgora("v", "mandar", its, r1, new Date(T.getTime() + 60000)).id).toBe(e.id);
    const r2 = { ...r1, gerais: [...r1.gerais, "outra"] };
    expect(envioDeAgora("v", "mandar", its, r2, new Date(T.getTime() + 60000)).id).not.toBe(e.id);
  });
  it("Mac confirmou: sai do rascunho só o que aquele envio levava", () => {
    const r0 = comNotas(), e = envioDeAgora("v", "mandar", its, r0, T);
    const r1 = { ...envioAceito(r0, e), notas: [...r0.notas, { quadro: 99, texto: "escrita depois" }] };
    const { rasc, avisos } = comRespostas(r1, { [e.id]: { ok: true } });
    expect(avisos).toEqual([{ id: e.id, tipo: "mandar", ok: true }]);
    expect(rasc.notas).toEqual([{ quadro: 99, texto: "escrita depois" }]);
    expect(rasc.conferir).toEqual({}); expect(rasc.gerais).toEqual([]); expect(rasc.pendentes).toEqual([]);
  });
  it("Mac recusou: tudo volta a poder ser mandado; sem resposta há mais de 3 dias, idem; sem resposta, nada muda", () => {
    const r0 = comNotas(), e = envioDeAgora("v", "mandar", its, r0, T), r1 = envioAceito(r0, e);
    const rec = comRespostas(r1, { [e.id]: { ok: false, erro: "o vídeo já foi entregue e está travado" } });
    expect(rec.avisos[0]).toMatchObject({ ok: false, erro: /travado/ });
    expect(rec.rasc.notas).toHaveLength(1); expect(rec.rasc.pendentes).toEqual([]);
    expect(rascunhoLivre(rec.rasc).notas).toHaveLength(1);
    expect(comRespostas(r1, {}, T.getTime() + 3600e3)).toEqual({ rasc: r1, avisos: [] });
    const velho = comRespostas(r1, null, T.getTime() + 4 * 24 * 3600e3);
    expect(velho.avisos[0].erro).toMatch(/3 dias/); expect(velho.rasc.pendentes).toEqual([]);
  });
  it("carimbo: marcação de outra rodada ou entrega sai (com aviso); mesma rodada fica; rascunho antigo ganha carimbo", () => {
    const r0 = { ...comNotas(), desde: "A", rodada: 1 };
    expect(conferirCarimbo(r0, "A", 1)).toEqual({ rasc: r0, aviso: null });
    const nova = conferirCarimbo(r0, "B", 2);
    expect(nova.rasc.conferir).toEqual({}); expect(nova.rasc.notas).toHaveLength(1); expect(nova.aviso).toMatch(/marcações do conferir.*saíram/);
    const semCarimbo = conferirCarimbo(comNotas(), "B", 2);
    expect(semCarimbo.aviso).toBeNull(); expect(semCarimbo.rasc).toMatchObject({ desde: "B", rodada: 2 });
    expect(Object.keys(semCarimbo.rasc.conferir)).toHaveLength(2);
    // o que já foi num envio esperando o Mac não gera aviso
    const e = envioDeAgora("v", "mandar", its, r0, T);
    expect(conferirCarimbo(envioAceito(r0, e), "B", 2).aviso).toBeNull();
  });
});

describe("itens em ordem de tempo e a agulha antes (06/12/2026)", () => {
  it("ordena pelo quadro sem mexer no arquivo; empate mantém a ordem; sem quadro vai para o fim", async () => {
    const { emOrdemDeTempo } = await import("../src/revisao/celular.js");
    const arq = [{ id: 1, quadro: 693 }, { id: 4, quadro: 90 }, { id: 5, quadro: 300 }, { id: 2 }, { id: 6, quadro: 300 }, { id: 3, quadro: 450 }];
    const copia = JSON.stringify(arq);
    expect(emOrdemDeTempo(arq).map((i) => i.id)).toEqual([4, 5, 6, 3, 1, 2]);
    expect(JSON.stringify(arq)).toBe(copia);
    expect(emOrdemDeTempo(null)).toEqual([]);
  });
  it("6 s antes, nunca antes do zero", async () => {
    const { antesDoItem } = await import("../src/revisao/celular.js");
    expect(antesDoItem(23.1)).toBeCloseTo(17.1);
    expect(antesDoItem(4)).toBe(0);
    expect(antesDoItem(NaN)).toBe(0);
  });
});

import { marcaNotasEdicao, notasDaEdicao, tempoCurto } from "../src/revisao/celular.js";
describe("notas da edição no celular", () => {
  it("só passa nota no formato certo, sem tempo vira vídeo todo", () => {
    const ne = notasDaEdicao({ notasEdicao: { entrega: "2026-12-10T08:15:00-03:00", notas: [
      { tipo: "olhe", texto: " Reflexo ", de: 42.5, onde: "B-roll" }, { tipo: "fora", texto: "Sem foto" }, { tipo: "xx", texto: "não" }, { tipo: "olhe", texto: "" }, null,
    ] } });
    expect(ne.notas).toEqual([{ tipo: "olhe", texto: "Reflexo", de: 42.5, onde: "B-roll" }, { tipo: "fora", texto: "Sem foto", de: null, onde: "" }]);
    expect(notasDaEdicao(null)).toEqual({ entrega: null, notas: [] });
    expect(notasDaEdicao({ notasEdicao: { notas: "x" } }).notas).toEqual([]);
  });
  it("a marca muda com bilhete novo e o tempo é curto", () => {
    const a = notasDaEdicao({ notasEdicao: { entrega: "1", notas: [{ tipo: "olhe", texto: "a" }] } });
    const b = notasDaEdicao({ notasEdicao: { entrega: "2", notas: [{ tipo: "olhe", texto: "a" }] } });
    expect(marcaNotasEdicao(a)).not.toBe(marcaNotasEdicao(b));
    expect(tempoCurto(42.5)).toBe("0:42"); expect(tempoCurto(60.2)).toBe("1:00");
  });
});
