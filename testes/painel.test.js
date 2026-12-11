import { describe, expect, it } from "vitest";
import { copiasAgora, painelComJota, perguntaDoJota, prontasNovas, quemPrecisa, ESPERANDO_RESPOSTA } from "../src/jota/painel.js";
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

// (Joel, 11/12/2026) a cópia do celular etapa por etapa no "Com o Jota": no card em Editando ou em "Renders e envios"
describe("cópia do celular no Com o Jota", () => {
  const agora = Date.parse("2026-12-11T17:00:00Z");
  const em = (s) => new Date(agora - s * 1000).toISOString();
  const videos = [
    { slug: "a", titulo: "WIDE · Ana (dez S03)" },
    { slug: "b", titulo: "Fábio · Bruno 12 03" },
    { slug: "c", titulo: "WAD · Caio · Vídeo 2" },
    { slug: "d", titulo: "WIDE · Dora (jan S01)", aprovado: true },
    { slug: "e", titulo: "WIDE · Eva (jan S01)" },
  ];
  const detalhe = { b: { preparo: { etapa: "esperando", pos: 1 } }, c: { copia: { arq: "c/v.mp4" } }, e: {} };
  const andamento = { a: { etapa: "convertendo", pct: 45, falta: 42, em: em(2) }, d: { etapa: "convertendo", pct: 10, em: em(1) } };
  const copias = copiasAgora({ videos, detalhe, chave: { todos: true, ligados: new Set() }, andamento, agora });
  it("só as etapas que andam; aprovado, pronto de antes e 'subindo…' sem número ficam fora", () => {
    expect(copias.map((c) => [c.slug, c.tipo, c.texto, c.curto])).toEqual([
      ["a", "convertendo", "convertendo · 45% · ~40 s", "45%"],
      ["b", "esperando", "esperando a fila do Jota · nº 1", "na fila"],
    ]);
    expect(copiasAgora({ videos: null })).toEqual([]);
  });
  it("pronto e falha aparecem; Mac desligado não", () => {
    const c = copiasAgora({ videos, detalhe: { a: { copia: { arq: "a/v.mp4" } } }, chave: { todos: true, ligados: new Set() }, agora,
      andamento: { a: { etapa: "pronto", levou: 70, em: em(5) }, e: { etapa: "falhou", motivo: "sem internet?", em: em(5) } } });
    expect(c.map((x) => [x.slug, x.curto, x.texto])).toEqual([["a", "pronto ✓", "no celular ✓ · levou 1 min 10 s"], ["e", "não subiu", "não subiu · sem internet? · tenta de novo"]]);
    expect(copiasAgora({ videos, detalhe, chave: { todos: true, ligados: new Set() }, andamento, agora, macLigado: false })).toEqual([]);
  });
  it("vídeo em Editando: a cópia vai no card dele; o resto vai para Renders e envios", () => {
    const lista = { grupos: [{ id: "fazendo", itens: [{ id: "x1", nome: "WIDE · Ana (dez S03)", etiqueta: "ajustes" }] }] };
    const p = painelComJota({ lista, copias, agora });
    expect(p.editando[0].copia).toEqual({ texto: "convertendo · 45% · ~40 s", pct: 45, tipo: "convertendo" });
    expect(p.envios.map((x) => [x.titulo, x.estado, x.detalhe, x.pct])).toEqual([["Cópia para o celular · Bruno 12 03", "na fila", "esperando a fila do Jota · nº 1", 0]]);
    expect(p.nEnviando).toBe(1);
    expect(p.resumo).toBe("editando 1 · 1 envio · 0 na fila");
    expect(painelComJota({ lista, agora }).editando[0].copia).toBe(null); // sem cópias: como antes
  });
});

// (Joel, 11/12/2026, print 18) "pronto ✓" preso em Renders e envios: a coluna segue a mesma regra do card
describe("pronto some da coluna em 1 min, igual ao card", () => {
  const t0 = Date.parse("2026-12-11T17:17:19.322Z");
  const videos = [{ slug: "marcelle-dez-s02", titulo: "WIDE · Marcelle Garboggini (dez S02)" }];
  const detalhe = { "marcelle-dez-s02": { copia: { arq: "marcelle-dez-s02/v-1.mp4" } } };
  const andamento = { "marcelle-dez-s02": { etapa: "pronto", levou: 71, em: "2026-12-11T17:17:19.322Z" } };
  const chave = { todos: true, ligados: new Set() };
  const envios = (agora) => painelComJota({ lista: { grupos: [] }, copias: copiasAgora({ videos, detalhe, chave, andamento, agora }), agora }).envios;
  it("até 1 min: 'pronto ✓' com barra verde cheia; depois some", () => {
    expect(envios(t0 + 30000)).toMatchObject([{ estado: "pronto ✓", detalhe: "no celular ✓ · levou 1 min 11 s", pct: 100, ag: "pronto" }]);
    expect(envios(t0 + 61000)).toEqual([]);
    expect(envios(t0 + 10 * 60000)).toEqual([]);
  });
  it("convertendo parado (a ponte caiu) também some da coluna", () => {
    const parado = { "marcelle-dez-s02": { etapa: "convertendo", pct: 40, em: "2026-12-11T17:17:19.322Z" } };
    const c = (agora) => copiasAgora({ videos, detalhe: {}, chave, andamento: parado, agora });
    expect(c(t0 + 5000)).toHaveLength(1);
    expect(c(t0 + 2 * 60000)).toEqual([]);
  });
});
