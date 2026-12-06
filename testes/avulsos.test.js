// Demandas avulsas: contas, gravação na nuvem (sem nunca apagar o que outro aparelho criou) e lançamento no Ritmo.
import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("../src/supa.js", () => import("../src/dev/supaFalso.js"));
import { LINHA_AVULSOS, acharAvulso, avulsoLimpo, cardDoAvulso, colunaAvulsos, itensDaLinha, lerValor, linhaDoPedido, novoId } from "../src/demandas/avulsos.js";
import { lerLinha, mudarAvulsos } from "../src/demandas/nuvem.js";
import { textoPedido, alternar } from "../src/demandas/logica.js";
import { aLancar, proposta } from "../src/revisao/lancamento.js";

const av = (extra = {}) => ({ id: "av-k3x9ab", criado: "2026-12-05T10:00:00.000Z", origem: "cliente", cliente: "Rafaela", valor: 150,
  oque: "3 cortes de 30 s do vídeo de lançamento, legenda amarela\nsem música", material: "https://drive.google.com/x", prazo: "2026-12-09", concluido: null, ...extra });
const naNuvem = async () => (await lerLinha(LINHA_AVULSOS)).valor?.itens ?? null;

describe("avulsos: contas", () => {
  it("valor: aceita 150, 150,50, 1.500 e R$; vazio é sem valor; texto é erro", () => {
    expect([lerValor("150"), lerValor("150,50"), lerValor("1.500"), lerValor("R$ 80"), lerValor(""), lerValor("abc")]).toEqual([150, 150.5, 1500, 80, null, NaN]);
    // teclado com ponto (auditoria 06/12/2026): "150.50" é 150,50, não 15.050
    expect([lerValor("150.50"), lerValor("150.5"), lerValor("1.500.50"), lerValor("1.500,50"), lerValor("12.000"), lerValor("R$ 99.90")]).toEqual([150.5, 150.5, 1500.5, 1500.5, 12000, 99.9]);
  });
  it("código novo tem o formato que o Ritmo aceita", () => {
    for (let i = 0; i < 50; i++) expect(novoId()).toMatch(/^av-[a-z0-9]{4,12}$/);
  });
  it("conferência: sem cliente ou sem o que fazer não passa; TikTok vira 'Meu TikTok'", () => {
    expect(avulsoLimpo(av({ cliente: "" })).ok).toBe(false);
    expect(avulsoLimpo(av({ oque: "  " })).ok).toBe(false);
    expect(avulsoLimpo(av({ valor: "x" })).ok).toBe(false);
    expect(avulsoLimpo(av({ origem: "tiktok", cliente: "", valor: null })).avulso).toMatchObject({ cliente: "Meu TikTok", valor: null });
  });
  it("quadro: abertos por prazo, concluídos à parte", () => {
    const col = colunaAvulsos([av({ id: "av-bbbb11", prazo: "2026-12-20" }), av(), av({ id: "av-cccc22", concluido: "2026-12-05T12:00:00.000Z" })]);
    expect(col.secoes[0].cards.map((c) => c.id)).toEqual(["avulso:av-k3x9ab", "avulso:av-bbbb11"]);
    expect(col.secoes[1].cards.map((c) => c.id)).toEqual(["avulso:av-cccc22"]);
    expect(col.secoes[0].cards[0].tit).toBe("3 cortes de 30 s do vídeo de lançamento, legenda amarela");
  });
  it("linha estranha na nuvem: avisa (não finge que está vazia)", () => {
    expect(() => itensDaLinha({ itens: "quebrado" })).toThrow();
    expect(itensDaLinha(null)).toEqual([]);
  });
  it("o pedido ao Jota leva tudo escrito (não há card para abrir), com o código", () => {
    const sel = alternar([], cardDoAvulso(av()));
    const t = textoPedido({ cards: sel, fala: "", quando: new Date(2026, 11, 5, 9, 0) });
    expect(t).toContain("1. Avulso · Rafaela (prazo 09/12) [código av-k3x9ab]");
    expect(t).toContain("R$ 150,00");
    expect(t).toContain("O que fazer: 3 cortes de 30 s do vídeo de lançamento, legenda amarela / sem música");
    expect(t).toContain("Material: https://drive.google.com/x");
    expect(t).toContain('"AVULSO · Rafaela (título curto) · av-k3x9ab"');
    expect(linhaDoPedido(cardDoAvulso(av({ material: "" })), 0, (x) => x)).toContain("não veio link");
  });
});

