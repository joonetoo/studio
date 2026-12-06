// Auditoria C31 (06/12/2026): as duas gravações do app que ainda não tinham teste automático.
// - mandarRevisao: a revisão feita no celular entra na fila `studio-revisao-pedidos-v1` (a ponte do Mac aplica).
// - mudarEspiar: cada aparelho mexe só na própria entrada da linha `studio-jota-espiar-v1`.
// Regras da skill zero-data-loss: nunca grava por cima do que outro aparelho gravou, sem conexão não grava nada, formato
// estranho não é sobrescrito, o mesmo envio repetido entra uma vez só. Roda contra a nuvem de mentira do servidor de
// teste, que guarda tudo no "aparelho" do teste (nada sai para a internet).
import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("../src/supa.js", () => import("../src/dev/supaFalso.js"));
import { mandarRevisao, LINHA_REVISOES, lerLinha } from "../src/demandas/nuvem.js";
import { mudarEspiar } from "../src/jota/useEspiar.js";
import { comMeuPedido, semMeuPedido, LINHA_ESPIAR } from "../src/jota/espiar.js";

const CHAVE = "falsa-app_data";
const banco = () => JSON.parse(localStorage.getItem(CHAVE) || "{}");
const linha = (id) => JSON.stringify(banco()[id] ?? null); // (a nuvem de mentira cria outras linhas ao ler: compara só a que importa)
const porNaNuvem = (id, data, updated_at = "2026-12-06T08:00:00.000Z") => {
  const b = banco(); b[id] = { data, updated_at }; localStorage.setItem(CHAVE, JSON.stringify(b));
};
// "outro aparelho" grava direto na nuvem logo depois da N-ésima leitura do banco (no meio da gravação deste)
function outroAparelhoGravaNaLeitura(n, mudar) {
  const original = Storage.prototype.getItem;
  let leituras = 0;
  return vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (k) {
    const v = original.call(this, k);
    if (k === CHAVE && ++leituras === n) {
      const b = JSON.parse(v);
      mudar(b);
      localStorage.setItem(CHAVE, JSON.stringify(b));
    }
    return v;
  });
}
const envio = (n) => ({ id: `rv-${n}`, slug: `video-${n}`, criado: "2026-12-06T09:00:00.000Z", acao: "mandar", notas: [{ texto: `nota ${n}` }] });
const filaNaNuvem = async () => (await lerLinha(LINHA_REVISOES)).valor?.pedidos.map((p) => p.id) ?? null;

describe("mandarRevisao (revisão pelo celular → fila do Mac)", () => {
  beforeEach(() => { localStorage.clear(); window.__falhar = false; });

  it("o primeiro envio cria a fila; o segundo entra atrás sem apagar o primeiro", async () => {
    await mandarRevisao(envio(1));
    await mandarRevisao(envio(2));
    expect(await filaNaNuvem()).toEqual(["rv-1", "rv-2"]);
  });
  it("o mesmo envio mandado de novo (\"tentar de novo\", resposta perdida) entra uma vez só", async () => {
    await mandarRevisao(envio(1));
    const carimbo = banco()[LINHA_REVISOES].updated_at;
    await mandarRevisao(envio(1));
    expect(await filaNaNuvem()).toEqual(["rv-1"]);
    expect(banco()[LINHA_REVISOES].updated_at).toBe(carimbo); // nem regravou
  });
  it("sem conexão: dá erro e não grava nada", async () => {
    porNaNuvem(LINHA_REVISOES, { versao: 1, pedidos: [envio(1)] });
    const antes = linha(LINHA_REVISOES);
    window.__falhar = true;
    await expect(mandarRevisao(envio(2))).rejects.toThrow(/sem conexão/);
    expect(linha(LINHA_REVISOES)).toBe(antes);
  });
  it("fila num formato estranho: recusa gravar por cima", async () => {
    porNaNuvem(LINHA_REVISOES, { versao: 1, pedidos: "quebrado" });
    const antes = linha(LINHA_REVISOES);
    await expect(mandarRevisao(envio(1))).rejects.toThrow(/formato estranho/);
    expect(linha(LINHA_REVISOES)).toBe(antes);
  });
  it("outro aparelho mandou no meio: lê de novo e os dois envios ficam", async () => {
    await mandarRevisao(envio(1));
    const espia = outroAparelhoGravaNaLeitura(2, (b) => {
      b[LINHA_REVISOES] = { data: { versao: 1, pedidos: [...b[LINHA_REVISOES].data.pedidos, envio(9)] }, updated_at: "2026-12-06T09:09:09.000Z" };
    });
    await mandarRevisao(envio(2));
    espia.mockRestore();
    const ids = await filaNaNuvem();
    expect(ids).toEqual(expect.arrayContaining(["rv-1", "rv-9", "rv-2"]));
    expect(ids).toHaveLength(3);
  });
  it("a fila guarda os 40 mais novos (o Mac já aplicou os antigos)", async () => {
    porNaNuvem(LINHA_REVISOES, { versao: 1, pedidos: Array.from({ length: 40 }, (_, i) => envio(100 + i)) });
    await mandarRevisao(envio(1));
    const ids = await filaNaNuvem();
    expect(ids).toHaveLength(40);
    expect(ids[39]).toBe("rv-1");
    expect(ids[0]).toBe("rv-101");
  });
});

