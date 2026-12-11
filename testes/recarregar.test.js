// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { PUXAR_LIMITE, PUXAR_MAX, decidir, direcaoDoGesto, puxadoDe, livreParaAtualizar, soltouParaRecarregar, telaSemPuxar, travar, travasAgora } from "../src/recarregar.js";

describe("puxar para recarregar o app", () => {
  it("subir o dedo não puxa; a faixa anda metade do dedo, até o máximo", () => {
    expect(puxadoDe(-40)).toBe(0);
    expect(puxadoDe(60)).toBe(30);
    expect(puxadoDe(5000)).toBe(PUXAR_MAX);
  });
  it("só recarrega depois do limite", () => {
    expect(soltouParaRecarregar(puxadoDe(PUXAR_LIMITE * 2 - 2))).toBe(false);
    expect(soltouParaRecarregar(puxadoDe(PUXAR_LIMITE * 2))).toBe(true);
  });
  it("o primeiro movimento decide: de lado ou para cima não vira puxar", () => {
    expect(direcaoDoGesto(2, 3)).toBe("indeciso");
    expect(direcaoDoGesto(0, 20)).toBe("baixo");
    expect(direcaoDoGesto(30, 20)).toBe("outro");
    expect(direcaoDoGesto(0, -20)).toBe("outro");
  });
  it("trava firme não recarrega; só gravando espera; nada pela metade pode", () => {
    expect(decidir([])).toEqual({ acao: "pode", motivos: [] });
    expect(decidir([{ motivo: "gravando", espera: true }]).acao).toBe("esperar");
    const d = decidir([{ motivo: "gravando", espera: true }, { motivo: "contagem", espera: false }]);
    expect(d).toEqual({ acao: "nao", motivos: ["contagem"] });
  });
  it("a trava sai quando quem travou solta", () => {
    const antes = travasAgora().length;
    const soltar = travar("teste");
    expect(travasAgora().length).toBe(antes + 1);
    soltar();
    expect(travasAgora().length).toBe(antes);
  });
  it("tela por cima: teclado, vídeo, folha e janela desligam; a casca sozinha não", () => {
    document.body.innerHTML = '<div class="casca cel pe"><section class="aba"><p>lista</p></section></div>';
    expect(telaSemPuxar(document)).toBe(null);
    document.querySelector(".casca").classList.add("com-teclado");
    expect(telaSemPuxar(document)).toBe("teclado aberto");
    document.querySelector(".casca").className = "casca cel pe com-video";
    expect(telaSemPuxar(document)).toBe("vídeo aberto");
    document.querySelector(".casca").className = "casca cel pe";
    document.querySelector(".aba").insertAdjacentHTML("beforeend", '<div class="folha cn-fila"></div>');
    expect(telaSemPuxar(document)).toBe("tela por cima");
    document.body.innerHTML = "";
    expect(telaSemPuxar(document)).toBe("sem casca");
  });
  it("versão nova: só atualiza sozinho com tudo livre", () => {
    document.body.innerHTML = '<div class="casca cel pe"><section class="aba"><input id="c"></section></div>';
    expect(livreParaAtualizar(document, [])).toBe(true);
    expect(livreParaAtualizar(document, [{ motivo: "gravando", espera: true }])).toBe(false);
    document.getElementById("c").focus();
    expect(livreParaAtualizar(document, [])).toBe(false);
    document.getElementById("c").blur();
    document.querySelector(".aba").insertAdjacentHTML("beforeend", '<div role="dialog" aria-modal="true"></div>');
    expect(livreParaAtualizar(document, [])).toBe(false);
    document.body.innerHTML = '<div class="casca cel pe com-video"></div>';
    expect(livreParaAtualizar(document, [])).toBe(false);
    document.body.innerHTML = '<div class="casca cel pe"></div><div class="puxar-app"></div>';
    expect(livreParaAtualizar(document, [])).toBe(false);
  });
});