describe("avulsos: aprovou → lança no Ritmo", () => {
  const video = (titulo, extra = {}) => ({ slug: "avulso-rafaela", titulo, video: "370 · Rafaela", aprovado: "2026-12-05T15:00:00.000Z", ...extra });
  it("acha o avulso pelo código no nome e manda o valor digitado", () => {
    const p = proposta(video("✂️ AVULSO · Rafaela (cortes) · av-k3x9ab"), [av()]);
    expect(p).toMatchObject({ cliente: "avulso", valor: 150, avulso: "av-k3x9ab", semAuto: null, headline: "Rafaela · 3 cortes de 30 s do vídeo de lançamento, legenda amarela" });
  });
  it("sem código: acha pelo cliente se só houver um aberto com esse nome", () => {
    expect(acharAvulso(video("AVULSO · Rafaela (cortes)"), [av()])?.id).toBe("av-k3x9ab");
    expect(acharAvulso(video("AVULSO · Rafaela (cortes)"), [av(), av({ id: "av-dddd33" })])).toBe(null);
  });
  it("sem valor (TikTok) ou sem achar o avulso: não lança sozinho, e diz por quê", () => {
    expect(proposta(video("AVULSO · Meu TikTok (bastidores) · av-k3x9ab"), [av({ cliente: "Meu TikTok", valor: null })]).semAuto).toMatch(/sem valor/);
    expect(proposta(video("AVULSO · Fulano · av-zzzz99"), [av()]).semAuto).toMatch(/não achei/);
    expect(aLancar({ videos: [video("AVULSO · Rafaela · av-k3x9ab")] }, {}, "2026-12-01T00:00:00Z", [av({ valor: null })])).toEqual([]);
    expect(aLancar({ videos: [video("AVULSO · Rafaela · av-k3x9ab")] }, {}, "2026-12-01T00:00:00Z", [av()])).toHaveLength(1);
  });
  it("vídeos das agências continuam iguais", () => {
    expect(proposta({ slug: "x", titulo: "WIDE · Fulana (jan S03)", video: "357 · jan S03", aprovado: "2026-12-05T15:00:00.000Z", dur: 60 }).cliente).toBe("wide");
  });
});

describe("avulsos: gravação na nuvem", () => {
  beforeEach(() => { localStorage.clear(); window.__falhar = false; });
  const pôr = (a) => (itens) => (itens.some((x) => x.id === a.id) ? itens : [...itens, a]);

  it("o primeiro cria a linha; o segundo entra sem apagar o primeiro", async () => {
    await mudarAvulsos(pôr(av()));
    await mudarAvulsos(pôr(av({ id: "av-bbbb11", cliente: "Bruno" })));
    expect((await naNuvem()).map((a) => a.id)).toEqual(["av-k3x9ab", "av-bbbb11"]);
  });
  it("outro aparelho gravou no meio: a mudança é refeita em cima da lista nova (ninguém se apaga)", async () => {
    await mudarAvulsos(pôr(av()));
    let primeira = true;
    await mudarAvulsos((itens) => {
      if (primeira) { // simula o celular gravando entre a leitura e a gravação deste aparelho
        primeira = false;
        const b = JSON.parse(localStorage.getItem("falsa-app_data"));
        b[LINHA_AVULSOS] = { data: { versao: 1, itens: [...b[LINHA_AVULSOS].data.itens, av({ id: "av-celu01", cliente: "Do celular" })] }, updated_at: new Date(Date.now() + 5000).toISOString() };
        localStorage.setItem("falsa-app_data", JSON.stringify(b));
      }
      return [...itens.filter((x) => x.id !== "av-mac001"), av({ id: "av-mac001", cliente: "Do Mac" })];
    });
    expect((await naNuvem()).map((a) => a.id).sort()).toEqual(["av-celu01", "av-k3x9ab", "av-mac001"]);
  });
  it("sem conexão: dá erro e não grava nada", async () => {
    await mudarAvulsos(pôr(av()));
    window.__falhar = true;
    await expect(mudarAvulsos(pôr(av({ id: "av-bbbb11" })))).rejects.toThrow();
    window.__falhar = false;
    expect((await naNuvem()).map((a) => a.id)).toEqual(["av-k3x9ab"]);
  }, 15000);
  it("linha num formato estranho: recusa gravar por cima", async () => {
    localStorage.setItem("falsa-app_data", JSON.stringify({ [LINHA_AVULSOS]: { data: { itens: "quebrado" }, updated_at: "2026-12-05T08:00:00.000Z" } }));
    await expect(mudarAvulsos(pôr(av()))).rejects.toThrow(/formato estranho/);
    expect(JSON.parse(localStorage.getItem("falsa-app_data"))[LINHA_AVULSOS].data.itens).toBe("quebrado");
  });
  it("item que a tela não entende passa intacto quando outro muda", async () => {
    localStorage.setItem("falsa-app_data", JSON.stringify({ [LINHA_AVULSOS]: { data: { versao: 1, itens: [{ id: "coisa-do-futuro", x: 1 }] }, updated_at: "2026-12-05T08:00:00.000Z" } }));
    await mudarAvulsos(pôr(av()));
    expect(await naNuvem()).toEqual([{ id: "coisa-do-futuro", x: 1 }, av()]);
  });
});

