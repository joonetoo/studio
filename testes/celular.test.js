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
