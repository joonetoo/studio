// Etapa 8 (11/12/2026): tempos novos da ponte. Com a ponte antiga (sem os campos), tudo igual a antes.
import { describe, expect, it } from "vitest";
import { minDoPrevisto, minJunto, painelComJota } from "../src/jota/painel.js";
import { listaDoJota } from "../src/jota/logica.js";
import { andamentosAgora } from "../src/revisao/logica.js";
import { resumoDaEdicao } from "../src/jota/olhinho.js";

const AGORA = Date.parse("2026-12-11T15:00:00Z");
const daqui = (min) => new Date(AGORA + min * 60000).toISOString();
const lista = listaDoJota([
  { id: "a", titulo: "✂️ WIDE · Marcelle Garboggini (dez S02)" },
  { id: "b", titulo: "🔁 WAD · Natália Bitant (vídeo 20)" },
  { id: "c", titulo: "⏳ FÁBIO · Andressa 5" },
]);

describe("minDoPrevisto e minJunto", () => {
  it("vira minutos que faltam; some sem dado, com lixo ou com a hora já passada", () => {
    expect(minDoPrevisto(daqui(12), AGORA)).toBe(12);
    expect(minDoPrevisto(null, AGORA)).toBeNull();
    expect(minDoPrevisto("lixo", AGORA)).toBeNull();
    expect(minDoPrevisto(daqui(-5), AGORA)).toBeNull();
    expect(minDoPrevisto(daqui(0.2), AGORA)).toBeNull();
  });
  it("fica com o maior dos dois; um só passa; nenhum dá null", () => {
    expect(minJunto(3, 20)).toBe(20);
    expect(minJunto(9, 4)).toBe(9);
    expect(minJunto(null, 7)).toBe(7);
    expect(minJunto(5, null)).toBe(5);
    expect(minJunto(null, null)).toBeNull();
  });
});

describe("andamentosAgora (render.andamentos da ponte nova)", () => {
  it("ponte antiga (sem o campo) ou lixo: lista vazia", () => {
    expect(andamentosAgora(null)).toEqual([]);
    expect(andamentosAgora({ fila: [] })).toEqual([]);
    expect(andamentosAgora({ andamentos: "x" })).toEqual([]);
    expect(andamentosAgora({ andamentos: [null, { tipo: "outro", nome: "x" }, { tipo: "drive", nome: "  " }] })).toEqual([]);
  });
  it("Joel, 11/12: nada de Drive na tela (subida nem etapa de cópia/conferência no Drive)", () => {
    expect(andamentosAgora({ andamentos: [
      { tipo: "drive", nome: "Drive Marcelle S02", etapa: "Subindo para o Drive" },
      { tipo: "trabalho", nome: "zip andressa", etapa: "Copiando para o Drive", pct: 40 },
      { tipo: "trabalho", nome: "zip andressa", etapa: "Conferindo a cópia no Drive" },
    ] })).toEqual([]);
    expect(andamentosAgora({ andamentos: [{ tipo: "trabalho", nome: "zip andressa", etapa: "Montando o zip", pct: 30 }] }).map((x) => x.titulo)).toEqual(["Montando o zip · zip andressa"]);
  });
  it("trabalho com % e tempo: limita o % e arredonda os minutos", () => {
    const [a] = andamentosAgora({ andamentos: [{ tipo: "trabalho", nome: "zip", etapa: "Compactando", pct: 140, restanteMs: 125000 }] });
    expect(a).toMatchObject({ titulo: "Compactando · zip", pct: 100, min: 2, estado: "100%", tipo: "trabalho" });
  });
});

describe("painelComJota com os campos novos", () => {
  it("sem previsto nem outros: igual a antes", () => {
    const p = painelComJota({ lista, agoras: { conversas: { a: { agora: "animando o título" } } }, agora: AGORA });
    expect(p.editando.find((x) => x.id === "a")).toMatchObject({ agora: "animando o título", min: null });
    expect(p.envios).toEqual([]);
    expect(p.resumo).toBe("editando 2 · 1 na fila");
  });
  it("previsto vira ~min no cartão de quem está editando, e a frase 'agora' continua", () => {
    const p = painelComJota({ lista, agoras: { conversas: { a: { agora: "cortando", previsto: daqui(18) } } }, agora: AGORA });
    expect(p.editando.find((x) => x.id === "a")).toMatchObject({ agora: "cortando", min: 18 });
  });
  it("com render do mesmo vídeo, fica o maior tempo", () => {
    const renders = [{ chave: "n-x", video: "WAD · Natália Bitant (vídeo 20)", pct: 50, min: 3, tipo: "previa" }];
    const p = painelComJota({ lista, renders, agoras: { conversas: { b: { previsto: daqui(25) } } }, agora: AGORA });
    expect(p.editando.find((x) => x.id === "b").min).toBe(25);
  });
  it("outros (zip) entram em renders e envios e contam à parte no resumo; Drive não", () => {
    const outros = andamentosAgora({ andamentos: [{ tipo: "drive", nome: "Drive Kelen 6" }, { tipo: "trabalho", nome: "zip Kelen 6", etapa: "Montando o zip" }] });
    const renders = [{ chave: "r-y", video: "WIDE · Kelen 5", pct: 34, min: null, tipo: "celular" }];
    const p = painelComJota({ lista, renders, outros, agora: AGORA });
    expect(p.envios.map((x) => x.estado)).toEqual(["34%", "rodando"]);
    expect(p.resumo).toBe("editando 2 · 1 render · 1 envio · 1 na fila");
    expect([p.nRenders, p.nEnviando]).toEqual([1, 1]);
  });
});

describe("Drive não conta como envio (print 25 do Joel, 11/12)", () => {
  it("só subidas ao Drive (as 2 SEMANA presas): nada em Renders e envios e o resumo sem 'envios'", () => {
    const outros = andamentosAgora({ andamentos: [
      { tipo: "drive", nome: "Drive SEMANA 03.mp4", etapa: "Subindo para o Drive", desdeMs: 8_500_000 },
      { tipo: "drive", nome: "Drive SEMANA 04.mp4", etapa: "Subindo para o Drive", desdeMs: 5_900_000 },
    ] });
    const p = painelComJota({ lista: [], outros, agora: AGORA });
    expect(p.envios).toEqual([]);
    expect(p.nEnviando).toBe(0);
    expect(p.resumo).not.toMatch(/envio/);
  });
});

describe("olhinho com previsto", () => {
  it("mostra ~min sem render; sem previsto continua null", () => {
    const item = { id: "a", nome: "WIDE · Marcelle Garboggini (dez S02)" };
    expect(resumoDaEdicao({ item, previsto: daqui(30), agora: AGORA }).min).toBe(30);
    expect(resumoDaEdicao({ item, agora: AGORA }).min).toBeNull();
  });
});