describe("mudarEspiar (pedido de espiar, uma entrada por aparelho)", () => {
  beforeEach(() => { localStorage.clear(); window.__falhar = false; });
  const aparelhos = async () => (await lerLinha(LINHA_ESPIAR)).valor?.aparelhos ?? null;

  it("cria a linha com a entrada deste aparelho", async () => {
    await mudarEspiar((aps) => comMeuPedido(aps, "ap-mac", "local_a", Date.parse("2026-12-06T09:00:00Z")));
    expect(Object.keys(await aparelhos())).toEqual(["ap-mac"]);
    expect((await aparelhos())["ap-mac"].sessao).toBe("local_a");
  });
  it("mexe só na própria entrada: a do outro aparelho fica intacta (pôr e tirar)", async () => {
    const doCelular = { sessao: "local_b", ate: "2026-12-06T09:02:00.000Z", extra: "campo que esta tela não conhece" };
    porNaNuvem(LINHA_ESPIAR, { versao: 1, aparelhos: { "ap-cel": doCelular } });
    await mudarEspiar((aps) => comMeuPedido(aps, "ap-mac", "local_a"));
    expect((await aparelhos())["ap-cel"]).toEqual(doCelular);
    await mudarEspiar((aps) => semMeuPedido(aps, "ap-mac"));
    expect(await aparelhos()).toEqual({ "ap-cel": doCelular });
  });
  it("outro aparelho gravou no meio: lê de novo e as duas entradas ficam", async () => {
    porNaNuvem(LINHA_ESPIAR, { versao: 1, aparelhos: {} });
    let vezes = 0;
    await mudarEspiar((aps) => {
      // depois de este aparelho ler e antes de gravar, o celular grava a entrada dele
      if (++vezes === 1) porNaNuvem(LINHA_ESPIAR, { versao: 1, aparelhos: { "ap-cel": { sessao: "local_b", ate: "2026-12-06T09:02:00.000Z" } } }, "2026-12-06T09:01:00.000Z");
      return comMeuPedido(aps, "ap-mac", "local_a");
    });
    expect(vezes).toBe(2); // a primeira gravação foi recusada pelo carimbo e refeita em cima da versão nova
    expect(Object.keys(await aparelhos()).sort()).toEqual(["ap-cel", "ap-mac"]);
  });
  it("sem conexão ou formato estranho: erro e nada gravado", async () => {
    porNaNuvem(LINHA_ESPIAR, { versao: 1, aparelhos: ["quebrado"] });
    const antes = linha(LINHA_ESPIAR);
    await expect(mudarEspiar((aps) => comMeuPedido(aps, "ap-mac", "local_a"))).rejects.toThrow(/formato estranho/);
    expect(linha(LINHA_ESPIAR)).toBe(antes);
    porNaNuvem(LINHA_ESPIAR, { versao: 1, aparelhos: {} });
    const antes2 = linha(LINHA_ESPIAR);
    window.__falhar = true;
    await expect(mudarEspiar((aps) => comMeuPedido(aps, "ap-mac", "local_a"))).rejects.toThrow(/sem conexão/);
    expect(linha(LINHA_ESPIAR)).toBe(antes2);
  });
  it("sem mudança (já estava assim): não regrava", async () => {
    porNaNuvem(LINHA_ESPIAR, { versao: 1, aparelhos: { "ap-cel": { sessao: "local_b", ate: "x" } } });
    const antes = linha(LINHA_ESPIAR);
    await mudarEspiar((aps) => semMeuPedido(aps, "ap-mac"));
    expect(linha(LINHA_ESPIAR)).toBe(antes);
  });
});
