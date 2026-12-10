import { describe, it, expect } from "vitest";
import { aReenviar, blocos, conversaNaTela, emojiDe, enviadasQueFicam, estadoDoJota, horaDaFala, listaDoJota, nomeDaConversa, pedacos } from "../src/jota/logica.js";

const conv = (titulo, desde, emoji = "") => ({ id: titulo, titulo, emoji, desde });

describe("lista do Jota", () => {
  it("o emoji do título manda; concluídas ficam de fora", () => {
    expect(emojiDe(conv("✅ WAD · Ferlin", "", "👀"))).toBe("✅");
    expect(emojiDe(conv("⏸️ WAD · João", "", "⏸️"))).toBe("⏸");
    expect(nomeDaConversa(conv("🔁 WAD · Isabella Vaz (vídeo 1 · ajustes)"))).toBe("WAD · Isabella Vaz (vídeo 1 · ajustes)");
  });
  it("separa em grupos e conta", () => {
    const { grupos, contas } = listaDoJota([
      conv("🔁 WAD · A", "2026-12-04T19:00:00Z"), conv("📤 WAD · B", "2026-12-04T20:00:00Z"),
      conv("⏳ WIDE · C", "2026-12-04T18:00:00Z"), conv("⏳ WIDE · D", "2026-12-04T17:00:00Z"),
      conv("👀 WIDE · E", "2026-12-04T17:00:00Z"), conv("✅ WIDE · F", "2026-12-04T17:00:00Z"), conv("⏸️ WAD · G", "2026-11-30T17:00:00Z"),
    ]);
    expect(contas).toEqual({ fazendo: 2, voce: 1, esperando: 2, fila: 1 });
    expect(grupos[0].itens.map((x) => x.nome)).toEqual(["WAD · B", "WAD · A"]); // mais recente em cima
    expect(grupos[2].itens.map((x) => x.nome)).toEqual(["WIDE · D", "WIDE · C"]); // quem chegou primeiro sai primeiro
    expect(grupos[0].itens[0]).toMatchObject({ emoji: "📤", etiqueta: "exportando", viva: true });
    expect(listaDoJota(undefined).contas).toEqual({ fazendo: 0, voce: 0, esperando: 0, fila: 0 });
  });
  it("estado do Jota numa frase", () => {
    expect(estadoDoJota({ contas: { fazendo: 1 }, acordado: true }).tom).toBe("trabalhando");
    expect(estadoDoJota({ contas: {}, renders: 1, acordado: true }).tom).toBe("trabalhando");
    expect(estadoDoJota({ contas: { esperando: 2 }, acordado: true }).tom).toBe("esperando");
    expect(estadoDoJota({ contas: {}, acordado: true }).tom).toBe("livre");
    expect(estadoDoJota({ contas: { fazendo: 3 }, acordado: false }).tom).toBe("fora");
  });
});

describe("conversa no app", () => {
  const espelho = { mensagens: [{ id: "1", q: "j", texto: "oi" }, { id: "2", q: "e", texto: "pausa a Wide", pedido: "p1" }] };
  it("mensagem nossa some da lista de a caminho quando aparece na conversa", () => {
    const enviadas = [{ id: "p1", criado: "2026-12-04T22:00:00Z", texto: "pausa a Wide" }, { id: "p2", criado: "2026-12-04T22:01:00Z", texto: "e a WAD?" }];
    const tela = conversaNaTela(espelho, enviadas, { entregues: { p2: { caixa: "x", jota: null } } });
    expect(tela.map((m) => m.id)).toEqual(["1", "2", "p2"]);
    expect(tela[2]).toMatchObject({ q: "e", situacao: "no-mac" });
    expect(conversaNaTela(espelho, [{ id: "p3", criado: "x", texto: "a", naNuvem: true }], {})[2].situacao).toBe("na-nuvem");
    expect(conversaNaTela(null, [{ id: "p4", texto: "a", falhou: true }], null)[0].situacao).toBe("falhou");
  });
  it("mensagem que não apareceu na conversa fica na hora dela, e a lida à mão não é 'entregue ✓' (10/12)", () => {
    const espelho = { mensagens: [
      { id: "a", q: "e", t: "2026-12-10T22:10:00Z", texto: "antes" },
      { id: "b", q: "j", t: "2026-12-10T22:22:40Z", texto: "Recebi sim" },
      { id: "c", q: "j", t: "2026-12-10T22:44:00Z", texto: "depois" },
    ] };
    const enviadas = [{ id: "p1", criado: "2026-12-10T22:20:22.906Z", texto: "Recebeu minha msg?", naNuvem: true }];
    const tela = conversaNaTela(espelho, enviadas, { entregues: { p1: { caixa: "x", jota: "2026-12-10T22:20:24Z", aMao: true } } });
    expect(tela.map((m) => m.id)).toEqual(["a", "p1", "b", "c"]);
    expect(tela[1].situacao).toBe("a-mao");
    const normal = conversaNaTela(espelho, enviadas, { entregues: { p1: { caixa: "x", jota: "2026-12-10T22:20:30Z" } } });
    expect(normal[1].situacao).toBe("entregue");
    const acordando = conversaNaTela(espelho, enviadas, { entregues: { p1: { caixa: "x", jota: null, acordando: true } } });
    expect(acordando[1].situacao).toBe("acordando");
    const nova = conversaNaTela(espelho, [{ id: "p2", criado: "2026-12-10T23:00:00Z", texto: "oi", naNuvem: true }], {});
    expect(nova.map((m) => m.id)).toEqual(["a", "b", "c", "p2"]);
  });
  it("o aparelho esquece as enviadas que já apareceram ou são de ontem", () => {
    const agora = Date.parse("2026-12-05T12:00:00Z");
    const fica = enviadasQueFicam([{ id: "p1", criado: "2026-12-05T11:00:00Z" }, { id: "p2", criado: "2026-12-05T11:30:00Z" }, { id: "p3", criado: "2026-12-03T11:00:00Z" }], espelho, agora);
    expect(fica.map((p) => p.id)).toEqual(["p2"]);
  });
  it("esquece a entregue que o zerar tirou do espelho e a lida à mão; guarda a que ainda está a caminho (10/12)", () => {
    const agora = Date.parse("2026-12-10T23:00:00Z");
    const espelho = { mensagens: [{ id: "a", q: "j", t: "2026-12-10T22:53:24Z", texto: "oi" }] };
    const env = [
      { id: "antes", criado: "2026-12-10T22:30:00Z" }, // entregue antes do zerar
      { id: "amao", criado: "2026-12-10T22:20:22Z" }, // lida à mão
      { id: "indo", criado: "2026-12-10T22:30:00Z" }, // ainda na caixinha
      { id: "nova", criado: "2026-12-10T22:59:00Z" }, // entregue agora, espelho ainda não mostrou
    ];
    const mac = { entregues: { antes: { caixa: "x", jota: "2026-12-10T22:30:05Z" }, amao: { caixa: "x", jota: "x", aMao: true }, indo: { caixa: "x", jota: null }, nova: { caixa: "x", jota: "2026-12-10T22:59:02Z" } } };
    expect(enviadasQueFicam(env, espelho, agora, mac).map((p) => p.id)).toEqual(["indo", "nova"]);
    expect(enviadasQueFicam(env, { mensagens: [] }, agora, mac).map((p) => p.id)).toEqual(["antes", "indo", "nova"], "espelho vazio: não decide pelo zerar");
    expect(enviadasQueFicam(env, espelho, agora).length).toBe(4, "sem o Mac, como antes");
  });
  it("hora da fala", () => {
    const agora = new Date(2026, 11, 4, 21, 0);
    expect(horaDaFala(new Date(2026, 11, 4, 19, 41).toISOString(), agora)).toBe("19:41");
    expect(horaDaFala(new Date(2026, 11, 3, 8, 5).toISOString(), agora)).toBe("ontem 08:05");
    expect(horaDaFala(new Date(2026, 10, 30, 8, 5).toISOString(), agora)).toBe("30/11 08:05");
    expect(horaDaFala(null, agora)).toBe("");
  });
});

