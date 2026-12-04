import { describe, it, expect } from "vitest";
import { agenciaDe, aprovadosHoje, detalhe, emEdicao, etiqueta, nomeUnico, numeroETitulo, paraRevisar, porMes, quando, textoRender } from "../src/revisao/logica.js";

const v = (extra) => ({ slug: "x", cliente: "Lívia Prates", video: "353 · jan S02 · Título (Wide)", comp: "Livia353", travado: false, aprovado: null, notas: 0, conferir: null, emoji: "👀", titulo: "👀 WIDE · Lívia Prates (jan S02)", desde: "2026-12-04T03:00:00-03:00", criado: "2026-12-03T10:00:00Z", ...extra });

describe("Studio de revisão: um nome só para cada vídeo", () => {
  it("o nome é o da conversa de edição, sem o emoji; a agência sai dele", () => {
    expect(nomeUnico(v())).toBe("WIDE · Lívia Prates (jan S02)");
    expect(agenciaDe(v())).toBe("wide");
    expect(agenciaDe(v({ titulo: "✅ FÁBIO · Alice (alteração)" }))).toBe("fabio");
    expect(agenciaDe(v({ titulo: "✂️ WAD · Dr. Pedro" }))).toBe("wad");
    expect(nomeUnico(v({ titulo: "" }))).toBe("Lívia Prates"); // vídeo sem conversa ligada: fica o cliente
    expect(agenciaDe(v({ titulo: "", video: "10 · x" }))).toBe(null);
  });
  it("número e título saem do texto do vídeo, em todos os formatos que existem hoje", () => {
    expect(numeroETitulo("351 · dez S04 · Duas pacientes, resultados diferentes (Wide)")).toEqual({ num: "351", titulo: "Duas pacientes, resultados diferentes" });
    expect(numeroETitulo("359 · Teste de DNA-HPV (jan S03)")).toEqual({ num: "359", titulo: "Teste de DNA-HPV" });
    expect(numeroETitulo("358 · jan S04 (que parte desse ritual você dividiria com alguém?)")).toEqual({ num: "358", titulo: "que parte desse ritual você dividiria com alguém?" });
    expect(numeroETitulo("307 · Botox para as festas")).toEqual({ num: "307", titulo: "Botox para as festas" });
    expect(numeroETitulo("Teste do painel (material 295)")).toEqual({ num: "", titulo: "Teste do painel (material 295)" });
    expect(detalhe(v())).toBe("353 · Título");
  });
});

describe("Studio de revisão: listas", () => {
  const lista = { videos: [
    v({ slug: "a", desde: "2026-12-03T20:00:00-03:00" }),
    v({ slug: "b", desde: "2026-12-04T03:00:00-03:00" }),
    v({ slug: "aprovado", aprovado: "2026-12-04T12:00:00-03:00", emoji: "✅" }),
    v({ slug: "travado", travado: true }),
    v({ slug: "editando", emoji: "✂️" }),
  ], conversas: [
    { titulo: "✂️ WIDE · Spa (jan S03)", emoji: "✂️", desde: "2026-12-04T11:00:00-03:00" },
    { titulo: "👀 WIDE · Outro", emoji: "👀", desde: "2026-12-04T10:00:00-03:00" },
    { titulo: "✅ WAD · Pronto", emoji: "✅", desde: "2026-12-04T09:00:00-03:00" },
    { titulo: "⏸ WAD · Na fila", emoji: "⏸", desde: "2026-12-04T12:00:00-03:00" },
  ] };
  it("para revisar: só os 👀 que não foram aprovados nem travados, do mais novo para o mais antigo", () => {
    expect(paraRevisar(lista).map((x) => x.slug)).toEqual(["b", "a"]);
    expect(paraRevisar(null)).toEqual([]);
  });
  it("em edição: as conversas que o Jota ainda está mexendo (não as 👀 nem as ✅)", () => {
    expect(emEdicao(lista).map((c) => [c.nome, c.texto, c.ag])).toEqual([["WAD · Na fila", "na fila", "wad"], ["WIDE · Spa (jan S03)", "Jota editando", "wide"]]);
  });
  it("aprovados hoje e todos por mês", () => {
    expect(aprovadosHoje(lista, "2026-12-04").map((x) => x.slug)).toEqual(["aprovado"]);
    expect(aprovadosHoje(lista, "2026-12-05")).toEqual([]);
    expect(porMes(lista)[0]).toMatchObject({ mes: "dezembro de 2026" });
    expect(porMes(lista)[0].videos).toHaveLength(5);
  });
  it("a etiqueta é a mesma no Mac e no celular", () => {
    expect(etiqueta(v())).toEqual({ texto: "1ª revisão", tom: "nota" });
    expect(etiqueta(v({ conferir: { itens: 3, pendentes: 2, rodada: 2 } })).texto).toBe("conferir · 2 itens");
    expect(etiqueta(v({ conferir: { itens: 3, pendentes: 1, rodada: 2 } })).texto).toBe("conferir · 1 item");
    expect(etiqueta(v({ conferir: { itens: 3, pendentes: 0, rodada: 2 } })).texto).toBe("conferido");
  });
  it("quando: hoje, ontem e data", () => {
    const agora = new Date(2026, 11, 4, 13, 0);
    expect(quando(new Date(2026, 11, 4, 3, 46).toISOString(), agora)).toBe("hoje 03:46");
    expect(quando(new Date(2026, 11, 3, 20, 35).toISOString(), agora)).toBe("ontem 20:35");
    expect(quando(new Date(2026, 11, 1, 9, 0).toISOString(), agora)).toBe("01/12");
    expect(quando(null, agora)).toBe("");
  });
});

describe("Studio de revisão: aviso de render", () => {
  const videos = [v()];
  it("mostra o vídeo, a pista, se é urgente, quanto falta e quantos esperam", () => {
    expect(textoRender({ agora: { comp: "Livia353", pista: "rapida", urgente: true, restanteMs: 70000 }, espera: 1 }, videos))
      .toEqual({ titulo: "Renderizando · 353 · Lívia Prates (jan S02)", linha: "pista rápida · urgente · falta ~1 min", espera: 1 });
    expect(textoRender({ agora: { comp: "Outra", pista: "normal", urgente: false, restanteMs: 0 }, espera: 0 }, videos))
      .toEqual({ titulo: "Renderizando · Outra", linha: "pista normal", espera: 0 });
  });
  it("sem vídeo renderizando não há aviso de render", () => {
    expect(textoRender({ agora: null, espera: 0 }, videos)).toBe(null);
    expect(textoRender(undefined, videos)).toBe(null);
  });
});
