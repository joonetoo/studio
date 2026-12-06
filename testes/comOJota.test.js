// "Com o Jota" (Joel, 06/12/2026): o vídeo que foi ao Jota sai de "Para revisar", fica apagado andando de etapa e volta
// normal com o selo da rodada.
import { describe, it, expect, beforeEach } from "vitest";
import { dividir, etapaDoVideo, lerEnviados, marcarEnviado, rodadaDeRevisao, tirarEnviado, CHAVE_ENVIADOS } from "../src/revisao/comOJota.js";

const AGORA = new Date("2026-12-06T17:00:00Z");
const v = (slug, extra = {}) => ({ slug, comp: `Comp${slug}`, emoji: "👀", desde: "2026-12-06T16:00:00Z", titulo: `👀 WIDE · ${slug}`, aprovado: null, travado: false, conferir: null, ...extra });
const marca = (extra = {}) => ({ em: "2026-12-06T16:59:00Z", desde: "2026-12-06T16:00:00Z", id: null, origem: "mac", ...extra });
const render = (comp, pct) => ({ rodando: [{ comp, pista: "normal", pct, feito: 10, total: 100 }] });

describe("a etapa de cada vídeo", () => {
  it("👀 sem marca: para revisar (não está com o Jota)", () => {
    expect(etapaDoVideo(v("a"), { agora: AGORA })).toBe(null);
  });
  it("acabou de mandar (marca da mesma entrega): enviado", () => {
    expect(etapaDoVideo(v("a"), { marca: marca(), agora: AGORA })).toMatchObject({ etapa: "enviado", passo: 0 });
  });
  it("⏳ esperando a vez; 🔁 em ajuste; 🔁 com o render dele rodando: renderizando com a %", () => {
    expect(etapaDoVideo(v("a", { emoji: "⏳" }), { agora: AGORA })).toMatchObject({ etapa: "fila", passo: 1 });
    expect(etapaDoVideo(v("a", { emoji: "🔁" }), { agora: AGORA })).toMatchObject({ etapa: "ajuste", passo: 1 });
    expect(etapaDoVideo(v("a", { emoji: "🔁" }), { render: render("Compa", 62), agora: AGORA })).toMatchObject({ etapa: "render", passo: 2, pct: 62 });
    // render de OUTRO vídeo não conta
    expect(etapaDoVideo(v("a", { emoji: "🔁" }), { render: render("Compb", 62), agora: AGORA })).toMatchObject({ etapa: "ajuste" });
  });
  it("voltou com entrega nova (👀, outro desde): normal, a marca velha não vale", () => {
    expect(etapaDoVideo(v("a", { desde: "2026-12-06T16:50:00Z" }), { marca: marca(), agora: AGORA })).toBe(null);
  });
  it("o Jota arquivou a conversa de edição e a de ajustes ainda não se ligou: continua com o Jota", () => {
    expect(etapaDoVideo(v("a", { emoji: "🗄️", desde: "2026-12-06T16:59:30Z" }), { marca: marca(), agora: AGORA })).toMatchObject({ etapa: "ajuste" });
  });
  it("marca com mais de 6 h, aprovado ou travado: não está com o Jota", () => {
    expect(etapaDoVideo(v("a"), { marca: marca({ em: "2026-12-06T10:00:00Z" }), agora: AGORA })).toBe(null);
    expect(etapaDoVideo(v("a", { emoji: "🔁", aprovado: "2026-12-06T16:00:00Z" }), { agora: AGORA })).toBe(null);
    expect(etapaDoVideo(v("a", { emoji: "⏳", travado: true }), { agora: AGORA })).toBe(null);
  });
  it("envio do celular que o Mac recusou: volta a ser para revisar", () => {
    const m = marca({ id: "rv-1", origem: "cel" });
    expect(etapaDoVideo(v("a"), { marca: m, agora: AGORA })).toMatchObject({ etapa: "enviado", celular: true });
    expect(etapaDoVideo(v("a"), { marca: m, revisoes: { "rv-1": { ok: true } }, agora: AGORA })).toMatchObject({ etapa: "enviado", celular: false });
    expect(etapaDoVideo(v("a"), { marca: m, revisoes: { "rv-1": { ok: false, erro: "vídeo travado" } }, agora: AGORA })).toBe(null);
  });
});

describe("dividir a lista", () => {
  it("para revisar sem os que estão com o Jota; com o Jota na ordem das etapas", () => {
    const lista = { videos: [v("a"), v("b", { emoji: "🔁" }), v("c", { emoji: "⏳" }), v("d"), v("e", { emoji: "🔁" }), v("f", { aprovado: "2026-12-06T12:00:00Z" })] };
    const { revisar, comJota } = dividir(lista, { enviados: { d: marca() }, render: render("Compe", 40), agora: AGORA });
    expect(revisar.map((x) => x.slug)).toEqual(["a"]);
    expect(comJota.map((x) => `${x.v.slug}:${x.etapa}`)).toEqual(["d:enviado", "b:ajuste", "c:fila", "e:render"]);
  });
});

describe("o selo da volta", () => {
  it("1ª revisão sem selo; rodada 1 do conferir (1º ajuste) = 2ª rodada", () => {
    expect(rodadaDeRevisao(v("a"))).toBe(null);
    expect(rodadaDeRevisao(v("a", { conferir: { itens: 3, pendentes: 3, rodada: 1 } }))).toBe(2);
    expect(rodadaDeRevisao(v("a", { conferir: { itens: 1, pendentes: 1, rodada: 2 } }))).toBe(3);
  });
});

describe("a marca no aparelho", () => {
  beforeEach(() => localStorage.clear());
  it("marca, lê e tira; formato estranho vira vazio sem quebrar", () => {
    marcarEnviado("a", { desde: "x", id: "j1" }, AGORA);
    expect(lerEnviados().a).toMatchObject({ desde: "x", id: "j1", origem: "mac" });
    tirarEnviado("a");
    expect(lerEnviados()).toEqual({});
    localStorage.setItem(CHAVE_ENVIADOS, "[1,2]");
    expect(lerEnviados()).toEqual({});
  });
});
