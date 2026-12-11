import { describe, expect, it } from "vitest";
import { painelComJota, perguntaDoJota, prontasNovas, quemPrecisa, ESPERANDO_RESPOSTA } from "../src/jota/painel.js";
import { listaDoJota } from "../src/jota/logica.js";

const lista = listaDoJota([
  { id: "a", titulo: "✂️ WIDE · Marcelle Garboggini (dez S02)" },
  { id: "b", titulo: "🔁 WAD · Natália Bitant (vídeo 20)" },
  { id: "c", titulo: "⏳ FÁBIO · Andressa 5" },
  { id: "d", titulo: "⏸ WIDE · Kelen 6" },
  { id: "e", titulo: "👀 FÁBIO · Andressa Stefanello 4" },
]);

describe("painel Com o Jota (Revisão no Mac)", () => {
  it("junta o render ao cartão do vídeo que está editando, e o resto vai para renders e envios", () => {
    const renders = [
      { chave: "n-x", video: "WAD · Natália Bitant (vídeo 20)", pct: 62.4, min: 3, tipo: "previa" },
      { chave: "r-y", video: "WIDE · Kelen 5", nome: "Kelen 5", pct: 34, min: null, tipo: "celular" },
    ];
    const p = painelComJota({ lista, renders, agoras: { conversas: { a: { agora: "animando o título" } } } });
    expect(p.editando.map((x) => x.id).sort()).toEqual(["a", "b"]);
    const nat = p.editando.find((x) => x.id === "b");
    expect(nat).toMatchObject({ ag: "wad", pct: 62.4, min: 3, render: "Prévia para revisar 62%" });
    expect(p.editando.find((x) => x.id === "a")).toMatchObject({ ag: "wide", pct: null, agora: "animando o título" });
    expect(p.envios).toHaveLength(1);
    expect(p.envios[0].titulo).toBe("Cópia para o celular · Kelen 5");
    expect(p.fila.map((x) => x.id)).toEqual(["c", "d"]);
    expect(p.resumo).toBe("editando 2 · 1 render · 2 na fila");
  });
  it("sem nada: tudo vazio, sem quebrar", () => {
    expect(painelComJota({ lista: null })).toMatchObject({ editando: [], envios: [], fila: [], resumo: "editando 0 · 0 na fila" });
  });
});

describe("O Jota precisa de você", () => {
  it("pergunta aberta na conversa do Jota", () => {
    const falas = [{ q: "j", texto: "❓ O Jota está te perguntando. Responda no Claude…\n❓ Qual música usar?" }];
    expect(perguntaDoJota(falas)?.texto).toBe("Qual música usar?");
    expect(perguntaDoJota([{ q: "j", texto: "❓ Qual música?\n✅ Você respondeu: a 2" }])).toBeNull();
    expect(perguntaDoJota([...falas, { q: "j", texto: "Beleza, seguindo." }])).toBeNull();
  });
  it("conversa filha parada no cartão de pergunta", () => {
    const q = quemPrecisa({ lista, agoras: { conversas: { b: { agora: ESPERANDO_RESPOSTA } } }, falas: [] });
    expect(q).toHaveLength(1);
    expect(q[0]).toMatchObject({ id: "b", nome: "WAD · Natália Bitant (vídeo 20)" });
    // parada esperando não aparece como "agora" no cartão de edição
    expect(painelComJota({ lista, agoras: { conversas: { b: { agora: ESPERANDO_RESPOSTA } } } }).editando.find((x) => x.id === "b").agora).toBeNull();
  });
  it("ficou pronta: só o que entrou depois da primeira leitura", () => {
    const um = prontasNovas(null, lista);
    expect(um.novas).toEqual([]);
    const outra = listaDoJota([{ id: "e", titulo: "👀 X" }, { id: "f", titulo: "👀 FÁBIO · Nova" }]);
    expect(prontasNovas(um.ids, outra).novas.map((x) => x.id)).toEqual(["f"]);
  });
});
