import { describe, expect, it } from "vitest";
import { atalhosDePergunta, etapasEmBolinhas, linhaDoTempo, primeiraFrase, relogioDaFala, resumoDaEdicao, separadorDaHora, separadores } from "../src/jota/olhinho.js";
import { videoDaConversa } from "../src/revisao/comOJota.js";

const videos = [
  { slug: "caio", titulo: "👀 WIDE · Dr. Caio Nery (dez S01)", video: "392 · dez S01 · Olheiras (Wide)", conferir: { rodada: 1, ajustes: 1 } },
  { slug: "livia", titulo: "👀 WIDE · Dra. Lívia Prates (jan S01)", video: "401 · jan S01 · Melasma" },
];

describe("videoDaConversa", () => {
  it("acha pelo nome, sem emoji e sem acento", () => {
    expect(videoDaConversa("WIDE · Dr. Caio Nery (dez S01)", videos)?.slug).toBe("caio");
    expect(videoDaConversa("✂️ wide · dr. caio nery (dez s01)", videos)?.slug).toBe("caio");
  });
  it("a conversa de ajustes acha o mesmo vídeo", () => {
    expect(videoDaConversa("WIDE · Dra. Livia Prates (jan S01 · ajustes)", videos)?.slug).toBe("livia");
  });
  it("sem igualdade não inventa", () => {
    expect(videoDaConversa("WIDE · Dr. Caio", videos)).toBeNull();
    expect(videoDaConversa("", videos)).toBeNull();
    expect(videoDaConversa("WIDE · Dr. Caio Nery (dez S01)", null)).toBeNull();
  });
});

describe("primeiraFrase", () => {
  it("separa a primeira frase do resto", () => {
    expect(primeiraFrase("Cortes feitos e legenda aplicada. Vou renderizar agora.")).toEqual({ titulo: "Cortes feitos e legenda aplicada", resto: "Vou renderizar agora." });
  });
  it("sem ponto, fica tudo no título", () => {
    expect(primeiraFrase("**Pronto**")).toEqual({ titulo: "Pronto", resto: "" });
  });
});

describe("etapasEmBolinhas", () => {
  it("dá o rótulo de cada etapa e ignora lixo", () => {
    const e = etapasEmBolinhas({ lista: [{ nome: "Leitura", estado: "feita" }, { nome: "Cortes", estado: "fazendo" }, { nome: "Render", estado: "?" }, null] });
    expect(e.map((x) => [x.nome, x.estado, x.rotulo])).toEqual([["Leitura", "feita", "feito"], ["Cortes", "fazendo", "agora"], ["Render", "pendente", "a seguir"]]);
    expect(etapasEmBolinhas(null)).toEqual([]);
  });
});

const agora = Date.parse("2026-12-11T22:40:00");
const filha = {
  titulo: "WIDE · Dr. Caio Nery (dez S01)", trabalhando: true, agora: "Renderizando: o vídeo final", ultimo: "2026-12-11T22:39:00",
  etapas: { lista: [{ nome: "Leitura", estado: "feita" }, { nome: "Cortes", estado: "feita" }, { nome: "Render", estado: "fazendo" }, { nome: "Entrega", estado: "pendente" }], agora: "Render" },
  itens: [
    { id: "1", q: "ev", t: "2026-12-11T22:00:00", texto: "Leia o briefing", de: "Briefing" },
    { id: "2", q: "p", t: "2026-12-11T22:05:00", texto: "Lendo: roteiro.md", tipo: "ler" },
    { id: "3", q: "p", t: "2026-12-11T22:06:00", texto: "Cortando: bruto 1", tipo: "editar" },
    { id: "4", q: "j", t: "2026-12-11T22:20:00", texto: "Cortes feitos. Vou renderizar." },
  ],
};

describe("linhaDoTempo", () => {
  it("mostra o que fez, o agora e o que falta, nessa ordem", () => {
    const l = linhaDoTempo(filha, agora);
    expect(l.map((x) => x.tipo)).toEqual(["feito", "feito", "feito", "agora", "depois"]);
    expect(l[0].titulo).toBe("Briefing do Jota");
    expect(l[1].passos).toHaveLength(2); // os passos ficam juntos num item que abre
    expect(l[2].titulo).toBe("Cortes feitos");
    expect(l[3].hora).toBe("agora");
    expect(l[4].titulo).toBe("Entrega");
  });
  it("esperando resposta vira parado", () => {
    const l = linhaDoTempo({ ...filha, trabalhando: false, agora: "esperando sua resposta" }, agora);
    expect(l.some((x) => x.tipo === "parado")).toBe(true);
  });
  it("sem conversa ou não achada, nada", () => {
    expect(linhaDoTempo(null)).toEqual([]);
    expect(linhaDoTempo({ naoAchei: true })).toEqual([]);
  });
});

