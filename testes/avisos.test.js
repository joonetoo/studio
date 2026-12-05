// Avisos (Web Push, 05/12/2026): contas e gravação da linha dos aparelhos (cada aparelho só mexe na própria entrada).
import { describe, it, expect, beforeEach } from "vitest";
import { vi } from "vitest";
vi.mock("../src/supa.js", () => import("../src/dev/supaFalso.js"));
import { LINHA_AVISOS, aparelhosDaLinha, comEscolha, comMinhaEntrada, comTeste, destinoDoToque, escolhido, estadoDosAvisos, meuAparelho, nomeDoAparelho, novoIdAparelho, semMinhaEntrada } from "../src/avisos/logica.js";
import { mudarAvisos } from "../src/avisos/nuvem.js";
import { lerLinha } from "../src/demandas/nuvem.js";

const sub = (n) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${n}`, keys: { p256dh: `p${n}`, auth: `a${n}` } });
const ap = (id, n, extra = {}) => ({ id, nome: "Mac", chave: "K", assinatura: sub(n), escolhas: { jota: true, revisar: true, recebeu: true, render: true, travou: true }, ...extra });

describe("avisos: contas", () => {
  it("código do aparelho no formato que a ponte aceita", () => { for (let i = 0; i < 50; i++) expect(novoIdAparelho()).toMatch(/^ap-[a-z0-9]{6,20}$/); });
  it("nome do aparelho pelo navegador", () => {
    expect(nomeDoAparelho("Mozilla/5.0 (Linux; Android 14; SM-S918B) Chrome/131")).toBe("Celular (Android)");
    expect(nomeDoAparelho("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/131")).toBe("Mac");
  });
  it("pôr a minha entrada não mexe nas dos outros (nem nas que a tela não entende)", () => {
    const estranha = { qualquer: "coisa" };
    const r = comMinhaEntrada([ap("ap-celular01", 1), estranha], ap("ap-mac000001", 2), "2026-12-05T10:00:00Z");
    expect(r).toHaveLength(3);
    expect(r[0]).toEqual(ap("ap-celular01", 1));
    expect(r[1]).toBe(estranha);
    expect(r[2]).toMatchObject({ id: "ap-mac000001", criado: "2026-12-05T10:00:00Z" });
  });
  it("mesmo navegador com código novo (aparelho esquecido): fica UMA entrada, para não chegar aviso dobrado", () => {
    const r = comMinhaEntrada([ap("ap-antigo0001", 7), ap("ap-celular01", 1)], ap("ap-novo000001", 7));
    expect(r.map((a) => a.id)).toEqual(["ap-celular01", "ap-novo000001"]);
  });
  it("trocar a assinatura guarda as escolhas e a data de criação", () => {
    const antes = [ap("ap-mac000001", 2, { criado: "2026-12-01T00:00:00Z", escolhas: { render: false } })];
    const r = comMinhaEntrada(antes, { id: "ap-mac000001", assinatura: sub(3) });
    expect(r[0]).toMatchObject({ criado: "2026-12-01T00:00:00Z", escolhas: { render: false }, assinatura: sub(3) });
  });
  it("escolha, teste e desligar mexem só no próprio aparelho", () => {
    const base = [ap("ap-celular01", 1), ap("ap-mac000001", 2)];
    const e = comEscolha(base, "ap-mac000001", "render", false);
    expect(escolhido(meuAparelho(e, "ap-mac000001"), "render")).toBe(false);
    expect(escolhido(meuAparelho(e, "ap-celular01"), "render")).toBe(true);
    expect(meuAparelho(comTeste(base, "ap-celular01", "T"), "ap-celular01").teste).toBe("T");
    expect(meuAparelho(comTeste(base, "ap-celular01", "T"), "ap-mac000001").teste).toBeUndefined();
    expect(semMinhaEntrada(base, "ap-celular01").map((a) => a.id)).toEqual(["ap-mac000001"]);
  });
  it("linha estranha: avisa em vez de fingir que está vazia", () => {
    expect(() => aparelhosDaLinha({ aparelhos: "x" })).toThrow();
    expect(aparelhosDaLinha(null)).toEqual([]);
  });
  it("frase de estado", () => {
    const agora = new Date(2026, 11, 5, 15, 0);
    expect(estadoDosAvisos({ suporte: false }).texto).toMatch(/não recebe/);
    expect(estadoDosAvisos({ suporte: true, permissao: "denied" }).tom).toBe("erro");
    expect(estadoDosAvisos({ suporte: true, permissao: "default", eu: null }).ligado).toBe(false);
    expect(estadoDosAvisos({ suporte: true, permissao: "granted", eu: {}, doMac: null }).texto).toMatch(/esperando o Mac/);
    expect(estadoDosAvisos({ suporte: true, permissao: "granted", eu: {}, doMac: {} }).texto).toBe("Ligado · o Mac já conhece este aparelho");
    expect(estadoDosAvisos({ suporte: true, permissao: "granted", eu: {}, doMac: { ultimo: new Date(2026, 11, 5, 14, 2).toISOString() }, agora }).texto).toBe("Ligado · último aviso hoje às 14h02");
    expect(estadoDosAvisos({ suporte: true, permissao: "granted", eu: {}, doMac: { erro: "vencida" } }).texto).toMatch(/Desligue e ligue/);
  });
  it("toque na notificação: para onde vai", () => {
    expect(destinoDoToque("?abrir=jota")).toEqual({ aba: "demandas", jota: true, video: null });
    expect(destinoDoToque("?abrir=revisao&video=leticia-dez-s04")).toEqual({ aba: "revisao", jota: false, video: "leticia-dez-s04" });
    expect(destinoDoToque("?abrir=revisao&video=../x")).toEqual({ aba: "revisao", jota: false, video: null });
    expect(destinoDoToque("?abrir=ritmo")).toBe(null);
    expect(destinoDoToque("")).toBe(null);
  });
});

describe("avisos: gravação na nuvem", () => {
  beforeEach(() => { localStorage.clear(); window.__falhar = false; });
  const naNuvem = async () => (await lerLinha(LINHA_AVISOS)).valor?.aparelhos ?? null;

  it("dois aparelhos ligando: os dois ficam", async () => {
    await mudarAvisos((a) => comMinhaEntrada(a, ap("ap-celular01", 1)));
    await mudarAvisos((a) => comMinhaEntrada(a, ap("ap-mac000001", 2)));
    expect((await naNuvem()).map((a) => a.id)).toEqual(["ap-celular01", "ap-mac000001"]);
  });
  it("outro aparelho gravou no meio: refaz em cima da linha nova", async () => {
    await mudarAvisos((a) => comMinhaEntrada(a, ap("ap-celular01", 1)));
    let primeira = true;
    await mudarAvisos((a) => {
      if (primeira) {
        primeira = false;
        const b = JSON.parse(localStorage.getItem("falsa-app_data"));
        b[LINHA_AVISOS] = { data: { versao: 1, aparelhos: [...b[LINHA_AVISOS].data.aparelhos, ap("ap-outro00001", 9)] }, updated_at: new Date(Date.now() + 5000).toISOString() };
        localStorage.setItem("falsa-app_data", JSON.stringify(b));
      }
      return comEscolha(a, "ap-celular01", "render", false);
    });
    const n = await naNuvem();
    expect(n.map((a) => a.id)).toEqual(["ap-celular01", "ap-outro00001"]);
    expect(n[0].escolhas.render).toBe(false);
  });
  it("sem conexão: dá erro e não grava nada", async () => {
    await mudarAvisos((a) => comMinhaEntrada(a, ap("ap-celular01", 1)));
    window.__falhar = true;
    await expect(mudarAvisos((a) => semMinhaEntrada(a, "ap-celular01"))).rejects.toThrow();
    window.__falhar = false;
    expect((await naNuvem()).map((a) => a.id)).toEqual(["ap-celular01"]);
  }, 15000);
  it("linha num formato estranho: recusa gravar por cima", async () => {
    localStorage.setItem("falsa-app_data", JSON.stringify({ [LINHA_AVISOS]: { data: { aparelhos: "quebrado" }, updated_at: "2026-12-05T08:00:00.000Z" } }));
    await expect(mudarAvisos((a) => comMinhaEntrada(a, ap("ap-celular01", 1)))).rejects.toThrow();
    expect(JSON.parse(localStorage.getItem("falsa-app_data"))[LINHA_AVISOS].data.aparelhos).toBe("quebrado");
  });
});