// ---- auditoria C09 (06/12/2026)
import { avulsosParaConcluir, selecaoParaMandar } from "../src/demandas/avulsos.js";
describe("C09: avulso editado depois de escolhido e reabrir que segura", () => {
  const av = (extra = {}) => ({ id: "av-abc123", criado: "2026-12-05T10:00:00Z", origem: "cliente", cliente: "Ana", valor: 150, oque: "Cortar o vídeo", material: "link-velho", prazo: null, concluido: null, ...extra });
  it("manda o texto de agora, não a cópia de quando tocou", () => {
    const escolhido = cardDoAvulso(av());
    const sel = [{ id: "trello:1", ag: "wide", tit: "card" }, escolhido];
    const agora = [av({ oque: "Cortar e legendar", material: "link-novo", valor: 180 })];
    const out = selecaoParaMandar(sel, agora, true);
    expect(out[0]).toEqual(sel[0]);
    expect(out[1].av).toMatchObject({ oque: "Cortar e legendar", material: "link-novo", valor: 180 });
    expect(linhaDoPedido(out[1], 1, (d) => d)).toContain("link-novo");
  });
  it("avulso concluído ou apagado sai do pedido só com a lista lida agora", () => {
    const sel = [cardDoAvulso(av())];
    expect(selecaoParaMandar(sel, [av({ concluido: "2026-12-06T10:00:00Z" })], true)).toEqual([]);
    expect(selecaoParaMandar(sel, [], true)).toEqual([]);
    expect(selecaoParaMandar(sel, [], false)).toEqual(sel); // lista guardada no aparelho: fica a cópia
    expect(selecaoParaMandar(null, null, true)).toEqual([]);
  });
  it("lançado no Ritmo conclui sozinho uma vez; reaberto depois do lançamento fica aberto", () => {
    const livro = { "slug-1": { avulso: "av-abc123", lancadoEm: ["2026-12-06T10:00:00Z"] } };
    expect(avulsosParaConcluir([av()], livro).map((a) => a.id)).toEqual(["av-abc123"]);
    expect(avulsosParaConcluir([av({ reaberto: "2026-12-06T11:00:00Z" })], livro)).toEqual([]);
    // relançado depois de reaberto: conclui de novo
    const relancado = { "slug-1": { avulso: "av-abc123", lancadoEm: ["2026-12-06T12:00:00Z"] } };
    expect(avulsosParaConcluir([av({ reaberto: "2026-12-06T11:00:00Z" })], relancado).length).toBe(1);
    // desfeito, apagado no Ritmo ou livro sem hora com reaberto: não conclui
    expect(avulsosParaConcluir([av()], { s: { avulso: "av-abc123", desfeito: true } })).toEqual([]);
    expect(avulsosParaConcluir([av()], { s: { avulso: "av-abc123", sumiu: true } })).toEqual([]);
    expect(avulsosParaConcluir([av({ reaberto: "2026-12-06T11:00:00Z" })], { s: { avulso: "av-abc123" } })).toEqual([]);
    expect(avulsosParaConcluir([av({ concluido: "2026-12-06T10:00:00Z" })], livro)).toEqual([]);
  });
  it("o campo reaberto passa pela conferência", () => {
    expect(avulsoLimpo(av({ reaberto: "2026-12-06T11:00:00Z" })).avulso.reaberto).toBe("2026-12-06T11:00:00Z");
  });
});