describe("resumoDaEdicao", () => {
  const item = { id: "x", nome: "WIDE · Dr. Caio Nery (dez S01)", etiqueta: "editando", desde: "2026-12-11T22:00:00" };
  const detalhe = { caio: { notasEdicao: { entrega: "a", notas: [{ tipo: "escolha", texto: "Trilha calma" }, { tipo: "olhe", texto: "Confira o logo", de: 33 }, { tipo: "olhe", texto: "Outro" }] } } };
  it("junta capa, número, rodada, minutos e notas", () => {
    const s = resumoDaEdicao({ item, filha, lista: { videos }, detalhe, capas: { caio: "data:capa" }, renders: [{ slug: "caio", pct: 60, min: 6 }], agora });
    expect(s.nome).toBe("Dr. Caio Nery (dez S01)");
    expect(s.cima).toBe("WIDE · 392 · Olheiras");
    expect(s.rodada).toBe(2);
    expect(s.capa).toBe("data:capa");
    expect(s.min).toBe(6);
    expect(s.hora).toBe("22:46");
    expect(s.pct).toBe(60);
    expect(s.escolha).toEqual({ texto: "Trilha calma", mais: 0 });
    expect(s.recado).toMatchObject({ texto: "Confira o logo", de: 33, mais: 1 });
    expect(s.sub).toBe("editando · desde 22:00");
  });
  it("sem render, sem minutos; o quanto andou vem das etapas", () => {
    const s = resumoDaEdicao({ item, filha, lista: { videos }, agora });
    expect(s.min).toBeNull();
    expect(s.hora).toBeNull();
    expect(s.pct).toBeCloseTo((100 * 2.5) / 4);
  });
  it("a marca de envio deste aparelho vira 'seu pedido das'", () => {
    const s = resumoDaEdicao({ item, filha, lista: { videos }, enviados: { caio: { em: "2026-12-11T22:31:00", tipo: "ajustes" } }, agora });
    expect(s.sub).toBe("seu pedido das 22:31");
  });
  it("vídeo não achado: sem capa e sem notas, sem quebrar", () => {
    const s = resumoDaEdicao({ item: { id: "y", nome: "WAD · Clínica Sorriso (cortes)" }, filha: null, lista: { videos }, detalhe, agora });
    expect(s.capa).toBeNull();
    expect(s.escolha).toBeNull();
    expect(s.ag).toBe("wad");
    expect(s.linha).toEqual([]);
  });
});

describe("conversa", () => {
  it("atalhos: fila, quanto falta e o primeiro vídeo editando", () => {
    expect(atalhosDePergunta({ editando: [{ nome: "Spa Jardim (jan S03)" }] })).toEqual(["Como está a fila?", "Quanto falta?", "E o vídeo de Spa Jardim?"]);
    expect(atalhosDePergunta(null)).toEqual(["Como está a fila?", "Quanto falta?"]);
  });
  it("separador: hoje, ontem e data", () => {
    const hoje = new Date("2026-12-11T23:00:00");
    expect(separadorDaHora("2026-12-11T21:58:00", hoje)).toBe("hoje, 21:58");
    expect(separadorDaHora("2026-12-10T09:05:00", hoje)).toBe("ontem, 09:05");
    expect(separadorDaHora("2026-12-01T09:05:00", hoje)).toBe("01/12, 09:05");
    expect(separadorDaHora("lixo", hoje)).toBe("");
  });
  it("separadores só na primeira fala e depois de meia hora", () => {
    const b = [
      { id: "a", m: { t: "2026-12-11T21:00:00" } }, { id: "b", m: { t: "2026-12-11T21:10:00" } },
      { id: "c", tipo: "passos", de: "2026-12-11T21:50:00" }, { id: "d", m: { t: "2026-12-11T21:55:00" } },
    ];
    expect(Object.keys(separadores(b, new Date("2026-12-11T23:00:00")))).toEqual(["a", "c"]);
  });
  it("relógio da fala", () => {
    expect(relogioDaFala(7400)).toBe("0:07");
    expect(relogioDaFala(65000)).toBe("1:05");
  });
});