describe("texto do Jota sem HTML", () => {
  it("parágrafos, listas, tabela e código", () => {
    const b = blocos("Pronto.\n\n| Vídeo | Situação |\n|---|---|\n| 363 | exportando |\n\n- um\n- dois\n\n1. primeiro\n\n```\nnpm test\n```\n## Título");
    expect(b.map((x) => x.tipo)).toEqual(["p", "tabela", "ul", "ol", "codigo", "h"]);
    expect(b[1]).toEqual({ tipo: "tabela", cab: ["Vídeo", "Situação"], corpo: [["363", "exportando"]] });
    expect(b[2].itens).toEqual(["um", "dois"]);
    expect(b[4].texto).toBe("npm test");
  });
  it("negrito, código e links (só http)", () => {
    expect(pedacos("o **362** em `src` https://x.com/a e [card](https://trello.com/c/1) javascript:alert(1)")).toEqual([
      { t: "txt", v: "o " }, { t: "b", v: "362" }, { t: "txt", v: " em " }, { t: "code", v: "src" }, { t: "txt", v: " " },
      { t: "a", v: "https://x.com/a", href: "https://x.com/a" }, { t: "txt", v: " e " }, { t: "a", v: "card", href: "https://trello.com/c/1" },
      { t: "txt", v: " javascript:alert(1)" },
    ]);
  });
  it("endereço dentro de código vira link; o ponto do fim da frase fica fora do link", () => {
    expect(pedacos("a pasta: `https://drive.google.com/drive/folders/1Iyt`.")).toEqual([
      { t: "txt", v: "a pasta: " }, { t: "a", v: "https://drive.google.com/drive/folders/1Iyt", href: "https://drive.google.com/drive/folders/1Iyt", code: true },
      { t: "txt", v: "." },
    ]);
    expect(pedacos("veja https://x.com/a.")).toEqual([{ t: "txt", v: "veja " }, { t: "a", v: "https://x.com/a", href: "https://x.com/a" }, { t: "txt", v: "." }]);
    expect(pedacos("`javascript:alert(1)` e `npm test`")).toEqual([
      { t: "code", v: "javascript:alert(1)" }, { t: "txt", v: " e " }, { t: "code", v: "npm test" },
    ]);
  });
});

// auditoria C08 (06/12/2026): mensagem presa em "enviando…" ou "falhou" sai sozinha de novo
it("aReenviar: só as que não chegaram à nuvem, de menos de um dia", () => {
  const agora = Date.parse("2026-12-06T12:00:00Z");
  const l = [
    { id: "p1", criado: "2026-12-06T11:00:00Z", texto: "oi" },                      // enviando… (app fechou)
    { id: "p2", criado: "2026-12-06T11:00:00Z", texto: "oi", falhou: true },        // sem sinal
    { id: "p3", criado: "2026-12-06T11:00:00Z", texto: "oi", naNuvem: true },       // já foi
    { id: "p4", criado: "2026-12-04T11:00:00Z", texto: "velha" },                   // mais de um dia
    { id: "p5", criado: "2026-12-06T11:00:00Z" },                                   // torta (sem texto)
    null,
  ];
  expect(aReenviar(l, agora).map((p) => p.id)).toEqual(["p1", "p2"]);
  expect(aReenviar(null, agora)).toEqual([]);
});
