// "Com o Jota" (Joel, 06/12/2026): o vídeo que foi ao Jota sai de "Para revisar", fica apagado andando de etapa e volta
// normal com o selo da rodada.
import { describe, it, expect, beforeEach } from "vitest";
import { anotarRespostas, dividir, respostasDoMac, etapaDoVideo, lerEnviados, marcarEnviado, rodadaDeRevisao, tirarEnviado, CHAVE_ENVIADOS } from "../src/revisao/comOJota.js";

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
  it("1ª entrega com conferir 'rodada 1' e nenhum ajuste de verdade: sem selo (o caso do 368)", () => {
    expect(rodadaDeRevisao(v("a", { conferir: { itens: 10, pendentes: 10, rodada: 1, ajustes: 0 } }))).toBe(null);
    expect(rodadaDeRevisao(v("a", { conferir: { itens: 3, pendentes: 3, rodada: 1, ajustes: 1 } }))).toBe(2);
    // ajuste pedido pelo chat (sem recado) mas a conversa contou a rodada: ainda mostra
    expect(rodadaDeRevisao(v("a", { conferir: { itens: 2, pendentes: 2, rodada: 2, ajustes: 0 } }))).toBe(3);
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

describe("aprovação mandada pelo celular (06/12/2026)", () => {
  it("fica apagada como 'aprovação enviada' até a lista dizer aprovado; recusada volta", () => {
    const m = marca({ id: "rv-9", origem: "cel", tipo: "aprovar" });
    expect(etapaDoVideo(v("a"), { marca: m, agora: AGORA })).toMatchObject({ etapa: "aprovacao", passo: 0, celular: true });
    expect(etapaDoVideo(v("a"), { marca: m, revisoes: { "rv-9": { ok: true } }, agora: AGORA })).toMatchObject({ etapa: "aprovacao", celular: false });
    expect(etapaDoVideo(v("a", { aprovado: "2026-12-06T16:59:50Z" }), { marca: m, agora: AGORA })).toBe(null);
    expect(etapaDoVideo(v("a"), { marca: m, revisoes: { "rv-9": { ok: false, erro: "x" } }, agora: AGORA })).toBe(null);
    // não vira "em ajuste" se a conversa mudar de emoji (📤 exportando etc.)
    expect(etapaDoVideo(v("a", { emoji: "🗄️", desde: "2026-12-06T16:59:30Z" }), { marca: m, agora: AGORA })).toBe(null);
  });
});

describe("a resposta do Mac fica na marca (06/12/2026)", () => {
  beforeEach(() => localStorage.clear());
  it("recusa guardada continua valendo quando a ponte para de publicar as respostas", () => {
    marcarEnviado("a", { desde: "2026-12-06T16:00:00Z", id: "rv-5", origem: "cel" }, AGORA);
    expect(anotarRespostas({ "rv-5": { ok: false, erro: "vídeo travado" } })).toBe(true);
    expect(anotarRespostas({ "rv-5": { ok: false, erro: "vídeo travado" } })).toBe(false); // não regrava à toa
    const m = lerEnviados().a;
    expect(m.recusa).toBe("vídeo travado");
    expect(etapaDoVideo(v("a"), { marca: m, revisoes: null, agora: AGORA })).toBe(null);
  });
  it("recebido guardado: deixa de dizer 'o Mac recebe em até um minuto'", () => {
    marcarEnviado("a", { desde: "2026-12-06T16:00:00Z", id: "rv-6", origem: "cel", tipo: "aprovar" }, AGORA);
    anotarRespostas({ "rv-6": { ok: true } });
    expect(etapaDoVideo(v("a"), { marca: lerEnviados().a, revisoes: null, agora: AGORA })).toMatchObject({ etapa: "aprovacao", celular: false });
  });
});

describe("as respostas que valem neste aparelho", () => {
  it("guardadas nas marcas e, por cima, as da nuvem", () => {
    const env = { a: { id: "r1", recusa: "travado" }, b: { id: "r2", recebido: true }, c: { id: null }, d: { id: "r4" } };
    expect(respostasDoMac(null, env)).toEqual({ r1: { ok: false, erro: "travado" }, r2: { ok: true } });
    expect(respostasDoMac({ r4: { ok: true } }, env).r4).toEqual({ ok: true });
  });
});
